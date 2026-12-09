// Grafik: WebGL-Renderer, Bildeffekte und Grafikstufen.
// Ablauf pro Bild: Szene rendern → Leuchten um helle Stellen (Bloom) → Tonemapping und
// Farbraum (OutputPass) → eigener Bildlook (Sättigung, Vignette, Filmkorn, Überblendung).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp } from './math.js';

/**
 * Grafikstufen.
 * scale, minRatio, maxRatio: Renderauflösung im Verhältnis zur Bildschirmauflösung
 *   (über 1 = feiner als der Bildschirm, ruhigere Kanten);
 * maxPixels: Obergrenze an berechneten Bildpunkten, schützt schwächere Grafikkarten
 *   auf großen Monitoren; msaa: Kantenglättung (Samples); shadowSize: Auflösung der Schatten.
 */
export const QUALITY = {
  niedrig: { label: 'Niedrig', scale: 0.75, minRatio: 0.5, maxRatio: 1, maxPixels: 2.2e6, msaa: 0, bloom: false, shadows: false, shadowSize: 1024 },
  mittel: { label: 'Mittel', scale: 1, minRatio: 0.75, maxRatio: 1.25, maxPixels: 4.2e6, msaa: 2, bloom: true, shadows: true, shadowSize: 1024 },
  hoch: { label: 'Hoch', scale: 1, minRatio: 1, maxRatio: 2, maxPixels: 7e6, msaa: 4, bloom: true, shadows: true, shadowSize: 2048 },
  ultra: { label: 'Ultra', scale: 1.5, minRatio: 1.5, maxRatio: 2, maxPixels: 1.2e7, msaa: 4, bloom: true, shadows: true, shadowSize: 4096 },
};

export const QUALITY_ORDER = Object.keys(QUALITY);

/** Renderauflösung (Faktor zur Fenstergröße) für eine Grafikstufe. */
export function pixelRatioFor(q, width, height) {
  const dpr = window.devicePixelRatio || 1;
  let ratio = clamp(dpr * q.scale, q.minRatio, q.maxRatio);
  const pixels = width * height * ratio * ratio;
  if (pixels > q.maxPixels) ratio *= Math.sqrt(q.maxPixels / pixels);
  return Math.max(0.25, ratio);
}

// Eigener Bildlook. Läuft nach dem OutputPass, also auf den fertigen Bildschirmfarben:
// So wirken Vignette und Filmkorn auf jeder Grafikstufe gleich.
const GradeShader = {
  name: 'GorillaGrade',
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSaturation: { value: 0.85 }, // 1 = unverändert, darunter blasser
    uVignette: { value: 0.42 }, // Abdunklung der Bildränder
    uGrain: { value: 0.035 }, // Stärke des Filmkorns
    uFade: { value: 1 }, // 1 = schwarz, 0 = volles Bild
    // Zustand des Spielers (alle 0 … 1):
    uHurt: { value: 0 }, // frischer Treffer: roter Rand
    uLow: { value: 0 }, // wenig Gesundheit: blasses Bild, roter Rand
    uPulse: { value: 0 }, // gerade schlägt das Herz: der Rand pocht mit
    uTired: { value: 0 }, // außer Atem: dunklere Ränder
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uSaturation;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uFade;
    uniform float uHurt;
    uniform float uLow;
    uniform float uPulse;
    uniform float uTired;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      // Bei wenig Gesundheit weicht die Farbe aus dem Bild.
      color = mix(vec3(luma), color, uSaturation * (1.0 - 0.8 * uLow));

      vec2 p = vUv - 0.5;
      p.x *= uResolution.x / uResolution.y;
      float r = length(p);
      float vignette = uVignette + 0.28 * uTired + 0.15 * uLow * uPulse;
      color *= 1.0 - min(vignette, 0.95) * smoothstep(0.35, 1.05, r);

      // Treffer und wenig Gesundheit färben den Rand dunkelrot – bei wenig Gesundheit im Takt des Herzens.
      float red = clamp(uHurt + uLow * (0.4 + 0.45 * uPulse), 0.0, 1.0) * smoothstep(0.18, 0.85, r);
      color = mix(color, vec3(0.32, 0.015, 0.01), red * 0.8);

      // Filmkorn wechselt jedes Bild und ist in dunklen Bereichen stärker.
      float grain = hash12(gl_FragCoord.xy + fract(uTime * 7.31) * 517.0) - 0.5;
      color += grain * uGrain * (1.0 - 0.6 * luma);

      color *= 1.0 - uFade;
      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  `,
};

export class GameRenderer {
  constructor(canvas, scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // Kantenglättung übernimmt das Multisampling der Bildeffekt-Kette
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Zähler (Zeichenaufrufe, Dreiecke) über das ganze Bild sammeln, nicht nur für den letzten Effekt.
    this.renderer.info.autoReset = false;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.85); // Stärke, Radius, Schwelle
    this.outputPass = new OutputPass();
    this.gradePass = new ShaderPass(GradeShader);

    this.composer = null;
    this.qualityName = '';
    this.quality = null;
    this.width = 1;
    this.height = 1;
    this.pixelRatio = 1;
  }

  setQuality(name) {
    if (!Object.hasOwn(QUALITY, name)) name = 'mittel';
    if (name === this.qualityName) return;
    const q = QUALITY[name];
    const shadowsChanged = this.quality?.shadows !== q.shadows;
    this.qualityName = name;
    this.quality = q;

    this.renderer.shadowMap.enabled = q.shadows;
    this.scene.traverse((obj) => {
      // userData.shadowScale verkleinert die Schattenauflösung einzelner Lichter, z. B. der Taschenlampe.
      const size = Math.round(q.shadowSize * (obj.userData.shadowScale ?? 1));
      if (obj.isLight && obj.shadow && obj.shadow.mapSize.x !== size) {
        obj.shadow.mapSize.set(size, size);
        obj.shadow.map?.dispose();
        obj.shadow.map = null; // wird beim nächsten Bild in der neuen Größe angelegt
      }
      // Gehen Schatten an oder aus, müssen die Materialien neu übersetzt werden.
      if (shadowsChanged && obj.material) {
        for (const material of [].concat(obj.material)) material.needsUpdate = true;
      }
    });

    this.composer?.dispose();
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q.msaa });
    target.texture.name = 'Gorilla.Szene';
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(this.renderPass);
    if (q.bloom) this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradePass);
    this.resize();
  }

  resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const ratio = pixelRatioFor(this.quality, width, height);
    this.width = width;
    this.height = height;
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false); // Größe auf der Seite regelt das Stylesheet
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    this.gradePass.uniforms.uResolution.value.set(width * ratio, height * ratio);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** 1 = schwarz, 0 = volles Bild. */
  setFade(value) {
    this.gradePass.uniforms.uFade.value = value;
  }

  /** Zustand des Spielers im Bild, alle Werte 0 … 1: Treffer, wenig Gesundheit, Herzschlag, außer Atem. */
  setCondition(hurt, low, pulse, tired) {
    const u = this.gradePass.uniforms;
    u.uHurt.value = hurt;
    u.uLow.value = low;
    u.uPulse.value = pulse;
    u.uTired.value = tired;
  }

  render(time) {
    this.renderer.info.reset();
    this.gradePass.uniforms.uTime.value = time;
    this.composer.render();
  }
}
