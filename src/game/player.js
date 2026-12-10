// Spieler in der Ego-Perspektive: gehen, sprinten, schleichen, ducken, springen. Stämme und Felsen
// halten auf, den Boden liefert das Gelände. Die Kamera sitzt auf Augenhöhe und wippt leicht mit
// den Schritten. Tempo, Beschleunigung und Sprung orientieren sich an Abyssal.
//
// Schleichen (Alt) und Ducken (C) sind zwei Dinge: Schleichen macht leise, Ducken zusätzlich
// schwerer zu sehen – dafür ist man geduckt am langsamsten.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/math.js';

const SPEED = { walk: 3, sprint: 6, sneak: 1.6, crouch: 1.4 }; // Meter pro Sekunde
const STEP_LENGTH = { walk: 0.75, sprint: 1.05, sneak: 0.55, crouch: 0.5 }; // Meter je Schritt
const ACCEL_GROUND = 12; // wie schnell das Tempo am Boden den Tasten folgt
const ACCEL_AIR = 2.5; // in der Luft lässt sich kaum lenken
const GRAVITY = 18;
const MAX_FALL_SPEED = 50;
const JUMP_SPEED = 5; // ergibt knapp 70 cm Sprunghöhe
const JUMP_BUFFER = 0.15; // so lange vor der Landung gedrückt zählt der Sprung trotzdem (Sekunden)
const COYOTE_TIME = 0.1; // so lange nach dem Verlassen einer Kante darf man noch abspringen
export const PLAYER_RADIUS = 0.35; // Körper als Kreis von oben gesehen
const EYE = { stand: 1.7, crouch: 1.05 }; // Augenhöhe in Metern
const STEEP = 0.6; // ab dieser Steigung bergauf wird man langsamer
const SNAP_DOWN = 0.45; // bergab bis zu dieser Stufe am Boden bleiben, statt kurz abzuheben
const BOB_HEIGHT = 0.035; // wie weit die Kamera beim Gehen wippt (Meter)

const MODE_TEXT = {
  idle: 'steht',
  walk: 'geht',
  sprint: 'sprintet',
  sneak: 'schleicht',
  crouchIdle: 'geduckt',
  crouch: 'schleicht geduckt',
  jump: 'springt',
  fall: 'fällt',
};

export class Player {
  constructor({ terrain, collision }) {
    this.terrain = terrain;
    this.collision = collision;
    this.limit = terrain.size / 2 - 2; // Rand der Welt
    this.position = new THREE.Vector3(); // Füße
    this.velocity = new THREE.Vector3();
    this.eye = new THREE.Vector3(); // Kamera relativ zu den Füßen, mit Wippen
    this.onGround = true;
    this.airTime = 0;
    this.crouching = false;
    this.crouch = 0; // 0 = stehend, 1 = ganz geduckt (weicher Übergang)
    this.sprinting = false;
    this.sneaking = false;
    this.gait = 'walk';
    this.mode = 'idle';
    this.speed = 0;
    this.jumpBuffer = 0;
    this.jumped = false; // in diesem Bild abgesprungen (kostet Ausdauer)
    this.stepPhase = 0; // jede ganze Zahl = ein Fuß setzt auf
    this.bob = 0;
    this.landing = 0; // Einsacken nach einer Landung (Meter)
    this.fromFlight = false; // fällt gerade aus dem Flugmodus
    this.onStep = null; // (gangart) => {} bei jedem Schritt, für Geräusche
    this.onLand = null; // (aufpralltempo, ausDemFlug) => {} nach einem Sprung oder Sturz
  }

  get modeText() {
    return MODE_TEXT[this.mode];
  }

  /** Stellt den Spieler auf den Boden an (x, z). */
  place(x, z) {
    this.position.set(x, this.terrain.heightAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.onGround = true;
    this.airTime = 0;
    this.crouching = false;
    this.crouch = 0;
    this.jumpBuffer = 0;
    this.jumped = false;
    this.landing = 0;
    this.fromFlight = false;
    this.mode = 'idle';
    this.updateEye(0);
  }

  /**
   * Ein Stoß (z. B. ein Treffer des Gorillas): wirft den Spieler mit (vx, vz) m/s zur Seite und mit vy nach
   * oben. In der Luft lässt er sich kaum lenken – so fliegt er ein Stück. Ein Stoß richtet aus dem Ducken auf.
   */
  push(vx, vy, vz) {
    this.velocity.x = vx;
    this.velocity.z = vz;
    if (vy > 0) {
      this.velocity.y = Math.max(this.velocity.y, vy);
      this.onGround = false;
      this.airTime = COYOTE_TIME; // kein Sprung aus dem Stoß heraus
    }
    this.crouching = false;
  }

  /** Im Flugmodus hängt der Spieler an der Kamera; schaltet man ihn aus, fällt er von dort. */
  follow(cameraPosition) {
    this.position.set(cameraPosition.x, cameraPosition.y - EYE.stand, cameraPosition.z);
    this.velocity.set(0, 0, 0);
    this.onGround = false;
    this.airTime = COYOTE_TIME;
    this.crouching = false;
    this.crouch = 0;
    this.jumped = false;
    this.bob = 0;
    this.landing = 0;
    this.fromFlight = true;
    this.mode = 'fall';
    this.eye.set(0, EYE.stand, 0);
  }

  /**
   * c: { forward, right (je −1 … 1), sprint, sneak (gehalten), crouchToggle, jump (gerade gedrückt), yaw }
   */
  update(dt, c) {
    if (c.crouchToggle) this.crouching = !this.crouching;
    this.jumpBuffer = c.jump ? JUMP_BUFFER : Math.max(0, this.jumpBuffer - dt);
    this.jumped = false;

    let ix = c.right;
    let iz = c.forward;
    const length = Math.hypot(ix, iz);
    if (length > 1) {
      ix /= length;
      iz /= length;
    }
    const moving = length > 0.05;
    // Sprinten geht vorwärts und schräg vorwärts; es richtet aus dem Ducken auf.
    this.sprinting = c.sprint && moving && iz > 0.1;
    if (this.sprinting) this.crouching = false;
    this.sneaking = !this.sprinting && (c.sneak || this.crouching);
    this.gait = this.sprinting ? 'sprint' : this.crouching ? 'crouch' : c.sneak ? 'sneak' : 'walk';

    // Wunschrichtung in der Welt: vorwärts = (−sin, −cos), rechts = (cos, −sin)
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const wx = -sin * iz + cos * ix;
    const wz = -cos * iz - sin * ix;

    // Steile Hänge bergauf bremsen
    const { x, z } = this.position;
    const e = 0.5;
    const gx = (this.terrain.heightAt(x + e, z) - this.terrain.heightAt(x - e, z)) / (2 * e);
    const gz = (this.terrain.heightAt(x, z + e) - this.terrain.heightAt(x, z - e)) / (2 * e);
    const uphill = moving ? (wx * gx + wz * gz) / Math.max(Math.hypot(wx, wz), 1e-6) : 0;
    const slopeFactor = clamp(1 - Math.max(0, uphill - STEEP) * 1.5, 0.2, 1);

    const top = SPEED[this.gait] * slopeFactor;
    const accel = this.onGround ? ACCEL_GROUND : ACCEL_AIR;
    this.velocity.x = damp(this.velocity.x, wx * top, accel, dt);
    this.velocity.z = damp(this.velocity.z, wz * top, accel, dt);

    // Springen (aus dem Ducken richtet die Sprungtaste erst einmal auf)
    const canJump = (this.onGround || this.airTime < COYOTE_TIME) && this.velocity.y <= 0.01;
    if (this.jumpBuffer > 0 && canJump) {
      this.jumpBuffer = 0;
      if (this.crouching) {
        this.crouching = false;
      } else {
        this.velocity.y = JUMP_SPEED;
        this.onGround = false;
        this.airTime = COYOTE_TIME;
        this.jumped = true;
      }
    }
    this.velocity.y = Math.max(this.velocity.y - GRAVITY * dt, -MAX_FALL_SPEED);

    // Waagerecht in kleinen Schritten bewegen, damit man auch im Sprint nicht durch Stämme rutscht
    const travel = Math.hypot(this.velocity.x, this.velocity.z) * dt;
    const substeps = Math.max(1, Math.ceil(travel / 0.25));
    for (let i = 0; i < substeps; i++) {
      this.position.x += (this.velocity.x * dt) / substeps;
      this.position.z += (this.velocity.z * dt) / substeps;
      this.collision.resolveCircle(this.position, PLAYER_RADIUS, this.velocity);
    }
    this.position.x = clamp(this.position.x, -this.limit, this.limit);
    this.position.z = clamp(this.position.z, -this.limit, this.limit);

    // Senkrecht: Schwerkraft und Boden
    this.position.y += this.velocity.y * dt;
    const ground = this.terrain.heightAt(this.position.x, this.position.z);
    const wasOnGround = this.onGround;
    if (this.position.y <= ground) {
      if (!wasOnGround) this.land(-this.velocity.y);
      this.position.y = ground;
      this.velocity.y = 0;
      this.onGround = true;
    } else if (wasOnGround && this.velocity.y <= 0 && this.position.y - ground < SNAP_DOWN) {
      this.position.y = ground; // bergab am Boden bleiben
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    this.airTime = this.onGround ? 0 : this.airTime + dt;

    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (!this.onGround) this.mode = this.velocity.y > 0 ? 'jump' : 'fall';
    else if (this.speed < 0.3) this.mode = this.crouching ? 'crouchIdle' : 'idle';
    else this.mode = this.gait;

    // Schritte zählen: jede ganze Zahl der Phase ist ein Fuß, der aufsetzt
    if (this.onGround && this.speed > 0.3) {
      const before = Math.floor(this.stepPhase);
      this.stepPhase += (this.speed * dt) / STEP_LENGTH[this.gait];
      if (Math.floor(this.stepPhase) !== before) this.onStep?.(this.gait);
    }
    this.crouch = damp(this.crouch, this.crouching ? 1 : 0, 10, dt);
    this.bob = damp(this.bob, this.onGround ? clamp(this.speed / SPEED.walk, 0, 1.5) : 0, 8, dt);
    this.landing = damp(this.landing, 0, 7, dt);
    this.updateEye(c.yaw);
  }

  land(impactSpeed) {
    if (this.airTime > 0.25) this.landing = clamp(impactSpeed / 40, 0.03, 0.25);
    this.onLand?.(impactSpeed, this.fromFlight);
    this.fromFlight = false;
  }

  /** Kamera über den Füßen: Augenhöhe je nach Ducken, dazu Wippen beim Gehen und Einsacken nach Landungen. */
  updateEye(yaw) {
    const height = lerp(EYE.stand, EYE.crouch, this.crouch);
    const amplitude = BOB_HEIGHT * this.bob * (this.sprinting ? 1.4 : 1);
    const phase = this.stepPhase * Math.PI;
    const dip = Math.cos(phase) ** 2; // am tiefsten, wenn ein Fuß aufsetzt
    const sway = Math.sin(phase) * amplitude * 0.5; // abwechselnd nach links und rechts
    this.eye.set(Math.cos(yaw) * sway, height - amplitude * dip - this.landing, -Math.sin(yaw) * sway);
  }
}
