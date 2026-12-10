// Werte des Gorillas zum Abstimmen. Startwerte – sie werden mit der KI in Phase 2 nachjustiert.
// Maße in Metern, Zeiten in Sekunden, Tempo in Metern pro Sekunde, Drehung in Bogenmaß pro Sekunde.

/** Körper und Bewegung */
export const GORILLA = {
  radius: 0.55, // Körper als Kreis gegen Stämme und Felsen. So viel Platz braucht er auch beim Weg durch den Wald.
  navCell: 0.5, // Feldgröße der Wegfindung: Zwischen zwei Stämmen braucht er so 1,6 bis 2,1 m Platz, der Spieler 0,7 m.
  walkSpeed: 1.2, // gemächlich durchs Revier
  searchSpeed: 1.5, // suchend: zügig, aber aufmerksam
  stalkSpeed: 0.9, // anschleichend: langsam, Hände und Füße setzt er leise auf
  runSpeed: 5, // verfolgend: schneller, als du gehst (3 m/s), langsamer, als du sprintest (6 m/s)
  turnSpeed: 1.2, // Drehung im Gehen
  runTurn: 2.2, // Drehung im Rennen
  turnInPlace: 0.9, // Drehung auf der Stelle
  alertTurn: 1.8, // wachsam dreht er sich schneller zur Quelle eines Geräuschs
  stride: 1.6, // so weit kommt er mit einem ganzen Schrittzyklus (jede Hand und jeder Fuß setzt einmal auf) …
  runStride: 2.4, // … und im Galopp
  sitSpeed: 0.8, // Anteil pro Sekunde, um den er sich setzt oder aufsteht (0,8 = gut eine Sekunde)
};

/**
 * Wie weit seine Geräusche bei Windstille reichen (Meter); Wind verkürzt sie wie beim Spieler. Schritte
 * zusätzlich mal Untergrund – rennend lauter, schleichend leiser. Brummen: das zufriedene, tiefe Grollen
 * beim Fressen und Ruhen. Grunzen: seine Warnung, wenn er etwas bemerkt. Keuchen: sein Atem beim Rennen.
 * Bellen: der kurze, scharfe Laut, wenn er zum Angriff ausholt. Landung: nach dem Sprung.
 */
export const GORILLA_NOISE = { foot: 30, hand: 18, huff: 25, rumble: 35, sniff: 8, chew: 6, settle: 15, grunt: 40, roar: 120, pant: 20, bark: 70, land: 40 };

// --- Wahrnehmung (Werte für „Normal“; data/difficulty.js ändert Reichweiten und Reaktionszeit) ---------

/**
 * Sehen: ein Blickfeld nach vorn, eine Sichtlinie (Stämme, Felsen und Hügel verdecken) und eine Reichweite,
 * die vom Licht abhängt. Wer im Dunkeln steht, ist schwer zu sehen – wer die Lampe anhat, verrät sich.
 * Erkannt hat er dich erst, wenn er dich eine Weile gesehen hat: Du hast einen Moment, um zu reagieren.
 */
export const SIGHT = {
  eye: 1.5, // Augenhöhe auf allen vieren (m) …
  ahead: 0.9, // … so weit vor der Körpermitte
  fov: 1.05, // bis zu diesem Winkel neben der Blickrichtung (≈ 60°) sieht er voll …
  edge: 1.9, // … bis hierher (≈ 110°) nur aus dem Augenwinkel – vor allem, was sich bewegt oder leuchtet:
  glance: { moving: 0.8, still: 0.3 }, // so viel der vollen Sicht bleibt dort, wenn du dich bewegst bzw. stillhältst
  moonlit: 30, // so weit erkennt er dich im Mondlicht auf offener Fläche (m) …
  canopy: 11, // … und unter dichten Bäumen
  ferns: 0.4, // Farne um dich herum verdecken dich: bis zu diesem Anteil der Reichweite (geduckt; stehend 40 % davon)
  crouch: 0.5, // geduckt bleibt so viel der Reichweite …
  sneak: 0.85, // … schleichend so viel …
  still: 0.7, // … und stillstehend so viel
  flashlight: 55, // Mit eingeschalteter Lampe sieht er dich so weit (m) …
  beam: 80, // … und leuchtest du ihn an, noch weiter.
  beamAngle: 0.45, // „Angeleuchtet“: bis zu diesem Winkel zwischen Lichtstrahl und ihm (Bogenmaß)
  lantern: { radius: 8, range: 32 }, // Im Schein der Laterne (bis radius m von ihr) sieht er dich aus range m.
  fog: 1.6, // Nebel: höchstens fog / Nebeldichte Meter (bei der üblichen Dichte 0,02 sind das 80 m)
  rate: 1, // Erkennen: so viel pro Sekunde bei voller Sicht – ganz nah also nach einer Sekunde …
  fade: 0.35, // … und so viel verblasst pro Sekunde, wenn er dich nicht mehr sieht
  interval: 0.1, // so oft prüft er die Sicht (s)
};

/** Hören: Geräusche, die ihn erreichen, verraten ihm ungefähr, woher sie kamen. */
export const HEARING = {
  error: 0.12, // Die Richtung hört er auf so viel genau: Abweichung bis zu diesem Anteil der Entfernung.
};

/**
 * Merkt er, dass du ihn ansiehst? Nur, wenn er dich gerade sieht und du in seine Richtung schaust (bis zu
 * angle neben deiner Blickmitte) – und nur so weit, wie du ihn sehen kannst: im Mondlicht offen 25 m, unter
 * dichten Bäumen 10, mit Lampe 15 und im Lichtkegel 40 m.
 */
export const WATCH = { angle: 0.6, open: 25, forest: 10, lit: 15, beam: 40, beamAngle: 0.3 };

/**
 * Verdacht (0 … 100): Geräusche und Blicke lassen ihn steigen, mit der Zeit sinkt er. Die Schwellen
 * schalten zwischen Ruhig, Wachsam und Suchend. Hat er dich erkannt, jagt er – egal wie hoch der Verdacht.
 */
export const SUSPICION = {
  alert: 15, // ab diesem Verdacht wird er wachsam …
  search: 55, // … ab diesem sucht er …
  calm: 8, // … und darunter beruhigt er sich wieder
  hear: [10, 35], // so viel bringt ein Geräusch: am Rand seiner Hörweite … direkt neben ihm
  sight: 50, // so viel pro Sekunde, solange er dich (noch unsicher) sieht – bei voller Sicht
  hold: 4, // so lange nach dem letzten Hinweis bleibt der Verdacht, wie er ist (s) …
  decay: 5, // … dann sinkt er um so viel pro Sekunde …
  searchDecay: 1, // … beim Suchen langsamer
};

/** Reaktionszeit (s): So lange dauert es, bis er sich nach einem Geräusch umdreht und grunzt. */
export const REACTION = 0.8;

/** Wachsam: Er erstarrt (Reaktionszeit), dreht sich zur Quelle, grunzt und lauscht. */
export const ALERT = {
  listen: 1.2, // so lange lauscht er nach dem Umdrehen mindestens, bevor er suchen geht (s) – deine Chance
  look: [2, 3.5], // schaut so lange zur Quelle …
  sniff: [1.5, 2.5], // … und schnüffelt so lange, im Wechsel
  grunt: 6, // höchstens so oft grunzt er (s)
};

/** Suchen: erst zur letzten bekannten Stelle, dann frischen Spuren nach oder Verstecke in der Nähe prüfen. */
export const SEARCH = {
  duration: 45, // so lange nach dem letzten Hinweis sucht er, dann gibt er auf (s)
  look: [3, 5], // an jeder Stelle schaut er sich so lange um …
  sniff: [2, 4], // … und schnüffelt so lange
  spots: 4, // so viele Verstecke prüft er um die letzte bekannte Stelle …
  spotRange: [4, 14], // … in diesem Abstand (m)
  scent: 4, // Fußspuren riecht er bis zu dieser Entfernung (m) …
  trackAge: 75, // … solange sie jünger sind (s)
  trackLead: 8, // folgt er einer Spur, geht er jeweils so weit voraus (m)
};

/** Deine Fußspuren: alle so viele Meter eine, so lange bleiben sie frisch (s), höchstens so viele. */
export const TRACKS = { spacing: 1.2, keep: 120, max: 200 };

/**
 * Jagen. Anschleichen, solange du ihn nicht bemerkt hast: langsam, leise und hinter Bäumen, am liebsten
 * von hinten oder von der Seite. Verfolgen, sobald du ihn siehst oder er nah genug ist: offen und schnell,
 * dorthin, wo du gleich sein wirst.
 */
export const HUNT = {
  lost: 3, // so lange (s) nichts von dir gesehen oder gehört, dann hat er dich verloren und sucht …
  lostStalking: 40, // … beim Anschleichen erst, wenn er hinter dir angekommen ist, oder nach so langer Zeit (s):
  // Hinter Bäumen sieht er dich ja absichtlich nicht.
  ahead: 1.2, // so weit voraus (s) rechnet er deinen Weg beim Verfolgen – er schneidet ab
  guess: 1.5, // Sieht er dich nicht mehr, sucht er dort, wo du so viele Sekunden später wärst.
  charge: 8, // so nah angeschlichen, stürmt er los (m)
  noticed: 0.5, // so lange musst du ihn ansehen, damit er merkt, dass du ihn bemerkt hast (s)
  flee: 4.5, // Rennst du schneller als das (m/s), schleicht er nicht mehr, sondern setzt nach.
  replan: { chase: 0.35, stalk: 1.5 }, // so oft plant er den Weg neu (s)
  stalkCost: 6, // Anschleichen: Felder in deinem Blick kosten bis zu so viel mehr Weg
  behind: 2.5, // Ziel beim Anschleichen: so weit hinter dir (m)
  reach: 2.2, // so nah kommt er heran (m, Mitte zu Mitte)
  roarPause: 1.4, // bevor er losstürmt, brüllt er und steht so lange (s)
  roarEvery: 8, // höchstens so oft brüllt er (s)
  standoff: [4, 6], // Kommt er nicht an dich heran (du stehst zwischen Stämmen, wo er nicht durchpasst), droht er so lange …
  release: 30, // … und lässt dich danach so lange in Ruhe (s).
  triumph: 2.5, // Hat er dich getötet, brüllt er und steht so lange über dir (s), dann zieht er ab.
};

/**
 * Angriffe (Plan 9.6). Jeder läuft in drei Abschnitten ab: Ausholen (windup – zu sehen und zu hören, deine
 * Chance auszuweichen), Treffer-Fenster (active – nur dann kann er treffen) und Erholen (recover). Getroffen
 * wird nur, was seine Faust bzw. seine Brust in diesem Fenster wirklich berührt (radius, Meter), und nie
 * durch einen Stamm oder Felsen hindurch.
 *
 * range: von … bis (m, Mitte zu Mitte) – so weit weg darfst du sein, wenn er sich entscheidet. angle: so weit
 * (Bogenmaß) neben seiner Blickrichtung darfst du dabei stehen; beim Ausholen dreht er sich zu dir.
 * damage: Schaden bei „Normal“ (data/difficulty.js ändert ihn). knock: so schnell (m/s) wirft dich der
 * Treffer zurück, lift: so schnell nach oben. cooldown: frühestens nach so vielen Sekunden wieder.
 * from: ab diesem Schwierigkeitsgrad. chance: so wahrscheinlich wählt er ihn bei jeder Gelegenheit.
 * cause: steht auf dem Todesbildschirm.
 */
export const ATTACKS = {
  swipe: {
    label: 'Faustschlag',
    range: [0, 2.5],
    angle: 1.2,
    windup: 0.45,
    active: 0.16,
    recover: 0.55,
    radius: 0.5,
    damage: 25,
    knock: 5,
    lift: 2.5,
    cooldown: 0.4,
    from: 'leicht',
    chance: 1,
    cause: 'Vom Gorilla erschlagen',
  },
  lunge: {
    label: 'Anspringen',
    range: [3.5, 10],
    angle: 0.5,
    windup: 0.5,
    active: 0.18, // nach der Landung trifft er noch so lange – dazu kommt der ganze Flug
    recover: 1.1, // nach der Landung: Er muss sich fangen – deine Chance zu fliehen
    radius: 0.85,
    damage: 40,
    knock: 8,
    lift: 3.5,
    cooldown: 6,
    from: 'normal',
    chance: 0.35,
    cause: 'Vom Gorilla angesprungen',
    speed: 10, // so schnell fliegt er (m/s) …
    height: 0.7, // … so hoch hebt er ab (m) …
    short: 1.1, // … und landet so weit vor der Stelle, an der er dich erwartet (m) – mit der Brust auf dir
    slope: 1.8, // höchstens so viel höher oder tiefer darf das Ziel liegen (m)
  },
};

/**
 * Bedürfnisse: so viel wächst jedes pro Sekunde (1 = dringend). Sie bestimmen, wohin er als Nächstes zieht.
 * Die Raten passen zu seinen Wegen: Im Zeitraffer liegen die Bedürfnisse im Mittel bei 30 bis 55 % und
 * sind selten ganz voll – so entscheidet wirklich das größte Bedürfnis und nicht der Zufall.
 */
export const NEEDS = {
  hunger: { label: 'Hunger', rate: 1 / 360 },
  fatigue: { label: 'Müdigkeit', rate: 1 / 720 },
  restless: { label: 'Unruhe', rate: 1 / 240 },
};

/**
 * Was er an einem Ort tut: Haltung, Bewegung, Dauer, welches Bedürfnis es stillt und wie viel davon
 * (relief: 1 = ganz). Damit verbringt er gut 40 % der Zeit an einem Ort und ist sonst unterwegs.
 */
export const ACTIVITIES = {
  rest: { label: 'ruht', pose: 'sit', gesture: 'rest', duration: [50, 90], satisfies: 'fatigue', relief: 1 },
  feed: { label: 'frisst', pose: 'sit', gesture: 'feed', duration: [35, 65], satisfies: 'hunger', relief: 1 },
  look: { label: 'hält Ausschau', pose: 'stand', gesture: 'look', duration: [15, 25], satisfies: 'restless', relief: 0.8 },
  sniff: { label: 'schnüffelt', pose: 'stand', gesture: 'sniff', duration: [10, 16], satisfies: 'restless', relief: 0.5 },
  pause: { label: 'bleibt stehen', pose: 'stand', gesture: 'look', duration: [3, 6], satisfies: null, relief: 0 },
};

/** Orte im Revier: welches Bedürfnis dorthin zieht und was er dort tut. */
export const PLACES = {
  nest: { label: 'Nest', need: 'fatigue', activity: 'rest' },
  food: { label: 'Futterplatz', need: 'hunger', activity: 'feed' },
  lookout: { label: 'Aussichtspunkt', need: 'restless', activity: 'look' },
  patrol: { label: 'Streifpunkt', need: 'restless', activity: 'sniff' },
};

/** Lage des Reviers: so weit vom Startpunkt entfernt, so groß, und so viel Abstand halten alle Orte zum Start. */
export const TERRITORY = { distance: [80, 105], radius: 62, keepAway: 55 };

/** Tagesablauf im Zustand „Ruhig“ */
export const ROUTINE = {
  startRest: [8, 14], // so lange ruht er zu Spielbeginn im Nest
  pauseAfter: [20, 40], // nach so vielen Sekunden Weg bleibt er vielleicht kurz stehen …
  pauseChance: 0.5, // … mit dieser Wahrscheinlichkeit
};
