// Sinne des Gorillas: Sehen und Hören, dazu der Verdachtswert (0 … 100) und das Erkennen. Er weiß nur, was
// er wahrnimmt: wo er dich zuletzt gesehen hat, woher ein Geräusch ungefähr kam und – aus der Nähe, mit der
// Nase – wo deine Fußspuren verlaufen. Deine genaue Position kennt er nur, solange er dich sieht. Er
// schummelt nicht.
//
// Sehen: ein Blickfeld nach vorn (am Rand nur, was sich bewegt oder leuchtet), Stämme, Felsen und Hügel
// verdecken. Die Reichweite hängt vom Licht an deinem Ort ab (Mond, Bäume, Laterne, Taschenlampe), von
// deiner Haltung, von Farnen um dich herum und vom Nebel. Erkannt hat er dich erst nach einer Weile – je
// näher und deutlicher, desto schneller. Bis dahin steigt nur der Verdacht.
// Hören: jedes Geräusch des Spielers, das ihn erreicht (Wind verkürzt die Reichweite), mit ungenauer Richtung.
// Reine Logik ohne Grafik – läuft auch in Tests ohne Browser.
import { clamp, lerp, smoothstep } from '../core/math.js';
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../data/difficulty.js';
import { HEARING, HUNT, SIGHT, SUSPICION, TRACKS, WATCH } from '../data/gorilla.js';

const GROUND_STEP = 2; // alle so viele Meter prüft die Sichtlinie, ob ein Hügel im Weg ist
const HEARD_KEEP = 2.5; // so lange (s) behält er gehörte Geräusche für die KI-Anzeige
const TRAIL_GAP = 3; // Fußspuren weiter auseinander gehören nicht zur selben Fährte (Versetzen, Flugmodus)
const CENTER = 1.1; // seine Körpermitte über dem Boden – dorthin schaut der Spieler
// Gutes Versteck: Stämme im Umkreis von trunks Metern, Farne, dichter Wald – so gewichtet
const HIDING = { trunks: 2.5, weight: { trunks: 0.35, ferns: 1, forest: 0.6 } };

export class GorillaSenses {
  /**
   * body: der Gorilla (position, heading, viewHeading, frozen). terrain, collision (Stämme, Felsen),
   * forest (Walddichte, Farne), noise (NoiseField). Jedes Bild update(dt, target, zustand).
   *
   * target füllt game.js jedes Bild – alles, was der Gorilla vom Spieler wahrnehmen könnte:
   * { x, y, z (Füße), height (Augenhöhe über den Füßen), vx, vz, speed, crouch (0 … 1), sneaking, moving,
   *   grounded, present (zu Fuß und am Leben), visible (present und nicht unsichtbar), eye { x, y, z },
   *   look { x, y, z } (Blickrichtung), view { x, z } (waagerecht, Länge 1), light (Lampe 0 … 1),
   *   lamp { x, y, z }, beam { x, y, z } (Richtung des Lichts), lantern { x, z, glow } oder null, fog }
   * Was er davon wirklich erfährt, entscheiden die Regeln hier.
   */
  constructor({ body, terrain, collision, forest, noise, random = Math.random }) {
    this.body = body;
    this.terrain = terrain;
    this.collision = collision;
    this.forest = forest;
    this.noise = noise;
    this.random = random;
    this.setDifficulty(DEFAULT_DIFFICULTY);
    this.reset();
    noise.onNoise((event) => this.hear(event));
  }

  /** Schwierigkeitsgrad (data/difficulty.js): Reichweite der Sinne, Reaktionszeit, Ausdauer beim Verfolgen. */
  setDifficulty(key) {
    this.difficultyKey = Object.hasOwn(DIFFICULTY, key) ? key : DEFAULT_DIFFICULTY;
    this.difficulty = DIFFICULTY[this.difficultyKey];
  }

  /** Wie beim Spielbeginn: nichts bemerkt, keine Fußspuren. */
  reset() {
    this.time = 0;
    this.target = null;
    this.tracks = []; // deine Fußspuren { x, z, time }, die älteste zuerst
    this.heard = []; // gehörte Geräusche der letzten Sekunden, für die KI-Anzeige
    this.ignoreUntil = 0;
    this.lookTimer = 0;
    this.range = SIGHT.moonlit; // so weit würde er dich gerade sehen (m)
    this.forget();
  }

  /** Vergisst, was er bemerkt hat – z. B. nach dem Versetzen. Fußspuren bleiben. */
  forget() {
    this.suspicion = 0;
    this.recognition = 0; // 0 … 1: wie sicher er ist, dass dort jemand ist; bei 1 hat er dich erkannt
    this.visibility = 0; // 0 … 1: wie deutlich er dich gerade sieht
    this.seeing = false;
    this.watching = false; // du schaust gerade zu ihm (und er sieht dich dabei)
    this.watched = 0; // so lange schon (s)
    this.lastSeen = null; // { x, z, vx, vz, speed, view { x, z }, light, distance, time }
    this.lastHeard = null; // { x, z, label, distance, time } – mit Fehler in der Richtung
    this.clue = null; // letzter Hinweis, gesehen oder gehört: { x, z, kind, label, distance, time }
    this.lastStimulus = -Infinity;
  }

  /** Hat dich erkannt: Jetzt jagt er. */
  get spotted() {
    return this.recognition >= 1;
  }

  /** Hat gemerkt, dass du ihn ansiehst. */
  get noticed() {
    return this.watched >= HUNT.noticed;
  }

  /** Lässt dich gerade in Ruhe (nachdem er nicht an dich herankam). */
  get ignoring() {
    return this.time < this.ignoreUntil;
  }

  get sinceStimulus() {
    return this.time - this.lastStimulus;
  }

  get sinceSeen() {
    return this.lastSeen ? this.time - this.lastSeen.time : Infinity;
  }

  /** Was er zuletzt über deinen Ort weiß – gesehen oder gehört, was jünger ist. */
  get known() {
    const seen = this.lastSeen;
    const heard = this.lastHeard;
    return !heard || (seen && seen.time >= heard.time) ? seen : heard;
  }

  get sinceContact() {
    const known = this.known;
    return known ? this.time - known.time : Infinity;
  }

  /** Einmal pro Bild, vor dem Gehirn. state: sein Zustand – davon hängt ab, wie schnell der Verdacht sinkt. */
  update(dt, target, state) {
    this.time += dt;
    this.target = target;
    if (target?.present) this.recordTrack(target);
    while (this.tracks.length && this.time - this.tracks[0].time > TRACKS.keep) this.tracks.shift();
    while (this.heard.length && this.time - this.heard[0].time > HEARD_KEEP) this.heard.shift();

    if (target?.present && !this.ignoring) {
      this.lookTimer -= dt;
      if (this.lookTimer <= 0) {
        this.lookTimer = SIGHT.interval;
        this.visibility = this.look(target);
        this.watching = this.visibility > 0 && this.isWatched(target);
      }
    } else {
      this.visibility = 0;
      this.watching = false;
      if (!target?.present) this.range = SIGHT.moonlit * this.difficulty.senses;
    }
    this.seeing = this.visibility > 0;
    if (this.seeing) {
      // Wer schon misstrauisch ist, erkennt schneller. Der Schwierigkeitsgrad ändert die Reaktionszeit.
      const keen = 1 + this.suspicion / 100;
      this.recognition = Math.min(1, this.recognition + (this.visibility * SIGHT.rate * keen * dt) / this.difficulty.reaction);
      this.suspicion = Math.min(100, this.suspicion + this.visibility * SUSPICION.sight * dt);
      this.remember(target);
    } else {
      this.recognition = Math.max(0, this.recognition - SIGHT.fade * dt);
    }
    this.watched = this.watching ? this.watched + dt : Math.max(0, this.watched - dt);

    if (state === 'hunt' || state === 'attack') {
      this.suspicion = 100;
    } else if (this.sinceStimulus > SUSPICION.hold) {
      this.suspicion = Math.max(0, this.suspicion - (state === 'search' ? SUSPICION.searchDecay : SUSPICION.decay) * dt);
    }
  }

  // --- Sehen --------------------------------------------------------------------------------

  /** Wie deutlich er dich gerade sieht: 0 = gar nicht, 1 = ganz nah, mitten im Blick. */
  look(t) {
    const p = this.body.position;
    const ex = p.x + Math.sin(this.body.heading) * SIGHT.ahead;
    const ez = p.z + Math.cos(this.body.heading) * SIGHT.ahead;
    const ey = p.y + SIGHT.eye;
    this.range = this.sightRange(t, ex, ey, ez);
    if (!t.visible) return 0;
    const dx = t.x - ex;
    const dz = t.z - ez;
    const d = Math.hypot(dx, dz);
    if (d >= this.range) return 0;
    const view = this.body.viewHeading;
    const angle = d > 1e-6 ? Math.acos(clamp((dx * Math.sin(view) + dz * Math.cos(view)) / d, -1, 1)) : 0;
    if (angle >= SIGHT.edge) return 0;
    let field = 1;
    if (angle > SIGHT.fov) {
      // aus dem Augenwinkel: Bewegung und Licht fallen auf, Stillstand kaum
      const glance = t.moving || t.light > 0.3 ? SIGHT.glance.moving : SIGHT.glance.still;
      field = glance * (1 - smoothstep(SIGHT.fov, SIGHT.edge, angle));
    }
    if (!this.lineOfSight(ex, ey, ez, t.x, t.y + t.height - 0.1, t.z)) return 0;
    return field * (1 - (d / this.range) ** 2);
  }

  /** Aus wie vielen Metern er dich an deinem Ort sehen würde – vom Auge (ex, ey, ez) aus. */
  sightRange(t, ex, ey, ez) {
    // Licht an deinem Ort: Mond, unter Bäumen dunkler, im Schein der Laterne heller
    let range = lerp(SIGHT.moonlit, SIGHT.canopy, smoothstep(0.1, 0.9, this.forest.forestDensity(t.x, t.z)));
    const lantern = t.lantern;
    if (lantern && lantern.glow > 0.05) {
      const near = Math.hypot(t.x - lantern.x, t.z - lantern.z) / SIGHT.lantern.radius;
      if (near < 1) range = Math.max(range, SIGHT.lantern.range * lantern.glow * (1 - 0.5 * near));
    }
    // Haltung und Farne
    range *= lerp(1, SIGHT.crouch, t.crouch);
    if (t.sneaking) range *= SIGHT.sneak;
    if (!t.moving) range *= SIGHT.still;
    range *= 1 - SIGHT.ferns * this.forest.coverAt(t.x, t.z) * lerp(0.4, 1, t.crouch);
    // Die Taschenlampe verrät dich – erst recht, wenn du ihn anleuchtest
    if (t.light > 0.05) {
      range = Math.max(range, SIGHT.flashlight * t.light);
      if (this.litBy(t, ex, ey, ez, SIGHT.beamAngle)) range = Math.max(range, SIGHT.beam * t.light);
    }
    // Der Nebel begrenzt alles, auch auf höheren Schwierigkeitsgraden
    return Math.min(range * this.difficulty.senses, SIGHT.fog / Math.max(t.fog, 1e-4));
  }

  /** Zeigt der Lichtkegel der Lampe auf den Punkt (x, y, z) – bis zu angle neben der Mitte des Strahls? */
  litBy(t, x, y, z, angle) {
    const dx = x - t.lamp.x;
    const dy = y - t.lamp.y;
    const dz = z - t.lamp.z;
    const d = Math.hypot(dx, dy, dz);
    return d > 1e-6 && (dx * t.beam.x + dy * t.beam.y + dz * t.beam.z) / d > Math.cos(angle);
  }

  /**
   * Freie Sicht von (x0, y0, z0) nach (x1, y1, z1)? Stämme verdecken immer, niedrige Hindernisse (Felsen,
   * Kiste) nur, wenn die Sichtlinie dort tiefer liegt als ihre Kante; dazu Hügel dazwischen.
   */
  lineOfSight(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len2 = dx * dx + dz * dz;
    const over = (c) => {
      if (c.h === undefined) return false;
      const k = len2 > 0 ? clamp(((c.x - x0) * dx + (c.z - z0) * dz) / len2, 0, 1) : 0;
      return y0 + (y1 - y0) * k > this.terrain.heightAt(c.x, c.z) + c.h;
    };
    if (this.collision.raycast(x0, z0, x1, z1, over) < 1) return false;
    const steps = Math.floor(Math.sqrt(len2) / GROUND_STEP);
    for (let i = 1; i < steps; i++) {
      const k = i / steps;
      if (this.terrain.heightAt(x0 + dx * k, z0 + dz * k) > y0 + (y1 - y0) * k) return false;
    }
    return true;
  }

  /**
   * Schaust du ihn an? Er merkt es, wenn du in seine Richtung blickst und ihn dort auch sehen kannst – im
   * Mondlicht, mit der Lampe, ohne Stamm dazwischen. Gefragt wird nur, solange er dich sieht.
   */
  isWatched(t) {
    const p = this.body.position;
    const cy = p.y + CENTER;
    const dx = p.x - t.eye.x;
    const dy = cy - t.eye.y;
    const dz = p.z - t.eye.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-6) return true;
    if ((dx * t.look.x + dy * t.look.y + dz * t.look.z) / d < Math.cos(WATCH.angle)) return false;
    let range = lerp(WATCH.open, WATCH.forest, smoothstep(0.1, 0.9, this.forest.forestDensity(p.x, p.z)));
    if (t.light > 0.05) {
      range = Math.max(range, WATCH.lit * t.light);
      if (this.litBy(t, p.x, cy, p.z, WATCH.beamAngle)) range = Math.max(range, WATCH.beam * t.light);
    }
    if (d > Math.min(range, SIGHT.fog / Math.max(t.fog, 1e-4))) return false;
    return this.lineOfSight(t.eye.x, t.eye.y, t.eye.z, p.x, cy, p.z);
  }

  /** Er sieht dich: Ort, Tempo und Blickrichtung merkt er sich. */
  remember(t) {
    const distance = Math.hypot(t.x - this.body.position.x, t.z - this.body.position.z);
    const seen = this.lastSeen ?? (this.lastSeen = { view: { x: 0, z: -1 } });
    seen.x = t.x;
    seen.z = t.z;
    seen.vx = t.vx;
    seen.vz = t.vz;
    seen.speed = t.speed;
    seen.view.x = t.view.x;
    seen.view.z = t.view.z;
    seen.light = t.light;
    seen.distance = distance;
    seen.time = this.time;
    this.lastStimulus = this.time;
    this.setClue(t.x, t.z, 'sight', 'gesehen', distance);
  }

  // --- Hören --------------------------------------------------------------------------------

  /** Ein Geräusch: Hört er es, steigt der Verdacht – je näher, desto mehr – und er merkt sich die ungefähre Stelle. */
  hear(event) {
    if (event.source !== 'player' || !this.target?.present || this.ignoring || this.body.frozen) return;
    const p = this.body.position;
    const distance = Math.hypot(event.x - p.x, event.z - p.z);
    const reach = this.noise.reach(event) * this.difficulty.senses;
    if (distance >= reach) return;
    const [quiet, loud] = SUSPICION.hear;
    this.suspicion = Math.min(100, this.suspicion + lerp(quiet, loud, 1 - distance / reach));
    // Woher genau, hört er nur ungefähr: je weiter weg, desto ungenauer
    const off = HEARING.error * distance * Math.sqrt(this.random());
    const angle = this.random() * Math.PI * 2;
    const x = event.x + Math.cos(angle) * off;
    const z = event.z + Math.sin(angle) * off;
    this.lastStimulus = this.time;
    this.lastHeard = { x, z, label: event.label, distance, time: this.time };
    if (!this.seeing) this.setClue(x, z, 'sound', event.label, distance);
    this.heard.push({ x, z, label: event.label, time: this.time });
  }

  setClue(x, z, kind, label, distance) {
    const clue = this.clue ?? (this.clue = {});
    clue.x = x;
    clue.z = z;
    clue.kind = kind;
    clue.label = label;
    clue.distance = distance;
    clue.time = this.time;
  }

  // --- Spuren und Verstecke -----------------------------------------------------------------

  /** Deine Fußspuren: alle TRACKS.spacing Meter eine, solange du am Boden gehst. */
  recordTrack(t) {
    if (!t.grounded) return;
    const last = this.tracks[this.tracks.length - 1];
    if (last && Math.hypot(t.x - last.x, t.z - last.z) < TRACKS.spacing) return;
    this.tracks.push({ x: t.x, z: t.z, time: this.time });
    if (this.tracks.length > TRACKS.max) this.tracks.shift();
  }

  /**
   * Fährte: Riecht er an der Stelle (x, z) frische Fußspuren (bis scent Meter weit, jünger als age Sekunden
   * und jünger als after), führt sie ihn bis zu lead Meter weiter – bis dorthin, wo sie endet oder abreißt.
   * Gibt diese Spur zurück oder null, wenn er nichts riecht oder die Fährte hier schon endet.
   */
  trail(x, z, after, { scent, age, lead }) {
    let start = -1;
    for (let i = this.tracks.length - 1; i >= 0; i--) {
      const track = this.tracks[i];
      if (track.time <= after || this.time - track.time > age) break;
      if (Math.hypot(track.x - x, track.z - z) <= scent) {
        start = i; // die frischeste Spur in seiner Nähe
        break;
      }
    }
    if (start < 0) return null;
    let end = start;
    let walked = 0;
    for (let i = start + 1; i < this.tracks.length && walked < lead; i++) {
      const step = Math.hypot(this.tracks[i].x - this.tracks[i - 1].x, this.tracks[i].z - this.tracks[i - 1].z);
      if (step > TRAIL_GAP) break;
      walked += step;
      end = i;
    }
    return end > start ? this.tracks[end] : null;
  }

  /** Wie gut sich an der Stelle (x, z) jemand verstecken könnte: Stämme ringsum, Farne, dichter Wald. */
  hidingScore(x, z) {
    let trunks = 0;
    this.collision.near(x, z, HIDING.trunks, (c) => {
      const d = Math.max(0, Math.hypot(c.x - x, c.z - z) - c.r);
      if (d < HIDING.trunks) trunks += 1 - d / HIDING.trunks;
    });
    const w = HIDING.weight;
    return w.trunks * Math.min(trunks, 3) + w.ferns * this.forest.coverAt(x, z) + w.forest * this.forest.forestDensity(x, z);
  }

  // --- Für das Gehirn und den Admin-Bereich ---------------------------------------------------

  /** Lässt dich so viele Sekunden in Ruhe: nimmt dich nicht wahr und vergisst, was er bemerkt hat. */
  release(seconds) {
    this.forget();
    this.ignoreUntil = this.time + seconds;
  }

  /** Admin: als hätte er an (x, z) etwas gehört – der Verdacht steigt auf mindestens amount. */
  alarm(x, z, amount, label) {
    const p = this.body.position;
    const distance = Math.hypot(x - p.x, z - p.z);
    this.ignoreUntil = 0;
    this.suspicion = Math.max(this.suspicion, amount);
    this.lastStimulus = this.time;
    this.lastHeard = { x, z, label, distance, time: this.time };
    this.setClue(x, z, 'sound', label, distance);
  }

  /** Admin: als hätte er dich gerade erkannt – auch ohne Sichtlinie. false, wenn du nicht zu Fuß unterwegs bist. */
  reveal() {
    if (!this.target?.present) return false;
    this.ignoreUntil = 0;
    this.recognition = 1;
    this.suspicion = 100;
    this.remember(this.target);
    return true;
  }

  /** Kurzer Text für die Debug-Anzeige, z. B. „Verdacht 62 · erkennt 30 % · sieht dich (41 %) · Normal“. */
  describe() {
    const parts = [`Verdacht ${Math.round(this.suspicion)}`, `erkennt ${Math.round(this.recognition * 100)} %`];
    if (this.seeing) parts.push(`sieht dich (${Math.round(this.visibility * 100)} %)`);
    if (this.noticed) parts.push('merkt deinen Blick');
    const heard = this.heard[this.heard.length - 1];
    if (heard && this.time - heard.time < 2) parts.push(`hört „${heard.label}“`);
    if (this.ignoring) parts.push(`lässt dich in Ruhe (${Math.ceil(this.ignoreUntil - this.time)} s)`);
    parts.push(this.difficulty.label);
    return parts.join(' · ');
  }
}
