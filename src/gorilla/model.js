// Platzhalter-Gorilla (Phase 2): ein Körper aus starren Teilen – Rumpf mit Silberrücken, Kopf mit
// Scheitelkamm, Überaugenwulst und beweglichem Kiefer, lange Arme mit Fäusten, kurze Beine. Fell und Haut
// entstehen im Code. Er geht im Knöchelgang: Hände und Füße setzen nacheinander auf und bleiben am Boden
// stehen, bis sie wieder an der Reihe sind; Ellbogen und Knie stellen sich selbst ein (inverse Kinematik
// mit zwei Gliedern). Schneller geht der Gang in einen Galopp über. Dazu Sitzen, Umschauen, Schnüffeln,
// Fressen, wachsames Aufrichten, Grunzen und Brüllen; einem Blickziel folgt der Kopf.
// Nur Darstellung: Wohin er geht, bestimmen gorilla.js und brain.js. Das endgültige Modell mit Haut,
// Muskeln und Fell-Shader folgt in Phase 5.
// Maße in Metern. Er schaut nach +Z, +X ist seine linke Seite; der Ursprung liegt auf dem Boden unter der
// Körpermitte.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, mulberry32, smoothstep } from '../core/math.js';
import { canvasTexture, drawnCanvas, pixelCanvas } from '../core/textures.js';
import { GORILLA } from '../data/gorilla.js';

// --- Körperbau ----------------------------------------------------------------------------------

const PIVOT = 1.2; // um diese Höhe neigt sich der Körper am Hang
const STAND = { pelvis: new THREE.Vector3(0, 0.98, -0.52), pitch: 0.48 }; // auf allen vieren: Becken und Neigung des Rückens (Schulterhöhe ca. 1,85 m)
const SIT = { pelvis: new THREE.Vector3(0, 0.4, -0.3), pitch: 1.3 }; // sitzend: fast aufrecht
const SHOULDER = new THREE.Vector3(0.46, -0.02, 1.0); // Schultergelenk links, im Rumpf gemessen (rechts gespiegelt)
const HIP = new THREE.Vector3(0.24, -0.06, 0.02); // Hüftgelenk links
const NECK = new THREE.Vector3(0, -0.02, 1.1);
const HEAD_SCALE = 1.1; // der Kopf ist als Ganzes etwas größer, als die Maße unten angeben
const MOUTH = new THREE.Vector3(0, -0.14, 0.44); // im Kopf
const JAW = new THREE.Vector3(0, -0.12, 0.25); // Gelenk des Kiefers im Kopf
const ARM = { upper: 0.78, lower: 0.72, end: 0.14 }; // Oberarm, Unterarm, Höhe des Handgelenks über dem Boden
const LEG = { upper: 0.55, lower: 0.5, end: 0.1 }; // Oberschenkel, Unterschenkel, Höhe des Knöchels

// Hände und Füße in der Reihenfolge, in der sie aufsetzen: hinten links, vorn links, hinten rechts, vorn
// rechts (Passgang-Folge). stand/sit: Aufsetzpunkt (x, z) beim Gehen bzw. Sitzen, für die linke Seite.
const LIMBS = [
  { hand: false, side: 1, offset: 0, stand: [0.3, -0.62], sit: [0.36, 0.42] },
  { hand: true, side: 1, offset: 0.25, stand: [0.5, 0.62], sit: [0.62, 0.32] },
  { hand: false, side: -1, offset: 0.5, stand: [0.3, -0.62], sit: [0.36, 0.42] },
  { hand: true, side: -1, offset: 0.75, stand: [0.5, 0.62], sit: [0.62, 0.32] },
];

// --- Gang ---------------------------------------------------------------------------------------

const DUTY = 0.64; // Anteil des Schrittzyklus, den jede Hand und jeder Fuß am Boden steht
const LIFT = { hand: 0.17, foot: 0.12 }; // so hoch schwingen Hand und Fuß
const SETTLE_SPEED = 0.7; // im Stand holt er Hände und Füße in diesem Gangtempo nach (m/s) …
const SETTLE_ERROR = 0.14; // … sobald eine so weit neben ihrer Ruhestellung steht (Meter)
const BOB = 0.035; // so weit sinkt der Körper beim Auftreten (Meter)
const SWAY = 0.035; // so weit wiegt er sich zur Seite (Bogenmaß)
const BREATH = { rate: 0.25, depth: 0.012 }; // Atemzüge pro Sekunde, Ausdehnung des Brustkorbs
const FEED_CYCLE = 5; // Sekunden: greifen, zum Mund führen, kauen, zurück
// Galopp: ab from m/s geht der Gang über, ab to galoppiert er ganz. Füße und Fäuste setzen paarweise kurz
// nacheinander auf (offsets wie bei LIMBS), jede steht kürzer am Boden (duty), Hände und Füße schwingen
// höher, der Körper wippt stärker – am tiefsten, wenn die Fäuste landen (landing, Anteil des Zyklus) – und
// der Rücken schaukelt (rock) bei flacherer Haltung (pitch). Bleibt eine Hand oder ein Fuß mehr als lag
// Meter zurück, setzt sie sofort nach.
const RUN = {
  from: 1.56,
  to: 4.25,
  duty: 0.42,
  offsets: [0, 0.48, 0.12, 0.6],
  lift: { hand: 0.32, foot: 0.25 },
  bob: 0.09,
  landing: 0.55,
  rock: 0.07,
  pitch: 0.38,
  lag: 0.6,
};
const LOOK = { yaw: 1.25, up: -0.45, down: 0.5 }; // so weit dreht (Bogenmaß) und hebt bzw. senkt er den Kopf zu einem Blickziel
const HEAD = { ahead: 1.3, height: 1.75 }; // so weit vor der Körpermitte und so hoch über dem Boden ist sein Kopf
const GRUNT = [0, 0.2, 0.28, 0.48]; // Grunzen: Kiefer offen von … bis, zweimal (s)
// Faustschlag mit der rechten Hand, Punkte am Körper (x links, y über dem Boden, z vorn): Er richtet sich
// auf und hebt die Faust seitlich hoch (raised), dann holt er im Bogen (über via) nach vorn links aus (end).
const SWIPE = {
  limb: 3,
  raised: new THREE.Vector3(-0.8, 2.0, 0.5),
  via: new THREE.Vector3(-0.35, 1.55, 2.1),
  end: new THREE.Vector3(0.35, 0.9, 2.0),
  lift: 0.35, // so weit richtet er sich beim Ausholen auf
  back: 0.3, // so schnell (s) ist die Hand danach wieder am Boden
};
// Sprung: beim Ausholen duckt er sich (crouch), im Flug greifen die Hände nach vorn (hands) und die Füße
// ziehen nach (feet); bei der Landung sind alle schnell wieder am Boden (back, s).
const LEAP = {
  crouch: -0.2,
  flightLift: 0.15,
  hands: new THREE.Vector3(0.5, 1.0, 1.6),
  feet: new THREE.Vector3(0.3, 0.3, -1.0),
  back: 0.12,
};

// --- Farben -------------------------------------------------------------------------------------

const FUR = new THREE.Color('#2a2623'); // fast schwarzes Fell
const SILVER = new THREE.Color('#74726d'); // Sattel des Silberrückens
const CROWN = new THREE.Color('#4a3127'); // rötlicher Scheitel
const SKIN = '#191615';

const DOWN = new THREE.Vector3(0, -1, 0);
const _joint = new THREE.Vector3();
const _target = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _end = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _bend = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _sit = new THREE.Vector3();
const _mouth = new THREE.Vector3();

export class GorillaModel {
  constructor({ terrain, seed = 1 }) {
    this.terrain = terrain;
    this.random = mulberry32(seed + 900);
    this.onFootfall = null; // (gliedmaße, punktInDerWelt) => {} – eine Hand oder ein Fuß setzt auf
    this.onGesture = null; // ('sniff' | 'chew') => {} – passend zur Bewegung, für Klang und Geräusch

    const materials = createMaterials();
    this.group = new THREE.Group();
    this.group.name = 'Gorilla';
    this.body = new THREE.Group(); // neigt sich am Hang, wippt und wiegt sich
    this.group.add(this.body);
    this.torso = new THREE.Group(); // Rumpf: Drehpunkt im Becken, der Rücken zeigt entlang +Z
    this.body.add(this.torso);
    this.torsoMesh = shadowed(new THREE.Mesh(torsoGeometry(), materials.fur));
    this.torso.add(this.torsoMesh);

    // Kopf: Der Hals gleicht die Neigung des Rückens aus, der Kopf dreht und neigt sich darin.
    this.neck = new THREE.Group();
    this.neck.position.copy(NECK);
    this.torso.add(this.neck);
    this.head = new THREE.Group();
    this.head.rotation.order = 'YXZ'; // erst zur Seite drehen, dann nicken
    this.head.scale.setScalar(HEAD_SCALE);
    this.neck.add(this.head);
    const head = headGeometries();
    this.head.add(shadowed(new THREE.Mesh(head.fur, materials.fur)));
    this.head.add(shadowed(new THREE.Mesh(head.skin, materials.skin)));
    this.head.add(new THREE.Mesh(head.eyes, materials.eye));
    this.jaw = new THREE.Group();
    this.jaw.position.copy(JAW);
    this.jaw.add(shadowed(new THREE.Mesh(head.jaw, materials.skin)));
    this.head.add(this.jaw);

    // Arme und Beine hängen direkt an der Wurzel: Ihre Lage wird jedes Bild aus Gelenk und Aufsetzpunkt berechnet.
    // Massige Oberarme und Unterarme, kräftige Oberschenkel; große Fäuste
    const geometry = {
      upperArm: paint(limbGeometry(ARM.upper, 0.19, 0.15), () => FUR),
      lowerArm: paint(limbGeometry(ARM.lower, 0.16, 0.12), () => FUR),
      upperLeg: paint(limbGeometry(LEG.upper, 0.22, 0.17), () => FUR),
      lowerLeg: paint(limbGeometry(LEG.lower, 0.16, 0.12), () => FUR),
      fist: ellipsoid(0.13, 0.1, 0.15, 0, -ARM.end + 0.1, 0.03),
      foot: ellipsoid(0.12, 0.06, 0.2, 0, -LEG.end + 0.06, 0.08),
    };
    this.limbs = LIMBS.map((def) => {
      const part = (g, material) => {
        const mesh = shadowed(new THREE.Mesh(g, material));
        this.group.add(mesh);
        return mesh;
      };
      const joint = (def.hand ? SHOULDER : HIP).clone();
      joint.x *= def.side;
      return {
        ...def,
        joint, // Schulter bzw. Hüfte im Rumpf
        size: def.hand ? ARM : LEG,
        upper: part(def.hand ? geometry.upperArm : geometry.upperLeg, materials.fur),
        lower: part(def.hand ? geometry.lowerArm : geometry.lowerLeg, materials.fur),
        end: part(def.hand ? geometry.fist : geometry.foot, materials.skin),
        plant: new THREE.Vector3(), // wo sie gerade am Boden steht (Welt)
        contact: new THREE.Vector3(), // wo sie gerade ist (Welt), auch im Schwung
        home: new THREE.Vector3(), // Ruhestellung in der Welt, jedes Bild neu
        error: 0,
        swing: null, // { from, t, duration, silent } während des Schwungs
        held: false, // gehört gerade dem Angriff: Der Gang lässt sie in Ruhe
      };
    });
    this.attackFrom = new THREE.Vector3(); // wo die Faust beim Ausholen losging
    this.attackLift = 0; // so weit richtet ihn der Angriff auf (oder duckt ihn, negativ)
    this.attackJaw = 0;
    this.lift = 0; // so hoch (m) ist er gerade in der Luft (Sprung)

    this.phase = 0; // Schrittzyklus: jede ganze Zahl ein voller Zyklus
    this.time = 0;
    this.move = 0; // 0 … 1: wie sehr er gerade geht (geglättet)
    this.run = 0; // 0 … 1: wie sehr er galoppiert (geglättet)
    this.gruntTime = Infinity; // Sekunden seit dem letzten Grunzen
    this.pelvis = new THREE.Vector3();
    this.headYaw = 0;
    this.headPitch = 0.1;
    this.aimYaw = 0; // Kopfdrehung zum Blickziel
    this.aimPitch = 0;
    this.torsoLift = 0;
    this.jawOpen = 0;
    this.gesture = null;
    this.gestureTime = 0;
    this.lookTimer = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.glanceTimer = 4;
    this.glance = 0;
    this.sniffTimer = 1;
    this.sniffDip = 0;
    this.chewCount = 0;
    this.feedLift = 0; // 0 = Hand am Futter, 1 = am Mund
  }

  /** Stellt ihn mit allen vieren in Ruhestellung an position (Boden) mit Blickrichtung heading. */
  reset(position, heading) {
    this.phase = 0;
    this.move = 0;
    this.run = 0;
    for (const limb of this.limbs) {
      this.homeOf(limb, position, heading, limb.plant);
      limb.plant.y = this.terrain.heightAt(limb.plant.x, limb.plant.z);
      limb.contact.copy(limb.plant);
      limb.swing = null;
      limb.held = false;
      limb.error = 0;
    }
    this.lift = 0;
    this.attackLift = 0;
    this.attackJaw = 0;
  }

  /**
   * Einmal pro Bild. s: { position (Boden unter der Körpermitte), heading, speed, turnRate,
   * sit (0 = steht, 1 = sitzt), gesture ('look', 'sniff', 'rest', 'feed', 'alert', 'roar' oder null),
   * lookAt (Punkt in der Welt, zu dem er schaut, oder null), attack (laufender Angriff aus gorilla.js:
   * { kind, def, phase, t, lift } oder null) }.
   */
  update(dt, s) {
    this.time += dt;
    const sit = smoothstep(0, 1, s.sit);
    this.group.position.copy(s.position);
    this.group.rotation.y = s.heading;
    this.move = damp(this.move, clamp(s.speed / GORILLA.walkSpeed, 0, 1), 4, dt);
    this.run = damp(this.run, smoothstep(RUN.from, RUN.to, s.speed), 3, dt);
    this.updateGait(dt, s, sit);
    this.updateAttack(s);
    this.updateGesture(dt, s, sit);
    this.updateBody(s, sit);
    this.updateLimbs(s, sit);
  }

  // --- Gang ---------------------------------------------------------------------------------------

  /**
   * Schrittzyklus: Jede Hand und jeder Fuß hebt ab, wenn der Zyklus ihren Punkt erreicht, und setzt einen
   * halben Schritt vor ihrer Ruhestellung wieder auf. Steht er still, holt er abseits stehende Gliedmaßen
   * nach (z. B. nach dem Drehen auf der Stelle) und bleibt dann ruhig stehen. Je schneller, desto mehr
   * geht der Gang in den Galopp über (RUN).
   */
  updateGait(dt, s, sit) {
    const fx = Math.sin(s.heading);
    const fz = Math.cos(s.heading);
    const run = this.run;
    const stride = lerp(GORILLA.stride, GORILLA.runStride, run);
    const duty = lerp(DUTY, RUN.duty, run);
    let settle = false;
    let swinging = false;
    for (const limb of this.limbs) {
      this.homeOf(limb, s.position, s.heading, limb.home);
      if (limb.held) continue;
      if (limb.swing) {
        swinging = true;
        continue;
      }
      limb.error = Math.hypot(limb.plant.x - limb.home.x, limb.plant.z - limb.home.z);
      if (limb.error > SETTLE_ERROR) settle = true;
    }
    const walking = s.speed > 0.05;
    const standing = sit < 0.02;
    const active = (standing && (walking || Math.abs(s.turnRate) > 0.08 || settle)) || swinging;
    const gaitSpeed = active ? Math.max(s.speed, SETTLE_SPEED) : 0;
    const rate = gaitSpeed / stride; // Zyklen pro Sekunde
    const before = this.phase;
    this.phase += rate * dt;
    // So weit vor der Ruhestellung setzt sie auf: bei vollem Tempo ein halber Schritt, langsam weniger
    const reach = gaitSpeed > 0 ? (s.speed / gaitSpeed) * stride * duty * 0.5 : 0;
    const lag = Math.max(RUN.lag, stride * 0.45);

    this.limbs.forEach((limb, k) => {
      if (limb.held) return;
      if (!limb.swing && standing && rate > 0) {
        const offset = lerp(limb.offset, RUN.offsets[k], run);
        const liftOff = Math.floor(this.phase - offset - duty) > Math.floor(before - offset - duty);
        // Beim Wechsel der Gangart kann ein Abheben ausfallen – wer zu weit zurückbleibt, setzt sofort nach.
        const behind = walking && limb.error > lag;
        if ((liftOff && (walking || limb.error > SETTLE_ERROR * 0.5)) || behind) {
          limb.swing = { from: limb.plant.clone(), t: 0, duration: (1 - duty) / rate };
        }
      }
      if (!limb.swing) {
        limb.contact.copy(limb.plant);
        return;
      }
      const swing = limb.swing;
      swing.t = Math.min(1, swing.t + dt / swing.duration);
      // Ziel: die Ruhestellung zum Zeitpunkt des Aufsetzens, dazu der halbe Schritt voraus
      const ahead = s.speed * (1 - swing.t) * swing.duration + reach;
      const tx = limb.home.x + fx * ahead;
      const tz = limb.home.z + fz * ahead;
      const ty = this.terrain.heightAt(tx, tz);
      const e = smoothstep(0, 1, swing.t);
      const height = limb.hand ? lerp(LIFT.hand, RUN.lift.hand, run) : lerp(LIFT.foot, RUN.lift.foot, run);
      const lift = height * Math.sin(Math.PI * swing.t);
      limb.contact.set(lerp(swing.from.x, tx, e), lerp(swing.from.y, ty, e) + lift, lerp(swing.from.z, tz, e));
      if (swing.t >= 1) {
        limb.plant.set(tx, ty, tz);
        limb.contact.copy(limb.plant);
        if (!swing.silent) this.onFootfall?.(limb, limb.plant);
        limb.swing = null;
      }
    });
  }

  // --- Angriffe -----------------------------------------------------------------------------------

  /**
   * Haltung im Angriff: Beim Faustschlag hebt er die rechte Faust und schlägt im Bogen zu, beim Sprung
   * duckt er sich, fliegt mit vorgestreckten Händen und landet. Gehörte eine Hand oder ein Fuß dem Angriff
   * und ist er vorbei, kehrt sie im Schwung zum Boden zurück.
   */
  updateAttack(s) {
    const a = s.attack;
    let lift = 0;
    let jaw = 0;
    this.lift = a?.lift ?? 0;
    if (a?.kind === 'swipe' && a.phase !== 'recover') {
      const limb = this.limbs[SWIPE.limb];
      if (!limb.held) {
        limb.held = true;
        limb.swing = null;
        this.attackFrom.copy(limb.contact);
      }
      if (a.phase === 'windup') {
        const k = smoothstep(0, 1, a.t / a.def.windup);
        this.bodyPoint(s, SWIPE.raised, _end);
        limb.contact.lerpVectors(this.attackFrom, _end, k);
        lift = SWIPE.lift * k;
        jaw = 0.2 * k;
      } else {
        const k = smoothstep(0, 1, a.t / a.def.active);
        // Bogen: quadratische Kurve von oben über via nach end
        this.bodyPoint(s, SWIPE.raised, _end);
        this.bodyPoint(s, SWIPE.via, _mid);
        this.bodyPoint(s, SWIPE.end, _target);
        const u = 1 - k;
        limb.contact.set(0, 0, 0).addScaledVector(_end, u * u).addScaledVector(_mid, 2 * u * k).addScaledVector(_target, k * k);
        lift = SWIPE.lift * (1 - k) - 0.08 * k;
        jaw = 0.45;
      }
    } else if (a?.kind === 'lunge') {
      if (a.phase === 'windup') {
        lift = LEAP.crouch * smoothstep(0, 1, a.t / a.def.windup);
        jaw = 0.25;
      } else if (a.phase === 'flight') {
        for (const limb of this.limbs) {
          limb.held = true;
          limb.swing = null;
          const local = limb.hand ? LEAP.hands : LEAP.feet;
          _bend.set(local.x * limb.side, local.y + this.lift, local.z);
          this.bodyPoint(s, _bend, limb.contact);
        }
        lift = LEAP.flightLift;
        jaw = 0.55;
      } else if (a.phase === 'active') {
        lift = -0.1;
        jaw = 0.3;
      }
    }
    this.attackLift = lift;
    this.attackJaw = jaw;
    // Was der Angriff nicht mehr braucht, kehrt zum Boden zurück – nach dem Sprung alles auf einmal.
    for (const limb of this.limbs) {
      if (!limb.held) continue;
      const busy = a && ((a.kind === 'swipe' && a.phase !== 'recover' && limb === this.limbs[SWIPE.limb]) || (a.kind === 'lunge' && a.phase === 'flight'));
      if (busy) continue;
      limb.held = false;
      const back = a?.kind === 'lunge' || !a ? LEAP.back : SWIPE.back;
      limb.swing = { from: limb.contact.clone(), t: 0, duration: back, silent: a?.kind === 'lunge' };
    }
  }

  /** Punkt local am Körper (x links, y über dem Boden, z vorn) in der Welt – für Körper an s.position mit Blick s.heading. */
  bodyPoint(s, local, out) {
    const cos = Math.cos(s.heading);
    const sin = Math.sin(s.heading);
    return out.set(s.position.x + local.x * cos + local.z * sin, s.position.y + local.y, s.position.z - local.x * sin + local.z * cos);
  }

  /** Wo seine rechte Faust gerade ist (Welt) – damit trifft der Faustschlag. */
  fistPoint(out) {
    const end = this.limbs[SWIPE.limb].end.position;
    const cos = Math.cos(this.group.rotation.y);
    const sin = Math.sin(this.group.rotation.y);
    const p = this.group.position;
    return out.set(p.x + end.x * cos + end.z * sin, p.y + end.y, p.z - end.x * sin + end.z * cos);
  }

  /** Ruhestellung einer Gliedmaße in der Welt für einen Körper an position mit Blickrichtung heading. */
  homeOf(limb, position, heading, out) {
    const x = limb.stand[0] * limb.side;
    const z = limb.stand[1];
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    return out.set(position.x + x * cos + z * sin, position.y, position.z - x * sin + z * cos);
  }

  // --- Gesten -------------------------------------------------------------------------------------

  /** Kopf, Kiefer und Haltung je nach Geste. Ereignisse (Schnüffeln, Kauen) passen zur Bewegung. */
  updateGesture(dt, s, sit) {
    if (s.gesture !== this.gesture) {
      this.gesture = s.gesture;
      this.gestureTime = 0;
      this.lookTimer = 0;
      this.sniffTimer = 0.8;
      this.chewCount = 0;
    }
    this.gestureTime += dt;
    const t = this.gestureTime;
    let yaw = 0;
    let pitch = 0.1;
    let lift = 0;
    let jaw = 0;
    let feed = 0;

    switch (s.gesture) {
      case 'look': // umschauen: Kopf hebt sich und schwenkt langsam von Ziel zu Ziel
        this.lookTimer -= dt;
        if (this.lookTimer <= 0) {
          this.lookTimer = 1.8 + this.random() * 2;
          this.lookYaw = (this.random() * 2 - 1) * 0.9;
          this.lookPitch = -0.1 - this.random() * 0.15;
        }
        yaw = this.lookYaw;
        pitch = this.lookPitch;
        lift = 0.12 * (1 - sit);
        break;
      case 'sniff': // Nase am Boden, pendelt hin und her, schnüffelt in kurzen Abständen
        this.sniffTimer -= dt;
        if (this.sniffTimer <= 0) {
          this.sniffTimer = 1.8 + this.random() * 1.2;
          this.sniffDip = 1;
          this.onGesture?.('sniff');
        }
        this.sniffDip = damp(this.sniffDip, 0, 5, dt);
        yaw = Math.sin(t * 0.9) * 0.45;
        pitch = 0.55 + 0.12 * this.sniffDip;
        lift = -0.1;
        break;
      case 'rest': // sitzt, Kopf gesenkt, schaut ab und zu langsam zur Seite
        yaw = Math.sin(t * 0.13) * 0.35;
        pitch = 0.32;
        break;
      case 'alert': // wachsam: Brust aufgerichtet, Kopf hoch – schaut zum Blickziel (unten)
        pitch = -0.05;
        lift = 0.18 * (1 - sit);
        break;
      case 'roar': {
        // brüllen: richtet sich auf, reißt den Kopf hoch und das Maul weit auf; der Kiefer zittert
        const open = smoothstep(0, 0.2, t) * (1 - smoothstep(1.15, 1.45, t));
        pitch = lerp(0.1, -0.35, open);
        lift = 0.25 * open * (1 - sit);
        jaw = open * (0.5 + 0.05 * Math.sin(t * Math.PI * 2 * 9));
        break;
      }
      case 'feed': {
        // greift nach Futter, führt es zum Mund und kaut
        const c = t % FEED_CYCLE;
        feed = smoothstep(1, 2, c) * (1 - smoothstep(3.8, 4.8, c));
        pitch = lerp(0.42, 0.05, feed);
        yaw = lerp(-0.25, 0, feed);
        const chewing = c > 2 && c < 3.8;
        if (chewing) {
          const bite = Math.floor((c - 2) * 3); // drei Bissen pro Sekunde
          jaw = 0.1 * (0.5 - 0.5 * Math.cos((c - 2) * Math.PI * 6));
          if (bite !== this.chewCount) {
            this.chewCount = bite;
            if (bite > 0) this.onGesture?.('chew');
          }
        } else {
          this.chewCount = 0;
        }
        break;
      }
      default: {
        // unterwegs: schaut in die Kurve und ab und zu kurz zur Seite
        this.glanceTimer -= dt;
        if (this.glanceTimer <= 0) {
          this.glanceTimer = 4 + this.random() * 5;
          this.glance = this.random() < 0.6 ? (this.random() * 2 - 1) * 0.5 : 0;
        }
        yaw = clamp(s.turnRate * 0.35, -0.4, 0.4) + this.glance;
        pitch = 0.12;
      }
    }
    // Blickziel: unterwegs, wachsam und brüllend dreht sich der Kopf dorthin, so weit der Hals reicht
    if (s.lookAt && (s.gesture === null || s.gesture === 'alert' || s.gesture === 'roar')) {
      this.aim(s, s.lookAt);
      yaw = this.aimYaw;
      if (s.gesture !== 'roar') pitch = this.aimPitch;
    }
    // Grunzen: zwei kurze Laute, der Kiefer öffnet sich zweimal
    if (this.gruntTime < GRUNT[3]) {
      this.gruntTime += dt;
      const g = this.gruntTime;
      const pulse = g < GRUNT[1] ? g / GRUNT[1] : g >= GRUNT[2] && g < GRUNT[3] ? (g - GRUNT[2]) / (GRUNT[3] - GRUNT[2]) : -1;
      if (pulse >= 0) jaw = Math.max(jaw, 0.13 * Math.sin(Math.PI * pulse));
    }
    // Im Angriff: schneller aufrichten bzw. ducken, Maul aufgerissen
    const attacking = s.attack != null;
    if (attacking) {
      lift = this.attackLift;
      jaw = Math.max(jaw, this.attackJaw);
    }
    this.headYaw = damp(this.headYaw, yaw, 3, dt);
    this.headPitch = damp(this.headPitch, pitch, 3, dt);
    this.torsoLift = damp(this.torsoLift, lift, attacking ? 12 : 2, dt);
    this.jawOpen = damp(this.jawOpen, jaw, 14, dt);
    this.feedLift = damp(this.feedLift, feed, 6, dt);
  }

  /** Kopf zum Punkt point (Welt): setzt aimYaw und aimPitch – begrenzt auf das, was der Hals kann. */
  aim(s, point) {
    const hx = s.position.x + Math.sin(s.heading) * HEAD.ahead;
    const hz = s.position.z + Math.cos(s.heading) * HEAD.ahead;
    const dx = point.x - hx;
    const dz = point.z - hz;
    const yaw = Math.atan2(dx, dz) - s.heading;
    this.aimYaw = clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -LOOK.yaw, LOOK.yaw);
    this.aimPitch = clamp(Math.atan2(s.position.y + HEAD.height - point.y, Math.max(0.5, Math.hypot(dx, dz))), LOOK.up, LOOK.down);
  }

  /** Grunzen: Der Kiefer öffnet sich zweimal kurz. */
  grunt() {
    this.gruntTime = 0;
  }

  /** Die laufende Geste beginnt von vorn (z. B. noch einmal brüllen). */
  restartGesture() {
    this.gestureTime = 0;
  }

  // --- Körper -------------------------------------------------------------------------------------

  /**
   * Becken, Rücken und Kopf: Haltung (Gehen, Galopp oder Sitzen), Wippen, Wiegen, im Galopp Schaukeln,
   * Neigung am Hang, Atmen.
   */
  updateBody(s, sit) {
    const { terrain } = this;
    const run = this.run;
    const step = this.phase * Math.PI * 2;
    const landing = step - RUN.landing * Math.PI * 2;
    const rock = -RUN.rock * run * this.move * Math.cos(landing); // vorn tiefer, wenn die Fäuste landen
    const pitch = lerp(lerp(STAND.pitch, RUN.pitch, run), SIT.pitch, sit) + this.torsoLift + rock;
    this.pelvis.lerpVectors(STAND.pelvis, SIT.pelvis, sit);
    // sinkt bei jedem Auftreten etwas ein – im Gehen zweimal je Zyklus, im Galopp einmal, dafür tiefer
    const sink = lerp(0.5 + 0.5 * Math.cos(step * 2), 0.5 + 0.5 * Math.cos(landing), run);
    const bob = -lerp(BOB, RUN.bob, run) * this.move * sink;
    const sway = SWAY * this.move * (1 - 0.6 * run) * Math.sin(step);

    // Am Hang: Körper parallel zum Boden unter Händen und Füßen, zur Seite nur halb so stark
    const { x, y, z } = s.position;
    const fx = Math.sin(s.heading);
    const fz = Math.cos(s.heading);
    const front = terrain.heightAt(x + fx * 0.6, z + fz * 0.6);
    const back = terrain.heightAt(x - fx * 0.6, z - fz * 0.6);
    const left = terrain.heightAt(x + fz * 0.4, z - fx * 0.4);
    const right = terrain.heightAt(x - fz * 0.4, z + fx * 0.4);
    const slope = Math.atan2(front - back, 1.2) * (1 - 0.6 * sit);
    const tilt = Math.atan2(left - right, 0.8) * 0.5 * (1 - sit);
    this.body.position.set(0, PIVOT + (front + back) / 2 - y + bob + this.lift, 0);
    this.body.rotation.set(-slope, 0, tilt + sway);

    this.torso.position.set(this.pelvis.x, this.pelvis.y - PIVOT, this.pelvis.z);
    this.torso.rotation.set(-pitch, sway * 0.6, 0);
    const breath = Math.sin(this.time * Math.PI * 2 * BREATH.rate) * BREATH.depth;
    this.torsoMesh.scale.set(1 + breath, 1 + breath * 1.3, 1);

    this.neck.rotation.x = pitch; // der Kopf bleibt waagerecht, wie steil der Rücken auch steht
    this.head.rotation.set(this.headPitch, this.headYaw, 0);
    this.jaw.rotation.x = this.jawOpen;
  }

  // --- Arme und Beine -----------------------------------------------------------------------------

  /** Jede Gliedmaße vom Gelenk zum Aufsetzpunkt (oder zur Sitzhaltung): Ellbogen und Knie stellen sich selbst ein. */
  updateLimbs(s, sit) {
    const cos = Math.cos(s.heading);
    const sin = Math.sin(s.heading);
    if (sit > 0) this.toRoot(this.head, MOUTH, _mouth);
    for (const limb of this.limbs) {
      // Aufsetzpunkt in Körper-Koordinaten
      const dx = limb.contact.x - s.position.x;
      const dz = limb.contact.z - s.position.z;
      _target.set(dx * cos - dz * sin, limb.contact.y - s.position.y, dx * sin + dz * cos);
      if (sit > 0) {
        _sit.set(limb.sit[0] * limb.side, 0, limb.sit[1]);
        if (limb.hand && limb.side < 0 && this.gesture === 'feed') {
          // rechte Hand: vom Futter vor ihm zum Mund (das Handgelenk knapp unter und vor dem Mund)
          _end.copy(_mouth);
          _end.y -= 0.1 + limb.size.end;
          _end.z += 0.04;
          _sit.set(-0.45, 0, 0.62).lerp(_end, this.feedLift);
        }
        _target.lerp(_sit, sit);
      }
      _target.y += limb.size.end; // Handgelenk bzw. Knöchel über dem Aufsetzpunkt

      this.toRoot(this.torso, limb.joint, _joint);
      // Ellbogen zeigen nach hinten außen, Knie nach vorn außen – im Sitzen nach oben
      if (limb.hand) _pole.set(limb.side * lerp(0.25, 0.6, sit), 0.1, lerp(-1, -0.6, sit));
      else _pole.set(limb.side * lerp(0.35, 0.5, sit), lerp(0.2, 1, sit), lerp(1, 0.4, sit));
      solveTwoBone(_joint, _target, limb.size.upper, limb.size.lower, _pole, _mid, _end);

      limb.upper.position.copy(_joint);
      limb.upper.quaternion.setFromUnitVectors(DOWN, _dir.subVectors(_mid, _joint).normalize());
      limb.lower.position.copy(_mid);
      limb.lower.quaternion.setFromUnitVectors(DOWN, _dir.subVectors(_end, _mid).normalize());
      limb.end.position.copy(_end);
      // Im Schwung krümmt sich die Faust bzw. hebt sich die Ferse etwas
      const curl = limb.swing ? Math.sin(Math.PI * limb.swing.t) * (limb.hand ? -0.5 : 0.35) : 0;
      limb.end.rotation.set(curl * (1 - sit), limb.side * 0.15, 0);
    }
  }

  /** Punkt local im Teil object in Körper-Koordinaten (bezogen auf die Wurzel). */
  toRoot(object, local, out) {
    out.copy(local);
    for (let o = object; o && o !== this.group; o = o.parent) {
      o.updateMatrix();
      out.applyMatrix4(o.matrix);
    }
    return out;
  }
}

/**
 * Zwei Glieder (Länge l1 und l2) vom Gelenk root zum Ziel target: mid wird Ellbogen bzw. Knie, end das
 * Ende – am Ziel oder, wenn es zu weit weg ist, so nah wie möglich. pole: wohin das Gelenk sich beugt.
 */
function solveTwoBone(root, target, l1, l2, pole, mid, end) {
  _dir.subVectors(target, root);
  const distance = clamp(_dir.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
  if (_dir.lengthSq() < 1e-8) _dir.set(0, -1, 0);
  _dir.normalize();
  const cosA = clamp((l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  _bend.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
  if (_bend.lengthSq() < 1e-8) _bend.set(0, 0, 1).addScaledVector(_dir, -_dir.z);
  _bend.normalize();
  mid.copy(root).addScaledVector(_dir, l1 * cosA).addScaledVector(_bend, l1 * sinA);
  end.copy(root).addScaledVector(_dir, distance);
}

// --- Formen -------------------------------------------------------------------------------------

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function ellipsoid(rx, ry, rz, x, y, z, widthSegments = 20, heightSegments = 14) {
  return new THREE.SphereGeometry(1, widthSegments, heightSegments).scale(rx, ry, rz).translate(x, y, z);
}

/**
 * Glied als Kapsel, die sich verjüngt: oben Radius top, unten bottom, dazwischen length Meter. Der
 * Drehpunkt liegt in der oberen Rundung, das Glied hängt nach unten (−Y).
 */
function limbGeometry(length, top, bottom, radialSegments = 14) {
  const cap = 6;
  const points = [];
  // von unten nach oben – so zeigen die Flächen nach außen
  for (let i = 0; i <= cap; i++) {
    const a = -Math.PI / 2 + (i / cap) * (Math.PI / 2);
    points.push(new THREE.Vector2(Math.cos(a) * bottom, -length + Math.sin(a) * bottom));
  }
  for (let i = 0; i <= cap; i++) {
    const a = (i / cap) * (Math.PI / 2);
    points.push(new THREE.Vector2(Math.cos(a) * top, Math.sin(a) * top));
  }
  return new THREE.LatheGeometry(points, radialSegments);
}

/** Färbt jede Ecke: colorAt(x, y, z) liefert eine Farbe. Das Fell-Material mischt sie mit seiner Struktur. */
function paint(geometry, colorAt) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    colorAt(position.getX(i), position.getY(i), position.getZ(i)).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Rumpf vom Gesäß bis zum Hals, als Querschnitte entlang +Z (Drehpunkt im Becken):
// [z, Mitte y, halbe Breite, Höhe nach oben, Höhe nach unten]. Der Bauch hängt, die Brust ist am breitesten.
const TORSO_SECTIONS = [
  [-0.42, 0.02, 0, 0, 0], // Gesäß (geschlossen)
  [-0.36, 0.02, 0.2, 0.2, 0.18],
  [-0.2, 0.03, 0.31, 0.3, 0.29], // Hüften
  [0.05, 0.02, 0.36, 0.33, 0.34],
  [0.35, 0, 0.4, 0.34, 0.4], // Bauch
  [0.62, 0.02, 0.47, 0.37, 0.42],
  [0.85, 0.04, 0.53, 0.41, 0.4], // Brustkorb
  [1.02, 0.08, 0.5, 0.41, 0.32], // Schultern
  [1.16, 0.06, 0.38, 0.33, 0.24],
  [1.26, 0.03, 0.2, 0.18, 0.14],
  [1.3, 0.03, 0, 0, 0], // Hals (geschlossen, steckt im Kopf)
];

/** Rumpf: ein glatter Körper aus den Querschnitten, dazu Nackenbuckel und Schultern. Silberner Sattel auf dem Rücken. */
function torsoGeometry() {
  const geometry = mergeGeometries([
    loftGeometry(TORSO_SECTIONS),
    ellipsoid(0.36, 0.17, 0.28, 0, 0.33, 0.95), // Nackenbuckel zwischen den Schultern
    ellipsoid(0.23, 0.25, 0.25, SHOULDER.x, 0.04, 0.96), // Schultern
    ellipsoid(0.23, 0.25, 0.25, -SHOULDER.x, 0.04, 0.96),
  ]);
  // Silberner Sattel: oben auf dem unteren Rücken, nicht auf den Schultern und nicht an den Flanken
  const color = new THREE.Color();
  return paint(geometry, (x, y, z) => {
    const saddle = smoothstep(0.14, 0.34, y) * smoothstep(-0.3, 0.0, z) * (1 - smoothstep(0.45, 0.75, z)) * (1 - smoothstep(0.16, 0.34, Math.abs(x)));
    return color.copy(FUR).lerp(SILVER, saddle * 0.8);
  });
}

/**
 * Glatter Körper entlang +Z aus Querschnitten [z, Mitte y, halbe Breite, Höhe oben, Höhe unten]. Zwischen
 * den Querschnitten wird weich übergeblendet (Catmull-Rom), so entstehen keine Kanten und Knicke.
 */
function loftGeometry(sections, steps = 4, radial = 28) {
  const rings = [];
  for (let i = 0; i < sections.length - 1; i++) {
    for (let s = 0; s < steps; s++) rings.push(catmullRom(sections, i, s / steps));
  }
  rings.push(sections[sections.length - 1]);
  const positions = [];
  const uvs = [];
  const indices = [];
  rings.forEach(([z, cy, rx, top, bottom], i) => {
    for (let j = 0; j <= radial; j++) {
      const a = -Math.PI / 2 + (j / radial) * Math.PI * 2; // die Naht liegt unten am Bauch
      const s = Math.sin(a);
      positions.push(Math.cos(a) * Math.max(rx, 0), cy + s * Math.max(s > 0 ? top : bottom, 0), z);
      uvs.push(j / radial, i / (rings.length - 1));
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const c = a + radial + 1;
      indices.push(a, a + 1, c, a + 1, c + 1, c); // so zeigen die Flächen nach außen
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Naht unsichtbar machen: Anfang und Ende jedes Rings bekommen dieselbe Richtung; die Enden zeigen nach vorn bzw. hinten
  const normal = geometry.attributes.normal;
  const n = new THREE.Vector3();
  for (let i = 0; i < rings.length; i++) {
    const first = i * (radial + 1);
    const last = first + radial;
    if (i === 0 || i === rings.length - 1) {
      n.set(0, 0, i === 0 ? -1 : 1);
    } else {
      n.set(normal.getX(first) + normal.getX(last), normal.getY(first) + normal.getY(last), normal.getZ(first) + normal.getZ(last)).normalize();
    }
    for (let j = 0; j <= radial; j++) {
      if (i === 0 || i === rings.length - 1 || j === 0 || j === radial) normal.setXYZ(first + j, n.x, n.y, n.z);
    }
  }
  return geometry;
}

/** Weicher Übergang zwischen Querschnitt i und i + 1 (t = 0 … 1), jeder Wert für sich. */
function catmullRom(sections, i, t) {
  const p0 = sections[Math.max(i - 1, 0)];
  const p1 = sections[i];
  const p2 = sections[i + 1];
  const p3 = sections[Math.min(i + 2, sections.length - 1)];
  const t2 = t * t;
  const t3 = t2 * t;
  return p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t2 + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t3));
}

/** Kopf: Schädel mit Scheitelkamm (Fell), Gesicht, Überaugenwulst, Schnauze und Nase (Haut), Kiefer, Augen. */
function headGeometries() {
  const color = new THREE.Color();
  const fur = paint(
    mergeGeometries([
      ellipsoid(0.2, 0.22, 0.22, 0, 0.04, 0.16), // Schädel
      ellipsoid(0.06, 0.13, 0.18, 0, 0.2, 0.08), // Scheitelkamm
      ellipsoid(0.21, 0.14, 0.17, 0, -0.08, 0.2), // Wangen und Unterkiefer im Fell
    ]),
    (x, y) => color.copy(FUR).lerp(CROWN, smoothstep(0.1, 0.3, y) * 0.8),
  );
  const skin = mergeGeometries([
    ellipsoid(0.15, 0.15, 0.08, 0, -0.02, 0.33), // Gesicht
    ellipsoid(0.19, 0.055, 0.075, 0, 0.085, 0.36), // Überaugenwulst
    ellipsoid(0.14, 0.1, 0.11, 0, -0.1, 0.36), // Schnauze
    ellipsoid(0.07, 0.045, 0.035, 0, -0.04, 0.45), // Nase
  ]);
  const jaw = ellipsoid(0.13, 0.065, 0.12, 0, -0.05, 0.1); // um das Kiefergelenk
  const eyes = mergeGeometries([
    new THREE.SphereGeometry(0.024, 12, 8).translate(0.072, 0.035, 0.4),
    new THREE.SphereGeometry(0.024, 12, 8).translate(-0.072, 0.035, 0.4),
  ]);
  return { fur, skin, jaw, eyes };
}

// --- Materialien --------------------------------------------------------------------------------

let furTextures = null;

/**
 * Fellstruktur, kachelbar: viele kurze, fast senkrechte Striche in verschiedenen Helligkeiten. Daraus
 * ein Helligkeitsbild (map) und kleine Unebenheiten (normalMap), die im Licht der Lampe glänzen.
 */
function getFurTextures() {
  if (furTextures) return furTextures;
  const size = 256;
  const random = mulberry32(4711);
  const strands = drawnCanvas(size, size, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    ctx.lineCap = 'round';
    for (let i = 0; i < 4200; i++) {
      const x = random() * size;
      const y = random() * size;
      const length = 8 + random() * 20;
      const angle = (random() - 0.5) * 0.6;
      const shade = Math.floor(40 + random() * 175);
      ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.6)`;
      ctx.lineWidth = 0.7 + random() * 1.3;
      const dx = Math.sin(angle) * length;
      const dy = Math.cos(angle) * length;
      // nahtlos: Striche am Rand erscheinen auch auf der gegenüberliegenden Seite
      const edge = x < 32 || y < 32 || x > size - 32 || y > size - 32;
      const shifts = edge ? [-size, 0, size] : [0];
      for (const ox of shifts) {
        for (const oy of shifts) {
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.lineTo(x + ox + dx, y + oy + dy);
          ctx.stroke();
        }
      }
    }
  });
  const data = strands.getContext('2d').getImageData(0, 0, size, size).data;
  const height = (x, y) => data[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  const shade = pixelCanvas(size, (x, y) => {
    const v = (0.55 + 0.45 * height(x, y)) * 255;
    return [v, v, v];
  });
  const bump = 3;
  const normals = pixelCanvas(size, (x, y) => {
    const dx = (height(x + 1, y) - height(x - 1, y)) * bump;
    const dy = (height(x, y - 1) - height(x, y + 1)) * bump;
    const len = Math.hypot(dx, dy, 1);
    return [(-dx / len) * 127.5 + 127.5, (-dy / len) * 127.5 + 127.5, (1 / len) * 127.5 + 127.5];
  });
  const tiled = (canvas) => {
    const texture = canvasTexture(canvas, { repeat: true });
    texture.repeat.set(3, 2);
    return texture;
  };
  furTextures = { map: tiled(shade), normalMap: tiled(normals) };
  return furTextures;
}

function createMaterials() {
  const { map, normalMap } = getFurTextures();
  return {
    fur: new THREE.MeshStandardMaterial({
      vertexColors: true,
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.95,
      metalness: 0,
    }),
    skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.55, metalness: 0 }),
    eye: new THREE.MeshStandardMaterial({ color: '#1c0f08', roughness: 0.12, metalness: 0 }),
  };
}
