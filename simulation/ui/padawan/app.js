import { createPadawanScene } from "../../scene/padawan-scene.js";
import { AmbientAudio } from "../../audio/ambient-audio.js";
import gongUrl from "../../audio/Gong Sound Effect.mp3";
import { createProgressStore, replayDecisions } from "../../session/progress.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import {
  createPadawanJourney, PADAWAN_STAGE as S, pendingTargets, PERIH_DAYS, transitionPadawanJourney
} from "../../fsm/padawan-journey.js";
import { PADAWAN_KNOWLEDGE as story } from "../../rules/padawan-rules.js";

const $ = id => document.getElementById(id);
const card = document.querySelector(".panggah-story");
const tasks = $("tasks");
const interactions = $("interactions");
const reference = $("reader-content");
const ambient = new AmbientAudio();
const gong = new Audio(gongUrl);
gong.loop = true;
gong.volume = 0.2;
const scenes = story.stages.filter(stage => stage.scene);
const target = id => [...story.materials, ...story.interactables].find(item => item.id === id);
let journey = createPadawanJourney();
let decisions = [];
let nearby = null;
let watching = false;
let sound = true;
let overlay = null;
let toastTimer;

const current = () => story.stages.find(stage => stage.id === journey.stage);
const playing = () => !overlay && !$("game-hud").hidden && $("transition").hidden;
function node(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
function button(parent, title, handler, primary = false) {
  const element = node(parent, "button", title);
  element.type = "button";
  element.classList.toggle("primary", primary);
  element.addEventListener("click", handler);
  return element;
}
function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 3400);
}
function syncScrollHint() {
  const hint = $("scroll-note");
  hint.hidden = card.scrollHeight - hint.offsetHeight - card.clientHeight < 12;
}
const cardObserver = new ResizeObserver(syncScrollHint);
for (const element of [card, tasks, interactions, $("story-passage")]) cardObserver.observe(element);


const progressStore = createProgressStore("padawan", { onError: toast });
const userGate = mountSimulationFrontPage({
  simulationId: "padawan", showFeedback: toast,
  onPlayerChange(username) {
    progressStore.select(username);
    updateContinue();
  }
});

function syncSound() {
  const active = sound && playing() && ![S.SYMBOLIC_CEREMONY, S.GUNA_OFFERING].includes(journey.stage);
  if (active) {
    ambient.setVolume(journey.stage === S.JOURNEY_TO_GUNA || journey.perihDay === 3 && journey.perihActive ? 0.75 : 0.25);
    ambient.start().catch(() => {});
  } else ambient.stop().catch(() => {});
  if (active && [S.SEBBANG_SARANG_PROCESSION, S.PAK_BIYA].includes(journey.stage)) {
    gong.play().catch(() => {});
  } else gong.pause();
}

function openOverlay(id) {
  overlay = $(id);
  overlay.hidden = false;
  $("game-hud").inert = $("main-menu").inert = $("completion-screen").inert = true;
  scene.setPaused(true);
  syncSound();
  overlay.querySelector("button").focus();
}
function closeOverlay() {
  overlay.hidden = true;
  overlay = null;
  $("game-hud").inert = $("main-menu").inert = $("completion-screen").inert = false;
  scene.setPaused(!playing());
  syncSound();
}
function reader(title) {
  $("reader-title").textContent = title;
  reference.replaceChildren();
  reference.scrollTop = 0;
  openOverlay("reader");
}
function glossary() {
  reader("Glossary");
  for (const { term, definition } of story.glossary) {
    node(reference, "h3", term);
    node(reference, "p", definition);
  }
}
function prohibitions() {
  node(reference, "h3", "Dukun · Ceremonial Pantang");
  for (const rule of story.pantang) node(reference, "p", rule.description);
  node(reference, "h3", "Villagers and visitors · Four days of Perih");
  for (const rule of story.villageRestrictions) node(reference, "p", rule.description);
  node(reference, "h3", "The return from Guna");
  node(reference, "p", "Stay at the side of the longhouse until the Dukun have entered the Panggah.");
}
function journal() {
  reader("Traditional knowledge journal");
  node(reference, "h3", current().title);
  node(reference, "p", current().objective);
  if (journey.perihActive) node(reference, "p", "Perih · Day " + journey.perihDay + " of 4 · " + journey.daysCompleted + " days observed");
  button(reference, "Explore the glossary", glossary);
  node(reference, "h3", "Ritual preparation · " + journey.collectedItems.length + " / 12");
  for (const item of story.materials) {
    const done = journey.collectedItems.includes(item.id);
    node(reference, "p", (done ? "✓ " : "○ ") + item.name + " · " + item.location + " — " + (done ? item.description : item.hint));
    if (!done && journey.stage === S.ITEM_COLLECTION) {
      button(reference, "Find " + item.name, () => { closeOverlay(); scene.focusTarget(item.id); });
    }
  }
  node(reference, "h3", "Discovered places and people");
  node(reference, "p", journey.visited.map(id => target(id).name).join(" · "));
  node(reference, "h3", "Completed events");
  for (const event of scenes.slice(0, current().scene - 1)) node(reference, "p", "✓ " + event.summary);
  prohibitions();
}
$("open-scope-menu").onclick = () => {
  reader("About this experience");
  node(reference, "p", "People from Kampung Annah Rais explained how they used to celebrate Gawai Panggah. The conversations, village layout, object locations and tasks are examples created for this simulation. Community experts still need to review them.");
  node(reference, "p", "You play a young villager. Guided viewpoints let you observe the Dukun at Guna and on the hill. The central ritual takes place off screen. The story describes spiritual beliefs in their ceremonial context.");
  node(reference, "p", "A general gong sound marks two scenes. Authentic Sebbang Sarang and Sebbang Berkit recordings were unavailable. Their different purposes are explained in the story.");
};
$("review").onclick = () => {
  reader("Cultural knowledge");
  for (const event of scenes) {
    node(reference, "h3", event.scene + " · " + event.title);
    node(reference, "p", event.summary);
  }
  for (const item of story.materials) node(reference, "p", item.name + " — " + item.description);
};
$("review-pantang").onclick = () => { reader("Traditional prohibitions"); prohibitions(); };
$("review-glossary").onclick = $("glossary").onclick = glossary;
$("journal").onclick = journal;
$("close-reader").onclick = $("resume-button").onclick = closeOverlay;
$("pause-button").onclick = () => openOverlay("pause-overlay");
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = sound ? "Sound on" : "Sound off";
  $("sound").setAttribute("aria-pressed", String(sound));
  syncSound();
};

function readiness() {
  const form = node(tasks, "form", "");
  function select(id, prompt, options) {
    const field = node(node(form, "label", prompt), "select", "");
    field.id = id;
    for (const [key, name] of options) node(field, "option", name).value = key;
    return field;
  }
  const year = node(node(form, "label", "Year of the last recorded Gawai Panggah"), "input", "");
  year.type = "number";
  year.id = "last-celebration-year";
  year.placeholder = "YYYY";
  year.required = true;
  const month = select("ritual-month", "Month", [[6, "June"], [7, "July"], [8, "August"], [9, "September"]]);
  const answers = [["true", "Yes"], ["false", "No"]];
  const paddy = select("padi-present", "Paddy still present?", answers);
  const dukun = select("dukun-available", "Qualified Dukun available?", answers);
  const submit = node(form, "button", "Check the conditions");
  submit.className = "primary";
  submit.id = "confirm-readiness";
  form.onsubmit = event => {
    event.preventDefault();
    act("CHECK_READINESS", { input: {
      lastCelebrationYear: Number(year.value), month: Number(month.value),
      padiPresent: paddy.value === "true", qualifiedDukunAvailable: dukun.value === "true"
    } });
  };
}

function interact(collect = false) {
  if (!playing() || !nearby || watching) return;
  if (journey.stage === S.ITEM_COLLECTION) {
    act(collect ? "COLLECT_ITEM" : "INSPECT_ITEM", { id: nearby.id });
  } else if (!collect) act("VISIT", { id: nearby.id });
}
function renderInteractions() {
  interactions.replaceChildren();
  const [pending] = pendingTargets(journey);
  if (!pending || watching) return;
  const item = target(pending);
  const collecting = journey.stage === S.ITEM_COLLECTION;
  if (nearby) {
    button(interactions, "E · " + (collecting ? "Inspect " : "") + nearby.title, () => interact(), true);
    if (collecting) button(interactions, "F · Collect " + nearby.title, () => interact(true));
  }
  if (!nearby || nearby.id !== pending) {
    if (collecting) node(interactions, "p", item.location + " · " + item.hint);
    button(interactions, "Find " + item.name + " →", () => scene.focusTarget(pending));
  }
}

async function fade(text, callback) {
  const curtain = $("transition");
  curtain.textContent = text;
  curtain.hidden = false;
  scene.setPaused(true);
  $("game-hud").inert = true;
  syncSound();
  await new Promise(resolve => setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 350 : 1750));
  curtain.hidden = true;
  $("game-hud").inert = false;
  callback();
  scene.setPaused(!playing());
  syncSound();
}
async function watchProcession() {
  watching = true;
  tasks.replaceChildren();
  node(tasks, "p", "Remain here as the Dukun pass. Watch the entrance to the Panggah.");
  const entered = await scene.startProcession();
  watching = false;
  if (entered) act("PROCESSION_COMPLETE", { entered });
}
function decision(question, allow, refuse, type, id, reverse) {
  node(tasks, "p", question);
  const choices = [[allow, true], [refuse, false]];
  for (const [title, value] of reverse ? choices.reverse() : choices) {
    button(tasks, title, () => act(type, { id, allow: value }));
  }
}
function renderTasks() {
  tasks.replaceChildren();
  const advance = title => button(tasks, title, () => act("ADVANCE"), true);
  const info = text => node(tasks, "p", text);
  const { stage } = journey;
  const waiting = pendingTargets(journey).length > 0;
  if ([S.SEBBANG_SARANG_PROCESSION, S.PAK_BIYA].includes(stage)) {
    info("Illustrative gong cue · Original Sebbang recordings unavailable.");
  }
  if (stage === S.ITEM_COLLECTION) {
    $("objective").textContent = "Ritual preparation · " + journey.collectedItems.length + " / 12 collected";
    if (!journey.collectedItems.length) info("Inspect each material with E and collect it with F, or tap the buttons below.");
    if (!waiting) advance("Meet the Dukun");
    return;
  }
  if (waiting) return;
  switch (stage) {
    case S.ELDER_INTRODUCTION:
      for (const q of story.elderQuestions) {
        const prefix = journey.answers.includes(q.id) ? "✓ " : "";
        button(tasks, prefix + q.name, () => act("ASK", { id: q.id }));
      }
      if (journey.answers.length === story.elderQuestions.length) advance("Look towards the fields");
      break;
    case S.RITUAL_READINESS:
      readiness();
      break;
    case S.VILLAGE_EXPLORATION:
      button(tasks, "Read the journal", journal);
      advance("Gather the materials");
      break;
    case S.DUKUN_TABOO_TRAINING: {
      const index = journey.taboos.length;
      const rule = story.pantang[index];
      if (!rule) {
        info("The interview identifies no other food restrictions. You return to your role as a villager.");
        advance("Return to the mat");
        break;
      }
      const [action, subject] = rule.action.split("-");
      info("Dukun’s perspective · " + (index + 1) + " / 6");
      if (action === "walk") {
        decision("Which path can you take?", "Pass under the clothesline", "Go around it", "TABOO_CHOICE", rule.action);
      } else if (action === "feed") {
        decision("A villager asks you to feed a " + subject + ".", "Feed the " + subject, "Decline the request", "TABOO_CHOICE", rule.action, index % 2);
      } else {
        const food = subject === "rebung" ? "Rebung (bamboo shoots)" : "Paku (edible fern)";
        decision("May you eat " + food + " during the ceremony?", "Yes", "No", "TABOO_CHOICE", rule.action, index % 2);
      }
      break;
    }
    case S.PREPARATION_VALIDATION:
      info("✓ " + journey.readiness.lastCelebrationYear + " · " + (journey.readiness.month === 7 ? "July" : "August") + " · Paddy absent");
      info("✓ Qualified Dukun · 12 materials · All six Pantang decisions");
      advance("Follow the Dukun to Guna");
      break;
    case S.JOURNEY_TO_GUNA:
      advance("Observe the offering at Guna");
      break;
    case S.GUNA_OFFERING:
      if (!journey.gunaOffering) {
        button(tasks, "Witness the offering", () => fade("At Guna the Dukun present the offerings.", () => act("OBSERVE_GUNA")), true);
      } else {
        info("Dukun — “When you hear Sebbang Sarang, stay at the side of the longhouse. Keep the middle clear.”");
        advance("Return to the longhouse");
      }
      break;
    case S.SEBBANG_SARANG_PROCESSION:
      button(tasks, "Watch the return procession", watchProcession, true);
      break;
    case S.PANGGAH_ENTRY:
      info(target("panggah").description);
      advance("Observe the symbolic ceremony");
      break;
    case S.SYMBOLIC_CEREMONY: {
      const call = story.sacredExpressions[0];
      if (!journey.ceremonyObserved) {
        button(tasks, "Witness the transition", () => fade("The Dukun carry out the symbolic ceremony off screen.", () => act("OBSERVE_CEREMONY")), true);
      } else {
        node(tasks, "h3", "The sacred call");
        info("“" + call.term + "” — " + call.context + " " + call.restriction);
        advance("The following morning");
      }
      break;
    }
    case S.PERIH_START:
      advance("Approach the doorway");
      break;
    case S.PERIH_RESTRICTIONS: {
      const day = PERIH_DAYS[journey.daysCompleted];
      if (!day) {
        info("Four days observed. Perih remains in effect until Biya.");
        advance("Observe Began Sandek on the hill");
      } else {
        info("Perih · Day " + journey.perihDay + " of 4");
        decision(day.question, day.allow, day.refuse, "PERIH_CHOICE", day.action, journey.perihDay === 3);
      }
      break;
    }
    case S.BEGAN_SANDEK:
      button(tasks, "Return home for Biya", () => fade("Four days have passed. Biya lifts the restrictions.", () => act("OBSERVE_BEGAN_SANDEK")), true);
      break;
    case S.BIYA:
      button(tasks, "Continue to Pak Biya", () => fade("4:00 AM · Pak Biya", () => act("ADVANCE")), true);
      break;
    case S.PAK_BIYA:
      for (const cue of story.musicCues) {
        const details = node(tasks, "details", "");
        node(details, "summary", cue.name);
        node(details, "p", cue.context);
      }
      info("Which type of Sebbang accompanies the return of the Dukun from Guna?");
      for (const cue of story.musicCues) button(tasks, cue.name, () => act("PAK_BIYA_ANSWER", { id: cue.id }));
      break;
    case S.NYARUOK:
      advance("Greet the neighbouring community");
      break;
    case S.HISTORICAL_REFLECTION:
      if (journey.reflectionRead) {
        node(tasks, "h3", "1990 · Kampung Annah Rais");
        info(current().summary);
        info("Those who witnessed it kept its memory alive. By listening to their stories and recording what they knew, another generation can learn about Annah Rais.");
        advance("Finish the story");
      } else {
        button(tasks, "Look back at Annah Rais", () => fade("1990 · Kampung Annah Rais", () => {
          scene.showLonghouse();
          act("REFLECT");
        }), true);
      }
      break;
  }
}

function act(type, data = {}) {
  const action = { type, ...data };
  const result = transitionPadawanJourney(journey, action);
  const status = $("stage-status");
  status.classList.toggle("error", !result.changed);
  status.textContent = result.message;
  if (!result.changed) {
    $("story-passage").open = false;
    if (type === "PERIH_CHOICE" && data.id === "leave-house") scene.returnIndoors();
    card.scrollTop = 0;
    return;
  }
  const moved = journey.stage !== result.state.stage;
  journey = result.state;
  decisions.push(action);
  progressStore.write(journey.complete ? null : decisions);
  renderStage(moved, type);
}
function renderStage(moved, type) {
  const status = $("stage-status");
  const stage = current();
  if (moved) {
    nearby = null;
    $("toast").hidden = true;
    $("game-hud").hidden = journey.complete;
    $("completion-screen").hidden = !journey.complete;
    scene.setStage(stage.id);
    scene.setPaused(journey.complete);
    scene.setTimeOfDay(stage.id === S.PAK_BIYA ? story.timing.pakBiyaApproximateHour : 10);
    syncSound();
    if (journey.complete) {
      $("completion-screen").scrollTop = 0;
      return;
    }
    $("stage-number").textContent = stage.phase + " · Scene " + stage.scene + " / " + scenes.length;
    if (stage.scene === 1) $("stage-number").textContent += " · 1990";
    $("stage-title").textContent = stage.title;
    $("stage-progress").value = stage.scene;
    $("story-passage").open = true;
    $("speaker").textContent = stage.speaker;
    $("narration").textContent = stage.narrative;
    $("objective").textContent = stage.objective;
    $("journal").hidden = stage.scene < 4;
    if (stage.id === S.VILLAGE_EXPLORATION) toast("All four conditions are met. Preparations can begin.");
    if (stage.id === S.BIYA) toast("Biya · Village restrictions lifted");
    if (stage.id === S.NYARUOK) toast("Correct. Sebbang Sarang marked the return. The following day, Nyaruok begins.");
  }
  if (!moved) $("story-passage").open = false;
  if (type === "PERIH_CHOICE" || type === "RESUME" && stage.id === S.PERIH_RESTRICTIONS) {
    if (journey.daysCompleted < 4 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      $("padawan-scene").animate([{ opacity: 1 }, { opacity: 0.12 }, { opacity: 1 }], 900);
    }
    scene.setTimeOfDay([9, 12, 16, 8, 17][journey.daysCompleted]);
    syncSound();
  }
  if (stage.id === S.PANGGAH_ENTRY && type === "VISIT") status.textContent = "";
  if (stage.id === S.PERIH_RESTRICTIONS) {
    $("objective").textContent = "Perih · " + PERIH_DAYS.map((_, i) =>
      (i < journey.daysCompleted ? "✓ " : "") + "Day " + (i + 1)).join(" · ");
  }
  scene.setObjective(pendingTargets(journey)[0], journey.collectedItems, journey.perihDay);
  renderTasks();
  renderInteractions();
  card.scrollTop = 0;
  syncScrollHint();
}
function savedJourney() {
  const actions = progressStore.read();
  let restored = createPadawanJourney();
  const valid = replayDecisions(actions, action => {
    // Earlier saves recorded the accepted interval instead of the calendar year.
    if (action.type === "CHECK_READINESS" && action.input?.yearsSinceLast === story.readiness.requiredIntervalYears
      && !("lastCelebrationYear" in action.input)) {
      delete action.input.yearsSinceLast;
      action.input.lastCelebrationYear = story.readiness.lastRecordedCelebrationYear;
    }
    const result = transitionPadawanJourney(restored, action);
    restored = result.state;
    return result.changed;
  });
  return valid && !restored.complete ? { restored, actions } : null;
}
function updateContinue() {
  const save = savedJourney();
  $("continue-game").hidden = !save;
  if (save) $("continue-game").textContent = "Continue · " + story.stages.find(s => s.id === save.restored.stage).title;
}
function begin(resume = false) {
  if (!userGate.ensureLoggedIn()) return;
  const save = resume && savedJourney();
  if (resume && !save) return updateContinue();
  userGate.recordPlay();
  decisions = save ? save.actions : [];
  journey = save ? save.restored : createPadawanJourney();
  $("main-menu").hidden = true;
  if (save) {
    $("stage-status").textContent = "";
    $("stage-status").classList.remove("error");
    renderStage(true, "RESUME");
  } else act("BEGIN");
}
$("begin-panggah").onclick = $("replay-game").onclick = () => begin();
$("continue-game").onclick = () => begin(true);
$("return-menu").onclick = () => {
  $("game-hud").hidden = true;
  closeOverlay();
  journey = createPadawanJourney();
  scene.setStage(S.START);
  scene.setTimeOfDay(10);
  $("main-menu").hidden = false;
  userGate.refresh();
};
$("render-quality").onchange = event => scene.setQuality(event.target.value);
for (const achievement of [
  "Learned the purpose of Gawai Panggah", "Understood the five-year cycle", "Identified the hot and cold belief",
  "Discovered twelve ritual materials", "Learned the Dukun’s prohibitions", "Witnessed the offering at Guna",
  "Respected the procession boundary", "Understood the symbolic ceremony", "Observed four days of Perih",
  "Witnessed Began Sandek", "Experienced Biya", "Distinguished both Sebbang traditions", "Completed Nyaruok",
  "Discovered the historical significance of 1990"
]) node($("achievements"), "li", achievement);

window.addEventListener("keydown", event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") {
    if (overlay) closeOverlay();
    else if (playing()) openOverlay("pause-overlay");
    return;
  }
  if (!playing() || event.target.closest?.("input,select")) return;
  switch (event.key.toLowerCase()) {
    case "e": interact(); break;
    case "f": interact(true); break;
    case "g": glossary(); break;
    case "j": if (!$("journal").hidden) journal(); break;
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
$("begin-panggah").disabled = true;
const scene = createPadawanScene({
  container: $("padawan-scene"),
  onReady() {
    $("scene-loading").hidden = true;
    $("begin-panggah").disabled = false;
    $("continue-game").disabled = false;
  },
  onNearbyChange(item) {
    nearby = item;
    renderInteractions();
  },
  onGongDistance(distance) {
    gong.volume = Math.max(0.1, 0.65 - distance * 0.045);
  },
  onRestriction: toast,
  onAssetError(error) {
    $("scene-loading").querySelector("p").textContent = "The Padawan scene could not be loaded";
    $("scene-loading").querySelector("small").textContent = error.message;
  }
});
scene.setQuality($("render-quality").value);
if (import.meta.env.DEV) {
  window.__PADAWAN__ = {
    getJourney: () => structuredClone(journey),
    getScene: () => scene.getSnapshot(),
    focusTarget: id => scene.focusTarget(id)
  };
}
