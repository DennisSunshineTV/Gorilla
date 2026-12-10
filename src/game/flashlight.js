// Taschenlampe: mit F an und aus, der Akku hält 12 Minuten Licht. Geht er zur Neige, wird das Licht
// schwächer und flackert, leer geht es aus. Ersatzbatterien liegen in der Welt; ab Schritt 3.3 kommen
// sie ins Inventar.
//
// Das Licht kommt aus der rechten Hand etwas unter den Augen und zielt mit leichter Verzögerung auf
// den Punkt, den man ansieht. Weil es nicht genau aus dem Auge kommt, sieht man die Schatten der
// Stämme, und der Lichtkegel schwankt beim Umsehen. Ein schwacher Schein im Nebel zeigt den Strahl selbst.
// Ausgeschaltet bleibt das Licht in der Szene und leuchtet nur mit Stärke 0 – sonst müsste die
// Grafikkarte bei jedem Umschalten alle Materialien neu übersetzen, und das Bild würde ruckeln.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../core/math.js';

export const MAX_BATTERY = 100;
const RUNTIME = 12 * 60; // Sekunden Licht mit vollem Akku
const DIM_BELOW = 25; // darunter wird das Licht schwächer …
const FLICKER_BELOW = 12; // … und flackert immer öfter

const LAMP = {
  color: '#f4ecd9', // leicht warmes Weiß
  intensity: 150, // Candela bei vollem Akku
  distance: 42, // Meter; dahinter wirkt das Licht nicht mehr
  angle: 0.38, // halber Öffnungswinkel, gut 21°
  penumbra: 0.6, // weicher Rand des Lichtkegels
  decay: 1.3, // Abnahme mit der Entfernung (2 wäre physikalisch genau, reicht im Wald aber zu kurz)
};
const HAND = new THREE.Vector3(0.2, -0.26, -0.12); // Lampe relativ zum Auge: rechts, tiefer, etwas vor
const FOLLOW = 13; // wie schnell der Lichtkegel dem Blick folgt (größer = schneller)
const AIM_RANGE = 16; // so weit wird geprüft, worauf die Lampe zeigt (Meter)
const CONVERGE_MIN = 1.2; // auf Punkte, die näher liegen, zielt die Lampe nicht – sie würde sonst quer leuchten
const NEAR_FULL = 5; // ab dieser Entfernung zur angeleuchteten Fläche volle Helligkeit; näher gedämpft,
const NEAR_MIN = 0.12; // aber nie unter diesen Anteil – sonst überstrahlt ein Stamm direkt vor der Lampe
const BEAM_LENGTH = 14; // Länge des sichtbaren Scheins im Nebel (Meter)
const BEAM_STRENGTH = 0.035;
const SHADOW_SCALE = 0.5; // Schattenauflösung im Verhältnis zum Mondschatten

export class Flashlight {
  constructor({ terrain, collision }) {
    this.terrain = terrain;
    this.collision = collision;
    this.on = false;
    this.battery = MAX_BATTERY;
    this.infinite = false; // Admin: Akku wird nicht verbraucht
    this.level = 0; // 0 … 1: wie hell die Lampe gerade leuchtet (später auch für die Wahrnehmung des Gorillas)
    this.sinceChange = Infinity; // Sekunden seit dem letzten Umschalten oder Batteriewechsel (für das HUD)
    this.onEmpty = null; // () => {}, wenn der Akku leer ist und die Lampe ausgeht
    this.time = 0;
    this.nearFactor = 1;
    this.obstacle = null; // (origin, dir, max) => Entfernung: Bewegliches, auf das die Lampe zeigen kann (der Gorilla)
    this.aim = new THREE.Vector3(0, 0, -1); // Richtung des Lichts, folgt dem Blick verzögert
    this.goal = new THREE.Vector3(0, 0, -1); // dorthin will das Licht gerade zeigen
    this.view = new THREE.Vector3();

    const light = new THREE.SpotLight(LAMP.color, 0, LAMP.distance, LAMP.angle, LAMP.penumbra, LAMP.decay);
    light.name = 'Taschenlampe';
    light.castShadow = true;
    light.userData.shadowScale = SHADOW_SCALE;
    light.shadow.camera.near = 0.2;
    light.shadow.bias = -0.0002;
    light.shadow.normalBias = 0.03;
    // Schatten nur berechnen, solange die Lampe leuchtet. Einmal am Anfang, damit es die Schattenkarte gibt.
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    this.light = light;

    this.beam = createBeam(BEAM_LENGTH, Math.tan(LAMP.angle) * BEAM_LENGTH * 0.8, LAMP.color);
    this.beam.visible = false;

    this.group = new THREE.Group();
    this.group.name = 'Taschenlampe';
    this.group.add(light, light.target, this.beam);
  }

  /** Akku 0 … 1. */
  get charge() {
    return this.battery / MAX_BATTERY;
  }

  /** Wenig Akku: Das Licht wird schon schwächer. */
  get low() {
    return this.battery < DIM_BELOW;
  }

  /** Fast leer: Das Licht flackert. */
  get critical() {
    return this.battery < FLICKER_BELOW;
  }

  /** Schaltet um. Gibt 'on', 'off' oder 'empty' (Akku leer, bleibt aus) zurück. */
  toggle() {
    if (!this.on && this.battery <= 0) return 'empty';
    this.on = !this.on;
    this.sinceChange = 0;
    return this.on ? 'on' : 'off';
  }

  /** Neue Batterien: Akku voll. */
  refill() {
    this.setBattery(MAX_BATTERY);
  }

  /** Akku auf einen Wert (0 … MAX_BATTERY) setzen; das HUD zeigt den Balken dann kurz. */
  setBattery(value) {
    this.battery = clamp(value, 0, MAX_BATTERY);
    this.sinceChange = 0;
  }

  /** Wie beim Spielbeginn: aus, Akku voll. */
  reset() {
    this.on = false;
    this.battery = MAX_BATTERY;
    this.level = 0;
    this.sinceChange = Infinity;
  }

  /** Einmal pro Bild, nachdem die Kamera steht. */
  update(dt, camera) {
    this.time += dt;
    this.sinceChange += dt;
    if (this.on && !this.infinite) {
      this.battery = Math.max(0, this.battery - (MAX_BATTERY / RUNTIME) * dt);
      if (this.battery === 0) {
        this.on = false;
        this.sinceChange = 0;
        this.onEmpty?.();
      }
    }
    // Ein- und Ausschalten nicht schlagartig, aber schnell – wie eine Glühbirne
    this.level = damp(this.level, this.on ? this.brightness() : 0, 25, dt);
    if (this.level < 0.002) this.level = 0;

    // In der Hand: Position folgt der Kamera sofort, die Richtung mit leichter Verzögerung. Die Lampe
    // zielt auf den angeschauten Punkt – so liegt der Lichtfleck auch aus der Nähe in der Bildmitte.
    const light = this.light;
    light.position.copy(HAND).applyQuaternion(camera.quaternion).add(camera.position);
    camera.getWorldDirection(this.view);
    if (this.on || this.level > 0) {
      const look = Math.max(CONVERGE_MIN, this.aimDistance(camera.position, this.view));
      this.goal.copy(camera.position).addScaledVector(this.view, look).sub(light.position).normalize();
    } else {
      this.goal.copy(this.view);
    }
    this.aim.lerp(this.goal, 1 - Math.exp(-FOLLOW * dt)).normalize();
    light.target.position.copy(light.position).addScaledVector(this.aim, 10);

    const strength = this.level * this.flicker();
    let distance = AIM_RANGE;
    if (strength > 0) {
      distance = this.aimDistance(light.position, this.aim);
      const near = clamp((distance / NEAR_FULL) ** 1.3, NEAR_MIN, 1);
      this.nearFactor = damp(this.nearFactor, near, 10, dt);
    }
    light.intensity = LAMP.intensity * strength * this.nearFactor;
    light.shadow.autoUpdate = strength > 0;

    // Schein im Nebel: endet an der Fläche, auf die die Lampe zeigt
    const beam = this.beam;
    beam.visible = strength > 0.01;
    if (beam.visible) {
      beam.position.copy(light.position);
      beam.lookAt(light.target.position);
      beam.scale.setScalar(clamp((distance + 0.5) / BEAM_LENGTH, 0.1, 1));
      beam.material.uniforms.uIntensity.value = BEAM_STRENGTH * strength;
    }
  }

  /** Helligkeit nach Akkustand: unter DIM_BELOW schwächer, in den letzten Prozent erlischt sie. */
  brightness() {
    const b = this.battery;
    const k = b >= DIM_BELOW ? 1 : 0.35 + 0.65 * (b / DIM_BELOW);
    return k * smoothstep(0, 2, b);
  }

  /** Unter FLICKER_BELOW bricht das Licht immer öfter kurz ein. 1 = kein Flackern. */
  flicker() {
    if (this.infinite || this.battery >= FLICKER_BELOW) return 1;
    const t = this.time;
    const low = 1 - this.battery / FLICKER_BELOW; // 0 … 1, je leerer, desto öfter
    const wave = Math.sin(t * 37.3) * Math.sin(t * 13.1 + 1.7) * Math.sin(t * 3.9 + 0.4);
    return wave > 0.45 - 0.35 * low ? 0.2 : 1;
  }

  /** Entfernung bis zur ersten Fläche in Richtung dir: Boden, Stamm, Felsen oder Gorilla (höchstens AIM_RANGE). */
  aimDistance(origin, dir) {
    let hit = AIM_RANGE;
    const step = 0.5;
    for (let d = step; d <= AIM_RANGE; d += step) {
      const x = origin.x + dir.x * d;
      const z = origin.z + dir.z * d;
      if (origin.y + dir.y * d < this.terrain.heightAt(x, z)) {
        hit = d;
        break;
      }
    }
    // Stämme und Felsen sind von oben gesehen Kreise; senkrecht nach unten trifft man sie nicht.
    if (Math.hypot(dir.x, dir.z) > 0.05) {
      hit *= this.collision.raycast(origin.x, origin.z, origin.x + dir.x * hit, origin.z + dir.z * hit);
    }
    if (this.obstacle) hit = this.obstacle(origin, dir, hit); // sonst überstrahlt ihn die Lampe aus der Nähe
    return Math.max(0.3, hit);
  }
}

/**
 * Schwacher Lichtschein als offener Kegel: Spitze an der Lampe, öffnet sich entlang +Z (passt zu lookAt).
 * Er addiert nur Licht, ist an der Lampe am hellsten und verblasst zum Ende hin und zu seinen Rändern.
 * Vorbild: der Lichtkegel in Abyssal.
 */
function createBeam(length, radius, color) {
  const geometry = new THREE.ConeGeometry(radius, length, 24, 1, true);
  geometry.translate(0, -length / 2, 0);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vAlong = uv.y; // 1 an der Spitze (Lampe), 0 am offenen Ende
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying float vAlong;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        // Mit Kantenglättung werden auch Punkte knapp außerhalb des Dreiecks berechnet; dort kann vAlong
        // negativ sein, und pow() liefert auf manchen Grafikkarten dann ungültige Werte. Darum clamp.
        float facing = pow(clamp(abs(dot(vNormal, vView)), 0.0, 1.0), 2.0);
        float a = pow(clamp(vAlong, 0.0, 1.0), 2.2) * facing * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Lichtschein';
  mesh.renderOrder = 8;
  mesh.frustumCulled = false;
  return mesh;
}
