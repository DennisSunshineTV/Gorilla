// Wind: Grundstärke mit Böen und langsam drehender Richtung. Die Werte gehen als gemeinsame
// Shader-Uniforms an alle Pflanzen, damit sich Bäume, Farne und Gras im selben Wind wiegen.
import * as THREE from 'three';
import { clamp, noise2 } from '../core/math.js';

export class Wind {
  constructor({ strength = 0.45, seed = 5 } = {}) {
    this.base = strength; // Grundstärke 0 … 1 (im Admin-Bereich einstellbar)
    this.strength = strength; // aktuelle Stärke mit Böen
    this.seed = seed;
    this.time = 0;
    this.direction = new THREE.Vector2(1, 0);
    // Gemeinsame Uniforms: Jedes Material mit Wind verweist auf genau diese Objekte.
    this.uniforms = {
      uWindTime: { value: 0 },
      uWindStrength: { value: strength },
      uWindDir: { value: this.direction },
    };
    this.update(0);
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const gust = noise2(t * 0.11, 0.37, this.seed) * 0.5 + 0.5; // langsame Böen, 0 … 1
    const flutter = noise2(t * 0.8, 4.21, this.seed + 1) * 0.5 + 0.5; // schnelles Auf und Ab
    this.strength = clamp(this.base * (0.45 + 0.9 * gust + 0.2 * flutter), 0, 1.5);
    const angle = 0.6 + noise2(t * 0.015, 9.73, this.seed + 2) * 0.8; // Richtung dreht langsam
    this.direction.set(Math.cos(angle), Math.sin(angle));
    this.uniforms.uWindTime.value = t;
    this.uniforms.uWindStrength.value = this.strength;
  }
}

// Versatz durch Wind im Objektraum der Pflanze: Die Spitze bewegt sich stark, der Fuß bleibt stehen.
const SWAY_GLSL = /* glsl */ `
  uniform float uWindTime;
  uniform float uWindStrength;
  uniform vec2 uWindDir;
  uniform float uSwayHeight;
  uniform float uSwayBend;
  uniform float uSwayFlutter;

  vec3 windOffset(vec3 p) {
    #ifdef USE_INSTANCING
      mat3 basis = mat3(instanceMatrix);
      vec3 origin = instanceMatrix[3].xyz;
    #else
      mat3 basis = mat3(modelMatrix);
      vec3 origin = modelMatrix[3].xyz;
    #endif
    float phase = dot(origin.xz, vec2(0.071, 0.053)); // jede Pflanze schwingt etwas anders
    float h = clamp(p.y / uSwayHeight, 0.0, 1.0);
    float wave = 0.6 * sin(uWindTime * 1.1 + phase) + 0.4 * sin(uWindTime * 1.9 + phase * 1.7);
    float bend = uWindStrength * (0.55 + 0.45 * wave) * uSwayBend * h * h;
    vec3 offset = vec3(uWindDir.x, 0.0, uWindDir.y) * bend;
    float flutter = uSwayFlutter * uWindStrength * h;
    offset += flutter * vec3(sin(uWindTime * 5.0 + p.y * 2.3 + phase), 0.0, cos(uWindTime * 4.3 + p.x * 2.1 + phase));
    return inverse(basis) * offset; // Windrichtung der Welt in die gedrehte und skalierte Pflanze umrechnen
  }
`;

/**
 * Lässt ein Material im Wind schwingen.
 * height: Höhe der Pflanze im Modell (Meter), bis dorthin nimmt die Bewegung zu;
 * bend: Auslenkung der Spitze bei voller Windstärke (Meter); flutter: Flattern von Zweigen und Blättern (Meter).
 */
export function applyWind(material, wind, { height, bend, flutter = 0 }) {
  const sway = {
    uSwayHeight: { value: height },
    uSwayBend: { value: bend },
    uSwayFlutter: { value: flutter },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms, sway);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SWAY_GLSL}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += windOffset(transformed);');
  };
  material.customProgramCacheKey = () => 'gorilla-wind';
  return material;
}

/** Material für die Schattenberechnung, das denselben Wind mitmacht – sonst stünden die Schatten still. */
export function windDepthMaterial(wind, options) {
  return applyWind(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), wind, options);
}
