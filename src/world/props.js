// Requisiten aus Code: Holzkiste mit Klappdeckel, Batterien, Baumstumpf und Sturmlaterne.
// Nur Modelle – was man mit ihnen tun kann, steht in game/interactables.js.
// Maße in Metern; jedes Modell steht mit der Unterseite auf y = 0, die Vorderseite zeigt nach +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, fbm2, mulberry32, noise2 } from '../core/math.js';
import { canvasTexture, pixelCanvas } from '../core/textures.js';

export const CRATE = { width: 0.8, height: 0.5, depth: 0.55, wall: 0.03 };
export const STUMP_HEIGHT = 0.46;
export const LANTERN_FLAME_Y = 0.13; // Höhe der Flamme über dem Boden der Laterne

let woodTexture = null;
let ringTexture = null;

/** Bretter mit Maserung und dunklen Fugen, kachelbar. */
function getWoodTexture() {
  if (!woodTexture) {
    const size = 128;
    const planks = 3;
    const canvas = pixelCanvas(size, (x, y) => {
      const u = x / size;
      const v = y / size;
      const plank = Math.floor(v * planks);
      const inPlank = v * planks - plank;
      // Maserung: lang gezogenes Rauschen entlang der Bretter, jedes Brett etwas anders
      const grain = fbm2(u * 3, inPlank * 14 + plank * 7.3, 4, 800 + plank, 3) * 0.5 + 0.5;
      const knot = Math.max(0, 1 - Math.hypot((u - 0.3 - plank * 0.21) * 7, (inPlank - 0.5) * 3)); // Astloch
      const shade = 0.72 + 0.28 * grain - 0.35 * knot ** 2 + (plank % 2) * 0.05;
      const gap = inPlank < 0.04 || inPlank > 0.96 ? 0.35 : 1; // Fuge zwischen zwei Brettern
      const k = clamp(shade * gap, 0, 1);
      return [118 * k, 92 * k, 64 * k];
    });
    woodTexture = canvasTexture(canvas, { repeat: true, color: true });
  }
  return woodTexture;
}

/** Schnittfläche eines Stumpfs: Jahresringe, zur Rinde hin dunkler, mit Rissen. */
function getRingTexture() {
  if (!ringTexture) {
    const size = 128;
    const canvas = pixelCanvas(size, (x, y) => {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const wobble = noise2(dx * 6, dy * 6, 911) * 0.04;
      const rings = 0.5 + 0.5 * Math.sin((r + wobble) * 70);
      const crack = Math.abs(noise2(Math.atan2(dy, dx) * 3, 0.5, 917)) < 0.04 && r > 0.25 ? 0.5 : 1;
      const k = (0.55 + 0.25 * rings) * (1 - 0.45 * clamp((r - 0.82) * 6, 0, 1)) * crack;
      return [150 * k, 118 * k, 82 * k];
    });
    ringTexture = canvasTexture(canvas, { color: true });
  }
  return ringTexture;
}

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function box(w, h, d, x, y, z) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/**
 * Holzkiste mit Deckel. lid: Gelenk am hinteren Rand – rotation.x von 0 (zu) bis OPEN_ANGLE (offen).
 * inside: Höhe des Kistenbodens innen, darauf liegt der Inhalt.
 */
export function createCrate() {
  const { width: w, height: h, depth: d, wall: t } = CRATE;
  const wood = new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.92, metalness: 0 });
  const metal = new THREE.MeshStandardMaterial({ color: '#2b2a28', roughness: 0.55, metalness: 0.7 });

  const group = new THREE.Group();
  group.name = 'Kiste';
  const body = mergeGeometries([
    box(w, t, d, 0, t / 2, 0), // Boden
    box(w, h - t, t, 0, (h + t) / 2, d / 2 - t / 2), // vorn
    box(w, h - t, t, 0, (h + t) / 2, -d / 2 + t / 2), // hinten
    box(t, h - t, d - 2 * t, -w / 2 + t / 2, (h + t) / 2, 0), // links
    box(t, h - t, d - 2 * t, w / 2 - t / 2, (h + t) / 2, 0), // rechts
  ]);
  group.add(shadowed(new THREE.Mesh(body, wood)));

  // Eisenbeschläge an den senkrechten Kanten und ein Riegel vorn
  const bands = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) bands.push(box(0.05, h, 0.05, sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02)));
  }
  bands.push(box(0.06, 0.08, 0.015, 0, h - 0.06, d / 2 + 0.006));
  group.add(shadowed(new THREE.Mesh(mergeGeometries(bands), metal)));

  // Deckel: dreht sich um die hintere obere Kante
  const lid = new THREE.Group();
  lid.position.set(0, h, -d / 2);
  const lidGeometry = mergeGeometries([
    box(w + 0.02, 0.035, d + 0.02, 0, 0.0175, d / 2),
    box(w - 0.1, 0.02, 0.05, 0, 0.045, d * 0.25), // Querleisten oben
    box(w - 0.1, 0.02, 0.05, 0, 0.045, d * 0.75),
  ]);
  lid.add(shadowed(new THREE.Mesh(lidGeometry, wood)));
  const latch = new THREE.Mesh(box(0.06, 0.05, 0.012, 0, 0.0, d + 0.016), metal); // Lasche des Riegels
  lid.add(shadowed(latch));
  group.add(lid);

  return { group, lid, inside: t };
}

/** Vier Batterien (Monozellen) in einer flachen Pappschale. */
export function createBatteries() {
  const group = new THREE.Group();
  group.name = 'Batterien';
  const tray = new THREE.MeshStandardMaterial({ color: '#7a6a50', roughness: 1 });
  const shell = new THREE.MeshStandardMaterial({ color: '#202326', roughness: 0.45, metalness: 0.3 });
  const label = new THREE.MeshStandardMaterial({ color: '#b5562a', roughness: 0.5, metalness: 0.2 });
  const tip = new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.3, metalness: 0.9 });

  const radius = 0.017;
  const length = 0.06;
  const parts = { shell: [], label: [], tip: [] };
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * (radius * 2 + 0.002);
    const cell = (r, l, x) => new THREE.CylinderGeometry(r, r, l, 16).rotateZ(Math.PI / 2).translate(x, radius + 0.008, z);
    parts.shell.push(cell(radius, length, 0));
    parts.label.push(cell(radius + 0.0008, length * 0.45, 0.004));
    parts.tip.push(cell(radius * 0.35, 0.004, length / 2 + 0.002));
  }
  group.add(shadowed(new THREE.Mesh(box(0.085, 0.008, 0.16, 0, 0.004, 0), tray)));
  group.add(shadowed(new THREE.Mesh(mergeGeometries(parts.shell), shell)));
  group.add(new THREE.Mesh(mergeGeometries(parts.label), label));
  group.add(new THREE.Mesh(mergeGeometries(parts.tip), tip));
  return group;
}

/** Baumstumpf mit Rinde, ausgestelltem Fuß und Jahresringen oben. */
export function createStump(seed = 1) {
  const random = mulberry32(seed);
  const height = STUMP_HEIGHT;
  const geometry = new THREE.CylinderGeometry(0.27, 0.34, height, 18, 4);
  geometry.translate(0, height / 2, 0);
  const pos = geometry.attributes.position;
  const color = new Float32Array(pos.count * 3);
  const bark = new THREE.Color('#3d3228');
  const moss = new THREE.Color('#2f3d24');
  const c = new THREE.Color();
  const phase = random() * 10;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 1e-4 && y < height - 1e-4) {
      // Unregelmäßige Rinde und ein Fuß, der in die Wurzeln übergeht
      const angle = Math.atan2(z, x);
      const rough = 1 + 0.07 * noise2(angle * 2.2 + phase, y * 4, 921) + 0.16 * Math.max(0, 0.12 - y) / 0.12 * (0.6 + 0.4 * Math.sin(angle * 5 + phase));
      pos.setX(i, x * rough);
      pos.setZ(i, z * rough);
    }
    c.copy(bark).lerp(moss, clamp(0.6 - y * 2.5, 0, 0.6)).multiplyScalar(0.75 + 0.25 * clamp(y / height, 0, 1));
    color[i * 3] = c.r;
    color[i * 3 + 1] = c.g;
    color[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  // Gruppen der Zylinderform: 0 = Mantel, 1 = Deckel oben, 2 = Boden
  const sides = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const top = new THREE.MeshStandardMaterial({ map: getRingTexture(), roughness: 0.95, metalness: 0 });
  const mesh = shadowed(new THREE.Mesh(geometry, [sides, top, sides]));
  mesh.name = 'Baumstumpf';
  return mesh;
}

/**
 * Sturmlaterne: Tank, Glaszylinder mit Schutzbügeln, Haube und Henkel.
 * glass und flame zeigen, ob sie brennt: glass.material.emissiveIntensity, flame.visible und flame.scale.
 */
export function createLantern() {
  const group = new THREE.Group();
  group.name = 'Laterne';
  const paint = new THREE.MeshStandardMaterial({ color: '#5c211b', roughness: 0.55, metalness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: '#3a3936', roughness: 0.45, metalness: 0.8 });

  const tank = mergeGeometries([
    new THREE.CylinderGeometry(0.068, 0.075, 0.055, 20).translate(0, 0.0275, 0),
    new THREE.CylinderGeometry(0.045, 0.068, 0.02, 20).translate(0, 0.065, 0),
    new THREE.CylinderGeometry(0.05, 0.065, 0.035, 20).translate(0, 0.225, 0), // Haube
    new THREE.CylinderGeometry(0.016, 0.022, 0.03, 12).translate(0, 0.255, 0), // Kamin
  ]);
  group.add(shadowed(new THREE.Mesh(tank, paint)));

  const wires = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    wires.push(new THREE.CylinderGeometry(0.0035, 0.0035, 0.135, 6).translate(Math.cos(a) * 0.058, 0.142, Math.sin(a) * 0.058));
  }
  // Henkel: halber Ring über der Haube
  wires.push(new THREE.TorusGeometry(0.07, 0.004, 6, 20, Math.PI).translate(0, 0.25, 0));
  group.add(shadowed(new THREE.Mesh(mergeGeometries(wires), steel)));

  // Glas: bauchiger Zylinder, leuchtet, wenn die Laterne brennt
  const profile = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    profile.push(new THREE.Vector2(0.038 + 0.014 * Math.sin(t * Math.PI), 0.075 + t * 0.135));
  }
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 20),
    new THREE.MeshStandardMaterial({
      color: '#c9b48a',
      emissive: '#ff9a40',
      emissiveIntensity: 0,
      roughness: 0.15,
      metalness: 0,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.renderOrder = 2;
  group.add(glass);

  // Flamme: heller Tropfen; Farbwerte über 1 lassen sie über das Leuchten (Bloom) strahlen
  const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), transparent: true, opacity: 0.9, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8).scale(1, 2.4, 1), flameMaterial);
  flame.position.y = LANTERN_FLAME_Y;
  flame.renderOrder = 3;
  group.add(flame);

  return { group, glass, flame };
}
