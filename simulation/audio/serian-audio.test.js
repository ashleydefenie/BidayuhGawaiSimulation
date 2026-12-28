import test from "node:test";
import assert from "node:assert/strict";
import { STAGE, SERIAN_STAGES } from "../fsm/serian-journey.js";
import { createSerianAudio, SERIAN_AUDIO_SLOTS, serianAudioCues } from "./serian-audio.js";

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
    [STAGE.INTRODUCTION, ["bamboo"]],
    [STAGE.BAMBOO_WELCOME, ["bamboo"]],
    [STAGE.TRADITIONAL_PROCESSION, ["gong"]],
    [STAGE.CIRCLE_FORMATION, ["ritual"]],
    [STAGE.COMMUNITY_DANCE, ["ritual"]]
  ]);
  for (const id of STAGE_IDS) {
    const cues = serianAudioCues({ stage: id });
    assert.deepEqual(playing(cues), expected.get(id) ?? [], `stage ${id}`);
  }
});

test("the welcome grows louder towards the bamboo musicians while respecting the volume setting", () => {
  const bamboo = fakeChannel();
  const player = createSerianAudio({ bamboo });
  player.setVolume("bamboo", 0.7);
  player.update({ stage: STAGE.BAMBOO_WELCOME });
  player.setBambooDistance(9);
  const far = bamboo.volume;
  player.setBambooDistance(1);
  assert.ok(far > 0 && far < bamboo.volume);
  assert.equal(bamboo.volume, 0.7);
  player.setVolume("bamboo", 0);
  player.setBambooDistance(3);
  assert.equal(bamboo.volume, 0);
});

test("four distinct Serian audio slots are declared and missing crowd ambience is not substituted", () => {
  assert.deepEqual(SERIAN_AUDIO_SLOTS.map((slot) => slot.id), ["bamboo", "ritual", "gong", "crowd"]);
  assert.equal(SERIAN_AUDIO_SLOTS.find((slot) => slot.id === "crowd").supplied, false);
  assert.equal(serianAudioCues({ stage: STAGE.TRADITIONAL_PROCESSION }).crowd, false);
  const audio = createSerianAudio({ bamboo: fakeChannel(), ritual: fakeChannel(), gong: fakeChannel(), crowd: null });
  assert.equal(audio.availability().crowd.supplied, false);
});

test("pausing silences every channel, and resuming restores the stage's music", () => {
  assert.deepEqual(
    playing(serianAudioCues({ stage: STAGE.TRADITIONAL_PROCESSION, paused: true })),
    []
  );
  assert.deepEqual(
    playing(serianAudioCues({ stage: STAGE.TRADITIONAL_PROCESSION, paused: false })),
    ["gong"]
  );
});

test("the player starts a stage's channels and stops them from the start when the stage ends", () => {
  const bamboo = fakeChannel();
  const gong = fakeChannel();
  const ritual = fakeChannel();
  const audio = createSerianAudio({ bamboo, gong, ritual });

  audio.update({ stage: STAGE.TRADITIONAL_PROCESSION });
  assert.deepEqual([bamboo.playing, gong.playing, ritual.playing], [false, true, false]);

  bamboo.currentTime = 90;
  audio.update({ stage: STAGE.CEREMONIAL_SACRIFICE });
  assert.deepEqual([bamboo.playing, gong.playing, ritual.playing], [false, false, false]);
  assert.equal(bamboo.currentTime, 0);
});

test("pausing keeps each track's place, and resuming continues from it", () => {
  const bamboo = fakeChannel();
  const audio = createSerianAudio({ bamboo, gong: fakeChannel(), ritual: fakeChannel() });

  audio.update({ stage: STAGE.BAMBOO_WELCOME });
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

  audio.update({ stage: STAGE.BAMBOO_WELCOME });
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
