# Daily Tasks – Anleitung

Deine täglichen, wöchentlichen und einmaligen Aufgaben mit Timer und Fristen
als App auf dem iPhone. Alles läuft im Browser, ohne Server. Deine Daten
bleiben auf deinem iPhone.

---

## 1. Was im Ordner liegt

| Datei / Ordner        | Wofür                                                     |
|-----------------------|-----------------------------------------------------------|
| `index.html`          | Die Seite selbst                                          |
| `style.css`           | Aussehen (grün-schwarz, Dark Mode folgt dem iPhone)       |
| `app.js`              | Aufgabentypen, Timer, Fristen, Reset, Wischgeste, Backup  |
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

### Zwei Reiter
Unter dem Datum stehen zwei Reiter:
- **Heute** zeigt nur, was heute fällig ist. Reihenfolge: zuerst überfällige
  Aufgaben, dann Aufgaben mit Frist nach Uhrzeit, dann alle übrigen.
  Erledigte Aufgaben rutschen ans Ende, in derselben Reihenfolge. Offene
  stehen so immer oben.
- **Alle Aufgaben** zeigt alles in drei Gruppen: **Täglich**, **Wöchentlich**,
  **Einmalig**. Tippe auf eine Gruppe, um sie auf- oder zuzuklappen.
  Wöchentliche Aufgaben zeigen ihre Tage (z. B. „Mo, Do“), einmalige ihr Datum.

### Drei Aufgabentypen
| Typ | Erscheint | Symbol |
|---|---|---|
| **Täglich** | jeden Tag | Wiederholungs-Pfeil |
| **Wöchentlich** | nur an den gewählten Wochentagen, z. B. Mo und Do | Kalender |
| **Einmalig** | an ihrem Datum – bleibt sichtbar, bis du sie erledigst | Punkt |

Eine einmalige Aufgabe, die du nicht erledigst, steht an den Folgetagen ganz
oben mit dem Hinweis **„Überfällig seit 2 Tagen“**. Nach dem Abhaken
verschwindet sie am nächsten Tag aus „Heute“.

### Aufgabe anlegen
1. Unten rechts auf den runden **+**-Knopf tippen. Oben öffnet sich das
   Eingabefeld.
2. Titel eintippen.
3. Darunter den Typ wählen: **Täglich** (Standard), **Wöchentlich** oder
   **Einmalig**.
   - Bei **Wöchentlich** erscheinen sieben runde Knöpfe **Mo** bis **So** –
     die gewünschten Tage antippen.
   - Bei **Einmalig** erscheint ein Datumsfeld mit dem heutigen Datum.
4. Optional **Timer und Frist** antippen:
   - **Zeitlimit in Min** – z. B. `25`. Leer lassen = Stoppuhr ohne Limit.
   - **Frist bis** – eine Uhrzeit, z. B. 18:00.
5. Auf das grüne **+** tippen oder Return drücken.

Das Feld bleibt offen, damit du gleich die nächste Aufgabe eintragen kannst.
Der runde Knopf unten rechts (jetzt ein **×**) schließt es wieder.
Ist eine neue Aufgabe heute nicht fällig, meldet die App kurz, wann sie
erscheint, z. B. „Gespeichert für Mo, Do“.

Beim Schreiben gleitet der grüne Cursor weich von Buchstabe zu Buchstabe,
wie in Word. Das gilt für den Titel und das Zeitlimit, beim Anlegen und beim
Bearbeiten. Solange du tippst, steht er ruhig, in der Pause blinkt er.

### Abhaken
Kreis links antippen. Die Aufgabe wird grau und durchgestrichen, ihr Timer
stoppt, und die Zeit bleibt sichtbar („Erledigt in 18 Min“). Die Karte
gleitet ans Ende der Liste. Nochmal antippen hebt das Häkchen wieder auf, und
die Aufgabe springt an ihren alten Platz zurück.

### Bearbeiten und Löschen: nach links wischen
1. Eine Aufgabe **nach links wischen**. Die Karte rutscht zur Seite, rechts
   erscheinen zwei Knöpfe:
   - oben grau mit **Stift** = Bearbeiten
   - unten rot mit **Papierkorb** = Löschen
2. **Stift:** Titel, Typ, Wochentage, Datum, Zeitlimit und Frist ändern →
   **Speichern**. „Frist entfernen“ löscht die Uhrzeit.
3. **Papierkorb:** Der Knopf zeigt „Löschen?“ → innerhalb von 3 Sekunden
   nochmal tippen. Sonst passiert nichts.
4. Schließen: Karte **nach rechts wischen** oder **daneben tippen**.
   Es ist immer nur eine Karte offen.

Das funktioniert in beiden Reitern. Wische **waagerecht** – schräge oder
senkrechte Bewegungen scrollen ganz normal. Haken, Start-Knopf und Stoppuhr
reagieren weiter auf einfaches Antippen.

### Timer
- **Start** – ein Tipp genügt. Es läuft immer nur ein Timer; startest du einen
  anderen, pausiert der laufende automatisch.
- **Pause** / **Weiter** – derselbe Knopf.
- **↺** – setzt die gemessene Zeit dieser Aufgabe auf null.
- Mit Zeitlimit zählt die Anzeige rückwärts, der Ring füllt sich.
  Ist die Zeit um, wird die Karte rot, es ertönt ein kurzer Ton und die Anzeige
  zählt als Überzeit weiter, z. B. `+02:14`.
- Ohne Zeitlimit zählt die Anzeige vorwärts.

### Fristen
Die Karte zeigt die Restzeit bis zur Uhrzeit. Eine Stunde vorher wird die
Anzeige **orange**, danach **rot** mit „Überfällig“.

### Kopfbereich
Fortschrittsbalken mit „3 von 7 erledigt“ – er zählt nur die Aufgaben von
heute. Darunter die gesamte Zeit, die du heute mit Aufgaben verbracht hast.
Ist heute nichts fällig, zeigt die Liste „Heute ist nichts offen“ mit einem
Knopf zum Hinzufügen.

### Neuer Tag
Nach Mitternacht gilt:
- **Täglich und wöchentlich:** Häkchen, Timer und gemessene Zeiten starten bei
  null. Zeitlimits und Fristen bleiben.
- **Einmalig, noch offen:** bleibt in „Heute“ und zeigt, seit wie vielen Tagen
  sie überfällig ist. Die gemessene Zeit bleibt erhalten, ein laufender Timer
  stoppt um Mitternacht.
- **Einmalig, erledigt:** verschwindet aus „Heute“ und wird nach 7 Tagen
  gelöscht. Bis dahin siehst du sie durchgestrichen unter „Alle Aufgaben“.

Das prüft die App beim Öffnen und auch, während sie offen ist.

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
Ein Backup schützt deine Aufgaben mit Typ, Wochentagen, Datum, Zeitlimit und
Frist.

**Exportieren**
1. In der App ganz nach unten scrollen → **Backup exportieren**.
2. Im Teilen-Menü **In Dateien sichern** wählen.
3. Einen Ordner wählen, am besten in **iCloud Drive** → **Sichern**.
   Die Datei heißt z. B. `daily-tasks-backup-2026-12-06.json`.

Erledigte einmalige Aufgaben sind abgeschlossen und kommen nicht mit ins Backup.

**Importieren**
1. **Backup importieren** antippen.
2. Die `.json`-Datei in der Dateien-App auswählen.
3. Die Rückfrage bestätigen. **Achtung:** Der Import ersetzt deine aktuellen
   Aufgaben.

Auch **alte Backups** aus der ersten Version lassen sich importieren. Ihre
Aufgaben werden zu täglichen Aufgaben.

Unter den Knöpfen steht, wann du zuletzt gesichert hast. Nach 14 Tagen ohne
Backup färbt sich der Hinweis orange. Ein Backup pro Woche ist eine gute Routine.

---

## 7. Neue Version veröffentlichen und auf dem iPhone aktualisieren

### Veröffentlichen
Im Projektordner am PC (PowerShell), nacheinander:

```powershell
git add index.html style.css app.js service-worker.js ANLEITUNG.md
```
```powershell
git commit -m "Aufgabentypen, Reiter und Wischgeste"
```
```powershell
git push
```

Statt per Git geht es auch auf github.com im Repository über
**Add file → Upload files** (gleicher Dateiname überschreibt) → **Commit changes**.

Danach 1–2 Minuten warten. Ob die neue Version online ist, siehst du am PC
unter der App-Adresse: Unter dem Datum stehen jetzt die Reiter
**Heute** und **Alle Aufgaben**.

### Auf dem iPhone aktualisieren
1. Die App über das Icon auf dem Home-Bildschirm öffnen – **mit Internet**.
   Sie lädt die neue Version automatisch.
2. Siehst du noch keine Reiter: App im App-Umschalter ganz nach oben
   wegwischen und neu öffnen.
3. **Nicht** löschen und neu installieren – dabei gingen deine Aufgaben
   verloren. Das Icon bleibt einfach, wie es ist.

Deine bisherigen Aufgaben übernimmt die neue Version automatisch als
**tägliche** Aufgaben. Es geht nichts verloren. Sicherheitshalber vorher ein
Backup exportieren schadet trotzdem nicht.

### Später weitere Änderungen
Gleicher Ablauf: Datei ändern, hochladen, App neu öffnen. Fügst du **neue
Dateien** hinzu, trage sie in `service-worker.js` in die Liste `ASSETS` ein und
erhöhe `CACHE_VERSION` (aktuell `tasks-v2`, dann `tasks-v3`).

---

## 8. Am PC testen (optional)

Voraussetzung: Node.js ist installiert. Im Projektordner:

```powershell
node .claude/serve.js
```

Dann im Browser <http://localhost:5173> öffnen. In den Entwicklertools
(F12 → Gerätesymbol) kannst du die iPhone-Ansicht einschalten. Wischen geht
dort mit gedrückter Maustaste.

---

## 9. Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| „Zum Home-Bildschirm“ fehlt | Seite in **Safari** öffnen, nicht in einer anderen App. Im Teilen-Menü ganz nach unten scrollen. |
| App öffnet sich mit Safari-Leisten | Icon löschen und neu hinzufügen; Schalter „Als Web-App öffnen“ eingeschaltet lassen. Vorher Backup exportieren! |
| Noch die alte Version ohne Reiter | App mit Internet öffnen, im App-Umschalter schließen und neu öffnen. Ein paar Minuten nach dem Hochladen nochmal probieren. |
| Wischen öffnet nichts | Waagerecht über die Karte wischen, nicht schräg. Senkrechte Bewegungen scrollen die Liste. |
| Eine Aufgabe fehlt in „Heute“ | Unter **Alle Aufgaben** nachsehen: Wöchentliche erscheinen nur an ihren Tagen, einmalige erst ab ihrem Datum. |
| Kein Ton | Stummschalter, Lautstärke, App muss offen und der Bildschirm an sein. Einmal in der App irgendwo tippen – iOS gibt Ton erst nach einer Berührung frei. |
| Aufgaben sind weg | Backup importieren (Abschnitt 6). |
| Offline startet nichts | Die App muss einmal mit Internet vom Home-Bildschirm geöffnet worden sein. |
| Icon fehlt / ist grau | Prüfen, ob der Ordner `icons` auf GitHub liegt. Danach Icon vom Home-Bildschirm löschen und neu hinzufügen. |
