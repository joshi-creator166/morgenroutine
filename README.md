# Morgen- und Abendroutine

Web-App fürs iPhone: Routine Schritt für Schritt abhaken. Zwei Apps aus einem Code:

- **Morgen** (Hauptordner, warmes Orange, Häkchen-Icon)
- **Abend** (Ordner `abend/`, ruhiges Nachtblau und Lavendel, Mond-Icon)

Beide laufen vom Home-Bildschirm wie eigene Apps, auch offline, mit getrennten Steps.
Deine Steps und Häkchen liegen nur auf dem iPhone.

## Tests ausführen

Voraussetzung: Node.js (ab Version 22). Im Ordner `morgenroutine`:

```powershell
npm test
```

Getestet wird die Kernlogik in `src/routine.js`: Anlegen, Bearbeiten, Umsortieren, Löschen, Abhaken,
täglicher Reset um 3:00 Uhr, Speichern über einen Neustart, getrennte Speicher für Morgen und Abend
und Umgang mit kaputten gespeicherten Daten.

## Am PC ausprobieren

```powershell
npm start
```

Dann `http://localhost:4173` (Morgen) bzw. `http://localhost:4173/abend/` (Abend) im Browser öffnen.

## Aufs iPhone bringen (einmalig, kostenlos über GitHub Pages)

1. Auf github.com ein kostenloses Konto anlegen (falls noch keins da ist).
2. Oben rechts **+ → New repository**. Name z. B. `morgenroutine`, **Public**, dann **Create repository**.
3. Auf der leeren Repo-Seite **uploading an existing file** anklicken und den **Inhalt** des Ordners
   `morgenroutine` hineinziehen (nicht den Ordner selbst; die Unterordner `abend`, `src`, `icons`, `test`, `tools` mit).
   Dann **Commit changes**.
4. **Settings → Pages**. Unter *Build and deployment*: Source **Deploy from a branch**, Branch **main**,
   Ordner **/ (root)**, **Save**.
5. Nach ein bis zwei Minuten steht oben die Adresse, z. B. `https://DEINNAME.github.io/morgenroutine/`.
6. Auf dem iPhone die Adresse in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm** → **Hinzufügen**.
7. Für den Abend dasselbe mit der Adresse plus `abend/`, also `https://DEINNAME.github.io/morgenroutine/abend/`.
   Dann hast du zwei Icons: **Morgen** und **Abend**.
8. Ab jetzt die Apps über die Icons starten. Sie laufen dann auch ohne Internet.

Wichtig:
- Nur der Programmcode liegt öffentlich auf GitHub. Deine Steps werden nie hochgeladen.
- Die Daten gehören zum Icon auf dem Home-Bildschirm. **Icon löschen = Steps weg.**
- Die Version im Safari-Tab und die Version vom Home-Bildschirm haben getrennte Daten. Immer übers Icon starten.

## Steps anpassen

- **Bearbeiten** oben rechts antippen.
- Neuer Step: unten eintippen, **Hinzufügen** (oder Enter). Das Feld bleibt aktiv, so gehen mehrere hintereinander.
- Umbenennen: auf den Text tippen und ändern.
- Reihenfolge: Pfeile ▲ ▼.
- Löschen: Mülleimer, dann bestätigen.
- **Fertig** antippen, um zurück zur Abhak-Liste zu kommen.

Ist der letzte Step abgehakt, läuft vom Häkchen aus eine Farbwelle über den Screen, danach steht ein
Abschluss-Satz (pro Tag ein anderer, Listen `celebrationLines` in `src/config.js`).
Abends ist die Welle langsamer und in Nachtblau, mit Mond statt Häkchen. „Liste ansehen“ führt
zurück; beim nächsten Öffnen am selben Tag steht der Abschluss-Screen wieder da, ohne Animation.

Häkchen gelten für einen Tag. Ab 3:00 Uhr nachts beginnt ein neuer Tag, alle Häkchen sind dann wieder offen.
Das passt für beide: Wer die Abendroutine erst um 0:30 Uhr abschließt, zählt noch zum Vortag.
Die Uhrzeit steht in `src/routine.js` als `DEFAULT_RESET_HOUR`.

## Neue Version veröffentlichen

1. Geänderte Dateien bei GitHub erneut hochladen (gleiche Stelle, überschreibt).
2. In `sw.js` die `VERSION` erhöhen (z. B. `v1` → `v2`), damit der Offline-Cache erneuert wird.
3. Auf dem iPhone die App zweimal öffnen: beim ersten Start lädt sie die neue Version im Hintergrund,
   beim zweiten ist sie da.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/routine.js` | Kernlogik: Steps, Häkchen, Tageswechsel, Speichern. Kein Browser-Code, voll getestet. |
| `src/app.js` | Oberfläche: zeichnet Listen, reicht Taps an `routine.js` weiter. Gleich für Morgen und Abend. |
| `src/config.js` | Was Morgen und Abend unterscheidet: Speicher-Schlüssel und alle Texte. |
| `index.html`, `abend/index.html` | Die zwei Seiten. `<body data-routine="morgen|abend">` wählt die Routine. |
| `styles.css` | Aussehen, hell und dunkel nach iPhone-Einstellung. Abend-Farben unter `body[data-routine="abend"]`. |
| `sw.js` | Service Worker: hält die App-Dateien für den Offline-Betrieb vor. |
| `manifest.webmanifest`, `abend/manifest.webmanifest`, `icons/` | Name und Icon für den Home-Bildschirm. Icons neu bauen: `npm run icons`. |
| `test/routine.test.js` | Tests für die Kernlogik (`node --test`, keine Abhängigkeiten). |
| `tools/serve.mjs` | Kleiner Webserver zum Ausprobieren am PC. |

Gespeichert wird im `localStorage` unter `morgenroutine.v1` bzw. `abendroutine.v1`. Sind die Daten unlesbar,
startet die App leer und legt den alten Inhalt unter `<schlüssel>.defekt` ab, statt ihn zu löschen.

Eine dritte Routine (z. B. Training) wäre: Eintrag in `src/config.js`, Ordner wie `abend/` kopieren und
`data-routine` setzen, Farben in `styles.css`, Icon-Variante in `tools/make-icons.mjs`, Dateien in `sw.js`.
