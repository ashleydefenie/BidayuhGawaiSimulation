import gongSoundUrl from "./Gong Sound Effect.mp3";
import tabohMusicUrl from "./Bidayuh Traditional Music - after 14s.mp3";

export class AmbientAudio {
  constructor() {
    this.context = null;
    this.enabled = false;
    this.ambientGain = null;
    this.birdTimer = 0;
    this.gongPlayers = Array.from({ length: 4 }, () => {
      const player = new Audio(gongSoundUrl);
      player.preload = "auto";
      player.volume = 0.72;
      return player;
    });
    this.gongPlayerIndex = 0;
    this.tabohPlayer = new Audio(tabohMusicUrl);
    this.tabohPlayer.preload = "auto";
    this.tabohPlayer.loop = false;
    this.tabohPlayer.volume = 0.5;
  }

  async start() {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (AudioContextClass) {
      if (!this.context) this.createGraph(AudioContextClass);
      await this.context.resume();
    }
    this.enabled = true;
    this.scheduleBirdCall();
  }

  async stop() {
    this.enabled = false;
    window.clearTimeout(this.birdTimer);
    this.stopMusic();
    for (const player of this.gongPlayers) {
      player.pause();
      player.currentTime = 0;
    }
    if (this.context?.state === "running") await this.context.suspend();
  }

  createGraph(AudioContextClass) {
    this.context = new AudioContextClass();
    const length = this.context.sampleRate * 3;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) channel[index] = (Math.random() * 2 - 1) * 0.2;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    this.ambientGain = this.context.createGain();
    this.ambientGain.gain.value = 0.035;
    source.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.context.destination);
    source.start();
  }

  tone(frequency, duration, volume = 0.05, type = "sine", delay = 0, endFrequency = null) {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.025, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
    window.setTimeout(() => {
      oscillator.disconnect();
      gain.disconnect();
    }, (delay + duration + 0.1) * 1000);
  }

  playGong() {
    if (!this.enabled) return;
    const player = this.gongPlayers[this.gongPlayerIndex];
    this.gongPlayerIndex = (this.gongPlayerIndex + 1) % this.gongPlayers.length;
    player.currentTime = 0;
    player.play().catch(() => {});
  }

  playBell() {
    this.tone(1320, 0.22, 0.025, "sine");
    this.tone(1975, 0.16, 0.013, "sine", 0.02);
  }

  playGriak() {
    this.tone(1550, 0.19, 0.04, "sine", 0, 1050);
    this.tone(1750, 0.17, 0.035, "sine", 0.27, 1180);
    this.tone(1460, 0.22, 0.03, "sine", 0.55, 980);
  }

  playBorisSong() {
    const notes = [220, 247, 294, 247, 330, 294, 247, 220];
    notes.forEach((frequency, index) => {
      this.tone(frequency, 0.65, 0.022, "sine", index * 0.55);
      this.tone(frequency * 1.5, 0.55, 0.008, "sine", index * 0.55 + 0.04);
    });
  }

  playShout() {
    this.tone(180, 0.28, 0.055, "sawtooth", 0, 310);
    this.tone(210, 0.4, 0.045, "sawtooth", 0.36, 390);
  }

  startTaboh() {
    this.stopMusic();
    if (!this.enabled) return;
    this.tabohPlayer.currentTime = 0;
    this.tabohPlayer.play().catch(() => {});
  }

  stopMusic() {
    this.tabohPlayer.pause();
    this.tabohPlayer.currentTime = 0;
  }

  scheduleBirdCall() {
    window.clearTimeout(this.birdTimer);
    if (!this.enabled) return;
    this.birdTimer = window.setTimeout(() => {
      this.tone(1850 + Math.random() * 350, 0.2, 0.012, "sine", 0, 1250);
      this.scheduleBirdCall();
    }, 5500 + Math.random() * 6500);
  }

  async dispose() {
    await this.stop();
    if (this.context && this.context.state !== "closed") await this.context.close();
    this.context = null;
  }
}
