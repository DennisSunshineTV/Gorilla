// Verhalten des Gorillas als Zustandsautomat. Verletzt und Rückzug kommen mit Schritt 2.4 dazu.
// - Ruhig: Er zieht zwischen den Orten seines Reviers umher. Wohin, bestimmen seine Bedürfnisse – Hunger
//   führt zum Futter, Müdigkeit ins Nest, Unruhe zum Aussichtspunkt und an den Rand des Reviers –, dazu etwas
//   Zufall und der Weg dorthin. Unterwegs bleibt er manchmal stehen und schaut sich um.
// - Wachsam: Ein Geräusch oder ein Schatten – er erstarrt, dreht sich zur Quelle und grunzt (eine Warnung,
//   die du hörst), dann schaut und schnüffelt er. Bleibt es ruhig, beruhigt er sich wieder.
// - Suchend: Er geht dorthin, wo er dich zuletzt bemerkt hat, folgt frischen Fußspuren und prüft Verstecke
//   in der Nähe. Findet er nichts, gibt er nach einer Weile auf.
// - Jagend: Hat er dich erkannt und du ihn nicht bemerkt, schleicht er sich an – hinter Bäumen, gern von
//   hinten. Sonst brüllt er und verfolgt dich offen und schnell, dorthin, wo du gleich sein wirst. Sieht und
//   hört er nichts mehr von dir, sucht er.
// - Angreifend: Bist du in Reichweite und sieht er dich, schlägt er mit der Faust zu oder springt dich an
//   (data/gorilla.js, ATTACKS) – erst holt er aus, dann trifft er nur, was er wirklich erreicht. Danach
//   jagt er weiter. Hat er dich getötet, brüllt er über dir und zieht ab.
// Was er über dich weiß, kommt allein aus seinen Sinnen (senses.js). Jeden Zustandswechsel und jede
// Entscheidung meldet er mit Grund über log (in der Entwicklungsversion in der Konsole).
// Reine Logik ohne Grafik: Den Körper steuert er über body (gorilla.js).
import { clamp } from '../core/math.js';
import { DIFFICULTY } from '../data/difficulty.js';
import { ACTIVITIES, ALERT, ATTACKS, GORILLA, HUNT, NEEDS, PLACES, REACTION, ROUTINE, SEARCH, SUSPICION, WATCH } from '../data/gorilla.js';
import { CoverMap } from './cover.js';

const STATE_LABEL = { calm: 'Ruhig', alert: 'Wachsam', search: 'Suchend', hunt: 'Jagend', attack: 'Angreifend' };
const GOAL_TEXT = { clue: 'geht zum letzten Hinweis', trail: 'folgt deiner Fährte', spot: 'prüft ein Versteck' };
const HUNT_TEXT = { stalk: 'schleicht sich an', roar: 'brüllt', chase: 'verfolgt dich', standoff: 'kommt nicht an dich heran – droht' };
const STRIKE_TEXT = { windup: 'holt aus', flight: 'springt', active: 'schlägt zu', recover: 'fängt sich' };
const FAR = 120; // Orte in dieser Entfernung (Meter) wiegen etwas weniger als nahe
const DISTANCE_WEIGHT = 0.3; // so viel weniger (Anteil)
const BASE_PULL = 0.2; // jeder Ort zieht ein wenig, auch wenn das Bedürfnis gestillt ist
const CHANCE = 0.4; // Zufall bei der Wahl: Gewicht × 0,8 … 1,2
const NEW_CLUE = 3; // Beim Suchen geht er einem neuen Hinweis nach, wenn er so weit (m) vom alten liegt …
const RECHECK = 2; // … oder der alte so viele Sekunden zurückliegt
const SPOT_CANDIDATES = 20; // so viele Stellen prüft er, um Verstecke zu finden …
const SPOT_SPACING = 4; // … die so weit auseinanderliegen
const STALK_NODES = 30000; // so viele Felder darf die Suche nach einem verdeckten Weg höchstens prüfen
const ROAR_GESTURE = 1.5; // so lange (s) dauert die Geste beim Brüllen
const STANDOFF_REACH = 3; // Kommt er nicht näher heran (z. B. du stehst zwischen Stämmen), droht er auch aus dieser Entfernung (m, zusätzlich).
const AIM_LOCK = 0.6; // so viel des Ausholens folgt er dir noch mit dem Blick, dann steht die Richtung fest
const SWIPE_EARLY = 0.3; // Zum Faustschlag holt er schon aus, wenn er so viel (m) vor der Reichweite zum Stehen käme.

/** Winkel auf −π … π. */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const percent = (value) => `${Math.round(value * 100)} %`;

export class GorillaBrain {
  /**
   * body: der Gorilla (goTo, stop, faceTo, lookAt, setPose, setGesture, grunt, roar, hold, quiet, arrived,
   * failed, standing, stoppingDistance, position, collision). territory: Orte des Reviers. senses: seine Wahrnehmung.
   * log: (text) => {} für die Konsole oder null. Los geht es mit reset().
   */
  constructor({ body, territory, senses, random = Math.random, log = null }) {
    this.body = body;
    this.territory = territory;
    this.senses = senses;
    this.random = random;
    this.log = log;
    this.needs = {};
    this.cover = new CoverMap(body.collision); // wo du ihn sehen würdest – zum Anschleichen
    this.spots = []; // Verstecke, die er beim Suchen noch prüfen will
  }

  get now() {
    return this.senses.time;
  }

  /** Wie beim Spielbeginn: ruhig, sitzt ausgeruht im Nest und ruht noch kurz. */
  reset() {
    this.state = 'calm';
    this.needs = { hunger: 0.3 + this.random() * 0.2, fatigue: 0.05, restless: 0.4 + this.random() * 0.2 };
    this.place = this.territory.places[0]; // das Nest
    this.target = null;
    this.walked = 0;
    this.nextPause = this.between(ROUTINE.pauseAfter);
    this.lastGrunt = -Infinity;
    this.lastRoar = -Infinity;
    this.lastAttack = {}; // wann er welchen Angriff zuletzt begonnen hat
    this.lastKind = null; // welchen zuletzt – derselbe Sprung nie zweimal hintereinander
    this.won = false; // hat dich getötet
    this.spots = [];
    this.goal = null;
    this.startActivity('rest', 'Spielbeginn', this.between(ROUTINE.startRest));
  }

  /** Einmal pro Bild, nach den Sinnen. */
  update(dt) {
    for (const key in NEEDS) this.needs[key] = Math.min(1, this.needs[key] + NEEDS[key].rate * dt);
    this.react();
    switch (this.state) {
      case 'calm':
        this.updateCalm(dt);
        break;
      case 'alert':
        this.updateAlert(dt);
        break;
      case 'search':
        this.updateSearch(dt);
        break;
      case 'hunt':
        this.updateHunt(dt);
        break;
      case 'attack':
        this.updateAttack(dt);
        break;
    }
  }

  /** Was seine Sinne auslösen: Hat er dich erkannt, jagt er; steigt der Verdacht, wird er wachsam. */
  react() {
    const s = this.senses;
    if (this.state !== 'hunt' && this.state !== 'attack' && s.spotted) {
      this.enterHunt(`hat dich erkannt (${Math.round(s.lastSeen.distance)} m)`);
    } else if (this.state === 'calm' && s.suspicion >= SUSPICION.alert) {
      this.enterAlert(`${this.clueText()} · Verdacht ${Math.round(s.suspicion)}`);
    }
  }

  // --- Ruhig --------------------------------------------------------------------------------

  updateCalm(dt) {
    switch (this.mode) {
      case 'act':
        this.timer -= dt;
        if (this.timer <= 0) this.finishActivity();
        break;
      case 'rise': // erst aufstehen, dann losgehen
        if (this.body.standing) this.travel();
        break;
      case 'travel':
        if (this.body.arrived) {
          this.arrive();
        } else if (this.body.failed) {
          this.failedPlace = this.target;
          this.chooseNext(`Weg zum ${this.target.label} versperrt`);
        } else {
          this.maybePause(dt);
        }
        break;
      case 'pause':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'travel';
          this.body.hold = false;
          this.body.setGesture(null);
        }
        break;
    }
  }

  /** Zurück zum Alltag: Er sucht sich – nach Bedürfnis – den nächsten Ort aus. */
  enterCalm(reason, short) {
    this.setState('calm', reason);
    this.won = false;
    // Wer aufgibt, ist nicht mehr misstrauisch – sonst würde er gleich wieder wachsam.
    this.senses.suspicion = Math.min(this.senses.suspicion, SUSPICION.calm - 1);
    this.relax();
    this.spots = [];
    this.goal = null;
    this.place = null; // auch der Ort, an dem er war, kommt wieder in Frage
    this.walked = 0;
    this.chooseNext(short);
  }

  /**
   * Nächstes Ziel nach Bedürfnis: Jeder Ort zieht mit dem Bedürfnis, das er stillt, nahe Orte etwas mehr,
   * dazu etwas Zufall. Nie zweimal hintereinander derselbe Ort; except schließt einen weiteren aus.
   */
  chooseNext(reason, except = null) {
    const { x, z } = this.body.position;
    let best = null;
    let bestScore = -Infinity;
    for (const place of this.territory.places) {
      if (place === this.place || place === this.failedPlace || place === except) continue;
      const need = this.needs[PLACES[place.kind].need];
      const distance = Math.hypot(place.x - x, place.z - z);
      const score = (BASE_PULL + need) * (1 - DISTANCE_WEIGHT * clamp(distance / FAR, 0, 1)) * (1 - CHANCE / 2 + CHANCE * this.random());
      if (score > bestScore) {
        bestScore = score;
        best = place;
      }
    }
    this.failedPlace = null;
    if (!best) {
      this.startActivity('pause', `${reason} – kein anderer Ort erreichbar`);
      return;
    }
    const need = PLACES[best.kind].need;
    const distance = Math.hypot(best.x - x, best.z - z);
    this.target = best;
    this.say(`zieht zum ${best.label} – ${NEEDS[need].label} ${percent(this.needs[need])}, ${Math.round(distance)} m (${reason})`);
    this.body.setGesture(null);
    if (this.body.standing) {
      this.travel();
    } else {
      this.mode = 'rise';
      this.body.setPose('stand');
    }
  }

  travel() {
    if (this.body.goTo(this.target.x, this.target.z)) {
      this.mode = 'travel';
      this.walked = 0;
      return;
    }
    // Kein Weg (z. B. nach dem Versetzen in einem Dickicht): kurz verschnaufen, dann ein anderes Ziel
    this.failedPlace = this.target;
    this.startActivity('pause', `kein Weg zum ${this.target.label}`);
  }

  /** Unterwegs bleibt er ab und zu stehen und schaut sich um. */
  maybePause(dt) {
    this.walked += dt;
    if (this.walked < this.nextPause) return;
    this.walked = 0;
    this.nextPause = this.between(ROUTINE.pauseAfter);
    if (this.random() >= ROUTINE.pauseChance) return;
    this.mode = 'pause';
    this.timer = this.between(ACTIVITIES.pause.duration);
    this.body.hold = true;
    this.body.setGesture(ACTIVITIES.pause.gesture);
  }

  arrive() {
    this.place = this.target;
    this.target = null;
    this.startActivity(PLACES[this.place.kind].activity, `angekommen: ${this.place.label}`);
  }

  startActivity(key, reason, duration = null) {
    const activity = ACTIVITIES[key];
    this.mode = 'act';
    this.activity = key;
    this.timer = duration ?? this.between(activity.duration);
    this.body.stop();
    this.body.setPose(activity.pose);
    this.body.setGesture(activity.gesture);
    this.say(`${activity.label} für ${Math.round(this.timer)} s (${reason})`);
  }

  finishActivity(reason = null) {
    const activity = ACTIVITIES[this.activity];
    if (activity.satisfies) this.needs[activity.satisfies] = Math.max(0, this.needs[activity.satisfies] - activity.relief);
    this.chooseNext(reason ?? `fertig: ${activity.label}`);
  }

  // --- Wachsam ------------------------------------------------------------------------------

  /** Er erstarrt, steht auf, wenn er saß, und dreht sich nach der Reaktionszeit zur Quelle. */
  enterAlert(reason) {
    this.setState('alert', reason);
    this.relax();
    this.mode = 'freeze';
    this.timer = REACTION * this.senses.difficulty.reaction;
    this.clueTime = this.senses.clue?.time ?? this.now;
    this.body.stop();
    this.body.setPose('stand');
    this.body.setGesture('alert');
  }

  updateAlert(dt) {
    const s = this.senses;
    this.timer -= dt;
    if (this.mode === 'freeze') {
      if (this.timer <= 0 && this.body.standing) {
        this.mode = 'watch';
        this.listened = 0;
        this.turnToClue();
        this.grunt();
      }
      return;
    }
    this.listened += dt;
    if (s.clue && s.clue.time > this.clueTime) this.turnToClue(); // ein neuer Hinweis: dorthin schauen
    if (s.suspicion >= SUSPICION.search && this.listened >= ALERT.listen) {
      this.enterSearch(`Verdacht ${Math.round(s.suspicion)} – sieht nach (${this.clueText()})`);
    } else if (s.suspicion < SUSPICION.calm) {
      this.enterCalm(`beruhigt sich · Verdacht ${Math.floor(s.suspicion)}`, 'beruhigt');
    } else if (this.timer <= 0) {
      // abwechselnd zur Quelle schauen und schnüffeln
      const sniffing = this.body.gesture === 'sniff';
      this.body.setGesture(sniffing ? 'alert' : 'sniff');
      this.timer = this.between(sniffing ? ALERT.look : ALERT.sniff);
    }
  }

  /** Dreht sich zum letzten Hinweis und schaut hin. */
  turnToClue() {
    const clue = this.senses.clue;
    this.clueTime = clue?.time ?? this.now;
    this.body.setGesture('alert');
    this.timer = this.between(ALERT.look);
    if (clue) {
      this.body.faceTo(clue.x, clue.z);
      this.body.lookAt(clue.x, clue.z);
    }
  }

  /** Grunzen – nicht öfter als alle ALERT.grunt Sekunden. */
  grunt() {
    if (this.now - this.lastGrunt < ALERT.grunt) return;
    this.lastGrunt = this.now;
    this.body.grunt();
  }

  // --- Suchend ------------------------------------------------------------------------------

  enterSearch(reason) {
    this.setState('search', reason);
    this.relax();
    this.body.setPose('stand');
    this.trailTime = -Infinity; // Fußspuren bis hierher ist er schon gefolgt
    this.goToClue();
  }

  /** Zum letzten Hinweis – dort beginnt die Suche. */
  goToClue() {
    const s = this.senses;
    const clue = s.clue ?? s.known ?? { x: this.body.position.x, z: this.body.position.z, time: this.now };
    this.clueTime = clue.time;
    this.searchFrom = { x: clue.x, z: clue.z }; // Mitte der Suche
    this.spots = [];
    this.searchGo(clue.x, clue.z, 'clue');
  }

  /** Geht suchend nach (x, z). kind: 'clue' (letzter Hinweis), 'trail' (Fährte) oder 'spot' (Versteck). */
  searchGo(x, z, kind) {
    this.mode = 'go';
    this.goalKind = kind;
    this.goal = { x, z };
    this.body.setGesture(null);
    this.body.faceTo(null);
    this.body.lookAt(null);
    if (!this.body.goTo(x, z, { speed: GORILLA.searchSpeed })) this.inspect(true); // kein Weg dorthin: hier umschauen
  }

  updateSearch(dt) {
    const s = this.senses;
    if (s.clue && s.clue.time > this.clueTime) {
      const moved = Math.hypot(s.clue.x - this.searchFrom.x, s.clue.z - this.searchFrom.z);
      if (moved > NEW_CLUE || s.clue.time - this.clueTime > RECHECK) {
        this.say(`neuer Hinweis: ${this.clueText()} – geht hin`);
        this.goToClue();
        return;
      }
      this.clueTime = s.clue.time;
    }
    if (s.sinceStimulus > SEARCH.duration * s.difficulty.pursuit) {
      this.enterCalm(`gibt die Suche auf – ${Math.round(s.sinceStimulus)} s ohne Hinweis`, 'nach der Suche');
      return;
    }
    switch (this.mode) {
      case 'go':
        if (this.body.arrived || this.body.failed) this.inspect(this.goalKind !== 'trail'); // auf der Fährte nur schnüffeln
        break;
      case 'look':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.mode = 'sniff';
          this.timer = this.between(SEARCH.sniff);
          this.body.setGesture('sniff');
        }
        break;
      case 'sniff':
        this.timer -= dt;
        if (this.timer <= 0) this.nextSearchTarget();
        break;
    }
  }

  /** Am Ziel: umschauen, dann schnüffeln (look = false: nur schnüffeln). */
  inspect(look) {
    this.body.stop();
    this.mode = look ? 'look' : 'sniff';
    this.timer = this.between(look ? SEARCH.look : SEARCH.sniff);
    this.body.setGesture(look ? 'look' : 'sniff');
  }

  /** Wohin als Nächstes: einer frischen Fährte nach – sonst zum nächsten Versteck um die letzte bekannte Stelle. */
  nextSearchTarget() {
    const p = this.body.position;
    const track = this.senses.trail(p.x, p.z, this.trailTime, { scent: SEARCH.scent, age: SEARCH.trackAge, lead: SEARCH.trackLead });
    if (track) {
      if (this.goalKind !== 'trail') this.say('riecht deine Fährte – folgt ihr');
      this.trailTime = track.time;
      this.searchFrom = { x: track.x, z: track.z };
      this.spots = [];
      this.searchGo(track.x, track.z, 'trail');
      return;
    }
    if (!this.spots.length) {
      this.spots = this.pickSpots(this.searchFrom.x, this.searchFrom.z);
      if (this.spots.length) this.say(`prüft ${this.spots.length} Verstecke in der Nähe`);
    }
    const spot = this.spots.shift();
    if (spot) this.searchGo(spot.x, spot.z, 'spot');
    else this.inspect(true);
  }

  /** Verstecke rund um (cx, cz): Stellen bei Stämmen, in Farnen und dichtem Wald – die besten, das nächste zuerst. */
  pickSpots(cx, cz) {
    const [near, far] = SEARCH.spotRange;
    const candidates = [];
    for (let i = 0; i < SPOT_CANDIDATES; i++) {
      const a = ((i + this.random()) / SPOT_CANDIDATES) * Math.PI * 2;
      const r = near + this.random() * (far - near);
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      candidates.push({ x, z, score: this.senses.hidingScore(x, z) + this.random() * 0.3 });
    }
    candidates.sort((a, b) => b.score - a.score);
    const chosen = [];
    for (const c of candidates) {
      if (chosen.length >= SEARCH.spots) break;
      if (chosen.every((s) => Math.hypot(s.x - c.x, s.z - c.z) >= SPOT_SPACING)) chosen.push(c);
    }
    // Reihenfolge: jeweils das nächste
    const ordered = [];
    let { x, z } = this.body.position;
    while (chosen.length) {
      let k = 0;
      for (let i = 1; i < chosen.length; i++) {
        if (Math.hypot(chosen[i].x - x, chosen[i].z - z) < Math.hypot(chosen[k].x - x, chosen[k].z - z)) k = i;
      }
      const [spot] = chosen.splice(k, 1);
      ordered.push(spot);
      ({ x, z } = spot);
    }
    return ordered;
  }

  // --- Jagend -------------------------------------------------------------------------------

  enterHunt(reason) {
    const s = this.senses;
    const seen = s.lastSeen;
    this.setState('hunt', reason);
    this.relax();
    this.body.setPose('stand');
    this.spots = [];
    if (s.noticed) this.startChase('du hast ihn bemerkt');
    else if (seen.distance <= HUNT.charge) this.startChase(`du bist nah (${Math.round(seen.distance)} m)`);
    else if (seen.speed > HUNT.flee) this.startChase('du rennst');
    else this.startStalk();
  }

  updateHunt(dt) {
    const s = this.senses;
    // Verloren hat er dich, wenn er eine Weile nichts mehr von dir sieht oder hört. Beim Anschleichen verliert
    // er dich absichtlich aus den Augen – dann erst, wenn er hinter dir angekommen ist, oder nach langer Zeit.
    const since = s.sinceContact;
    const limit = (this.mode === 'stalk' && !this.body.arrived ? HUNT.lostStalking : HUNT.lost) * s.difficulty.pursuit;
    if (this.mode !== 'standoff' && since > limit) {
      this.lose(since);
      return;
    }
    switch (this.mode) {
      case 'stalk':
        this.updateStalk(dt);
        break;
      case 'roar':
        this.timer -= dt;
        if (s.seeing) this.watchPlayer();
        if (this.timer <= 0) {
          this.mode = 'chase';
          this.replan = 0;
          this.body.setGesture(null);
          this.body.faceTo(null);
        }
        break;
      case 'chase':
        this.updateChase(dt);
        break;
      case 'standoff':
        this.updateStandoff(dt);
        break;
    }
  }

  startStalk() {
    this.mode = 'stalk';
    this.replan = 0;
    this.plannedFor = -Infinity; // Zeit des Hinweises, nach dem er seinen Weg zuletzt geplant hat
    this.body.quiet = true; // setzt Hände und Füße leise auf
    this.body.setGesture(null);
    this.say('schleicht sich an – verdeckt hinter Bäumen, von hinten');
  }

  updateStalk(dt) {
    const s = this.senses;
    const known = s.known;
    const p = this.body.position;
    const distance = Math.hypot(known.x - p.x, known.z - p.z);
    this.body.lookAt(known.x, known.z); // die Augen immer bei dir
    if (s.noticed) {
      this.startChase('du hast ihn bemerkt');
      return;
    }
    if (s.seeing && distance <= HUNT.charge) {
      // Aus dem Hinterhalt springt er dich an, wenn die Bahn frei ist – sonst stürmt er los.
      if (this.canAttack('lunge', distance) && this.lastKind !== 'lunge') this.startAttack('lunge', `springt aus dem Hinterhalt (${Math.round(distance)} m)`);
      else this.startChase(`nah genug (${Math.round(distance)} m)`);
      return;
    }
    if (s.seeing && s.lastSeen.speed > HUNT.flee) {
      this.startChase('du rennst weg');
      return;
    }
    // Neu planen, wenn er Neues über dich weiß (höchstens alle HUNT.replan.stalk Sekunden) oder der Weg endet
    this.replan -= dt;
    if (!this.body.failed && (this.replan > 0 || known.time <= this.plannedFor)) return;
    this.replan = HUNT.replan.stalk;
    this.plannedFor = known.time;
    this.planStalk(known);
  }

  /**
   * Verdeckter Weg hinter dich: Felder, die du von deinem Ort aus sehen würdest, kosten mehr – je mehr sie
   * in deinem Blick liegen und je näher sie dir sind. Stämme verdecken. Dein Blick: wohin du schautest, als
   * er dich zuletzt sah; ob du Licht hattest, bestimmt, wie weit.
   */
  planStalk(known) {
    const seen = this.senses.lastSeen;
    const view = seen?.view ?? { x: 0, z: -1 };
    this.cover.update(known.x, known.z, view.x, view.z, seen?.light > 0.05 ? WATCH.beam : WATCH.open);
    const extra = (x, z) => HUNT.stalkCost * this.cover.exposure(x, z);
    const options = { speed: GORILLA.stalkSpeed, extra, maxNodes: STALK_NODES };
    if (this.body.goTo(known.x - view.x * HUNT.behind, known.z - view.z * HUNT.behind, options)) return;
    if (this.body.goTo(known.x, known.z, options)) return;
    this.startChase('kein verdeckter Weg');
  }

  /** Losstürmen – vorher brüllt er und steht kurz, wenn er nicht gerade erst gebrüllt hat. */
  startChase(reason) {
    this.body.quiet = false;
    this.replan = 0;
    if (this.now - this.lastRoar >= HUNT.roarEvery) {
      this.mode = 'roar';
      this.timer = HUNT.roarPause;
      this.body.stop();
      this.roar();
      this.watchPlayer();
      this.say(`brüllt und stürmt los – ${reason}`);
    } else {
      this.mode = 'chase';
      this.body.setGesture(null);
      this.say(`stürmt los – ${reason}`);
    }
  }

  updateChase(dt) {
    const s = this.senses;
    const known = s.known; // solange er dich sieht, die gesehene Stelle – sonst die zuletzt gehörte, wenn jünger
    const p = this.body.position;
    const distance = Math.hypot(known.x - p.x, known.z - p.z);
    this.body.lookAt(known.x, known.z);
    // In Reichweite schlägt er zu – er holt schon aus, sobald sein Bremsweg ihn dorthin bringt.
    const gap = distance - this.body.stoppingDistance; // so weit vor dir käme er zum Stehen, hielte er jetzt an
    if (s.seeing && this.canAttack('swipe', Math.max(gap + SWIPE_EARLY, 0))) {
      this.startAttack('swipe', `du bist in Reichweite (${distance.toFixed(1).replace('.', ',')} m)`);
      return;
    }
    // Kommt er nicht an dich heran (zwischen Stämmen, wo er nicht durchpasst), droht er.
    if (s.seeing && this.body.arrived && s.lastSeen.speed < 1 && distance <= HUNT.reach + STANDOFF_REACH && distance > ATTACKS.swipe.range[1]) {
      this.startStandoff(distance);
      return;
    }
    this.replan -= dt;
    if (this.replan > 0) return;
    this.replan = HUNT.replan.chase;
    // Manchmal springt er dich an – nie zweimal hintereinander.
    const lunge = ATTACKS.lunge;
    if (s.seeing && this.lastKind !== 'lunge' && this.canAttack('lunge', distance) && this.random() < lunge.chance) {
      this.startAttack('lunge', `springt (${Math.round(distance)} m)`);
      return;
    }
    // Wohin du gleich kommst: Er schneidet dir den Weg ab – aus der Nähe rechnet er weniger weit voraus.
    // Sieht er dich gerade nicht, läuft er dorthin, wo du nach seiner Schätzung jetzt bist – oder dem
    // Geräusch nach, das er zuletzt von dir gehört hat.
    let x = known.x;
    let z = known.z;
    if (known === s.lastSeen) {
      const lead = s.seeing ? HUNT.ahead * clamp(distance / 10, 0.2, 1) : HUNT.guess; // Sekunden voraus
      x += known.vx * lead;
      z += known.vz * lead;
    }
    const options = { speed: GORILLA.runSpeed, stopAt: HUNT.reach };
    if (!this.body.goTo(x, z, options)) this.body.goTo(known.x, known.z, options);
  }

  /**
   * Er kommt nicht an dich heran (du stehst zwischen Stämmen, wo er nicht durchpasst): Er steht vor dir,
   * brüllt und droht – dann lässt er dich gehen. Solche Stellen sind Verstecke. distance: Abstand (m).
   */
  startStandoff(distance) {
    this.mode = 'standoff';
    this.timer = this.between(HUNT.standoff);
    this.body.stop();
    this.watchPlayer();
    if (this.now - this.lastRoar >= ROAR_GESTURE + 0.5) this.roar();
    else this.body.setGesture('alert');
    this.say(`kommt nicht an dich heran (${distance.toFixed(1).replace('.', ',')} m) – droht ${Math.round(this.timer)} s`);
  }

  updateStandoff(dt) {
    if (this.senses.seeing) this.watchPlayer();
    if (this.body.gesture === 'roar' && this.now - this.lastRoar > ROAR_GESTURE) this.body.setGesture('alert');
    this.timer -= dt;
    if (this.timer > 0) return;
    this.senses.release(HUNT.release);
    this.enterCalm(`gibt auf und lässt dich ${HUNT.release} s in Ruhe – er kommt nicht an dich heran`, 'nach dem Drohen');
  }

  /**
   * Verloren: Er sucht dort, wo du jetzt wärst, wenn du so weitergelaufen bist – oder dort, wo er dich
   * zuletzt gehört hat.
   */
  lose(since) {
    const s = this.senses;
    const seen = s.lastSeen;
    const known = s.known;
    const p = this.body.position;
    let { x, z } = known;
    if (known === seen) {
      x += seen.vx * HUNT.guess;
      z += seen.vz * HUNT.guess;
    }
    s.setClue(x, z, known === seen ? 'sight' : 'sound', 'vermutet', Math.hypot(x - p.x, z - p.z));
    const where = known === seen ? 'dort, wo du hinwolltest' : 'dort, wo er dich zuletzt gehört hat';
    this.enterSearch(`hat dich verloren – ${Math.round(since)} s nichts gesehen oder gehört; sucht ${where}`);
  }

  /** Dreht sich zu dir und schaut dich an (dorthin, wo er dich zuletzt gesehen hat). */
  watchPlayer() {
    const seen = this.senses.lastSeen;
    if (!seen) return;
    this.body.faceTo(seen.x, seen.z);
    this.body.lookAt(seen.x, seen.z);
  }

  roar() {
    this.lastRoar = this.now;
    this.body.roar();
  }

  // --- Angreifend ---------------------------------------------------------------------------

  /**
   * Passt der Angriff kind gerade? Nur, wenn er dich sieht und der Schwierigkeitsgrad ihn erlaubt; nach
   * Entfernung (distance, m), Winkel, Abklingzeit und – beim Sprung – freier Sprungbahn.
   */
  canAttack(kind, distance) {
    const s = this.senses;
    const def = ATTACKS[kind];
    if (!s.seeing || DIFFICULTY[def.from].rank > s.difficulty.rank) return false;
    if (this.now - (this.lastAttack[kind] ?? -Infinity) < def.cooldown) return false;
    if (distance < def.range[0] || distance > def.range[1]) return false;
    const seen = s.lastSeen;
    const p = this.body.position;
    if (Math.abs(wrap(Math.atan2(seen.x - p.x, seen.z - p.z) - this.body.heading)) > def.angle) return false;
    if (kind === 'lunge') {
      const aim = this.attackAim('lunge');
      if (!this.body.leapTarget(aim.x, aim.z)) return false;
    }
    return true;
  }

  /** Wohin er zielt: beim Schlag dorthin, wo er dich sieht, beim Sprung dorthin, wo du bei der Landung sein wirst. */
  attackAim(kind) {
    const seen = this.senses.lastSeen;
    if (kind !== 'lunge') return { x: seen.x, z: seen.z };
    const def = ATTACKS.lunge;
    const p = this.body.position;
    const strike = this.body.strike;
    const left = strike && !strike.done && strike.phase === 'windup' ? def.windup - strike.t : def.windup;
    const lead = left + Math.hypot(seen.x - p.x, seen.z - p.z) / def.speed;
    return { x: seen.x + seen.vx * lead, z: seen.z + seen.vz * lead };
  }

  startAttack(kind, reason) {
    const def = ATTACKS[kind];
    this.setState('attack', `${def.label} – ${reason}`);
    this.body.quiet = false;
    this.lastAttack[kind] = this.now;
    this.lastKind = kind;
    this.mode = 'strike';
    const aim = this.attackAim(kind);
    this.body.attack(kind, aim.x, aim.z);
  }

  updateAttack(dt) {
    const s = this.senses;
    const strike = this.body.strike;
    if (this.mode === 'triumph') {
      this.timer -= dt;
      if (this.timer <= 0) this.enterCalm('hat dich getötet – zieht ab', 'nach dem Kampf');
      return;
    }
    if (!strike) {
      // z. B. vom Admin versetzt
      this.setState('hunt', 'Angriff unterbrochen');
      this.mode = 'chase';
      this.replan = 0;
      return;
    }
    // Beim Ausholen folgt er dir – kurz vor dem Schlag bzw. Sprung legt er sich fest: deine Chance auszuweichen.
    if (strike.phase === 'windup' && strike.t < strike.def.windup * AIM_LOCK && s.seeing) {
      const aim = this.attackAim(strike.kind);
      this.body.aimAttack(aim.x, aim.z);
    }
    if (!strike.done) return;
    const label = ATTACKS[strike.kind].label;
    const result = strike.aborted ? `${label} abgebrochen – Sprungbahn versperrt` : strike.hit ? `${label} trifft` : `${label} verfehlt`;
    if (this.won) {
      // Über dir: aufrichten, brüllen, dann abziehen
      this.say(`${result} – du bist tot`);
      this.mode = 'triumph';
      this.timer = HUNT.triumph;
      this.body.lookAt(null);
      this.roar();
      return;
    }
    this.setState('hunt', `${result} – jagt weiter`);
    this.mode = 'chase';
    this.replan = 0;
    this.body.setGesture(null);
    this.body.faceTo(null);
  }

  /** Das Spiel meldet: Sein Angriff hat dich getötet. */
  victory() {
    this.won = true;
  }

  // --- Admin --------------------------------------------------------------------------------

  /** Admin: sofort zum nächsten Ziel – nie zu dem, zu dem er gerade unterwegs ist. Nicht ruhig: erst beruhigen. */
  skip() {
    if (this.state !== 'calm') {
      this.force('calm');
      return;
    }
    this.body.hold = false;
    if (this.mode === 'act') this.finishActivity('Admin: nächstes Ziel');
    else this.chooseNext('Admin: nächstes Ziel', this.target);
  }

  /** Admin hat ihn versetzt: Er vergisst, was er bemerkt hat, und entscheidet neu, wohin. */
  teleported() {
    this.senses.forget();
    if (this.state !== 'calm') this.setState('calm', 'Admin: versetzt');
    this.relax();
    this.place = null;
    this.chooseNext('Admin: versetzt');
  }

  /**
   * Admin: Zustand erzwingen. at { x, z }: wo der Spieler ist – Wachsam und Suchend tun, als hätten sie
   * dort etwas gehört; Jagend, als hätte er dich gerade erkannt; Angreifend greift sofort an, wenn ein
   * Angriff aus dieser Entfernung passt, sonst jagt er (beides nur zu Fuß). false, wenn es nicht geht.
   */
  force(state, at = null) {
    const s = this.senses;
    const point = at ?? this.body.position;
    switch (state) {
      case 'calm':
        s.forget();
        this.enterCalm('Admin: Zustand erzwungen', 'Admin');
        return true;
      case 'alert':
        s.forget();
        s.alarm(point.x, point.z, SUSPICION.alert + 15, 'Admin');
        this.enterAlert('Admin: Zustand erzwungen');
        return true;
      case 'search':
        s.forget();
        s.alarm(point.x, point.z, SUSPICION.search + 20, 'Admin');
        this.enterSearch('Admin: Zustand erzwungen');
        return true;
      case 'hunt':
        if (!s.reveal()) return false;
        this.enterHunt('Admin: Zustand erzwungen');
        return true;
      case 'attack': {
        // Der Angriff, der aus dieser Entfernung passt – ohne Zufall und Abklingzeit. Sonst jagt er.
        if (!s.reveal()) return false;
        this.body.cancelAttack();
        this.lastAttack = {};
        this.lastKind = null;
        const p = this.body.position;
        const distance = Math.hypot(s.lastSeen.x - p.x, s.lastSeen.z - p.z);
        this.body.faceTo(s.lastSeen.x, s.lastSeen.z);
        this.body.heading = Math.atan2(s.lastSeen.x - p.x, s.lastSeen.z - p.z); // sofort zu dir gedreht
        s.seeing = true;
        if (this.canAttack('swipe', distance)) this.startAttack('swipe', 'Admin: Zustand erzwungen');
        else if (this.canAttack('lunge', distance)) this.startAttack('lunge', 'Admin: Zustand erzwungen');
        else this.enterHunt(`Admin: kein Angriff aus ${Math.round(distance)} m möglich – jagt`);
        return true;
      }
      default:
        return false;
    }
  }

  // --- Anzeige ------------------------------------------------------------------------------

  /** Kurzer Text für Debug-Anzeige und KI-Anzeige, z. B. „Ruhig · frisst (Futterplatz 2)“. */
  describe() {
    const state = STATE_LABEL[this.state];
    switch (this.state) {
      case 'alert':
        return `${state} · ${this.mode === 'freeze' ? 'erstarrt' : this.body.gesture === 'sniff' ? 'schnüffelt' : 'schaut zur Quelle'}`;
      case 'search':
        if (this.mode === 'go') {
          const p = this.body.position;
          return `${state} · ${GOAL_TEXT[this.goalKind]} (${Math.round(Math.hypot(this.goal.x - p.x, this.goal.z - p.z))} m)`;
        }
        return `${state} · ${this.mode === 'look' ? 'schaut sich um' : 'schnüffelt'}`;
      case 'hunt':
        return `${state} · ${HUNT_TEXT[this.mode]}`;
      case 'attack': {
        if (this.mode === 'triumph') return `${state} · brüllt über dir`;
        const strike = this.body.strike;
        return strike ? `${state} · ${ATTACKS[strike.kind].label} (${strike.done ? 'vorbei' : STRIKE_TEXT[strike.phase]})` : state;
      }
    }
    switch (this.mode) {
      case 'act':
        return `${state} · ${ACTIVITIES[this.activity].label}${this.place ? ` (${this.place.label})` : ''}`;
      case 'rise':
        return `${state} · steht auf`;
      case 'travel':
        return `${state} · geht zum ${this.target.label}`;
      case 'pause':
        return `${state} · ${ACTIVITIES.pause.label}`;
      default:
        return state;
    }
  }

  /** Bedürfnisse als Text, z. B. „Hunger 42 % · Müdigkeit 10 % · Unruhe 73 %“. */
  describeNeeds() {
    return Object.keys(NEEDS).map((key) => `${NEEDS[key].label} ${percent(this.needs[key])}`).join(' · ');
  }

  /** Der letzte Hinweis in Worten, z. B. „hört „Gehen auf Laub“ (9 m)“ oder „sieht etwas (14 m)“. */
  clueText() {
    const clue = this.senses.clue;
    if (!clue) return 'bemerkt etwas';
    const distance = Math.round(clue.distance);
    return clue.kind === 'sight' ? `sieht etwas (${distance} m)` : `hört „${clue.label}“ (${distance} m)`;
  }

  // --- Gemeinsames --------------------------------------------------------------------------

  /** Zustandswechsel mit Grund, z. B. „Ruhig → Wachsam: hört „Gehen auf Laub“ (9 m) · Verdacht 22“. */
  setState(state, reason) {
    const from = this.state;
    this.state = state;
    this.log?.(`${STATE_LABEL[from]} → ${STATE_LABEL[state]}: ${reason}`);
  }

  /** Körper wieder ganz normal: kein Blickziel, keine Drehung zu einem Punkt, nicht leise, nicht angehalten. */
  relax() {
    this.body.hold = false;
    this.body.quiet = false;
    this.body.faceTo(null);
    this.body.lookAt(null);
  }

  say(text) {
    this.log?.(`${STATE_LABEL[this.state]}: ${text}`);
  }

  between([min, max]) {
    return min + this.random() * (max - min);
  }
}
