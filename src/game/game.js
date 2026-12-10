// Spielablauf: ein Nachtwald mit Gelände, Himmel, Mond, Bäumen und Wind, durch den man in der
// Ego-Perspektive läuft. Gesundheit, Ausdauer und Akku der Taschenlampe (F) zeigt das HUD; vor dem
// Startpunkt liegt ein verlassenes Lager, dessen Gegenstände man mit E benutzt. Schritte klingen je
// nach Untergrund, und jede Aktion meldet ein Geräusch für die KI. Irgendwo im Wald hat der Gorilla
// sein Revier: Er zieht dort umher, hört und sieht dich, sucht und jagt dich und greift an – mit der
// Faust oder im Sprung; in seiner Nähe wackelt bei jedem Schritt die Kamera. Nach dem Tod beginnt man
// neu. In der Entwicklungsversion kommt der Admin-Bereich (F2) mit Flugmodus dazu.
import * as THREE from 'three';
import { GameRenderer, QUALITY, QUALITY_ORDER } from '../core/renderer.js';
import { Input } from '../core/input.js';
import { Settings } from '../core/settings.js';
import { AudioEngine } from '../core/audio.js';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { Sky } from '../world/sky.js';
import { Terrain } from '../world/terrain.js';
import { Wind } from '../world/wind.js';
import { WindSound } from '../world/windsound.js';
import { Forest } from '../world/forest.js';
import { CollisionWorld } from '../world/collision.js';
import { PLAYER_RADIUS, Player } from './player.js';
import { Vitals } from './vitals.js';
import { PlayerSounds } from './playersounds.js';
import { Flashlight } from './flashlight.js';
import { StartCamp } from './interactables.js';
import { Interaction } from './interaction.js';
import { ItemSounds } from './itemsounds.js';
import { NoiseField } from './noise.js';
import { FootstepSounds } from './footsteps.js';
import { SURFACES } from '../data/surfaces.js';
import { ACTION_NOISE, GAIT_LABEL, LANDING_MIN_SPEED, STEP_NOISE, TWIG_GAIT, landingNoise } from '../data/noise.js';
import { GORILLA } from '../data/gorilla.js';
import { NavGrid } from '../gorilla/pathfinder.js';
import { createTerritory } from '../gorilla/territory.js';
import { Gorilla } from '../gorilla/gorilla.js';
import { Overlay } from '../ui/overlay.js';
import { Hud } from '../ui/hud.js';

const WORLD_SEED = 1337; // gleicher Startwert = gleiche Welt
const SPRINT_FOV = 5; // so viel Grad weiter wird das Blickfeld beim Sprinten
const LOOK_SPEED = 0.0022; // Drehung (Bogenmaß) pro Pixel Mausbewegung bei Empfindlichkeit 1
const MAX_PITCH = THREE.MathUtils.degToRad(85);
const SHADOW_RANGE = 60; // Halbe Kantenlänge des Bereichs mit Mondschatten (Meter)
const FADE_IN_SPEED = 1.4;
const START_VIEW = { yaw: 0.45, pitch: 0.1 }; // Blick über die Wiese, den Mond links oben (Bogenmaß, Yaw 0 = Norden)
const BREATH_SWAY = 0.012; // so weit hebt und senkt sich die Sicht außer Atem (Meter)
const HURT_ROLL = 0.08; // Treffer: kurzer Ruck zur Seite (Bogenmaß)
const DEATH_FALL_TIME = 1.1; // so lange sinkt die Sicht nach dem Tod zu Boden (s)
const DEATH_EYE = 0.3; // Augenhöhe am Boden liegend
const DEATH_ROLL = 1.25; // so weit kippt die Sicht dabei zur Seite (Bogenmaß)
const DEATH_DARKNESS = 0.55; // so dunkel wird das Bild nach dem Tod (1 = schwarz)
const RESTART_DELAY = 2.2; // erst danach beginnen Klick oder Leertaste neu – passend zum Hinweis im HUD
const BREATH_NOISE_FROM = 0.35; // ab dieser Atemnot ist das Keuchen für die KI zu hören (0 … 1)
// Schritte des Gorillas lassen die Kamera wackeln: voll bis near Meter, ab far gar nicht mehr. Ein kurzer,
// gedämpfter Stoß nach unten (drop, Meter) mit leichtem Nicken (pitch, Bogenmaß).
const SHAKE = { near: 2, far: 16, drop: 0.025, pitch: 0.007, fade: 9, frequency: 13, max: 1.3 }; // max: im Galopp stärker
const HIT_TOP = 0.15; // Treffer zählen bis so weit über den Augen (Kopf)
const HIT_SHAKE = 1.6; // so hart ruckt die Sicht bei einem Treffer des Gorillas
const VISIT_DISTANCE = 8; // Admin: so weit vom Gorilla entfernt kommt man an bzw. erscheint er vor einem (Meter)

const _forward = new THREE.Vector3();
const _up = new THREE.Vector3();

// Nach dem Tod steuert niemand mehr – der Körper fällt nur noch.
const NO_CONTROLS = Object.freeze({ forward: 0, right: 0, sprint: false, sneak: false, crouchToggle: false, jump: false, yaw: 0 });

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
    this.hurtKick = 0; // −1 … 1: Ruck nach einem Treffer, klingt schnell ab
    this.deathTime = 0; // Sekunden seit dem Tod
    this.deathSide = 1; // zu welcher Seite die Sicht nach dem Tod kippt
    this.bodyFell = false; // Aufprall nach dem Tod schon zu hören
    this.shake = 0; // 0 … 1: Kamerawackeln nach einem Schritt des Gorillas, klingt schnell ab
    this.shakeTime = 0; // Sekunden seit dem letzten Stoß
    // Steuerbefehle für den Spieler, jedes Bild neu aus den Tasten gefüllt
    this.controls = { forward: 0, right: 0, sprint: false, sneak: false, crouchToggle: false, jump: false, yaw: 0 };
    this.playerInvisible = false; // Admin: Der Gorilla sieht dich nicht
    // Was der Gorilla vom Spieler wahrnehmen könnte – jedes Bild neu gefüllt (senseTarget). Was er davon
    // wirklich erfährt, entscheiden seine Sinne (gorilla/senses.js).
    this.target = {
      x: 0, y: 0, z: 0, height: 1.7, vx: 0, vz: 0, speed: 0, crouch: 0, sneaking: false, moving: false, grounded: true,
      present: true, visible: true, eye: null, look: { x: 0, y: 0, z: -1 }, view: { x: 0, z: -1 },
      light: 0, lamp: null, beam: null, lantern: { x: 0, z: 0, glow: 0 }, fog: NIGHT.fogDensity,
    };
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
    this.vitals = new Vitals();
    this.playerSounds = new PlayerSounds(this.audio);
    this.noise = new NoiseField();
    this.footsteps = new FootstepSounds(this.audio);
    this.surface = 'moss'; // Untergrund unter den Füßen, nach jedem Schritt neu bestimmt
    this.player.onStep = (gait) => this.onStep(gait);
    // Stürze tun weh – nur nicht, wenn man aus dem Flugmodus fällt. Zu hören ist die Landung immer.
    this.player.onLand = (impactSpeed, fromFlight) => {
      if (!fromFlight) this.vitals.fall(impactSpeed);
      this.onLanded(impactSpeed);
    };
    this.vitals.onDamage = (amount) => this.onHurt(amount);
    this.vitals.onDeath = (cause) => this.onDeath(cause);

    await step(0.65, 'Mond und Sterne gehen auf …');
    this.sky = new Sky({ moonDirection: MOON_DIRECTION, zenith: new THREE.Color(NIGHT.zenith), horizon });
    this.scene.add(this.sky.group);
    this.addLights();

    await step(0.7, 'Jemand hat hier ein Lager zurückgelassen …');
    // Vor applyQuality: Der Renderer gibt der Lampe dort ihre Schattenauflösung.
    this.itemSounds = new ItemSounds(this.audio);
    this.flashlight = new Flashlight({ terrain: this.terrain, collision: this.collision });
    this.flashlight.onEmpty = () => this.overlay.toast('Der Akku ist leer – die Lampe ist aus');
    this.scene.add(this.flashlight.group);
    this.camp = new StartCamp({
      terrain: this.terrain,
      collision: this.collision,
      startYaw: START_VIEW.yaw,
      ctx: {
        flashlight: this.flashlight,
        sounds: this.itemSounds,
        toast: (text) => this.overlay.toast(text),
        noise: (position, radius, label) => this.noise.emit(position, radius, label),
      },
    });
    this.scene.add(this.camp.group);
    this.collision.addCircles(this.camp.colliders); // Kiste und Baumstumpf halten auf …
    for (const c of this.camp.colliders) this.forest.clearGround(c.x, c.z, c.r); // … und dort wächst nichts heraus
    this.interaction = new Interaction(this.collision, this.camp.items);
    this.placeAtStart();

    await step(0.72, 'Irgendwo im Wald regt sich etwas …');
    // Wegfindung: Stämme, Felsen und das Lager sperren Felder – so breit, wie der Gorilla ist
    this.nav = new NavGrid({ size: this.terrain.size, cell: GORILLA.navCell, clearance: GORILLA.radius });
    for (const c of [...this.forest.colliders, ...this.camp.colliders]) this.nav.blockCircle(c.x, c.z, c.r);
    this.territory = createTerritory({ terrain: this.terrain, forest: this.forest, nav: this.nav, seed: WORLD_SEED });
    this.gorilla = new Gorilla({
      terrain: this.terrain,
      collision: this.collision,
      nav: this.nav,
      territory: this.territory,
      forest: this.forest,
      noise: this.noise,
      audio: this.audio,
      seed: WORLD_SEED,
      // Jede Entscheidung mit Grund in der Konsole – nur in der Entwicklungsversion
      log: import.meta.env.DEV ? (text) => console.info(`[Gorilla] ${text}`) : null,
    });
    this.gorilla.onStep = (strength, at) => this.onGorillaStep(strength, at);
    this.gorilla.onStrike = (attack, point, from, push) => this.strikePlayer(attack, point, from, push);
    this.scene.add(this.gorilla.group);
    this.target.eye = this.camera.position;
    this.target.lamp = this.flashlight.light.position;
    this.target.beam = this.flashlight.aim;
    // Die Lampe sieht ihn als Fläche: Aus der Nähe leuchtet sie gedämpft, wie bei Stämmen, und zielt auf ihn.
    this.flashlight.obstacle = (origin, dir, max) => this.gorilla.rayHit(origin, dir, max);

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
    this.hud = new Hud(this.ui);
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
    this.admin?.update(dt); // z. B. Geräusche als Ringe (nur Entwicklungsversion)
    this.gfx.render(this.time);
    this.overlay.update(dt, this.overlayState());
    this.hud.update(dt, this.vitals, this.flashlight, this.interaction.prompt);
    this.input.endFrame();
  }

  update(dt) {
    const { input, settings, vitals } = this;
    if (input.pressed('F2') && this.admin) this.admin.toggle();
    if (input.pressed('F3')) settings.set('showDebug', !settings.get('showDebug'));
    if (input.pressed('F4')) this.cycleQuality();
    if (input.pressed('KeyM')) this.toggleSound();

    if (vitals.dead) {
      this.deathTime += dt;
      if (this.deathTime > RESTART_DELAY && (input.pressed('Space') || input.pressed('MouseLeft'))) this.restart();
    } else {
      this.look();
      if (input.pressed('KeyF')) this.toggleFlashlight();
    }

    this.wind.update(dt);
    this.noise.update(dt, this.wind.strength); // Wind überdeckt Geräusche
    // vor dem Spieler: Läuft er in ihn hinein, wird der Spieler weggeschoben
    this.gorilla.update(dt, this.camera.position, this.senseTarget());
    this.move(dt);
    this.updateVitals(dt);
    this.updateShake(dt);
    this.updateView();
    this.updateListener();
    // Lampe und Blickziel erst, wenn die Kamera für dieses Bild steht
    this.flashlight.update(dt, this.camera);
    this.camp.update(dt);
    this.interaction.update(this.camera, !vitals.dead);
    if (input.pressed('KeyE')) this.interaction.use();
    this.forest.update(this.camera.position, this.scene.fog.density);
    const p = this.camera.position;
    this.windSound.update(dt, this.yaw, p.y - this.terrain.heightAt(p.x, p.z));

    this.fade = this.fade < 0.002 ? 0 : damp(this.fade, 0, FADE_IN_SPEED, dt);
    if (vitals.dead) this.fade = Math.max(this.fade, DEATH_DARKNESS * smoothstep(0.4, 2.8, this.deathTime));
    this.gfx.setFade(this.fade);
  }

  /** Mausbewegung → Blickrichtung. */
  look() {
    const { input, settings } = this;
    const speed = LOOK_SPEED * settings.get('mouseSensitivity');
    const invert = settings.get('invertY') ? -1 : 1;
    this.yaw -= input.mouseX * speed;
    this.pitch = clamp(this.pitch - input.mouseY * speed * invert, -MAX_PITCH, MAX_PITCH);
  }

  move(dt) {
    const p = this.camera.position;
    const { player, vitals } = this;
    if (this.flyCam) {
      this.flyCam.update(dt, this.input, p, this.yaw, this.pitch, this.flyLimits);
      player.follow(p); // schaltet man den Flugmodus aus, fällt der Spieler von hier
    } else {
      player.update(dt, vitals.dead ? NO_CONTROLS : this.readControls());
      if (player.jumped) this.onJump();
      this.gorilla.pushOut(player.position, PLAYER_RADIUS, player.velocity); // durch ihn hindurch geht es nicht
      p.copy(player.position).add(player.eye);
      if (vitals.dead) {
        // Die Sicht sinkt zu Boden; der Aufprall ist zu hören.
        const fall = smoothstep(0, DEATH_FALL_TIME, this.deathTime);
        p.y = lerp(p.y, player.position.y + DEATH_EYE, fall);
        if (!this.bodyFell && this.deathTime > DEATH_FALL_TIME * 0.8) {
          this.bodyFell = true;
          this.playerSounds.bodyFall(0.6);
        }
      } else {
        // Außer Atem hebt und senkt sich die Sicht mit jedem Atemzug.
        p.y += Math.sin(vitals.breathPhase * Math.PI * 2) * BREATH_SWAY * vitals.breathless;
      }
    }
    this.updateFov(dt);
  }

  /** Tasten → Steuerbefehle. Pfeiltasten gehen wie W A S D. Sprinten und Springen brauchen Ausdauer. */
  readControls() {
    const { input, controls, vitals } = this;
    const held = (...codes) => codes.some((code) => input.down(code));
    controls.forward = Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'));
    controls.right = Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'));
    controls.sprint = held('ShiftLeft', 'ShiftRight') && vitals.canSprint;
    controls.sneak = held('AltLeft', 'AltRight');
    controls.crouchToggle = input.pressed('KeyC');
    // Aus dem Ducken richtet die Leertaste nur auf – das geht auch erschöpft.
    controls.jump = input.pressed('Space') && (vitals.canJump || this.player.crouching);
    controls.yaw = this.yaw;
    return controls;
  }

  /** Gesundheit und Ausdauer fortschreiben; daraus Atem, Herzschlag und Bildeffekte. */
  updateVitals(dt) {
    const { vitals, player } = this;
    const onFoot = !this.flyCam;
    vitals.update(dt, {
      sprinting: onFoot && player.sprinting && player.speed > 2,
      moving: onFoot && player.speed > 0.3,
      jumped: onFoot && player.jumped,
    });
    if (vitals.breathStart) {
      this.playerSounds.breath(1 / vitals.breathRate, vitals.breathless);
      // Wer keucht, ist in der Nähe zu hören – auch im Versteck.
      if (vitals.breathless > BREATH_NOISE_FROM) this.noise.emit(this.camera.position, ACTION_NOISE.breath * vitals.breathless, 'Keuchen');
    }
    if (vitals.beat) this.playerSounds.heartbeat(vitals.lowHealth);

    this.hurtKick = damp(this.hurtKick, 0, 6, dt);
    const pulse = Math.exp(-vitals.sinceBeat * 7); // springt bei jedem Schlag auf 1 und klingt ab
    const tired = smoothstep(0.55, 1, vitals.breathless);
    this.gfx.setCondition(vitals.hurt, vitals.lowHealth, vitals.lowHealth > 0 ? pulse : 0, tired);
    // Nach Treffern klingt die Welt kurz dumpf, nach dem Tod immer dumpfer.
    const deathMuffle = vitals.dead ? 0.85 * smoothstep(0, 2.5, this.deathTime) : 0;
    this.audio.setMuffle(Math.max(vitals.hurt * 0.55, deathMuffle));
  }

  /** Ein Fuß setzt auf: Klang je Untergrund und Gangart, dazu ein Geräusch für die KI. Auf Laub knackt manchmal ein Ast. */
  onStep(gait) {
    if (this.vitals.dead) return;
    const p = this.player.position;
    this.surface = this.terrain.surfaceAt(p.x, p.z);
    const ground = SURFACES[this.surface];
    this.footsteps.step(this.surface, gait);
    this.noise.emit(p, STEP_NOISE[gait] * ground.loudness, `${GAIT_LABEL[gait]} auf ${ground.label}`);
    if (Math.random() < ground.twigs * TWIG_GAIT[gait]) {
      this.footsteps.twig();
      this.noise.emit(p, ACTION_NOISE.twig, 'Ast geknackt');
    }
  }

  /** Absprung: Der Boden unter dem Fuß ist zu hören – nach Flugmodus oder Neustart neu bestimmt. */
  onJump() {
    const p = this.player.position;
    this.surface = this.terrain.surfaceAt(p.x, p.z);
    this.footsteps.jump(this.surface);
    this.noise.emit(p, ACTION_NOISE.jump * SURFACES[this.surface].loudness, 'Absprung');
  }

  /** Landung nach Sprung oder Sturz: je härter, desto lauter. Kleine Hüpfer übertönt schon der nächste Schritt. */
  onLanded(impactSpeed) {
    if (impactSpeed < LANDING_MIN_SPEED) return;
    const p = this.player.position;
    this.surface = this.terrain.surfaceAt(p.x, p.z);
    this.footsteps.land(this.surface, clamp(impactSpeed / 11, 0.3, 1));
    this.noise.emit(p, landingNoise(impactSpeed) * SURFACES[this.surface].loudness, 'Landung');
  }

  /**
   * Was der Gorilla vom Spieler wahrnehmen könnte: Ort, Tempo, Haltung, Blick, Licht von Lampe und Laterne,
   * Nebel. Im Flugmodus und nach dem Tod ist der Spieler nicht da; „unsichtbar“ (Admin) sieht er nicht.
   */
  senseTarget() {
    const { player, target: t } = this;
    const present = !this.flyCam && !this.vitals.dead;
    t.present = present;
    t.visible = present && !this.playerInvisible;
    t.x = player.position.x;
    t.y = player.position.y;
    t.z = player.position.z;
    t.height = player.eye.y;
    t.vx = player.velocity.x;
    t.vz = player.velocity.z;
    t.speed = player.speed;
    t.crouch = player.crouch;
    t.sneaking = player.gait === 'sneak';
    t.moving = player.speed > 0.3;
    t.grounded = player.onGround;
    const cos = Math.cos(this.pitch);
    t.look.x = -Math.sin(this.yaw) * cos;
    t.look.y = Math.sin(this.pitch);
    t.look.z = -Math.cos(this.yaw) * cos;
    t.view.x = -Math.sin(this.yaw);
    t.view.z = -Math.cos(this.yaw);
    t.light = this.flashlight.level;
    const lantern = this.camp.lantern;
    t.lantern.x = lantern.light.position.x;
    t.lantern.z = lantern.light.position.z;
    t.lantern.glow = lantern.glow;
    t.fog = this.scene.fog.density;
    return t;
  }

  /** Der Gorilla setzt eine Hand oder einen Fuß auf: In seiner Nähe wackelt die Kamera, je näher, desto mehr. */
  onGorillaStep(strength, at) {
    const p = this.camera.position;
    const near = 1 - smoothstep(SHAKE.near, SHAKE.far, Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z));
    const shake = Math.min(SHAKE.max, strength * near);
    if (shake <= this.shake) return;
    this.shake = shake;
    this.shakeTime = 0;
  }

  /**
   * Trifft der Angriff des Gorillas? Sein Punkt (Faust oder Brust) muss den Körper des Spielers berühren –
   * eine senkrechte Säule von den Füßen bis über die Augen –, und zwischen seinen Schultern (from) und dir
   * darf kein Stamm oder Felsen stehen. Dann: Schaden je nach Schwierigkeitsgrad, ein Stoß, der dich
   * zurückwirft, und ein harter Ruck der Sicht. Im Flugmodus und tot trifft nichts.
   */
  strikePlayer(attack, point, from, push) {
    if (!this.target.present) return false;
    const p = this.player.position;
    const y = clamp(point.y, p.y, p.y + this.player.eye.y + HIT_TOP);
    if (Math.hypot(point.x - p.x, point.y - y, point.z - p.z) > attack.radius + PLAYER_RADIUS) return false;
    if (this.collision.raycast(from.x, from.z, p.x, p.z) < 1) return false; // nie durch Stämme hindurch
    this.vitals.damage(attack.damage * this.gorilla.senses.difficulty.damage, attack.cause);
    this.player.push(push.x * attack.knock, attack.lift, push.z * attack.knock);
    this.shake = Math.max(this.shake, HIT_SHAKE);
    this.shakeTime = 0;
    if (this.vitals.dead) this.gorilla.brain.victory();
    return true;
  }

  updateShake(dt) {
    this.shake = this.shake < 0.001 ? 0 : this.shake * Math.exp(-SHAKE.fade * dt);
    this.shakeTime += dt;
  }

  /** Ohren des Spielers an der Kamera – für Klänge mit Richtung wie die des Gorillas. */
  updateListener() {
    const q = this.camera.quaternion;
    this.audio.setListener(this.camera.position, _forward.set(0, 0, -1).applyQuaternion(q), _up.set(0, 1, 0).applyQuaternion(q));
  }

  onHurt(amount) {
    this.playerSounds.hurt(clamp(amount / 40, 0.25, 1));
    this.hurtKick = clamp(amount / 30, 0.3, 1) * (Math.random() < 0.5 ? -1 : 1);
  }

  onDeath(cause) {
    this.deathTime = 0;
    this.deathSide = Math.random() < 0.5 ? -1 : 1;
    this.bodyFell = false;
    if (this.flyCam) {
      this.flyCam = null;
      this.admin?.refresh();
    }
    this.hud.showDeath(cause);
  }

  /** Nach dem Tod: gesund zurück an den Startpunkt, das Bild blendet wie beim Spielbeginn ein. */
  restart() {
    // Derselbe Druck soll nicht gleich noch einen Sprung auslösen.
    this.input.consume('Space');
    this.input.consume('MouseLeft');
    this.vitals.reset();
    // Alles wie beim Spielbeginn: Lampe aus mit vollem Akku, Kiste zu, Batterien drin, Laterne brennt
    this.flashlight.reset();
    this.camp.reset();
    this.noise.reset();
    this.gorilla.reset(); // wieder im Nest
    this.hud.hideDeath();
    this.deathTime = 0;
    this.hurtKick = 0;
    this.shake = 0;
    this.placeAtStart();
    this.fade = 1;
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
    // Neigung zur Seite: kurzer Ruck bei Treffern, nach dem Tod kippt die Sicht weg.
    let roll = HURT_ROLL * this.hurtKick;
    if (this.vitals.dead) roll += this.deathSide * DEATH_ROLL * smoothstep(0, DEATH_FALL_TIME, this.deathTime);
    // Schritte des Gorillas: ein kurzer Stoß, der schnell abklingt (nicht im Flugmodus)
    let pitch = this.pitch;
    const p = this.camera.position;
    if (this.shake > 0 && !this.flyCam) {
      const wave = Math.cos(this.shakeTime * Math.PI * 2 * SHAKE.frequency);
      p.y -= SHAKE.drop * this.shake * wave;
      pitch -= SHAKE.pitch * this.shake * wave;
    }
    this.camera.rotation.set(pitch, this.yaw, roll);
    this.sky.update(this.camera, this.time, this.gfx.pixelRatio);
    // Der Bereich mit Mondschatten wandert mit der Kamera mit.
    this.moonLight.target.position.copy(p);
    this.moonLight.position.copy(p).addScaledVector(MOON_DIRECTION, 120);
  }

  /** Spieler auf den Startpunkt in der Lichtung, Blick wie beim Spielbeginn. */
  placeAtStart() {
    this.player.place(0, 0);
    this.surface = this.terrain.surfaceAt(0, 0);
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

  /**
   * Für den Admin-Bereich: Man steht ein Stück vor dem Gorilla und schaut ihn an. Im Flugmodus schwebt
   * man dort etwas über dem Boden.
   */
  goToGorilla() {
    const g = this.gorilla.position;
    const spot = { x: 0, z: 0 };
    // Vor ihm ist die erste Wahl, sonst reihum: eine Stelle ohne Stamm oder Felsen
    for (let k = 0; k < 12; k++) {
      const a = this.gorilla.heading + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
      spot.x = g.x + Math.sin(a) * VISIT_DISTANCE;
      spot.z = g.z + Math.cos(a) * VISIT_DISTANCE;
      if (!this.collision.resolveCircle({ x: spot.x, z: spot.z }, PLAYER_RADIUS + 0.2)) break;
    }
    if (this.flyCam) {
      this.camera.position.set(spot.x, this.terrain.heightAt(spot.x, spot.z) + 3, spot.z);
    } else {
      this.player.place(spot.x, spot.z);
      this.camera.position.copy(this.player.position).add(this.player.eye);
    }
    this.yaw = Math.atan2(spot.x - g.x, spot.z - g.z); // Blick zu ihm: vorwärts ist (−sin, −cos)
    this.pitch = -0.08;
    this.updateView();
  }

  /** Für den Admin-Bereich: Der Gorilla erscheint ein Stück vor einem, mit Blick zu einem. false, wenn dort kein Platz ist. */
  callGorilla() {
    const p = this.camera.position;
    const x = p.x - Math.sin(this.yaw) * VISIT_DISTANCE;
    const z = p.z - Math.cos(this.yaw) * VISIT_DISTANCE;
    const spot = this.nav.nearestFree(x, z, Math.round(12 / GORILLA.navCell)); // höchstens 12 m daneben
    if (!spot) return false;
    this.gorilla.teleport(spot.x, spot.z, Math.atan2(p.x - spot.x, p.z - spot.z));
    return true;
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

  /** F: Taschenlampe an oder aus. Bei leerem Akku klickt nur der Schalter. */
  toggleFlashlight() {
    const result = this.flashlight.toggle();
    this.itemSounds.click(result === 'on');
    this.noise.emit(this.camera.position, ACTION_NOISE.flashlight, 'Taschenlampe');
    if (result === 'empty') this.overlay.toast('Der Akku ist leer');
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
      surface: SURFACES[this.surface].label,
      vitals: this.vitals,
      flashlight: this.flashlight,
      interaction: this.interaction,
      noise: this.noise,
      gorilla: this.gorilla,
      position: this.camera.position,
      heading: (((-THREE.MathUtils.radToDeg(this.yaw)) % 360) + 360) % 360, // im Uhrzeigersinn ab Norden
      pitch: THREE.MathUtils.radToDeg(this.pitch),
    };
  }
}
