// Windgeräusch im Wald, ganz aus Rauschen gebaut und von denselben Böen gesteuert, die Bäume und
// Gras bewegen. Drei Schichten:
//   Baumkronen – breites Rauschen, das bei Böen anschwillt und heller wird
//   Heulen     – schmales, langsam gleitendes Pfeifen, nur bei starken Böen
//   Rascheln   – feines Zischeln der Nadeln, das unregelmäßig aufflackert
// Der Wind kommt hörbar aus seiner Richtung. Über den Baumspitzen heult er mehr und raschelt weniger.
import { clamp, smoothstep } from '../core/math.js';

const UPDATE_INTERVAL = 1 / 15; // so oft (Sekunden) werden Lautstärke und Klang nachgeführt
const RAMP = 0.12; // Zeitkonstante (s), mit der neue Werte weich erreicht werden
const CANOPY_HEIGHT = 18; // ungefähre Höhe der Baumkronen über dem Boden (Meter)

export class WindSound {
  constructor(audio, wind) {
    this.audio = audio;
    this.wind = wind;
    this.nodes = null;
    this.time = 0;
    this.timer = 0;
    audio.whenReady(() => this.build());
  }

  build() {
    const { audio } = this;
    const ctx = audio.ctx;
    const filter = (type, frequency, q) => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      return node;
    };
    const silent = () => {
      const node = ctx.createGain();
      node.gain.value = 0;
      return node;
    };

    // Ausgang mit Stereo-Richtung: aus dieser Richtung kommt der Wind
    const output = ctx.createStereoPanner();
    output.connect(audio.bus('ambience'));

    // Baumkronen: links und rechts eigene Quellen, das klingt breit und räumlich
    const canopyGain = silent();
    const merger = ctx.createChannelMerger(2);
    const canopyFilters = [0, 1].map((channel) => {
      const lowpass = filter('lowpass', 600, 0.6);
      audio.noiseSource('pink').connect(filter('highpass', 100, 0.7)).connect(lowpass).connect(merger, 0, channel);
      return lowpass;
    });
    merger.connect(canopyGain).connect(output);

    // Heulen: zwei schmale Bänder, leicht gegeneinander verstimmt und links/rechts verteilt
    const howlGain = silent();
    const howlFilters = [
      { detune: 0.93, pan: -0.5 },
      { detune: 1.08, pan: 0.5 },
    ].map(({ detune, pan }) => {
      const bandpass = filter('bandpass', 400, 6);
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      audio.noiseSource('pink').connect(bandpass).connect(panner).connect(howlGain);
      return { bandpass, detune };
    });
    howlGain.connect(output);

    // Rascheln: helles Rauschen, dessen Lautstärke ein langsames Zufallssignal flackern lässt
    const rustleGain = silent();
    audio.noiseSource('white').connect(filter('highpass', 2200, 0.7)).connect(filter('lowpass', 7500, 0.7)).connect(rustleGain);
    // Stärke des Flackerns. Das tief gefilterte braune Rauschen ist sehr leise (etwa 0,04),
    // darum wird es in update() kräftig verstärkt.
    const rustleFlicker = silent();
    audio.noiseSource('brown').connect(filter('lowpass', 10, 0.7)).connect(rustleFlicker).connect(rustleGain.gain);
    rustleGain.connect(output);

    this.nodes = { output, canopyGain, canopyFilters, howlGain, howlFilters, rustleGain, rustleFlicker };
  }

  /**
   * Jedes Bild aufrufen. yaw: Blickrichtung (Bogenmaß, wie die Kamera),
   * heightAboveGround: Höhe der Kamera über dem Boden in Metern.
   */
  update(dt, yaw, heightAboveGround) {
    if (!this.nodes) return;
    this.time += dt;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = UPDATE_INTERVAL;

    const n = this.nodes;
    const now = this.audio.time;
    const set = (param, value) => param.setTargetAtTime(value, now, RAMP);
    const above = smoothstep(CANOPY_HEIGHT * 0.5, CANOPY_HEIGHT * 1.6, heightAboveGround); // 1 = über den Wipfeln
    const s = this.wind.strength * (1 + 0.4 * above); // oben weht es stärker

    set(n.canopyGain.gain, (0.04 + 1.05 * s) * (1 - 0.3 * above));
    for (const lowpass of n.canopyFilters) set(lowpass.frequency, 300 + 1200 * s);

    set(n.howlGain.gain, 3 * smoothstep(0.5, 1.1, s) * (1 + 0.8 * above));
    const pitch = 260 + 300 * s + 40 * Math.sin(this.time * 0.27);
    for (const { bandpass, detune } of n.howlFilters) set(bandpass.frequency, pitch * detune);

    const rustle = 0.22 * s * (1 - 0.75 * above);
    set(n.rustleGain.gain, rustle);
    set(n.rustleFlicker.gain, rustle * 14); // schwankt so um etwa ±60 %

    // Der Wind weht in Richtung wind.direction – zu hören ist er von der Gegenseite.
    // Rechts von der Blickrichtung liegt (cos yaw, −sin yaw); 1 = Wind kommt genau von rechts.
    const fromX = -this.wind.direction.x;
    const fromZ = -this.wind.direction.y;
    const side = fromX * Math.cos(yaw) - fromZ * Math.sin(yaw);
    set(n.output.pan, clamp(side * 0.45, -0.45, 0.45));
  }
}
