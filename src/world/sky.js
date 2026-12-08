// Nachthimmel: Farbverlauf mit Mondschein, funkelnde Sterne und der Mond.
// Alles wandert mit der Kamera mit, damit der Himmel unendlich weit entfernt wirkt.
import * as THREE from 'three';
import { mulberry32 } from '../core/math.js';

const DOME_RADIUS = 500; // muss innerhalb der Sichtweite der Kamera liegen
const STAR_RADIUS = 470;
const STAR_COUNT = 1800;
const MOON_DISTANCE = 430;
const MOON_SIZE_DEG = 2.4; // scheinbarer Durchmesser; der echte Mond hat 0,5°

export class Sky {
  constructor({ moonDirection, zenith, horizon, seed = 7 }) {
    const random = mulberry32(seed);
    const moonDir = moonDirection.clone().normalize();
    this.group = new THREE.Group();
    this.group.name = 'Himmel';
    this.stars = createStars(random, moonDir);
    this.group.add(createDome(zenith, horizon, moonDir), this.stars, createMoon(random, moonDir));
  }

  update(camera, time, pixelRatio) {
    this.group.position.copy(camera.position);
    const uniforms = this.stars.material.uniforms;
    uniforms.uTime.value = time;
    uniforms.uPixelRatio.value = pixelRatio;
  }
}

function createDome(zenith, horizon, moonDir) {
  const material = new THREE.ShaderMaterial({
    name: 'Himmel',
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: zenith.clone() },
      uHorizon: { value: horizon.clone() },
      uMoonGlow: { value: new THREE.Color('#7d90b8') },
      uMoonDir: { value: moonDir },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uMoonGlow;
      uniform vec3 uMoonDir;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        // Unter dem Horizont genau die Nebelfarbe, damit Gelände und Himmel nahtlos ineinander übergehen.
        vec3 color = mix(uHorizon, uZenith, smoothstep(0.0, 0.5, max(dir.y, 0.0)));
        float m = max(dot(dir, uMoonDir), 0.0);
        color += uMoonGlow * (0.18 * pow(m, 10.0) + 0.5 * pow(m, 220.0)); // weiter Schein + enger Hof
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 32, 16), material);
  dome.renderOrder = -3;
  dome.frustumCulled = false;
  return dome;
}

function createStars(random, moonDir) {
  const positions = new Float32Array(STAR_COUNT * 3);
  const sizes = new Float32Array(STAR_COUNT);
  const brightness = new Float32Array(STAR_COUNT);
  const phases = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    // gleichmäßig über die obere Himmelshälfte verteilt
    const y = 0.02 + random() * 0.98;
    const r = Math.sqrt(1 - y * y);
    const angle = random() * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * r * STAR_RADIUS;
    positions[i * 3 + 1] = y * STAR_RADIUS;
    positions[i * 3 + 2] = Math.sin(angle) * r * STAR_RADIUS;
    const magnitude = random() ** 4; // viele schwache, wenige helle Sterne
    sizes[i] = 1.2 + magnitude * 2.6;
    brightness[i] = 0.18 + magnitude * 1.4;
    phases[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    name: 'Sterne',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uMoonDir: { value: moonDir },
      uColor: { value: new THREE.Color('#dfe6ff') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uMoonDir;
      attribute float aSize;
      attribute float aBrightness;
      attribute float aPhase;
      varying float vBrightness;
      void main() {
        vec3 dir = normalize(position);
        float twinkle = 0.7 + 0.3 * sin(uTime * (1.5 + 2.5 * aPhase) + aPhase * 40.0);
        float haze = smoothstep(0.03, 0.25, dir.y); // Dunst am Horizont schluckt die Sterne
        float glare = 1.0 - smoothstep(0.96, 0.995, dot(dir, uMoonDir)); // neben dem Mond unsichtbar
        vBrightness = aBrightness * twinkle * haze * glare;
        gl_PointSize = max(aSize * uPixelRatio, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vBrightness;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float shape = 1.0 - smoothstep(0.2, 1.0, d);
        gl_FragColor = vec4(uColor * vBrightness * shape, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -2;
  stars.frustumCulled = false;
  return stars;
}

function createMoon(random, moonDir) {
  const material = new THREE.SpriteMaterial({
    map: createMoonTexture(random),
    color: new THREE.Color(1, 1, 1).multiplyScalar(3.2), // heller als Weiß, damit der Mond leuchtet (Bloom)
    fog: false,
    depthWrite: false,
  });
  const moon = new THREE.Sprite(material);
  moon.position.copy(moonDir).multiplyScalar(MOON_DISTANCE);
  const diameter = 2 * Math.tan(THREE.MathUtils.degToRad(MOON_SIZE_DEG / 2)) * MOON_DISTANCE;
  moon.scale.setScalar(diameter / 0.92); // die Scheibe füllt 92 % der Textur
  moon.renderOrder = -1;
  moon.frustumCulled = false;
  return moon;
}

function createMoonTexture(random) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const r = size * 0.46;

  const base = ctx.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r);
  base.addColorStop(0, '#fffdf6');
  base.addColorStop(1, '#cfcabd');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // Dunkle Flecken („Meere“), nur innerhalb der Scheibe.
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 16; i++) {
    const angle = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * r * 0.85;
    const radius = r * (0.07 + random() * 0.26);
    ctx.fillStyle = `rgba(110, 108, 120, ${(0.1 + random() * 0.2).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(c + Math.cos(angle) * dist, c + Math.sin(angle) * dist, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
