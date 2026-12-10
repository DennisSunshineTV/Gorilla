# GORILLA – Projekt- und Entwicklungsplan

**Stand:** 10. Dezember 2026 · **Version 3** · **Status:** in Arbeit · **Umgesetzt:** Phase 0 (Fundament, Testwald mit Admin-Grundlage, Klang) · Phase 1 (Ego-Steuerung, Gesundheit und Ausdauer, Interaktion und Taschenlampe, Schritte und Geräusche) · 2.1 (Platzhalter-Gorilla, Wegfindung, Patrouille im Revier) · 2.2 (Wahrnehmung, Verdacht, Wachsam, Suchend, Jagend) · 2.3 (Faustschlag, Anspringen, Tod durch den Gorilla) · **Als Nächstes:** 2.4 Verletzt, Rückzug und Spannungs-Regler

> **Grundlage:** Gorilla wird so gebaut wie dein Spiel **Abyssal** (`C:\Users\windo\Documents\React\MetalGear\MetalGear`): JavaScript, Three.js und Vite, direkt im Browser spielbar. Gorilla, Wald, Texturen, Geräusche und Musik entstehen aus Code. Gorilla bekommt dabei **eigenen Code**; Abyssal und deine anderen Projekte im React-Ordner dienen als Vorbild, einzelne bewährte Teile dürfen übernommen werden. Keine Unreal Engine, kein React. Die Versionen 1 (Unreal Engine 5) und 2 (React) dieses Plans sind verworfen.

---

## 0. Kurzfassung

- **Aufbau wie Abyssal:** reines JavaScript mit Three.js, gebaut mit Vite. Läuft in jedem aktuellen Browser und auf jedem einfachen Webspace, auf Wunsch auch als eine einzige HTML-Datei.
- **Alles aus Code:** Modelle, Texturen, Geräusche und Musik erzeugt der Code beim Laden. Es gibt keine Modell-, Bild- oder Audiodateien und damit keine fremden Rechte.
- **Klein:** Abyssal ist als fertiger Build 1,5 MB groß. Gorilla soll in derselben Größenordnung bleiben (Ziel: unter 5 MB). Nötig sind nur Node.js, VS Code und ein Browser – alles ist schon installiert.
- **Eigener Code, Abyssal als Vorbild:** Renderer mit Bildeffekten und Grafikstufen, Eingabe, Einstellungen, Klangsynthese, Konten, Speicherstände, Admin-Bereich, Ladebildschirm und Einzeldatei-Build schreibe ich für Gorilla neu und orientiere mich dabei an Abyssal. Einzelne passende Teile darf ich übernehmen. Abyssal selbst bleibt unverändert.
- **Neu für Gorilla:** Ego-Perspektive, offene Waldwelt, der Gorilla mit seiner KI, Waffen, Inventar und Überlebenswerte.
- **Grenze:** Ein Gorilla aus Code wirkt eher stilisiert als fotorealistisch. Den Horror tragen Dunkelheit, Nebel, Taschenlampe, Silhouette, Bewegung und Sound – wie bei Abyssal.

---

## 1. Ausgangslage

| Punkt | Befund | Folge |
|---|---|---|
| Projektordner | `C:\Users\windo\Documents\React\Gorilla\Gorilla`; die React/Vite-Vorlage wurde am 8.12.2026 mit deiner Freigabe gelöscht | Enthält seit Schritt 0.1 das eigene Fundament |
| GitHub-Repo | `DennisSunshineTV/Gorilla`, noch leer, mit dem Ordner verbunden | Nimmt das Projekt auf |
| Vorbild Abyssal | `C:\Users\windo\Documents\React\MetalGear\MetalGear` (Repo `DennisSunshineTV/MetalGear`): ca. 15.600 Zeilen JavaScript, als Pakete nur `three` 0.170.0 und `vite`, Build 1,5 MB | Gleicher Aufbau für Gorilla, aber eigener Code |
| Node.js / npm | 24.20.0 / 11.19.0 | Vorhanden |
| Browser | Edge (bei Windows dabei) | Vorhanden |
| PC | RTX 4070 SUPER, i9-11900K, 32 GB RAM | Mehr als genug |
| Speicherplatz | C: 75 GB frei | Reicht locker |

---

## 2. Was ich beitragen kann – und was nicht

**Das kann ich:**

- Den gesamten Code schreiben – auch Gorilla-Modell, Wald, Texturen, Geräusche und Musik, weil das alles aus Code entsteht.
- Mit `npm run build` prüfen, ob alles fehlerfrei baut.
- Das Spiel in einem automatisierten Browser (deinem Edge) starten und Screenshots auswerten. So prüfe ich Grafik und Abläufe selbst.
- Kleine automatische Tests für die Spiellogik schreiben (Inventar, Überlebenswerte, KI-Entscheidungen).
- Funktionen von Three.js in der installierten Version nachprüfen, statt sie zu raten.

**Das kann ich nicht – so lösen wir es:**

| Grenze | Lösung |
|---|---|
| Spielgefühl, Spaß und Schwierigkeit beurteilen | Du spielst und gibst Rückmeldung; ich werte Screenshots und Konsolenausgaben aus |
| Fotorealismus wie in Unreal Engine | Atmosphäre über Licht, Nebel, Fell-Shader und Sound. Reicht dir das später nicht, kann ein gekauftes Modell dazukommen |

---

## 3. Spielkonzept (Richtschnur)

Dieser Ablauf gilt als Richtschnur für alle Schritte. Ändern lässt er sich jederzeit.

**Design-Säulen**

1. **Gejagt werden:** Der Gorilla ist klug, lernt dazu und ist nie ganz berechenbar.
2. **Hören vor Sehen:** Geräusche sind die wichtigste Information – für dich und für ihn.
3. **Vorbereitung gewinnt:** Wer Spuren liest und Kameras und Fallen klug platziert, überlebt.

**Spielablauf**

1. **Erkunden und sammeln:** Hütten, Camps und Forschungsstation nach Waffen, Munition, Nahrung und Werkzeug durchsuchen. Tagsüber ist es sicherer.
2. **Aufspüren:** Spuren lesen, Kameras aufstellen, mit dem Fernglas beobachten. Ziel: Revier, Wege und Nest des Gorillas finden.
3. **Vorbereiten:** Fallen auf seine Wege stellen, Verstecke und Fluchtwege kennen, Munition sparen.
4. **Konfrontieren:** Ihn verwunden, bis er sich zurückzieht, dann der Blutspur zum Nest folgen. Dort findet der Endkampf statt.
5. **Überleben:** Hunger, Durst und Verletzungen begleiten dich die ganze Zeit. Nachts jagt der Gorilla aktiver.

**Sieg:** Gorilla besiegt. **Niederlage:** Tod, weiter ab dem letzten Spielstand.

**Perspektive und Plattform:** Ego-Perspektive, wie in deiner Beschreibung (Abyssal nutzt eine Schulterkamera). PC-Browser mit Maus und Tastatur; eine Touch-Steuerung wie bei Abyssal ist später möglich.

Story, Setting und Namen entwerfen wir in einem eigenen Schritt – vollständig eigenständig, ohne Inhalte aus BIGFOOT.

---

## 4. Technische Grundsatzentscheidungen

1. **Aufbau wie Abyssal:** JavaScript-Module, Three.js in fester Version (wie Abyssal: 0.170.0), Vite. Relative Pfade, damit der Build auf jedem Webspace und in jedem Unterordner läuft, dazu ein Einzeldatei-Build.
2. **Alles prozedural:** Modelle aus Grundformen und eigenen Geometrien, Texturen per Canvas und Shader, Geräusche und Musik per Web Audio, Funksprüche über die Sprachausgabe des Browsers (abschaltbar).
3. **Keine Physik-Bibliothek:** Kollisionen löst der Code selbst wie bei Abyssal (Kreise gegen Boxen und Gelände, Sichtlinien). Baumstämme sind einfach Kreise. Das hält das Spiel klein und schnell.
4. **Oberfläche in HTML und CSS** wie bei Abyssal, ohne React.
5. **Datengetrieben:** Waffen, Gegenstände, Angriffe und Schwierigkeitsgrade stehen in Tabellen. Fürs Balancing muss keine Logik geändert werden.
6. **Spiellogik von der Grafik getrennt**, soweit es ohne Mehraufwand geht. Das erleichtert Tests und später den Multiplayer.
7. **KI als Zustandsautomat** mit Gedächtnis und Spannungs-Regler (Abschnitt 9). Die Wahrnehmung baut auf dem Prinzip von Abyssal auf: Sichtlinie, Taschenlampe, Schleichen und Geräuschpegel des Spielers.
8. **Leistung:** Bäume als Instanzen, zusammengefasste Geometrie (wie der `Batcher` in Abyssal), wiederverwendete Lichter, Nebel begrenzt die Sichtweite, Grafikstufen wie in Abyssal. Ziel: 60 FPS.
9. **Admin- und Debug-Werkzeuge ab Tag 1:** Admin-Bereich wie in Abyssal (unverwundbar, Teleport, Gegenstände), dazu eine KI-Anzeige und Cheats für den Gorilla.
10. **Benennung:** Code-Bezeichner auf Englisch; Kommentare, Spieltexte und Dokumentation auf Deutsch – wie bei Abyssal.

---

## 5. Projektstruktur

```text
Gorilla/                       C:\Users\windo\Documents\React\Gorilla\Gorilla
├── index.html                 Canvas, Oberflächen-Ebene, Ladebildschirm
├── package.json               three und vite (dazu Test-Werkzeuge nur für die Entwicklung)
├── vite.config.js             relative Pfade wie bei Abyssal
├── README.md                  Steuerung, Inhalt, Technik
├── Docs/                      dieser Plan
├── scripts/                   screenshot.mjs (Test-Screenshots), inline-build.mjs (Einzeldatei-Build)
├── public/api/                (optional) PHP für das Registrierungs-Log wie bei Abyssal
└── src/
    ├── main.js                Einstieg, Fehleranzeige
    ├── style.css              Oberfläche im Horror-Stil
    ├── core/                  Renderer und Bildeffekte, Eingabe, Einstellungen, Klangsynthese,
    │                          Texturen, Konten
    ├── world/                 Gelände, Wald, Wasser, Höhlen, Hütten und Requisiten,
    │                          Tageszeit, Wetter, Spuren, Verstecke
    ├── game/                  Spielablauf, Spieler mit Ego-Kamera, Inventar, Waffen, Ausrüstung,
    │                          Überleben, Speicherstände, Schwierigkeit
    ├── gorilla/               Modell und Bewegungen, Fell-Shader, Wahrnehmung, Gedächtnis,
    │                          Zustände, Angriffe, Wegfindung, Spannungs-Regler
    ├── data/                  Tabellen: Waffen, Gegenstände, Angriffe, Schwierigkeitsgrade
    └── ui/                    HUD, Inventar, Karte, Menüs, Einstellungen, Admin-Bereich
```

**Wichtigste geplante Module** (Namen noch änderbar):

| Bereich | Module |
|---|---|
| Kern (eigener Code, Vorbild Abyssal) | `GameRenderer`, `Input`, `Settings`, `AudioEngine`, Texturen, `Accounts` |
| Spiel | `Game`, `Player` (Ego-Kamera), `Inventory`, `Weapon`, `Survival`, Speicherstände |
| Gorilla | `GorillaModel`, `Gorilla`, `GorillaBrain`, `Perception`, `GorillaMemory`, `AttackSelector`, `Pathfinder`, `TensionDirector` |
| Welt | `Terrain`, `Forest`, `Water`, `Caves`, Requisiten, `TimeOfDay`, `Weather`, `Tracks`, `HidingSpots` |
| Oberfläche | `UI` (HUD, Menüs, Inventar, Karte, Admin) |

---

## 6. Liste aller Systeme

Alles wird für Gorilla neu geschrieben. Die Spalte „Vorbild“ zeigt, wo Abyssal als Vorlage dient.

| # | System | Inhalt | Vorbild | Phase |
|---|---|---|---|---|
| 1 | Projekt und Build | Vite, relative Pfade, Einzeldatei-Build | Abyssal | 0 |
| 2 | Renderer und Grafikstufen | Bloom, eigener Bildeffekt-Shader, Qualitätsstufen | Abyssal | 0 |
| 3 | Admin und Cheats | unverwundbar, Teleport, Gegenstände, KI-Anzeige | Abyssal, dazu neu | 0 |
| 4 | Spielerbewegung | Ego-Perspektive: Laufen, Sprinten, Schleichen, Ducken, Springen | Abyssal | 1 |
| 5 | Interaktion | Anschauen + E: aufheben, öffnen, benutzen | Abyssal | 1 |
| 6 | Gesundheit und Ausdauer | Schaden, Tod, Regeneration, Ausdauerverbrauch | neu | 1 |
| 7 | Geräusche | Lautstärke jeder Aktion für die KI, Schritte je Untergrund | Abyssal, erweitert | 1 |
| 8 | Gorilla-Modell | aus Code: Körper, Fell, Gesicht, Bewegungen | neu | 2 und 5 |
| 9 | Wahrnehmung | Sehen, Hören, Schaden, Verdachtswert | Abyssal, erweitert | 2 |
| 10 | Verhaltenszustände | Ruhig, Wachsam, Suchend, Jagend, Angreifend, Verletzt, Rückzug | neu | 2 |
| 11 | Wegfindung | Wege durch den Wald um Bäume, Felsen und Hütten | neu | 2 |
| 12 | Angriffe | 8 Angriffe, je nach Entfernung, nie durch Wände | neu | 2 und 5 |
| 13 | Spannungs-Regler | Druck dosieren, Pausen erzwingen | neu | 2 |
| 14 | Waffen | 5 Waffen, weitere freischaltbar; Trefferzonen | neu | 3 |
| 15 | Inventar | aufheben, ablegen, benutzen, wechseln, Munition, kombinieren | Abyssal, erweitert | 3 |
| 16 | Überleben | Hunger, Durst, Verletzungen mit Folgen für die Bewegung, Heilung | neu | 3 |
| 17 | Ausrüstung | Taschenlampe, Nachtsicht, Fernglas, Funkgerät, Kameras, Bärenfalle, Elektrofalle, Werkzeugkasten | teils Abyssal | 1 und 3 |
| 18 | Waldwelt | Gelände, Wald, Berge, Flüsse, Seen, Höhlen, Orte | teils Abyssal (Gelände, Wasser, Höhlen) | 4 |
| 19 | Tag und Nacht | Sonne, Mond, Himmel, Licht; nachts gefährlicher | neu | 4 |
| 20 | Wetter | Regen, Nebel, Gewitter, Wind, Sturm; wirkt auf Sicht und Gehör | neu (Partikel wie in Abyssal) | 4 |
| 21 | Spuren | Fußabdrücke, Äste, Blut, Fell, Zerstörung; frisch oder alt | neu | 4 |
| 22 | Verstecke und Zerstörung | Verstecke, aufbrechbare Türen und Zäune, umwerfbare Objekte | neu | 4 |
| 23 | Menüs | Hauptmenü, Pause, Einstellungen, Steuerung, Karte | Abyssal | 6 |
| 24 | Konten, Speichern, Laden | Spielen nur mit Konto; 5 Speicherplätze und automatisches Speichern | Abyssal | 6 |
| 25 | Schwierigkeitsgrade | Leicht, Normal, Schwer, Albtraum | Abyssal, erweitert | 6 |
| 26 | Sound und Musik | Web-Audio-Synthese, 3D-Klang, Musik nach Bedrohungslage | Abyssal, erweitert | 7 |
| 27 | Multiplayer | Koop bis 4 Spieler | neu | 8 |
| 28 | Veröffentlichung | Upload auf deinen Webspace | Abyssal | 9 |

---

## 7. Programme und Pakete

- **Nötig:** Node.js, VS Code, Git und ein Browser – alles vorhanden.
- **Pakete im Spiel:** nur `three` (feste Version 0.170.0) und `vite` (Version 8), wie bei Abyssal.
- **Nur für meine Prüfungen in der Entwicklung:** `playwright-core` (Screenshots mit deinem installierten Edge, seit Schritt 0.1) und später `vitest` (Logik-Tests). Sie landen nicht im Spiel.
- **Nicht nötig:** Unreal Engine, Visual Studio, Blender, Audio-Programme, gekaufte Modelle oder Sounds.

**Sound und Musik:** Wie bei Abyssal erzeugt der Code alle Geräusche und die Musik live per Web Audio. Es gibt keine Aufnahmen. Damit stammen sie von mir als KI und enthalten keine fremden Aufnahmen oder Lizenzen. Grenze: Das Brüllen klingt synthetisch und nicht wie eine echte Tieraufnahme.

---

## 8. Plan: Gorilla-Modell und Bewegungen (alles aus Code)

### 8.1 Steckbrief (Vorschlag)

- Aufrecht ca. 2,8 m groß, auf allen vieren ca. 1,8 m Schulterhöhe.
- Wirkt schwer: langsame, kraftvolle Bewegungen; in seiner Nähe wackelt bei jedem Schritt die Kamera.
- Eigene Merkmale zum Wiedererkennen, z. B. Narben, ein trübes Auge, ein abgebrochener Eckzahn.
- Die Größe bestimmt das Level-Design: Durch eine 2 m hohe Tür kommt er nicht aufrecht, er muss sie aufbrechen. Enge Stellen sind natürliche Verstecke.

### 8.2 Aufbau des Modells

- **Körper:** aus eigenen Geometrien zusammengesetzt – Rumpf, massiger Brustkorb, Schultern, lange Arme, Fäuste, kurze Beine, Kopf mit Überaugenwulst und Schnauze.
- **Phase 2:** einfacher Platzhalter aus starren Teilen. Das reicht für die KI.
- **Phase 5:** Skelett im Code mit daran gebundener Haut, damit sich Schultern und Arme weich verformen. Der Brustkorb atmet, beim Angriff spannen sich die Muskeln sichtbar an.
- **Haut und Gesicht:** prozedurale Texturen mit Falten, dunkler Haut und Narben.
- **Augen:** eigene Kugeln mit feuchtem Glanz; der Blick folgt dem Spieler.
- **Fell:** Shell-Fell-Shader – viele leicht versetzte Hüllen mit einem Fellmuster aus Rauschen, die sich bei Bewegung und Wind wiegen. Auf niedrigen Grafikstufen weniger Hüllen.
- **Mimik:** bewegliche Kiefer, Lippen und Augenlider für Brüllen, Zähnefletschen, Schnauben, Blinzeln und Schmerz.

### 8.3 Bewegungen (berechnet statt aufgenommen)

- Knöchelgang und aufrechter Gang als berechnete Bewegungszyklen, Tempo stufenlos vom Schleichen bis zum Sturmangriff.
- Füße und Fäuste setzen sauber auf dem Gelände auf.
- Übergänge: Aufrichten und Absenken, Drehen auf der Stelle, Anlaufen, Abbremsen.
- Gesten: Brusttrommeln, Schnüffeln, Umschauen, Lauschen, Fressen, Sitzen.
- Jeder Angriff mit Ausholen, Treffer-Fenster und Erholung (Abschnitt 9.6).
- Treffer-Reaktionen, Taumeln, Hinken, Festsitzen in der Bärenfalle, Stromschlag, Tod.
- Schritte lösen Geräusche, Fußabdrücke und in seiner Nähe Kamerawackeln aus.

Vorteil: Ich kann jede Bewegung selbst ändern und per Screenshot prüfen. Es braucht keinen Animator.

### 8.4 Realismus

Ein Gorilla aus Code wirkt eher stilisiert als fotorealistisch. Wir zeigen ihn deshalb so, wie Horrorfilme ihre Monster zeigen: meist im Dunkeln, im Nebel, im Licht der Taschenlampe, als Silhouette zwischen Bäumen – und man hört ihn, bevor man ihn sieht. Nach dem ersten Modell (Phase 2) entscheidest du anhand von Screenshots, ob dir die Richtung gefällt.

---

## 9. Plan: Künstliche Intelligenz

### 9.1 Aufbau

```text
Wahrnehmung      (Sehen · Hören · Schaden)
     │ Reize
     ▼
Gedächtnis       (letzte bekannte Position · Geräusche · Spuren · Fallen · Kameras · Verstecke)
     │
     ▼
Zustandsautomat  (7 Zustände)   ◄── Spannungs-Regler
     │                          ◄── Schwierigkeitsgrad (Tabelle)
     ▼
Aktionen         (Bewegen · Angreifen · Brüllen · Zerstören · Spuren hinterlassen)
```

### 9.2 Wahrnehmung

- **Sehen:** Sichtkegel mit Reichweite; eine Sichtlinien-Prüfung stellt fest, ob Bäume oder Wände im Weg sind. Dunkelheit, Nebel und Regen verkürzen die Reichweite; eine eingeschaltete Taschenlampe verlängert sie stark (Nachtsicht dagegen nicht). Ducken, Stillstehen und dichtes Gebüsch machen dich schwerer sichtbar. Die Erkennung baut sich über einige Momente auf – du hast eine Chance zu reagieren.
- **Hören:** Jede Aktion erzeugt ein Geräusch mit Lautstärke: Schleichen leise, Gehen mittel, Sprinten und Springen laut; Holzboden lauter als Moos; Schüsse sehr laut und weit hörbar; dazu Türen, fallende Gegenstände und ausgelöste Fallen. Regen, Sturm und Donner überdecken Geräusche – in beide Richtungen.
- **Schaden:** Ein Treffer verrät ihm sofort die ungefähre Richtung des Schützen.
- **Verdachtswert (0–100):** Reize erhöhen ihn, mit der Zeit sinkt er. Schwellenwerte schalten zwischen den Zuständen.
- Später optional: Geruch mit Windrichtung.

### 9.3 Verhaltenszustände

| Zustand | Verhalten | Wechselt zu |
|---|---|---|
| **Ruhig** | Zieht zwischen Orten seines Reviers umher (Futter, Wasser, Nest, Aussichtspunkt), gewichtet nach Tageszeit und Bedürfnis statt zufällig; Ruhebewegungen | Wachsam (Reiz) |
| **Wachsam** | Bleibt stehen, schnüffelt, schaut zur Quelle, grunzt – ein hörbares Warnsignal für dich | Suchend (Verdacht steigt), Ruhig (Verdacht sinkt) |
| **Suchend** | Geht zur letzten bekannten Position, folgt frischen Spuren des Spielers, prüft Verstecke und Deckung in der Nähe | Jagend (Spieler gesehen), Ruhig (nach einiger Zeit) |
| **Jagend** | *Anschleichen:* Hast du ihn nicht bemerkt, nähert er sich verdeckt hinter Bäumen und Gebäuden, gern von hinten oder seitlich. *Verfolgen:* offen und schnell, schneidet Wege ab | Angreifend (in Reichweite), Suchend (Sicht verloren) |
| **Angreifend** | Wählt einen Angriff nach Entfernung, Winkel, Sichtlinie, Abklingzeit und Schwierigkeit | Jagend, Verletzt |
| **Verletzt** | Kurze Reaktion (Taumeln, Brüllen), danach je nach Lage Wut (aggressiver) oder Vorsicht. Ab bestimmten Schwellen hinkt er und blutet (Blutspur) | Jagend, Rückzug |
| **Rückzug** | Flieht zu Nest oder Höhle und erholt sich langsam; auch vom Spannungs-Regler ausgelöst | Ruhig (erholt), Jagend (in die Enge getrieben) |

**Besondere Reaktionen**

- **Revier verteidigen:** Betrittst du sein Kernrevier, warnt er erst (Brusttrommeln, Scheinangriff). Bleibst du, beginnt die Jagd.
- **Schüsse:** Ein Schuss in Hörweite macht ihn sofort wachsam und lenkt ihn zum Schützen; ein Treffer löst „Verletzt" aus. Auf „Leicht" flieht er eher vor Schüssen.

### 9.4 Was ihn intelligent wirken lässt

- **Gedächtnis:** Er meidet Fallen, in die er getreten ist, zerstört Kameras, die er entdeckt hat, und prüft Verstecke, die du oft nutzt, häufiger (ab „Schwer").
- **Hinterhalte:** Er wartet an Engstellen wie Brücken, die du oft benutzt.
- **Abwechslung:** Gewichtete Zufallsauswahl mit Abklingzeiten; dieselbe Aktion nie zweimal direkt hintereinander.
- **Umgebung:** Er wirft Objekte um, bricht Türen und Zäune auf, springt über Hindernisse und bewegt sich bewusst außerhalb deiner Sicht.
- **Fairness:** Er schummelt nicht. Nur der Spannungs-Regler darf ihm einen groben Bereich verraten, nie deine genaue Position.

### 9.5 Spannungs-Regler

- Misst deine Anspannung: Nähe des Gorillas, Sichtkontakt, erlittener Schaden.
- Bleibt sie zu lange hoch, zieht sich der Gorilla zurück – du bekommst eine Verschnaufpause.
- Bleibt sie zu lange niedrig, erfährt er deinen ungefähren Bereich und nähert sich.
- So wechseln sich Ruhe und Bedrohung ab, statt Dauerstress oder Langeweile. Der Schwierigkeitsgrad bestimmt, wie kurz die Pausen sind.

### 9.6 Angriffe

| Angriff | Entfernung | Wirkung | Bedingung |
|---|---|---|---|
| Schneller Faustschlag | bis 2,5 m | mittlerer Schaden, schnell | Sichtlinie |
| Doppelarm-Hammerschlag | bis 3 m | hoher Schaden, langsam, ausweichbar | Sichtlinie |
| Greifen, Hochheben, zu Boden schleudern | bis 2 m | sehr hoher Schaden, du bist kurz hilflos | du bist nicht in Deckung |
| Anspringen | 3–10 m | hoher Schaden | freie Sprungbahn |
| Umrennen | 5–20 m | hoher Schaden, wirft dich um | gerade, freie Strecke |
| Gegenstand werfen | 8–30 m | mittlerer Schaden | werfbarer Gegenstand in der Nähe, freie Flugbahn |
| Brüllen | beliebig | kein Schaden; Angst: Zielen wackelt, Ausdauer sinkt | Sichtkontakt |
| Scheinangriff | 5–15 m | kein Schaden, Warnung | du bist in seinem Revier |

- **Nie durch Wände:** Vor jedem Angriff prüft er Sichtlinie und Weg. Getroffen wird nur im Treffer-Fenster der Bewegung, per Kollisionsprüfung von seinen Händen aus. Steht eine Wand dazwischen, gibt es keinen Treffer.
- **Jeder Angriff ist ein Tabelleneintrag** mit Bewegung, Geräuschen, Entfernung, Winkel, Schaden, Abklingzeit und dem Schwierigkeitsgrad, ab dem er erlaubt ist.

### 9.7 Bewegung und Wegfindung

- Ein Raster über der Welt, wie ein Schachbrett: Felder mit Bäumen, Felsen und Wänden sind gesperrt. Den Weg findet eine A*-Suche.
- Weil der Gorilla breit ist, passt er nicht durch enge Stellen – das sind natürliche Verstecke.
- Sprung- und Kletterstellen sind besondere Verbindungen im Raster.
- Zerstörbare Hindernisse plant er als Weg ein, wenn er sie aufbrechen kann.

### 9.8 Schwierigkeitsgrade (Startwerte, werden im Test angepasst)

| Wert | Leicht | Normal | Schwer | Albtraum |
|---|---|---|---|---|
| Reaktionszeit | langsam | normal | schnell | sehr schnell |
| Sicht- und Hörweite | ×0,7 | ×1,0 | ×1,25 | ×1,5 |
| Schaden | ×0,6 | ×1,0 | ×1,3 | ×1,6 |
| Verfolgungsdauer | kurz | normal | lang | sehr lang |
| Ressourcen | ×1,5 | ×1,0 | ×0,7 | ×0,5 |
| Lernen und Hinterhalte | aus | wenig | voll | voll, häufiger |
| Sichere Orte | viele | einige | wenige | kaum |

### 9.9 Testen und Debuggen

- KI-Anzeige im Admin-Bereich: Zustand, Verdachtswert, Sichtkegel, Hörradius und geplanter Weg direkt in der 3D-Welt.
- Cheats: Zustand erzwingen, Gorilla teleportieren, Spieler unsichtbar oder unhörbar machen, Gorilla Schaden zufügen.
- Jeder Zustandswechsel steht mit Grund in der Browser-Konsole.
- Weil die KI-Logik von der Grafik getrennt ist, kann ich sie im Test tausendfach durchspielen lassen und so Fehler und eintönige Muster finden.

---

## 10. Entwicklungsplan

Jeder Schritt ist ein eigener Durchlauf nach Abschnitt 11. Die Schritte späterer Phasen verfeinern wir, wenn wir dort ankommen.

### Phase 0 – Fundament

- **0.1** *(fertig)* React-Vorlage gelöscht, eigenes Fundament angelegt:
  - Ladebildschirm mit Fortschritt und verständlicher Fehlermeldung, z. B. wenn WebGL 2 fehlt.
  - Renderer mit Bildeffekten (Leuchten, Vignette, Filmkorn, Einblenden) und vier Grafikstufen.
  - Eingabe: Maus wird eingefangen; klappt das nicht, Umsehen mit gedrückter Maustaste.
  - Einstellungen im Browser-Speicher.
  - Nachtszene zum Umsehen: Gelände, Himmel, Sterne, Mond, Nebel, Mondschatten.
  - Tasten: F3 Debug-Anzeige, F4 Grafikstufe.
  - Screenshot-Werkzeug für meine Prüfungen.
  - Erster Commit nach deinem OK.
- **0.2** *(fertig)* Testwald und Grundlage des Admin-Bereichs:
  - Dichter Nachtwald aus Code: Fichten (zwei Formen), Kiefern und tote Bäume, je in einer genauen Form für die Nähe und einer einfachen für die Ferne.
  - Lichtung am Startpunkt, die sich zum Mond hin zu einer Wiese öffnet; dichte und lichte Waldstellen, keine Bäume an steilen Hängen.
  - Felsen, Farne und Gras rund um die Kamera.
  - Wind mit Böen: Bäume, Farne, Gras und ihre Schatten wiegen sich.
  - Bäume hinter dem Nebel werden nicht gezeichnet.
  - Liste der Stämme und großen Felsen für Zusammenstöße ab Phase 1.
  - Admin-Bereich (F2), nur in der Entwicklungsversion: Flugmodus, „Zurück zum Start“, Regler für Nebel und Wind.
- **0.3** *(fertig)* Klang und Einzeldatei-Build:
  - Klang-Engine (Web Audio): startet mit dem ersten Klick oder Tastendruck, Kanäle mit eigener Lautstärke, Begrenzer gegen Übersteuern, Rauschen aus Code; im Hintergrund-Tab pausiert sie.
  - Wind aus drei Schichten (Baumkronen, Heulen, Rascheln), gesteuert von denselben Böen wie die Bäume; er kommt hörbar aus seiner Richtung, über den Wipfeln heult er mehr.
  - Lautstärke „Gesamt“ und „Umgebung“ werden gespeichert; Taste M schaltet den Ton aus und an; Regler vorerst im Admin-Bereich, das Einstellungsmenü folgt in 6.1.
  - Debug-Anzeige zeigt den Ton-Zustand mit Pegel.
  - `npm run build:single` erzeugt `dist-single/index.html` – das ganze Spiel in einer Datei, läuft auch per Doppelklick.

*Ergebnis:* `npm run dev` zeigt ein dunkles Waldstück, in dem du dich umsehen kannst.

### Phase 1 – Spieler

- **1.1** *(fertig)* Ego-Steuerung: Laufen, Sprinten, Schleichen, Ducken, Springen.
  - Tempo: gehen 3 m/s, sprinten 6, schleichen 1,6, geduckt 1,4; Sprung knapp 70 cm. Pfeiltasten gehen wie W A S D.
  - Tasten: Shift sprinten, Alt schleichen, C ducken (an/aus), Leertaste springen. Ducken liegt nicht auf Strg, weil Strg+W im Browser den Tab schließt.
  - Stämme und große Felsen halten auf, man gleitet an ihnen entlang; steile Hänge bremsen bergauf; der Weltrand hält.
  - Kamera wippt leicht mit den Schritten, sackt bei Landungen kurz ein; beim Sprinten wird das Blickfeld etwas weiter.
  - Jeder Schritt meldet sich (Grundlage für Schrittgeräusche in 1.4). Flugmodus aus: Man fällt von der Flughöhe zu Boden.
- **1.2** *(fertig)* Gesundheit und Ausdauer mit einfachem HUD.
  - Ausdauer: Sprint kostet 12 pro Sekunde (gut 8 Sekunden am Stück), ein Sprung 8. Nach 1 Sekunde Pause kommt sie zurück: 22 pro Sekunde im Stehen, 14 beim Gehen. Leer bedeutet erschöpft: kein Sprint und kein Sprung bis 30.
  - Gesundheit: Fallschaden ab gut 3 m Höhe (5 m ≈ 15, 10 m ≈ 48 Schaden), nicht nach dem Flugmodus. Nach 10 Sekunden ohne Schaden heilt sie 0,5 pro Sekunde, aber nur bis 60.
  - HUD unten links: schmale Balken für Gesundheit und Ausdauer, die sich bei vollem Wert ausblenden. Verlorene Gesundheit bleibt kurz hell stehen, bei Erschöpfung blinkt die Ausdauer orange.
  - Bild: Treffer färben den Rand rot und geben einen kurzen Ruck. Bei wenig Gesundheit (unter 35) wird das Bild blass, und der Rand pocht im Herzschlag. Außer Atem werden die Ränder dunkler, und die Sicht hebt und senkt sich mit dem Atem.
  - Ton: Keuchen nach Anstrengung, Herzschlag bei wenig Gesundheit, dumpfer Schlag und Pfeifen im Ohr bei Treffern. Danach klingt die Welt kurz dumpf, die eigenen Körpergeräusche bleiben klar. Neuer Lautstärkeregler „Effekte“.
  - Tod: Die Sicht sinkt zu Boden und kippt, das Herz wird langsamer und hört auf. Klick oder Leertaste beginnen gesund am Startpunkt neu.
  - Admin: Unverwundbar, Ausdauer unbegrenzt, „Schaden −25“, „Heilen“. Debug-Anzeige: Gesundheit, Ausdauer und Puls.
- **1.3** *(fertig)* Interaktion und Taschenlampe.
  - Interaktion: Ein kleiner Punkt in der Bildmitte zeigt, wohin du schaust. Liegt dort ein Gegenstand in Reichweite (gut 2 m), legt sich ein Ring um den Punkt, und darunter steht, was E tut, z. B. „Kiste öffnen“. Stämme und Felsen verdecken Gegenstände.
  - Taschenlampe auf F: Das Licht kommt aus der rechten Hand und zielt mit leichter Verzögerung auf den angeschauten Punkt. Stämme werfen Schatten, im Nebel ist ein schwacher Schein zu sehen. Ganz nah an einer Fläche wird es gedämpft, damit nichts überstrahlt. Unter dichten Bäumen ist es ohne Lampe fast schwarz.
  - Akku: 12 Minuten Licht. Unter 25 % wird das Licht schwächer, unter 12 % flackert es, leer geht es aus. Der Akku-Balken erscheint kurz nach dem Umschalten und dauerhaft bei wenig Akku (orange, kurz vor leer blinkend).
  - Lager vor dem Startpunkt: Holzkiste mit Klappdeckel, darin Batterien (sie füllen den Akku; ist er noch voll, bleiben sie liegen), dazu eine Sturmlaterne auf einem Baumstumpf zum Löschen und Anzünden. Durch Kiste und Stumpf wächst kein Farn.
  - Geräusche aus Code: Schalter der Lampe, Riegel, knarrender Deckel mit Anschlag, klappernde Batterien, Streichholz und Flamme, Löschen.
  - Admin: Akku unbegrenzt, „Akku voll“, „Akku 10 %“, „Lager zurücksetzen“. Debug-Anzeige: Lampe mit Akku und Helligkeit, angeschauter Gegenstand mit Entfernung.
  - Nach dem Tod ist alles wie beim Spielbeginn: Lampe aus, Akku voll, Kiste zu, Batterien drin, Laterne an.
- **1.4** *(fertig)* Schritte und Geräusche; Lautstärke in der Debug-Anzeige sichtbar.
  - Schritte klingen je nach Untergrund: Moos dumpf, Gras mit streifenden Halmen, Laub knisternd, dazu Erde und Fels. Der Untergrund kommt aus der Bodenfarbe unter den Füßen. Linker und rechter Fuß klingen leicht aus ihrer Richtung; schleichend wird der Fuß abgerollt und klingt weicher. Dazu Absprung und Landung (je härter, desto lauter).
  - Beim Gehen und Sprinten knackt ab und zu ein Ast, auf Laub am häufigsten, beim Schleichen und Ducken nie.
  - Jede Aktion meldet ein Geräusch für die KI: Ort und Reichweite in Metern. Startwerte bei Windstille: geduckt 2,5 m, schleichen 3, gehen 9, sprinten 20, jeweils mal Untergrund (Moos 0,7, Erde 0,9, Gras 1, Laub 1,25, Fels 1,3). Ast 18, Landung nach einem Sprung etwa 11, nach tiefem Sturz bis 30, Kiste 12, Absprung und Streichholz 4, Batterien und Laterne löschen 3, Schalter der Lampe 2, Keuchen nach Anstrengung bis 5. Die Werte stehen in Tabellen (`src/data/`).
  - Wind überdeckt Geräusche: Bei starkem Wind sinkt jede Reichweite um bis zu 40 %.
  - Wie laut man die eigenen Schritte hört, folgt denselben Tabellen. Gemessen und nach dem Gehör gewichtet: Gehen auf Gras liegt knapp unter dem Wind, Sprinten etwa 7 dB darüber, Schleichen etwa 10 dB darunter.
  - Debug-Anzeige: Untergrund in der Spieler-Zeile, neue Zeile „Geräusch“ mit Hörweite, letztem Geräusch und Überdeckung durch Wind.
  - Admin: „Als Ringe zeigen“ (jedes Geräusch als Ring auf dem Boden, so groß wie seine Reichweite; beim Gehen folgt ein Ring dem Spieler) und „Spieler unhörbar“.
  - Auf dem jetzigen Gelände (höchstens 25° steil) gibt es nur Moos, Gras und Laub. Erde und Fels kommen erst an steileren Stellen vor, z. B. mit Felsen und Hängen in Phase 4.

*Ergebnis:* Du läufst flüssig durch das Testgelände, und jede Aktion erzeugt ein messbares Geräusch.

### Phase 2 – Gorilla-KI (mit Platzhalter-Modell)

- **2.1** *(fertig)* Platzhalter-Gorilla aus Code, Wegfindung, Patrouille im Revier (Ruhig).
  - Modell aus einfachen Formen: glatter Rumpf mit Nackenbuckel, Kopf mit Scheitelkamm, Überaugenwulst, Schnauze und beweglichem Kiefer, sich verjüngende Arme und Beine, Fäuste und Füße. Dunkles Fell mit Strichstruktur, silberner Sattel, rotbraune Kappe. 17 Teile, gut 13 000 Dreiecke.
  - Gang: Knöchelgang, Hände und Füße setzen nacheinander auf (Fuß, Hand, Fuß, Hand). Was aufsetzt, bleibt fest am Boden und folgt dem Gelände; Arme und Beine beugen sich per Zwei-Knochen-IK. Der Körper neigt sich mit dem Hang, wippt, schwankt leicht und atmet. Im Stehen setzt er die Füße nach, wenn er sich dreht.
  - Gesten: Umschauen, Schnüffeln mit tiefem Kopf, Sitzen und Ruhen, Fressen (Hand zum Mund, Kauen).
  - Maße: etwa 1,85 m Schulterhöhe auf allen vieren, 1,2 m/s Gehtempo. Gegen Stämme und Felsen zählt sein Körper als Kreis mit 0,55 m Radius; den Spieler schiebt er mit zwei Kreisen (Brust und Hüfte) beiseite.
  - Wegfindung: Raster mit 0,5-m-Feldern über die ganze Karte (640 × 640). Stämme, Felsen und Lager sind mit seinem Körperradius als Abstand gesperrt. A* mit acht Richtungen, ohne Ecken zu schneiden, danach geglättet. Zwischen zwei Stämmen braucht er 1,6 bis 2,1 m Platz, der Spieler 0,7 m. Bleibt er hängen, sucht er einen neuen Weg; nach drei Versuchen gibt er das Ziel auf.
  - Revier: 80 bis 105 m vom Start im dichtesten Waldstück. Darin Nest, zwei Futterplätze, Aussichtspunkt auf der höchsten Stelle und drei Streifpunkte am Rand – alle mindestens 55 m vom Start, vom Nest aus erreichbar und aus dem Welt-Seed berechnet.
  - Verhalten „Ruhig“: Hunger, Müdigkeit und Unruhe wachsen mit der Zeit. Er wählt den Ort, der das größte Bedürfnis stillt, nahe Orte etwas lieber, mit etwas Zufall und nie zweimal hintereinander denselben. Dort frisst er (35–65 s), ruht (50–90 s), hält Ausschau (15–25 s) oder schnüffelt (10–16 s). Unterwegs bleibt er manchmal stehen und schaut sich um. Im Zeitraffer über 4½ Stunden verbringt er gut 40 % der Zeit an einem Ort, und in 90 % der Entscheidungen wählt er den Ort mit dem größten Bedürfnis.
  - Klang: schwere Schritte mit dem Untergrund, Schnauben, Brummen beim Fressen und Ruhen, Schnüffeln, Kauen, Hinsetzen. Alles kommt räumlich aus seiner Richtung (HRTF) und wird mit der Entfernung leiser und dumpfer. Gemessen und nach dem Gehör gewichtet: Ein Schritt auf Moos ist in 10 m etwa so laut wie der Wind, in 25 m so laut wie der eigene Schritt beim Gehen. Seine Geräusche erscheinen auch im Geräuschsystem (Quelle „Gorilla“, rote Ringe).
  - Nähe: Unter 16 m bebt die Sicht bei jedem seiner Schritte leicht, am stärksten unter 2 m (nicht im Flugmodus).
  - Debug-Anzeige (nur Entwicklungsversion): Zeile „Gorilla“ mit Zustand, Tätigkeit, Entfernung und Richtung, Zeile „Bedürfnis“.
  - Admin: „KI-Anzeige“ (Weg, Reviergrenze, Orte, Beschriftung mit Zustand und Bedürfnissen), „Gorilla anhalten“, „Zum Gorilla“, „Gorilla zu mir“, „Nächstes Ziel“. Jede Entscheidung steht mit Grund in der Konsole.
  - Nach dem Tod des Spielers sitzt er wieder im Nest. Auf den Spieler reagiert er noch nicht – das kommt mit 2.2.
- **2.2** *(fertig)* Wahrnehmung und Verdachtswert: Wachsam, Suchend, Jagend.
  - Sehen: voll bis 60° neben der Blickrichtung, aus dem Augenwinkel bis 110° (dort vor allem Bewegung). Die Sichtlinie führt von seinen Augen zum Kopf des Spielers. Stämme, Felsen und Hügel verdecken, über niedrige Felsen und die Kiste sieht er hinweg.
  - Reichweite nach Licht: im Mondlicht offen 30 m, unter dichten Bäumen 11 m. Geduckt ×0,5, schleichend ×0,85, stillstehend ×0,7. Farne verdecken bis 40 %, stehend weniger. Lampe an: 55 m, angeleuchtet 80 m, mit schwachem Akku weniger. Im Schein der Laterne bis 32 m. Nebel begrenzt alles, bei der üblichen Dichte auf 80 m.
  - Erkennen baut sich auf: Je deutlicher er dich sieht (nah, mitten im Blick, in Bewegung, im Licht), desto schneller, bei hohem Verdacht noch schneller. Ohne Sicht verblasst es. Gemessen: gehend aus 15 m nach 1,2 s erkannt, aus 25 m nach 2,8 s, geduckt und still aus 15 m gar nicht.
  - Hören: alle Geräusche aus dem Geräuschsystem (1.4) in ihrer Reichweite; Wind überdeckt sie, seine eigenen zählen nicht. Die Richtung hört er ungenau, bis 12 % der Entfernung daneben.
  - Verdacht 0–100: Ein Geräusch bringt +10 bis +35 je nach Nähe, Sehen ohne Erkennen bis +50 pro Sekunde. Wachsam ab 15, Suchend ab 55, Ruhig unter 8. Nach dem letzten Hinweis hält er 4 s, dann sinkt er um 5 pro Sekunde, beim Suchen um 1.
  - Wachsam: Er erstarrt (Reaktionszeit 0,8 s), dreht sich zur Quelle und grunzt (höchstens alle 6 s). Dann schaut und schnüffelt er im Wechsel. Suchen geht er frühestens nach 1,2 s Lauschen.
  - Suchend (1,5 m/s): zur letzten bekannten Stelle, dort umschauen und schnüffeln. Dann folgt er frischen Fußspuren: alle 1,2 m eine, er riecht sie bis 4 m weit, 75 s lang. Ohne Spur prüft er bis zu vier Verstecke in 4 bis 14 m (Stämme, Farne, dichter Wald). Nach 45 s ohne Hinweis gibt er auf.
  - Jagend, Anschleichen (0,9 m/s, leise Schritte): Der Weg führt über eine Deckungskarte. Sie teilt den Blick des Spielers in 720 Richtungen, und Stämme und Felsen werfen Sichtschatten. Felder im Blick kosten bis zu 6-mal mehr Weg. Ziel ist 2,5 m hinter dem Spieler. Neu plant er nur bei neuer Information; seine Augen bleiben beim Spieler. Ab 8 m stürmt er los.
  - Jagend, Verfolgen (5 m/s im Galopp, lautere Schritte, Keuchen): Er brüllt (höchstens alle 8 s), steht 1,4 s und stürmt los. Er läuft dorthin, wo der Spieler gleich sein wird (bis 1,2 s voraus, aus der Nähe weniger). Ohne Sicht folgt er dem Gehörten. Auslöser: Der Spieler sieht ihn 0,5 s lang an, während er den Spieler sieht. Oder der Spieler sprintet davon (schneller als 4,5 m/s). Oder er ist auf 8 m heran.
  - Verlieren: 3 s ohne Sehen und Hören, beim Anschleichen erst am Ziel oder nach 40 s. Dann sucht er dort, wo der Spieler hinwollte, oder dort, wo er ihn zuletzt gehört hat.
  - Bis 2.3 stellt er dich, statt anzugreifen: Er hält etwa 2,6 m vor dem Spieler (sein Bremsweg ist eingerechnet), droht 4–6 s und lässt den Spieler danach 30 s in Ruhe.
  - Schwierigkeit (`src/data/difficulty.js`), jeweils Leicht/Normal/Schwer/Albtraum: Sinne ×0,7/1/1,25/1,5, Reaktionszeit ×1,4/1/0,7/0,5, Verfolgungsdauer ×0,6/1/1,5/2.
  - Taschenlampe: Für die Lampe ist der Gorilla eine Fläche wie ein Stamm. Aus der Nähe leuchtet sie gedämpft und zielt auf ihn.
  - Klang: Grunzen; Brüllen aus zwei verstimmten, übersteuerten Stimmen mit zwei Formanten und Grollen darunter; Keuchen im Galopp. Rufe werden mit der Entfernung langsamer leiser als Schritte. Das Brüllen ist bis 25 m deutlich lauter als der Wind und auf 60 m noch etwa so laut, das Grunzen auf 40 m.
  - Debug-Anzeige: Zeile „KI“ mit Verdacht, Erkennen, Sehen, Hören und Schwierigkeit (nur Entwicklungsversion).
  - Admin: Die KI-Anzeige zeigt Blickfeld, Hörweite, Gehörtes, die letzte bekannte Stelle, Verstecke und Fußspuren. Dazu „Spieler unsichtbar“, „Zustand erzwingen“ und die Schwierigkeit. Jeder Zustandswechsel steht mit Grund in der Konsole.
  - Test: 69 Prüfungen im Browser (Sinne, Zustände, Jagd, Admin, Anzeige, Leistung). Das Ruhig-Verhalten ist unverändert (23 Prüfungen), dazu kommt ein Logiktest ohne Browser. Die KI braucht je Bild im Mittel 0,2 ms.
- **2.3** *(fertig)* Erste Angriffe (Faustschlag, Anspringen) mit Sichtlinienprüfung; Tod und Neustart des Spielers.
  - Neuer Zustand „Angreifend“. Jeder Angriff hat drei Abschnitte: Ausholen (zu sehen und zu hören – deine Chance auszuweichen), Treffer-Fenster und Erholen. Werte in `src/data/gorilla.js` (ATTACKS).
  - Faustschlag (ab Leicht): bis 2,5 m und 1,2 rad neben seiner Blickrichtung. Er bellt, richtet sich auf und hebt die Faust (0,45 s), schlägt als Haken zu (Fenster 0,16 s), erholt sich 0,55 s. 25 Schaden, wirft dich 5 m/s zurück und 2,5 m/s hoch. Er holt schon aus, wenn sein Bremsweg ihn in Reichweite bringt.
  - Anspringen (ab Normal): aus 3,5 bis 10 m, nur bei freier Sprungbahn (keine Stämme, Felsen, höchstens 1,8 m Höhenunterschied). Er duckt sich 0,5 s und fliegt mit 10 m/s bis 0,7 m hoch dorthin, wo du bei der Landung sein wirst – 1,1 m davor, damit die Brust auf dir landet. 40 Schaden. Danach braucht er 1,1 s, um sich zu fangen. Bei jeder Gelegenheit zu 35 %, höchstens alle 6 s, nie zweimal hintereinander. Aus dem Hinterhalt (Anschleichen, 8 m) springt er, wenn die Bahn frei ist.
  - Zielen: In den ersten 60 % des Ausholens folgt er dir mit dem Blick, dann steht die Richtung fest. Wer nach dem Bellen zur Seite oder zurück weicht, wird verfehlt.
  - Treffer: nur, wenn seine Faust bzw. seine Brust im Fenster deinen Körper wirklich berührt (eine Säule von den Füßen bis knapp über die Augen) und kein Stamm oder Felsen zwischen seinen Schultern und dir steht. Höchstens ein Treffer je Angriff. Im Flugmodus und tot trifft nichts.
  - Schaden je Schwierigkeit: ×0,6/1/1,3/1,6 (Faust 15/25/32,5/40).
  - Treffer: harter Ruck der Sicht; die Landung nach dem Sprung lässt die Sicht beben. Klang: Bellen beim Ausholen, sausende Faust, schwere Landung mit dem Untergrund.
  - Tod: Der Todesbildschirm nennt die Ursache („Vom Gorilla erschlagen“ bzw. „angesprungen“). Er brüllt 2,5 s über dir und zieht dann ab. Neustart wie bisher: gesund am Start, er sitzt wieder im Nest.
  - Drohen: Nur noch, wenn er nicht an dich herankommt (du stehst still zwischen Stämmen, wo er nicht durchpasst). Dann droht er 4–6 s und lässt dich 30 s in Ruhe.
  - Admin: „Zustand erzwingen“ hat „Angreifend“ (Schlag bis 2,5 m, Sprung bis 10 m ab Normal, sonst Jagd). Anzeige und Konsole nennen Angriff, Abschnitt und Ergebnis („Faustschlag trifft“, „verfehlt“, „Sprungbahn versperrt“).
  - Test: 42 Prüfungen im Browser (Abschnitte, Ausweichen, Treffer nur bei Berührung und nie durch Stämme, Schaden je Grad, Rückstoß, Sprung, Sprungbahn, Tod, Neustart, Jagd, Flucht, Hinterhalt, Admin, Anzeige). Wer sprintet, entkommt dem Schlag. Gorilla und Treffer brauchen während der Jagd je Bild im Mittel 0,06 ms.
- **2.4** Verletzt, Rückzug und Spannungs-Regler (Schaden zunächst per Cheat).

*Ergebnis:* Der Gorilla patrouilliert, bemerkt dich, sucht, jagt und greift an.

### Phase 3 – Kampf, Inventar, Überleben

- **3.1** Waffen-Grundsystem und Pistole; Trefferzonen am Gorilla (Kopf, Körper, Gliedmaßen).
  **→ Meilenstein „Vertical Slice 1":** Ein Waldstück, in dem dich der Gorilla jagt und du dich wehren kannst. Hier prüfen wir, ob sich das Spiel gut anfühlt.
- **3.2** Revolver, Jagdgewehr, Schrotflinte, Sturmgewehr.
- **3.3** Inventar: aufheben, ablegen, benutzen, wechseln, Munition, kombinieren (z. B. Batterien in Lampe, Nachtsicht oder Elektrofalle).
- **3.4** Hunger, Durst, Verletzungen (Hinken macht langsamer, Blutung kostet Gesundheit), Verbandskasten, Erste-Hilfe-Kasten, Nahrung, Wasser.
- **3.5** Fernglas, Nachtsicht, Funkgerät, Überwachungskameras, Bärenfalle, Elektrofalle, Werkzeugkasten (Fallen und Kameras reparieren, Türen verbarrikadieren).

### Phase 4 – Welt

- **4.1** Waldgebiet von etwa 1 × 1 km mit Gelände, Wald, Fluss und See, in Abschnitten aufgebaut. Später erweiterbar – lieber dicht gefüllt als riesig und leer.
- **4.2** Orte: Hütten, Forschungsstation, Camps, Straßen, Holzbrücken, Aussichtstürme, verlassene Fahrzeuge, Höhlen.
- **4.3** Tag-Nacht-Wechsel.
- **4.4** Wetter: Regen, Nebel, Gewitter, Wind, Sturm, dunkle Nächte – mit Wirkung auf Sicht und Gehör.
- **4.5** Spuren und Hinweise: vom Gorilla laufend hinterlassen und von Hand platziert (zerstörte Hütten, beschädigte Fahrzeuge, umgeworfene Bäume).
- **4.6** Verstecke, zerstörbare Türen und Zäune, umwerfbare Objekte. Ein natürliches Versteck sind die tief hängenden Äste großer Fichten. Steht man darunter, verdecken sie bisher die ganze Sicht. Das wird hier gelöst, z. B. mit Ducken oder Ästen, die beim Hindurchgehen nachgeben.

### Phase 5 – Gorilla final

- **5.1** Modell mit Skelett und Haut.
- **5.2** Bewegungen: Gangarten, Übergänge, Gesten.
- **5.3** Fell-Shader.
- **5.4** Gesicht, Augen und Mimik.
- **5.5** Restliche Angriffe: Greifen, Umrennen, Werfen, Brüllen, Scheinangriff.

### Phase 6 – Menüs, Konten, Speichern

- **6.1** Hauptmenü im Horror-Stil: Neues Spiel, Spiel fortsetzen, Multiplayer (bis Phase 8 ausgegraut), Einstellungen, Schwierigkeitsgrad, Steuerung, Spiel verlassen. Dazu Pausemenü.
- **6.2** Konten und Speicherstände wie bei Abyssal. Gespielt wird nur mit Konto. Bis dahin starten die Testversionen ohne Anmeldung.
- **6.3** Schwierigkeitsgrade.
- **6.4** Ziele, Sieg, Niederlage, Story-Rahmen.

### Phase 7 – Sound und Atmosphäre

Den Wind gibt es seit Schritt 0.3, Schritte und andere Geräusche des Spielers seit Schritt 1.4.

- **7.1** Klangwelt per Web Audio: Wind, Regen, Gewitter, Vögel, die verstummen, wenn der Gorilla nahe ist, schwere Schritte, knackende Äste, Brüllen; Dämpfung durch Wände.
- **7.2** Musik, die sich nach der Bedrohung richtet.

*Ergebnis:* Du erkennst am Klang, ob der Gorilla in der Nähe ist.

### Phase 8 – Multiplayer (Koop bis 4 Spieler)

Vorher entscheiden wir die Technik: Peer-to-Peer per WebRTC (ein Spieler ist Gastgeber, dein Webspace vermittelt nur die Verbindung) oder ein eigener Node.js-Server.

- **8.1** Spielzustand zwischen den Spielern abgleichen; der Gorilla läuft beim Gastgeber bzw. auf dem Server.
- **8.2** Lobby: Raum erstellen, Freunde per Link oder Code einladen.
- **8.3** Eigene Spielfiguren, Gegenstände tauschen, Niederschlagen und Wiederbeleben. Der Gorilla wählt gezielt Opfer (z. B. wer allein ist) und wird mit der Spielerzahl stärker.

### Phase 9 – Feinschliff und Veröffentlichung

Leistung, Grafikstufen, Tests in Chrome, Edge und Firefox, Fehlerbehebung. Veröffentlichung wie bei Abyssal: `dist/` auf deinen Webspace laden, z. B. unter einer eigenen Subdomain.

---

## 11. Arbeitsablauf pro Schritt

Seit dem 8.12.2026 arbeite ich die Schritte auf deinen Wunsch nacheinander ohne Rückfrage ab:

1. Ich analysiere den aktuellen Stand.
2. Ich setze den nächsten Schritt um.
3. Ich baue mit `npm run build`, prüfe die Konsole und mache Screenshots und Tests im automatisierten Browser.
4. Ich lasse den geprüften Schritt als Änderungen im Arbeitsverzeichnis liegen. Committen und auf GitHub hochladen machst du selbst (seit 9.12.2026).
5. Ich berichte kurz, was neu ist und wie du es testest.

Deine Rückmeldungen arbeite ich jederzeit ein, auch rückwirkend. Wo du sonst entschieden hättest, wähle ich eine sinnvolle Lösung und halte sie in Abschnitt 13 fest. Anhalten muss ich nur, wenn etwas ohne dich nicht geht, z. B. Zugangsdaten für einen Server.

**Regeln:** Keine funktionierenden Dateien ohne Rückfrage löschen. Keine erfundenen Funktionen – Three.js-Funktionen prüfe ich in der installierten Version. Was nicht geht, erkläre ich und schlage eine Lösung vor. Abyssal ändere ich nie. Es dient als Vorbild, und ich übernehme höchstens einzelne passende Teile.

**Praktisch:** Zum Testen startest du `npm run dev`, öffnest die Adresse aus der Konsole (meist http://localhost:5173) und klickst ins Bild. Änderungen am Code erscheinen beim Speichern sofort.

---

## 12. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Umfang zu groß | Vertical Slice zuerst, Funktionen nach Priorität, lieber eine kleine, dichte Karte |
| Gorilla aus Code wirkt nicht realistisch genug | Früh ein Modell zeigen (Screenshots) und schrittweise verbessern; notfalls später ein gekauftes Modell |
| Leistung im offenen Wald (Abyssal spielt in Räumen) | Instanzen, Nebel, Grafikstufen, früh messen |
| KI wirkt dumm oder unfair | KI-Anzeige, Logs, Simulationen, Spannungs-Regler, viele Testrunden |
| Eigener Code dauert länger als Übernehmen | Bewährte Lösungen aus Abyssal als Vorbild; einzelne Teile übernehmen, wo sie passen. Abyssal selbst bleibt unverändert |
| Multiplayer im Browser | Technik vor Phase 8 entscheiden; Logik von Anfang an von der Grafik trennen |
| Konten und Spielstände liegen im Browser | Wie bei Abyssal kein Schutz gegen Manipulation; für ein Einzelspieler-Spiel unkritisch |

---

## 13. Entscheidungen

**Entschieden am 8.12.2026:**

- Projektordner `C:\Users\windo\Documents\React\Gorilla\Gorilla`.
- Browser-Spiel ohne Unreal Engine, Aufbau wie Abyssal.
- **Eigener Code für Gorilla.** Abyssal und die anderen Projekte im React-Ordner dienen als Vorbild; einzelne Teile dürfen übernommen werden.
- **Neuanfang:** Die React-Vorlage wurde gelöscht und durch das eigene Fundament ersetzt (Schritt 0.1).
- **Konten:** Gespielt wird nur mit Konto, wie bei Abyssal (Phase 6.2).
- **Spielkonzept:** Abschnitt 3 gilt als Richtschnur.
- **Arbeitsweise:** Nach Schritt 0.2 hast du entschieden, dass ich ohne Rückfrage bis zum Projektende weiterarbeite (Abschnitt 11).

**Von mir gewählt (änderbar, sag Bescheid):**

- **Steuerung (1.1):** Ducken auf C statt Strg, weil Strg+W im Browser den Tab schließt und sich das nicht verhindern lässt. Schleichen auf Alt (mit dem Daumen gut erreichbar). Ducken schaltet um, statt gehalten zu werden.
- **Gesundheit (1.2):** Wunden heilen von selbst nur bis 60 %. So bleiben Verbandszeug und Erste-Hilfe-Kasten (3.4) wichtig. Nach dem Tod geht es vorerst gesund am Startpunkt weiter; Speicherstände kommen mit Phase 6.
- **HUD (1.2):** Volle Balken blenden sich aus, damit im dunklen Wald wenig vom Bild ablenkt.
- **Taschenlampe (1.3):** Das Spiel beginnt mit ausgeschalteter Lampe und vollem Akku. Der Akku lädt sich nicht von selbst auf. Batterien sind ein knappes Gut, das man in der Welt findet; ab Schritt 3.3 kommen sie ins Inventar. Bis dahin legt man gefundene Batterien sofort ein, bei vollem Akku bleiben sie liegen.
- **Akku-Anzeige (1.3):** Der Akku-Balken erscheint nur kurz nach dem Umschalten und dauerhaft bei wenig Akku – wie die anderen Balken soll er im Dunkeln nicht ständig ablenken.
- **Geräuschwerte (1.4):** Reichweiten in Metern bei Windstille, als Startwerte. Sie werden mit der KI in Phase 2 nachjustiert und stehen in `src/data/noise.js` und `src/data/surfaces.js`.
- **Untergrund (1.4):** Der Untergrund kommt aus derselben Rechnung wie die Bodenfarbe. Was man sieht, bestimmt also, wie es klingt und wie weit es zu hören ist.
- **Äste (1.4):** Beim Schleichen und Ducken knackt nie ein Ast. Wer sich die Mühe macht, soll sich auf die Stille verlassen können.
- **Wind und Wetter (1.4):** Wind verkürzt jede Reichweite um bis zu 40 %. Ab Phase 2 gilt das auch für die Geräusche des Gorillas, ab 4.4 kommen Regen und Gewitter dazu.
- **Keuchen (1.4):** Erschöpft keucht man hörbar (bis 5 m), auch im Versteck. Wer sich verstecken will, sollte vorher nicht sprinten.
- **Hören wie die KI (1.4):** Die Lautstärke der eigenen Schritte folgt denselben Tabellen wie die Reichweiten. So lernt man mit den Ohren, was der Gorilla hört.
- **Unhörbar (1.4):** Der Admin-Schalter wirkt nur auf die KI. Die eigenen Schritte bleiben zu hören.
- **Wegfindung (2.1):** Raster mit 0,5-m-Feldern. Mit 1-m-Feldern brauchte er 2,1 bis 3,1 m breite Lücken und lief fast 20 % Umweg. Mit 0,5 m sind es 1,6 bis 2,1 m, bei etwa 2 ms Rechenzeit je Weg. Wo er nicht durchpasst, du aber schon, entstehen Verstecke.
- **Revier (2.1):** 80 bis 105 m vom Start, kein Ort näher als 55 m. So steht er nicht gleich am Anfang vor dir, ist aber bald zu hören. Die Orte ergeben sich aus dem Welt-Seed und liegen in jedem Spiel an derselben Stelle.
- **Tagesablauf (2.1):** Bedürfnisse statt einer festen Runde. Raten und Dauern sind per Zeitraffer so abgestimmt, dass die Bedürfnisse im Mittel bei 30 bis 55 % liegen und selten voll sind. So entscheidet das größte Bedürfnis, nicht der Zufall. Gut 40 % der Zeit ist er an einem Ort, sonst unterwegs.
- **Klang des Gorillas (2.1):** Räumlich per HRTF, damit man ihn mit Kopfhörern auch vorn und hinten orten kann. Die Lautstärke folgt dem Grundsatz „Man hört ihn, bevor man ihn sieht“: Ein Schritt ist in 25 m so laut wie der eigene Schritt beim Gehen, also weiter zu hören, als die Lampe reicht.
- **Beben (2.1):** Seine Schritte lassen die Sicht ab 16 m leicht beben, am stärksten unter 2 m. Im Flugmodus nicht, damit man ihn ruhig ansehen kann.
- **Nur in der Entwicklungsversion (2.1):** Wo der Gorilla ist und was er vorhat (Debug-Zeilen, KI-Anzeige, Meldungen in der Konsole), gibt es nur dort. In der veröffentlichten Fassung wäre das ein Cheat.
- **Neustart (2.1):** Nach dem Tod sitzt der Gorilla wieder in seinem Nest, wie bei Spielbeginn.
- **Noch ohne Wahrnehmung (2.1):** Bis Schritt 2.2 beachtet er den Spieler nicht. Nur Durchgehen verhindert sein Körper schon jetzt.
- **Stellen statt Angreifen (2.2):** Bis Schritt 2.3 kann er nicht angreifen. Hat er dich gestellt, droht er 4 bis 6 s und lässt dich danach 30 s in Ruhe. So endet jede Jagd sauber und ist schon jetzt testbar.
- **Wer nicht da ist (2.2):** Im Flugmodus und nach dem Tod nimmt er den Spieler nicht wahr. Sonst würde man ihn beim Ansehen aus der Luft aufscheuchen.
- **Fairness (2.2):** Er weiß nur, was er gesehen, gehört oder gerochen hat. Auch bei der Jagd läuft er zur gesehenen oder gehörten Stelle, nie zur echten Position.
- **Hören (2.2):** Ein Geräusch bringt +10 (am Rand seiner Hörweite) bis +35 (direkt neben ihm). Ein einzelner Schritt macht ihn wachsam, erst weitere lassen ihn suchen. Nach dem Umdrehen lauscht er mindestens 1,2 s: Wer dann still ist, hat eine Chance.
- **Deckung (2.2):** Farne verdecken, geduckt mehr als stehend. Felsen und die Kiste zählen mit ihrer Höhe: Über niedrige sieht er hinweg, hinter hohen bist du versteckt.
- **Erkennen (2.2):** Bei hohem Verdacht erkennt er dich schneller, bis doppelt so schnell. Wer ihn schon aufgeschreckt hat, hat weniger Zeit.
- **Spuren (2.2):** Fußspuren riecht er nur bis 4 m. Er muss erst in ihre Nähe kommen; Riechen über große Entfernung wäre Schummeln.
- **Bemerkt (2.2):** Er merkt, dass du ihn ansiehst, wenn er dich sieht und du ihn 0,5 s lang anschaust – nur so weit, wie du ihn selbst sehen kannst. Dann hört das Anschleichen auf: Er brüllt und stürmt los.
- **Brüllen (2.2):** Vor dem Losstürmen brüllt er und steht 1,4 s, höchstens alle 8 s. Das ist der Moment zum Weglaufen.
- **Kontakt (2.2):** Kontakt heißt Sehen oder Hören. Beim Verfolgen verliert er dich nach 3 s ohne beides; wer laut davonrennt, hat ihn weiter auf den Fersen. Beim Anschleichen verliert er dich erst am Ziel oder nach 40 s, denn hinter Bäumen sieht er dich dort mit Absicht nicht.
- **Anschleichen (2.2):** Er plant nur bei neuer Information neu, damit er nicht hin und her schwankt. Seine Augen bleiben dabei beim Spieler.
- **Stehenbleiben (2.2):** Er hält an, sobald sein Bremsweg bis etwa 2,6 m vor dir reicht. Vorher rannte er in dich hinein. Im Galopp kommt er schneller auf Tempo als im Gehen, damit der Angriff nach dem Brüllen wuchtig wirkt.
- **Taschenlampe (2.2):** Für die Lampe ist der Gorilla eine Fläche wie ein Stamm. Aus der Nähe leuchtet sie gedämpft, sonst wäre er aus 2 m nur ein weißer Fleck.
- **Rufe (2.2):** Grunzen und Brüllen werden mit der Entfernung langsamer leiser als Schritte: Bis 15 m bleiben sie voll laut, danach nehmen sie wie Schritte ab, und sie verlieren ihre Höhen langsamer. Mit der Abnahme der Schritte lag das Brüllen schon auf 25 m unter dem Wind. Aus der Nähe ändert sich nichts, lauter ginge es dort nicht.
- **Schwierigkeit (2.2):** Startwerte siehe 2.2. Bis zum Hauptmenü (Phase 6) gilt „Normal“. Schaden, Ressourcen und Lernen kommen mit den Schritten, die sie brauchen.
- **Angriffe sind ehrlich (2.3):** Ob er trifft, entscheidet allein, was seine Faust oder Brust wirklich berührt – keine Würfel, kein Treffer durch Stämme. Jeder Angriff kündigt sich an (Bellen, Aufrichten oder Ducken). Wer aufpasst, kann ausweichen.
- **Schaden (2.3):** Faustschlag 25, Sprung 40 bei Normal. Vier Schläge töten aus voller Gesundheit; weil Wunden nur bis 60 % heilen, wird schon der zweite Kontakt gefährlich.
- **Anspringen erst ab Normal (2.3):** Auf Leicht schlägt er nur zu. Wer das Spiel kennenlernt, soll fliehen können, ohne aus 10 m überrascht zu werden.
- **Fliehen lohnt sich (2.3):** Sprintend (6 m/s) bist du schneller als sein Galopp (5 m/s); nach einem Sprung braucht er 1,1 s, um sich zu fangen. Ausdauer entscheidet also über die Flucht.
- **Drohen statt Angreifen nur noch zwischen Stämmen (2.3):** Kommt er nicht an dich heran, droht er und lässt dich 30 s in Ruhe. So werden enge Stellen zu echten Verstecken.
- **Nach dem Tod (2.3):** Er brüllt über dir und zieht ab, statt weiter zuzuschlagen. Der Todesbildschirm nennt die Ursache.

**Später zu klären:** Technik für den Multiplayer, Story und Setting, Adresse der Veröffentlichung.
