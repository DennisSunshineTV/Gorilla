// Spielablauf von Schritt 0.1: eine Nachtszene mit Gelände, Himmel und Mond,
// in der man sich mit der Maus umsehen kann.
import * as THREE from 'three';
import { GameRenderer, QUALITY, QUALITY_ORDER } from '../core/renderer.js';
import { Input } from '../core/input.js';
import { Settings } from '../core/settings.js';
import { clamp, damp } from '../core/math.js';
import { Sky } from '../world/sky.js';
import { Terrain } from '../world/terrain.js';
import { Overlay } from '../ui/overlay.js';

const EYE_HEIGHT = 1.7; // Augenhöhe in Metern
const LOOK_SPEED = 0.0022; // Drehung (Bogenmaß) pro Pixel Mausbewegung bei Empfindlichkeit 1
const MAX_PITCH = THREE.MathUtils.degToRad(85);
const SHADOW_RANGE = 60; // Halbe Kantenlänge des Bereichs mit Mondschatten (Meter)
const FADE_IN_SPEED = 1.4;

// Stimmung der Nacht
const NIGHT = {
  zenith: '#020409', // Himmel oben
  horizon: '#111c23', // Himmel am Horizont, zugleich Nebelfarbe
  fogDensity: 0.02,
  moonColor: '#b6c4f5',
  moonIntensity: 2.6,
  ambientSky: '#2e4060', // Grundhelligkeit von oben …
  ambientGround: '#141710', // … und vom Boden
  ambientIntensity: 1.3,
};

// Richtung zum Mond: tief im Nordwesten (Norden = −Z, Osten = +X)
const MOON_DIRECTION = new THREE.Vector3(-0.52, 0.36, -0.78).normalize();

// Wartet bis zum nächsten Bild, damit der Ladebalken zwischendurch gezeichnet wird.
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

export class Game {
  constructor({ canvas, ui, onProgress = () => {} }) {
    this.canvas = canvas;
    this.ui = ui;
    this.onProgress = onProgress;
    this.time = 0;
    this.lastFrame = 0;
    this.yaw = 0.25; // Blickrichtung links/rechts (Bogenmaß), 0 = Norden
    this.pitch = 0.05; // Blick hoch/runter
    this.fade = 1;
    this.loop = this.loop.bind(this);
  }

  async init() {
    const step = async (fraction, text) => {
      this.onProgress(fraction, text);
      await nextFrame();
    };

    await step(0.05, 'Einstellungen werden geladen …');
    this.settings = new Settings();

    this.scene = new THREE.Scene();
    const horizon = new THREE.Color(NIGHT.horizon);
    this.scene.background = horizon;
    this.scene.fog = new THREE.FogExp2(horizon, NIGHT.fogDensity);
    this.camera = new THREE.PerspectiveCamera(this.settings.get('fov'), window.innerWidth / window.innerHeight, 0.1, 1200);
    this.camera.rotation.order = 'YXZ'; // erst nach links/rechts drehen, dann neigen

    await step(0.15, 'Grafik wird vorbereitet …');
    this.gfx = new GameRenderer(this.canvas, this.scene, this.camera);

    await step(0.3, 'Gelände entsteht …');
    this.terrain = new Terrain({ seed: 1337, maxAnisotropy: this.gfx.maxAnisotropy });
    this.scene.add(this.terrain.mesh);

    await step(0.6, 'Mond und Sterne gehen auf …');
    this.sky = new Sky({ moonDirection: MOON_DIRECTION, zenith: new THREE.Color(NIGHT.zenith), horizon });
    this.scene.add(this.sky.group);
    this.addLights();
    this.camera.position.set(0, this.terrain.heightAt(0, 0) + EYE_HEIGHT, 0);
    this.updateView();

    await step(0.75, 'Bildeffekte werden eingerichtet …');
    this.gfx.setQuality(this.startQuality());
    this.input = new Input(this.canvas);
    this.overlay = new Overlay(this.ui);
    this.overlay.setDebugVisible(this.settings.get('showDebug'));
    this.settings.onChange((key, value) => this.onSettingChanged(key, value));
    window.addEventListener('resize', () => this.gfx.resize());

    await step(0.88, 'Shader werden übersetzt …');
    await this.gfx.renderer.compileAsync(this.scene, this.camera);
    this.gfx.render(0); // ein erstes, noch schwarzes Bild bereitet Schatten und Bildeffekte vor
    await step(1, 'Bereit.');
  }

  start() {
    this.lastFrame = performance.now();
    requestAnimationFrame(this.loop);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = clamp((now - this.lastFrame) / 1000, 0, 0.1); // nach einem Tab-Wechsel keine Riesensprünge
    this.lastFrame = now;
    this.time += dt;
    this.update(dt);
    this.gfx.render(this.time);
    this.overlay.update(dt, this.overlayState());
    this.input.endFrame();
  }

  update(dt) {
    const { input, settings } = this;
    if (input.pressed('F3')) settings.set('showDebug', !settings.get('showDebug'));
    if (input.pressed('F4')) this.cycleQuality();

    const speed = LOOK_SPEED * settings.get('mouseSensitivity');
    const invert = settings.get('invertY') ? -1 : 1;
    this.yaw -= input.mouseX * speed;
    this.pitch = clamp(this.pitch - input.mouseY * speed * invert, -MAX_PITCH, MAX_PITCH);
    this.updateView();

    this.fade = this.fade < 0.002 ? 0 : damp(this.fade, 0, FADE_IN_SPEED, dt);
    this.gfx.setFade(this.fade);
  }

  updateView() {
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.sky.update(this.camera, this.time, this.gfx.pixelRatio);
    // Der Bereich mit Mondschatten wandert mit der Kamera mit.
    const p = this.camera.position;
    this.moonLight.target.position.copy(p);
    this.moonLight.position.copy(p).addScaledVector(MOON_DIRECTION, 120);
  }

  addLights() {
    this.scene.add(new THREE.HemisphereLight(NIGHT.ambientSky, NIGHT.ambientGround, NIGHT.ambientIntensity));

    const moon = new THREE.DirectionalLight(NIGHT.moonColor, NIGHT.moonIntensity);
    moon.name = 'Mondlicht';
    moon.castShadow = true;
    const cam = moon.shadow.camera;
    cam.left = -SHADOW_RANGE;
    cam.right = SHADOW_RANGE;
    cam.top = SHADOW_RANGE;
    cam.bottom = -SHADOW_RANGE;
    cam.near = 1;
    cam.far = 300;
    cam.updateProjectionMatrix();
    moon.shadow.bias = -0.0003;
    moon.shadow.normalBias = 0.05;
    this.scene.add(moon, moon.target);
    this.moonLight = moon;
  }

  cycleQuality() {
    const index = QUALITY_ORDER.indexOf(this.gfx.qualityName);
    const next = QUALITY_ORDER[(index + 1) % QUALITY_ORDER.length];
    this.gfx.setQuality(next);
    this.settings.set('quality', next);
    this.overlay.toast(`Grafikstufe: ${QUALITY[next].label}`);
  }

  onSettingChanged(key, value) {
    if (key === 'quality') {
      this.gfx.setQuality(value);
    } else if (key === 'showDebug') {
      this.overlay.setDebugVisible(value);
    } else if (key === 'fov') {
      this.camera.fov = value;
      this.camera.updateProjectionMatrix();
    }
  }

  // Zum Testen wählt ?quality=hoch in der Adresse eine Grafikstufe, ohne sie zu speichern.
  startQuality() {
    const fromUrl = new URLSearchParams(window.location.search).get('quality');
    return fromUrl && Object.hasOwn(QUALITY, fromUrl) ? fromUrl : this.settings.get('quality');
  }

  overlayState() {
    const info = this.gfx.renderer.info.render;
    return {
      locked: this.input.locked,
      dragMode: this.input.dragMode,
      dragging: this.input.dragging,
      calls: info.calls,
      triangles: info.triangles,
      quality: QUALITY[this.gfx.qualityName].label,
      pixelRatio: this.gfx.pixelRatio,
      renderWidth: Math.floor(this.gfx.width * this.gfx.pixelRatio),
      renderHeight: Math.floor(this.gfx.height * this.gfx.pixelRatio),
      position: this.camera.position,
      heading: (((-THREE.MathUtils.radToDeg(this.yaw)) % 360) + 360) % 360, // im Uhrzeigersinn ab Norden
      pitch: THREE.MathUtils.radToDeg(this.pitch),
    };
  }
}
