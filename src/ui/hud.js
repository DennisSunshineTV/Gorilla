// HUD: Gesundheit, Ausdauer und Akku der Taschenlampe als schmale Balken unten links, ein Punkt in der
// Bildmitte mit dem Hinweis, was E mit dem angeschauten Gegenstand tut, und der Bildschirm nach dem Tod.
// Volle Balken blenden sich nach kurzer Zeit aus – im dunklen Wald soll wenig vom Bild ablenken. Den
// Akku zeigt das HUD kurz nach dem Umschalten und dauerhaft, sobald er zur Neige geht.
import { damp } from '../core/math.js';
import { MAX_HEALTH, MAX_STAMINA } from '../game/vitals.js';

const LINGER = 2.5; // so lange bleibt ein Balken nach der letzten Änderung sichtbar (s)
const LAG_DELAY = 0.5; // so lange steht verlorene Gesundheit noch hell da, bevor der Balken nachrutscht (s)

// Eigene, einfache Zeichen: ein Herz aus zwei Bögen, ein Blitz und eine Batterie mit Pol
const ICON = {
  health: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.5L1.6 7.6A3.5 3.5 0 1 1 8 5.5A3.5 3.5 0 1 1 14.4 7.6Z"/></svg>',
  stamina: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 0.8L3 9H7.2L6.2 15.2L13 7H8.8Z"/></svg>',
  battery:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M0.8 4.2H13.2V11.8H0.8Z M2.4 5.8V10.2H11.6V5.8Z M14 6.4H15.4V9.6H14Z"/></svg>',
};

export class Hud {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="meter health" title="Gesundheit">${ICON.health}<div class="track"><div class="lag"></div><div class="fill"></div></div></div>
      <div class="meter stamina" title="Ausdauer">${ICON.stamina}<div class="track"><div class="fill"></div></div></div>
      <div class="meter battery" title="Akku der Taschenlampe">${ICON.battery}<div class="track"><div class="fill"></div></div></div>`;
    this.aimEl = document.createElement('div');
    this.aimEl.className = 'aim';
    this.promptEl = document.createElement('div');
    this.promptEl.className = 'prompt';
    this.promptEl.innerHTML = '<kbd>E</kbd><span></span>';
    this.promptLabel = this.promptEl.querySelector('span');
    this.promptText = '';
    this.deathEl = document.createElement('div');
    this.deathEl.className = 'death';
    this.deathEl.innerHTML = `
      <h1>Du bist tot</h1>
      <p class="cause"></p>
      <p class="again">Klicke oder drücke die <kbd>Leertaste</kbd>, um neu zu beginnen.</p>`;
    root.append(this.el, this.aimEl, this.promptEl, this.deathEl);
    this.health = this.meter('.health');
    this.stamina = this.meter('.stamina');
    this.battery = this.meter('.battery');
  }

  meter(selector) {
    const el = this.el.querySelector(selector);
    return {
      el,
      fill: el.querySelector('.fill'),
      lag: el.querySelector('.lag'), // nur bei der Gesundheit
      value: 1,
      shownFill: 1,
      lagValue: 1,
      shownLag: 1,
      lagWait: 0,
      linger: 0,
      visible: false,
    };
  }

  /** Einmal pro Bild. prompt: was E gerade tut („Kiste öffnen“) oder '' für nichts. */
  update(dt, vitals, flashlight, prompt) {
    const dead = vitals.dead;
    this.updateMeter(this.health, vitals.health / MAX_HEALTH, dt, dead);
    this.updateMeter(this.stamina, vitals.stamina / MAX_STAMINA, dt, dead);
    // Der Akku sinkt, solange die Lampe brennt – darum zählt hier nicht jede Änderung, sondern das Umschalten.
    this.updateMeter(this.battery, flashlight.charge, dt, dead, flashlight.sinceChange < LINGER || flashlight.low);
    // classList.toggle mit festem Wert ändert nichts, wenn die Klasse schon stimmt – das kostet nichts.
    this.health.el.classList.toggle('low', vitals.lowHealth > 0);
    this.stamina.el.classList.toggle('exhausted', vitals.exhausted);
    this.battery.el.classList.toggle('lit', flashlight.on);
    this.battery.el.classList.toggle('low', flashlight.low);
    this.battery.el.classList.toggle('critical', flashlight.critical);
    this.aimEl.classList.toggle('hidden', dead);
    this.setPrompt(dead ? '' : prompt);
  }

  /**
   * Füllt einen Balken und blendet ihn ein oder aus. Ohne wanted ist er sichtbar, solange er nicht voll
   * ist oder sich vor Kurzem geändert hat; wanted (true/false) bestimmt das stattdessen selbst.
   */
  updateMeter(m, value, dt, hidden, wanted = null) {
    if (Math.abs(value - m.value) > 1e-4) {
      if (value < m.value && m.lagValue <= m.value + 1e-4) m.lagWait = LAG_DELAY; // neuer Verlust: kurz stehen lassen
      m.value = value;
      m.linger = LINGER;
    } else {
      m.linger = Math.max(0, m.linger - dt);
    }
    setScale(m, 'fill', 'shownFill', value);

    if (m.lag) {
      if (value >= m.lagValue) m.lagValue = value;
      else if (m.lagWait > 0) m.lagWait -= dt;
      else m.lagValue = damp(m.lagValue, value, 4, dt);
      setScale(m, 'lag', 'shownLag', m.lagValue);
    }

    const visible = !hidden && (wanted ?? (value < 0.999 || m.linger > 0));
    if (visible !== m.visible) {
      m.visible = visible;
      m.el.classList.toggle('on', visible);
    }
  }

  /** Hinweis unter dem Punkt in der Mitte; beim Ausblenden bleibt der letzte Text stehen, bis er verschwunden ist. */
  setPrompt(text) {
    if (text === this.promptText) return;
    this.promptText = text;
    if (text) this.promptLabel.textContent = text;
    this.promptEl.classList.toggle('on', Boolean(text));
    this.aimEl.classList.toggle('target', Boolean(text));
  }

  showDeath(cause) {
    this.deathEl.querySelector('.cause').textContent = cause;
    this.deathEl.classList.add('on');
  }

  hideDeath() {
    this.deathEl.classList.remove('on');
  }
}

/** Breite eines Balkens über scaleX – das zwingt den Browser nicht, die Seite neu zu setzen. */
function setScale(m, part, shownKey, value) {
  const shown = m[shownKey];
  // Winzige Änderungen auslassen, aber leer und voll immer genau zeigen
  if (value === shown || (Math.abs(value - shown) < 0.002 && value > 0 && value < 1)) return;
  m[shownKey] = value;
  m[part].style.transform = `scaleX(${value.toFixed(4)})`;
}
