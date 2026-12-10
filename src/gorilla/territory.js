// Revier des Gorillas: ein dichtes Waldstück abseits des Startpunkts. Darin liegen sein Nest im Dickicht,
// zwei Futterplätze, ein Aussichtspunkt auf der höchsten Stelle und Streifpunkte am Rand, die er abläuft.
// Alles folgt aus dem Startwert der Welt: dieselbe Welt, dasselbe Revier. Jeder Ort liegt auf einem freien
// Feld der Wegfindung und ist vom Nest aus zu Fuß erreichbar.
import { mulberry32 } from '../core/math.js';
import { PLACES, TERRITORY } from '../data/gorilla.js';

const WORLD_MARGIN = 12; // so weit bleiben alle Orte vom Rand der Welt weg (Meter)
const NEST_RANGE = 20; // das Nest liegt höchstens so weit von der Mitte des Reviers
const FOOD = { count: 2, from: 22, to: 45, density: 0.45, spacing: 25 }; // Futterplätze im lichteren Wald
const LOOKOUT = { range: 50, spacing: 20 }; // die höchste Stelle in diesem Umkreis, nicht zu nah am Nest
const PATROL = { count: 3, from: 48, to: 60, spacing: 20 }; // Streifpunkte am Rand, gleichmäßig verteilt
const SEARCH_LIMIT = 200000; // Felder, die eine Wegsuche beim Anlegen höchstens prüft

// acht Richtungen für die gemittelte Walddichte
const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]);

/**
 * Legt das Revier an. Gibt { center, radius, places } zurück; places: [{ id, kind, label, x, z }],
 * kind wie in data/gorilla.js (PLACES). Das Nest steht immer an erster Stelle.
 */
export function createTerritory({ terrain, forest, nav, seed }) {
  const random = mulberry32(seed + 700);
  const limit = terrain.size / 2 - WORLD_MARGIN;
  const places = [];

  // Walddichte im Umkreis von 8 m gemittelt: ein Dickicht, nicht nur ein dichter Punkt
  const thicket = (x, z) => {
    let sum = forest.forestDensity(x, z) * 2;
    for (const [dx, dz] of AROUND) sum += forest.forestDensity(x + dx * 8, z + dz * 8);
    return sum / (AROUND.length + 2);
  };
  const reachable = (from, to) => nav.findPath(from.x, from.z, to.x, to.z, SEARCH_LIMIT) !== null;
  const farFromOthers = (spot, spacing) => places.every((p) => Math.hypot(p.x - spot.x, p.z - spot.z) >= spacing);

  /** Bester freier Ort unter den Kandidaten nach score, der accept besteht – oder null. */
  const choose = (candidates, score, accept) => {
    const ranked = candidates.map((c) => ({ c, s: score(c.x, c.z) + random() * 0.03 })).sort((a, b) => b.s - a.s);
    for (const { c } of ranked) {
      const spot = nav.nearestFree(c.x, c.z, 16);
      if (!spot || Math.abs(spot.x) > limit || Math.abs(spot.z) > limit) continue;
      if (Math.hypot(spot.x, spot.z) < TERRITORY.keepAway) continue;
      if (accept(spot)) return spot;
    }
    return null;
  };

  /** Punkte auf Ringen um (cx, cz) zwischen from und to Metern. */
  const ring = (cx, cz, from, to, steps = 24) => {
    const out = [];
    const radii = from === to ? [from] : [from, (from + to) / 2, to];
    for (const r of radii) {
      const count = r === 0 ? 1 : steps;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        out.push({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, angle: a });
      }
    }
    return out;
  };

  const add = (kind, spot, number = 0) => {
    const label = number ? `${PLACES[kind].label} ${number}` : PLACES[kind].label;
    places.push({ id: number ? `${kind}${number}` : kind, kind, label, x: spot.x, z: spot.z });
  };

  // 1. Mitte: das dichteste Waldstück auf einem Ring um den Startpunkt
  const [near, far] = TERRITORY.distance;
  const centers = ring(0, 0, near, far, 72).filter((c) => Math.abs(c.x) <= limit && Math.abs(c.z) <= limit);
  const center = centers.reduce((best, c) => {
    const s = thicket(c.x, c.z) + random() * 0.03;
    return s > best.s ? { x: c.x, z: c.z, s } : best;
  }, { x: centers[0].x, z: centers[0].z, s: -Infinity });

  // 2. Nest: im dichtesten Teil nahe der Mitte – und mit dem übrigen Wald verbunden (Weg zum Startpunkt)
  const start = nav.nearestFree(0, 0, 16);
  const nestCandidates = [0, 5, 10, 15, NEST_RANGE].flatMap((r) => ring(center.x, center.z, r, r, 16));
  const nest = choose(nestCandidates, thicket, (spot) => reachable(spot, start));
  if (!nest) throw new Error('Kein Platz für das Nest des Gorillas gefunden');
  add('nest', nest);

  // 3. Futterplätze: im lichteren Wald, wo am Boden mehr wächst
  for (let k = 1; k <= FOOD.count; k++) {
    const spot = choose(
      ring(center.x, center.z, FOOD.from, FOOD.to),
      (x, z) => 1 - Math.abs(thicket(x, z) - FOOD.density) * 2,
      (s) => farFromOthers(s, FOOD.spacing) && reachable(nest, s),
    );
    if (spot) add('food', spot, k);
  }

  // 4. Aussichtspunkt: die höchste Stelle im Revier
  const hill = [];
  for (let r = 5; r <= LOOKOUT.range; r += 5) hill.push(...ring(center.x, center.z, r, r, Math.max(8, Math.round(r))));
  const lookout = choose(hill, (x, z) => terrain.heightAt(x, z), (s) => farFromOthers(s, LOOKOUT.spacing) && reachable(nest, s));
  if (lookout) add('lookout', lookout);

  // 5. Streifpunkte: am Rand, etwa gleich weit auseinander
  const first = random() * Math.PI * 2;
  for (let k = 0; k < PATROL.count; k++) {
    const target = first + (k / PATROL.count) * Math.PI * 2;
    const candidates = ring(center.x, center.z, PATROL.from, PATROL.to, 72).filter((c) => angleBetween(c.angle, target) < 0.45);
    const spot = choose(
      candidates,
      (x, z) => -angleBetween(Math.atan2(x - center.x, z - center.z), target),
      (s) => farFromOthers(s, PATROL.spacing) && reachable(nest, s),
    );
    if (spot) add('patrol', spot, places.filter((p) => p.kind === 'patrol').length + 1);
  }

  return { center: { x: center.x, z: center.z }, radius: TERRITORY.radius, places };
}

/** Kleinster Winkel zwischen zwei Richtungen (0 … π). */
function angleBetween(a, b) {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}
