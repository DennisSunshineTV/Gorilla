// Deckung beim Anschleichen: Wo würde dich der Spieler sehen? Von ihm aus verdeckt jeder Stamm und jeder
// Felsen einen schmalen Winkel hinter sich. Ein Winkelpuffer merkt sich für jeden halben Grad den nächsten
// verdeckenden Stamm; danach ist jede Stelle mit einem Blick in den Puffer beurteilt, statt für jede einen
// eigenen Sichtstrahl zu prüfen. Hügel zählen hier nicht – sie sind sanft und selten im Weg.
// Reine Logik ohne Grafik – läuft auch in Tests ohne Browser.
import { smoothstep } from '../core/math.js';

const BINS = 720; // halbe Grad
const TWO_PI = Math.PI * 2;
const BEHIND = 0.15; // Was der Spieler nicht vor sich hat, sieht er nur, wenn er sich umdreht – das zählt wenig.
const EDGE = 0.9; // so viel (Bogenmaß) außerhalb des Blickwinkels ist man ganz aus dem Blick

const bin = (angle) => {
  const k = Math.floor((angle / TWO_PI) * BINS) % BINS;
  return k < 0 ? k + BINS : k;
};

export class CoverMap {
  /** collision: CollisionWorld mit Stämmen und Felsen (near). */
  constructor(collision) {
    this.collision = collision;
    this.occluder = new Float32Array(BINS); // je Winkel: Entfernung des nächsten verdeckenden Stamms
    this.x = 0;
    this.z = 0;
    this.fx = 0;
    this.fz = -1;
    this.range = 0;
    this.cosCone = 1;
    this.cosEdge = 0;
  }

  /**
   * Blickpunkt (x, z), Blickrichtung (fx, fz) waagerecht, Sichtweite range (m) und halber Blickwinkel
   * cone (Bogenmaß). Danach sagt exposure(x, z), wie sehr eine Stelle in seinem Blick liegt.
   */
  update(x, z, fx, fz, range, cone = 0.85) {
    this.x = x;
    this.z = z;
    const length = Math.hypot(fx, fz) || 1;
    this.fx = fx / length;
    this.fz = fz / length;
    this.range = range;
    this.cosCone = Math.cos(cone);
    this.cosEdge = Math.cos(Math.min(Math.PI, cone + EDGE));
    this.occluder.fill(Infinity);
    this.collision.near(x, z, range, (c) => {
      const dx = c.x - x;
      const dz = c.z - z;
      const d = Math.hypot(dx, dz);
      if (d <= c.r || d - c.r > range) return;
      const half = Math.asin(c.r / d);
      const center = Math.atan2(dz, dx);
      const from = Math.floor(((center - half) / TWO_PI) * BINS);
      const to = Math.floor(((center + half) / TWO_PI) * BINS);
      for (let b = from; b <= to; b++) {
        const k = ((b % BINS) + BINS) % BINS;
        if (d < this.occluder[k]) this.occluder[k] = d;
      }
    });
  }

  /** Ist die Stelle (x, z) von ihm aus durch einen Stamm oder Felsen verdeckt? */
  hidden(x, z) {
    const dx = x - this.x;
    const dz = z - this.z;
    const d = Math.hypot(dx, dz);
    return d > 0.5 && this.occluder[bin(Math.atan2(dz, dx))] < d - 0.3;
  }

  /** 0 = verdeckt, außer Reichweite oder hinter ihm; 1 = frei mitten in seinem Blick und nah. */
  exposure(x, z) {
    const dx = x - this.x;
    const dz = z - this.z;
    const d = Math.hypot(dx, dz);
    if (d >= this.range) return 0;
    if (d > 0.5 && this.occluder[bin(Math.atan2(dz, dx))] < d - 0.3) return 0;
    const cos = d > 1e-6 ? (dx * this.fx + dz * this.fz) / d : 1;
    const view = BEHIND + (1 - BEHIND) * smoothstep(this.cosEdge, this.cosCone, cos);
    return view * (1 - smoothstep(this.range * 0.5, this.range, d));
  }
}
