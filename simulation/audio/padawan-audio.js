import { PADAWAN_MUSIC_CUES } from "../rules/padawan-rules.js";

const camelCase = (value) => value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const ritualChannels = PADAWAN_MUSIC_CUES.map((cue) => ({
  id: camelCase(cue.id),
  label: `${cue.name} · ${cue.context}`,
  loop: true
}));

export const PADAWAN_AUDIO_CHANNELS = Object.freeze([
  ...ritualChannels,
  { id: "longhouseAmbience", label: "Longhouse ambience", loop: true },
  { id: "rainforestAmbience", label: "Rainforest ambience", loop: true },
  { id: "footsteps", label: "Footsteps and natural sounds", loop: false },
  { id: "culturalNarration", label: "Cultural narration", loop: false }
]);

export function createPadawanAudio(sources = {}) {
  const channels = new Map(PADAWAN_AUDIO_CHANNELS.map(({ id, loop }) => {
    const source = sources[id];
    if (!source) return [id, null];
    const player = new Audio(source);
    player.preload = "none";
    player.loop = loop;
    return [id, player];
  }));

  return {
    play(id, { restart = false } = {}) {
      const player = channels.get(id);
      if (!player) return false;
      if (restart) player.currentTime = 0;
      player.play().catch(() => {});
      return true;
    },
    pause(id) {
      const player = channels.get(id);
      if (!player) return;
      player.pause();
    },
    pauseAll() {
      channels.forEach((player) => player?.pause());
    },
    stopAll() {
      channels.forEach((player) => {
        if (!player) return;
        player.pause();
        player.currentTime = 0;
      });
    },
    availability() {
      return Object.fromEntries(PADAWAN_AUDIO_CHANNELS.map(({ id, label }) => [id, {
        label,
        supplied: Boolean(channels.get(id))
      }]));
    }
  };
}
