// Gelände: Höhenfeld aus Rauschen, eingefärbt nach Moos, Gras, Laub, Erde und Fels. Dieselbe Mischung
// sagt auch, auf welchem Untergrund man steht – so klingen die Schritte, wie der Boden aussieht.
import * as THREE from 'three';
import { clamp, fbm2, lerp, noise2, smoothstep } from '../core/math.js';
import { canvasTexture, pixelCanvas } from '../core/textures.js';

const PALETTE = {
  moss: new THREE.Color('#3d5530'),
  grass: new THREE.Color('#6a6438'), // trockenes Gras
  litter: new THREE.Color('#4a3424'), // altes Laub und Nadeln
  soil: new THREE.Color('#4f3c2b'),
  rock: new THREE.Color('#6b6d68'),
};

const DETAIL_TILE = 4; // Meter, nach denen sich die Bodenstruktur wiederholt

export class Terrain {
  constructor({ size = 320, segments = 200, seed = 1337, maxAnisotropy = 1 } = {}) {
    this.size = size;
    this.seed = seed;
    this.spawnHeight = this.rawHeight(0, 0);
    this.mesh = this.buildMesh(segments, maxAnisotropy);
  }

  /** Geländehöhe in Metern an der Stelle (x, z). */
  heightAt(x, z) {
    // Rund um den Startpunkt eingeebnet: eine kleine Lichtung.
    const blend = smoothstep(3, 24, Math.hypot(x, z));
    return lerp(this.spawnHeight, this.rawHeight(x, z), blend);
  }

  /** Steigung an der Stelle (x, z): 0 = flach, 1 = 45°, 2 ≈ 63°. */
  slopeAt(x, z) {
    const e = 0.75;
    const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  /**
   * Anteile der Bodenschichten an der Stelle (x, z), je 0 … 1: Gras-Flecken, Laub, Erde an Hängen und
   * Fels an steilen Stellen; darunter liegt überall Moos. slope: 1 − Höhe der Flächennormalen (0 = flach).
   */
  groundLayers(x, z, slope) {
    const s = this.seed;
    const patches = fbm2(x * 0.025, z * 0.025, 3, s + 50) * 0.5 + 0.5;
    const litter = noise2(x * 0.09, z * 0.09, s + 60) * 0.5 + 0.5;
    return {
      grass: smoothstep(0.45, 0.72, patches),
      litter: smoothstep(0.5, 0.85, litter) * 0.65,
      soil: smoothstep(0.06, 0.18, slope) * 0.7,
      rock: smoothstep(0.2, 0.36, slope),
    };
  }

  /** Untergrund an der Stelle (x, z): 'moss', 'grass', 'litter', 'soil' oder 'rock' – was dort überwiegt. */
  surfaceAt(x, z) {
    const gradient = this.slopeAt(x, z);
    const layer = this.groundLayers(x, z, 1 - 1 / Math.sqrt(1 + gradient * gradient));
    // Die Schichten liegen übereinander wie beim Färben: Jede verdeckt einen Teil der darunterliegenden.
    const rock = layer.rock;
    const soil = layer.soil * (1 - rock);
    const rest = 1 - rock - soil;
    const litter = layer.litter * rest;
    const grass = layer.grass * (rest - litter);
    const shares = { rock, soil, litter, grass, moss: rest - litter - grass };
    let best = 'moss';
    for (const name in shares) if (shares[name] > shares[best]) best = name;
    return best;
  }

  rawHeight(x, z) {
    const s = this.seed;
    let h = fbm2(x * 0.006, z * 0.006, 4, s) * 16; // große, sanfte Hügel
    h += fbm2(x * 0.03, z * 0.03, 3, s + 17) * 2.2; // Wellen und Senken
    h += noise2(x * 0.2, z * 0.2, s + 31) * 0.22; // kleine Unebenheiten
    h += 5 * (1 - smoothstep(0, 70, Math.hypot(x, z))); // der Startpunkt liegt auf einer Anhöhe
    return h;
  }

  buildMesh(segments, maxAnisotropy) {
    const geometry = new THREE.PlaneGeometry(this.size, this.size, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.heightAt(pos.getX(i), pos.getZ(i)));
    geometry.computeVertexNormals();

    const normals = geometry.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();
    const s = this.seed;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const slope = 1 - normals.getY(i); // 0 = flach, größer = steiler
      const layer = this.groundLayers(x, z, slope);
      color.copy(PALETTE.moss).lerp(PALETTE.grass, layer.grass);
      color.lerp(PALETTE.litter, layer.litter);
      color.lerp(PALETTE.soil, layer.soil);
      color.lerp(PALETTE.rock, layer.rock);
      const shade = 0.9 + noise2(x * 0.5, z * 0.5, s + 70) * 0.1; // leichte Helligkeitsschwankung
      colors[i * 3] = color.r * shade;
      colors[i * 3 + 1] = color.g * shade;
      colors[i * 3 + 2] = color.b * shade;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const { map, normalMap } = createGroundDetail(s + 90);
    for (const texture of [map, normalMap]) {
      texture.anisotropy = Math.min(8, maxAnisotropy);
      texture.repeat.set(this.size / DETAIL_TILE, this.size / DETAIL_TILE);
    }

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 1,
      metalness: 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Gelände';
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }
}

// Kachelbare Bodenstruktur aus einem kleinen Höhenfeld:
// map = Helligkeitsfaktor (Flecken, Körnung), normalMap = kleine Unebenheiten, die das Mondlicht einfangen.
function createGroundDetail(seed) {
  const size = 256;
  const period = 4; // Rauschzellen pro Kachel (bei 4 m Kachel: etwa 1 m große Flecken)
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * period;
      const v = (y / size) * period;
      const clumps = fbm2(u, v, 4, seed, period); // Flecken und Erdklumpen
      const grit = noise2(u * 10, v * 10, seed + 7, period * 10); // feine Körnung
      heights[y * size + x] = clumps * 0.75 + grit * 0.25;
    }
  }
  const at = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];

  const shade = pixelCanvas(size, (x, y) => {
    const value = clamp(0.78 + at(x, y) * 0.35, 0, 1) * 255;
    return [value, value, value];
  });
  const bump = 2.5; // Stärke der Unebenheiten
  const normals = pixelCanvas(size, (x, y) => {
    // Steigung aus den Nachbarpunkten; Bildzeilen laufen nach unten, die Textur-V-Achse nach oben.
    const dx = (at(x + 1, y) - at(x - 1, y)) * bump;
    const dy = (at(x, y - 1) - at(x, y + 1)) * bump;
    const len = Math.hypot(dx, dy, 1);
    return [(-dx / len) * 127.5 + 127.5, (-dy / len) * 127.5 + 127.5, (1 / len) * 127.5 + 127.5];
  });

  return { map: canvasTexture(shade, { repeat: true }), normalMap: canvasTexture(normals, { repeat: true }) };
}
