// Admin-Bereich (F2): Werkzeuge zum Ansehen und Einstellen der Welt. Es gibt ihn nur in der
// Entwicklungsversion (npm run dev) – die veröffentlichte Fassung enthält diese Datei nicht.
import { FlyCamera } from '../game/flycam.js';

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
        <span class="row">Effekte (Atem, Herz) <span data-id="effectsValue"></span></span>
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
    for (const volume of this.volumes) {
      volume.input.addEventListener('input', () => {
        game.settings.set(volume.key, Number(volume.input.value)); // die Einstellung regelt den Ton nach
        this.showValues();
      });
    }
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
    for (const volume of this.volumes) volume.value.textContent = `${num(this.game.settings.get(volume.key) * 100)} %`;
  }
}
