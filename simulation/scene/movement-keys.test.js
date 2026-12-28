import { test } from "node:test";
import assert from "node:assert/strict";
import { createMovementKeys } from "./movement-keys.js";

function keyEvent(key, tag = "canvas") {
  return {
    key, target: { closest: selector => selector.split(", ").includes(tag) },
    preventDefault() { this.defaultPrevented = true; }
  };
}

test("WASD and arrows still work when a HUD button has focus", () => {
  const keys = createMovementKeys(() => false);
  for (const [letter, arrow, direction] of [
    ["W", "ArrowUp", "up"], ["s", "ArrowDown", "down"],
    ["a", "ArrowLeft", "left"], ["D", "ArrowRight", "right"]
  ]) {
    keys.keyDown(keyEvent(letter, "button"));
    assert.ok(keys.has(direction));
    keys.keyDown(keyEvent(arrow));
    keys.keyUp(keyEvent(letter));
    assert.ok(keys.has(direction));
    keys.keyUp(keyEvent(arrow));
    assert.ok(!keys.has(direction));
  }
});

test("typing, browser shortcuts, pause and focus loss do not leave movement active", () => {
  let paused = false;
  const keys = createMovementKeys(() => paused);
  for (const tag of ["input", "select", "textarea", "a"]) {
    const event = keyEvent("w", tag);
    keys.keyDown(event);
    assert.ok(!event.defaultPrevented);
  }
  for (const modifier of ["metaKey", "altKey", "ctrlKey"]) keys.keyDown({ ...keyEvent("w"), [modifier]: true });
  assert.ok(!keys.has("up"));
  keys.keyDown(keyEvent("w"));
  assert.ok(keys.has("up"));
  keys.clear();
  paused = true;
  keys.keyDown(keyEvent("w"));
  assert.ok(!keys.has("up"));
});
