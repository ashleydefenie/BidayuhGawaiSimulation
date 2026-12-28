import { createPapauScene } from "../../scene/papau-scene.js";
import { createPapauJourney, PAPAU_KNOWLEDGE as story, PAPAU_DAYS } from "../../fsm/papau-journey.js";
import { createProgressStore, replayDecisions } from "../../session/progress.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import { AmbientAudio } from "../../audio/ambient-audio.js";
import gongUrl from "../../audio/Gong Sound Effect.mp3";

const $ = id => document.getElementById(id);
const tasks = $("tasks");
const actions = $("interactions");
const card = document.querySelector(".papau-story");
const reference = $("reader-content");
const families = Array.from({ length: story.familyCount }, (_, index) => index + 1);
const places = new Map([...story.interactables, ...story.fields, ...story.materials, ...story.decoys].map(item => [item.id, item]));
const ambient = new AmbientAudio();
const gong = new Audio(gongUrl);
gong.loop = true;
let overlay = null;
let nearby = null;
let sound = true;
let toastTimer;
let inspectedObject;
let gongDistance = 1.2;
let journey = createPapauJourney(render);
let decisions = [];
let state = journey.getSnapshot();
function act(type, data) {
  if (!journey.dispatch(type, data)) return false;
  decisions.push({ type, ...data });
  progressStore.write(state.complete ? null : decisions);
  return true;
}
const playing = () => !overlay && !$("game-hud").hidden && $("transition").hidden;
const walking = () => !state.parallel && (state.id === "papau-field-exploration" || state.id === "return-to-bori-gawia" && !state.returned);
function node(parent, tag, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
const info = message => node(tasks, "p", message);
function button(parent, text, handler, primary = false) {
  const b = node(parent, "button", text);
  b.type = "button";
  if (primary) b.className = "primary";
  b.onclick = handler;
  return b;
}
const choice = (text, type, data, primary = false) => button(tasks, text, () => act(type, data), primary);
const next = text => choice(text, "ADVANCE", {}, true);
function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 3200);
}
const progressStore = createProgressStore("papau", { onError: toast });
const gate = mountSimulationFrontPage({
  simulationId: "papau", showFeedback: toast,
  onPlayerChange(username) {
    progressStore.select(username);
    updateContinue();
  }
});
function volume(distance) {
  gongDistance = distance;
  gong.volume = Number($("papau-music-volume").value) * Math.min(1, 2 / Math.max(distance, 0.1));
}
function syncAudio() {
  const active = sound && playing();
  if (active) {
    ambient.setVolume(state.id === "poris-observation" ? 0.32 : 0.55);
    ambient.start().catch(() => {});
  } else ambient.stop().catch(() => {});
  if (active && (walking() || state.id === "papau-departure")) {
    volume(gongDistance);
    gong.play().catch(() => {});
  } else gong.pause();
}
function modal(id) {
  overlay = $(id);
  overlay.hidden = false;
  $("game-hud").inert = true;
  $("main-menu").inert = true;
  $("completion-screen").inert = true;
  scene.setPaused(true);
  syncAudio();
  overlay.querySelector("button").focus();
}
function close() {
  overlay.hidden = true;
  overlay = null;
  $("game-hud").inert = $("main-menu").inert = $("completion-screen").inert = false;
  scene.setPaused(!playing());
  syncAudio();
}
function reader(title) {
  $("reader-title").textContent = title;
  reference.replaceChildren();
  reference.scrollTop = 0;
  modal("reader");
}
function entry(title, description) {
  const row = node(reference, "div");
  row.className = "journal-entry";
  node(row, "strong", title);
  node(row, "p", description);
  return row;
}
function glossary() {
  reader("Cultural glossary");
  story.glossary.forEach(item => entry(item.term, item.definition));
}
function journal() {
  reader("Your field journal");
  entry(state.display.title, state.display.objective);
  node(reference, "h3", "Ritual materials · " + state.entries.length + " / 9");
  for (const item of story.materials) {
    const done = state.entries.includes(item.id);
    const row = entry((done ? "✓ " : "○ ") + item.name + " · " + item.location, done || item.mode === "journal" ? item.description : item.hint);
    if (item.quantity !== "Not specified") node(row, "p", "Interview record · " + item.quantity + " " + item.unit);
    if (state.id !== "material-discovery" || done) continue;
    if (item.mode === "journal") {
      button(row, "Mark cultural entry as read", () => { close(); act("READ", { id: item.id }); });
    } else button(row, "Find " + item.name, () => { close(); scene.focusHotspot(item.id); });
  }
  node(reference, "h3", "Papau · " + state.fields.length + " / " + story.fields.length);
  for (const field of story.fields) entry((state.fields.includes(field.id) ? "✓ " : "○ ") + field.title, field.description);
  if (state.porisActive || state.days) {
    node(reference, "h3", "Poris · " + state.days + " / 4");
    PAPAU_DAYS.slice(0, state.days).forEach((day, i) => entry("Day " + (i + 1), day.title));
    if (state.report) node(reference, "p", state.report === "bad-omen" ? "A possible Kokam Komuh was reported." : "No bad omen reported.");
  }
  node(reference, "h3", "Objects examined");
  for (const item of story.objects.filter(obj => state.objects.includes(obj.id))) entry(item.title, item.description);
}
$("open-scope-menu").onclick = () => {
  reader("About this experience");
  entry("Singai, Bau, Sarawak", story.overview.highlight);
  entry("Story and setting", story.representation);
  entry("What you will experience", "You carry the Jumuo Simongi as a young farmer. The ceremonial sacrifice is described off screen. A general gong sound represents the Sanang. The interview does not establish a specific recording.");
  entry("Two possible reports", "Choose a scenario or let the story select one at the start. Your choices and navigation do not determine the omen. After the ending, you can revisit Poris with the other report.");
};
$("review").onclick = () => {
  reader("Cultural knowledge");
  for (const stage of [...story.stages, story.parallel].sort((a, b) => a.scene - b.scene)) {
    if (stage.scene) entry(stage.scene + " · " + stage.title, stage.summary);
  }
};
$("review-objects").onclick = () => {
  reader("Ritual objects");
  for (const item of story.objects) entry(item.title + " · " + item.event, item.description);
};
$("glossary").onclick = $("review-glossary").onclick = glossary;
$("journal").onclick = journal;
$("pause-button").onclick = () => modal("pause-overlay");
$("resume-button").onclick = $("close-reader").onclick = close;
$("papau-music-volume").oninput = () => volume(gongDistance);
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = sound ? "Sound on" : "Sound off";
  $("sound").setAttribute("aria-pressed", String(sound));
  syncAudio();
};
async function fade(text, type) {
  $("transition").textContent = text;
  $("transition").hidden = false;
  $("game-hud").inert = true;
  scene.setPaused(true);
  syncAudio();
  await new Promise(resolve => setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 500 : 1850));
  $("transition").hidden = true;
  $("game-hud").inert = false;
  act(type);
}
function select(parent, label, options) {
  const input = node(node(parent, "label", label), "select");
  node(input, "option", "Choose…").value = "";
  for (const [value, title] of options) node(input, "option", title).value = value;
  return input;
}
function objectViewer() {
  const grid = node(tasks, "div");
  grid.className = "split";
  for (const obj of story.objects) {
    const checked = state.objects.includes(obj.id);
    const b = button(grid, (checked ? "✓ " : "") + obj.title, () => {
      inspectedObject = obj;
      scene.inspect(obj.id);
      act("EXAMINE", { id: obj.id });
    });
    b.setAttribute("aria-pressed", String(obj.id === inspectedObject?.id));
  }
  if (inspectedObject) {
    info(inspectedObject.event + " · " + inspectedObject.description);
    button(tasks, "Rotate object ↻", () => scene.rotate());
  }
  if (state.objects.length === story.objects.length) {
    info("Which object is believed to contain the invisible spirit of the paddy?");
    for (const id of ["sanang", "sadis", "jumuo-simongi", "pakuob"]) {
      choice(story.objects.find(item => item.id === id).title, "QUIZ", { id });
    }
  }
}
function matchBaskets(preparing) {
  const assigned = Object.values(state.assignments);
  const done = preparing ? assigned.length : state.delivered.length;
  info((preparing ? "Sadis prepared" : "Families served") + " · " + done + " / " + families.length);
  const list = node(tasks, "div");
  list.className = "checklist";
  for (const id of families) {
    const basket = state.assignments[id];
    const checked = preparing ? basket : state.delivered.includes(id);
    node(list, "span", (checked ? "✓ " : "") + "Family " + id + (basket ? " · S" + basket : ""));
  }
  if (done === families.length) {
    if (preparing) choice("Return to the procession", "RESUME", {}, true);
    else next("Return to the offering stand");
    return;
  }
  const family = select(tasks, "Family", families.map(i => [i, "Family " + i]));
  const basket = select(tasks, "Basket", families.map(i => [i, "Sadis " + i]));
  const available = families.filter(i => preparing ? !state.assignments[i] : !state.delivered.includes(i));
  family.value = available[0];
  if (preparing) basket.value = families.find(i => !assigned.includes(i));
  button(tasks, preparing ? "Assign Sadis" : "Hand over Sadis", () => act(preparing ? "ASSIGN" : "DISTRIBUTE", {
    familyId: Number(family.value), basketId: Number(basket.value)
  }), true);
}

function renderTasks() {
  tasks.replaceChildren();
  const waiting = Boolean(state.target);
  switch (state.display.id) {
    case "introduction":
      if (!waiting) next("Join the village gathering");
      break;
    case "gawia-introduction":
      if (waiting) break;
      for (const q of story.questions) choice((state.questions.includes(q.id) ? "✓ " : "") + q.title, "ASK", { id: q.id });
      if (state.questions.length === story.questions.length) next("Help build the hut");
      break;
    case "bori-gawia-construction":
      info("Bori Gawia · " + [0, 33, 66, 100][state.build] + "%");
      if (!waiting) next("Return to the preparation area");
      break;
    case "material-discovery": {
      info("Journal · " + state.entries.length + " / 9 categories");
      const note = story.materials.find(item => item.mode === "journal");
      if (state.preparationValidation.valid) next("Enter the Bori Gawia");
      else if (!state.entries.includes(note.id)) {
        button(tasks, "Read the cultural entry", () => {
          reader("Cultural entry");
          entry(note.name + " · Interview record", note.description + " " + note.quantity + " " + note.unit + " are recorded.");
          button(reference, "Mark as read", () => { close(); act("READ", { id: note.id }); }, true);
        });
      }
      break;
    }
    case "ceremonial-objects":
      if (!waiting) objectViewer();
      break;
    case "ceremonial-sacrifice":
      button(tasks, "Observe the opening", () => fade("The pig’s head is placed on a wooden pole for the procession.", "WITNESS"), true);
      break;
    case "jumuo-simongi":
      if (!state.identified) {
        choice("An uncovered basket of ordinary food", "IDENTIFY", { whiteCloth: false, contents: "food" });
        choice("Several materials beneath a white cloth", "IDENTIFY", { whiteCloth: true, contents: "mixed" });
        choice("A little Tubi Sabud beneath a white cloth", "IDENTIFY", { whiteCloth: true, contents: "tubi-sabud" });
      }
      break;
    case "procession-formation": {
      if (!state.roles.length) {
        const options = [["basket", "Jumuo Simongi · You"], ["sanang", "Sanang carrier"], ["head", "Head carrier"]];
        const fields = ["First", "Second", "Third"].map(label => select(tasks, label, options));
        button(tasks, "Check formation", () => act("ORDER", { roles: fields.map(field => field.value) }), true);
      } else if (!waiting) next("Begin Papau");
      break;
    }
    case "papau-departure":
      info("✓ Head carrier ahead · ✓ Jumuo Simongi on your shoulder · ✓ Sanang behind");
      info("The gong cue is illustrative. The four clearings represent a longer journey.");
      next("Leave the Bori Gawia");
      break;
    case "papau-field-exploration":
      info("Clearings visited · " + state.fields.length + " / " + story.fields.length);
      if (waiting) {
        const field = places.get(state.target);
        info(field.title + " · " + field.description);
      } else next("Return to Bori Gawia");
      break;
    case "sadis-preparation":
      info("This example represents " + families.length + " farming families. The final portions must wait.");
      matchBaskets(true);
      break;
    case "return-to-bori-gawia":
      if (state.returned && !waiting) {
        choice("Place in a family Sadis", "PLACE", { id: "family" });
        choice("E · Place on the stand", "PLACE", { id: "stand" }, true);
      }
      break;
    case "sadis-completion": {
      info("Covered portions · " + state.shares.length + " / " + families.length);
      const grid = node(tasks, "div");
      grid.className = "split";
      for (const id of families) button(grid, (state.shares.includes(id) ? "✓ " : "") + "Family " + id, () => act("SHARE", { familyId: id, portions: 1 }));
      if (state.shares.length === families.length) choice("Set the Sadis on the offering stand", "SET_OUT", {}, true);
      break;
    }
    case "pinyigar-blessing":
      choice("Begin lunch", "LUNCH");
      button(tasks, "Witness the blessing", () => fade("The Pinyigar blesses the offerings before lunch.", "BLESS"), true);
      break;
    case "community-lunch":
      if (!waiting) next("Finish lunch");
      break;
    case "sadis-distribution":
      matchBaskets(false);
      break;
    case "jumuo-safekeeping":
      if (state.basket === "attic") {
        info(state.stage.summary);
        choice("Retrieve the basket now", "RETRIEVE");
        next("Hear the Gawia Elder");
      } else if (!waiting) {
        choice("Give it to the Gawia Chief", "HAND_OVER", { id: "chief" });
        choice("E · Hand it to the Dayung Borih", "HAND_OVER", { id: "keeper" }, true);
      }
      break;
    case "poris-declaration":
      next("Leave with the families");
      break;
    case "pakuob-establishment":
      if (state.vacated && !state.barrierPlaced) choice("Watch the Chief establish the Pakuob", "ESTABLISH", {}, true);
      if (state.visited === "barrier") next("Begin the four days");
      break;
    case "poris-observation": {
      const day = state.days + 1;
      const record = PAPAU_DAYS[state.days];
      info("Day " + day + " / 4 · " + record.title);
      info(record.text);
      if (waiting) break;
      if (day === 3 && state.report === "bad-omen") {
        choice("Ignore the report", "RECORD", { day, id: "ignore" });
        choice("Refer the report to the Pinyigar", "RECORD", { day, id: "pinyigar" }, true);
      } else {
        choice(["Record the restriction", "Record the farmer’s advice", "Record today’s report", "Hear the Pinyigar’s decision"][state.days], "RECORD", { day }, true);
      }
      break;
    }
    case "pakuob-removal":
      choice("Remove it yourself", "REMOVE_BARRIER");
      choice("Watch the Pinyigar lift the barrier", "PINYIGAR_LIFTS", {}, true);
      break;
    case "farming-resumed":
      if (!waiting) next("Look back on the journey");
      break;
    case "remedial-ritual-required":
      if (state.decision) next("Reflect on the journey");
      else {
        choice("Remove the Pakuob immediately", "RESPOND", { id: "remove" });
        choice("Ignore the report and resume farming", "RESPOND", { id: "resume" });
        choice("Seek guidance from the Pinyigar", "RESPOND", { id: "pinyigar" });
      }
      break;
    case "closing-reflection":
      info(state.outcome.description);
      button(tasks, "Finish the story", () => fade("Gawia Papau · The Journey of the Paddy Spirit", "ADVANCE"), true);
      break;
  }
}

function interact(collect = false) {
  if (!playing()) return;
  if (!nearby) {
    if (!collect && state.id === "return-to-bori-gawia" && state.visited === "stand") act("PLACE", { id: "stand" });
    else if (!collect && state.id === "jumuo-safekeeping" && state.visited === "keeper" && state.basket === "retrieved") act("HAND_OVER", { id: "keeper" });
    return;
  }
  if (state.id === "material-discovery") act(collect ? "COLLECT" : "INSPECT", { id: nearby.id });
  else if (!collect) act("VISIT", { id: nearby.id, group: walking() ? scene.formation() : undefined });
}
function renderActions() {
  actions.replaceChildren();
  if (!state.target) return;
  if (nearby) {
    const verbs = {
      family: "Speak to", elder: "Speak to", basket: "Accept", stand: state.id === "jumuo-safekeeping" ? "Retrieve Jumuo Simongi at" : "Approach",
      keeper: "Approach", formation: "Take", barrier: "Inspect", farmer: "Talk to", "live-pig": "Observe",
      structure: "Deliver", roof: "Arrange", interior: "Prepare", return: "Return to"
    };
    const verb = verbs[nearby.id] ?? (state.id === "material-discovery" ? "Inspect" : "Visit");
    button(actions, "E · " + verb + " " + nearby.title, () => interact(), true);
    if (state.id === "material-discovery" && nearby.mode !== "observe") {
      button(actions, "F · Collect " + nearby.title, () => interact(true));
    }
  }
  if (walking()) {
    if (!nearby) {
      node(actions, "p", "Hold W or ↑ to follow the leader. A and D adjust your position. Stay close to the gong.");
      const label = () => scene.getSnapshot().guided ? "Stop guided walk" : "Follow the procession";
      const follow = button(actions, label(), () => { scene.toggleGuide(); follow.textContent = label(); }, true);
    }
    return;
  }
  if (nearby?.id !== state.target) {
    const place = places.get(state.target);
    if (place.hint) node(actions, "p", place.location + " · " + place.hint);
    button(actions, "Find " + (place.name ?? place.title) + " →", () => scene.focusHotspot(state.target));
  }
}
function render(s) {
  const moved = state.display.id !== s.display.id;
  const dayChanged = state.days !== s.days && s.id === "poris-observation";
  state = s;
  const display = s.display;
  $("main-menu").hidden = s.id !== "start";
  $("game-hud").hidden = s.id === "start" || s.complete;
  $("completion-screen").hidden = !s.complete;
  if (moved) {
    nearby = null;
    inspectedObject = null;
    $("toast").hidden = true;
  }
  scene.sync(s);
  scene.setPaused(!playing());
  syncAudio();
  if (s.complete) {
    $("ending").textContent = s.outcome.label;
    $("ending-copy").textContent = s.outcome.description;
    $("completion-screen").scrollTop = 0;
    return;
  }
  if (s.id === "start") return;
  const branch = display.scene === 21 ? (s.scenario === "bad-omen" ? "B" : "A") : "";
  $("stage-number").textContent = display.phase + " · Scene " + display.scene + branch + " / 22";
  $("stage-title").textContent = display.title;
  $("stage-progress").value = display.scene;
  $("story-passage").open = moved;
  $("speaker").textContent = display.speaker;
  $("narration").textContent = display.description;
  $("objective").textContent = display.objective;
  $("stage-status").textContent = s.message;
  $("stage-status").classList.toggle("error", s.error);
  if (dayChanged && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("papau-scene").animate([{ opacity: 1 }, { opacity: 0.1 }, { opacity: 1 }], 900);
  }
  renderTasks();
  renderActions();
  card.scrollTop = 0;
}
function savedJourney() {
  const actions = progressStore.read();
  let replaying = true;
  const restored = createPapauJourney(snapshot => { if (!replaying) render(snapshot); });
  const valid = replayDecisions(actions, ({ type, ...data }) => restored.dispatch(type, data));
  replaying = false;
  return valid && !restored.getSnapshot().complete ? { restored, actions } : null;
}
function updateContinue() {
  const save = savedJourney();
  $("continue-game").hidden = !save;
  if (save) $("continue-game").textContent = "Continue · " + save.restored.getSnapshot().display.title;
}
function begin(resume = false) {
  if (!gate.ensureLoggedIn()) return;
  const save = resume && savedJourney();
  if (resume && !save) return updateContinue();
  gate.recordPlay();
  decisions = save ? save.actions : [];
  if (save) {
    journey = save.restored;
    const snapshot = journey.getSnapshot();
    scene.restoreRoute(snapshot.fields.length);
    return render(snapshot);
  }
  journey.reset();
  const preset = $("scenario").value;
  const scenario = preset === "auto" ? (Math.random() < 0.5 ? "bad-omen" : "no-bad-omen") : preset;
  act("BEGIN", { id: scenario });
}
$("begin-papau").onclick = $("replay-game").onclick = () => begin();
$("continue-game").onclick = () => begin(true);
$("alternate").onclick = () => act("OTHER_OUTCOME");
$("return-menu").onclick = () => {
  close();
  render(journey.reset());
  gate.refresh();
};
$("render-quality").onchange = event => scene.setQuality(event.target.value);
window.addEventListener("keydown", event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") {
    if (overlay) close();
    else if (playing()) modal("pause-overlay");
    return;
  }
  if (!playing() || event.target.closest?.("select,input")) return;
  switch (event.key.toLowerCase()) {
    case "e": interact(); break;
    case "f": interact(true); break;
    case "j": journal(); break;
    case "g": glossary(); break;
  }
});
for (const control of document.querySelectorAll("[data-direction]")) {
  control.onpointerdown = event => {
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    scene.setDirection(control.dataset.direction, true);
  };
  control.onlostpointercapture = () => scene.setDirection(control.dataset.direction, false);
}
const overflow = new ResizeObserver(() => {
  const hint = $("scroll-note");
  hint.hidden = card.scrollHeight - hint.offsetHeight - card.clientHeight < 12;
});
for (const el of [card, tasks, actions, $("story-passage")]) overflow.observe(el);
for (const item of [
  "Learned the purpose of Gawia Papau", "Helped build the Bori Gawia", "Discovered nine ritual materials",
  "Identified the ceremonial objects", "Learned the significance of Tubi Sabud", "Carried the Jumuo Simongi",
  "Established the procession order", "Completed the Papau journey", "Visited all simulated clearings",
  "Prepared one Sadis for each family", "Distributed equal shares", "Witnessed the Pinyigar’s blessing",
  "Entrusted the basket to the Dayung Borih", "Observed four days of Poris", "Respected the Pakuob",
  "Learned how to respond to Kokam Komuh"
]) node($("achievements"), "li", item);

$("begin-papau").disabled = true;
const scene = createPapauScene({
  container: $("papau-scene"),
  onReady() {
    scene.sync(state);
    $("scene-loading").hidden = true;
    $("begin-papau").disabled = false;
    $("continue-game").disabled = false;
  },
  onGuidance: toast,
  onGong: volume,
  onHotspotChange(spot) { nearby = spot; renderActions(); },
  onAssetError(error) {
    $("scene-loading").querySelector("p").textContent = "The Papau scene could not be loaded";
    $("scene-loading").querySelector("small").textContent = error.message;
  }
});
scene.setQuality($("render-quality").value);
window.addEventListener("pagehide", () => { gong.pause(); ambient.stop(); });
if (import.meta.env.DEV) {
  window.__PAPAU__ = {
    getSnapshot: () => scene.getSnapshot(),
    getJourneySnapshot: () => journey.getSnapshot(),
    focusHotspot: id => scene.focusHotspot(id)
  };
}
