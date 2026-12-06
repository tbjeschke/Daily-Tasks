'use strict';

/*
 * Daily Tasks – Aufgaben des Tages mit Timer und Fristen.
 *
 * Grundregel für die Timer: Es werden NUR Zeitstempel gespeichert
 * (startedAt = Startzeitpunkt, elapsedMs = bis zur letzten Pause verbrauchte Zeit).
 * Die Anzeige wird bei jedem Tick und beim Öffnen aus Date.now() berechnet.
 * Es gibt keinen hochzählenden Sekundenzähler – iOS pausiert Web-Apps im Hintergrund.
 */

(() => {
  const STORE_KEY = 'daily-tasks-v1';
  const BACKUP_KEY = 'daily-tasks-letzte-sicherung';
  const RING_C = 2 * Math.PI * 18; // Umfang des Timer-Rings (r = 18)
  const FREE_ARC = RING_C * 0.14; // Länge des „Sekundenzeigers“ ohne Zeitlimit
  const SOON_MS = 60 * 60 * 1000; // Frist färbt sich eine Stunde vorher orange
  const MAX_LIMIT_MIN = 1440;
  const TICK_MS = 250;

  const $ = (sel, root = document) => root.querySelector(sel);

  const el = {
    date: $('#date'),
    progressBar: $('#progressBar'),
    progressFill: $('#progressFill'),
    progressText: $('#progressText'),
    todayTime: $('#todayTime'),
    addForm: $('#addForm'),
    newTitle: $('#newTitle'),
    newLimit: $('#newLimit'),
    newDeadline: $('#newDeadline'),
    list: $('#taskList'),
    empty: $('#empty'),
    tpl: $('#taskTpl'),
    sheet: $('#editSheet'),
    editForm: $('#editForm'),
    editTitle: $('#editTitle'),
    editLimit: $('#editLimit'),
    editDeadline: $('#editDeadline'),
    clearDeadline: $('#clearDeadline'),
    cancelEdit: $('#cancelEdit'),
    exportBtn: $('#exportBtn'),
    importFile: $('#importFile'),
    lastBackup: $('#lastBackup'),
    toast: $('#toast'),
  };

  const ICON_PLAY = '<svg class="ico ico-fill" viewBox="0 0 24 24"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z"/></svg>';
  const ICON_PAUSE = '<svg class="ico ico-fill" viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';

  /* ================= Zeit & Formatierung ================= */

  const pad = (n) => String(n).padStart(2, '0');

  /** Lokales Datum als Schlüssel, z. B. "2026-12-06". */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const dateFmt = new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  /** Sekunden als mm:ss bzw. h:mm:ss. */
  function clock(totalSec) {
    const s = Math.max(0, totalSec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  }

  /** Minuten als „45 Min“ bzw. „1 Std 12 Min“. */
  function humanMin(totalMin) {
    if (totalMin < 60) return `${totalMin} Min`;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m ? `${h} Std ${m} Min` : `${h} Std`;
  }

  /** Text für erledigte Aufgaben, z. B. „Erledigt in 18 Min“. */
  function doneText(ms) {
    const sec = Math.floor(ms / 1000);
    if (sec <= 0) return 'Erledigt';
    if (sec < 60) return `Erledigt in ${sec} Sek`;
    return `Erledigt in ${humanMin(Math.max(1, Math.round(ms / 60000)))}`;
  }

  /** Zeitpunkt der Frist (heute, HH:MM) als Millisekunden. */
  function deadlineAt(hhmm, now) {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  /* ================= Daten ================= */

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function cleanTitle(v) {
    return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  }

  function cleanLimit(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 1 && n <= MAX_LIMIT_MIN ? n : null;
  }

  function cleanDeadline(v) {
    const s = String(v || '').slice(0, 5);
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : null;
  }

  function makeTask(title, limitMin, deadline) {
    return {
      id: uid(),
      title,
      limitMin,
      deadline,
      done: false,
      doneAt: null,
      elapsedMs: 0,
      startedAt: null,
      alarmed: false,
    };
  }

  function normalizeTask(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = cleanTitle(raw.title);
    if (!title) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    const t = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      title,
      limitMin: cleanLimit(raw.limitMin),
      deadline: cleanDeadline(raw.deadline),
      done: raw.done === true,
      doneAt: num(raw.doneAt) || null,
      elapsedMs: num(raw.elapsedMs),
      startedAt: num(raw.startedAt) || null,
      alarmed: raw.alarmed === true,
    };
    if (t.done) t.startedAt = null;
    return t;
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORE_KEY);
    } catch (e) {
      /* Privatmodus o. Ä. */
    }
    if (!raw) return { day: dayKey(), tasks: [] };
    try {
      const data = JSON.parse(raw);
      const tasks = Array.isArray(data.tasks) ? data.tasks.map(normalizeTask).filter(Boolean) : [];
      // Doppelte IDs vermeiden
      const seen = new Set();
      tasks.forEach((t) => {
        if (seen.has(t.id)) t.id = uid();
        seen.add(t.id);
      });
      // Es darf höchstens ein Timer laufen: den zuletzt gestarteten behalten.
      const running = tasks.filter((t) => t.startedAt).sort((a, b) => b.startedAt - a.startedAt);
      running.slice(1).forEach((t) => pauseTask(t, Date.now()));
      return { day: typeof data.day === 'string' ? data.day : dayKey(), tasks };
    } catch (e) {
      try {
        localStorage.setItem(`${STORE_KEY}-defekt`, raw);
      } catch (e2) {
        /* egal */
      }
      return { day: dayKey(), tasks: [] };
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Speichern fehlgeschlagen. Ist der Speicher voll?');
    }
  }

  const findTask = (id) => state.tasks.find((t) => t.id === id);

  /** Verbrauchte Zeit – immer aus Zeitstempeln berechnet. */
  function elapsedOf(t, now) {
    return t.elapsedMs + (t.startedAt ? Math.max(0, now - t.startedAt) : 0);
  }

  function pauseTask(t, now) {
    if (!t.startedAt) return;
    t.elapsedMs += Math.max(0, now - t.startedAt);
    t.startedAt = null;
  }

  let state = load();

  /* ================= Tageswechsel ================= */

  /**
   * Prüft das gespeicherte Datum. Ist ein neuer Tag angebrochen, werden
   * Häkchen, Timer und gemessene Zeiten zurückgesetzt. Zeitlimit und Frist bleiben.
   */
  function checkDay() {
    const today = dayKey();
    if (state.day === today) return false;
    state.tasks.forEach((t) => {
      t.done = false;
      t.doneAt = null;
      t.elapsedMs = 0;
      t.startedAt = null;
      t.alarmed = false;
    });
    state.day = today;
    save();
    renderAll();
    return true;
  }

  /* ================= Aktionen ================= */

  function addTask(title, limitMin, deadline) {
    state.tasks.push(makeTask(title, limitMin, deadline));
    save();
    renderAll();
  }

  function setDone(id, done) {
    const t = findTask(id);
    if (!t) return;
    const now = Date.now();
    if (done) {
      pauseTask(t, now); // Abhaken stoppt den Timer, die Zeit bleibt sichtbar
      t.done = true;
      t.doneAt = now;
    } else {
      t.done = false;
      t.doneAt = null;
    }
    save();
    renderAll();
  }

  function toggleTimer(id) {
    const t = findTask(id);
    if (!t || t.done) return;
    const now = Date.now();
    if (t.startedAt) {
      pauseTask(t, now);
    } else {
      // Nur ein Timer gleichzeitig: alle anderen pausieren
      state.tasks.forEach((o) => {
        if (o !== t) pauseTask(o, now);
      });
      t.startedAt = now;
      unlockAudio();
    }
    save();
    renderAll();
  }

  function resetTimer(id) {
    const t = findTask(id);
    if (!t) return;
    t.startedAt = null;
    t.elapsedMs = 0;
    t.alarmed = false;
    save();
    renderAll();
  }

  function updateTask(id, title, limitMin, deadline) {
    const t = findTask(id);
    if (!t) return;
    t.title = title;
    t.limitMin = limitMin;
    t.deadline = deadline;
    // Neues Limit noch nicht erreicht → Alarm wieder scharf schalten.
    // Bereits überschritten → rot markieren, aber nicht sofort piepen.
    t.alarmed = limitMin ? elapsedOf(t, Date.now()) >= limitMin * 60000 : false;
    save();
    renderAll();
  }

  function removeTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    save();
    renderAll();
  }

  /* ================= Darstellung ================= */

  function renderHeader() {
    const text = dateFmt.format(new Date()); // „Sonntag, 6. Dezember 2026“
    const cut = text.indexOf(', ');
    el.date.textContent = '';
    if (cut > 0) {
      const a = document.createElement('span');
      a.textContent = `${text.slice(0, cut)},`;
      const b = document.createElement('span');
      b.className = 'date-rest';
      b.textContent = text.slice(cut + 2);
      el.date.append(a, ' ', b);
    } else {
      el.date.textContent = text;
    }

    const total = state.tasks.length;
    const done = state.tasks.filter((t) => t.done).length;
    const label = total ? `${done} von ${total} erledigt` : 'Noch keine Aufgaben';
    el.progressText.textContent = label;
    el.progressFill.style.width = total ? `${(done / total) * 100}%` : '0%';
    el.progressBar.setAttribute('aria-valuemax', String(total));
    el.progressBar.setAttribute('aria-valuenow', String(done));
    el.progressBar.setAttribute('aria-valuetext', label);
  }

  function renderList() {
    const frag = document.createDocumentFragment();
    state.tasks.forEach((t) => {
      const li = el.tpl.content.firstElementChild.cloneNode(true);
      li.dataset.id = t.id;
      li.classList.toggle('done', t.done);
      li.classList.toggle('running', Boolean(t.startedAt));
      li.classList.toggle('free', !t.limitMin);

      $('.task-title', li).textContent = t.title;
      const cb = $('input[type="checkbox"]', li);
      cb.checked = t.done;
      cb.setAttribute('aria-label', `Erledigt: ${t.title}`);

      $('[data-action="edit"]', li).setAttribute('aria-label', `„${t.title}“ bearbeiten`);
      const del = $('[data-action="delete"]', li);
      del.setAttribute('aria-label', `„${t.title}“ löschen`);
      if (armedDelete === t.id) armDeleteButton(del, t);

      const play = $('.play', li);
      $('.play-ico', play).innerHTML = t.startedAt ? ICON_PAUSE : ICON_PLAY;
      play.setAttribute('aria-label', `${t.startedAt ? 'Timer pausieren' : 'Timer starten'}: ${t.title}`);
      $('[data-action="reset"]', li).setAttribute('aria-label', `Timer zurücksetzen: ${t.title}`);

      const bar = $('.ring-bar', li);
      bar.style.strokeDasharray = t.limitMin ? `${RING_C}` : `${FREE_ARC} ${RING_C - FREE_ARC}`;

      frag.append(li);
    });
    el.list.replaceChildren(frag);
    el.empty.hidden = state.tasks.length > 0;
  }

  const setText = (node, txt) => {
    if (node.textContent !== txt) node.textContent = txt;
  };

  /** Aktualisiert alle zeitabhängigen Teile. Wird bei jedem Tick aufgerufen. */
  function updateLive(now = Date.now()) {
    let totalMs = 0;

    for (const li of el.list.children) {
      const t = findTask(li.dataset.id);
      if (!t) continue;
      const spent = elapsedOf(t, now);
      totalMs += spent;
      const running = Boolean(t.startedAt);

      // --- Timer
      let time;
      let cap;
      let over = false;
      let offset;
      if (t.limitMin) {
        const limitMs = t.limitMin * 60000;
        const rest = limitMs - spent;
        if (rest > 0) {
          time = clock(Math.ceil(rest / 1000));
          if (running) cap = `von ${t.limitMin} Min`;
          else if (spent > 0) cap = 'Pausiert';
          else cap = `Limit ${t.limitMin} Min`;
          offset = RING_C * (1 - spent / limitMs);
        } else {
          over = true;
          time = `+${clock(Math.floor(-rest / 1000))}`;
          cap = running ? 'Überzeit' : 'Überzeit, pausiert';
          offset = 0;
        }
      } else {
        time = clock(Math.floor(spent / 1000));
        cap = running ? 'Stoppuhr läuft' : spent > 0 ? 'Pausiert' : 'Stoppuhr';
        offset = -RING_C * ((spent % 60000) / 60000);
      }
      over = over && !t.done;
      li.classList.toggle('over', over);
      li.classList.toggle('idle', !running && spent <= 0);
      setText($('.timer-time', li), time);
      setText($('.timer-cap', li), cap);
      const bar = $('.ring-bar', li);
      const off = offset.toFixed(2);
      if (bar.style.strokeDashoffset !== off) bar.style.strokeDashoffset = off;

      setText($('.play-label', li), running ? 'Pause' : spent > 0 ? 'Weiter' : 'Start');
      $('[data-action="reset"]', li).disabled = spent <= 0 && !running;

      // --- Frist & Erledigt-Hinweis
      const meta = $('.task-meta', li);
      const dl = $('.deadline', li);
      const doneNote = $('.done-note', li);
      if (t.done) {
        dl.hidden = true;
        doneNote.hidden = false;
        setText(doneNote, doneText(spent));
      } else {
        doneNote.hidden = true;
        if (t.deadline) {
          dl.hidden = false;
          const diff = deadlineAt(t.deadline, now) - now;
          setText($('.dl-at', dl), `bis ${t.deadline} Uhr`);
          let left;
          if (diff <= 0) left = 'Überfällig';
          else if (diff < 60000) left = 'noch unter 1 Min';
          else left = `noch ${humanMin(Math.floor(diff / 60000))}`;
          setText($('.dl-left', dl), left);
          dl.classList.toggle('overdue', diff <= 0);
          dl.classList.toggle('soon', diff > 0 && diff <= SOON_MS);
        } else {
          dl.hidden = true;
        }
      }
      meta.classList.toggle('is-empty', dl.hidden && doneNote.hidden);
    }

    setText(el.todayTime, `Heute mit Aufgaben verbracht: ${humanMin(Math.floor(totalMs / 60000))}`);
  }

  function renderAll() {
    renderHeader();
    renderList();
    updateLive();
    renderBackupInfo();
  }

  /* ================= Takt ================= */

  function tick() {
    const now = Date.now();
    if (checkDay()) return;
    let fired = null;
    for (const t of state.tasks) {
      if (t.startedAt && t.limitMin && !t.alarmed && elapsedOf(t, now) >= t.limitMin * 60000) {
        t.alarmed = true;
        fired = t;
      }
    }
    if (fired) {
      save();
      alarm(fired);
    }
    updateLive(now);
  }

  /* ================= Alarm: Ton + Vibration ================= */

  let audioCtx = null;

  /** iOS erlaubt Ton erst nach einer Berührung – deshalb hier „freischalten“. */
  function unlockAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch (e) {
      /* kein Ton möglich */
    }
  }

  function playTone() {
    if (!audioCtx) unlockAudio();
    if (!audioCtx) return;
    try {
      if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
      const t0 = audioCtx.currentTime + 0.05;
      [0, 0.22, 0.44].forEach((d, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = i === 2 ? 1175 : 880;
        gain.gain.setValueAtTime(0.0001, t0 + d);
        gain.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t0 + d);
        osc.stop(t0 + d + 0.2);
      });
    } catch (e) {
      /* kein Ton möglich */
    }
  }

  /**
   * Vibration: Android über navigator.vibrate. iOS kennt diese Schnittstelle nicht;
   * ab iOS 18 löst ein Schalter-Element ein kurzes haptisches Feedback aus (bestmöglich).
   */
  function vibrate() {
    // Browser erlauben Vibration erst, nachdem einmal getippt wurde.
    const activated = !navigator.userActivation || navigator.userActivation.hasBeenActive;
    if (!activated) return;
    if (typeof navigator.vibrate === 'function') {
      try {
        if (navigator.vibrate([220, 120, 220, 120, 220])) return;
      } catch (e) {
        /* weiter mit iOS-Variante */
      }
    }
    const tap = () => {
      try {
        const label = document.createElement('label');
        label.setAttribute('aria-hidden', 'true');
        label.style.display = 'none';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        label.append(input);
        document.body.append(label);
        label.click();
        label.remove();
      } catch (e) {
        /* nicht unterstützt */
      }
    };
    tap();
    setTimeout(tap, 160);
    setTimeout(tap, 320);
  }

  function alarm(task) {
    playTone();
    vibrate();
    toast(`Zeit abgelaufen: ${task.title}`, 5000);
  }

  // Erste Berührung schaltet den Ton frei (iOS).
  const unlockOnce = () => {
    if (audioCtx && audioCtx.state === 'running') return;
    unlockAudio();
  };
  document.addEventListener('pointerdown', unlockOnce, { passive: true });
  document.addEventListener('touchend', unlockOnce, { passive: true });

  /* ================= Toast ================= */

  let toastTimer = 0;
  function toast(msg, ms = 2600) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
  }

  /* ================= Anlegen ================= */

  const syncAddOpen = () => {
    el.addForm.classList.toggle('open', el.newTitle.value.trim().length > 0);
  };
  el.newTitle.addEventListener('input', syncAddOpen);

  el.addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = cleanTitle(el.newTitle.value);
    if (!title) {
      el.newTitle.focus();
      return;
    }
    const rawLimit = el.newLimit.value;
    const limit = cleanLimit(rawLimit);
    if (rawLimit !== '' && limit === null) {
      toast(`Zeitlimit bitte zwischen 1 und ${MAX_LIMIT_MIN} Minuten`);
      el.newLimit.focus();
      return;
    }
    addTask(title, limit, cleanDeadline(el.newDeadline.value));
    el.addForm.reset();
    syncAddOpen();
    el.newTitle.focus();
  });

  /* ================= Karten-Aktionen ================= */

  let armedDelete = null;
  let armedTimer = 0;

  function armDeleteButton(btn, t) {
    btn.classList.add('armed');
    btn.setAttribute('aria-label', `„${t.title}“ wirklich löschen? Zum Bestätigen erneut tippen`);
  }

  function disarmDelete() {
    clearTimeout(armedTimer);
    if (!armedDelete) return;
    const li = el.list.querySelector(`[data-id="${CSS.escape(armedDelete)}"]`);
    const t = findTask(armedDelete);
    armedDelete = null;
    if (li && t) {
      const btn = $('[data-action="delete"]', li);
      btn.classList.remove('armed');
      btn.setAttribute('aria-label', `„${t.title}“ löschen`);
    }
  }

  function onDelete(id, btn) {
    if (armedDelete === id) {
      clearTimeout(armedTimer);
      armedDelete = null;
      const li = btn.closest('.task');
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (li && !reduce) {
        li.classList.add('leaving');
        setTimeout(() => removeTask(id), 180);
      } else {
        removeTask(id);
      }
      toast('Aufgabe gelöscht');
      return;
    }
    disarmDelete();
    const t = findTask(id);
    if (!t) return;
    armedDelete = id;
    armDeleteButton(btn, t);
    armedTimer = setTimeout(disarmDelete, 3000);
  }

  el.list.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-action="done"]');
    if (!cb) return;
    const li = cb.closest('.task');
    disarmDelete();
    setDone(li.dataset.id, cb.checked);
  });

  el.list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.task').dataset.id;
    const action = btn.dataset.action;
    if (action !== 'delete') disarmDelete();
    if (action === 'timer') toggleTimer(id);
    else if (action === 'reset') resetTimer(id);
    else if (action === 'edit') openEdit(id);
    else if (action === 'delete') onDelete(id, btn);
  });

  /* ================= Bearbeiten ================= */

  let editingId = null;

  function syncClearDeadline() {
    el.clearDeadline.hidden = !el.editDeadline.value;
  }

  function openEdit(id) {
    const t = findTask(id);
    if (!t) return;
    editingId = id;
    el.editTitle.value = t.title;
    el.editLimit.value = t.limitMin ?? '';
    el.editDeadline.value = t.deadline ?? '';
    syncClearDeadline();
    if (typeof el.sheet.showModal === 'function') el.sheet.showModal();
    else el.sheet.setAttribute('open', '');
  }

  function closeEdit() {
    editingId = null;
    if (typeof el.sheet.close === 'function') el.sheet.close();
    else el.sheet.removeAttribute('open');
  }

  el.editDeadline.addEventListener('input', syncClearDeadline);
  el.editDeadline.addEventListener('change', syncClearDeadline);
  el.clearDeadline.addEventListener('click', () => {
    el.editDeadline.value = '';
    syncClearDeadline();
  });
  el.cancelEdit.addEventListener('click', closeEdit);
  el.sheet.addEventListener('click', (e) => {
    if (e.target === el.sheet) closeEdit(); // Tipp auf den Hintergrund
  });
  el.sheet.addEventListener('close', () => {
    editingId = null;
  });

  el.editForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!editingId) return closeEdit();
    const title = cleanTitle(el.editTitle.value);
    if (!title) {
      toast('Bitte gib der Aufgabe einen Namen');
      el.editTitle.focus();
      return;
    }
    const rawLimit = el.editLimit.value;
    const limit = cleanLimit(rawLimit);
    if (rawLimit !== '' && limit === null) {
      toast(`Zeitlimit bitte zwischen 1 und ${MAX_LIMIT_MIN} Minuten`);
      el.editLimit.focus();
      return;
    }
    updateTask(editingId, title, limit, cleanDeadline(el.editDeadline.value));
    closeEdit();
    toast('Änderungen gespeichert');
  });

  /* ================= Backup: Export & Import ================= */

  function renderBackupInfo() {
    let last = null;
    try {
      last = localStorage.getItem(BACKUP_KEY);
    } catch (e) {
      /* egal */
    }
    let text = 'Letzte Sicherung: noch nie';
    let days = Infinity;
    if (last) {
      const then = new Date(last);
      const a = new Date(then.getFullYear(), then.getMonth(), then.getDate());
      const now = new Date();
      const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      days = Math.round((b - a) / 86400000);
      if (days <= 0) text = 'Letzte Sicherung: heute';
      else if (days === 1) text = 'Letzte Sicherung: gestern';
      else text = `Letzte Sicherung: vor ${days} Tagen`;
    }
    el.lastBackup.textContent = text;
    el.lastBackup.classList.toggle('warn', state.tasks.length > 0 && days > 14);
  }

  function markBackup() {
    try {
      localStorage.setItem(BACKUP_KEY, new Date().toISOString());
    } catch (e) {
      /* egal */
    }
    renderBackupInfo();
  }

  function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  el.exportBtn.addEventListener('click', () => {
    const data = {
      app: 'Daily Tasks',
      format: 1,
      exportedAt: new Date().toISOString(),
      tasks: state.tasks.map((t) => ({ title: t.title, limitMin: t.limitMin, deadline: t.deadline })),
    };
    const name = `daily-tasks-backup-${dayKey()}.json`;
    const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });

    // Auf dem iPhone über das Teilen-Menü („In Dateien sichern“), sonst als Download.
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && navigator.share) {
      let shareable = false;
      try {
        shareable = navigator.canShare({ files: [file] });
      } catch (e) {
        shareable = false;
      }
      if (shareable) {
        navigator
          .share({ files: [file] })
          .then(() => {
            markBackup();
            toast('Backup gesichert');
          })
          .catch((err) => {
            if (err && err.name === 'AbortError') return;
            downloadFile(file);
            markBackup();
          });
        return;
      }
    }
    downloadFile(file);
    markBackup();
    toast('Backup heruntergeladen');
  });

  function parseBackup(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('Die Datei ist kein gültiges JSON.');
    }
    const list = Array.isArray(data) ? data : data && Array.isArray(data.tasks) ? data.tasks : null;
    if (!list) throw new Error('In der Datei wurden keine Aufgaben gefunden.');
    const tasks = list
      .map((r) => {
        const title = cleanTitle(r && r.title);
        return title ? makeTask(title, cleanLimit(r.limitMin), cleanDeadline(r.deadline)) : null;
      })
      .filter(Boolean);
    if (!tasks.length) throw new Error('Die Datei enthält keine gültigen Aufgaben.');
    return tasks;
  }

  el.importFile.addEventListener('change', async () => {
    const file = el.importFile.files && el.importFile.files[0];
    el.importFile.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const tasks = parseBackup(text);
      const current = state.tasks.length;
      const msg = current
        ? `${tasks.length} Aufgaben importieren? Deine aktuellen ${current} Aufgaben werden dabei ersetzt.`
        : `${tasks.length} Aufgaben importieren?`;
      if (!window.confirm(msg)) return;
      state.tasks = tasks;
      state.day = dayKey();
      save();
      renderAll();
      toast(`${tasks.length} Aufgaben importiert`);
    } catch (err) {
      toast(err && err.message ? err.message : 'Import fehlgeschlagen');
    }
  });

  /* ================= Start ================= */

  checkDay(); // gespeichertes Datum prüfen, ggf. Tages-Reset
  renderAll();
  tick(); // Alarm prüfen, falls ein Limit abgelaufen ist, während die App zu war
  setInterval(tick, TICK_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      renderHeader();
      tick();
    }
  });
  window.addEventListener('pageshow', () => tick());
  window.addEventListener('focus', () => tick());

  // iOS bitten, die Daten nicht automatisch zu löschen (wird nicht immer gewährt).
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage
      .persisted()
      .then((ok) => ok || navigator.storage.persist())
      .catch(() => {});
  }

  // Service Worker für den Offline-Start
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }
})();
