import test from "node:test";
import assert from "node:assert/strict";
import { STAGE, SERIAN_STAGES } from "../fsm/serian-journey.js";
import { createSerianAudio, serianAudioCues } from "./serian-audio.js";

const STAGE_IDS = SERIAN_STAGES.map((stage) => stage.id);

function playing(cues) {
  return Object.keys(cues).filter((name) => cues[name]).sort();
}

function fakeChannel(currentTime = 0) {
  return {
    playing: false,
    currentTime,
    play() {
      this.playing = true;
      return Promise.resolve();
    },
    pause() {
      this.playing = false;
    }
  };
}

test("each stage plays only the music its stage calls for", () => {
  const expected = new Map([
    [STAGE.PROCESSION, ["bamboo", "gong"]],
    [STAGE.MAIN_RITUAL, ["ritual"]]
  ]);
  for (const id of STAGE_IDS) {
    const cues = serianAudioCues({ stage: id, processionActive: true });
    assert.deepEqual(playing(cues), expected.get(id) ?? [], `stage ${id}`);
  }
});

test("the gong stand-in stops when the procession ends but the bamboo music continues", () => {
  assert.deepEqual(playing(serianAudioCues({ stage: STAGE.PROCESSION, processionActive: false })), ["bamboo"]);
});

test("pausing silences every channel, and resuming restores the stage's music", () => {
  assert.deepEqual(
    playing(serianAudioCues({ stage: STAGE.PROCESSION, processionActive: true, paused: true })),
    []
  );
  assert.deepEqual(
    playing(serianAudioCues({ stage: STAGE.PROCESSION, processionActive: true, paused: false })),
    ["bamboo", "gong"]
  );
});

test("the player starts a stage's channels and stops them from the start when the stage ends", () => {
  const bamboo = fakeChannel();
  const gong = fakeChannel();
  const ritual = fakeChannel();
  const audio = createSerianAudio({ bamboo, gong, ritual });

  audio.update({ stage: STAGE.PROCESSION, processionActive: true });
  assert.deepEqual([bamboo.playing, gong.playing, ritual.playing], [true, true, false]);

  bamboo.currentTime = 90;
  audio.update({ stage: STAGE.CHICKEN_OFFERING, processionActive: false });
  assert.deepEqual([bamboo.playing, gong.playing, ritual.playing], [false, false, false]);
  assert.equal(bamboo.currentTime, 0);
});

test("pausing keeps each track's place, and resuming continues from it", () => {
  const bamboo = fakeChannel();
  const audio = createSerianAudio({ bamboo, gong: fakeChannel(), ritual: fakeChannel() });

  audio.update({ stage: STAGE.PROCESSION });
  bamboo.currentTime = 90;
  audio.update({ paused: true });
  assert.equal(bamboo.playing, false);
  assert.equal(bamboo.currentTime, 90);

  audio.update({ paused: false });
  assert.equal(bamboo.playing, true);
});

test("playback blocked by the browser does not throw", async () => {
  const blocked = {
    currentTime: 0,
    pause() {},
    play() {
      return Promise.reject(new Error("NotAllowedError"));
    }
  };
  const audio = createSerianAudio({ bamboo: blocked, gong: fakeChannel(), ritual: fakeChannel() });

  audio.update({ stage: STAGE.PROCESSION });
  await new Promise((resolve) => setImmediate(resolve));
});


test("bamboo and ritual channels have independent bounded volume controls", () => {
  const bamboo = fakeChannel();
  const ritual = fakeChannel();
  const audio = createSerianAudio({ bamboo, gong: fakeChannel(), ritual });
  audio.setVolume("bamboo", 0.35);
  audio.setVolume("ritual", 0.8);
  assert.equal(bamboo.volume, 0.35);
  assert.equal(ritual.volume, 0.8);
  audio.setVolume("bamboo", 4);
  audio.setVolume("ritual", -1);
  assert.equal(bamboo.volume, 1);
  assert.equal(ritual.volume, 0);
});
