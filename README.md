# GORILLA

Ein 3D-Survival-Horror-Spiel im Browser: Du bist allein in einem dunklen Wald – und etwas Großes jagt dich.

Gebaut wie Abyssal: reines JavaScript mit [Three.js](https://threejs.org/) und [Vite](https://vite.dev/), ohne Spiel-Engine. Modelle, Texturen, Geräusche und Musik entstehen aus Code – es gibt keine Bild-, Modell- oder Audiodateien.

> **Stand:** Schritt 2.3. Du läufst in der Ego-Perspektive durch einen nächtlichen Wald mit Wind, mit Gesundheit, Ausdauer, Taschenlampe und HUD. Vor dem Startpunkt liegt ein verlassenes Lager, dessen Gegenstände du benutzen kannst. Deine Schritte klingen je nach Untergrund, und jede Aktion macht ein Geräusch. Im Wald lebt der Gorilla, noch als Platzhalter aus Code. Er zieht durch sein Revier, frisst, ruht und hält Ausschau, und man hört ihn von Weitem. Er sieht und hört dich. Bemerkt er etwas, wird er wachsam, sucht dich, schleicht sich an oder verfolgt dich. Neu: Er greift an – mit der Faust oder im Sprung – und kann dich töten. In der Entwicklungsversion gibt es dazu Admin-Bereich, Flugmodus und eine KI-Anzeige. Der Gesamtplan steht in [Docs/Entwicklungsplan.md](Docs/Entwicklungsplan.md).

## Starten

Voraussetzung: [Node.js](https://nodejs.org/) 20.19 oder neuer.

```bash
npm install        # einmalig: Pakete installieren
npm run dev        # Entwicklungsserver starten, dann http://localhost:5173 öffnen
npm run build      # fertige Version in den Ordner dist/ bauen
npm run preview    # gebaute Version unter http://localhost:4173 ansehen
npm run build:single  # das ganze Spiel als eine Datei: dist-single/index.html
```

## Steuerung (Schritt 2.3)

| Eingabe | Funktion |
|---|---|
| Klick ins Bild | Maus einfangen, dann mit der Maus umsehen |
| W A S D oder Pfeiltasten | gehen |
| Shift (halten) | sprinten – kostet Ausdauer und ist weit zu hören |
| Alt (halten) | schleichen: langsam und leise |
| C | ducken an/aus: am langsamsten, am leisesten und schwerer zu sehen |
| Leertaste | springen – kostet etwas Ausdauer (geduckt: aufstehen) |
| F | Taschenlampe an/aus – verbraucht Akku |
| E | benutzen, was du ansiehst: z. B. Kiste öffnen, Batterien einlegen, Laterne anzünden |
| Esc | Maus wieder freigeben |
| F2 | Admin-Bereich öffnen und schließen – nur in der Entwicklungsversion (`npm run dev`) |
| F3 | Debug-Anzeige: Bildrate, Grafikstufe, Bäume und Pflanzen, Wind, Position, Blickrichtung, Gangart und Untergrund, wie weit du zu hören bist, Gesundheit, Ausdauer, Puls, Taschenlampe, angeschauter Gegenstand. In der Entwicklungsversion auch, was der Gorilla tut, wie weit weg er ist und in welcher Richtung, sein Verdacht, wie weit er dich schon erkannt hat, ob er dich sieht, was er hört, die Schwierigkeit und seine Bedürfnisse |
| F4 | Grafikstufe wechseln: Niedrig → Mittel → Hoch → Ultra (wird gespeichert) |
| M | Ton aus und wieder an (wird gespeichert) |

Lässt der Browser das Einfangen der Maus nicht zu, siehst du dich ersatzweise mit gedrückter linker Maustaste um.

Der Ton startet mit dem ersten Klick oder Tastendruck – vorher lassen Browser keinen Ton zu. Im Hintergrund-Tab verstummt er. Zu hören sind der Wind, deine Schritte und der Gorilla: Der Wind schwillt mit den Böen an, die du an den Bäumen siehst, und kommt aus seiner Richtung. Den Gorilla hörst du aus seiner Richtung und Entfernung – mit Kopfhörern auch, ob er vor oder hinter dir ist.

Zum Testen lässt sich eine Grafikstufe auch über die Adresse wählen, ohne sie zu speichern, z. B. `http://localhost:5173/?quality=hoch`.

## Gesundheit und Ausdauer

Unten links zeigen zwei schmale Balken Gesundheit (Herz) und Ausdauer (Blitz). Sind beide voll, blenden sie sich nach kurzer Zeit aus.

- **Ausdauer:** Sprinten kostet sie, ein Sprung etwas. Volle Ausdauer reicht für gut 8 Sekunden Sprint. Nach einer Sekunde Pause kommt sie zurück, im Stehen schneller als beim Gehen. Ist sie leer, bist du erschöpft: Der Balken blinkt orange, und Sprinten und Springen gehen erst wieder ab 30 %. Außer Atem hörst du dich keuchen, und die Bildränder werden dunkler.
- **Gesundheit:** Stürze aus mehr als gut 3 m Höhe tun weh, später auch der Gorilla. Ein Treffer färbt den Bildrand rot, und du hörst einen dumpfen Schlag, bei hartem Treffer auch ein Pfeifen im Ohr. Danach klingt die Umgebung kurz dumpf. Wunden heilen nach 10 Sekunden ohne Schaden langsam von selbst, aber nur bis 60 %. Den Rest bringen später Verbandszeug und Erste-Hilfe-Kasten.
- **Wenig Gesundheit** (unter 35 %): Das Bild wird blass, und du hörst dein Herz schlagen. Im selben Takt pocht ein dunkelroter Rand.
- **Tod:** Die Sicht sinkt zu Boden, und das Herz wird langsamer, bis es aufhört. Nach zwei Sekunden beginnst du mit Klick oder <kbd>Leertaste</kbd> gesund am Startpunkt neu. Lampe und Lager sind dann wieder wie beim Spielbeginn.

## Taschenlampe und Lager

- **Taschenlampe** (<kbd>F</kbd>): Das Spiel beginnt mit ausgeschalteter Lampe. Das Licht kommt aus deiner rechten Hand und zielt mit leichter Verzögerung auf den Punkt, den du ansiehst. Stämme werfen Schatten, und im Nebel siehst du einen schwachen Schein. Unter dichten Bäumen ist es ohne Lampe fast schwarz.
- **Akku:** Ein voller Akku reicht für 12 Minuten Licht und lädt sich nicht von selbst auf. Unter 25 % wird das Licht schwächer, unter 12 % flackert es, und leer geht es aus. Unten links erscheint der Akku-Balken (Batterie-Zeichen) kurz nach dem Umschalten und dauerhaft, sobald der Akku zur Neige geht: orange, kurz vor leer blinkend.
- **Benutzen** (<kbd>E</kbd>): Ein kleiner Punkt in der Bildmitte zeigt, wohin du schaust. Liegt dort ein Gegenstand in Reichweite (gut 2 m), legt sich ein Ring um den Punkt, und darunter steht, was <kbd>E</kbd> tut. Stämme und Felsen verdecken Gegenstände.
- **Lager:** Ein paar Schritte vor dem Startpunkt hat jemand ein Lager zurückgelassen. In einer Holzkiste liegen Batterien: Sie füllen den Akku der Lampe. Ist er noch voll, bleiben sie liegen, damit nichts verschwendet wird. Auf einem Baumstumpf brennt eine Sturmlaterne, die du löschen und wieder anzünden kannst.
- **Geräusche:** Alle entstehen im Code: Klicken des Schalters, Riegel und knarrender Deckel, klappernde Batterien, Streichholz und Flamme.

## Schritte und Geräusche

- **Schritte:** Sie klingen je nach Boden unter deinen Füßen: Moos dumpf und leise, Gras mit streifenden Halmen, Laub knisternd. Erde und Fels sind vorbereitet und kommen an steilen Stellen vor, die das jetzige Gelände noch kaum hat. Linker und rechter Fuß klingen leicht aus ihrer Richtung. Schleichend rollst du den Fuß ab, das klingt weicher. Dazu kommen Absprung und Landung: je tiefer der Fall, desto lauter.
- **Äste:** Beim Gehen und Sprinten knackt ab und zu ein Ast, auf Laub am häufigsten. Schleichend und geduckt trittst du nie auf einen.
- **Hörweite:** Jede Aktion macht ein Geräusch, das der Gorilla hören kann. Wie weit es bei Windstille reicht (Startwerte):

  | Aktion | Reichweite |
  |---|---|
  | Geduckt / Schleichen | 2,5 m / 3 m |
  | Gehen | 9 m |
  | Sprinten | 20 m |
  | Landung nach einem Sprung / nach einem tiefen Sturz | etwa 11 m / bis 30 m |
  | Ast geknackt | 18 m |
  | Kiste öffnen | 12 m |
  | Keuchen nach Anstrengung | bis 5 m |
  | Absprung, Streichholz, Batterien, Laterne löschen, Schalter der Lampe | 2 bis 4 m |

  Der Boden ändert die Werte von Schritten, Absprung und Landung: Moos ×0,7, Erde ×0,9, Gras ×1, Laub ×1,25, Fels ×1,3. Starker Wind überdeckt Geräusche, dann sinkt jede Reichweite um bis zu 40 %. Alle Werte stehen in Tabellen (`src/data/`) und werden mit der KI nachjustiert.
- **Was du hörst, hört auch der Gorilla:** Wie laut deine Schritte klingen, folgt denselben Tabellen. Auf Laub hörst du dich lauter als auf Moos, sprintend lauter als gehend.

## Der Gorilla (Schritt 2.3)

Noch ein Platzhalter aus Code: Rumpf, Kopf, Arme und Beine aus einfachen Formen, dunkles Fell mit silbernem Sattel auf dem Rücken. Wie er am Ende aussieht, entscheidest du nach den Screenshots am Ende von Phase 2.

- **Revier:** Er lebt 80 bis 105 m vom Startpunkt entfernt im dichtesten Teil des Waldes; alle Orte darin liegen mindestens 55 m vom Startpunkt entfernt. Im Revier liegen sein Nest, zwei Futterplätze, ein Aussichtspunkt auf der höchsten Stelle und drei Streifpunkte am Rand. Alle Orte ergeben sich aus der Welt selbst und liegen in jedem Spiel an derselben Stelle.
- **Tagesablauf (Zustand „Ruhig“):** Er zieht von Ort zu Ort. Wohin, bestimmen seine Bedürfnisse: Hunger führt ihn zum Futterplatz, wo er sitzt und frisst. Müde ruht er im Nest. Unruhig hält er am Aussichtspunkt Ausschau oder schnüffelt an einem Streifpunkt. Unterwegs bleibt er manchmal stehen und schaut sich um. Gut 40 % der Zeit verbringt er an einem Ort, den Rest ist er unterwegs.
- **Bewegung:** Auf allen vieren, mit etwa 1,8 m Schulterhöhe. Er stützt sich auf die Fingerknöchel und setzt Hände und Füße nacheinander auf, dem Gelände folgend. Durch enge Lücken zwischen Stämmen passt er nicht (er braucht 1,6 bis 2,1 m, du 0,7 m) – dort entstehen später natürliche Verstecke. Durch ihn hindurchgehen kannst du nicht. Gemächlich geht er 1,2 m/s, suchend 1,5 und anschleichend 0,9 m/s. Verfolgend galoppiert er mit 5 m/s: schneller, als du gehst (3 m/s), aber langsamer, als du sprintest (6 m/s).
- **Klänge:** Schwere Schritte mit dem Untergrund darunter, Schnauben, zufriedenes Brummen beim Fressen und Ruhen, Schnüffeln und Kauen, dazu Grunzen (seine Warnung), Brüllen und Keuchen im Galopp. Je weiter weg, desto leiser und dumpfer. Ein Schritt ist in 10 m etwa so laut wie der Wind und in 25 m noch so gut zu hören wie dein eigener Schritt beim Gehen. Du hörst ihn also, bevor du ihn im Licht der Lampe siehst. Im Galopp sind seine Schritte lauter, beim Anschleichen leiser. Rufe tragen weiter: Das Brüllen ist bis 25 m deutlich lauter als der Wind und auf 60 m noch etwa so laut wie er, das Grunzen auf 40 m.
- **Nähe:** Kommt er dir näher als 16 m, bebt bei jedem Schritt leicht die Sicht, am stärksten unter 2 m.

### Was er wahrnimmt

- **Sehen:** Voll sieht er bis etwa 60° neben seiner Blickrichtung. Aus dem Augenwinkel sieht er bis 110°, dort vor allem, was sich bewegt. Stämme, Felsen und Hügel verdecken dich. Über niedrige Felsen und die Kiste sieht er hinweg. Wie weit er dich sieht, hängt vom Licht ab: im Mondlicht auf offener Fläche 30 m, unter dichten Bäumen 11 m. Geduckt halbiert sich das, schleichend bleiben 85 %, stillstehend 70 %. Farne verdecken dich zusätzlich, geduckt mehr als stehend. Die eingeschaltete Lampe verrät dich auf 55 m. Leuchtest du ihn an, sieht er dich auf 80 m, mit schwachem Akku weniger weit. Auch im Schein der Laterne bist du weiter zu sehen. Nebel begrenzt alles.
- **Erkennen:** Gesehen heißt noch nicht erkannt. Je deutlicher er dich sieht (nah, mitten im Blick, in Bewegung, im Licht), desto schneller erkennt er dich: gehend aus 15 m in gut einer Sekunde, aus 25 m in knapp drei. Gehst du rechtzeitig in Deckung, verblasst das Erkennen wieder. Geduckt und still bleibst du im Mondlicht schon auf 15 m unentdeckt.
- **Hören:** Er hört deine Geräusche so weit, wie sie reichen (Tabelle oben). Wind überdeckt sie auch für ihn. Woher ein Geräusch kam, weiß er nur ungefähr: bis zu 12 % der Entfernung daneben.
- **Verdacht (0 bis 100):** Ein Geräusch hebt ihn um 10 (am Rand seiner Hörweite) bis 35 (direkt neben ihm). Sieht er dich, ohne dich schon erkannt zu haben, steigt er auch. Ab 15 wird er wachsam, ab 55 sucht er, unter 8 beruhigt er sich wieder. Nach dem letzten Hinweis bleibt der Verdacht 4 Sekunden lang gleich, dann sinkt er, beim Suchen langsamer. Je größer der Verdacht, desto schneller erkennt er dich.
- **Er schummelt nicht:** Er weiß nur, was er gesehen, gehört oder gerochen hat. Wo du wirklich bist, erfährt er sonst nicht.

### Was er tut

- **Ruhig:** sein Tagesablauf (siehe oben).
- **Wachsam:** Er erstarrt kurz, dreht sich zur Quelle und grunzt. Das ist dein Warnsignal. Dann schaut er dorthin und schnüffelt. Bleibt es still, beruhigt er sich. Hört er weiter etwas, geht er suchen. Vorher lauscht er nach dem Umdrehen aber mindestens 1,2 Sekunden: deine Chance, still zu werden.
- **Suchend:** Er geht zur letzten bekannten Stelle, schaut sich um und schnüffelt. Riecht er frische Fußspuren von dir (bis 4 m weit, nicht älter als 75 Sekunden), folgt er ihnen. Sonst prüft er Verstecke in der Nähe: Stellen bei Stämmen, in Farnen und im dichten Wald. Sieht er dich, jagt er. Nach 45 Sekunden ohne neuen Hinweis gibt er auf.
- **Jagend, Anschleichen:** Hat er dich erkannt, ohne dass du ihn bemerkt hast, schleicht er sich an: langsam und leise, hinter Bäumen, am liebsten von hinten oder von der Seite. Seine Augen bleiben dabei bei dir. Auf 8 m stürmt er los. Verliert er dich aus den Augen, schleicht er weiter zu der Stelle, an der er dich zuletzt gesehen hat, und sucht erst dort.
- **Jagend, Verfolgen:** Siehst du ihn eine halbe Sekunde lang an, während er dich sieht, merkt er, dass du ihn bemerkt hast. Er brüllt, bleibt kurz stehen und stürmt los. Das tut er auch, wenn du vor ihm davonsprintest. Offen und schnell läuft er dorthin, wo du gleich sein wirst, und schneidet dir den Weg ab. Sieht er dich nicht, folgt er dem, was er von dir hört. Hat er dich 3 Sekunden lang weder gesehen noch gehört, hat er dich verloren. Dann sucht er dort, wo du hinwolltest.
- **Angreifend, Faustschlag:** Bist du bis 2,5 m vor ihm, bellt er kurz und scharf, richtet sich auf und hebt die Faust – knapp eine halbe Sekunde lang. Dann schlägt er als Haken zu. Das kostet 25 Gesundheit und wirft dich ein Stück zurück. Wer nach dem Bellen zur Seite oder zurück springt, wird verfehlt: Kurz vor dem Schlag legt er sich auf die Richtung fest.
- **Angreifend, Anspringen (ab „Normal“):** Aus 3,5 bis 10 m, wenn zwischen euch kein Stamm oder Felsen steht. Er duckt sich eine halbe Sekunde, dann fliegt er mit den Händen voraus dorthin, wo du bei seiner Landung sein wirst. Das kostet 40 Gesundheit. Nach der Landung braucht er gut eine Sekunde, um sich zu fangen: deine Chance zu fliehen. Aus dem Hinterhalt springt er gern; bei der Verfolgung manchmal, nie zweimal hintereinander.
- **Treffer sind ehrlich:** Getroffen wirst du nur, wenn seine Faust oder seine Brust dich wirklich erreicht, und nie durch einen Stamm hindurch. Ein Treffer reißt die Sicht herum, die Landung nach dem Sprung lässt sie beben.
- **Fliehen:** Sprintend bist du schneller als er. Wer genug Ausdauer hat, entkommt.
- **Drohen:** Kommt er nicht an dich heran, weil du zwischen Stämmen stehst, wo er nicht durchpasst, droht er 4 bis 6 Sekunden und lässt dich danach 30 Sekunden in Ruhe.
- **Tod durch den Gorilla:** Der Todesbildschirm nennt die Ursache („Vom Gorilla erschlagen“ oder „angesprungen“). Er brüllt über dir und zieht dann ab.
- **Schwierigkeit:** Leicht, Normal, Schwer und Albtraum ändern seine Sicht- und Hörweite (×0,7 bis ×1,5), seine Reaktionszeit (×1,4 bis ×0,5) und wie lange er dich verfolgt und sucht (×0,6 bis ×2) und den Schaden seiner Angriffe (×0,6 bis ×1,6). Anspringen gibt es erst ab Normal. Bis zum Hauptmenü gilt Normal. Im Admin-Bereich lässt sie sich umschalten.
- **Neubeginn:** Beginnst du nach dem Tod neu, sitzt er wieder in seinem Nest und hat alles vergessen.

## Admin-Bereich (F2, nur Entwicklungsversion)

Werkzeuge zum Ansehen und Einstellen der Welt. Die veröffentlichte Fassung (`npm run build`) enthält ihn nicht.

| Werkzeug | Funktion |
|---|---|
| Flugmodus | Frei fliegen: <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> in Blickrichtung, <kbd>Shift</kbd> schneller, <kbd>Leertaste</kbd> hoch, <kbd>C</kbd> runter. Schaltest du ihn aus, fällst du von dort zu Boden. |
| Zurück zum Start | Kamera auf den Startpunkt in der Lichtung, Blick zum Mond |
| Nebel | Nebeldichte; daneben steht, wie weit man ungefähr sieht. Der Wald zeichnet nur, was nicht im Nebel verschwindet. |
| Wind | Grundstärke des Windes; die Böen kommen von selbst dazu |
| Spieler | Unverwundbar, Ausdauer unbegrenzt, „Schaden −25“ und „Heilen“ (Gesundheit und Ausdauer voll) |
| Taschenlampe und Lager | Akku unbegrenzt, „Akku voll“, „Akku 10 %“ (schwaches, flackerndes Licht) und „Lager zurücksetzen“ (Kiste zu, Batterien zurück, Laterne an) |
| Gorilla | „KI-Anzeige“: sein geplanter Weg als Linie, sein Blickfeld (so weit, wie er dich gerade sähe), wie weit er dich gehen hört, was er gehört hat, die letzte bekannte Stelle, die Verstecke, die er prüfen will, und deine frischen Fußspuren. Dazu die Grenze seines Reviers und die Orte darin mit Namen. Über ihm steht, was er gerade tut, sein Verdacht und seine Bedürfnisse. „Gorilla anhalten“ friert ihn ein. „Spieler unsichtbar“: Er sieht dich nicht mehr, hört dich aber weiter. „Zum Gorilla“ stellt dich 8 m vor ihn, mit Blick zu ihm. „Gorilla zu mir“ setzt ihn vor dich. „Nächstes Ziel“ schickt ihn sofort zu einem anderen Ort. „Zustand erzwingen“: Ruhig, Wachsam, Suchend, Jagend oder Angreifend. Bei Wachsam und Suchend tut er, als hätte er dort etwas gehört, wo du stehst. Bei Jagend tut er, als hätte er dich gerade erkannt. Angreifend schlägt sofort zu (bis 2,5 m) oder springt (bis 10 m, ab Normal), sonst jagt er (beides nur zu Fuß, nicht im Flugmodus). „Schwierigkeit“ schaltet zum Testen um. Jede Entscheidung und jeder Wechsel des Zustands steht mit Grund in der Konsole (<kbd>F12</kbd>), z. B. „zieht zum Futterplatz 2 – Hunger 74 %, 38 m (fertig: ruht)“ oder „Ruhig → Wachsam: hört „Gehen auf Moos“ (4 m) · Verdacht 29“. |
| Geräusche | „Als Ringe zeigen“: Jedes Geräusch erscheint als Ring auf dem Boden, so groß, wie weit es zu hören ist – gelb deine, rot die des Gorillas. Beim Gehen folgt dir ein Ring. „Spieler unhörbar“: Die KI hört dich nicht, du selbst hörst deine Schritte weiter. |
| Lautstärke | Gesamt, Umgebung (Wind) und Effekte (Schritte, Körper, Gegenstände und Gorilla); wird gespeichert. Ein Einstellungsmenü für alle folgt mit dem Hauptmenü. |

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
  world/               Gelände (mit Untergrund an jeder Stelle), Nachthimmel, Wind mit Windgeräusch,
                       Baummodelle, Wald (Verteilung von Bäumen, Felsen, Farnen und Gras, Nah- und
                       Fernform), Zusammenstöße und Sichtlinien, Requisiten (Kiste, Batterien,
                       Baumstumpf, Laterne)
  game/                Spielablauf, Spieler (Ego-Steuerung), Gesundheit und Ausdauer,
                       Körpergeräusche (Atem, Herzschlag, Treffer), Schritte, Geräusche für die KI,
                       Taschenlampe, Interaktion (angeschauter Gegenstand, E), Lager mit seinen
                       Gegenständen, Geräusche der Gegenstände, Flugmodus (nur Entwicklung)
  gorilla/             Der Gorilla: Wegfindung (Raster und A*), Revier mit seinen Orten, Sinne (Sehen,
                       Hören, Verdacht, deine Fußspuren), Deckung fürs Anschleichen, Verhalten
                       (Bedürfnisse und Zustände), Körper (Bewegung, Zusammenstöße), Modell aus Code
                       mit Gang und Gesten, Klänge
  data/                Tabellen zum Abstimmen: Untergründe, Reichweiten der Geräusche, Werte des
                       Gorillas, Schwierigkeitsgrade
  ui/                  Einblendungen (Bedienhinweis, Meldungen, Debug-Anzeige), HUD mit Akku,
                       Punkt in der Bildmitte und Todesbildschirm, Admin-Bereich mit Geräusch-Ringen
                       und KI-Anzeige (nur Entwicklung)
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
