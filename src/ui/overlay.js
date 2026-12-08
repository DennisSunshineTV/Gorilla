// Einblendungen: Bedienhinweis, kurze Meldungen und die Debug-Anzeige (F3).

/** Bedienhinweise; F2 erscheint nur, wenn es den Admin-Bereich gibt (Entwicklungsversion). */
function createHints(admin) {
  const keys = `${admin ? '<kbd>F2</kbd> Admin · ' : ''}<kbd>F3</kbd> Debug-Anzeige · <kbd>F4</kbd> Grafikstufe · <kbd>M</kbd> Ton`;
  const move =
    '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> gehen · <kbd>Shift</kbd> sprinten · ' +
    '<kbd>Alt</kbd> schleichen · <kbd>C</kbd> ducken · <kbd>Leertaste</kbd> springen';
  return {
    click:
      '<b>Klicke ins Bild</b>, um dich mit der Maus umzusehen.<br>' +
      `<span class="sub">${move}</span><br>` +
      `<span class="sub"><kbd>Esc</kbd> Maus freigeben · ${keys}</span>`,
    drag:
      'Halte die <b>linke Maustaste</b> gedrückt und bewege die Maus, um dich umzusehen.<br>' +
      `<span class="sub">${move}</span><br>` +
      `<span class="sub">${keys}</span>`,
  };
}

const COMPASS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];

// Zahl mit deutschem Dezimalkomma
const num = (value, digits = 0) => value.toFixed(digits).replace('.', ',');

/** Zustand des Tons mit Pegel am Ausgang (dB: 0 = Höchstwert, −20 = deutlich leiser). */
function soundText(audio) {
  const status = audio.status;
  if (status !== 'läuft') return status;
  const db = audio.levelDb();
  return `läuft · Pegel ${Number.isFinite(db) ? `${num(db)} dB` : 'still'}`;
}

/** Gesundheit, Ausdauer und Puls, dazu Besonderheiten wie Erschöpfung. */
function vitalsText(v) {
  if (v.dead) return `tot · ${v.cause}`;
  const extra = [v.exhausted && 'erschöpft', v.invulnerable && 'unverwundbar', v.infiniteStamina && 'Ausdauer unbegrenzt'];
  return [
    `Gesundheit ${Math.ceil(v.health)}`,
    `Ausdauer ${Math.ceil(v.stamina)}`,
    `Puls ${Math.round(v.heartRate)}`,
    ...extra.filter(Boolean),
  ].join(' · ');
}

function box(className) {
  const el = document.createElement('div');
  el.className = className;
  return el;
}

export class Overlay {
  constructor(root, { admin = false } = {}) {
    this.hints = createHints(admin);
    this.hint = box('hint');
    this.toastBox = box('toast');
    this.debug = box('debug');
    root.append(this.hint, this.toastBox, this.debug);
    this.hintMode = null;
    this.toastTime = 0;
    this.debugVisible = false;
    this.debugTimer = 0;
    this.fps = 0;
    this.frameMs = 0;
    this.fpsFrames = 0;
    this.fpsTime = 0;
  }

  setDebugVisible(visible) {
    this.debugVisible = visible;
    this.debug.classList.toggle('on', visible);
    this.debugTimer = 0; // beim nächsten Bild sofort füllen
  }

  toast(text, seconds = 1.8) {
    this.toastBox.textContent = text;
    this.toastBox.classList.add('on');
    this.toastTime = seconds;
  }

  update(dt, state) {
    // Nach dem Tod sagt der Todesbildschirm selbst, was zu tun ist.
    this.showHint(state.locked || state.dragging || state.vitals.dead ? '' : state.dragMode ? 'drag' : 'click');

    if (this.toastTime > 0) {
      this.toastTime -= dt;
      if (this.toastTime <= 0) this.toastBox.classList.remove('on');
    }

    // Bildrate über jeweils eine halbe Sekunde mitteln
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.frameMs = (this.fpsTime * 1000) / this.fpsFrames;
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }

    if (this.debugVisible) {
      this.debugTimer -= dt;
      if (this.debugTimer <= 0) {
        this.debugTimer = 0.25;
        this.debug.textContent = this.debugText(state);
      }
    }
  }

  showHint(mode) {
    if (mode === this.hintMode) return;
    this.hintMode = mode;
    this.hint.classList.toggle('hidden', mode === '');
    if (mode) this.hint.innerHTML = this.hints[mode];
  }

  debugText(s) {
    const p = s.position;
    const f = s.forest;
    const heading = Math.round(s.heading) % 360;
    return [
      'GORILLA · Schritt 1.2',
      `FPS       ${num(this.fps)} (${num(this.frameMs, 1)} ms)`,
      `Grafik    ${s.quality} · ${num(s.pixelRatio, 2)}× · ${s.renderWidth}×${s.renderHeight}`,
      `Zeichnen  ${s.calls} Aufrufe · ${num(s.triangles / 1000, 1)} Tsd. Dreiecke`,
      `Wald      ${f.near} Bäume nah · ${f.far} fern · ${f.ground} Pflanzen`,
      `Wind      ${num(s.wind * 100)} %`,
      `Ton       ${soundText(s.sound)}`,
      `Position  ${num(p.x, 1)} / ${num(p.y, 1)} / ${num(p.z, 1)}`,
      `Blick     ${heading}° ${COMPASS[Math.round(heading / 45) % 8]} · Neigung ${num(s.pitch)}°`,
      `Spieler   ${s.flying ? 'Flugmodus' : `${s.player.modeText} · ${num(s.player.speed, 1)} m/s`}`,
      `Zustand   ${vitalsText(s.vitals)}`,
      `Maus      ${s.locked ? 'eingefangen' : s.dragMode ? 'Ersatzmodus (Ziehen)' : 'frei'}`,
    ].join('\n');
  }
}
