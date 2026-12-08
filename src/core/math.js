// Kleine Mathe-Helfer, Zufall mit Startwert und Rauschen für prozedurale Inhalte.

export const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

export const lerp = (a, b, t) => a + (b - a) * t;

/** Weicher Übergang von 0 (bei x ≤ edge0) nach 1 (bei x ≥ edge1). Erwartet edge0 < edge1. */
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Nähert a an b an – unabhängig von der Bildrate. lambda: Tempo (größer = schneller). */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Zufallsgenerator mit Startwert (Mulberry32): gleicher Startwert ergibt dieselbe Folge 0 … <1. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Gradientenrauschen (Perlin-Art) ---------------------------------------------------

// Hash für Gitterpunkte: mischt x, y und Startwert gründlich (32 Bit).
function hash2(x, y, seed) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Acht Gradientenrichtungen (Achsen und Diagonalen), alle mit Länge 1.
const D = Math.SQRT1_2;
const GRAD_X = [1, -1, 0, 0, D, -D, D, -D];
const GRAD_Y = [0, 0, 1, -1, D, D, -D, -D];

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (i, n) => ((i % n) + n) % n;

/**
 * 2D-Rauschen, Ergebnis etwa −1 … 1, weich und ohne Kanten.
 * Mit period > 0 wiederholt sich das Muster alle `period` Einheiten (für kachelbare Texturen).
 */
export function noise2(x, y, seed = 0, period = 0) {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fx = x - fx0;
  const fy = y - fy0;
  let x0 = fx0, y0 = fy0, x1 = fx0 + 1, y1 = fy0 + 1;
  if (period > 0) {
    x0 = wrap(x0, period); x1 = wrap(x1, period);
    y0 = wrap(y0, period); y1 = wrap(y1, period);
  }
  const g00 = hash2(x0, y0, seed) & 7;
  const g10 = hash2(x1, y0, seed) & 7;
  const g01 = hash2(x0, y1, seed) & 7;
  const g11 = hash2(x1, y1, seed) & 7;
  const n00 = GRAD_X[g00] * fx + GRAD_Y[g00] * fy;
  const n10 = GRAD_X[g10] * (fx - 1) + GRAD_Y[g10] * fy;
  const n01 = GRAD_X[g01] * fx + GRAD_Y[g01] * (fy - 1);
  const n11 = GRAD_X[g11] * (fx - 1) + GRAD_Y[g11] * (fy - 1);
  const u = fade(fx);
  const v = fade(fy);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * Math.SQRT2;
}

/**
 * Fraktales Rauschen: mehrere Oktaven (jede doppelt so fein, halb so stark), Ergebnis etwa −1 … 1.
 * period > 0 macht auch dieses Muster kachelbar.
 */
export function fbm2(x, y, octaves = 4, seed = 0, period = 0) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq, seed + i * 101, period > 0 ? period * freq : 0);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
