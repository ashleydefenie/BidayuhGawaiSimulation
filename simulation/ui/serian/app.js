import bambooMusicUrl from "../../audio/Bidayuh Traditional Music.mp3";
import ritualMusicUrl from "../../audio/Bidayuh Traditional Music - after 14s.mp3";
import gongMusicUrl from "../../audio/Gong Sound Effect.mp3";
import { createSerianScene } from "../../scene/serian-scene.js";
import { TARGET_NAMES } from "../../scene/serian-stations.js";
import { createSerianAudio } from "../../audio/serian-audio.js";
import { createProgressStore } from "../../session/progress.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import knowledge from "../../knowledge/gawai-mparing-sawa.json" with { type: "json" };
import {
  FOODS, GALLERY_NOTES, QUESTIONS, SERIAN_GLOSSARY, SERIAN_SAJEN, VESSELS,
  hasAll, paddyHint, preparationChecks, validateHousehold
} from "../../rules/serian-rules.js";
import {
  SERIAN_STAGES, STAGE, createSerianJourney, isValidSerianSave, transitionSerianJourney
} from "../../fsm/serian-journey.js";

const SAVE_KEY = "gawai-mparing-sawa-serian-v2";
const $ = (selector) => document.querySelector(selector);
const hud = $("#game-hud");
const context = $("#context-panel");
const prompt = $("#interaction-prompt");
const mainAction = $("#stage-action");
const options = $("#stage-options");
const progress = $("#event-progress");
const curtain = $("#cinematic-transition");
const representation = knowledge.simulationRepresentation;
const finalWords = "The paddy is safe in the tampa-tampa padi. We give thanks to these places, honour the spirits of our ancestors and ready ourselves for the work ahead.\n\nThe harvest has been remembered. Blessings have been sought. As one cycle ends, another begins.";
let state = createSerianJourney();
let sound = true;
let busy = false;
let nearby = "";
let toastTimer;
let fadeTimer;
let primary = null;
const overlays = [];
const progressStore = createProgressStore("serian", { legacyKey: SAVE_KEY, onError: toast });
const userGate = mountSimulationFrontPage({
  simulationId: "serian", showFeedback: toast,
  onPlayerChange(username) {
    progressStore.select(username);
    updateContinue();
  }
});

function channel(url, volume) {
  const audio = new Audio(url);
  audio.preload = "none";
  audio.loop = true;
  audio.volume = volume;
  return audio;
}

const audio = createSerianAudio({
  bamboo: channel(bambooMusicUrl, 0.7), ritual: channel(ritualMusicUrl, 0.65),
  gong: channel(gongMusicUrl, 0.6), crowd: null
});

function toast(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => { $("#toast").hidden = true; }, 3300);
}

function node(tag, text, className = "") {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = className;
  return item;
}

function button(container, label, handler, confirm = false) {
  const el = node("button", label, "objective-action" + (confirm ? " confirm" : ""));
  el.type = "button";
  el.onclick = handler;
  container.append(el);
  return el;
}

function readSave() {
  const data = progressStore.read();
  return isValidSerianSave(data) ? data : null;
}

function updateContinue() {
  const save = readSave();
  $("#continue-game").disabled = !save;
  $("#continue-detail").textContent = save ? SERIAN_STAGES[save.stage - 1].title : "No saved progress";
}

function save() {
  if (state.stage !== STAGE.START) progressStore.write(state.stage === STAGE.COMPLETED ? null : state);
}

function pauseIfNeeded() {
  const paused = hud.hidden || overlays.length > 0;
  scene.setPaused(paused);
  audio.update({ stage: state.stage, paused: paused || !sound });
  for (const element of [hud, $("#main-menu"), $("#completion-screen")]) element.inert = overlays.length > 0;
  overlays.forEach(({ panel }) => { panel.inert = panel !== overlays.at(-1).panel; });
}

function show(panel) {
  if (overlays.some((entry) => entry.panel === panel)) return;
  overlays.push({ panel, trigger: document.activeElement });
  panel.hidden = false;
  panel.scrollTop = 0;
  pauseIfNeeded();
  panel.querySelector("button")?.focus({ preventScroll: true });
}

function close() {
  const entry = overlays.pop();
  if (!entry) return;
  entry.panel.hidden = true;
  entry.panel.inert = false;
  pauseIfNeeded();
  if (!overlays.length && !hud.hidden) $("#serian-scene canvas").focus();
  else entry.trigger?.focus({ preventScroll: true });
}

function info(kicker, title, description, actions = [], food = false) {
  $("#context-kicker").textContent = kicker;
  $("#context-title").textContent = title;
  $("#context-description").textContent = description;
  const controls = $("#context-options");
  controls.replaceChildren();
  context.classList.toggle("inspect-food", food);
  for (const [label, handler, stay] of actions) {
    button(controls, label, () => {
      if (!stay) close();
      handler?.();
    }, !stay);
  }
  show(context);
}

function setPrimary(label, handler) {
  primary = handler;
  mainAction.textContent = label;
  mainAction.hidden = !handler;
}

function offerGuide(id) {
  button(options, "Find " + TARGET_NAMES[id], () => {
    scene.focusTarget(id);
    if (window.innerWidth <= 920) fold(true);
    $("#serian-scene canvas").focus();
  });
}

function updatePrompt() {
  const call = state.stage === STAGE.TRADITIONAL_PROCESSION && !state.called;
  prompt.classList.toggle("call", call);
  prompt.hidden = busy || (!nearby && !call);
  prompt.textContent = call ? "Space · Join the welcoming call" : nearby ? "E · " + TARGET_NAMES[nearby] : "";
  $(".reticle").classList.toggle("is-active", Boolean(nearby));
}

function fold(collapsed) {
  $("#objective-body").hidden = collapsed;
  $("#fold").textContent = collapsed ? "Show" : "Hide";
  $("#fold").setAttribute("aria-expanded", String(!collapsed));
}

function render() {
  const stage = SERIAN_STAGES[state.stage - 1];
  $("#stage-number").textContent = stage.phase + " · " + (stage.scenes.length === 2 ? "Scenes " : "Scene ") + stage.scenes.join("–") + " / 16";
  $("#stage-title").textContent = stage.title;
  $("#objective-kicker").textContent = stage.speaker;
  $("#objective-description").textContent = stage.narrative;
  $("#objective-heading").textContent = stage.objective;
  const list = $("#objective-list");
  list.replaceChildren();
  options.replaceChildren();
  setPrimary("", null);
  let hint = "Walk towards the label. Press E or tap the prompt.";
  switch (stage.id) {
    case STAGE.INTRODUCTION:
      offerGuide("elder");
      break;
    case STAGE.HOUSEHOLD_REPRESENTATIVE:
      hint = state.answers.length + " / 3 conversations";
      for (const { id, question, answer } of QUESTIONS) {
        const known = state.answers.includes(id);
        button(options, (known ? "✓ " : "") + question, () => {
          if (!known) act({ type: "ASK", id });
          info("Family elder", question, answer, [["Back to our conversation"]]);
        });
      }
      if (hasAll(QUESTIONS, state.answers)) setPrimary(stage.action, () => act({ type: "ACCEPT_ROLE" }));
      break;
    case STAGE.LONGHOUSE_EXPLORATION:
      hint = "Explore the trays, instruments and Sanggar. Find the mat by your family’s baskets.";
      offerGuide("mat");
      break;
    case STAGE.PADDY_PREPARATION:
      hint = paddyHint(state);
      for (const [label, done] of preparationChecks(state).slice(2, 5)) {
        list.append(node("li", label, done ? "is-complete" : ""));
      }
      if (!state.vessel) VESSELS.forEach(offerGuide);
      else offerGuide(state.seeds ? "mat" : "padi");
      break;
    case STAGE.SAJEN_EXPLORATION: {
      hint = state.foods.length + " / " + FOODS.length + " foods identified";
      const next = FOODS.find((item) => !state.foods.includes(item.id));
      if (next) offerGuide(next.id);
      button(options, (state.notesRead ? "✓ " : "") + "Read the other three Sajen entries", () => {
        info("Cultural gallery", "Three more Sajen", GALLERY_NOTES.map(describe).join("\n\n"), [
          ["Return to the display", () => { if (!state.notesRead) act({ type: "READ_NOTES" }); }]
        ]);
      });
      if (validateHousehold(state).valid) setPrimary("Return to the family mat", () => act({ type: "FINISH_GALLERY" }));
      break;
    }
    case STAGE.HOUSEHOLD_VALIDATION:
      hint = "Your " + TARGET_NAMES[state.vessel] + " is on the woven mat.";
      offerGuide("mat");
      break;
    case STAGE.SANGGAR_DISCOVERY:
    case STAGE.TABUR_CEREMONY:
      offerGuide("sanggar");
      break;
    case STAGE.BAMBOO_WELCOME:
      hint = "Listen for the bamboo, or follow the musicians’ label beside the doorway.";
      offerGuide("bamboo");
      break;
    case STAGE.TRADITIONAL_PROCESSION:
      hint = state.called ? "The guests have called out together." : "Press Space or tap the call to join in.";
      if (state.called) setPrimary("Follow the procession", startEvent);
      break;
    case STAGE.CEREMONIAL_SACRIFICE:
      hint = "The scene fades to black during the sacrifice.";
      setPrimary(stage.action, startEvent);
      break;
    case STAGE.BIREHE_CEREMONY:
      if (state.presented) {
        hint = "Who is Birehe presented to?";
        $("#objective-heading").textContent = "Think back to Tabur.";
        for (const [id, label] of [["musicians", "A. The traditional musicians"], ["families", "B. Household representatives"],
          ["unseen", "C. The unseen guests invited by the Tua Gawai"], ["performers", "D. The performing group"]]) {
          button(options, label, () => act({ type: "ANSWER_BIREHE", id }));
        }
      } else {
        hint = "Look beside the steaming pot.";
        offerGuide("birehe");
      }
      break;
    case STAGE.CIRCLE_FORMATION:
      hint = "Stand on the gold marker, then press E or tap the prompt.";
      offerGuide("circle");
      break;
    case STAGE.COMMUNITY_DANCE:
      hint = "Movement is guided. Stay in the circle until you have witnessed both ceremonies.";
      setPrimary(stage.action, startEvent);
      break;
    case STAGE.CLOSING_REFLECTION:
      hint = "";
      setPrimary(stage.action, () => {
        scene.showFields();
        $(".objective-card").scrollTop = 0;
        $("#objective-kicker").textContent = "Kampung Pichin · Penghabis Tahun";
        $("#objective-description").textContent = finalWords;
        $("#objective-heading").textContent = "";
        setPrimary("Complete Gawai Mparing Sawa", () => act({ type: "FINISH_REFLECTION" }));
      });
      break;
  }
  $("#stage-next-hint").textContent = hint;
  updatePrompt();
}

function fade() {
  clearTimeout(fadeTimer);
  curtain.classList.add("is-visible");
  fadeTimer = setTimeout(() => curtain.classList.remove("is-visible"), 420);
}

function enterStage() {
  busy = false;
  nearby = "";
  progress.hidden = true;
  curtain.classList.remove("is-visible");
  while (overlays.length) close();
  $("#main-menu").hidden = state.stage !== STAGE.START;
  $("#completion-screen").hidden = state.stage !== STAGE.COMPLETED;
  hud.hidden = state.stage === STAGE.START || state.stage === STAGE.COMPLETED;
  scene.setStage(state.stage);
  scene.syncState(state);
  pauseIfNeeded();
  if (state.stage === STAGE.COMPLETED) {
    fade();
    showAchievements();
    updateContinue();
    $("#completion-title").focus();
  } else if (state.stage === STAGE.START) {
    userGate.refresh();
    $("#new-game").focus();
  } else {
    if (state.stage === STAGE.INTRODUCTION) fade();
    fold(false);
    render();
    $(".objective-card").scrollTop = 0;
    $("#serian-scene canvas").focus();
  }
}

function act(action) {
  const result = transitionSerianJourney(state, action);
  if (result.changed) $("#toast").hidden = true;
  if (result.message && action.type !== "WELCOME_CALL") toast(result.message);
  if (!result.changed) return false;
  const previous = state.stage;
  state = result.state;
  save();
  if (previous !== state.stage) enterStage();
  else {
    if (action.type === "PRESENT_BIREHE") {
      busy = false;
      progress.hidden = true;
    }
    scene.syncState(state);
    if (!busy) {
      fold(false);
      render();
    }
  }
  return true;
}

function startEvent() {
  if (busy || !scene.playEvent(state.stage)) return;
  $("#toast").hidden = true;
  busy = true;
  progress.hidden = false;
  $("#narrative-text").textContent = "";
  $("#rejoin").hidden = true;
  updatePrompt();
  $("#serian-scene canvas").focus();
}

function describe(item) {
  return item.name + " · " + item.quantity + " " + item.unit + "\n" + item.description;
}

const discoveries = {
  julang: "A Julang is a round brass tray. It can hold your household’s paddy seeds.",
  tampi: "A Tampi is a woven winnowing tray. It can also hold your household’s paddy seeds.",
  padi: "Biji Padi are the paddy seeds each family brings to the gathering.",
  gong: "The gong or Sebbang accompanies the traditional performing group.",
  bamboo: "Bidayuh bamboo music welcomes the guests and calls them into the longhouse.",
  sanggar: "The Sanggar must be present for Gawai Mparing Sawa. It stands on the Tanju Gawai, where the Tua Gawai conducts Tabur. The villagers later dance around it."
};

function interact() {
  if (busy || hud.hidden || overlays.length) return;
  const id = scene.interact();
  const name = TARGET_NAMES[id];
  const stage = SERIAN_STAGES[state.stage - 1];
  if (state.stage === STAGE.TRADITIONAL_PROCESSION && !state.called) {
    if (act({ type: "WELCOME_CALL" })) startEvent();
    return;
  }
  if (!id) return toast("Move closer to a label or use Find.");
  switch (state.stage) {
    case STAGE.INTRODUCTION:
      act({ type: "SPEAK_TO_ELDER" });
      break;
    case STAGE.LONGHOUSE_EXPLORATION:
      if (id === "mat") act({ type: "FIND_MAT" });
      else info("Along the longhouse", name, discoveries[id], [["Continue exploring"]]);
      break;
    case STAGE.PADDY_PREPARATION:
      fold(false);
      if (id === "mat") {
        act({ type: "PLACE_SEEDS" });
      } else if (VESSELS.includes(id)) {
        info("Choose one tray", name, discoveries[id], [
          ["Use the " + name, () => { if (state.vessel !== id) act({ type: "SELECT_VESSEL", id }); }]
        ]);
      } else if (id === "padi") {
        if (!state.vessel || state.seeds) return toast(paddyHint(state));
        info("Paddy basket", name, discoveries[id], [["Collect the seeds", () => act({ type: "COLLECT_SEEDS", id })]]);
      } else act({ type: "SELECT_VESSEL", id: id === "rice" ? "beras" : id });
      break;
    case STAGE.SAJEN_EXPLORATION: {
      fold(false);
      const item = FOODS.find((food) => food.id === id);
      if (!item) break;
      scene.focusTarget(id);
      if (!state.foods.includes(id)) act({ type: "IDENTIFY", id });
      info("Sajen · " + item.quantity + " " + item.unit, name, item.description, [
        ["Rotate object", () => scene.rotateFood(id, Math.PI / 4), true], ["Continue exploring"]
      ], true);
      break;
    }
    case STAGE.HOUSEHOLD_VALIDATION:
      info("Family elder", "Our " + TARGET_NAMES[state.vessel], preparationChecks(state).map(([label, done]) => (done ? "✓ " : "○ ") + label).join("\n"),
        [["Join the other families", () => act({ type: "REVIEW" })]]);
      break;
    case STAGE.SANGGAR_DISCOVERY:
      info("Tua Gawai · Tanju Gawai", name, discoveries[id], [["Listen for the guests", () => act({ type: "INSPECT_SANGGAR" })]]);
      break;
    case STAGE.BAMBOO_WELCOME:
      info("At the entrance", name, discoveries[id], [[stage.action, startEvent]]);
      break;
    case STAGE.TABUR_CEREMONY:
      info("Tanju Gawai", "Inviting the unseen guests", "Stand with the villagers and watch the Tua Gawai. You can look around from the observation area. The unseen guests are welcomed through the invitation.", [[stage.action, startEvent]]);
      break;
    case STAGE.BIREHE_CEREMONY:
      if (state.presented) break;
      if (!state.bireheInspected) act({ type: "INSPECT_BIREHE" });
      info("Village elder", name, stage.narrative, [["Observe the presentation", startEvent]]);
      break;
    case STAGE.CIRCLE_FORMATION:
      act({ type: "JOIN_CIRCLE" });
      break;
  }
}

function showJournal() {
  const list = $("#journal-list");
  list.replaceChildren();
  $("#journal-summary").textContent = state.vessel ? "Our tray · " + TARGET_NAMES[state.vessel] + (state.placed ? " with Biji Padi" : "") : "Your discoveries are recorded as you explore.";
  const add = (title, text) => {
    const entry = node("article", "");
    entry.append(node("h3", title), node("p", text));
    list.append(entry);
  };
  add("Mparing Sawa · Penghabis Tahun", knowledge.overview.intro);
  add(SERIAN_STAGES[0].title, "“" + SERIAN_STAGES[0].narrative + "”");
  QUESTIONS.forEach(({ id }, index) => { if (state.answers.includes(id)) add(...knowledge.overview.facts[index]); });
  if (state.stage >= STAGE.PADDY_PREPARATION) {
    for (const id of [...VESSELS, "padi"]) add(TARGET_NAMES[id], discoveries[id]);
  }
  for (const item of SERIAN_SAJEN) {
    if (state.foods.includes(item.id) || (item.display === "information" && state.notesRead)) {
      add(item.name + " · " + item.quantity + " " + item.unit, item.description);
    }
  }
  for (const stage of SERIAN_STAGES) {
    if (stage.id >= STAGE.SANGGAR_DISCOVERY && state.completedStages.includes(stage.id)) add(stage.title, stage.guideSummary);
  }
  if (state.stage >= STAGE.TABUR_CEREMONY) add("About the timing of Tabur", representation.timingNote);
  add("About this simulation", representation.note);
  show($("#journal-overlay"));
}

function showAchievements() {
  const achievements = [
    "Learned the three meanings of Mparing Sawa", "Represented your household", "Recognised the Julang and Tampi",
    "Prepared Biji Padi in a " + TARGET_NAMES[state.vessel], "Learned about all eleven Sajen", "Discovered the Sanggar",
    "Welcomed guests with bamboo music", "Joined the “TRA TRAAA!!” call", "Witnessed the ceremonial sacrifice",
    "Observed the invitation during Tabur", "Learned who receives Birehe", "Danced with the community",
    "Witnessed Mipis Ratus and Mipis Ihang Padi"
  ];
  $("#achievements").replaceChildren(...achievements.map((text) => node("li", text)));
}

function begin(resume = false) {
  if (!$("#scene-loading").hidden) return;
  if (!userGate.ensureLoggedIn()) return;
  const next = resume ? readSave() : transitionSerianJourney(createSerianJourney(), { type: "START" }).state;
  if (!next) return updateContinue();
  userGate.recordPlay();
  state = next;
  enterStage();
  save();
}

function returnMenu() {
  save();
  state = createSerianJourney();
  enterStage();
}

const scene = createSerianScene({
  container: $("#serian-scene"),
  onReady: () => { $("#scene-loading").hidden = true; },
  onAssetError: (error) => {
    $("#scene-loading p").textContent = "The Serian longhouse could not be loaded";
    $("#scene-loading small").textContent = error.message;
  },
  onNearbyChange: (id) => { nearby = id; updatePrompt(); },
  onAction: act,
  onBambooDistance: audio.setBambooDistance,
  onEventProgress: ({ label, blackout = false, outside = false }) => {
    if ($("#narrative-text").textContent !== label) $("#narrative-text").textContent = label;
    curtain.classList.toggle("is-visible", blackout);
    $("#rejoin").hidden = !outside;
  }
});
scene.setQuality($("#render-quality").value);
$("#story-note").textContent = representation.note + " " + representation.timingNote;
for (const { term, meaning } of SERIAN_GLOSSARY) {
  const row = node("div", "");
  row.append(node("dt", term), node("dd", meaning));
  $("#glossary-list").append(row);
}

for (const id of ["new-game", "replay-game", "restart-game"]) $("#" + id).onclick = () => begin();
for (const id of ["return-menu", "completion-menu"]) $("#" + id).onclick = returnMenu;
for (const id of ["open-glossary", "glossary-open", "review-glossary"]) $("#" + id).onclick = () => show($("#glossary-overlay"));
for (const id of ["close-glossary", "close-instructions", "context-close", "close-journal", "resume-button"]) $("#" + id).onclick = close;
$("#journal-open").onclick = $("#review-journey").onclick = showJournal;
$("#continue-game").onclick = () => begin(true);
$("#pause-button").onclick = () => show($("#pause-overlay"));
$("#open-instructions").onclick = () => show($("#instructions-overlay"));
$("#fold").onclick = () => fold(!$("#objective-body").hidden);
mainAction.onclick = () => primary?.();
prompt.onclick = interact;
$("#rejoin").onclick = () => scene.rejoin();
$("#render-quality").onchange = (event) => scene.setQuality(event.target.value);
$("#audio-toggle").onclick = (event) => {
  sound = !sound;
  event.currentTarget.textContent = sound ? "Sound on" : "Sound off";
  event.currentTarget.setAttribute("aria-pressed", String(sound));
  pauseIfNeeded();
};
for (const name of ["bamboo", "ritual", "gong"]) {
  $("#" + name + "-volume").oninput = (event) => {
    $("#" + name + "-value").value = Math.round(event.target.value * 100) + "%";
    audio.setVolume(name, event.target.value);
  };
}

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key !== "Escape" && event.target.matches?.("input, select")) return;
  const key = event.key.toLowerCase();
  if (key === "escape") {
    if (overlays.length) close();
    else if (!hud.hidden) show($("#pause-overlay"));
  } else if (key === "g") {
    if (overlays.at(-1)?.panel === $("#glossary-overlay")) close();
    else show($("#glossary-overlay"));
  } else if (!overlays.length && !hud.hidden && (key === "e" || key === " " && state.stage === STAGE.TRADITIONAL_PROCESSION)) {
    event.preventDefault();
    interact();
  }
});

document.querySelectorAll("[data-direction]").forEach((control) => {
  const release = () => scene.setDirection(control.dataset.direction, false);
  control.onpointerdown = (event) => { event.preventDefault(); scene.setDirection(control.dataset.direction, true); };
  control.onpointerup = control.onpointerleave = control.onpointercancel = release;
});
updateContinue();

if (import.meta.env.DEV) {
  window.__SERIAN__ = {
    getState: () => structuredClone(state), getScene: () => scene.getSnapshot(),
    act, interact, stageAction: () => primary?.(), focusTarget: scene.focusTarget, scene, beginNew: () => begin()
  };
}
