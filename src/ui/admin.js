// Admin-Bereich (F2): Werkzeuge zum Ansehen und Einstellen der Welt. Es gibt ihn nur in der
// Entwicklungsversion (npm run dev) – die veröffentlichte Fassung enthält diese Datei nicht.
import { FlyCamera } from '../game/flycam.js';
import { DIFFICULTY } from '../data/difficulty.js';
import { AiView } from './aiview.js';
import { NoiseView } from './noiseview.js';

const STATES = { calm: 'Ruhig', alert: 'Wachsam', search: 'Suchend', hunt: 'Jagend', attack: 'Angreifend' };

// Zahl mit deutschem Dezimalkomma
const num = (value, digits = 0) => value.toFixed(digits).replace('.', ',');

export class AdminPanel {
  constructor(root, game) {
    this.game = game;
    this.visible = false;
    this.el = document.createElement('div');
    this.el.className = 'admin';
    this.el.innerHTML = `
      <header>
        <h2>Admin <small>nur Entwicklungsversion</small></h2>
        <button type="button" class="close" data-id="close" title="Schließen (F2)" aria-label="Schließen">×</button>
      </header>
      <label class="check"><input type="checkbox" data-id="fly"> Flugmodus</label>
      <p class="note"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> fliegen · <kbd>Shift</kbd> schneller<br>
        <kbd>Leertaste</kbd> hoch · <kbd>C</kbd> runter</p>
      <button type="button" data-id="reset">Zurück zum Start</button>
      <label>
        <span class="row">Nebel <span data-id="fogValue"></span></span>
        <input type="range" data-id="fog" min="0.002" max="0.06" step="0.001">
      </label>
      <label>
        <span class="row">Wind <span data-id="windValue"></span></span>
        <input type="range" data-id="wind" min="0" max="1" step="0.01">
      </label>
      <h3>Spieler</h3>
      <label class="check"><input type="checkbox" data-id="godmode"> Unverwundbar</label>
      <label class="check"><input type="checkbox" data-id="endless"> Ausdauer unbegrenzt</label>
      <div class="buttons">
        <button type="button" data-id="damage">Schaden −25</button>
        <button type="button" data-id="heal">Heilen</button>
      </div>
      <h3>Taschenlampe und Lager</h3>
      <label class="check"><input type="checkbox" data-id="endlessBattery"> Akku unbegrenzt</label>
      <div class="buttons">
        <button type="button" data-id="batteryFull">Akku voll</button>
        <button type="button" data-id="batteryLow">Akku 10 %</button>
      </div>
      <button type="button" data-id="resetCamp">Lager zurücksetzen</button>
      <p class="note">Bei 10 % ist das Licht schwach und flackert. „Lager zurücksetzen“ schließt die Kiste,
        legt die Batterien zurück und zündet die Laterne an.</p>
      <h3>Gorilla</h3>
      <label class="check"><input type="checkbox" data-id="aiView"> KI-Anzeige</label>
      <label class="check"><input type="checkbox" data-id="gorillaFrozen"> Gorilla anhalten</label>
      <label class="check"><input type="checkbox" data-id="invisible"> Spieler unsichtbar</label>
      <div class="buttons">
        <button type="button" data-id="toGorilla">Zum Gorilla</button>
        <button type="button" data-id="gorillaHere">Gorilla zu mir</button>
      </div>
      <button type="button" data-id="gorillaNext">Nächstes Ziel</button>
      <p class="note">Die KI-Anzeige zeigt seinen Weg, sein Blickfeld (so weit, wie er dich gerade sähe),
        wie weit er dich gehen hört, was er gehört hat, die letzte bekannte Stelle, Verstecke und deine
        frischen Fußspuren, dazu die Grenze seines Reviers und die Orte darin. Jede Entscheidung steht mit
        Grund in der Konsole (<kbd>F12</kbd>).</p>
      <div class="caption">Zustand erzwingen</div>
      <div class="buttons">
        <button type="button" data-state="calm">${STATES.calm}</button>
        <button type="button" data-state="alert">${STATES.alert}</button>
      </div>
      <div class="buttons">
        <button type="button" data-state="search">${STATES.search}</button>
        <button type="button" data-state="hunt">${STATES.hunt}</button>
      </div>
      <button type="button" data-state="attack">${STATES.attack}</button>
      <p class="note">Wachsam und Suchend tun, als hätte er dort etwas gehört, wo du stehst; Jagend, als
        hätte er dich gerade erkannt. Angreifend schlägt sofort zu (bis 2,5 m) oder springt (bis 10 m, ab
        „Normal“) – sonst jagt er (beides nur zu Fuß).</p>
      <label>
        <span class="row">Schwierigkeit <span data-id="difficultyValue"></span></span>
        <select data-id="difficulty">${Object.entries(DIFFICULTY).map(([key, d]) => `<option value="${key}">${d.label}</option>`).join('')}</select>
      </label>
      <p class="note">Ändert Sicht- und Hörweite, Reaktionszeit, wie lange er dich verfolgt, und den Schaden
        seiner Angriffe. Anspringen gibt es ab „Normal“.</p>
      <h3>Geräusche</h3>
      <label class="check"><input type="checkbox" data-id="noiseRings"> Als Ringe zeigen</label>
      <label class="check"><input type="checkbox" data-id="silent"> Spieler unhörbar</label>
      <p class="note">Jeder Ring zeigt, wie weit ein Geräusch zu hören ist – bei Wind weniger weit. Gelb sind
        deine Geräusche, rot die des Gorillas. Unhörbar: Die KI hört dich nicht, du selbst hörst deine
        Schritte weiter.</p>
      <h3>Lautstärke <small>wird gespeichert</small></h3>
      <label>
        <span class="row">Gesamt <span data-id="masterValue"></span></span>
        <input type="range" data-id="master" min="0" max="1" step="0.01">
      </label>
      <label>
        <span class="row">Umgebung (Wind) <span data-id="ambienceValue"></span></span>
        <input type="range" data-id="ambience" min="0" max="1" step="0.01">
      </label>
      <label>
        <span class="row">Effekte (Schritte, Körper, Gorilla) <span data-id="effectsValue"></span></span>
        <input type="range" data-id="effects" min="0" max="1" step="0.01">
      </label>
      <p class="note"><kbd>M</kbd> schaltet den Ton aus und an. Klicke ins Bild, um dich wieder umzusehen.</p>`;
    root.append(this.el);

    const $ = (id) => this.el.querySelector(`[data-id="${id}"]`);
    this.fly = $('fly');
    this.fog = $('fog');
    this.fogValue = $('fogValue');
    this.wind = $('wind');
    this.windValue = $('windValue');
    this.godmode = $('godmode');
    this.endless = $('endless');
    this.endlessBattery = $('endlessBattery');
    this.aiViewToggle = $('aiView');
    this.gorillaFrozen = $('gorillaFrozen');
    this.invisible = $('invisible');
    this.difficulty = $('difficulty');
    this.difficultyValue = $('difficultyValue');
    this.noiseRings = $('noiseRings');
    this.silent = $('silent');
    this.noiseView = new NoiseView(game.scene, game.noise, game.terrain);
    this.aiView = new AiView({
      scene: game.scene,
      ui: root,
      camera: game.camera,
      terrain: game.terrain,
      gorilla: game.gorilla,
      territory: game.territory,
      noise: game.noise,
    });
    this.volumes = [
      { input: $('master'), value: $('masterValue'), key: 'volumeMaster' },
      { input: $('ambience'), value: $('ambienceValue'), key: 'volumeAmbience' },
      { input: $('effects'), value: $('effectsValue'), key: 'volumeEffects' },
    ];

    $('close').addEventListener('click', () => this.setVisible(false));
    this.fly.addEventListener('change', () => {
      game.flyCam = this.fly.checked ? new FlyCamera() : null;
      this.fly.blur(); // sonst schaltet die Leertaste (Hochfliegen) das Häkchen gleich wieder aus
      game.overlay.toast(this.fly.checked ? 'Flugmodus an' : 'Flugmodus aus');
    });
    $('reset').addEventListener('click', (e) => {
      game.resetToStart();
      e.currentTarget.blur();
      game.overlay.toast('Zurück am Startpunkt');
    });
    this.fog.addEventListener('input', () => {
      game.setFogDensity(Number(this.fog.value));
      this.showValues();
    });
    this.wind.addEventListener('input', () => {
      game.wind.base = Number(this.wind.value);
      this.showValues();
    });
    // Häkchen und Knöpfe geben den Fokus gleich wieder ab – sonst löst die Leertaste (Springen) sie erneut aus.
    this.godmode.addEventListener('change', () => {
      game.vitals.invulnerable = this.godmode.checked;
      this.godmode.blur();
      game.overlay.toast(this.godmode.checked ? 'Unverwundbar' : 'Wieder verwundbar');
    });
    this.endless.addEventListener('change', () => {
      game.vitals.infiniteStamina = this.endless.checked;
      this.endless.blur();
      game.overlay.toast(this.endless.checked ? 'Ausdauer unbegrenzt' : 'Ausdauer normal');
    });
    $('damage').addEventListener('click', (e) => {
      e.currentTarget.blur();
      const { vitals } = game;
      if (vitals.dead) game.overlay.toast('Schon tot – Klick oder Leertaste beginnt neu');
      else if (vitals.invulnerable) game.overlay.toast('Unverwundbar – kein Schaden');
      else vitals.damage(25, 'Durch den Admin-Bereich');
    });
    $('heal').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.overlay.toast(game.vitals.heal() ? 'Gesundheit und Ausdauer voll' : 'Schon tot – Klick oder Leertaste beginnt neu');
    });
    this.endlessBattery.addEventListener('change', () => {
      game.flashlight.infinite = this.endlessBattery.checked;
      this.endlessBattery.blur();
      game.overlay.toast(this.endlessBattery.checked ? 'Akku unbegrenzt' : 'Akku normal');
    });
    $('batteryFull').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.flashlight.refill();
      game.overlay.toast('Akku voll');
    });
    $('batteryLow').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.flashlight.setBattery(10);
      game.overlay.toast('Akku auf 10 %');
    });
    $('resetCamp').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.camp.reset();
      game.overlay.toast('Lager wie beim Spielbeginn');
    });
    this.aiViewToggle.addEventListener('change', () => {
      this.aiView.setEnabled(this.aiViewToggle.checked);
      this.aiViewToggle.blur();
      game.overlay.toast(this.aiViewToggle.checked ? 'KI-Anzeige an' : 'KI-Anzeige aus');
    });
    this.gorillaFrozen.addEventListener('change', () => {
      game.gorilla.frozen = this.gorillaFrozen.checked;
      this.gorillaFrozen.blur();
      game.overlay.toast(this.gorillaFrozen.checked ? 'Gorilla angehalten' : 'Gorilla läuft weiter');
    });
    $('toGorilla').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.goToGorilla();
      game.overlay.toast('Beim Gorilla');
    });
    $('gorillaHere').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.overlay.toast(game.callGorilla() ? 'Der Gorilla steht vor dir' : 'Hier ist kein Platz für den Gorilla');
    });
    $('gorillaNext').addEventListener('click', (e) => {
      e.currentTarget.blur();
      game.gorilla.brain.skip();
      game.overlay.toast('Gorilla: nächstes Ziel');
    });
    this.invisible.addEventListener('change', () => {
      game.playerInvisible = this.invisible.checked;
      this.invisible.blur();
      game.overlay.toast(this.invisible.checked ? 'Spieler unsichtbar' : 'Spieler wieder sichtbar');
    });
    for (const button of this.el.querySelectorAll('[data-state]')) {
      button.addEventListener('click', (e) => {
        e.currentTarget.blur();
        const state = button.dataset.state;
        const p = game.player.position;
        const ok = game.gorilla.brain.force(state, { x: p.x, z: p.z });
        const shown = ok ? STATES[game.gorilla.brain.state] : null;
        game.overlay.toast(ok ? `Gorilla: ${shown}` : `${STATES[state]} geht nur zu Fuß (nicht im Flugmodus)`);
      });
    }
    this.difficulty.addEventListener('change', () => {
      game.gorilla.senses.setDifficulty(this.difficulty.value);
      this.difficulty.blur();
      this.showValues();
      game.overlay.toast(`Schwierigkeit: ${game.gorilla.senses.difficulty.label}`);
    });
    this.noiseRings.addEventListener('change', () => {
      this.noiseView.setEnabled(this.noiseRings.checked);
      this.noiseRings.blur();
      game.overlay.toast(this.noiseRings.checked ? 'Geräusche als Ringe' : 'Ringe aus');
    });
    this.silent.addEventListener('change', () => {
      game.noise.silent = this.silent.checked;
      this.silent.blur();
      game.overlay.toast(this.silent.checked ? 'Spieler unhörbar' : 'Spieler wieder hörbar');
    });
    for (const volume of this.volumes) {
      volume.input.addEventListener('input', () => {
        game.settings.set(volume.key, Number(volume.input.value)); // die Einstellung regelt den Ton nach
        this.showValues();
      });
    }
  }

  /** Einmal pro Bild, auch wenn der Bereich zu ist: Ringe und KI-Anzeige bleiben an, bis man sie abschaltet. */
  update(dt) {
    this.noiseView.update(dt);
    this.aiView.update();
  }

  /** F2: öffnet den Bereich. Ist er schon offen, die Maus aber im Spiel, wird nur die Maus frei – sonst schließt er. */
  toggle() {
    if (this.visible && this.game.input.locked) this.game.input.exitLock();
    else this.setVisible(!this.visible);
  }

  setVisible(visible) {
    this.visible = visible;
    this.el.classList.toggle('on', visible);
    if (visible) {
      this.game.input.exitLock(); // Maus freigeben, damit man die Regler bedienen kann
      this.refresh();
    } else if (this.el.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  /** Häkchen und Regler auf den aktuellen Stand bringen, z. B. wenn das Spiel den Flugmodus beendet hat. */
  refresh() {
    const { game } = this;
    this.fly.checked = Boolean(game.flyCam);
    this.godmode.checked = game.vitals.invulnerable;
    this.endless.checked = game.vitals.infiniteStamina;
    this.endlessBattery.checked = game.flashlight.infinite;
    this.aiViewToggle.checked = this.aiView.enabled;
    this.gorillaFrozen.checked = game.gorilla.frozen;
    this.invisible.checked = game.playerInvisible;
    this.difficulty.value = game.gorilla.senses.difficultyKey;
    this.noiseRings.checked = this.noiseView.enabled;
    this.silent.checked = game.noise.silent;
    this.fog.value = String(game.scene.fog.density);
    this.wind.value = String(game.wind.base);
    for (const volume of this.volumes) volume.input.value = String(game.settings.get(volume.key));
    this.showValues();
  }

  showValues() {
    // Bis zu dieser Entfernung erkennt man noch etwas; dahinter verschwindet alles im Nebel.
    const sight = 2 / this.game.scene.fog.density;
    this.fogValue.textContent = `Sicht ca. ${Math.round(sight / 5) * 5} m`;
    this.windValue.textContent = `${num(this.game.wind.base * 100)} %`;
    const d = this.game.gorilla.senses.difficulty;
    this.difficultyValue.textContent = `Sinne ×${num(d.senses, 2)} · Reaktion ×${num(d.reaction, 1)}`;
    for (const volume of this.volumes) volume.value.textContent = `${num(this.game.settings.get(volume.key) * 100)} %`;
  }
}
