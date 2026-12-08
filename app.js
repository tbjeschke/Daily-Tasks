'use strict';

/*
 * Daily Tasks – Aufgaben mit Timer und Fristen.
 *
 * Drei Aufgabentypen:
 *   daily  – erscheint jeden Tag
 *   weekly – erscheint an den gewählten Wochentagen (days: 1 = Mo … 7 = So)
 *   once   – erscheint ab ihrem Datum (date: "JJJJ-MM-TT"), bis sie erledigt ist
 *
 * Grundregel für die Timer: Es werden NUR Zeitstempel gespeichert
 * (startedAt = Startzeitpunkt, elapsedMs = bis zur letzten Pause verbrauchte Zeit).
 * Die Anzeige wird bei jedem Tick und beim Öffnen aus Date.now() berechnet.
 * Es gibt keinen hochzählenden Sekundenzähler – iOS pausiert Web-Apps im Hintergrund.
 */

(() => {
  const STORE_KEY = 'daily-tasks-v1';
  const BACKUP_KEY = 'daily-tasks-letzte-sicherung';
  const GROUPS_KEY = 'daily-tasks-gruppen';
  const RING_C = 2 * Math.PI * 18; // Umfang des Timer-Rings (r = 18)
  const FREE_ARC = RING_C * 0.14; // Länge des „Sekundenzeigers“ ohne Zeitlimit
  const SOON_MS = 60 * 60 * 1000; // Frist färbt sich eine Stunde vorher orange
  const MAX_LIMIT_MIN = 1440;
  const TICK_MS = 250;
  const KEEP_DONE_DAYS = 7; // erledigte einmalige Aufgaben werden danach gelöscht
  const SWIPE_W = 90; // so weit rutscht eine Karte beim Wischen zur Seite
  const MOVE_MS = 200; // Dauer, mit der eine Karte an ihren neuen Platz gleitet

  const TYPES = ['daily', 'weekly', 'once'];
  const TYPE_NAME = { daily: 'Täglich', weekly: 'Wöchentlich', once: 'Einmalig' };
  const DAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    date: $('#date'),
    tabToday: $('#tabToday'),
    tabAll: $('#tabAll'),
    viewToday: $('#viewToday'),
    viewAll: $('#viewAll'),
    progressBar: $('#progressBar'),
    progressFill: $('#progressFill'),
    progressText: $('#progressText'),
    todayTime: $('#todayTime'),
    main: $('#main'),
    fab: $('#fab'),
    addForm: $('#addForm'),
    newTitle: $('#newTitle'),
    newLimit: $('#newLimit'),
    newDeadline: $('#newDeadline'),
    list: $('#taskList'),
    empty: $('#empty'),
    emptyTitle: $('#emptyTitle'),
    emptyAdd: $('#emptyAdd'),
    taskTpl: $('#taskTpl'),
    rowTpl: $('#rowTpl'),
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

  const groups = {};
  $$('.group', el.viewAll).forEach((g) => {
    groups[g.dataset.type] = {
      box: g,
      list: $('.rows', g),
      count: $('.group-count', g),
      empty: $('.group-empty', g),
    };
  });

  const ICON_PLAY = '<svg class="ico ico-fill" viewBox="0 0 24 24"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z"/></svg>';
  const ICON_PAUSE = '<svg class="ico ico-fill" viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';

  /** Dezente Typ-Symbole: Wiederholungs-Pfeil, Kalender mit Wochentagen, Punkt. */
  const TYPE_ICON = {
    daily:
      '<svg class="ico" viewBox="0 0 24 24"><path d="M17 3l3 3-3 3"/><path d="M4 12v-1a5 5 0 0 1 5-5h11"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v1a5 5 0 0 1-5 5H4"/></svg>',
    weekly:
      '<svg class="ico" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8.5 3v4M15.5 3v4"/><path class="dots" d="M8 14.2h.01M12 14.2h.01M16 14.2h.01M8 17.4h.01M12 17.4h.01"/></svg>',
    once: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/></svg>',
  };

  /* ================= Zeit & Formatierung ================= */

  const pad = (n) => String(n).padStart(2, '0');

  /** Lokales Datum als Schlüssel, z. B. "2026-12-06". */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  /** "2026-12-06" → Date (lokale Mitternacht). */
  function dateOfKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  /** Ganze Tage von a nach b (Sommerzeit-sicher gerundet). */
  const daysBetween = (a, b) => Math.round((dateOfKey(b) - dateOfKey(a)) / 86400000);

  /** Wochentag 1 = Montag … 7 = Sonntag. */
  const isoDay = (d) => d.getDay() || 7;

  function startOfDay(ms) {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  const dateFmt = new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const shortDateFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
  const shortDateYearFmt = new Intl.DateTimeFormat('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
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

  /** Wochentage kurz, z. B. „Mo, Do“ oder „Mo–Fr“. */
  function daysText(days) {
    if (days.length === 7) return 'Jeden Tag';
    const parts = [];
    for (let i = 0; i < days.length; ) {
      let j = i;
      while (j + 1 < days.length && days[j + 1] === days[j] + 1) j++;
      if (j - i >= 2) parts.push(`${DAY_SHORT[days[i] - 1]}–${DAY_SHORT[days[j] - 1]}`);
      else for (let k = i; k <= j; k++) parts.push(DAY_SHORT[days[k] - 1]);
      i = j + 1;
    }
    return parts.join(', ');
  }

  /** Datum kurz: „Heute“, „Morgen“, „Gestern“ oder „Fr., 11. Dez.“ */
  function dateText(key, today = dayKey()) {
    const diff = daysBetween(today, key);
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    if (diff === -1) return 'Gestern';
    const d = dateOfKey(key);
    const sameYear = d.getFullYear() === dateOfKey(today).getFullYear();
    return (sameYear ? shortDateFmt : shortDateYearFmt).format(d);
  }

  const overdueText = (n) => (n <= 1 ? 'Überfällig seit gestern' : `Überfällig seit ${n} Tagen`);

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

  function cleanDate(v) {
    const s = String(v || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    return dayKey(dateOfKey(s)) === s ? s : null; // z. B. 2026-02-31 aussortieren
  }

  function cleanDays(v) {
    if (!Array.isArray(v)) return [];
    const set = new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7));
    return Array.from(set).sort((a, b) => a - b);
  }

  /**
   * Typ, Wochentage und Datum prüfen. Fehlt etwas, wird die Aufgabe nie verworfen:
   * Ohne gültigen Typ oder ohne Wochentage wird sie täglich, ohne Datum gilt heute.
   */
  function cleanSchedule(type, days, date) {
    let ty = TYPES.includes(type) ? type : 'daily';
    const d = cleanDays(days);
    let dt = cleanDate(date);
    if (ty === 'weekly' && !d.length) ty = 'daily';
    if (ty === 'once' && !dt) dt = dayKey();
    return { type: ty, days: ty === 'weekly' ? d : [], date: ty === 'once' ? dt : null };
  }

  function makeTask(title, limitMin, deadline, sched) {
    return {
      id: uid(),
      title,
      type: sched.type,
      days: sched.days,
      date: sched.date,
      limitMin,
      deadline,
      done: false,
      doneAt: null,
      elapsedMs: 0,
      startedAt: null,
      priorMs: 0, // vor dem heutigen Tag gemessene Zeit (nur einmalige Aufgaben über Mitternacht)
      alarmed: false,
    };
  }

  /** Liest eine gespeicherte Aufgabe. Alte Aufgaben ohne Typ werden zu täglichen. */
  function normalizeTask(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = cleanTitle(raw.title);
    if (!title) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    const t = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      title,
      ...cleanSchedule(raw.type, raw.days, raw.date),
      limitMin: cleanLimit(raw.limitMin),
      deadline: cleanDeadline(raw.deadline),
      done: raw.done === true,
      doneAt: num(raw.doneAt) || null,
      elapsedMs: num(raw.elapsedMs),
      startedAt: num(raw.startedAt) || null,
      priorMs: num(raw.priorMs),
      alarmed: raw.alarmed === true,
    };
    if (t.done) t.startedAt = null;
    if (t.done && !t.doneAt) t.doneAt = Date.now();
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

  /* ================= Fälligkeit ================= */

  /** Ist die Aufgabe am Tag `key` in der Liste „Heute“? */
  function isDueOn(t, key) {
    if (t.type === 'daily') return true;
    if (t.type === 'weekly') return t.days.includes(isoDay(dateOfKey(key)));
    // Einmalig: ab dem Datum sichtbar, bis sie erledigt ist; am Tag des Abhakens noch sichtbar.
    if (t.date > key) return false;
    return !t.done || dayKey(new Date(t.doneAt)) === key;
  }

  /** Tage seit dem Datum einer offenen einmaligen Aufgabe (0 = nicht überfällig). */
  function overdueDays(t, key) {
    if (t.type !== 'once' || t.done || t.date >= key) return 0;
    return daysBetween(t.date, key);
  }

  /**
   * Aufgaben für „Heute“: überfällige, dann mit Frist nach Uhrzeit, dann alle übrigen.
   * Erledigte stehen am Ende, in derselben Reihenfolge. Eine überfällige Aufgabe, die heute
   * abgehakt wurde, bleibt in ihrer Gruppe. Wird sie wieder abgewählt, steht sie am alten Platz.
   */
  function todayTasks(key = dayKey()) {
    const rank = (t) => (t.type === 'once' && t.date < key ? 0 : t.deadline ? 1 : 2);
    return state.tasks
      .map((t, i) => ({ t, i, r: rank(t) }))
      .filter(({ t }) => isDueOn(t, key))
      .sort((a, b) => {
        if (a.t.done !== b.t.done) return a.t.done ? 1 : -1;
        if (a.r !== b.r) return a.r - b.r;
        if (a.r === 0 && a.t.date !== b.t.date) return a.t.date < b.t.date ? -1 : 1;
        if (a.r === 1 && a.t.deadline !== b.t.deadline) return a.t.deadline < b.t.deadline ? -1 : 1;
        return a.i - b.i;
      })
      .map(({ t }) => t);
  }

  /** Wann eine Aufgabe erscheint, z. B. „Mo, Do“ oder „Fr., 11. Dez.“ */
  function whenText(t) {
    if (t.type === 'weekly') return daysText(t.days);
    if (t.type === 'once') return daysBetween(dayKey(), t.date) === 1 ? 'morgen' : dateText(t.date);
    return 'jeden Tag';
  }

  /* ================= Tageswechsel ================= */

  /**
   * Prüft das gespeicherte Datum. Ist ein neuer Tag angebrochen:
   * – tägliche und wöchentliche Aufgaben: Häkchen, Timer und gemessene Zeit zurücksetzen,
   *   Zeitlimit und Frist bleiben;
   * – einmalige Aufgaben: offene bleiben (gemessene Zeit bleibt, ein laufender Timer stoppt
   *   um Mitternacht), erledigte verschwinden aus „Heute“ und werden nach 7 Tagen gelöscht.
   */
  function checkDay() {
    const today = dayKey();
    if (state.day === today) return false;
    const midnight = startOfDay(Date.now());
    state.tasks = state.tasks.filter(
      (t) => !(t.type === 'once' && t.done && daysBetween(dayKey(new Date(t.doneAt)), today) >= KEEP_DONE_DAYS),
    );
    state.tasks.forEach((t) => {
      if (t.type === 'once') {
        if (t.startedAt && t.startedAt < midnight) pauseTask(t, midnight);
        t.priorMs = t.elapsedMs;
        return;
      }
      t.done = false;
      t.doneAt = null;
      t.elapsedMs = 0;
      t.startedAt = null;
      t.priorMs = 0;
      t.alarmed = false;
    });
    state.day = today;
    save();
    renderAll();
    return true;
  }

  /* ================= Aktionen ================= */

  function addTask(title, limitMin, deadline, sched) {
    const t = makeTask(title, limitMin, deadline, sched);
    state.tasks.push(t);
    save();
    renderAll();
    return t;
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
    t.priorMs = 0;
    t.alarmed = false;
    save();
    renderAll();
  }

  function updateTask(id, title, limitMin, deadline, sched) {
    const t = findTask(id);
    if (!t) return;
    const now = Date.now();
    t.title = title;
    t.limitMin = limitMin;
    t.deadline = deadline;
    t.type = sched.type;
    t.days = sched.days;
    t.date = sched.date;
    // Heute nicht mehr fällig → ein laufender Timer pausiert.
    if (!isDueOn(t, dayKey())) pauseTask(t, now);
    // Neues Limit noch nicht erreicht → Alarm wieder scharf schalten.
    // Bereits überschritten → rot markieren, aber nicht sofort piepen.
    t.alarmed = limitMin ? elapsedOf(t, now) >= limitMin * 60000 : false;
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

    // Der Fortschritt zählt nur die Aufgaben von heute.
    const due = todayTasks();
    const total = due.length;
    const done = due.filter((t) => t.done).length;
    let label = `${done} von ${total} erledigt`;
    if (!total) label = state.tasks.length ? 'Nichts fällig' : 'Noch keine Aufgaben';
    el.progressText.textContent = label;
    el.progressFill.style.width = total ? `${(done / total) * 100}%` : '0%';
    el.progressBar.setAttribute('aria-valuemax', String(total));
    el.progressBar.setAttribute('aria-valuenow', String(done));
    el.progressBar.setAttribute('aria-valuetext', label);
  }

  function labelActions(li, t) {
    $('[data-action="edit"]', li).setAttribute('aria-label', `„${t.title}“ bearbeiten`);
    $('[data-action="delete"]', li).setAttribute('aria-label', `„${t.title}“ löschen`);
  }

  function renderToday() {
    const list = todayTasks();
    const frag = document.createDocumentFragment();
    list.forEach((t) => {
      const li = el.taskTpl.content.firstElementChild.cloneNode(true);
      li.dataset.id = t.id;
      li.classList.toggle('done', t.done);
      li.classList.toggle('running', Boolean(t.startedAt));
      li.classList.toggle('free', !t.limitMin);

      $('.task-title', li).textContent = t.title;
      const ico = $('.type-ico', li);
      ico.innerHTML = TYPE_ICON[t.type];
      ico.setAttribute('aria-label', TYPE_NAME[t.type]);

      const cb = $('input[type="checkbox"]', li);
      cb.checked = t.done;
      cb.setAttribute('aria-label', `Erledigt: ${t.title}`);
      labelActions(li, t);

      const play = $('.play', li);
      $('.play-ico', play).innerHTML = t.startedAt ? ICON_PAUSE : ICON_PLAY;
      play.setAttribute('aria-label', `${t.startedAt ? 'Timer pausieren' : 'Timer starten'}: ${t.title}`);
      $('[data-action="reset"]', li).setAttribute('aria-label', `Timer zurücksetzen: ${t.title}`);

      const bar = $('.ring-bar', li);
      bar.style.strokeDasharray = t.limitMin ? `${RING_C}` : `${FREE_ARC} ${RING_C - FREE_ARC}`;

      frag.append(li);
    });
    el.list.replaceChildren(frag);
    el.empty.hidden = list.length > 0;
    el.emptyTitle.textContent = state.tasks.length ? 'Heute ist nichts offen' : 'Lege deine erste Aufgabe an';
  }

  function makeRow(t, today) {
    const li = el.rowTpl.content.firstElementChild.cloneNode(true);
    li.dataset.id = t.id;
    $('.type-ico', li).innerHTML = TYPE_ICON[t.type];
    $('.row-title', li).textContent = t.title;
    labelActions(li, t);

    const parts = [];
    if (t.type === 'weekly') parts.push([daysText(t.days)]);
    if (t.type === 'once') {
      const late = overdueDays(t, today);
      if (t.done) parts.push(['Erledigt']);
      else if (late) parts.push([overdueText(late), 'late']);
      else parts.push([dateText(t.date, today)]);
      li.classList.toggle('done', t.done);
    }
    if (t.limitMin) parts.push([`Limit ${humanMin(t.limitMin)}`]);
    if (t.deadline) parts.push([`bis ${t.deadline} Uhr`]);

    const meta = $('.row-meta', li);
    meta.replaceChildren(
      ...parts.map(([txt, cls]) => {
        const s = document.createElement('span');
        s.textContent = txt;
        if (cls) s.className = cls;
        return s;
      }),
    );
    meta.hidden = parts.length === 0;
    return li;
  }

  function renderAllView() {
    const today = dayKey();
    TYPES.forEach((type) => {
      const g = groups[type];
      let list = state.tasks.filter((t) => t.type === type);
      if (type === 'once') {
        // offene zuerst, jeweils nach Datum
        list = list
          .map((t, i) => ({ t, i }))
          .sort((a, b) => Number(a.t.done) - Number(b.t.done) || (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i))
          .map(({ t }) => t);
      }
      const frag = document.createDocumentFragment();
      list.forEach((t) => frag.append(makeRow(t, today)));
      g.list.replaceChildren(frag);
      g.count.textContent = String(list.length);
      g.empty.hidden = list.length > 0;
    });
  }

  const setText = (node, txt) => {
    if (node.textContent !== txt) node.textContent = txt;
  };

  /** Aktualisiert alle zeitabhängigen Teile. Wird bei jedem Tick aufgerufen. */
  function updateLive(now = Date.now()) {
    const today = dayKey(new Date(now));

    for (const li of el.list.children) {
      const t = findTask(li.dataset.id);
      if (!t) continue;
      const spent = elapsedOf(t, now);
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

      // --- Überfällig, Frist & Erledigt-Hinweis
      const meta = $('.task-meta', li);
      const late = overdueDays(t, today);
      const lateNote = $('.overdue-note', li);
      const dl = $('.deadline', li);
      const doneNote = $('.done-note', li);
      lateNote.hidden = !late;
      if (late) setText(lateNote, overdueText(late));
      if (t.done) {
        dl.hidden = true;
        doneNote.hidden = false;
        setText(doneNote, doneText(spent));
      } else {
        doneNote.hidden = true;
        if (t.deadline && !late) {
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
      meta.classList.toggle('is-empty', dl.hidden && doneNote.hidden && lateNote.hidden);
    }

    // Heute verbrachte Zeit aller Aufgaben (ohne Zeit von früheren Tagen)
    let totalMs = 0;
    for (const t of state.tasks) totalMs += Math.max(0, elapsedOf(t, now) - t.priorMs);
    setText(el.todayTime, `Heute mit Aufgaben verbracht: ${humanMin(Math.floor(totalMs / 60000))}`);
  }

  /** Merkt sich, wo jede Karte in „Heute“ gerade steht (leer, wenn der Reiter verborgen ist). */
  function listPositions() {
    const pos = new Map();
    if (el.viewToday.hidden || reduceMotion()) return pos;
    for (const li of el.list.children) pos.set(li.dataset.id, li.getBoundingClientRect().top);
    return pos;
  }

  /**
   * Lässt Karten, die ihren Platz gewechselt haben, vom alten zum neuen Platz gleiten.
   * Die Karte mit dem weitesten Weg, meist die gerade abgehakte, liegt dabei oben.
   */
  function animateMoves(before) {
    if (!before.size) return;
    const moved = [];
    for (const li of el.list.children) {
      const top = before.get(li.dataset.id);
      if (top === undefined) continue;
      const dy = top - li.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) continue;
      li.style.transition = 'none';
      li.style.transform = `translateY(${dy}px)`;
      moved.push({ li, dy });
    }
    if (!moved.length) return;
    const lead = moved.reduce((a, b) => (Math.abs(b.dy) > Math.abs(a.dy) ? b : a));
    lead.li.style.zIndex = '2';
    void el.list.offsetHeight; // Startposition festschreiben, dann losgleiten
    moved.forEach(({ li }) => {
      li.style.transition = `transform ${MOVE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
      li.style.transform = '';
      setTimeout(() => {
        li.style.transition = '';
        li.style.zIndex = '';
      }, MOVE_MS + 40);
    });
  }

  function renderAll() {
    resetSwipe();
    const before = listPositions();
    renderHeader();
    renderToday();
    renderAllView();
    updateLive();
    animateMoves(before);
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

  /* ================= Typ-Auswahl (Hinzufügen & Bearbeiten) ================= */

  /** Verbindet Typ-Auswahl, Wochentage, Datum und „Timer und Frist“ eines Formulars. */
  function scheduleFields(form) {
    const radios = $$('input[name="type"]', form);
    const daysBox = $('.days', form);
    const dayInputs = $$('input', daysBox);
    const dateBox = $('.date-field', form);
    const dateInput = $('.date-input', form);
    const moreBtn = $('.more-btn', form);
    const more = $('.more', form);

    const type = () => (radios.find((r) => r.checked) || radios[0]).value;

    function sync() {
      const ty = type();
      daysBox.hidden = ty !== 'weekly';
      dateBox.hidden = ty !== 'once';
      // Sinnvolle Vorgaben: heutiger Wochentag bzw. heutiges Datum
      if (ty === 'weekly' && !dayInputs.some((i) => i.checked)) dayInputs[isoDay(new Date()) - 1].checked = true;
      if (ty === 'once' && !cleanDate(dateInput.value)) dateInput.value = dayKey();
    }

    function setMore(open) {
      more.hidden = !open;
      moreBtn.setAttribute('aria-expanded', String(open));
    }

    radios.forEach((r) => r.addEventListener('change', sync));
    moreBtn.addEventListener('click', () => setMore(more.hidden));

    return {
      /** Gewählte Werte oder null (dann wurde ein Hinweis gezeigt). */
      get() {
        const ty = type();
        const days = dayInputs.filter((i) => i.checked).map((i) => Number(i.value));
        if (ty === 'weekly' && !days.length) {
          toast('Bitte wähle mindestens einen Wochentag');
          return null;
        }
        return cleanSchedule(ty, days, dateInput.value);
      },
      set(sched, open) {
        radios.forEach((r) => {
          r.checked = r.value === sched.type;
        });
        dayInputs.forEach((i) => {
          i.checked = sched.days.includes(Number(i.value));
        });
        dateInput.value = sched.date || '';
        sync();
        setMore(open);
      },
      openMore: () => setMore(true),
    };
  }

  const addFields = scheduleFields(el.addForm);
  const editFields = scheduleFields(el.editForm);

  /* ================= Hinzufügen ================= */

  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setAddOpen(open) {
    el.addForm.hidden = !open;
    el.fab.classList.toggle('open', open);
    el.fab.setAttribute('aria-expanded', String(open));
    el.fab.setAttribute('aria-label', open ? 'Eingabe schließen' : 'Neue Aufgabe');
    if (open) {
      el.newTitle.value = '';
      el.newLimit.value = '';
      el.newDeadline.value = '';
      addFields.set({ type: 'daily', days: [], date: null }, false); // Standard: Täglich
      el.newTitle.focus({ preventScroll: true });
      el.addForm.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' });
    } else if (el.addForm.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  el.fab.addEventListener('click', () => setAddOpen(el.addForm.hidden));
  el.emptyAdd.addEventListener('click', () => setAddOpen(true));
  el.addForm.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setAddOpen(false);
      el.fab.focus();
    }
  });

  el.addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = cleanTitle(el.newTitle.value);
    if (!title) {
      el.newTitle.focus();
      return;
    }
    const sched = addFields.get();
    if (!sched) return;
    const rawLimit = el.newLimit.value;
    const limit = cleanLimit(rawLimit);
    if (rawLimit !== '' && limit === null) {
      addFields.openMore();
      toast(`Zeitlimit bitte zwischen 1 und ${MAX_LIMIT_MIN} Minuten`);
      el.newLimit.focus();
      return;
    }
    const t = addTask(title, limit, cleanDeadline(el.newDeadline.value), sched);
    // Typ und Tage bleiben für die nächste Aufgabe stehen, der Rest wird geleert.
    el.newTitle.value = '';
    el.newLimit.value = '';
    el.newDeadline.value = '';
    el.newTitle.focus();
    if (!isDueOn(t, dayKey())) toast(`Gespeichert für ${whenText(t)}`);
  });

  /* ================= Reiter: Heute / Alle Aufgaben ================= */

  function setView(view) {
    const all = view === 'all';
    el.tabToday.setAttribute('aria-selected', String(!all));
    el.tabAll.setAttribute('aria-selected', String(all));
    el.tabToday.tabIndex = all ? -1 : 0;
    el.tabAll.tabIndex = all ? 0 : -1;
    el.viewToday.hidden = all;
    el.viewAll.hidden = !all;
    if (openLi) closeSwipe(openLi, false);
  }

  el.tabToday.addEventListener('click', () => setView('today'));
  el.tabAll.addEventListener('click', () => setView('all'));
  el.tabToday.parentElement.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const toAll = el.tabAll.getAttribute('aria-selected') !== 'true';
    setView(toAll ? 'all' : 'today');
    (toAll ? el.tabAll : el.tabToday).focus();
  });

  // Auf- und Zugeklappt-Zustand der Gruppen merken
  let groupState = {};
  try {
    groupState = JSON.parse(localStorage.getItem(GROUPS_KEY)) || {};
  } catch (e) {
    groupState = {};
  }
  Object.entries(groups).forEach(([type, g]) => {
    if (groupState[type] === false) g.box.open = false;
    g.box.addEventListener('toggle', () => {
      groupState[type] = g.box.open;
      if (!g.box.open && openLi && g.box.contains(openLi)) closeSwipe(openLi, false);
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(groupState));
      } catch (e) {
        /* egal */
      }
    });
  });

  /* ================= Wischgeste ================= */

  // Karte nach links wischen → Bearbeiten (grau) und Löschen (rot) erscheinen rechts daneben.
  // Pointer-Events + touch-action: pan-y: Senkrechtes Scrollen bleibt beim Browser,
  // nur klar waagerechte Bewegungen werden zur Wischgeste.

  let openLi = null; // die eine offene Karte
  let drag = null;
  let swallowClickUntil = 0;

  const cardOf = (li) => li.firstElementChild; // .card

  function setOffset(li, x, animate) {
    const card = cardOf(li);
    card.style.transition = animate ? '' : 'none';
    card.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
    if (x < 0) li.classList.add('reveal');
  }

  function openSwipe(li) {
    if (openLi && openLi !== li) closeSwipe(openLi, true);
    setOffset(li, -SWIPE_W, true);
    li.classList.add('open');
    openLi = li;
  }

  function closeSwipe(li, animate) {
    if (!li) return;
    if (armed && li.contains(armed.btn)) disarmDelete();
    setOffset(li, 0, animate);
    li.classList.remove('open');
    if (openLi === li) openLi = null;
    const hide = () => {
      if (!li.classList.contains('open') && !(drag && drag.li === li)) li.classList.remove('reveal');
    };
    if (animate && !reduceMotion()) setTimeout(hide, 220);
    else hide();
  }

  /** Nach dem Neuzeichnen der Listen gibt es keine offene Karte mehr. */
  function resetSwipe() {
    openLi = null;
    drag = null;
    if (armed) {
      clearTimeout(armedTimer);
      armed = null;
    }
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      swallowClickUntil = 0; // jede neue Berührung ist ein eigener Tipp
      const li = target.closest('.swipe');
      const inActions = Boolean(li && target.closest('.actions'));
      // Tipp neben die offene Karte schließt sie; in den Listen löst der Tipp sonst nichts aus.
      if (openLi && li !== openLi) {
        closeSwipe(openLi, true);
        if (target.closest('.tasks, .rows')) swallowClickUntil = performance.now() + 1500;
      }
      if (!li || inActions || el.sheet.open) return;
      drag = {
        li,
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        base: li === openLi ? -SWIPE_W : 0,
        x: li === openLi ? -SWIPE_W : 0,
        axis: null,
        lastX: e.clientX,
        lastT: e.timeStamp,
        vx: 0,
      };
    },
    { passive: true },
  );

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      const dy = e.clientY - drag.y0;
      if (!drag.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) <= Math.abs(dy) * 1.4) {
          drag = null; // eher senkrecht: der Browser scrollt
          return;
        }
        drag.axis = 'x';
        if (openLi && openLi !== drag.li) closeSwipe(openLi, true);
        drag.li.classList.add('reveal');
        try {
          cardOf(drag.li).setPointerCapture(e.pointerId);
        } catch (err) {
          /* nicht nötig */
        }
      }
      let x = drag.base + dx;
      if (x > 0) x = 0;
      if (x < -SWIPE_W) x = -SWIPE_W + (x + SWIPE_W) * 0.25; // leichter Widerstand
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.vx = (e.clientX - drag.lastX) / dt;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
      drag.x = x;
      setOffset(drag.li, x, false);
    },
    { passive: true },
  );

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.axis === 'x') {
      swallowClickUntil = performance.now() + 400;
      const fling = e.type === 'pointerup' ? d.vx : 0;
      const open = fling < -0.4 || (fling <= 0.4 && d.x < -SWIPE_W / 2);
      if (open) openSwipe(d.li);
      else closeSwipe(d.li, true);
    } else if (e.type === 'pointerup' && d.li === openLi) {
      // Tipp auf die offene Karte schließt sie wieder
      closeSwipe(d.li, true);
      swallowClickUntil = performance.now() + 400;
    }
  }
  document.addEventListener('pointerup', endDrag, { passive: true });
  document.addEventListener('pointercancel', endDrag, { passive: true });

  // Während einer waagerechten Wischbewegung nicht zusätzlich scrollen (Safari).
  el.main.addEventListener(
    'touchmove',
    (e) => {
      if (drag && drag.axis === 'x' && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );

  // Ein Tipp, der nur eine Karte geschlossen oder gewischt hat, löst nichts anderes aus.
  document.addEventListener(
    'click',
    (e) => {
      if (performance.now() < swallowClickUntil) {
        swallowClickUntil = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  // Tastatur: Fokus auf Bearbeiten/Löschen öffnet die Karte, Fokus woanders schließt sie.
  document.addEventListener('focusin', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const act = target.closest('.swipe .actions');
    if (act) {
      const li = act.closest('.swipe');
      if (li !== openLi) openSwipe(li);
    } else if (openLi && !openLi.contains(target)) {
      closeSwipe(openLi, true);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openLi && !el.sheet.open) closeSwipe(openLi, true);
  });

  /* ================= Karten-Aktionen ================= */

  let armed = null; // { id, btn } – Löschen wartet auf Bestätigung
  let armedTimer = 0;

  function disarmDelete() {
    clearTimeout(armedTimer);
    if (!armed) return;
    const { id, btn } = armed;
    armed = null;
    btn.classList.remove('armed');
    const t = findTask(id);
    if (t) btn.setAttribute('aria-label', `„${t.title}“ löschen`);
  }

  function onDelete(id, btn) {
    if (armed && armed.id === id && armed.btn === btn) {
      clearTimeout(armedTimer);
      armed = null;
      const li = btn.closest('.swipe');
      if (li && !reduceMotion()) {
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
    armed = { id, btn };
    btn.classList.add('armed');
    btn.setAttribute('aria-label', `„${t.title}“ wirklich löschen? Zum Bestätigen erneut tippen`);
    armedTimer = setTimeout(disarmDelete, 3000);
  }

  el.list.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-action="done"]');
    if (!cb) return;
    const li = cb.closest('.swipe');
    const id = li.dataset.id;
    const hadFocus = document.activeElement === cb;
    disarmDelete();
    setDone(id, cb.checked);
    // Die Karte wird neu gezeichnet und wandert: der Fokus wandert mit.
    if (hadFocus) {
      const box = el.list.querySelector(`.swipe[data-id="${CSS.escape(id)}"] [data-action="done"]`);
      if (box) box.focus({ preventScroll: true });
    }
  });

  function onCardClick(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const li = btn.closest('.swipe');
    if (!li) return;
    const id = li.dataset.id;
    const action = btn.dataset.action;
    if (action !== 'delete') disarmDelete();
    if (action === 'timer') toggleTimer(id);
    else if (action === 'reset') resetTimer(id);
    else if (action === 'edit') {
      closeSwipe(li, true);
      openEdit(id);
    } else if (action === 'delete') onDelete(id, btn);
  }
  el.list.addEventListener('click', onCardClick);
  el.viewAll.addEventListener('click', onCardClick);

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
    editFields.set(t, Boolean(t.limitMin || t.deadline));
    syncClearDeadline();
    // Fokus nicht auf dem Stift lassen, sonst öffnet sich die Karte nach dem Schließen wieder.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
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
    const sched = editFields.get();
    if (!sched) return;
    const rawLimit = el.editLimit.value;
    const limit = cleanLimit(rawLimit);
    if (rawLimit !== '' && limit === null) {
      editFields.openMore();
      toast(`Zeitlimit bitte zwischen 1 und ${MAX_LIMIT_MIN} Minuten`);
      el.editLimit.focus();
      return;
    }
    const id = editingId;
    updateTask(id, title, limit, cleanDeadline(el.editDeadline.value), sched);
    closeEdit();
    const t = findTask(id);
    toast(t && !isDueOn(t, dayKey()) ? `Gespeichert für ${whenText(t)}` : 'Änderungen gespeichert');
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
      format: 2,
      exportedAt: new Date().toISOString(),
      // Erledigte einmalige Aufgaben sind abgeschlossen und kommen nicht ins Backup.
      tasks: state.tasks
        .filter((t) => !(t.type === 'once' && t.done))
        .map((t) => ({
          title: t.title,
          type: t.type,
          days: t.days,
          date: t.date,
          limitMin: t.limitMin,
          deadline: t.deadline,
        })),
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

  /** Liest Backups im neuen und im alten Format (ohne Typ → täglich). */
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
        if (!title) return null;
        return makeTask(title, cleanLimit(r.limitMin), cleanDeadline(r.deadline), cleanSchedule(r.type, r.days, r.date));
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

  /* ================= Gleitender Textcursor ================= */

  /**
   * Wie in Word: Beim Schreiben springt der Cursor nicht von Buchstabe zu Buchstabe,
   * er gleitet. Der echte Cursor wird unsichtbar, ein eigener Strich folgt der
   * Schreibposition. Ist Text markiert, verschwindet er wie der echte Cursor.
   */
  const caretMirror = document.createElement('span');
  caretMirror.className = 'caret-mirror';
  caretMirror.setAttribute('aria-hidden', 'true');
  document.body.append(caretMirror);
  const CARET_FONT = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'letterSpacing',
    'wordSpacing', 'fontKerning', 'fontFeatureSettings', 'fontVariantNumeric', 'textTransform', 'textRendering'];

  function smoothCaret(input) {
    const host = input.parentElement;
    const caret = document.createElement('span');
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');
    host.classList.add('caret-host');
    host.append(caret);
    input.classList.add('caret-input');

    let raf = 0;
    let idle = 0;
    let last = '';
    let shown = false;
    let cs = null;

    function hide() {
      caret.classList.remove('on', 'typing');
      shown = false;
    }

    // Prüft jedes Bild, ob sich Text, Cursor oder Scroll-Lage geändert haben.
    // So folgt der Strich auch Autokorrektur, Diktat und dem Leertasten-Trackpad auf dem iPhone.
    function frame() {
      raf = requestAnimationFrame(frame);
      const s = input.selectionStart;
      const e = input.selectionEnd;
      const key = `${s}|${e}|${input.value}|${input.scrollLeft}|${input.clientWidth}|${input.offsetLeft}|${input.offsetTop}`;
      if (key === last) return;
      last = key;
      if (s === null || s !== e) {
        hide();
        return;
      }

      caretMirror.textContent = input.value.slice(0, s);
      const width = caretMirror.getBoundingClientRect().width;
      const start = input.clientLeft + parseFloat(cs.paddingLeft);
      const end = input.clientLeft + input.clientWidth - parseFloat(cs.paddingRight);
      const x = Math.min(Math.max(start + width - input.scrollLeft, start), end);
      const h = Math.round(parseFloat(cs.fontSize) * 1.25);
      const y = (input.offsetHeight - h) / 2;
      const pos = `translate(${(input.offsetLeft + x - 1).toFixed(2)}px, ${(input.offsetTop + y).toFixed(2)}px)`;
      caret.style.height = `${h}px`;
      if (shown) {
        caret.style.transform = pos;
      } else {
        // Beim Erscheinen sofort an Ort und Stelle, nicht von irgendwo hergleiten
        caret.style.transition = 'none';
        caret.style.transform = pos;
        void caret.offsetWidth;
        caret.style.transition = '';
        caret.classList.add('on');
        shown = true;
      }
      // Beim Schreiben ruhig stehen, erst in der Pause blinken
      caret.classList.add('typing');
      clearTimeout(idle);
      idle = setTimeout(() => caret.classList.remove('typing'), 500);
    }

    input.addEventListener('focus', () => {
      cs = getComputedStyle(input);
      CARET_FONT.forEach((p) => {
        caretMirror.style[p] = cs[p];
      });
      last = '';
      cancelAnimationFrame(raf);
      frame();
    });
    input.addEventListener('blur', () => {
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      hide();
    });
  }

  [el.newTitle, el.editTitle, el.newLimit, el.editLimit].forEach(smoothCaret);

  /* ================= Start ================= */

  $$('[data-icon]').forEach((node) => {
    node.innerHTML = TYPE_ICON[node.dataset.icon] || '';
  });

  if (!checkDay()) renderAll(); // gespeichertes Datum prüfen, ggf. Tages-Reset
  save(); // alte Daten liegen danach im neuen Format vor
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
