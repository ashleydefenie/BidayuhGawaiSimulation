import test from "node:test";
import assert from "node:assert/strict";
import { PADAWAN_AUDIO_CHANNELS, createPadawanAudio } from "./padawan-audio.js";

test("Sebbang Sarang and Sebbang Berkit have separate knowledge-backed audio slots", () => {
  const slots = PADAWAN_AUDIO_CHANNELS.filter(({ id }) => id.startsWith("sebbang"));
  assert.deepEqual(slots.map(({ id }) => id), ["sebbangSarang", "sebbangBerkit"]);
  assert.match(slots[0].label, /return procession/i);
  assert.match(slots[1].label, /Pak Biya/i);
  const audio = createPadawanAudio();
  const availability = audio.availability();
  assert.equal(availability.sebbangSarang.supplied, false);
  assert.equal(availability.sebbangBerkit.supplied, false);
  assert.equal(audio.play("sebbangSarang"), false);
  assert.equal(audio.play("sebbangBerkit"), false);
});
