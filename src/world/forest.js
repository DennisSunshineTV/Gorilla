// Wald: verteilt Bäume, Felsen, Farne und Gras über das Gelände und zeichnet sie als Instanzen
// (ein Modell, viele Kopien – das schont die Grafikkarte). Bäume in der Nähe erscheinen in der
// genauen Form, weiter weg vereinfacht, hinter dem Nebel gar nicht. Farne und Gras gibt es nur
// rund um die Kamera; am Rand ihres Bereichs wachsen sie sanft ein.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, fbm2, mulberry32, noise2, smoothstep } from '../core/math.js';
import { canvasTexture, drawnCanvas } from '../core/textures.js';
import { createTreeModels, TREE_SWAY_HEIGHT } from './trees.js';
import { applyWind, windDepthMaterial } from './wind.js';

// Sichtweiten je Grafikstufe (Meter). Zusätzlich begrenzt der Nebel, wie weit Bäume gezeichnet werden.
const DETAIL = {
  niedrig: { treeRange: 110, nearRange: 22, groundRange: 18 },
  mittel: { treeRange: 170, nearRange: 38, groundRange: 30 },
  hoch: { treeRange: 230, nearRange: 55, groundRange: 38 },
  ultra: { treeRange: 320, nearRange: 75, groundRange: 46 },
};

const CLEARING = 14; // Radius der baumfreien Lichtung am Startpunkt (Meter)
const CLEARING_EDGE = 14; // so breit ist der Waldrand, in dem die Bäume dichter werden
const OPENING_LENGTH = 22; // so viel weiter reicht die Lichtung als Wiese in Richtung Mond
const TREE_CELL = 3.6; // Rasterweite der Baumverteilung: höchstens ein Baum pro Feld
const ROCK_CELL = 9;
const GROUND_CELL = 1;
const GRID = 8; // Suchzellen für Farne und Gras
const PLANT_REACH = [0.94, 0.5]; // so weit reichen Farne (0) und Gras (1) bei Größe 1 zur Seite (Meter)
const UPDATE_DISTANCE = 2; // neu einteilen, wenn sich die Kamera so weit bewegt hat
const TREE_SWAY = { height: TREE_SWAY_HEIGHT, bend: 0.35, flutter: 0.04 };
const FERN_COVER = { radius: 1.2, full: 1 }; // Farne in diesem Umkreis verdecken; ab dieser Summe gilt es als dicht

const ROCK_COLOR = new THREE.Color('#5f605b');
const MOSS_COLOR = new THREE.Color('#3b4a2e');

export class Forest {
  /** opening: Richtung { x, z } (Länge 1), in die sich die Lichtung zu einer Wiese öffnet. */
  constructor({ terrain, wind, seed, opening = null }) {
    this.terrain = terrain;
    this.wind = wind;
    this.seed = seed;
    this.opening = opening;
    this.half = terrain.size / 2;
    this.group = new THREE.Group();
    this.group.name = 'Wald';
    this.detail = DETAIL.mittel;
    this.colliders = []; // Stämme und große Felsen als Kreise { x, z, r } – Felsen mit Höhe h über dem Boden
    this.stats = { trees: 0, near: 0, far: 0, ground: 0, rocks: 0 };
    this.lastX = Infinity;
    this.lastZ = Infinity;
    this.lastRange = -1;
    this.dirty = true;

    const rocks = this.placeRocks();
    this.buildRocks(rocks);
    this.buildTrees(this.placeTrees(rocks));
    this.buildGround();
  }

  setQuality(name) {
    this.detail = DETAIL[name] ?? DETAIL.mittel;
    this.dirty = true;
  }

  /** Jedes Bild aufrufen; teilt Bäume und Pflanzen nur neu ein, wenn sich etwas geändert hat. */
  update(position, fogDensity) {
    // Ab dieser Entfernung verschluckt der Nebel (über 98 %) alles – dahinter muss nichts gezeichnet werden.
    const fogRange = fogDensity > 0 ? 2.05 / fogDensity : Infinity;
    const range = Math.min(this.detail.treeRange, fogRange);
    const dx = position.x - this.lastX;
    const dz = position.z - this.lastZ;
    if (!this.dirty && dx * dx + dz * dz < UPDATE_DISTANCE * UPDATE_DISTANCE && Math.abs(range - this.lastRange) < 1) return;
    this.dirty = false;
    this.lastX = position.x;
    this.lastZ = position.z;
    this.lastRange = range;
    this.updateTrees(position.x, position.z, range);
    this.updateGround(position.x, position.z);
  }

  /** Wie dicht der Wald an der Stelle ist: 0 = offen (Lichtung, Wiese), 1 = dichter Wald. */
  forestDensity(x, z) {
    const distance = Math.hypot(x, z);
    let clearing = CLEARING;
    if (this.opening && distance > 0) {
      const along = (x * this.opening.x + z * this.opening.z) / distance; // 1 = genau in Richtung der Wiese
      clearing += OPENING_LENGTH * Math.max(0, along) ** 2;
    }
    const patches = smoothstep(-0.3, 0.35, fbm2(x * 0.012, z * 0.012, 3, this.seed + 510)); // dichte und lichte Stellen
    return (0.15 + 0.85 * patches) * smoothstep(clearing, clearing + CLEARING_EDGE, distance);
  }

  // --- Felsen ------------------------------------------------------------------------------

  placeRocks() {
    const random = mulberry32(this.seed + 400);
    const rocks = [];
    const cells = Math.floor(this.terrain.size / ROCK_CELL);
    for (let iz = 0; iz < cells; iz++) {
      for (let ix = 0; ix < cells; ix++) {
        const x = -this.half + (ix + 0.15 + random() * 0.7) * ROCK_CELL;
        const z = -this.half + (iz + 0.15 + random() * 0.7) * ROCK_CELL;
        const roll = random();
        const big = random() < 0.08;
        const sizeRoll = random();
        const variant = Math.floor(random() * 3);
        if (Math.hypot(x, z) < 5) continue;
        // Mehr Felsen an Hängen und in einzelnen Geröllfeldern
        const scree = smoothstep(0.1, 0.6, noise2(x * 0.02, z * 0.02, this.seed + 410));
        const chance = 0.08 + 0.35 * smoothstep(0.15, 0.6, this.terrain.slopeAt(x, z)) + 0.3 * scree;
        if (roll > chance) continue;
        const size = big ? 1.8 + sizeRoll * 1.4 : 0.35 + sizeRoll * sizeRoll * 1.4;
        rocks.push({ x, z, size, variant });
      }
    }
    return rocks;
  }

  buildRocks(rocks) {
    const random = mulberry32(this.seed + 420);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
    const models = [0, 1, 2].map((i) => rockGeometry(this.seed + 430 + i));
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const tint = new THREE.Color();
    models.forEach((geometry, variant) => {
      const list = rocks.filter((rock) => rock.variant === variant);
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((rock, k) => {
        euler.set((random() - 0.5) * 0.5, random() * Math.PI * 2, (random() - 0.5) * 0.5);
        scale.set(rock.size * (0.8 + random() * 0.4), rock.size * (0.6 + random() * 0.5), rock.size * (0.8 + random() * 0.4));
        // Am Hang tiefer einsinken lassen, damit die Talseite nicht über dem Boden schwebt.
        const sink = scale.y * 0.25 + this.terrain.slopeAt(rock.x, rock.z) * Math.max(scale.x, scale.z) * 0.8;
        position.set(rock.x, this.terrain.heightAt(rock.x, rock.z) - sink, rock.z);
        mesh.setMatrixAt(k, matrix.compose(position, rotation.setFromEuler(euler), scale));
        mesh.setColorAt(k, tint.setScalar(0.8 + random() * 0.35));
        // h: wie hoch er über den Boden ragt – über kleine Felsen hinweg kann man sehen
        if (rock.size > 0.6) this.colliders.push({ x: rock.x, z: rock.z, r: rock.size * 0.8, h: Math.max(0.2, scale.y * 0.95 - sink) });
      });
      mesh.name = 'Felsen';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    });
    this.stats.rocks = rocks.length;
  }

  // --- Bäume -------------------------------------------------------------------------------

  placeTrees(rocks) {
    const random = mulberry32(this.seed + 500);
    // Felsen grob nach 10-m-Zellen sortieren, damit Bäume nicht in Felsen wachsen.
    const rockCells = new Map();
    for (const rock of rocks) {
      const key = `${Math.floor(rock.x / 10)},${Math.floor(rock.z / 10)}`;
      if (!rockCells.has(key)) rockCells.set(key, []);
      rockCells.get(key).push(rock);
    }
    const blockedByRock = (x, z) => {
      const cx = Math.floor(x / 10);
      const cz = Math.floor(z / 10);
      for (let oz = -1; oz <= 1; oz++) {
        for (let ox = -1; ox <= 1; ox++) {
          for (const rock of rockCells.get(`${cx + ox},${cz + oz}`) ?? []) {
            if (Math.hypot(x - rock.x, z - rock.z) < rock.size + 0.6) return true;
          }
        }
      }
      return false;
    };

    const trees = [];
    const cells = Math.floor(this.terrain.size / TREE_CELL);
    for (let iz = 0; iz < cells; iz++) {
      for (let ix = 0; ix < cells; ix++) {
        // Immer gleich viele Zufallszahlen pro Feld: So bleibt der Wald gleich, auch wenn sich Regeln ändern.
        const x = -this.half + (ix + 0.1 + random() * 0.8) * TREE_CELL;
        const z = -this.half + (iz + 0.1 + random() * 0.8) * TREE_CELL;
        const r = Array.from({ length: 8 }, random);
        if (r[0] > 0.8 * this.forestDensity(x, z)) continue;
        if (this.terrain.slopeAt(x, z) > 0.8 || blockedByRock(x, z)) continue;
        // Meist Fichten; an trockenen Stellen mehr Kiefern; vereinzelt tote Bäume
        const dry = noise2(x * 0.008, z * 0.008, this.seed + 520) * 0.5 + 0.5;
        const pineShare = 0.15 + 0.3 * dry;
        let kind;
        if (r[1] < 0.07) kind = 3;
        else if (r[1] < 0.07 + pineShare) kind = 2;
        else kind = r[2] < 0.6 ? 0 : 1;
        trees.push({ x, z, kind, r });
      }
    }
    return trees;
  }

  buildTrees(trees) {
    const models = createTreeModels();
    const material = applyWind(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }),
      this.wind,
      TREE_SWAY,
    );
    const depthMaterial = windDepthMaterial(this.wind, TREE_SWAY);

    const count = trees.length;
    this.treeX = new Float32Array(count);
    this.treeZ = new Float32Array(count);
    this.treeKind = new Uint8Array(count);
    this.treeMatrix = new Float32Array(count * 16);
    this.treeColor = new Float32Array(count * 3);
    const perKind = models.map(() => 0);
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const sizes = [[0.7, 0.6], [0.75, 0.5], [0.8, 0.4], [0.75, 0.35]]; // je Art: kleinste Größe, Spanne

    trees.forEach((tree, i) => {
      const { x, z, kind, r } = tree;
      const model = models[kind];
      const height = sizes[kind][0] + sizes[kind][1] * r[3];
      const width = height * (0.85 + 0.3 * r[4]);
      // Am Hang etwas tiefer setzen, damit der Stamm nicht über dem Boden schwebt.
      const sink = 0.15 + this.terrain.slopeAt(x, z) * model.trunkRadius * width;
      position.set(x, this.terrain.heightAt(x, z) - sink, z);
      euler.set((r[5] - 0.5) * 0.06, r[6] * Math.PI * 2, (r[7] - 0.5) * 0.06); // leicht schief gewachsen
      matrix.compose(position, rotation.setFromEuler(euler), scale.set(width, height, width));
      matrix.toArray(this.treeMatrix, i * 16);
      const shade = 0.8 + 0.35 * r[3] * r[4];
      color.setRGB(shade * (0.94 + 0.1 * r[5]), shade, shade * (0.94 + 0.1 * r[7]));
      color.toArray(this.treeColor, i * 3);
      this.treeX[i] = x;
      this.treeZ[i] = z;
      this.treeKind[i] = kind;
      this.colliders.push({ x, z, r: model.trunkRadius * width });
      perKind[kind]++;
    });

    this.treeMeshes = models.map((model, kind) => ({
      near: this.instanced(model.near, material, perKind[kind], `${model.name} (nah)`, depthMaterial),
      far: this.instanced(model.far, material, perKind[kind], `${model.name} (fern)`, depthMaterial),
    }));
    this.stats.trees = count;
  }

  updateTrees(px, pz, range) {
    const near2 = this.detail.nearRange * this.detail.nearRange;
    const far2 = range * range;
    for (const pair of this.treeMeshes) {
      pair.near.count = 0;
      pair.far.count = 0;
    }
    for (let i = 0; i < this.treeX.length; i++) {
      const dx = this.treeX[i] - px;
      const dz = this.treeZ[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > far2) continue;
      const pair = this.treeMeshes[this.treeKind[i]];
      const mesh = d2 < near2 ? pair.near : pair.far;
      const n = mesh.count++;
      const matrices = mesh.instanceMatrix.array;
      for (let k = 0; k < 16; k++) matrices[n * 16 + k] = this.treeMatrix[i * 16 + k];
      const colors = mesh.instanceColor.array;
      for (let k = 0; k < 3; k++) colors[n * 3 + k] = this.treeColor[i * 3 + k];
    }
    this.stats.near = 0;
    this.stats.far = 0;
    for (const pair of this.treeMeshes) {
      markChanged(pair.near);
      markChanged(pair.far);
      this.stats.near += pair.near.count;
      this.stats.far += pair.far.count;
    }
  }

  // --- Farne und Gras ----------------------------------------------------------------------

  buildGround() {
    const random = mulberry32(this.seed + 600);
    const gridSize = Math.ceil(this.terrain.size / GRID);
    const grid = Array.from({ length: gridSize * gridSize }, () => []);
    const x = [];
    const y = [];
    const z = [];
    const turn = [];
    const size = [];
    const kind = [];
    const tint = [];
    const cells = Math.floor(this.terrain.size / GROUND_CELL);
    for (let iz = 0; iz < cells; iz++) {
      for (let ix = 0; ix < cells; ix++) {
        const px = -this.half + (ix + random()) * GROUND_CELL;
        const pz = -this.half + (iz + random()) * GROUND_CELL;
        const roll = random();
        const kindRoll = random();
        const turnRoll = random();
        const sizeRoll = random();
        const tintRoll = random();
        // Gras wächst vor allem im Offenen, Farne in Gruppen eher im Wald – jeweils mal dichter, mal lichter.
        const forest = this.forestDensity(px, pz);
        const fern = smoothstep(-0.1, 0.4, fbm2(px * 0.05, pz * 0.05, 2, this.seed + 610)) * (0.35 + 0.65 * forest);
        const grass = (0.35 + 0.65 * smoothstep(-0.2, 0.5, noise2(px * 0.03, pz * 0.03, this.seed + 620))) * (1 - 0.75 * forest);
        const chance = (0.12 + 0.7 * Math.max(fern, grass)) * smoothstep(1.5, 4, Math.hypot(px, pz));
        if (roll > chance) continue;
        const isFern = kindRoll < fern / (fern + grass);
        const index = x.length;
        x.push(px);
        z.push(pz);
        y.push(this.terrain.heightAt(px, pz) - 0.04);
        turn.push(turnRoll * Math.PI * 2);
        size.push(isFern ? 0.7 + sizeRoll * 0.6 : 0.6 + sizeRoll * 0.6);
        kind.push(isFern ? 0 : 1);
        tint.push(0.75 + tintRoll * 0.45);
        const gx = clamp(Math.floor((px + this.half) / GRID), 0, gridSize - 1);
        const gz = clamp(Math.floor((pz + this.half) / GRID), 0, gridSize - 1);
        grid[gz * gridSize + gx].push(index);
      }
    }
    this.ground = {
      x: Float32Array.from(x),
      y: Float32Array.from(y),
      z: Float32Array.from(z),
      turn: Float32Array.from(turn),
      size: Float32Array.from(size),
      kind: Uint8Array.from(kind),
      tint: Float32Array.from(tint),
      grid,
      gridSize,
    };

    const fernCount = kind.filter((k) => k === 0).length;
    const models = [createFernModel(), createGrassModel()];
    const sways = [
      { height: 0.9, bend: 0.06, flutter: 0.03 },
      { height: 0.6, bend: 0.08, flutter: 0.02 },
    ];
    const capacities = [fernCount, kind.length - fernCount];
    this.groundMeshes = models.map((model, k) => {
      const material = applyWind(
        new THREE.MeshStandardMaterial({ map: model.texture, alphaTest: 0.5, roughness: 1, metalness: 0 }),
        this.wind,
        sways[k],
      );
      const mesh = this.instanced(model.geometry, material, capacities[k], model.name);
      mesh.castShadow = false; // kleine Pflanzen werfen keine Schatten – spart Rechenzeit
      return mesh;
    });
  }

  /**
   * Entfernt Farne und Gras, die in den Kreis um (x, z) hineinragen würden – z. B. dort, wo eine Kiste
   * steht. Farne reichen weiter als Gras; mit den Spitzen dürfen sie den Rand etwas berühren.
   */
  clearGround(x, z, radius) {
    const g = this.ground;
    const outer = radius + PLANT_REACH[0] * 1.3; // der größte Farn
    const toCell = (v) => clamp(Math.floor((v + this.half) / GRID), 0, g.gridSize - 1);
    for (let cz = toCell(z - outer); cz <= toCell(z + outer); cz++) {
      for (let cx = toCell(x - outer); cx <= toCell(x + outer); cx++) {
        const k = cz * g.gridSize + cx;
        g.grid[k] = g.grid[k].filter((i) => Math.hypot(g.x[i] - x, g.z[i] - z) >= radius + PLANT_REACH[g.kind[i]] * g.size[i] * 0.75);
      }
    }
    this.dirty = true;
  }

  /**
   * Wie dicht Farne um (x, z) stehen: 0 = keine, 1 = mitten im dichten Farn. Nahe Farne zählen mehr, große
   * mehr als kleine; Gras ist zu niedrig, um jemanden zu verdecken. Für die Wahrnehmung des Gorillas.
   */
  coverAt(x, z) {
    const g = this.ground;
    const { radius, full } = FERN_COVER;
    const toCell = (v) => clamp(Math.floor((v + this.half) / GRID), 0, g.gridSize - 1);
    let sum = 0;
    for (let cz = toCell(z - radius); cz <= toCell(z + radius); cz++) {
      for (let cx = toCell(x - radius); cx <= toCell(x + radius); cx++) {
        for (const i of g.grid[cz * g.gridSize + cx]) {
          if (g.kind[i] !== 0) continue;
          const d = Math.hypot(g.x[i] - x, g.z[i] - z);
          if (d < radius) sum += g.size[i] * (1 - d / radius);
        }
      }
    }
    return Math.min(1, sum / full);
  }

  updateGround(px, pz) {
    const g = this.ground;
    const range = this.detail.groundRange;
    const fadeStart = range * 0.7;
    const range2 = range * range;
    for (const mesh of this.groundMeshes) mesh.count = 0;
    const toCell = (v) => clamp(Math.floor((v + this.half) / GRID), 0, g.gridSize - 1);
    const x0 = toCell(px - range);
    const x1 = toCell(px + range);
    const z0 = toCell(pz - range);
    const z1 = toCell(pz + range);
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const i of g.grid[cz * g.gridSize + cx]) {
          const dx = g.x[i] - px;
          const dz = g.z[i] - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 > range2) continue;
          // Am Rand des Bereichs kleiner werden lassen, damit Pflanzen nicht plötzlich auftauchen.
          const scale = g.size[i] * (1 - smoothstep(fadeStart, range, Math.sqrt(d2)));
          const mesh = this.groundMeshes[g.kind[i]];
          const n = mesh.count++;
          writeTurnScaleMatrix(mesh.instanceMatrix.array, n * 16, g.x[i], g.y[i], g.z[i], g.turn[i], scale);
          const colors = mesh.instanceColor.array;
          colors[n * 3] = g.tint[i];
          colors[n * 3 + 1] = g.tint[i];
          colors[n * 3 + 2] = g.tint[i] * 0.95;
        }
      }
    }
    this.stats.ground = 0;
    for (const mesh of this.groundMeshes) {
      markChanged(mesh);
      this.stats.ground += mesh.count;
    }
  }

  // --- Gemeinsames -------------------------------------------------------------------------

  /** Instanzen-Mesh, das jedes Mal neu gefüllt wird (Anzahl wechselt mit der Kameraposition). */
  instanced(geometry, material, capacity, name, depthMaterial = null) {
    const size = Math.max(1, capacity);
    const mesh = new THREE.InstancedMesh(geometry, material, size);
    mesh.name = name;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // die Instanzen liegen rund um die Kamera
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (depthMaterial) mesh.customDepthMaterial = depthMaterial;
    this.group.add(mesh);
    return mesh;
  }
}

/** Nur den belegten Teil der Instanzdaten zur Grafikkarte schicken. */
function markChanged(mesh) {
  if (mesh.count === 0) return;
  for (const [attribute, itemSize] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, mesh.count * itemSize);
    attribute.needsUpdate = true;
  }
}

/** Matrix für Drehung um die Hochachse, gleichmäßige Größe und Position (Spalten nacheinander). */
function writeTurnScaleMatrix(out, offset, x, y, z, angle, scale) {
  const c = Math.cos(angle) * scale;
  const s = Math.sin(angle) * scale;
  out[offset] = c;
  out[offset + 1] = 0;
  out[offset + 2] = -s;
  out[offset + 3] = 0;
  out[offset + 4] = 0;
  out[offset + 5] = scale;
  out[offset + 6] = 0;
  out[offset + 7] = 0;
  out[offset + 8] = s;
  out[offset + 9] = 0;
  out[offset + 10] = c;
  out[offset + 11] = 0;
  out[offset + 12] = x;
  out[offset + 13] = y;
  out[offset + 14] = z;
  out[offset + 15] = 1;
}

// --- Modelle für Felsen, Farne und Gras -------------------------------------------------

function rockGeometry(seed) {
  let geometry = new THREE.IcosahedronGeometry(1, 1);
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  geometry = mergeVertices(geometry);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.78 + 0.32 * (noise2(x * 1.6 + seed, (y + z) * 1.6, seed) * 0.5 + 0.5);
    pos.setXYZ(i, x * n, Math.max(y * n, -0.35), z * n); // unten abgeflacht
  }
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    // Oben bemoost, unten dunkler
    color.copy(ROCK_COLOR).lerp(MOSS_COLOR, smoothstep(0.35, 0.8, normal.getY(i)) * 0.75);
    color.multiplyScalar(0.75 + 0.25 * clamp(pos.getY(i) + 0.5, 0, 1));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Farn: sechs gebogene Wedel im Kreis, jeder eine Karte mit gezeichnetem Fiederblatt. */
function createFernModel() {
  const texture = canvasTexture(drawnCanvas(64, 128, drawFernFrond), { color: true });
  const builder = cardBuilder();
  const fronds = 6;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + (i % 2) * 0.35;
    const length = 0.7 + (i % 3) * 0.12;
    const out = [Math.cos(a), Math.sin(a)];
    const side = [-out[1], out[0]];
    const base = [0, 0.03, 0];
    const mid = [out[0] * length * 0.42, length * 0.6, out[1] * length * 0.42];
    const end = [out[0] * length, length * 0.45, out[1] * length]; // Spitze hängt etwas herab
    builder.card(base, mid, side, 0.07, 0.17, 0, 0.5);
    builder.card(mid, end, side, 0.17, 0.05, 0.5, 1);
  }
  return { name: 'Farne', geometry: builder.geometry(), texture };
}

/** Grasbüschel: drei senkrechte, gekreuzte Karten. */
function createGrassModel() {
  const texture = canvasTexture(drawnCanvas(128, 64, drawGrassTuft), { color: true });
  const builder = cardBuilder();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    builder.card([0, 0, 0], [0, 0.55, 0], [Math.cos(a), Math.sin(a)], 0.5, 0.5, 0, 1);
  }
  return { name: 'Gras', geometry: builder.geometry(), texture };
}

/**
 * Baut Pflanzenkarten: Vierecke von „unten“ nach „oben“, quer dazu die Richtung side.
 * Jede Karte zeigt beide Seiten; alle Normalen zeigen nach oben, damit Pflanzen wie der Boden beleuchtet werden.
 */
function cardBuilder() {
  const positions = [];
  const uvs = [];
  return {
    card(bottom, top, side, halfWidthBottom, halfWidthTop, vBottom, vTop) {
      const [sx, sz] = side;
      const bl = [bottom[0] - sx * halfWidthBottom, bottom[1], bottom[2] - sz * halfWidthBottom];
      const br = [bottom[0] + sx * halfWidthBottom, bottom[1], bottom[2] + sz * halfWidthBottom];
      const tl = [top[0] - sx * halfWidthTop, top[1], top[2] - sz * halfWidthTop];
      const tr = [top[0] + sx * halfWidthTop, top[1], top[2] + sz * halfWidthTop];
      const uvBL = [0, vBottom];
      const uvBR = [1, vBottom];
      const uvTL = [0, vTop];
      const uvTR = [1, vTop];
      const tri = (a, b, c, ua, ub, uc) => {
        positions.push(...a, ...b, ...c);
        uvs.push(...ua, ...ub, ...uc);
      };
      tri(bl, br, tr, uvBL, uvBR, uvTR); // Vorderseite
      tri(bl, tr, tl, uvBL, uvTR, uvTL);
      tri(bl, tr, br, uvBL, uvTR, uvBR); // Rückseite
      tri(bl, tl, tr, uvBL, uvTL, uvTR);
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      const normals = new Float32Array(positions.length);
      for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

function drawFernFrond(ctx, width, height) {
  const random = mulberry32(77);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2f4a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2, height);
  ctx.quadraticCurveTo(width / 2 + 3, height * 0.5, width / 2, 2);
  ctx.stroke();
  // Fiederblättchen: unten und in der Mitte lang, zur Spitze hin kürzer
  const pairs = 16;
  for (let i = 0; i < pairs; i++) {
    const t = i / pairs;
    const y = height - 8 - t * (height - 14);
    const length = width * 0.46 * Math.sin(Math.PI * (0.2 + 0.8 * (1 - t)) * 0.9 + 0.25);
    for (const dir of [-1, 1]) {
      ctx.fillStyle = `hsl(${95 + random() * 25}, ${35 + random() * 20}%, ${20 + random() * 12}%)`;
      ctx.beginPath();
      ctx.ellipse(width / 2 + (dir * length) / 2, y - length * 0.2, length / 2, 2.8, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGrassTuft(ctx, width, height) {
  const random = mulberry32(91);
  for (let i = 0; i < 46; i++) {
    const x = 6 + random() * (width - 12);
    const bladeHeight = height * (0.45 + random() * 0.55);
    const lean = (random() - 0.5) * 18;
    const bladeWidth = 1.4 + random() * 2;
    const dry = random();
    ctx.fillStyle = `hsl(${68 + (1 - dry) * 42}, ${28 + random() * 18}%, ${17 + dry * 11}%)`;
    ctx.beginPath();
    ctx.moveTo(x - bladeWidth, height);
    ctx.quadraticCurveTo(x + lean * 0.3, height - bladeHeight * 0.6, x + lean, height - bladeHeight);
    ctx.quadraticCurveTo(x + lean * 0.3 + bladeWidth * 0.5, height - bladeHeight * 0.6, x + bladeWidth, height);
    ctx.closePath();
    ctx.fill();
  }
}
