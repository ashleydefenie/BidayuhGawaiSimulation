const bindings = {
  up: ["w", "arrowup"],
  down: ["s", "arrowdown"],
  left: ["a", "arrowleft"],
  right: ["d", "arrowright"]
};
const movementKeys = new Set(Object.values(bindings).flat());

// A click on a HUD button can leave it focused while the player walks.
// Keep each physical input independent so releasing W doesn't cancel ArrowUp.
export function createMovementKeys(isPaused) {
  const held = new Set();
  return {
    has: direction => bindings[direction].some(key => held.has(key)),
    clear: () => held.clear(),
    keyDown(event) {
      if (isPaused() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
          event.isComposing || event.target?.isContentEditable ||
          event.target?.closest?.("input, select, textarea, a")) return;
      const key = event.key.toLowerCase();
      if (!movementKeys.has(key)) return;
      event.preventDefault();
      held.add(key);
    },
    keyUp(event) {
      held.delete(event.key.toLowerCase());
    }
  };
}
