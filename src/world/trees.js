// Baummodelle aus Code: Fichte, Kiefer und toter Baum, jeweils in einer genauen Form (nah)
// und einer vereinfachten (fern). Alle Teile tragen Farben pro Eckpunkt, deshalb reicht ein
// gemeinsames Material für alle Bäume.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, mulberry32, noise2 } from '../core/math.js';

/** Bezugshöhe (Meter) für das Wiegen im Wind: Bis zu dieser Höhe nimmt die Bewegung zu. */
export const TREE_SWAY_HEIGHT = 18;

const COLORS = {
  barkSpruce: new THREE.Color('#3a2f27'),
  barkPine: new THREE.Color('#463d35'), // im bläulichen Mondlicht wirkt Rotbraun sonst rosa
  barkDead: new THREE.Color('#5d5852'),
  needlesInner: new THREE.Color('#0f1c13'),
  needles: new THREE.Color('#1f3622'),
  needlesTip: new THREE.Color('#34522f'),
  pineInner: new THREE.Color('#14231a'),
  pineOuter: new THREE.Color('#2e4a2c'),
};

const UP = new THREE.Vector3(0, 1, 0);

/** Alle Baumarten. trunkRadius: Stammdicke am Boden (Meter), für Zusammenstöße ab Phase 1. */
export function createTreeModels() {
  return [
    { name: 'Fichte', near: spruce(11, true), far: spruce(11, false), trunkRadius: 0.32 },
    { name: 'Fichte schmal', near: spruce(29, true, 0.8), far: spruce(29, false, 0.8), trunkRadius: 0.28 },
    { name: 'Kiefer', near: pine(7, true), far: pine(7, false), trunkRadius: 0.3 },
    { name: 'Toter Baum', near: deadTree(3, true), far: deadTree(3, false), trunkRadius: 0.3 },
  ];
}

// --- Baumarten ----------------------------------------------------------------------------

function spruce(seed, near, width = 1) {
  const random = mulberry32(seed);
  const height = 17;
  const crownBase = 2.2 + random() * 0.8;
  const crownRadius = (2.7 + random() * 0.6) * width;
  const lean = trunkLean(random, 0.5, height);
  const parts = [
    trunk({ height: height - 0.5, radiusBottom: 0.32, radiusTop: 0.04, segments: near ? 8 : 5, rows: near ? 4 : 2, color: COLORS.barkSpruce, lean }),
  ];
  // Astlagen von unten nach oben, nach oben immer schmaler; sie überlappen sich.
  const layers = near ? 12 : 5;
  const span = height - crownBase - 1.4;
  const layerHeight = Math.max(1.3, (span / layers) * 2.3);
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const y = crownBase + t * span;
    const radius = crownRadius * Math.pow(1 - t, 0.95) * (0.88 + random() * 0.24) + 0.3;
    parts.push(
      skirt({
        center: lean(y),
        y,
        radius,
        height: layerHeight,
        segments: near ? 14 : 7,
        droop: radius * 0.3,
        jag: near ? 0.32 : 0.12,
        twist: random() * Math.PI * 2,
        random,
        shade: t,
      }),
    );
  }
  parts.push(tip({ center: lean(height - 1.6), y: height - 1.6, height: 2.2, radius: 0.45, segments: near ? 7 : 5 }));
  return merge(parts);
}

// Nah- und Fernform ziehen dieselben Zufallszahlen in derselben Reihenfolge: So haben beide
// dieselbe Gestalt, und beim Wechsel springt nichts – fern fehlen nur Ecken und kleine Teile.

function pine(seed, near) {
  const random = mulberry32(seed);
  const height = 20;
  const lean = trunkLean(random, 1.4, height);
  const parts = [
    trunk({ height: height - 1, radiusBottom: 0.3, radiusTop: 0.08, segments: near ? 7 : 5, rows: near ? 4 : 2, color: COLORS.barkPine, lean }),
  ];
  // Die Krone sitzt nur im oberen Drittel: Nadelbüschel an kurzen Ästen, reihum verteilt
  // (wie Blätter an einem Stängel, damit keine zwei übereinander sitzen), oben ein flaches Dach.
  const clumps = 12;
  for (let i = 0; i < clumps; i++) {
    const t = i / (clumps - 1); // 0 = unten, 1 = oben
    const y = lerp(height * 0.64, height - 1.4, t) + (random() - 0.5) * 1.2;
    const angle = i * 2.4 + random() * 0.7;
    const reach = (1 - 0.7 * t) * (2 + random() * 1.3) + 0.3;
    const [ox, oz] = lean(y);
    const cx = ox + Math.cos(angle) * reach;
    const cz = oz + Math.sin(angle) * reach;
    const size = (1.45 - 0.4 * t) * (0.8 + random() * 0.4);
    const flat = 0.38 + random() * 0.14;
    const depth = 0.8 + random() * 0.4;
    if (near && reach > 0.8) {
      parts.push(branch({ from: [ox, y - 0.8, oz], to: [cx, y - 0.1, cz], radius: 0.09, segments: 4, color: COLORS.barkPine }));
    }
    parts.push(clump({ x: cx, y, z: cz, rx: size, ry: size * flat, rz: size * depth, near, random }));
  }
  const [tx, tz] = lean(height - 0.9);
  parts.push(clump({ x: tx, y: height - 0.9, z: tz, rx: 1.3, ry: 0.55, rz: 1.2, near, random }));
  return merge(parts);
}

function deadTree(seed, near) {
  const random = mulberry32(seed);
  const height = 13;
  const lean = trunkLean(random, 1.2, height);
  const parts = [
    trunk({ height, radiusBottom: 0.3, radiusTop: 0.1, segments: near ? 7 : 5, rows: near ? 4 : 2, color: COLORS.barkDead, lean }),
  ];
  // Kahle Äste, die schräg nach oben ragen, teils mit Seitenzweig (den nur die Nahform zeigt).
  const count = 8;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = lerp(height * 0.3, height * 0.93, t) + (random() - 0.5) * 0.6;
    const [ox, oz] = lean(y);
    const angle = random() * Math.PI * 2;
    const length = (1.4 + random() * 2.2) * (1 - t * 0.45);
    const dir = new THREE.Vector3(Math.cos(angle), 0.35 + random() * 0.7, Math.sin(angle)).normalize();
    const from = [ox, y, oz];
    const to = [ox + dir.x * length, y + dir.y * length, oz + dir.z * length];
    const radius = 0.1 * (1 - t * 0.5);
    parts.push(branch({ from, to, radius, segments: near ? 5 : 3, color: COLORS.barkDead }));

    const twig = random() < 0.7;
    const k = 0.55 + random() * 0.25;
    const side = angle + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6);
    const d = new THREE.Vector3(Math.cos(side), 0.5 + random() * 0.6, Math.sin(side)).normalize();
    const l = length * (0.35 + random() * 0.25);
    if (near && twig) {
      const mid = [lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k)];
      parts.push(branch({ from: mid, to: [mid[0] + d.x * l, mid[1] + d.y * l, mid[2] + d.z * l], radius: radius * 0.5, segments: 4, color: COLORS.barkDead }));
    }
  }
  return merge(parts);
}

// --- Bauteile -----------------------------------------------------------------------------

/** Leichte Krümmung des Stamms: liefert zu einer Höhe y den seitlichen Versatz [x, z]. */
function trunkLean(random, amount, height) {
  const bx = (random() - 0.5) * amount;
  const bz = (random() - 0.5) * amount;
  return (y) => {
    const t = y / height;
    return [bx * t * t, bz * t * t];
  };
}

function trunk({ height, radiusBottom, radiusTop, segments, rows, color, lean }) {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, rows, true);
  geometry.deleteAttribute('uv');
  geometry.translate(0, height / 2, 0);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [ox, oz] = lean(pos.getY(i));
    pos.setX(i, pos.getX(i) + ox);
    pos.setZ(i, pos.getZ(i) + oz);
  }
  // Unten dunkler (Erde, Moos), nach oben heller.
  return paint(geometry, (c, x, y) => c.copy(color).multiplyScalar(0.6 + 0.4 * clamp(y / 4, 0, 1)));
}

/**
 * Eine Astlage der Fichte: ein flacher, gezackter Kegelmantel aus drei Ringen –
 * am Stamm (oben), Mitte der Äste und Zweigspitzen (außen, hängen etwas herab).
 */
function skirt({ center, y, radius, height, segments, droop, jag, twist, random, shade }) {
  const [cx, cz] = center;
  const rings = [
    { r: 0.12, dy: height, tone: 0 },
    { r: radius * 0.55, dy: height * 0.42, tone: 0.5 },
    { r: radius, dy: -droop, tone: 1 },
  ];
  const positions = [];
  const tones = [];
  for (const ring of rings) {
    for (let k = 0; k < segments; k++) {
      const a = twist + (k / segments) * Math.PI * 2;
      let r = ring.r;
      let yy = y + ring.dy;
      if (ring.tone === 1) {
        r *= (k % 2 ? 1 - jag : 1) * (0.85 + random() * 0.3); // Zweigspitzen abwechselnd lang und kurz
        yy += (random() - 0.5) * droop * 0.6;
      } else if (ring.tone === 0.5) {
        r *= 0.9 + random() * 0.2;
      }
      positions.push(cx + Math.cos(a) * r, yy, cz + Math.sin(a) * r);
      tones.push(ring.tone);
    }
  }
  const index = [];
  for (let j = 0; j < 2; j++) {
    for (let k = 0; k < segments; k++) {
      const a = j * segments + k;
      const b = j * segments + ((k + 1) % segments);
      index.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Normalen nach außen und leicht nach oben biegen: wirkt wie eine weiche, dichte Krone.
  bendNormals(geometry, (x, yy, z, out) => out.set(x - cx, 0.5 * Math.hypot(x - cx, z - cz), z - cz), 0.5);
  return paint(geometry, (c, x, yy, z, i) => {
    const tone = tones[i];
    c.copy(COLORS.needlesInner).lerp(COLORS.needles, Math.min(1, tone * 1.6)).lerp(COLORS.needlesTip, tone * tone * 0.5);
    c.multiplyScalar(0.7 + 0.4 * shade); // untere Lagen dunkler
  });
}

function tip({ center, y, height, radius, segments }) {
  const geometry = new THREE.ConeGeometry(radius, height, segments, 1, true);
  geometry.deleteAttribute('uv');
  geometry.translate(center[0], y + height / 2, center[1]);
  return paint(geometry, (c) => c.copy(COLORS.needles));
}

/** Nadelbüschel der Kiefer: eine verbeulte, abgeflachte Kugel mit zackigem Rand. */
function clump({ x, y, z, rx, ry, rz, near, random }) {
  let geometry = new THREE.SphereGeometry(1, near ? 9 : 6, near ? 6 : 4);
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  geometry = mergeVertices(geometry); // Nahtstellen der Kugel verschmelzen, damit sie weich schattiert wird
  const pos = geometry.attributes.position;
  const offset = random() * 100;
  // Eigener Zufall für die Zacken: Nah- und Fernform haben verschieden viele Ecken,
  // der gemeinsame Zufall der Baumform soll davon unberührt bleiben.
  const jitter = mulberry32(Math.floor(offset * 1000));
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const edge = 1 - Math.abs(py); // am Rand (Äquator) stehen die Nadeln am weitesten ab
    const bump = 0.78 + 0.4 * (noise2(px * 1.9 + offset, pz * 1.9 + py * 1.3, 17) * 0.5 + 0.5) + edge * (jitter() - 0.5) * 0.55;
    pos.setXYZ(i, x + px * rx * bump, y + py * ry * bump, z + pz * rz * bump);
  }
  geometry.computeVertexNormals();
  bendNormals(geometry, (px, py, pz, out) => out.set(px - x, py - (y - ry * 0.3), pz - z), 0.55);
  return paint(geometry, (c, px, py) => c.copy(COLORS.pineInner).lerp(COLORS.pineOuter, clamp((py - (y - ry)) / (2 * ry), 0, 1)));
}

function branch({ from, to, radius, segments, color }) {
  const start = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(start);
  const length = dir.length();
  dir.normalize();
  const geometry = new THREE.CylinderGeometry(radius * 0.4, radius, length, segments, 1, true);
  geometry.deleteAttribute('uv');
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
  geometry.translate(start.x, start.y, start.z);
  return paint(geometry, (c) => c.copy(color));
}

// --- Hilfen -------------------------------------------------------------------------------

/** Setzt Farben pro Eckpunkt: colorAt(farbe, x, y, z, index) füllt die übergebene Farbe. */
function paint(geometry, colorAt) {
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorAt(color, pos.getX(i), pos.getY(i), pos.getZ(i), i);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Biegt die Normalen zu einer Richtung hin, die direction(x, y, z, out) in out schreibt. */
function bendNormals(geometry, direction, amount) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const n = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    direction(pos.getX(i), pos.getY(i), pos.getZ(i), d);
    if (d.lengthSq() < 1e-8) continue;
    n.fromBufferAttribute(nor, i).lerp(d.normalize(), amount).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
}

function merge(parts) {
  const geometry = mergeGeometries(parts);
  if (!geometry) throw new Error('Baummodell konnte nicht zusammengesetzt werden');
  for (const part of parts) part.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}
