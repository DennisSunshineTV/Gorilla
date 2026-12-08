// Flugmodus aus dem Admin-Bereich: frei über und durch den Wald fliegen, um die Welt anzusehen.
// Nur die Entwicklungsversion lädt diese Datei.
import * as THREE from 'three';
import { clamp } from '../core/math.js';

const SPEED = 9; // Meter pro Sekunde
const BOOST = 4; // mit gedrückter Umschalttaste so viel schneller
const RESPONSE = 8; // wie schnell das Tempo den Tasten folgt (größer = direkter)
const MIN_CLEARANCE = 0.6; // nie tiefer als so viele Meter über dem Boden
const MAX_HEIGHT = 400;

export class FlyCamera {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.wish = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
  }

  /** Sofort anhalten, z. B. nach „Zurück zum Start“. */
  stop() {
    this.velocity.set(0, 0, 0);
  }

  /**
   * Bewegt position: W/S in Blickrichtung (auch nach oben und unten), A/D seitwärts,
   * Leertaste hoch, C runter. groundAt(x, z) liefert die Bodenhöhe, limit die halbe Breite der Welt.
   */
  update(dt, input, position, yaw, pitch, { groundAt, limit }) {
    const axis = (plus, minus) => Number(input.down(plus)) - Number(input.down(minus));
    const ahead = axis('KeyW', 'KeyS');
    const side = axis('KeyD', 'KeyA');
    const lift = axis('Space', 'KeyC');

    const cosPitch = Math.cos(pitch);
    this.forward.set(-Math.sin(yaw) * cosPitch, Math.sin(pitch), -Math.cos(yaw) * cosPitch);
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.wish.set(0, lift, 0).addScaledVector(this.forward, ahead).addScaledVector(this.right, side);
    if (this.wish.lengthSq() > 1) this.wish.normalize(); // schräg nicht schneller als geradeaus
    const fast = input.down('ShiftLeft') || input.down('ShiftRight');
    this.wish.multiplyScalar(SPEED * (fast ? BOOST : 1));

    this.velocity.lerp(this.wish, 1 - Math.exp(-RESPONSE * dt));
    position.addScaledVector(this.velocity, dt);

    position.x = clamp(position.x, -limit, limit);
    position.z = clamp(position.z, -limit, limit);
    const floor = groundAt(position.x, position.z) + MIN_CLEARANCE;
    if (position.y < floor) {
      position.y = floor;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    if (position.y > MAX_HEIGHT) {
      position.y = MAX_HEIGHT;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }
  }
}
