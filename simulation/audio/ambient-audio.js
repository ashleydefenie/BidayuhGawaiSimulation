import gongSoundUrl from "./Gong Sound Effect.mp3";
import tabohMusicUrl from "./Bidayuh Traditional Music - after 14s.mp3";

export class AmbientAudio {
  constructor() {
    this.context = null;
    this.enabled = false;
    this.ambientGain = null;
    this.volume = 0.5;
    this.gongPlayers = Array.from({ length: 4 }, () => {
      const player = new Audio(gongSoundUrl);
      player.preload = "none";
      player.volume = 0.72;
      return player;
    });
    this.gongPlayerIndex = 0;
    this.tabohPlayer = new Audio(tabohMusicUrl);
    this.tabohPlayer.preload = "none";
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
  }

  async stop() {
    this.enabled = false;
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
    this.ambientGain.gain.value = 0.035 * this.volume;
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
    gain.gain.exponentialRampToValueAtTime(volume * this.volume, now + Math.min(0.025, duration / 4));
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

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value)));
    this.gongPlayers.forEach((player) => { player.volume = 0.72 * this.volume; });
    this.tabohPlayer.volume = 0.5 * this.volume;
    if (this.ambientGain) this.ambientGain.gain.value = 0.035 * this.volume;
  }

  async dispose() {
    await this.stop();
    if (this.context && this.context.state !== "closed") await this.context.close();
    this.context = null;
  }
}
