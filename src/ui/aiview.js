// Admin-Bereich: KI-Anzeige. Zeigt in der Welt, was der Gorilla vorhat und wahrnimmt: seinen geplanten Weg,
// sein Blickfeld (so weit, wie er dich gerade sähe – rot, sobald er dich sieht), wie weit er dich gehen
// hört, was er gehört hat (Linie zur vermuteten Stelle), die letzte bekannte Stelle, Verstecke, die er beim
// Suchen prüfen will, und deine frischen Fußspuren; dazu die Grenze seines Reviers und die Orte darin. Über
// ihm steht, was er tut, wie misstrauisch er ist und wie dringend seine Bedürfnisse sind. Alles ist durch
// Bäume und Hügel hindurch zu sehen. Gibt es nur in der Entwicklungsversion.
import * as THREE from 'three';
import { SEARCH, SIGHT } from '../data/gorilla.js';
import { STEP_NOISE } from '../data/noise.js';
import { SURFACES } from '../data/surfaces.js';

const LIFT = 0.3; // so hoch über dem Boden verlaufen alle Linien (Meter)
const STEP = 1; // alle so viele Meter folgt die Weglinie dem Gelände
const MAX_POINTS = 1024;
const MARKER = { height: 3.5, ring: 1.2, segments: 32 }; // Orte: Stange, Ring am Boden
const CLUE = { height: 2.2, ring: 0.8, segments: 24 }; // letzte bekannte Stelle
const BORDER_SEGMENTS = 160;
const LABEL_HEIGHT = 2.7; // Beschriftung des Gorillas über dem Boden
const FAN = { arc: 0.05, edge: 2, points: 600 }; // Blickfeld: Bogen alle 0,05 rad, Ränder alle 2 m Punkte
const HEARING_SEGMENTS = 64;
const SPOT = { ring: 0.7, segments: 16, max: 8 }; // Verstecke
const HEARD = { max: 40, cross: 0.6 }; // gehörte Geräusche
const MAX_TRACKS = 200;
const CLUE_KEEP = 20; // im Zustand Ruhig zeigt sie die letzte bekannte Stelle noch so lange (s)
const COLORS = {
  gorilla: '#ff7a5c', // Weg, Grenze und Beschriftung des Gorillas
  sight: '#f4f1e8', // Blickfeld …
  seeing: '#ff4d4d', // … sobald er dich sieht
  hearing: '#7fb0ff', // Hörweite und Gehörtes
  clue: '#ffe14d', // letzte bekannte Stelle
  spot: '#ffb36b', // Verstecke
  tracks: '#e0c98a', // deine Fußspuren
  nest: '#c9a2ff',
  food: '#9be07a',
  lookout: '#ffd36b',
  patrol: '#7fd4ff',
};

const _screen = new THREE.Vector3();

export class AiView {
  /** ui: Ebene für die Beschriftungen; camera: für deren Lage auf dem Bildschirm. noise: für die Hörweite. */
  constructor({ scene, ui, camera, terrain, gorilla, territory, noise }) {
    this.camera = camera;
    this.terrain = terrain;
    this.gorilla = gorilla;
    this.noise = noise;
    this.enabled = false;
    this.group = new THREE.Group();
    this.group.name = 'KI-Anzeige';
    this.group.visible = false;
    scene.add(this.group);

    this.pathLine = this.dynamic(THREE.Line, MAX_POINTS, COLORS.gorilla, 0.95);
    this.fanInner = this.dynamic(THREE.Line, FAN.points, COLORS.sight, 0.75);
    this.fanOuter = this.dynamic(THREE.Line, FAN.points, COLORS.sight, 0.25);
    this.hearing = this.dynamic(THREE.LineLoop, HEARING_SEGMENTS, COLORS.hearing, 0.5);
    this.heard = this.dynamic(THREE.LineSegments, HEARD.max * 6, COLORS.hearing, 0.9);
    this.clue = this.dynamic(THREE.LineSegments, 2 + CLUE.segments * 2, COLORS.clue, 0.95);
    this.spots = this.dynamic(THREE.LineSegments, SPOT.max * SPOT.segments * 2, COLORS.spot, 0.9);
    this.tracks = this.dynamic(THREE.Points, MAX_TRACKS, COLORS.tracks, 0.9);

    const { center, radius } = territory;
    this.group.add(overlay(new THREE.LineLoop(this.draped(center.x, center.z, radius, BORDER_SEGMENTS), lineMaterial(COLORS.gorilla, 0.35))));
    for (const place of territory.places) this.group.add(this.marker(place));

    this.layer = document.createElement('div');
    this.layer.className = 'ai-labels';
    this.layer.hidden = true;
    ui.append(this.layer);
    this.labels = territory.places.map((place) => ({
      el: this.label(place.label, COLORS[place.kind]),
      at: new THREE.Vector3(place.x, terrain.heightAt(place.x, place.z) + MARKER.height + 0.3, place.z),
    }));
    this.gorillaLabel = { el: this.label('', COLORS.gorilla), at: new THREE.Vector3() };
    this.clueLabel = { el: this.label('', COLORS.clue), at: new THREE.Vector3(), hidden: true };
    this.labels.push(this.gorillaLabel, this.clueLabel);
    this.text = '';
    this.clueText = '';
  }

  setEnabled(on) {
    this.enabled = on;
    this.group.visible = on;
    this.layer.hidden = !on;
  }

  /** Einmal pro Bild, wenn die Kamera für dieses Bild steht. */
  update() {
    if (!this.enabled) return;
    const { gorilla } = this;
    const senses = gorilla.senses;
    this.updatePath();
    this.updateFan();
    this.updateHearing();
    this.updateHeard();
    this.updateClue();
    this.updateSpots();
    this.updateTracks();
    const p = gorilla.position;
    this.gorillaLabel.at.set(p.x, p.y + LABEL_HEIGHT, p.z);
    const text = `${gorilla.brain.describe()}${gorilla.frozen ? ' · angehalten' : ''}\n${senses.describe()}\n${gorilla.brain.describeNeeds()}`;
    if (text !== this.text) {
      this.text = text;
      this.gorillaLabel.el.textContent = text;
    }
    this.camera.updateMatrixWorld();
    const width = window.innerWidth;
    const height = window.innerHeight;
    for (const label of this.labels) {
      const { el, at } = label;
      _screen.copy(at).project(this.camera);
      const visible = !label.hidden && _screen.z < 1 && Math.abs(_screen.x) < 1.1 && Math.abs(_screen.y) < 1.1;
      el.style.display = visible ? '' : 'none';
      if (visible) el.style.transform = `translate(${((_screen.x + 1) / 2) * width}px, ${((1 - _screen.y) / 2) * height}px) translate(-50%, -100%)`;
    }
  }

  /** Weglinie: von der Stelle des Gorillas über die restlichen Wegpunkte, dem Gelände folgend. */
  updatePath() {
    const { gorilla } = this;
    const positions = this.pathLine.geometry.attributes.position;
    let n = 0;
    if (gorilla.path) {
      let ax = gorilla.position.x;
      let az = gorilla.position.z;
      for (let i = gorilla.pathIndex; i < gorilla.path.length; i++) {
        const { x: bx, z: bz } = gorilla.path[i];
        n = this.segment(positions, n, ax, az, bx, bz, STEP, i !== gorilla.pathIndex);
        ax = bx;
        az = bz;
      }
    }
    finish(this.pathLine, n);
  }

  /**
   * Blickfeld: innen der Bereich, in dem er voll sieht, außen der Augenwinkel – so weit, wie er dich an
   * deinem Ort gerade sähe. Rot, solange er dich sieht.
   */
  updateFan() {
    const { gorilla } = this;
    const senses = gorilla.senses;
    const range = senses.range;
    const h = gorilla.heading;
    const ex = gorilla.position.x + Math.sin(h) * SIGHT.ahead;
    const ez = gorilla.position.z + Math.cos(h) * SIGHT.ahead;
    const color = senses.seeing ? COLORS.seeing : COLORS.sight;
    for (const [line, half] of [[this.fanInner, SIGHT.fov], [this.fanOuter, SIGHT.edge]]) {
      line.material.color.set(color);
      const positions = line.geometry.attributes.position;
      const view = gorilla.viewHeading;
      const left = view - half;
      const right = view + half;
      let n = this.segment(positions, 0, ex, ez, ex + Math.sin(left) * range, ez + Math.cos(left) * range, FAN.edge, false);
      const steps = Math.max(2, Math.ceil((right - left) / FAN.arc));
      for (let k = 1; k <= steps && n < FAN.points - 1; k++) {
        const a = left + ((right - left) * k) / steps;
        n = this.put(positions, n, ex + Math.sin(a) * range, ez + Math.cos(a) * range);
      }
      n = this.segment(positions, n, ex + Math.sin(right) * range, ez + Math.cos(right) * range, ex, ez, FAN.edge, true);
      finish(line, n);
    }
  }

  /** Hörweite: so weit hört er dich auf Gras gehen – bei Wind weniger weit. */
  updateHearing() {
    const { gorilla } = this;
    const radius = STEP_NOISE.walk * SURFACES.grass.loudness * (1 - this.noise.masking) * gorilla.senses.difficulty.senses;
    const positions = this.hearing.geometry.attributes.position;
    let n = 0;
    for (let i = 0; i < HEARING_SEGMENTS; i++) {
      const a = (i / HEARING_SEGMENTS) * Math.PI * 2;
      n = this.put(positions, n, gorilla.position.x + Math.cos(a) * radius, gorilla.position.z + Math.sin(a) * radius);
    }
    finish(this.hearing, n);
  }

  /** Gehörtes der letzten Sekunden: eine Linie von ihm zur Stelle, an der er es vermutet, dort ein Kreuz. */
  updateHeard() {
    const { gorilla } = this;
    const positions = this.heard.geometry.attributes.position;
    const p = gorilla.position;
    let n = 0;
    for (const h of gorilla.senses.heard) {
      if (n + 6 > HEARD.max * 6) break;
      const c = HEARD.cross;
      n = this.put(positions, n, p.x, p.z);
      n = this.put(positions, n, h.x, h.z);
      n = this.put(positions, n, h.x - c, h.z - c);
      n = this.put(positions, n, h.x + c, h.z + c);
      n = this.put(positions, n, h.x - c, h.z + c);
      n = this.put(positions, n, h.x + c, h.z - c);
    }
    finish(this.heard, n);
  }

  /** Letzte bekannte Stelle: Stange und Ring, dazu woher er sie kennt. */
  updateClue() {
    const { gorilla } = this;
    const senses = gorilla.senses;
    const clue = senses.clue;
    const show = clue && (gorilla.brain.state !== 'calm' || senses.time - clue.time < CLUE_KEEP);
    const positions = this.clue.geometry.attributes.position;
    let n = 0;
    if (show) {
      const ground = this.terrain.heightAt(clue.x, clue.z);
      positions.setXYZ(n++, clue.x, ground, clue.z);
      positions.setXYZ(n++, clue.x, ground + CLUE.height, clue.z);
      n = this.ring(positions, n, clue.x, clue.z, CLUE.ring, CLUE.segments);
      this.clueLabel.at.set(clue.x, ground + CLUE.height + 0.2, clue.z);
      const age = Math.round(senses.time - clue.time);
      const text = `${clue.kind === 'sight' ? (clue.label === 'gesehen' ? 'gesehen' : 'vermutet') : `gehört: ${clue.label}`}${age >= 1 ? ` · vor ${age} s` : ''}`;
      if (text !== this.clueText) {
        this.clueText = text;
        this.clueLabel.el.textContent = text;
      }
    }
    this.clueLabel.hidden = !show;
    finish(this.clue, n);
  }

  /** Verstecke, die er beim Suchen noch prüfen will – und das, zu dem er gerade geht. */
  updateSpots() {
    const brain = this.gorilla.brain;
    const positions = this.spots.geometry.attributes.position;
    let n = 0;
    if (brain.state === 'search') {
      const list = brain.mode === 'go' && brain.goalKind === 'spot' ? [brain.goal, ...brain.spots] : brain.spots;
      for (const spot of list.slice(0, SPOT.max)) n = this.ring(positions, n, spot.x, spot.z, SPOT.ring, SPOT.segments);
    }
    finish(this.spots, n);
  }

  /** Deine Fußspuren, solange sie frisch genug sind, dass er ihnen folgen könnte. */
  updateTracks() {
    const senses = this.gorilla.senses;
    const positions = this.tracks.geometry.attributes.position;
    let n = 0;
    for (const track of senses.tracks) {
      if (senses.time - track.time > SEARCH.trackAge || n >= MAX_TRACKS) continue;
      n = this.put(positions, n, track.x, track.z, 0.1);
    }
    finish(this.tracks, n);
  }

  // --- Bausteine ----------------------------------------------------------------------------

  /** Linie, Linienstücke oder Punkte mit einem Puffer für max Punkte, deren Inhalt sich jedes Bild ändert. */
  dynamic(Kind, max, color, opacity) {
    const geometry = new THREE.BufferGeometry();
    const attribute = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attribute);
    geometry.setDrawRange(0, 0);
    const material =
      Kind === THREE.Points
        ? new THREE.PointsMaterial({ color, size: 5, sizeAttenuation: false, transparent: true, opacity, depthTest: false, depthWrite: false })
        : lineMaterial(color, opacity);
    const object = overlay(new Kind(geometry, material));
    this.group.add(object);
    return object;
  }

  /** Ein Punkt knapp über dem Gelände. Gibt die nächste freie Stelle im Puffer zurück. */
  put(positions, n, x, z, lift = LIFT) {
    if (n >= positions.count) return n;
    positions.setXYZ(n, x, this.terrain.heightAt(x, z) + lift, z);
    return n + 1;
  }

  /** Strecke (ax, az) → (bx, bz) alle step Meter dem Gelände folgend; skipFirst: ohne den Anfangspunkt. */
  segment(positions, n, ax, az, bx, bz, step, skipFirst) {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = skipFirst ? 1 : 0; k <= steps; k++) n = this.put(positions, n, ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps);
    return n;
  }

  /** Kreis als Linienstücke (für LineSegments). */
  ring(positions, n, x, z, radius, segments) {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      n = this.put(positions, n, x + Math.cos(a0) * radius, z + Math.sin(a0) * radius);
      n = this.put(positions, n, x + Math.cos(a1) * radius, z + Math.sin(a1) * radius);
    }
    return n;
  }

  /** Ort: senkrechte Stange und ein Ring am Boden in der Farbe seiner Art. */
  marker(place) {
    const material = lineMaterial(COLORS[place.kind], 0.9);
    const group = new THREE.Group();
    group.name = place.label;
    const ground = this.terrain.heightAt(place.x, place.z);
    const pole = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(place.x, ground, place.z),
      new THREE.Vector3(place.x, ground + MARKER.height, place.z),
    ]);
    group.add(overlay(new THREE.Line(pole, material)));
    group.add(overlay(new THREE.LineLoop(this.draped(place.x, place.z, MARKER.ring, MARKER.segments), material)));
    return group;
  }

  /** Kreis um (x, z) mit dem Radius radius, knapp über dem Gelände. */
  draped(x, z, radius, segments) {
    const points = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const px = x + Math.cos(a) * radius;
      const pz = z + Math.sin(a) * radius;
      points.push(new THREE.Vector3(px, this.terrain.heightAt(px, pz) + LIFT, pz));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }

  label(text, color) {
    const el = document.createElement('div');
    el.className = 'ai-label';
    el.style.color = color;
    el.textContent = text;
    this.layer.append(el);
    return el;
  }
}

/** Linien sind durch alles hindurch zu sehen und werden zuletzt gezeichnet. */
function lineMaterial(color, opacity) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
}

function overlay(object) {
  object.frustumCulled = false;
  object.renderOrder = 21;
  return object;
}

/** Nur die ersten n Punkte zeichnen und zur Grafikkarte schicken. */
function finish(object, n) {
  const geometry = object.geometry;
  const positions = geometry.attributes.position;
  geometry.setDrawRange(0, n);
  positions.clearUpdateRanges();
  positions.addUpdateRange(0, Math.max(n, 1) * 3);
  positions.needsUpdate = true;
}
