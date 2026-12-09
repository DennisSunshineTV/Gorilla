// Interaktion: Was schaut der Spieler gerade an, und was kann er damit tun? Ein Gegenstand gilt als
// angeschaut, wenn er in Reichweite liegt, ungefähr in der Bildmitte und kein Stamm oder Felsen
// dazwischensteht. Von mehreren gewinnt der, der am genauesten in der Mitte liegt. E benutzt ihn.
import * as THREE from 'three';

const REACH = 2.3; // Meter vom Auge bis zum Rand des Gegenstands
const AIM_SLACK = 0.12; // so viele Meter neben dem Gegenstand zählt der Blick noch als Treffer
const MIN_ANGLE = 0.09; // Bogenmaß (gut 5°): auch kleine Gegenstände lassen sich so leicht anschauen

export class Interaction {
  constructor(collision, items) {
    this.collision = collision;
    this.items = items;
    this.target = null; // angeschauter Gegenstand oder null
    this.prompt = ''; // was man mit ihm tun kann, z. B. „Kiste öffnen“
    this.distance = 0;
    this.view = new THREE.Vector3();
    this.toItem = new THREE.Vector3();
  }

  /** Einmal pro Bild, nachdem die Kamera steht. enabled = false (z. B. tot): nichts auswählbar. */
  update(camera, enabled = true) {
    this.target = null;
    this.prompt = '';
    if (!enabled) return;
    const eye = camera.position;
    camera.getWorldDirection(this.view);
    let best = Infinity;
    for (const item of this.items) {
      const text = item.prompt();
      if (!text) continue;
      this.toItem.subVectors(item.focus, eye);
      const distance = this.toItem.length();
      if (distance - item.size > REACH || distance < 1e-3) continue;
      const angle = this.view.angleTo(this.toItem);
      const tolerance = Math.max(MIN_ANGLE, Math.atan2(item.size + AIM_SLACK, distance));
      if (angle > tolerance) continue;
      const score = angle / tolerance + distance * 0.05; // genau in der Mitte zählt mehr als nah
      if (score >= best || !this.inSight(eye, item)) continue;
      best = score;
      this.target = item;
      this.prompt = text;
      this.distance = distance;
    }
  }

  /** Steht kein Stamm oder Felsen zwischen Auge und Gegenstand? Der eigene Kreis zählt nicht. */
  inSight(eye, item) {
    const own = item.collider;
    return this.collision.raycast(eye.x, eye.z, item.focus.x, item.focus.z, own ? (circle) => circle === own : null) >= 1;
  }

  /** E gedrückt: benutzt den angeschauten Gegenstand. Gibt true zurück, wenn es einen gab. */
  use() {
    if (!this.target) return false;
    this.target.interact();
    return true;
  }
}
