// Wegfindung für den Gorilla: ein Raster über der Welt wie ein Schachbrett (im Spiel ein halber Meter je
// Feld). Felder, in denen er an einen Stamm oder Felsen stoßen würde, sind gesperrt. Dabei zählt seine
// Breite: Ein Feld ist nur frei, wenn er überall darin Platz hat. Durch enge Lücken passt er also nicht –
// das sind natürliche Verstecke. Den Weg sucht A* in acht Richtungen, danach wird er geglättet: Wo er
// frei durchsieht, geht er gerade. Beim Anschleichen kosten Felder, die der Spieler sieht, mehr – so
// führt der Weg hinter Bäumen entlang.
// Reine Logik ohne Grafik – läuft auch in Tests ohne Browser.

const SQRT2 = Math.SQRT2;
const clampIndex = (i, n) => (i < 0 ? 0 : i >= n ? n - 1 : i);
const DIRECTIONS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

export class NavGrid {
  /**
   * size: Kantenlänge der Welt in Metern (Mitte bei 0); cell: Feldgröße; clearance: halbe Körperbreite;
   * margin: so breit ist der gesperrte Streifen am Weltrand.
   */
  constructor({ size, cell = 1, clearance = 0.55, margin = 3 }) {
    this.cell = cell;
    this.n = Math.floor(size / cell);
    this.half = (this.n * cell) / 2;
    this.clearance = clearance;
    const count = this.n * this.n;
    this.blocked = new Uint8Array(count);
    // Arbeitsspeicher der Suche, einmal angelegt. „seen“ und „done“ merken sich die Nummer der Suche,
    // die das Feld zuletzt berührt hat – so muss vor einer Suche nichts gelöscht werden.
    this.cost = new Float32Array(count);
    this.parent = new Int32Array(count);
    this.seen = new Uint32Array(count);
    this.done = new Uint32Array(count);
    this.searchId = 0;
    this.heapNode = new Int32Array(4096);
    this.heapScore = new Float64Array(4096);
    this.heapSize = 0;
    this.lastExpanded = 0; // so viele Felder hat die letzte Suche untersucht (für Tests und die Debug-Anzeige)

    const edge = Math.ceil(margin / cell);
    for (let a = 0; a < this.n; a++) {
      for (let b = 0; b < edge; b++) {
        this.blocked[b * this.n + a] = 1;
        this.blocked[(this.n - 1 - b) * this.n + a] = 1;
        this.blocked[a * this.n + b] = 1;
        this.blocked[a * this.n + this.n - 1 - b] = 1;
      }
    }
  }

  cellOf(v) {
    return Math.floor((v + this.half) / this.cell);
  }

  centerOf(i) {
    return (i + 0.5) * this.cell - this.half;
  }

  isBlockedCell(ix, iz) {
    return ix < 0 || iz < 0 || ix >= this.n || iz >= this.n || this.blocked[iz * this.n + ix] === 1;
  }

  isFree(x, z) {
    return !this.isBlockedCell(this.cellOf(x), this.cellOf(z));
  }

  /** Sperrt alle Felder, in denen der Gorilla den Kreis (x, z, r) berühren würde. */
  blockCircle(x, z, r) {
    const reach = r + this.clearance;
    const half = this.cell / 2;
    const x0 = Math.max(0, this.cellOf(x - reach));
    const x1 = Math.min(this.n - 1, this.cellOf(x + reach));
    const z0 = Math.max(0, this.cellOf(z - reach));
    const z1 = Math.min(this.n - 1, this.cellOf(z + reach));
    for (let iz = z0; iz <= z1; iz++) {
      // nächster Punkt des Feldes zum Kreis: Liegt er innerhalb, ist das Feld nicht überall frei
      const dz = Math.max(Math.abs(this.centerOf(iz) - z) - half, 0);
      for (let ix = x0; ix <= x1; ix++) {
        const dx = Math.max(Math.abs(this.centerOf(ix) - x) - half, 0);
        if (dx * dx + dz * dz < reach * reach) this.blocked[iz * this.n + ix] = 1;
      }
    }
  }

  /** Nächstes freies Feld um (x, z), höchstens radius Felder entfernt: Nummer des Feldes oder −1. */
  nearestFreeCell(x, z, radius = 12) {
    const cx = this.cellOf(x);
    const cz = this.cellOf(z);
    if (!this.isBlockedCell(cx, cz)) return cz * this.n + cx;
    let best = -1;
    let bestD = Infinity;
    for (let ring = 1; ring <= radius; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue; // nur der Rand des Quadrats
          const ix = cx + dx;
          const iz = cz + dz;
          if (this.isBlockedCell(ix, iz)) continue;
          const d = (this.centerOf(ix) - x) ** 2 + (this.centerOf(iz) - z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = iz * this.n + ix;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** Mitte des nächsten freien Feldes als { x, z } oder null. */
  nearestFree(x, z, radius = 12) {
    const i = this.nearestFreeCell(x, z, radius);
    return i < 0 ? null : { x: this.centerOf(i % this.n), z: this.centerOf(Math.floor(i / this.n)) };
  }

  /**
   * Weg von (x0, z0) nach (x1, z1) als Liste von Punkten { x, z }, geglättet, oder null, wenn es keinen
   * gibt (oder die Suche mehr als maxNodes Felder bräuchte). Liegen Start oder Ziel in einem gesperrten
   * Feld, beginnt bzw. endet der Weg im nächsten freien.
   * options: { maxNodes, extra } – oder nur maxNodes als Zahl. extra(x, z) ≥ 0 ist ein Aufschlag je Meter
   * für das Feld mit der Mitte (x, z), z. B. „hier sieht dich der Spieler“ beim Anschleichen. Jedes Feld
   * wird höchstens einmal je Suche gefragt, und geglättet wird nur, wo die Abkürzung nicht teurer ist.
   */
  findPath(x0, z0, x1, z1, options = {}) {
    const { maxNodes = 60000, extra = null } = typeof options === 'number' ? { maxNodes: options } : options;
    const n = this.n;
    const start = this.nearestFreeCell(x0, z0);
    const goal = this.nearestFreeCell(x1, z1);
    if (start < 0 || goal < 0) return null;
    const id = ++this.searchId;
    if (extra && !this.extraSeen) {
      this.extraSeen = new Uint32Array(n * n);
      this.extraValue = new Float32Array(n * n);
    }
    const gx = goal % n;
    const gz = Math.floor(goal / n);
    const estimate = (ix, iz) => {
      const dx = Math.abs(ix - gx);
      const dz = Math.abs(iz - gz);
      return (dx + dz + (SQRT2 - 2) * Math.min(dx, dz)) * 1.001; // knapp über dem Abstand: weniger Umwege bei Gleichstand
    };
    this.heapSize = 0;
    this.seen[start] = id;
    this.cost[start] = 0;
    this.parent[start] = -1;
    this.push(start, estimate(start % n, Math.floor(start / n)));
    let expanded = 0;
    let found = false;
    while (this.heapSize > 0) {
      const i = this.pop();
      if (this.done[i] === id) continue; // schon mit kürzerem Weg untersucht
      this.done[i] = id;
      if (i === goal) {
        found = true;
        break;
      }
      if (++expanded > maxNodes) break;
      const ix = i % n;
      const iz = Math.floor(i / n);
      for (const [dx, dz, step] of DIRECTIONS) {
        const nx = ix + dx;
        const nz = iz + dz;
        if (this.isBlockedCell(nx, nz)) continue;
        // schräg nur, wenn beide Nachbarfelder frei sind – sonst schnitte er die Ecke eines Hindernisses
        if (dx !== 0 && dz !== 0 && (this.isBlockedCell(ix + dx, iz) || this.isBlockedCell(ix, iz + dz))) continue;
        const j = nz * n + nx;
        if (this.done[j] === id) continue;
        const c = this.cost[i] + (extra ? step * (1 + this.extraAt(j, id, extra)) : step);
        if (this.seen[j] !== id || c < this.cost[j]) {
          this.seen[j] = id;
          this.cost[j] = c;
          this.parent[j] = i;
          this.push(j, c + estimate(nx, nz));
        }
      }
    }
    this.lastExpanded = expanded;
    if (!found) return null;

    const cells = [];
    for (let i = goal; i !== -1; i = this.parent[i]) cells.push(i);
    cells.reverse();
    const points = cells.map((i) => ({ x: this.centerOf(i % n), z: this.centerOf(Math.floor(i / n)) }));
    // Start und Ziel genau dort, wo sie wirklich liegen – wenn diese Stellen frei sind
    if (this.isFree(x0, z0)) points[0] = { x: x0, z: z0 };
    if (this.isFree(x1, z1) && (points.length === 1 || this.lineFree(points[points.length - 2].x, points[points.length - 2].z, x1, z1))) {
      points[points.length - 1] = { x: x1, z: z1 };
    }
    if (!extra) return this.smooth(points);
    // Mit Aufschlag: Eine Abkürzung zählt nur, wenn sie nicht teurer ist als das Stück Weg, das sie ersetzt.
    const spent = cells.map((i) => this.cost[i]);
    return this.smooth(points, (a, b) => this.segmentCost(points[a], points[b], id, extra) <= (spent[b] - spent[a]) * 1.02 + 0.25);
  }

  /**
   * Lässt Punkte aus, solange man vom letzten behaltenen Punkt aus frei weitersieht. acceptable(a, b) kann
   * eine Abkürzung vom Punkt a zum Punkt b zusätzlich ablehnen.
   */
  smooth(points, acceptable = null) {
    if (points.length <= 2) return points;
    const out = [points[0]];
    let anchor = 0;
    for (let k = 2; k < points.length; k++) {
      const a = points[anchor];
      const b = points[k];
      if (!this.lineFree(a.x, a.z, b.x, b.z) || (acceptable && !acceptable(anchor, k))) {
        anchor = k - 1;
        out.push(points[anchor]);
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  /** Aufschlag für das Feld j in der Suche id – einmal gefragt, dann gemerkt. */
  extraAt(j, id, extra) {
    if (this.extraSeen[j] === id) return this.extraValue[j];
    const value = extra(this.centerOf(j % this.n), this.centerOf(Math.floor(j / this.n)));
    this.extraSeen[j] = id;
    this.extraValue[j] = value;
    return value;
  }

  /** Kosten der geraden Strecke a → b in Feldern, mit Aufschlag (Proben alle halben Felder). */
  segmentCost(a, b, id, extra) {
    const length = Math.hypot(b.x - a.x, b.z - a.z) / this.cell;
    const steps = Math.max(1, Math.ceil(length * 2));
    let sum = 0;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const ix = clampIndex(this.cellOf(a.x + (b.x - a.x) * t), this.n);
      const iz = clampIndex(this.cellOf(a.z + (b.z - a.z) * t), this.n);
      sum += 1 + this.extraAt(iz * this.n + ix, id, extra);
    }
    return sum * (length / steps);
  }

  /**
   * Ist die gerade Strecke frei? Geht Feld für Feld an ihr entlang, bis zu ihrem Ende. Ein freies Feld
   * ist samt seinem Rand frei – endet die Strecke genau auf einer Feldgrenze, zählt das letzte Feld.
   * Über eine genau getroffene Ecke geht es nur, wenn beide Felder daneben frei sind.
   */
  lineFree(x0, z0, x1, z1) {
    const gx0 = (x0 + this.half) / this.cell;
    const gz0 = (z0 + this.half) / this.cell;
    const gx1 = (x1 + this.half) / this.cell;
    const gz1 = (z1 + this.half) / this.cell;
    let ix = Math.floor(gx0);
    let iz = Math.floor(gz0);
    const dx = gx1 - gx0;
    const dz = gz1 - gz0;
    const stepX = dx > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    // Anteil der Strecke (0 … 1) bis zur nächsten senkrechten bzw. waagerechten Feldgrenze
    const deltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const deltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let maxX = dx > 0 ? (ix + 1 - gx0) * deltaX : dx < 0 ? (gx0 - ix) * deltaX : Infinity;
    let maxZ = dz > 0 ? (iz + 1 - gz0) * deltaZ : dz < 0 ? (gz0 - iz) * deltaZ : Infinity;
    for (let guard = 0; guard < 4 * this.n; guard++) {
      if (this.isBlockedCell(ix, iz)) return false;
      if (Math.min(maxX, maxZ) >= 1) return true; // die Strecke endet in diesem Feld
      if (Math.abs(maxX - maxZ) < 1e-9) {
        // genau durch eine Ecke: beide Nachbarfelder müssen frei sein
        if (this.isBlockedCell(ix + stepX, iz) || this.isBlockedCell(ix, iz + stepZ)) return false;
        ix += stepX;
        iz += stepZ;
        maxX += deltaX;
        maxZ += deltaZ;
      } else if (maxX < maxZ) {
        ix += stepX;
        maxX += deltaX;
      } else {
        iz += stepZ;
        maxZ += deltaZ;
      }
    }
    return false;
  }

  // --- Vorrangwarteschlange (binärer Haufen): das Feld mit der kleinsten Schätzung zuerst ---

  push(node, score) {
    if (this.heapSize === this.heapNode.length) {
      const nodes = new Int32Array(this.heapSize * 2);
      const scores = new Float64Array(this.heapSize * 2);
      nodes.set(this.heapNode);
      scores.set(this.heapScore);
      this.heapNode = nodes;
      this.heapScore = scores;
    }
    let k = this.heapSize++;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (this.heapScore[p] <= score) break;
      this.heapNode[k] = this.heapNode[p];
      this.heapScore[k] = this.heapScore[p];
      k = p;
    }
    this.heapNode[k] = node;
    this.heapScore[k] = score;
  }

  pop() {
    const top = this.heapNode[0];
    const size = --this.heapSize;
    const node = this.heapNode[size];
    const score = this.heapScore[size];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= size) break;
      if (c + 1 < size && this.heapScore[c + 1] < this.heapScore[c]) c++;
      if (this.heapScore[c] >= score) break;
      this.heapNode[k] = this.heapNode[c];
      this.heapScore[k] = this.heapScore[c];
      k = c;
    }
    this.heapNode[k] = node;
    this.heapScore[k] = score;
    return top;
  }
}
