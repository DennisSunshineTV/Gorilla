// Spielablauf: ein Nachtwald mit Gelände, Himmel, Mond, Bäumen und Wind, durch den man in der
// Ego-Perspektive läuft. In der Entwicklungsversion kommt der Admin-Bereich (F2) mit Flugmodus dazu.
import * as THREE from 'three';
import { GameRenderer, QUALITY, QUALITY_ORDER } from '../core/renderer.js';
import { Input } from '../core/input.js';
import { Settings } from '../core/settings.js';
import { AudioEngine } from '../core/audio.js';
import { clamp, damp } from '../core/math.js';
import { Sky } from '../world/sky.js';
import { Terrain } from '../world/terrain.js';
import { Wind } from '../world/wind.js';
import { WindSound } from '../world/windsound.js';
import { Forest } from '../world/forest.js';
import { CollisionWorld } from '../world/collision.js';
import { Player } from './player.js';
import { Overlay } from '../ui/overlay.js';

const WORLD_SEED = 1337; // gleicher Startwert = gleiche Welt
const SPRINT_FOV = 5; // so viel Grad weiter wird das Blickfeld beim Sprinten
const LOOK_SPEED = 0.0022; // Drehung (Bogenmaß) pro Pixel Mausbewegung bei Empfindlichkeit 1
const MAX_PITCH = THREE.MathUtils.degToRad(85);
const SHADOW_RANGE = 60; // Halbe Kantenlänge des Bereichs mit Mondschatten (Meter)
const FADE_IN_SPEED = 1.4;
const START_VIEW = { yaw: 0.45, pitch: 0.1 }; // Blick über die Wiese, den Mond links oben (Bogenmaß, Yaw 0 = Norden)

// Stimmung der Nacht
const NIGHT = {
  zenith: '#020409', // Himmel oben
  horizon: '#111c23', // Himmel am Horizont, zugleich Nebelfarbe
  fogDensity: 0.02,
  moonColor: '#b6c4f5',
  moonIntensity: 2.6,
  ambientSky: '#2e4060', // Grundhelligkeit von oben …
  ambientGround: '#141710', // … und vom Boden
  ambientIntensity: 2.4, // hellt auch die Schatten der Bäume so weit auf, dass man den Boden erkennt
};

// Richtung zum Mond: im Nordwesten, gut 30° über dem Horizont (Norden = −Z, Osten = +X).
// Stünde er tiefer, lägen die Schatten der Bäume über der ganzen Lichtung.
const MOON_DIRECTION = new THREE.Vector3(-0.47, 0.53, -0.706).normalize();

// Zum Mond hin öffnet sich die Lichtung zu einer Wiese – so sieht man ihn über den Bäumen.
const MEADOW_DIRECTION = new THREE.Vector3(MOON_DIRECTION.x, 0, MOON_DIRECTION.z).normalize();

// Wartet bis zum nächsten Bild, damit der Ladebalken zwischendurch gezeichnet wird.
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

export class Game {
  constructor({ canvas, ui, onProgress = () => {} }) {
    this.canvas = canvas;
    this.ui = ui;
    this.onProgress = onProgress;
    this.time = 0;
    this.lastFrame = 0;
    this.yaw = START_VIEW.yaw; // Blickrichtung links/rechts
    this.pitch = START_VIEW.pitch; // Blick hoch/runter
    this.fade = 1;
    this.admin = null; // Admin-Bereich, nur in der Entwicklungsversion
    this.flyCam = null; // gesetzt, solange der Flugmodus an ist
    this.fovKick = 0; // 0 … 1: weiteres Blickfeld beim Sprinten
    // Steuerbefehle für den Spieler, jedes Bild neu aus den Tasten gefüllt
    this.controls = { forward: 0, right: 0, sprint: false, sneak: false, crouchToggle: false, jump: false, yaw: 0 };
    this.loop = this.loop.bind(this);
  }

  async init() {
    const step = async (fraction, text) => {
      this.onProgress(fraction, text);
      await nextFrame();
    };

    await step(0.05, 'Einstellungen werden geladen …');
    this.settings = new Settings();
    this.audio = new AudioEngine(this.settings); // der Ton startet erst mit dem ersten Klick oder Tastendruck

    this.scene = new THREE.Scene();
    const horizon = new THREE.Color(NIGHT.horizon);
    this.scene.background = horizon;
    this.scene.fog = new THREE.FogExp2(horizon, NIGHT.fogDensity);
    this.camera = new THREE.PerspectiveCamera(this.settings.get('fov'), window.innerWidth / window.innerHeight, 0.1, 1200);
    this.camera.rotation.order = 'YXZ'; // erst nach links/rechts drehen, dann neigen

    await step(0.15, 'Grafik wird vorbereitet …');
    this.gfx = new GameRenderer(this.canvas, this.scene, this.camera);

    await step(0.3, 'Gelände entsteht …');
    this.terrain = new Terrain({ seed: WORLD_SEED, maxAnisotropy: this.gfx.maxAnisotropy });
    this.scene.add(this.terrain.mesh);
    this.flyLimits = { groundAt: (x, z) => this.terrain.heightAt(x, z), limit: this.terrain.size / 2 - 2 };

    await step(0.45, 'Der Wald wächst …');
    this.wind = new Wind();
    this.windSound = new WindSound(this.audio, this.wind);
    this.forest = new Forest({ terrain: this.terrain, wind: this.wind, seed: WORLD_SEED, opening: MEADOW_DIRECTION });
    this.scene.add(this.forest.group);
    this.collision = new CollisionWorld();
    this.collision.addCircles(this.forest.colliders); // Stämme und große Felsen halten auf
    this.player = new Player({ terrain: this.terrain, collision: this.collision });

    await step(0.65, 'Mond und Sterne gehen auf …');
    this.sky = new Sky({ moonDirection: MOON_DIRECTION, zenith: new THREE.Color(NIGHT.zenith), horizon });
    this.scene.add(this.sky.group);
    this.addLights();
    this.placeAtStart();

    await step(0.75, 'Bildeffekte werden eingerichtet …');
    this.applyQuality(this.startQuality());
    this.input = new Input(this.canvas);
    if (import.meta.env.DEV) {
      // Nur beim Entwickeln geladen – in der veröffentlichten Fassung fehlt der Admin-Bereich ganz.
      const { AdminPanel } = await import('../ui/admin.js');
      this.admin = new AdminPanel(this.ui, this);
    }
    this.overlay = new Overlay(this.ui, { admin: Boolean(this.admin) });
    this.overlay.setDebugVisible(this.settings.get('showDebug'));
    this.settings.onChange((key, value) => this.onSettingChanged(key, value));
    window.addEventListener('resize', () => this.gfx.resize());
    this.forest.update(this.camera.position, this.scene.fog.density);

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
    if (input.pressed('F2') && this.admin) this.admin.toggle();
    if (input.pressed('F3')) settings.set('showDebug', !settings.get('showDebug'));
    if (input.pressed('F4')) this.cycleQuality();
    if (input.pressed('KeyM')) this.toggleSound();

    const speed = LOOK_SPEED * settings.get('mouseSensitivity');
    const invert = settings.get('invertY') ? -1 : 1;
    this.yaw -= input.mouseX * speed;
    this.pitch = clamp(this.pitch - input.mouseY * speed * invert, -MAX_PITCH, MAX_PITCH);

    this.wind.update(dt);
    this.move(dt);
    this.updateView();
    this.forest.update(this.camera.position, this.scene.fog.density);
    const p = this.camera.position;
    this.windSound.update(dt, this.yaw, p.y - this.terrain.heightAt(p.x, p.z));

    this.fade = this.fade < 0.002 ? 0 : damp(this.fade, 0, FADE_IN_SPEED, dt);
    this.gfx.setFade(this.fade);
  }

  move(dt) {
    const p = this.camera.position;
    if (this.flyCam) {
      this.flyCam.update(dt, this.input, p, this.yaw, this.pitch, this.flyLimits);
      this.player.follow(p); // schaltet man den Flugmodus aus, fällt der Spieler von hier
    } else {
      this.player.update(dt, this.readControls());
      p.copy(this.player.position).add(this.player.eye);
    }
    this.updateFov(dt);
  }

  /** Tasten → Steuerbefehle. Pfeiltasten gehen wie W A S D. */
  readControls() {
    const { input, controls } = this;
    const held = (...codes) => codes.some((code) => input.down(code));
    controls.forward = Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'));
    controls.right = Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'));
    controls.sprint = held('ShiftLeft', 'ShiftRight');
    controls.sneak = held('AltLeft', 'AltRight');
    controls.crouchToggle = input.pressed('KeyC');
    controls.jump = input.pressed('Space');
    controls.yaw = this.yaw;
    return controls;
  }

  /** Beim Sprinten wird das Blickfeld etwas weiter – das verstärkt das Gefühl von Tempo. */
  updateFov(dt) {
    const sprinting = !this.flyCam && this.player.sprinting && this.player.speed > 4;
    const kick = damp(this.fovKick, sprinting ? 1 : 0, 4, dt);
    if (Math.abs(kick - this.fovKick) < 1e-4) return;
    this.fovKick = kick;
    this.camera.fov = this.settings.get('fov') + SPRINT_FOV * kick;
    this.camera.updateProjectionMatrix();
  }

  updateView() {
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.sky.update(this.camera, this.time, this.gfx.pixelRatio);
    // Der Bereich mit Mondschatten wandert mit der Kamera mit.
    const p = this.camera.position;
    this.moonLight.target.position.copy(p);
    this.moonLight.position.copy(p).addScaledVector(MOON_DIRECTION, 120);
  }

  /** Spieler auf den Startpunkt in der Lichtung, Blick wie beim Spielbeginn. */
  placeAtStart() {
    this.player.place(0, 0);
    this.camera.position.copy(this.player.position).add(this.player.eye);
    this.yaw = START_VIEW.yaw;
    this.pitch = START_VIEW.pitch;
    this.updateView();
  }

  /** Für den Admin-Bereich: zurück zum Startpunkt, der Flugmodus bleibt, wie er ist. */
  resetToStart() {
    this.flyCam?.stop();
    this.placeAtStart();
  }

  /** Für den Admin-Bereich: Nebeldichte (größer = dichter). Der Wald passt seine Sichtweite selbst an. */
  setFogDensity(density) {
    this.scene.fog.density = clamp(density, 0.001, 0.2);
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

  applyQuality(name) {
    this.gfx.setQuality(name);
    this.forest.setQuality(this.gfx.qualityName); // der Renderer ersetzt unbekannte Namen durch „mittel“
  }

  cycleQuality() {
    const index = QUALITY_ORDER.indexOf(this.gfx.qualityName);
    const next = QUALITY_ORDER[(index + 1) % QUALITY_ORDER.length];
    this.applyQuality(next);
    this.settings.set('quality', next);
    this.overlay.toast(`Grafikstufe: ${QUALITY[next].label}`);
  }

  toggleSound() {
    const muted = !this.settings.get('muted');
    this.settings.set('muted', muted);
    this.overlay.toast(muted ? 'Ton aus' : 'Ton an');
  }

  onSettingChanged(key, value) {
    if (key === 'quality') {
      this.applyQuality(value);
    } else if (key === 'muted' || key.startsWith('volume')) {
      this.audio.applyVolumes();
    } else if (key === 'showDebug') {
      this.overlay.setDebugVisible(value);
    } else if (key === 'fov') {
      this.camera.fov = value + SPRINT_FOV * this.fovKick;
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
      forest: this.forest.stats,
      wind: this.wind.strength,
      sound: this.audio, // Zustand und Pegel liest die Debug-Anzeige nur, wenn sie sichtbar ist
      flying: Boolean(this.flyCam),
      player: this.player,
      position: this.camera.position,
      heading: (((-THREE.MathUtils.radToDeg(this.yaw)) % 360) + 360) % 360, // im Uhrzeigersinn ab Norden
      pitch: THREE.MathUtils.radToDeg(this.pitch),
    };
  }
}
