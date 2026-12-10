// Der Gorilla in der Welt: folgt dem Weg aus der Wegfindung – gemächlich, suchend, schleichend oder im
// Galopp –, dreht sich schwerfällig, gleitet an Stämmen entlang und setzt sich. Jeder Schritt ist zu hören –
// als Klang und als Geräusch (Quelle „gorilla“) – und lässt in seiner Nähe die Kamera wackeln; rennend
// lauter, schleichend leiser. Er grunzt, brüllt und keucht. Er greift an: holt aus und schlägt mit der
// Faust zu oder springt dich an (data/gorilla.js, ATTACKS). Ob er trifft, entscheidet, was seine Faust
// bzw. seine Brust im Treffer-Fenster wirklich berührt (onStrike). Was er wahrnimmt, bestimmt senses.js,
// was er tut, brain.js; wie er aussieht und sich bewegt, model.js; wie er klingt, sounds.js.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { ATTACKS, GORILLA, GORILLA_NOISE } from '../data/gorilla.js';
import { SURFACES } from '../data/surfaces.js';
import { GorillaBrain } from './brain.js';
import { GorillaModel } from './model.js';
import { GorillaSenses } from './senses.js';
import { GorillaSounds } from './sounds.js';

const ARRIVE = 0.5; // am Ziel, wenn er so nah dran ist (Meter)
const WAYPOINT = 0.9; // Zwischenpunkte des Wegs gelten ab diesem Abstand als erreicht (im Rennen mehr)
const TURN_IN_PLACE = 1.0; // weicht die Richtung mehr ab (Bogenmaß), dreht er sich erst auf der Stelle …
const CORNER_SPEED = 1.2; // … im Rennen nicht: In engen Kurven wird er so langsam (m/s).
const SPEED_UP = 1.6; // so schnell kommt er im Gehen auf Tempo (gedämpft: schwer) …
const RUN_SPEED_UP = 3; // … im Rennen schneller – er stürmt los …
const BRAKE = 3; // … und so schnell bremst er ab
const FACE_TOLERANCE = 0.05; // so genau dreht er sich zu einem Punkt (Bogenmaß)
const SIT_BELOW = 0.15; // er setzt sich erst, wenn er langsamer ist als das (m/s)
const STUCK = { time: 2.5, progress: 0.3, replans: 3 }; // kommt er so lange kaum voran, sucht er neu – so oft, dann gibt er auf
// Gegen den Spieler: der Körper als zwei Kreise längs der Blickrichtung (vorn Schultern, hinten Hüften)
const BODY = [
  { along: 0.55, radius: 0.6 },
  { along: -0.5, radius: 0.55 },
];
const BODY_HEIGHT = 1.8; // so hoch ist sein Körper für Strahlen (Taschenlampe) – aufgerichtet beim Brüllen
const CENTER_HEIGHT = 1.1; // seine Klänge kommen aus dieser Höhe über dem Boden
const LOOK_HEIGHT = 1.4; // Blickziele liegen so hoch über dem Boden (Kopf eines Menschen, geduckt bis stehend)
const VOICE = { rumble: [10, 20], huff: [6, 12] }; // Abstände (s): Brummen beim Fressen und Ruhen, Schnauben beim Umschauen
const HUFF_CHANCE = 0.6;
const STEP_LOUDNESS = { run: 0.6, quiet: 0.55 }; // Schritte im Galopp bis zu 60 % lauter, beim Anschleichen leiser
const CHEST = { ahead: 1.0, height: 1.0 }; // so weit vor der Körpermitte und so hoch liegt seine Brust – damit trifft der Sprung
const SHOULDERS = 0.9; // von hier aus (so weit vor der Körpermitte) prüft er, ob ein Stamm zwischen ihm und dir steht
const LAND_SHAKE = 1.8; // so stark bebt die Sicht bei der Landung nach dem Sprung (1 = ein Fußtritt im Gehen)

const _center = new THREE.Vector3();
const _point = new THREE.Vector3();

/** Winkel auf −π … π. */
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Gorilla {
  /**
   * terrain, collision (Stämme, Felsen), nav (Wegfindung), territory (Revier), forest (Walddichte und Farne
   * für die Sicht), noise (NoiseField), audio (AudioEngine). log: (text) => {} für Entscheidungen und
   * Probleme, oder null.
   */
  constructor({ terrain, collision, nav, territory, forest, noise, audio, seed = 1, log = null }) {
    this.terrain = terrain;
    this.collision = collision;
    this.nav = nav;
    this.territory = territory;
    this.noise = noise;
    this.log = log;
    this.position = new THREE.Vector3(); // Boden unter der Körpermitte
    this.heading = 0; // Blickrichtung: vorwärts = (sin, cos)
    this.speed = 0;
    this.turnRate = 0;
    this.path = null; // geplanter Weg [{ x, z }], der erste Punkt ist der Start
    this.pathIndex = 0;
    this.goal = null;
    this.moveSpeed = GORILLA.walkSpeed; // Tempo auf dem aktuellen Weg
    this.stopAt = ARRIVE; // so nah am Ziel ist er angekommen
    this.extra = null; // Aufschlag der Wegfindung (Anschleichen) – gilt auch, wenn er neu planen muss
    this.arrived = false; // Ziel erreicht
    this.failed = false; // Ziel aufgegeben (kein Weg, festgefahren)
    this.hold = false; // bleibt stehen, behält aber seinen Weg
    this.frozen = false; // Admin: hält alles an
    this.quiet = false; // setzt Hände und Füße leise auf (Anschleichen)
    this.face = null; // { x, z }: dorthin dreht er sich, solange er keinen Weg hat
    this.lookPoint = new THREE.Vector3();
    this.lookTarget = null; // dorthin schaut er (lookPoint) oder null
    this.pose = 'stand';
    this.sit = 0; // 0 = steht, 1 = sitzt
    this.gesture = null;
    this.stuckTime = 0;
    this.stuckFrom = new THREE.Vector2();
    this.replans = 0;
    this.voiceTimer = 3;
    this.onStep = null; // (stärke, punkt) => {} bei jedem Auftreten – für das Kamerawackeln (1 = Fuß im Gehen)
    // (angriff, punkt, von, stoß) => true, wenn er dich getroffen hat: punkt (Faust oder Brust) und von
    // (seine Schultern, für Stämme dazwischen) in der Welt, stoß { x, z } die Richtung, in die es dich wirft.
    this.onStrike = null;
    this.strike = null; // laufender oder zuletzt beendeter Angriff, siehe attack()
    this.motion = { position: this.position, heading: 0, speed: 0, turnRate: 0, sit: 0, gesture: null, lookAt: null, attack: null };

    this.model = new GorillaModel({ terrain, seed });
    this.model.onFootfall = (limb, at) => this.onFootfall(limb, at);
    this.model.onGesture = (kind) => this.onGesture(kind);
    this.sounds = new GorillaSounds(audio);
    this.senses = new GorillaSenses({ body: this, terrain, collision, forest, noise });
    this.brain = new GorillaBrain({ body: this, territory, senses: this.senses, log });
    this.reset();
  }

  get group() {
    return this.model.group;
  }

  /** Steht ganz aufrecht auf allen vieren (nicht sitzend und nicht gerade beim Hinsetzen). */
  get standing() {
    return this.sit <= 0.02;
  }

  /** So weit (m) rollt er noch, wenn er jetzt anhält. */
  get stoppingDistance() {
    return this.speed / BRAKE;
  }

  /** Wohin er gerade schaut: Körper plus Drehung des Kopfes. Darauf richtet sich sein Blickfeld. */
  get viewHeading() {
    return this.heading + this.model.headYaw;
  }

  /** Wie beim Spielbeginn: sitzt im Nest, mit Blick in Richtung Startpunkt, und hat nichts bemerkt. */
  reset() {
    const nest = this.territory.places[0];
    this.place(nest.x, nest.z, Math.atan2(-nest.x, -nest.z));
    this.sit = 1;
    this.pose = 'sit';
    this.senses.reset();
    this.brain.reset();
  }

  /** Admin: versetzt ihn nach (x, z) mit Blickrichtung heading; er entscheidet dann neu, wohin. */
  teleport(x, z, heading) {
    this.place(x, z, heading);
    this.sit = 0;
    this.pose = 'stand';
    this.brain.teleported();
  }

  place(x, z, heading) {
    this.position.set(x, this.terrain.heightAt(x, z), z);
    this.heading = heading;
    this.speed = 0;
    this.turnRate = 0;
    this.stop();
    this.hold = false;
    this.quiet = false;
    this.face = null;
    this.lookTarget = null;
    this.strike = null;
    this.model.reset(this.position, heading);
  }

  /**
   * Plant einen Weg nach (x, z) und geht los. false, wenn es keinen gibt. Optionen: speed (m/s), stopAt
   * (so nah am Ziel ist er angekommen), extra (Aufschlag je Feld, siehe Wegfindung), maxNodes.
   */
  goTo(x, z, { speed = GORILLA.walkSpeed, stopAt = ARRIVE, extra = null, maxNodes } = {}) {
    const path = this.nav.findPath(this.position.x, this.position.z, x, z, { extra, maxNodes });
    if (!path) return false;
    this.path = path;
    this.pathIndex = Math.min(1, path.length - 1);
    this.goal = { x, z };
    this.moveSpeed = speed;
    this.stopAt = stopAt;
    this.extra = extra;
    this.arrived = false;
    this.failed = false;
    this.face = null;
    this.replans = 0;
    this.stuckTime = 0;
    this.stuckFrom.set(this.position.x, this.position.z);
    return true;
  }

  stop() {
    this.path = null;
    this.goal = null;
    this.arrived = false;
    this.failed = false;
  }

  setPose(pose) {
    this.pose = pose;
  }

  setGesture(gesture) {
    this.gesture = gesture;
  }

  /** Dreht sich im Stehen zum Punkt (x, z); faceTo(null) hört damit auf. */
  faceTo(x = null, z = 0) {
    this.face = x === null ? null : { x, z };
  }

  /** Schaut zum Punkt (x, z) – in Kopfhöhe eines Menschen; lookAt(null) schaut wieder geradeaus. */
  lookAt(x = null, z = 0) {
    if (x === null) {
      this.lookTarget = null;
      return;
    }
    this.lookTarget = this.lookPoint.set(x, this.terrain.heightAt(x, z) + LOOK_HEIGHT, z);
  }

  /** Grunzen: seine Warnung, wenn er etwas bemerkt hat. */
  grunt() {
    this.sounds.grunt();
    this.model.grunt();
    this.noise.emit(this.position, GORILLA_NOISE.grunt, 'Gorilla: Grunzen', 'gorilla');
  }

  /** Brüllen: richtet sich auf, reißt das Maul auf – weit zu hören. */
  roar() {
    if (this.gesture === 'roar') this.model.restartGesture();
    this.setGesture('roar');
    this.sounds.roar();
    this.noise.emit(this.position, GORILLA_NOISE.roar, 'Gorilla: Brüllen', 'gorilla');
  }

  /**
   * Einmal pro Bild. listener: Position der Ohren des Spielers (Kamera). target: was er vom Spieler
   * wahrnehmen könnte (siehe senses.js) – oder null, dann nimmt er nichts wahr.
   */
  update(dt, listener, target = null) {
    if (this.frozen) return;
    this.senses.update(dt, target, this.brain.state);
    this.brain.update(dt);
    this.updateStrike(dt);
    if (this.strike?.phase !== 'flight') this.steer(dt);
    this.updateSit(dt);
    const m = this.motion;
    m.heading = this.heading;
    m.speed = this.speed;
    m.turnRate = this.turnRate;
    m.sit = this.sit;
    m.gesture = this.gesture;
    m.lookAt = this.lookTarget;
    m.attack = this.strike && !this.strike.done ? this.strike : null;
    this.model.update(dt, m);
    this.updateVoice(dt);
    this.sounds.update(_center.set(this.position.x, this.position.y + CENTER_HEIGHT, this.position.z), listener);
  }

  // --- Angriffe ------------------------------------------------------------------------------

  /**
   * Beginnt einen Angriff (kind: 'swipe' oder 'lunge', siehe ATTACKS) auf den Punkt (x, z): Er bleibt
   * stehen, dreht sich dorthin und bellt – dann schlägt er zu bzw. springt. Wie es lief, steht danach in
   * strike: { kind, def, phase ('windup' → 'flight' beim Sprung → 'active' → 'recover'), t, hit, done,
   * aborted (Sprungbahn beim Absprung versperrt) }.
   */
  attack(kind, x, z) {
    const def = ATTACKS[kind];
    this.stop();
    this.hold = false;
    this.quiet = false;
    this.setGesture('alert');
    this.strike = { kind, def, phase: 'windup', t: 0, hit: false, done: false, aborted: false, aim: { x, z }, from: null, to: null, duration: 0, lift: 0 };
    this.aimAttack(x, z);
    this.sounds.bark();
    this.noise.emit(this.position, GORILLA_NOISE.bark, 'Gorilla: Bellen', 'gorilla');
  }

  /** Während des Ausholens: neues Ziel (x, z) – er dreht sich mit, solange er nicht abgesprungen ist. */
  aimAttack(x, z) {
    const a = this.strike;
    if (!a || a.phase !== 'windup') return;
    a.aim.x = x;
    a.aim.z = z;
    this.faceTo(x, z);
    this.lookAt(x, z);
  }

  /**
   * Wohin er springen würde, um dich an (x, z) zu treffen: knapp davor, damit seine Brust auf dir landet.
   * null, wenn die Sprungbahn nicht frei ist (Stämme, Felsen, zu steiles Gelände) oder du zu nah bist.
   */
  leapTarget(x, z) {
    const def = ATTACKS.lunge;
    const p = this.position;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 1e-3) return null;
    const lx = x - ((x - p.x) / d) * def.short;
    const lz = z - ((z - p.z) / d) * def.short;
    if (d - def.short < 1.5) return null;
    if (Math.abs(this.terrain.heightAt(lx, lz) - p.y) > def.slope) return null;
    if (!this.nav.isFree(lx, lz) || !this.nav.lineFree(p.x, p.z, lx, lz)) return null;
    return { x: lx, z: lz };
  }

  updateStrike(dt) {
    const a = this.strike;
    if (!a || a.done) return;
    const def = a.def;
    a.t += dt;
    switch (a.phase) {
      case 'windup':
        if (a.t < def.windup) break;
        a.t = 0;
        if (a.kind === 'lunge') this.launch(a);
        else {
          a.phase = 'active';
          this.sounds.swoosh();
        }
        break;
      case 'flight': {
        const k = Math.min(1, a.t / a.duration);
        const p = this.position;
        p.x = lerp(a.from.x, a.to.x, k);
        p.z = lerp(a.from.z, a.to.z, k);
        this.collision.resolveCircle(p, GORILLA.radius);
        p.y = this.terrain.heightAt(p.x, p.z);
        a.lift = 4 * def.height * k * (1 - k);
        this.checkHit(a);
        if (k >= 1) this.landLeap(a);
        break;
      }
      case 'active':
        this.checkHit(a);
        if (a.t >= def.active) {
          a.phase = 'recover';
          a.t = 0;
        }
        break;
      case 'recover':
        if (a.t >= def.recover) a.done = true;
        break;
    }
  }

  /** Absprung: Die Bahn wird noch einmal geprüft – ist sie inzwischen versperrt, bleibt er stehen. */
  launch(a) {
    const to = this.leapTarget(a.aim.x, a.aim.z);
    if (!to) {
      a.aborted = true;
      a.phase = 'recover';
      a.t = a.def.recover * 0.5; // kurz verdutzt
      return;
    }
    a.phase = 'flight';
    a.from = { x: this.position.x, z: this.position.z };
    a.to = to;
    a.duration = Math.max(0.3, Math.hypot(to.x - a.from.x, to.z - a.from.z) / a.def.speed);
    this.heading = Math.atan2(to.x - a.from.x, to.z - a.from.z);
    this.speed = 0;
    this.turnRate = 0;
    this.faceTo(null);
    this.sounds.swoosh();
  }

  /** Landung: das ganze Gewicht auf einmal – laut, und in der Nähe bebt die Sicht. Kurz trifft er noch. */
  landLeap(a) {
    a.phase = 'active';
    a.t = 0;
    a.lift = 0;
    const surface = this.terrain.surfaceAt(this.position.x, this.position.z);
    this.sounds.land(surface);
    this.noise.emit(this.position, GORILLA_NOISE.land * SURFACES[surface].loudness, `Gorilla: Landung auf ${SURFACES[surface].label}`, 'gorilla');
    this.onStep?.(LAND_SHAKE, this.position);
  }

  /** Trifft er dich gerade? Faust (Schlag) bzw. Brust (Sprung) – höchstens einmal je Angriff. */
  checkHit(a) {
    if (a.hit || !this.onStrike) return;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let push;
    if (a.kind === 'swipe') {
      this.model.fistPoint(_point);
      // Ein Haken von rechts nach links: Er wirft dich nach vorn und zu seiner Linken (+X ist links).
      push = { x: fx * 0.75 + fz * 0.65, z: fz * 0.75 - fx * 0.65 };
    } else {
      _point.set(this.position.x + fx * CHEST.ahead, this.position.y + CHEST.height + this.strike.lift, this.position.z + fz * CHEST.ahead);
      push = { x: fx, z: fz };
    }
    const from = { x: this.position.x + fx * SHOULDERS, z: this.position.z + fz * SHOULDERS };
    if (this.onStrike(a.def, _point, from, push)) a.hit = true;
  }

  /** Bricht einen laufenden Angriff ab (Admin). */
  cancelAttack() {
    if (this.strike && !this.strike.done) {
      this.strike.done = true;
      this.strike.lift = 0;
    }
  }

  // --- Bewegung -----------------------------------------------------------------------------

  steer(dt) {
    let wantSpeed = 0;
    let wantTurn = 0;
    if (this.path && !this.hold && this.standing) [wantSpeed, wantTurn] = this.followPath();
    else if (this.face && !this.path && this.standing) wantTurn = this.turnTo(this.face);
    const speedUp = this.moveSpeed > GORILLA.walkSpeed * 1.5 ? RUN_SPEED_UP : SPEED_UP;
    this.speed = damp(this.speed, wantSpeed, wantSpeed < this.speed ? BRAKE : speedUp, dt);
    if (wantSpeed === 0 && this.speed < 0.02) this.speed = 0;
    this.turnRate = damp(this.turnRate, wantTurn, 4, dt);
    this.heading = wrapAngle(this.heading + this.turnRate * dt);
    const p = this.position;
    p.x += Math.sin(this.heading) * this.speed * dt;
    p.z += Math.cos(this.heading) * this.speed * dt;
    this.collision.resolveCircle(p, GORILLA.radius); // an Stämmen entlang gleiten
    p.y = this.terrain.heightAt(p.x, p.z);
    if (this.path) this.checkStuck(dt, wantSpeed > 0.3);
  }

  /**
   * Tempo und Drehung, um dem Weg zu folgen: [tempo, drehung]. Am letzten Punkt angekommen, endet der Weg.
   * Im Gehen dreht er sich bei großer Abweichung erst auf der Stelle; im Rennen wird er stattdessen langsamer.
   */
  followPath() {
    const p = this.position;
    const speed = this.moveSpeed;
    const waypoint = Math.max(WAYPOINT, speed * 0.35);
    let target = this.path[this.pathIndex];
    let last = this.pathIndex === this.path.length - 1;
    let distance = Math.hypot(target.x - p.x, target.z - p.z);
    while (!last && distance < waypoint) {
      target = this.path[++this.pathIndex];
      last = this.pathIndex === this.path.length - 1;
      distance = Math.hypot(target.x - p.x, target.z - p.z);
    }
    if (last && distance < this.stopAt) {
      this.path = null;
      this.arrived = true;
      return [0, 0];
    }
    const error = wrapAngle(Math.atan2(target.x - p.x, target.z - p.z) - this.heading);
    const running = speed > GORILLA.walkSpeed * 1.5;
    if (!running && Math.abs(error) > TURN_IN_PLACE) return [0, Math.sign(error) * GORILLA.turnInPlace];
    const brake = last ? clamp((distance - this.stopAt) / Math.max(2, speed * 0.6) + 0.3, 0.3, 1) : 1; // vor dem Ziel langsamer
    if (running) {
      const corner = lerp(speed, CORNER_SPEED, smoothstep(0.5, 1.5, Math.abs(error)));
      return [corner * brake, clamp(error * 2.5, -1, 1) * GORILLA.runTurn];
    }
    return [speed * Math.max(0.3, Math.cos(error)) * brake, clamp(error * 2.5, -1, 1) * GORILLA.turnSpeed];
  }

  /** Drehung auf der Stelle zum Punkt point. */
  turnTo(point) {
    const error = wrapAngle(Math.atan2(point.x - this.position.x, point.z - this.position.z) - this.heading);
    return Math.abs(error) < FACE_TOLERANCE ? 0 : clamp(error * 3, -1, 1) * GORILLA.alertTurn;
  }

  /** Kommt er kaum voran (z. B. zwischen Stämmen verkeilt), sucht er einen neuen Weg – oder gibt auf. */
  checkStuck(dt, walking) {
    const p = this.position;
    if (!walking) {
      this.stuckTime = 0;
      this.stuckFrom.set(p.x, p.z);
      return;
    }
    this.stuckTime += dt;
    if (this.stuckTime < STUCK.time) return;
    const progress = Math.hypot(p.x - this.stuckFrom.x, p.z - this.stuckFrom.y);
    this.stuckTime = 0;
    this.stuckFrom.set(p.x, p.z);
    if (progress >= STUCK.progress) return;
    const path = ++this.replans <= STUCK.replans ? this.nav.findPath(p.x, p.z, this.goal.x, this.goal.z, { extra: this.extra }) : null;
    if (path) {
      this.log?.(`festgefahren – sucht einen neuen Weg (${this.replans}. Versuch)`);
      this.path = path;
      this.pathIndex = Math.min(1, path.length - 1);
    } else {
      this.log?.('festgefahren – gibt das Ziel auf');
      this.path = null;
      this.failed = true;
    }
  }

  /** Hinsetzen erst im Stillstand; sitzt er, ist das Aufsetzen zu hören. */
  updateSit(dt) {
    const target = this.pose === 'sit' && this.speed < SIT_BELOW ? 1 : 0;
    const before = this.sit;
    const step = GORILLA.sitSpeed * dt; // zum Ziel hin und dort bleiben
    this.sit = target > this.sit ? Math.min(target, this.sit + step) : Math.max(target, this.sit - step);
    if (before < 0.9 && this.sit >= 0.9) {
      const surface = this.terrain.surfaceAt(this.position.x, this.position.z);
      this.sounds.settle(surface);
      this.noise.emit(this.position, GORILLA_NOISE.settle * SURFACES[surface].loudness, 'Gorilla: setzt sich', 'gorilla');
    }
  }

  // --- Klänge und Geräusche -----------------------------------------------------------------

  /** Eine Hand oder ein Fuß setzt auf: im Galopp lauter (und er keucht), beim Anschleichen leiser. */
  onFootfall(limb, at) {
    const surface = this.terrain.surfaceAt(at.x, at.z);
    const ground = SURFACES[surface];
    const run = clamp((this.speed - GORILLA.walkSpeed) / (GORILLA.runSpeed - GORILLA.walkSpeed), 0, 1);
    const level = (1 + STEP_LOUDNESS.run * run) * (this.quiet ? STEP_LOUDNESS.quiet : 1);
    this.sounds.step(limb.hand, surface, level);
    const radius = (limb.hand ? GORILLA_NOISE.hand : GORILLA_NOISE.foot) * ground.loudness * level;
    this.noise.emit(at, radius, `Gorilla: ${limb.hand ? 'Faust' : 'Fuß'} auf ${ground.label}`, 'gorilla');
    this.onStep?.((limb.hand ? 0.6 : 1) * level, at);
    // Im Galopp ein Atemzug je Sprung – immer, wenn der linke Fuß aufsetzt
    if (run > 0.5 && !limb.hand && limb.side > 0) {
      this.sounds.pant(run);
      this.noise.emit(this.position, GORILLA_NOISE.pant, 'Gorilla: Keuchen', 'gorilla');
    }
  }

  onGesture(kind) {
    if (kind === 'sniff') {
      this.sounds.sniff();
      this.noise.emit(this.position, GORILLA_NOISE.sniff, 'Gorilla: Schnüffeln', 'gorilla');
    } else if (kind === 'chew') {
      this.sounds.chew();
      this.noise.emit(this.position, GORILLA_NOISE.chew, 'Gorilla: Kauen', 'gorilla');
    }
  }

  /** Brummen beim Fressen und Ruhen, Schnauben beim Umschauen – in unregelmäßigen Abständen. */
  updateVoice(dt) {
    const g = this.gesture;
    const kind = g === 'rest' || g === 'feed' ? 'rumble' : g === 'look' ? 'huff' : null;
    if (!kind) {
      this.voiceTimer = Math.max(this.voiceTimer, 2);
      return;
    }
    this.voiceTimer -= dt;
    if (this.voiceTimer > 0) return;
    const [min, max] = VOICE[kind];
    this.voiceTimer = min + Math.random() * (max - min);
    if (kind === 'huff' && Math.random() > HUFF_CHANCE) return;
    this.sounds[kind]();
    this.noise.emit(this.position, GORILLA_NOISE[kind], kind === 'rumble' ? 'Gorilla: Brummen' : 'Gorilla: Schnauben', 'gorilla');
  }

  // --- Für andere ---------------------------------------------------------------------------

  /**
   * Wie weit ein Strahl von origin in Richtung dir (Länge 1) kommt, bevor er seinen Körper trifft – höchstens
   * max. Der Körper: zwei senkrechte Säulen wie in pushOut. Für die Taschenlampe.
   */
  rayHit(origin, dir, max) {
    const flat = dir.x * dir.x + dir.z * dir.z;
    if (flat < 1e-6) return max;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let best = max;
    for (const part of BODY) {
      const ox = origin.x - (this.position.x + fx * part.along);
      const oz = origin.z - (this.position.z + fz * part.along);
      const b = ox * dir.x + oz * dir.z;
      const disc = b * b - flat * (ox * ox + oz * oz - part.radius * part.radius);
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / flat; // wo der Strahl in die Säule eintritt
      if (t < 0 || t >= best) continue;
      const y = origin.y + dir.y * t - this.position.y;
      if (y >= 0 && y <= BODY_HEIGHT) best = t;
    }
    return best;
  }

  /** Schiebt einen Kreis (Spieler) aus seinem Körper; die Geschwindigkeit verliert den Anteil, der hineinzeigt. */
  pushOut(position, radius, velocity = null) {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    for (const part of BODY) {
      const cx = this.position.x + fx * part.along;
      const cz = this.position.z + fz * part.along;
      const dx = position.x - cx;
      const dz = position.z - cz;
      const min = part.radius + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      const nx = d > 1e-6 ? dx / d : fz;
      const nz = d > 1e-6 ? dz / d : -fx;
      position.x = cx + nx * min;
      position.z = cz + nz * min;
      if (velocity) {
        const into = velocity.x * nx + velocity.z * nz;
        if (into < 0) {
          velocity.x -= into * nx;
          velocity.z -= into * nz;
        }
      }
    }
  }
}
