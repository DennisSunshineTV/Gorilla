# GORILLA

Ein 3D-Survival-Horror-Spiel im Browser: Du bist allein in einem dunklen Wald – und etwas Großes jagt dich.

Gebaut wie Abyssal: reines JavaScript mit [Three.js](https://threejs.org/) und [Vite](https://vite.dev/), ohne Spiel-Engine. Modelle, Texturen, Geräusche und Musik entstehen aus Code – es gibt keine Bild-, Modell- oder Audiodateien.

> **Stand:** Schritt 0.1 (Fundament) – eine Nachtszene zum Umsehen. Der Gesamtplan steht in [Docs/Entwicklungsplan.md](Docs/Entwicklungsplan.md).

## Starten

Voraussetzung: [Node.js](https://nodejs.org/) 20.19 oder neuer.

```bash
npm install        # einmalig: Pakete installieren
npm run dev        # Entwicklungsserver starten, dann http://localhost:5173 öffnen
npm run build      # fertige Version in den Ordner dist/ bauen
npm run preview    # gebaute Version unter http://localhost:4173 ansehen
```

## Steuerung (Schritt 0.1)

| Eingabe | Funktion |
|---|---|
| Klick ins Bild | Maus einfangen, dann mit der Maus umsehen |
| Esc | Maus wieder freigeben |
| F3 | Debug-Anzeige: Bildrate, Grafikstufe, Position, Blickrichtung |
| F4 | Grafikstufe wechseln: Niedrig → Mittel → Hoch → Ultra (wird gespeichert) |

Lässt der Browser das Einfangen der Maus nicht zu, siehst du dich ersatzweise mit gedrückter linker Maustaste um.

Zum Testen lässt sich eine Grafikstufe auch über die Adresse wählen, ohne sie zu speichern, z. B. `http://localhost:5173/?quality=hoch`.

## Aufbau

```text
index.html             Canvas, Ebene für Einblendungen, Ladebildschirm
vite.config.js         relative Pfade – der Build läuft auf jedem Webspace
scripts/
  screenshot.mjs       Test-Screenshot der gebauten Version (nur Entwicklung)
src/
  main.js              Start und Fehleranzeige
  style.css            Gestaltung der Einblendungen
  core/                Renderer mit Bildeffekten und Grafikstufen, Eingabe, Einstellungen,
                       Browser-Speicher, Mathe und Rauschen
  world/               Gelände, Nachthimmel
  game/                Spielablauf
  ui/                  Einblendungen (Bedienhinweis, Meldungen, Debug-Anzeige)
```

## Veröffentlichen

`npm run build` erzeugt den Ordner `dist/`. Sein Inhalt läuft auf jedem Webspace, auch in einem Unterordner.

## Test-Screenshot (Entwicklung)

```bash
npm run build
npm run screenshot -- bild.png --wait=4000 --query=quality=hoch --keys=F3
```

Startet die gebaute Version in einem unsichtbaren Microsoft Edge, speichert ein Bildschirmfoto und zeigt die Meldungen der Browser-Konsole.
