// Gegenstände, mit denen man etwas tun kann: anschauen und E drücken. Jeder Gegenstand sagt, was gerade
// möglich ist (prompt), und tut es (interact). Fürs Erste liegt vor dem Startpunkt ein verlassenes Lager:
// eine Kiste mit Batterien für die Taschenlampe und eine brennende Sturmlaterne auf einem Baumstumpf.
import * as THREE from 'three';
import { damp } from '../core/math.js';
import { MAX_BATTERY } from './flashlight.js';
import { ACTION_NOISE } from '../data/noise.js';
import { CRATE, LANTERN_FLAME_Y, STUMP_HEIGHT, createBatteries, createCrate, createLantern, createStump } from '../world/props.js';

const LID_OPEN = -1.95; // Deckel offen: lehnt etwas über die Senkrechte nach hinten (Bogenmaß)
const LID_TIME = 0.6; // so lange schwingt der Deckel auf (s); passt zum Anschlag-Geräusch
// Die Laterne steht direkt auf dem Stumpf. Mit der physikalischen Abnahme (decay 2) wäre das Holz
// darunter weiß überstrahlt und das Licht schon in 3 m kaum noch zu sehen – darum eine sanftere.
const LANTERN = { color: '#ff9b4f', intensity: 2.6, distance: 16, decay: 1 };

/**
 * Grundform. focus: Punkt, den man anschauen muss; size: Radius des Gegenstands (Meter) – große Dinge
 * trifft der Blick leichter. collider: der eigene Kreis in der Kollision, damit er die Sicht auf sich
 * selbst nicht verdeckt.
 */
class Interactable {
  constructor() {
    this.focus = new THREE.Vector3();
    this.size = 0.3;
    this.collider = null;
  }

  /** Was man gerade tun kann, als kurzer Text („Kiste öffnen“) – oder null, wenn nichts. */
  prompt() {
    return null;
  }

  interact() {}

  update() {}

  reset() {}
}

class SupplyCrate extends Interactable {
  constructor(model, ctx) {
    super();
    this.model = model;
    this.ctx = ctx;
    this.size = Math.hypot(CRATE.width, CRATE.depth) / 2;
    this.reset();
  }

  /** Weit genug offen, um hineinzugreifen. */
  get isOpen() {
    return this.opened && this.openTime > LID_TIME * 0.6;
  }

  prompt() {
    return this.opened ? null : 'Kiste öffnen';
  }

  interact() {
    this.opened = true;
    this.openTime = 0;
    this.ctx.sounds.crateOpen(LID_TIME);
    this.ctx.noise(this.focus, ACTION_NOISE.crate, 'Kiste geöffnet');
  }

  update(dt) {
    if (!this.opened) return;
    this.openTime += dt;
    // Erst anheben, dann fällt der Deckel nach hinten und federt am Anschlag kurz nach.
    const t = Math.min(this.openTime / LID_TIME, 1);
    const after = Math.max(0, this.openTime - LID_TIME);
    const bounce = after > 0 ? 0.1 * Math.exp(-9 * after) * Math.sin(after * 26) : 0;
    this.model.lid.rotation.x = LID_OPEN * (t * t * (3 - 2 * t)) + bounce;
  }

  reset() {
    this.opened = false;
    this.openTime = 0;
    this.model.lid.rotation.x = 0;
  }
}

class BatteryPack extends Interactable {
  constructor(model, ctx, crate) {
    super();
    this.model = model;
    this.ctx = ctx;
    this.crate = crate;
    this.size = 0.1;
    this.collider = crate.collider; // liegt in der Kiste
    this.reset();
  }

  prompt() {
    return this.taken || !this.crate.isOpen ? null : 'Batterien einlegen';
  }

  interact() {
    const { flashlight, toast, sounds, noise } = this.ctx;
    if (flashlight.battery >= MAX_BATTERY * 0.98) {
      toast('Der Akku der Lampe ist noch voll');
      return;
    }
    // Bis es ein Inventar gibt (Schritt 3.3), kommen die Batterien sofort in die Lampe.
    this.taken = true;
    this.model.visible = false;
    flashlight.refill();
    sounds.pickup();
    noise(this.focus, ACTION_NOISE.batteries, 'Batterien');
    toast('Neue Batterien eingelegt – Akku voll');
  }

  reset() {
    this.taken = false;
    this.model.visible = true;
  }
}

class Lantern extends Interactable {
  constructor(model, light, ctx) {
    super();
    this.model = model;
    this.light = light;
    this.ctx = ctx;
    this.size = 0.12;
    this.time = Math.random() * 10;
    this.reset();
  }

  prompt() {
    return this.lit ? 'Laterne löschen' : 'Laterne anzünden';
  }

  interact() {
    this.lit = !this.lit;
    const { sounds, noise } = this.ctx;
    if (this.lit) {
      sounds.ignite();
      noise(this.focus, ACTION_NOISE.match, 'Streichholz');
    } else {
      sounds.douse();
      noise(this.focus, ACTION_NOISE.douse, 'Laterne gelöscht');
    }
    this.wait = this.lit ? 0.25 : 0; // erst das Streichholz, dann fängt der Docht Feuer
  }

  update(dt) {
    this.time += dt;
    this.wait = Math.max(0, this.wait - dt);
    const want = this.lit && this.wait === 0 ? 1 : 0;
    this.glow = damp(this.glow, want, want ? 2.5 : 14, dt); // Anzünden dauert etwas, Löschen geht schnell
    if (this.glow < 0.003) this.glow = 0;
    // Die Flamme zuckt unruhig: mehrere Schwingungen übereinander
    const t = this.time;
    const flicker = 0.86 + 0.08 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7 + 1.3) + 0.03 * Math.sin(t * 41.3 + 0.7);
    const k = this.glow * flicker;
    this.light.intensity = LANTERN.intensity * k;
    this.model.glass.material.emissiveIntensity = 1.6 * k;
    this.model.flame.visible = k > 0.02;
    this.model.flame.scale.set(0.6 + 0.4 * this.glow, (0.4 + 0.6 * this.glow) * flicker, 0.6 + 0.4 * this.glow);
  }

  reset() {
    this.lit = true;
    this.wait = 0;
    this.glow = 1;
  }
}

/**
 * Verlassenes Lager vor dem Startpunkt. Die Plätze sind relativ zum Startblick angegeben
 * (ahead = Meter nach vorn, right = Meter nach rechts) und weichen Felsen und Stämmen aus.
 * ctx: { flashlight, sounds, toast, noise } – was die Gegenstände zum Wirken brauchen;
 * noise(position, reichweite, text) meldet ein Geräusch für die KI.
 */
export class StartCamp {
  constructor({ terrain, collision, ctx, startYaw }) {
    this.group = new THREE.Group();
    this.group.name = 'Lager';
    this.colliders = [];
    const forward = { x: -Math.sin(startYaw), z: -Math.cos(startYaw) };
    const right = { x: Math.cos(startYaw), z: -Math.sin(startYaw) };
    const spot = (ahead, side, radius) =>
      freeSpot(collision, forward.x * ahead + right.x * side, forward.z * ahead + right.z * side, radius);

    // Kiste: Vorderseite zum Startpunkt, etwas schräg
    const crateModel = createCrate();
    const c = spot(4, 1.6, 0.6);
    const crateY = lowestGround(terrain, c.x, c.z, CRATE.width / 2) - 0.02;
    crateModel.group.position.set(c.x, crateY, c.z);
    crateModel.group.rotation.y = Math.atan2(-c.x, -c.z) + 0.35;
    const crate = new SupplyCrate(crateModel, ctx);
    crate.collider = { x: c.x, z: c.z, r: 0.45, h: CRATE.height }; // h: über die Kiste hinweg kann man sehen
    crate.focus.set(c.x, crateY + CRATE.height, c.z);

    // Batterien liegen in der Kiste
    const batteryModel = createBatteries();
    batteryModel.position.set(0.12, crateModel.inside, 0.02);
    batteryModel.rotation.y = 0.5;
    crateModel.group.add(batteryModel);
    crateModel.group.updateMatrixWorld(true);
    const batteries = new BatteryPack(batteryModel, ctx, crate);
    batteryModel.getWorldPosition(batteries.focus);
    batteries.focus.y += 0.02;

    // Baumstumpf mit Laterne
    const s = spot(5.2, -1.3, 0.6);
    const stump = createStump(7);
    const stumpY = lowestGround(terrain, s.x, s.z, 0.3) - 0.03;
    stump.position.set(s.x, stumpY, s.z);
    stump.rotation.y = 1.1;
    const lanternModel = createLantern();
    lanternModel.group.position.set(s.x + 0.06, stumpY + STUMP_HEIGHT, s.z - 0.04);
    lanternModel.group.rotation.y = 0.4;
    const light = new THREE.PointLight(LANTERN.color, LANTERN.intensity, LANTERN.distance, LANTERN.decay);
    light.name = 'Laternenlicht';
    light.position.set(lanternModel.group.position.x, lanternModel.group.position.y + LANTERN_FLAME_Y, lanternModel.group.position.z);
    const lantern = new Lantern(lanternModel, light, ctx);
    lantern.collider = { x: s.x, z: s.z, r: 0.36, h: STUMP_HEIGHT + LANTERN_FLAME_Y * 2 };
    lantern.focus.copy(light.position);

    this.group.add(crateModel.group, stump, lanternModel.group, light);
    this.colliders.push(crate.collider, lantern.collider);
    this.items = [crate, batteries, lantern];
    this.lantern = lantern; // ihr Schein verrät dich dem Gorilla
  }

  update(dt) {
    for (const item of this.items) item.update(dt);
  }

  /** Alles wie beim Spielbeginn: Kiste zu, Batterien drin, Laterne brennt. */
  reset() {
    for (const item of this.items) item.reset();
  }
}

/** Tiefster Geländepunkt unter einem Gegenstand – so schwebt keine Ecke über dem Boden. */
function lowestGround(terrain, x, z, radius) {
  let low = terrain.heightAt(x, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    low = Math.min(low, terrain.heightAt(x + Math.cos(a) * radius, z + Math.sin(a) * radius));
  }
  return low;
}

/** Nächster Platz um (x, z), an dem im Umkreis radius kein Stamm und kein Felsen steht. */
function freeSpot(collision, x, z, radius) {
  const isFree = (px, pz) => {
    let free = true;
    collision.near(px, pz, radius, (circle) => {
      if (Math.hypot(px - circle.x, pz - circle.z) < circle.r + radius) free = false;
    });
    return free;
  };
  if (isFree(x, z)) return { x, z };
  for (let ring = 1; ring <= 8; ring++) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * ring * 0.5;
      const pz = z + Math.sin(a) * ring * 0.5;
      if (isFree(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}
