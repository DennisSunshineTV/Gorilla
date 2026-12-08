# GORILLA

Ein 3D-Survival-Horror-Spiel im Browser: Du bist allein in einem dunklen Wald – und etwas Großes jagt dich.

Gebaut wie Abyssal: reines JavaScript mit [Three.js](https://threejs.org/) und [Vite](https://vite.dev/), ohne Spiel-Engine. Modelle, Texturen, Geräusche und Musik entstehen aus Code – es gibt keine Bild-, Modell- oder Audiodateien.

> **Stand:** Schritt 1.2 – du läufst in der Ego-Perspektive durch einen nächtlichen Wald mit Wind, mit Gesundheit, Ausdauer und HUD; in der Entwicklungsversion mit Admin-Bereich und Flugmodus. Der Gesamtplan steht in [Docs/Entwicklungsplan.md](Docs/Entwicklungsplan.md).

## Starten

Voraussetzung: [Node.js](https://nodejs.org/) 20.19 oder neuer.

```bash
npm install        # einmalig: Pakete installieren
npm run dev        # Entwicklungsserver starten, dann http://localhost:5173 öffnen
npm run build      # fertige Version in den Ordner dist/ bauen
npm run preview    # gebaute Version unter http://localhost:4173 ansehen
npm run build:single  # das ganze Spiel als eine Datei: dist-single/index.html
```

## Steuerung (Schritt 1.2)

| Eingabe | Funktion |
|---|---|
| Klick ins Bild | Maus einfangen, dann mit der Maus umsehen |
| W A S D oder Pfeiltasten | gehen |
| Shift (halten) | sprinten – kostet Ausdauer |
| Alt (halten) | schleichen: langsam und leise |
| C | ducken an/aus: am langsamsten, leise und schwerer zu sehen |
| Leertaste | springen – kostet etwas Ausdauer (geduckt: aufstehen) |
| Esc | Maus wieder freigeben |
| F2 | Admin-Bereich öffnen und schließen – nur in der Entwicklungsversion (`npm run dev`) |
| F3 | Debug-Anzeige: Bildrate, Grafikstufe, Bäume und Pflanzen, Wind, Position, Blickrichtung, Gesundheit, Ausdauer, Puls |
| F4 | Grafikstufe wechseln: Niedrig → Mittel → Hoch → Ultra (wird gespeichert) |
| M | Ton aus und wieder an (wird gespeichert) |

Lässt der Browser das Einfangen der Maus nicht zu, siehst du dich ersatzweise mit gedrückter linker Maustaste um.

Der Ton startet mit dem ersten Klick oder Tastendruck – vorher lassen Browser keinen Ton zu. Im Hintergrund-Tab verstummt er. Zu hören ist der Wind: Er schwillt mit den Böen an, die du an den Bäumen siehst, und kommt aus seiner Richtung.

Zum Testen lässt sich eine Grafikstufe auch über die Adresse wählen, ohne sie zu speichern, z. B. `http://localhost:5173/?quality=hoch`.

## Gesundheit und Ausdauer

Unten links zeigen zwei schmale Balken Gesundheit (Herz) und Ausdauer (Blitz). Sind beide voll, blenden sie sich nach kurzer Zeit aus.

- **Ausdauer:** Sprinten kostet sie, ein Sprung etwas. Volle Ausdauer reicht für gut 8 Sekunden Sprint. Nach einer Sekunde Pause kommt sie zurück, im Stehen schneller als beim Gehen. Ist sie leer, bist du erschöpft: Der Balken blinkt orange, und Sprinten und Springen gehen erst wieder ab 30 %. Außer Atem hörst du dich keuchen, und die Bildränder werden dunkler.
- **Gesundheit:** Stürze aus mehr als gut 3 m Höhe tun weh, später auch der Gorilla. Ein Treffer färbt den Bildrand rot, und du hörst einen dumpfen Schlag, bei hartem Treffer auch ein Pfeifen im Ohr. Danach klingt die Umgebung kurz dumpf. Wunden heilen nach 10 Sekunden ohne Schaden langsam von selbst, aber nur bis 60 %. Den Rest bringen später Verbandszeug und Erste-Hilfe-Kasten.
- **Wenig Gesundheit** (unter 35 %): Das Bild wird blass, und du hörst dein Herz schlagen. Im selben Takt pocht ein dunkelroter Rand.
- **Tod:** Die Sicht sinkt zu Boden, und das Herz wird langsamer, bis es aufhört. Nach zwei Sekunden beginnst du mit Klick oder <kbd>Leertaste</kbd> gesund am Startpunkt neu.

## Admin-Bereich (F2, nur Entwicklungsversion)

Werkzeuge zum Ansehen und Einstellen der Welt. Die veröffentlichte Fassung (`npm run build`) enthält ihn nicht.

| Werkzeug | Funktion |
|---|---|
| Flugmodus | Frei fliegen: <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> in Blickrichtung, <kbd>Shift</kbd> schneller, <kbd>Leertaste</kbd> hoch, <kbd>C</kbd> runter. Schaltest du ihn aus, fällst du von dort zu Boden. |
| Zurück zum Start | Kamera auf den Startpunkt in der Lichtung, Blick zum Mond |
| Nebel | Nebeldichte; daneben steht, wie weit man ungefähr sieht. Der Wald zeichnet nur, was nicht im Nebel verschwindet. |
| Wind | Grundstärke des Windes; die Böen kommen von selbst dazu |
| Spieler | Unverwundbar, Ausdauer unbegrenzt, „Schaden −25“ und „Heilen“ (Gesundheit und Ausdauer voll) |
| Lautstärke | Gesamt, Umgebung (Wind) und Effekte (Atem, Herzschlag, Treffer); wird gespeichert. Ein Einstellungsmenü für alle folgt mit dem Hauptmenü. |

Öffnen gibt die Maus frei. Klicke danach ins Bild, um dich wieder umzusehen (der Bereich bleibt offen). Drückst du dann <kbd>F2</kbd>, wird zuerst nur die Maus frei; ein weiteres <kbd>F2</kbd> schließt den Bereich.

## Aufbau

```text
index.html             Canvas, Ebene für Einblendungen, Ladebildschirm
vite.config.js         relative Pfade – der Build läuft auf jedem Webspace
scripts/
  screenshot.mjs       Test-Screenshot der gebauten Version (nur Entwicklung)
  inline-build.mjs     setzt den Build zu einer einzigen HTML-Datei zusammen
src/
  main.js              Start und Fehleranzeige
  style.css            Gestaltung der Einblendungen
  core/                Renderer mit Bildeffekten und Grafikstufen, Eingabe, Einstellungen,
                       Browser-Speicher, Mathe und Rauschen, Texturen aus Code, Klang-Engine
  world/               Gelände, Nachthimmel, Wind mit Windgeräusch, Baummodelle, Wald (Verteilung
                       von Bäumen, Felsen, Farnen und Gras, Nah- und Fernform), Zusammenstöße
  game/                Spielablauf, Spieler (Ego-Steuerung), Gesundheit und Ausdauer,
                       Körpergeräusche (Atem, Herzschlag, Treffer), Flugmodus (nur Entwicklung)
  ui/                  Einblendungen (Bedienhinweis, Meldungen, Debug-Anzeige), HUD mit
                       Todesbildschirm, Admin-Bereich (nur Entwicklung)
```

## Veröffentlichen

`npm run build` erzeugt den Ordner `dist/`. Sein Inhalt läuft auf jedem Webspace, auch in einem Unterordner.

`npm run build:single` erzeugt zusätzlich `dist-single/index.html`: das ganze Spiel in einer einzigen Datei. Sie läuft auch ohne Server per Doppelklick und lässt sich einzeln hochladen oder weitergeben.

## Test-Screenshot (Entwicklung)

```bash
npm run build
npm run screenshot -- bild.png --wait=4000 --query=quality=hoch --keys=F3
```

Startet die gebaute Version in einem unsichtbaren Microsoft Edge, speichert ein Bildschirmfoto und zeigt die Meldungen der Browser-Konsole.
