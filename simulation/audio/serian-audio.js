import { STAGE } from "../fsm/serian-journey.js";

export function serianAudioCues({ stage, processionActive = false, paused = false }) {
  const cues = { bamboo: false, gong: false, ritual: false };
  if (paused) return cues;
  if (stage === STAGE.PROCESSION) {
    cues.bamboo = true;
    cues.gong = processionActive;
  }
  if (stage === STAGE.MAIN_RITUAL) cues.ritual = true;
  return cues;
}

// Channels are HTMLAudioElement-like objects keyed by cue name.
// A pause keeps each track's place; any other silence restarts it from the beginning.
export function createSerianAudio(channels) {
  let state = { stage: STAGE.ARRIVAL, processionActive: false, paused: false };

  function apply() {
    const cues = serianAudioCues(state);
    for (const [name, channel] of Object.entries(channels)) {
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
    setVolume(name, value) {
      const channel = channels[name];
      if (channel) channel.volume = Math.max(0, Math.min(1, Number(value)));
    }
  };
}
