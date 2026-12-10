// Admin-Bereich: zeigt jedes Geräusch als Ring auf dem Boden – so groß, wie weit es gerade zu hören
// ist (bei Wind also kleiner). Der Ring wächst kurz auf und verblasst dann. Er folgt dem Gelände, hat
// einen niedrigen Rand, damit man ihn auch aus der Ego-Sicht gut sieht, und ist durch Bäume und Hügel
// hindurch zu sehen. Gleichmäßige Schritte frischen ihren Ring auf, statt jedes Mal einen neuen zu
// zeichnen. Gibt es nur in der Entwicklungsversion.
import * as THREE from 'three';

const POOL = 24; // so viele Ringe höchstens gleichzeitig; danach ersetzt ein neuer den ältesten
const SEGMENTS = 72; // Ecken eines Rings
const LIFT = 0.12; // so weit über dem Boden (Meter)
const WALL = 0.3; // Höhe des Randes (Meter)
const GROW = 0.22; // so lange (s) wächst ein Ring auf seine Größe
const LIFE = 1.3; // so lange (s) ist ein Ring zu sehen
const FILL_FROM = 0.6; // innen leicht gefüllt, aber erst ab diesem Anteil des Radius
const MERGE = 0.15; // ein Geräusch frischt einen Ring auf, wenn seine Reichweite höchstens so viel abweicht …
const MERGE_DISTANCE = 0.5; // … und es höchstens diesen Anteil des Radius entfernt ist
const COLORS = { player: '#ffc861', gorilla: '#ff7a5c' }; // Spieler gelb, Gorilla rot
const OTHER = '#7fd4ff'; // alle anderen Quellen

// Ringe von innen nach außen: Abstand zur Mitte (Anteil des Radius bzw. Meter vor dem Rand),
// Höhe über dem Boden und Deckkraft. Zwischen zwei Ringen liegt ein Band aus Dreiecken.
const PROFILE = [
  { at: 'fill', height: 0, alpha: 0 }, // ab hier wird es leicht gefüllt …
  { at: 'band', height: 0, alpha: 0.08 }, // … bis zum Rand
  { at: 'band', height: 0, alpha: 0.3 }, // Rand am Boden: innen weich …
  { at: 'edge', height: 0, alpha: 0.85 }, // … außen kräftig: Hier endet das Geräusch.
  { at: 'edge', height: WALL, alpha: 0 }, // niedrige Wand, nach oben durchsichtig
];
const STRIPS = [
  [0, 1],
  [2, 3],
  [3, 4],
]; // Ring 1 und 2 liegen übereinander – zwischen ihnen gibt es nichts zu zeichnen

const vertexShader = /* glsl */ `
  attribute float ringAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = ringAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 ringColor;
  uniform float ringOpacity;
  varying float vAlpha;
  void main() {
    // Gemischt wird mit „das Hellere gewinnt“: Überlappende Ringe werden nicht immer greller.
    float a = vAlpha * ringOpacity;
    gl_FragColor = vec4(ringColor * a, a);
  }
`;

/** Breite des Randes: mit dem Radius etwas breiter, damit auch große Ringe aus der Ferne sichtbar bleiben. */
const bandWidth = (radius) => THREE.MathUtils.clamp(radius * 0.05, 0.2, 1.2);

function createGeometry() {
  const geometry = new THREE.BufferGeometry();
  const count = PROFILE.length * SEGMENTS;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const alpha = new Float32Array(count);
  PROFILE.forEach((layer, r) => alpha.fill(layer.alpha, r * SEGMENTS, (r + 1) * SEGMENTS));
  geometry.setAttribute('ringAlpha', new THREE.BufferAttribute(alpha, 1));
  const index = [];
  for (const [inner, outer] of STRIPS) {
    for (let i = 0; i < SEGMENTS; i++) {
      const j = (i + 1) % SEGMENTS;
      const a = inner * SEGMENTS + i;
      const b = inner * SEGMENTS + j;
      const c = outer * SEGMENTS + i;
      const d = outer * SEGMENTS + j;
      index.push(a, c, b, b, c, d);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

export class NoiseView {
  /** scene: dorthin kommen die Ringe; noise: NoiseField; terrain: für die Höhe des Bodens. */
  constructor(scene, noise, terrain) {
    this.noise = noise;
    this.terrain = terrain;
    this.enabled = false;
    this.unsubscribe = null;
    this.group = new THREE.Group();
    this.group.name = 'Geräusch-Ringe';
    this.rings = [];
    for (let i = 0; i < POOL; i++) {
      const material = new THREE.ShaderMaterial({
        uniforms: { ringColor: { value: new THREE.Color() }, ringOpacity: { value: 0 } },
        vertexShader,
        fragmentShader,
        transparent: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        depthTest: false, // auch hinter Bäumen und Hügeln zu sehen
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(createGeometry(), material);
      mesh.visible = false;
      mesh.frustumCulled = false; // die Punkte ändern sich mit jedem Geräusch
      mesh.renderOrder = 20; // nach allem anderen
      this.group.add(mesh);
      this.rings.push({ mesh, age: LIFE, source: '', radius: 0, x: 0, z: 0 });
    }
    scene.add(this.group);
  }

  setEnabled(on) {
    if (on === this.enabled) return;
    this.enabled = on;
    if (on) {
      this.unsubscribe = this.noise.onNoise((event) => this.show(event));
    } else {
      this.unsubscribe?.();
      this.unsubscribe = null;
      for (const ring of this.rings) {
        ring.age = LIFE;
        ring.mesh.visible = false;
      }
    }
  }

  /**
   * Ring für ein Geräusch. Ist schon ein ähnlicher zu sehen (gleiche Quelle, fast gleiche Reichweite,
   * kaum versetzt – wie Schritt auf Schritt), rückt dieser nach und bleibt in voller Größe. Sonst kommt
   * ein neuer Ring: ein freier oder der älteste.
   */
  show(event) {
    const radius = this.noise.reach(event);
    if (radius < 0.1) return;
    let ring = this.rings.find(
      (r) =>
        r.age < LIFE &&
        r.source === event.source &&
        Math.abs(r.radius - radius) <= radius * MERGE &&
        Math.hypot(r.x - event.x, r.z - event.z) <= radius * MERGE_DISTANCE,
    );
    if (ring) {
      ring.age = Math.min(ring.age, GROW);
    } else {
      ring = this.rings[0];
      for (const r of this.rings) if (r.age > ring.age) ring = r;
      ring.age = 0;
    }
    Object.assign(ring, { source: event.source, radius, x: event.x, z: event.z });
    const { mesh } = ring;
    mesh.position.set(event.x, event.y, event.z);
    mesh.material.uniforms.ringColor.value.set(COLORS[event.source] ?? OTHER);

    // Jeder Punkt liegt knapp über dem Gelände – gemessen bei voller Größe, auch während der Ring wächst.
    const inner = Math.max(radius - bandWidth(radius), 0); // hier beginnt der Rand
    const distance = { fill: Math.min(radius * FILL_FROM, inner), band: inner, edge: radius };
    const position = mesh.geometry.attributes.position;
    PROFILE.forEach((layer, r) => {
      const d = distance[layer.at];
      for (let i = 0; i < SEGMENTS; i++) {
        const angle = (i / SEGMENTS) * Math.PI * 2;
        const x = Math.cos(angle) * d;
        const z = Math.sin(angle) * d;
        const ground = this.terrain.heightAt(event.x + x, event.z + z);
        position.setXYZ(r * SEGMENTS + i, x, ground + LIFT + layer.height - event.y, z);
      }
    });
    position.needsUpdate = true;
    this.place(ring);
  }

  /** Einmal pro Bild: Ringe wachsen lassen und ausblenden. */
  update(dt) {
    if (!this.enabled) return;
    for (const ring of this.rings) {
      if (ring.age >= LIFE) continue;
      ring.age += dt;
      this.place(ring);
    }
  }

  /** Größe und Deckkraft eines Rings nach seinem Alter. */
  place(ring) {
    const { mesh } = ring;
    mesh.visible = ring.age < LIFE;
    if (!mesh.visible) return;
    const grow = Math.min(ring.age / GROW, 1);
    const scale = 0.15 + 0.85 * (1 - (1 - grow) ** 3); // schnell auf, dann sanft bis zur vollen Größe
    mesh.scale.set(scale, 1, scale);
    mesh.material.uniforms.ringOpacity.value = 1 - THREE.MathUtils.smoothstep(ring.age, GROW, LIFE);
  }
}
