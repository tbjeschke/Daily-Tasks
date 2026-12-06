# Daily Tasks – Anleitung

Deine Tagesaufgaben mit Timer und Fristen als App auf dem iPhone.
Alles läuft im Browser, ohne Server. Deine Daten bleiben auf deinem iPhone.

---

## 1. Was im Ordner liegt

| Datei / Ordner        | Wofür                                                     |
|-----------------------|-----------------------------------------------------------|
| `index.html`          | Die Seite selbst                                          |
| `style.css`           | Aussehen (grün-schwarz, Dark Mode folgt dem iPhone)       |
| `app.js`              | Aufgaben, Timer, Fristen, Reset, Backup                   |
| `manifest.json`       | Macht die Seite zur installierbaren App                   |
| `service-worker.js`   | Speichert alle Dateien, damit die App offline startet     |
| `icons/`              | App-Icons (180 × 180 und 512 × 512 Pixel)                 |
| `.claude/`            | Nur zum Testen auf dem PC – wird nicht hochgeladen        |

---

## 2. Online mit GitHub Pages

iOS installiert Web-Apps nur von einer **HTTPS-Adresse**. GitHub Pages liefert
dir die kostenlos.

- **Code:** `https://github.com/BENUTZERNAME/Daily-Tasks` (öffentlich)
- **App-Adresse:** `https://BENUTZERNAME.github.io/Daily-Tasks/`

`BENUTZERNAME` steht für dein GitHub-Konto.

Öffentlich sichtbar ist nur der Programmcode – **nicht deine Aufgaben**.
Die speichert die App ausschließlich auf deinem iPhone.

### Einmalig einrichten (Knöpfe auf GitHub sind englisch)
1. Repository auf öffentlich stellen: **Settings** → ganz unten
   **Danger Zone** → **Change visibility** → **Make public** → bestätigen.
   GitHub Pages ist im kostenlosen Konto nur für öffentliche Repositories
   verfügbar.
2. Links im Menü **Pages** → **Build and deployment** → **Source**:
   **Deploy from a branch**.
3. **Branch**: `main` und Ordner `/ (root)` → **Save**.
4. 1–2 Minuten warten. Dann die App-Adresse am PC öffnen: Du solltest das
   Datum groß im schwarzen Kopf sehen. Bei „404“ noch eine Minute warten.

---

## 3. Auf dem iPhone installieren

1. Öffne die App-Adresse (`https://BENUTZERNAME.github.io/Daily-Tasks/`) in **Safari**.
2. Warte, bis die Seite vollständig geladen ist.
3. Tippe auf **Teilen** (Quadrat mit Pfeil nach oben).
   Bei neueren iOS-Versionen steckt „Teilen“ im Menü **•••** unten rechts.
4. Wähle **Zum Home-Bildschirm**. Ist ein Schalter **Als Web-App öffnen**
   zu sehen, lass ihn eingeschaltet.
5. Name „Daily Tasks“ lassen oder ändern → **Hinzufügen**.
6. Öffne die App **einmal mit Internet** über das neue Icon. Danach startet sie
   auch offline, im Vollbild ohne Safari-Leisten.

> **Wichtig:** Die App vom Home-Bildschirm hat einen eigenen Speicher.
> Aufgaben, die du im normalen Safari-Tab angelegt hast, erscheinen dort nicht.
> Lege deine Aufgaben direkt in der installierten App an – oder übertrage sie
> per Backup (Abschnitt 6).

---

## 4. Bedienung

**Aufgabe anlegen:** Oben ins Feld „Was steht heute an?“ tippen. Darunter
erscheinen zwei optionale Felder:
- **Zeitlimit in Min** – z. B. `25`. Leer lassen = Stoppuhr ohne Limit.
- **Frist bis** – eine Uhrzeit, z. B. 18:00.

Dann auf **+** tippen oder Return drücken.

**Abhaken:** Kreis links antippen. Die Aufgabe wird grau und durchgestrichen,
ihr Timer stoppt, und die Zeit bleibt sichtbar („Erledigt in 18 Min“).
Nochmal antippen hebt das Häkchen wieder auf.

**Bearbeiten:** Stift antippen. Titel, Zeitlimit und Frist ändern → **Speichern**.
„Frist entfernen“ löscht die Uhrzeit.

**Löschen:** Papierkorb antippen → Button wird rot mit „Löschen?“ →
innerhalb von 3 Sekunden nochmal tippen. Sonst passiert nichts.

**Timer:**
- **Start** – ein Tipp genügt. Es läuft immer nur ein Timer; startest du einen
  anderen, pausiert der laufende automatisch.
- **Pause** / **Weiter** – derselbe Knopf.
- **↺** – setzt die gemessene Zeit dieser Aufgabe auf null.
- Mit Zeitlimit zählt die Anzeige rückwärts, der Ring füllt sich.
  Ist die Zeit um, wird die Karte rot, es ertönt ein kurzer Ton und die Anzeige
  zählt als Überzeit weiter, z. B. `+02:14`.
- Ohne Zeitlimit zählt die Anzeige vorwärts.

**Fristen:** Die Karte zeigt die Restzeit bis zur Uhrzeit. Eine Stunde vorher
wird die Anzeige **orange**, danach **rot** mit „Überfällig“.

**Kopfbereich:** Fortschrittsbalken mit „3 von 7 erledigt“ und darunter die
gesamte Zeit, die du heute mit Aufgaben verbracht hast.

**Neuer Tag:** Nach Mitternacht werden alle Häkchen, Timer und gemessenen
Zeiten zurückgesetzt. Aufgaben, Zeitlimits und Fristen bleiben. Das prüft die
App beim Öffnen und auch, während sie offen ist.

---

## 5. Was der Alarm kann – und was nicht

- Timer **zählen korrekt weiter**, auch wenn du die App schließt oder das
  iPhone sperrst. Die App speichert nur Zeitstempel und rechnet beim Öffnen
  die richtige Zeit aus.
- Der **Ton** ertönt aber nur, solange die App **geöffnet und der Bildschirm an**
  ist. Ist das Limit abgelaufen, während die App zu war, siehst du beim Öffnen
  die rote Karte mit der Überzeit.
- Für Benachrichtigungen im Hintergrund bräuchte es einen Server mit
  Push-Diensten. Das ist bewusst nicht eingebaut.
- **Stummschalter** aus und **Lautstärke** hoch, sonst bleibt der Ton stumm.
- **Vibration:** Safari auf dem iPhone unterstützt keine echte Vibration aus
  Web-Apps. Ab iOS 18 versucht die App ein kurzes haptisches Feedback – das
  klappt nicht auf jedem Gerät. Auf Android vibriert es normal.
- Tipp für lange Timer: **Einstellungen → Anzeige & Helligkeit →
  Automatische Sperre** länger stellen, damit der Bildschirm an bleibt.

---

## 6. Datensicherung (Backup)

iOS kann Website-Daten löschen, wenn du die App lange nicht öffnest.
Ein Backup schützt deine Aufgaben, Zeitlimits und Fristen.

**Exportieren**
1. In der App ganz nach unten scrollen → **Backup exportieren**.
2. Im Teilen-Menü **In Dateien sichern** wählen.
3. Einen Ordner wählen, am besten in **iCloud Drive** → **Sichern**.
   Die Datei heißt z. B. `daily-tasks-backup-2026-12-06.json`.

**Importieren**
1. **Backup importieren** antippen.
2. Die `.json`-Datei in der Dateien-App auswählen.
3. Die Rückfrage bestätigen. **Achtung:** Der Import ersetzt deine aktuellen
   Aufgaben.

Unter den Knöpfen steht, wann du zuletzt gesichert hast. Nach 14 Tagen ohne
Backup färbt sich der Hinweis orange. Ein Backup pro Woche ist eine gute Routine.

---

## 7. Später etwas ändern (Updates)

1. Datei am PC ändern.
2. Änderung zu GitHub hochladen – entweder im Projektordner per Git:

   ```powershell
   git add -A
   ```
   ```powershell
   git commit -m "Beschreibung der Änderung"
   ```
   ```powershell
   git push
   ```

   oder auf github.com im Repository über **Add file → Upload files**
   (gleicher Dateiname überschreibt) → **Commit changes**.
3. 1–2 Minuten warten, bis GitHub Pages die neue Version veröffentlicht hat.
   Beim nächsten Öffnen mit Internet lädt die App sie automatisch.
4. Falls noch die alte Version erscheint: App im App-Umschalter ganz schließen
   und neu öffnen.

Fügst du **neue Dateien** hinzu, trage sie in `service-worker.js` in die Liste
`ASSETS` ein und erhöhe `CACHE_VERSION` (z. B. auf `tasks-v2`).

---

## 8. Am PC testen (optional)

Voraussetzung: Node.js ist installiert. Im Projektordner:

```powershell
node .claude/serve.js
```

Dann im Browser <http://localhost:5173> öffnen. In den Entwicklertools
(F12 → Gerätesymbol) kannst du die iPhone-Ansicht einschalten.

---

## 9. Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| „Zum Home-Bildschirm“ fehlt | Seite in **Safari** öffnen, nicht in einer anderen App. Im Teilen-Menü ganz nach unten scrollen. |
| App öffnet sich mit Safari-Leisten | Icon löschen und neu hinzufügen; Schalter „Als Web-App öffnen“ eingeschaltet lassen. |
| Kein Ton | Stummschalter, Lautstärke, App muss offen und der Bildschirm an sein. Einmal in der App irgendwo tippen – iOS gibt Ton erst nach einer Berührung frei. |
| Aufgaben sind weg | Backup importieren (Abschnitt 6). |
| Offline startet nichts | Die App muss einmal mit Internet vom Home-Bildschirm geöffnet worden sein. |
| Icon fehlt / ist grau | Prüfen, ob der Ordner `icons` auf GitHub liegt. Danach Icon vom Home-Bildschirm löschen und neu hinzufügen. |
