import { STAGE } from "../fsm/serian-journey.js";
import serianKnowledge from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };

export const SERIAN_AUDIO_SLOTS = Object.freeze(serianKnowledge.audioSlots.map((slot) => Object.freeze({ ...slot })));

export function serianAudioCues({ stage, paused = false }) {
  const cues = { bamboo: false, gong: false, ritual: false, crowd: false };
  if (paused) return cues;
  cues.bamboo = stage === STAGE.INTRODUCTION || stage === STAGE.BAMBOO_WELCOME;
  cues.gong = stage === STAGE.TRADITIONAL_PROCESSION;
  cues.ritual = stage === STAGE.CIRCLE_FORMATION || stage === STAGE.COMMUNITY_DANCE;
  return cues;
}

// Channels are HTMLAudioElement-like objects keyed by cue name.
// A pause keeps each track's place; any other silence restarts it from the beginning.
export function createSerianAudio(channels) {
  let state = { stage: STAGE.START, paused: false };

  const volumes = Object.fromEntries(Object.entries(channels).map(([id, channel]) => [id, channel?.volume ?? 1]));
  let distance = 0;

  function setBambooDistance(metres) {
    distance = metres;
    const gain = state.stage === STAGE.INTRODUCTION ? 0.18 : 1 / (1 + Math.max(0, distance - 1.5) * 0.32);
    if (channels.bamboo) channels.bamboo.volume = volumes.bamboo * gain;
  }

  function apply() {
    setBambooDistance(distance);
    const cues = serianAudioCues(state);
    for (const [name, channel] of Object.entries(channels)) {
      if (!channel) continue;
      if (cues[name]) {
        channel.play().catch(() => {});
      } else {
        channel.pause();
        if (!state.paused) channel.currentTime = 0;
      }
    }
  }

  return {
    update(next) {
      state = { ...state, ...next };
      apply();
    },
    setBambooDistance,
    setVolume(name, value) {
      const channel = channels[name];
      if (!channel) return;
      volumes[name] = Math.max(0, Math.min(1, Number(value)));
      if (name === "bamboo") setBambooDistance(distance);
      else channel.volume = volumes[name];
    },
    availability() {
      return Object.fromEntries(SERIAN_AUDIO_SLOTS.map((slot) => [slot.id, {
        label: slot.label,
        supplied: slot.supplied && Boolean(channels[slot.id]),
        sourceAsset: slot.sourceAsset,
        reviewStatus: slot.reviewStatus
      }]));
    }
  };
}
