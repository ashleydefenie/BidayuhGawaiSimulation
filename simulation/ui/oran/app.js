import { createOranScene } from "../../scene/oran-scene.js";
import { DANCE_ROUNDS, createRitualState, eventReady, foodReady, getStageProgress, restoreRitualState,
  observed, omen, STAGE_DETAILS, transitionRitual } from "../../fsm/oran-fsm.js";
import { FORMATION, SKUUD, STRUCTURES, RITUAL_KNOWLEDGE as story, getDetailsById } from "../../rules/oran-rules.js";
import { createProgressStore } from "../../session/progress.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import { AmbientAudio } from "../../audio/ambient-audio.js";

const SAVE_KEY = "gawia-poris-oran-progress-v3";
const SETTINGS_KEY = "gawia-poris-oran-settings-v2";
const ambient = new AmbientAudio();
let state = createRitualState();
let overlay = null;
let nearby = "";
let focused = "";
let busy = false;
let sound = true;
let toastTimer;
let lastBoundary = 0;
const detail = () => STAGE_DETAILS[state.stage];
const playing = () => !overlay && !$("game-hud").hidden;
const $ = id => document.getElementById(id);
const tasks = $("tasks");
const actions = $("interactions");
const card = document.querySelector(".oran-story");
const reference = $("reader-content");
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
const progressStore = createProgressStore("oran", { legacyKey: SAVE_KEY, onError: toast });
const gate = mountSimulationFrontPage({
  simulationId: "oran", showFeedback: toast,
  onPlayerChange(username) {
    progressStore.select(username);
    updateContinue();
  }
});

function syncAudio() {
  if (playing() && sound) {
    ambient.start().then(() => {
      if (playing() && sound && busy && ["GONDANG_OGUONG", "RITUAL_DANCE"].includes(state.stage)) ambient.startTaboh();
      else ambient.stopMusic();
    }).catch(() => {});
  } else {
    ambient.stopMusic();
    ambient.stop().catch(() => {});
  }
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
  if (playing()) renderActions();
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

function observationReport(parent) {
  const seen = observed(state, "NGAWAH");
  const list = node(parent, "div");
  list.className = "checklist";
  for (const [name, id, sign] of [["Dead snake", "forest-floor", "snake"], ["Griak call", "tree-sounds", "griak"]]) {
    node(list, "span", name + " · " + (seen.includes(id) ? (state.scenario === sign ? "Yes" : "No") : "Unchecked"));
  }
  node(list, "span", seen.includes("land-observation") ? "Field inspected" : "Field unchecked");
  node(list, "span", "Land untouched");
}
function journal() {
  reader("Your quest journal");
  entry(detail().title, detail().objective);
  if (state.scenario) {
    node(reference, "h3", state.reassessments.length ? "Fresh observation" : "Observation report");
    observationReport(reference);
  }
  if (state.reassessments.length) entry("Ngawah report", "You reported " + (state.reassessments[0] === "snake" ? "a dead snake." : "the sound of a Griak bird."));
  for (const s of story.stages) {
    if (!s.scene || !state.completedStages.includes(s.id)) continue;
    entry(s.scene + " · " + s.title, s.narrative);
    if (s.id === "SACRIFICIAL_OFFERING") entry("Family offerings", story.offeringNote);
  }
}
function inventory() {
  reader("Offering materials · " + state.inventory.length + " / 6");
  for (const id of story.requiredItemIds) {
    const item = getDetailsById(id);
    entry((state.inventory.includes(id) ? "✓ " : "○ ") + item.name, item.description);
  }
}
$("journal").onclick = $("review").onclick = journal;
$("inventory-open").onclick = inventory;
$("glossary").onclick = $("review-glossary").onclick = glossary;
$("review-food").onclick = () => {
  reader("Four foods and Skuud");
  for (const item of [...story.foodPreparations, getDetailsById("skuud-station")]) entry(item.name, item.description);
};
$("review-objects").onclick = () => {
  reader("Ritual objects");
  for (const item of story.items.filter(item => item.category !== "collection")) entry(item.name, item.description);
};
$("open-scope-menu").onclick = () => {
  reader("The Sacred Beginning");
  entry("Singai, Bau", "You are a young Bidayuh farmer. This year the families plan a major year-end Gawia. Before anyone clears the land, you will learn why your family honours Ieng Sumuk Ieng Babai.");
  entry("Exploring", "Use WASD or the arrows to walk. Drag to look. Select a destination for a guided view. Press E to interact and F to collect. Tab opens your inventory, G the glossary, J the journal and Esc the pause menu.");
  entry("About the reconstruction", "The simulation draws on an interview about Singai traditions. The conversations, village layout, tasks and people you exchange gifts with are examples created for the simulation. Elders perform the rituals. The central sacrifice takes place off screen.");
  entry("Sound and captions", "Ambient sounds and instrumental cues are illustrative. The Griak call, Boris songs and the Pinyigar’s call are represented in text while recordings and permissions await confirmation.");
};
$("pause-button").onclick = () => modal("pause-overlay");
$("resume-button").onclick = $("close-reader").onclick = close;
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = sound ? "Mute" : "Unmute";
  $("sound").setAttribute("aria-pressed", sound);
  syncAudio();
};

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { toast("Storage is unavailable. This journey can continue in this tab."); }
}
function updateContinue() {
  const save = restoreRitualState(progressStore.read());
  const resume = save && !["START", "COMPLETED"].includes(save.stage);
  $("continue-game").hidden = !resume;
  if (resume) $("continue-game").textContent = "Continue · " + STAGE_DETAILS[save.stage].title;
}
function showMenu() {
  $("game-hud").hidden = $("completion-screen").hidden = true;
  $("main-menu").hidden = false;
  busy = false;
  state = createRitualState();
  scene.setMenuView();
  scene.setPaused(true);
  syncAudio();
  gate.refresh();
}
function begin(resume) {
  if (!gate.ensureLoggedIn()) return;
  const save = resume && restoreRitualState(progressStore.read());
  if (resume && !save) return toast("This save cannot be resumed.");
  gate.recordPlay();
  state = save || transitionRitual(createRitualState(), { type: "START" }).state;
  $("main-menu").hidden = $("completion-screen").hidden = true;
  $("game-hud").hidden = false;
  busy = false;
  render(true);
  if (state.stage === "RITUAL_DANCE" && state.danceRounds > 0 && eventReady(state)) observe();
  else syncAudio();
}
$("new-game").onclick = $("replay-game").onclick = () => begin(false);
$("continue-game").onclick = () => begin(true);
$("return-menu").onclick = () => { close(); showMenu(); };

function act(type, data = {}) {
  if (!playing() || busy) return;
  const result = transitionRitual(state, { type, ...data });
  if (!result.changed) {
    toast(result.message);
    return false;
  }
  const moved = result.state.stage !== state.stage;
  state = result.state;
  if (type === "EXCHANGE") scene.playExchange(data.id);
  if (type === "FOOD") scene.animateFood(data.id);
  if (type === "DAY" || data.value?.startsWith?.("Soak for")) fade();
  if (type === "COLLECT" || type === "REASSESS") focused = "";
  render(moved);
  if (result.message) toast(result.message);
  return true;
}

function fade() {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("oran-scene").animate([{ opacity: 1 }, { opacity: 0.12 }, { opacity: 1 }], 950);
  }
}
function arrange(spec, type, submit) {
  const selects = spec.map(([label, options]) => {
    const el = node(node(tasks, "label", label), "select");
    for (const option of ["Choose…", ...options]) node(el, "option", option);
    return el;
  });
  button(tasks, submit, () => act(type, { value: selects.map(el => el.value) }), true);
}
function options(prompt, choices, type, extra = {}) {
  info(prompt).className = "prompt";
  for (const [label, value] of choices) choice(label, type, { ...extra, value });
}
function observe() {
  if (busy || !playing()) return;
  const started = state.stage === "PAAD_SADIS" ? scene.playPaadStep(state.paadSadisStep) : scene.playEvent(state.stage);
  if (!started) return;
  busy = true;
  syncAudio();
  renderTasks();
  card.scrollTop = 0;
}
const events = {
  ELDER_ARRIVAL: "Welcome the Gawia Elders",
  STRUCTURE_CONSTRUCTION: "Watch the elders build",
  SACRIFICIAL_OFFERING: "Observe the morning ceremony",
  SADIS_PREPARATION: "Watch the preparations",
  GONDANG_OGUONG: "Watch the procession form",
  RITUAL_DANCE: "Watch all four rounds",
  FINAL_OFFERING: "Watch the Pinyigar place the offering",
  FEASTING: "Join the feast",
  CLEARING_BORI_ORAN: "Watch the Pinyigar establish the Pakuob"
};
function interact(collect = false) {
  if (!playing() || busy || !nearby || !scene.getActiveTargets().includes(nearby)) return;
  const id = nearby;
  if (state.stage === "FOOD_PREPARATION" && focused && focused !== id && story.foodPreparations.some(
    food => food.id === focused && (state.foodSteps[focused] ?? 0) < food.steps.length
  )) return toast("Finish the current station first.");
  if (collect) {
    if (state.stage !== "ITEM_COLLECTION") return;
    if (!observed(state).includes(id)) return toast("Inspect the item with E first.");
    return act("COLLECT", { id, value: id === "purut" ? "several" : id === "cooked-rice" ? "wrapped" : 1 });
  }
  focused = id;
  if (state.stage === "AJANG_EXCHANGE") return act("EXCHANGE", { id });
  if (state.stage === "FOOD_PREPARATION" || observed(state).includes(id)) {
    renderTasks();
    card.scrollTop = 0;
    return;
  }
  act("INSPECT", { id });
}
function guidance(ids) {
  const list = node(actions, "div");
  list.className = "guide";
  const here = ids.includes(nearby) ? nearby : "";
  if (here) {
    const name = getDetailsById(here).name;
    if (state.stage === "ITEM_COLLECTION" && observed(state).includes(here)) {
      const animal = here === "boar" || here === "live-chicken";
      button(list, "F · " + (animal ? "Confirm with villager" : "Collect " + name), () => interact(true), true);
    } else {
      button(list, "E · " + (state.stage === "AJANG_EXCHANGE" ? "Exchange with " : "") + name, () => interact(), true);
    }
  }
  const remaining = ids.filter(id => id !== here);
  if (!remaining.length) return;
  const destinations = node(list, "div");
  destinations.className = "split";
  for (const id of remaining) {
    button(destinations, "Find " + getDetailsById(id).name, () => {
      if (!scene.focusTarget(id)) return toast("Move closer and look towards the marker.");
      scene.focus();
    });
  }
}
function renderActions() {
  actions.replaceChildren();
  if (!playing() || busy || (getStageProgress(state).complete && state.stage !== "FOOD_PREPARATION")) return;
  const ids = scene.getActiveTargets();
  if (state.stage === "FOOD_PREPARATION") {
    if (foodReady(state)) {
      if (state.skuud) return;
      if (focused !== "skuud-station") guidance(ids);
      button(actions, "Continue to the offerings", () => act("ADVANCE"), focused !== "skuud-station");
      return;
    }
    if (story.foodPreparations.some(f => f.id === focused && (state.foodSteps[f.id] ?? 0) < f.steps.length)) return;
    return guidance(ids.filter(id => state.foodSteps[id] !== getDetailsById(id).steps.length));
  }
  if (state.stage === "PAAD_SADIS" || (state.stage === "NGAWAH" && omen(state)) || !ids.length) return;
  guidance(ids.filter(id => state.stage === "ITEM_COLLECTION" || !observed(state).includes(id)));
}

function prepare() {
  if (foodReady(state)) {
    info("Optional activity · " + getDetailsById("skuud-station").description);
    if (focused !== "skuud-station") info("Visit the Skuud station to try the combination, or continue to the offerings.");
    if (focused === "skuud-station") arrange(SKUUD, "SKUUD", "Tie the Skuud");
    return;
  }
  const food = story.foodPreparations.find(f => f.id === focused);
  const step = state.foodSteps[focused] ?? 0;
  if (!food || step === food.steps.length) {
    if (food) info("✓ " + food.name + " prepared. " + food.description);
    info("Visit a station and press E to begin.");
    return;
  }
  info(food.name + " · " + (step + 1) + " / " + food.steps.length).className = "count";
  options(food.steps[step], food.choices[step].map(value => [value, value]), "FOOD", { step, id: food.id });
}
function ngawah() {
  if (!state.scenario) {
    options("Choose a forest observation to explore.", [["A quiet forest", "clear"], ["A sign on the ground", "snake"], ["A sound in the canopy", "griak"]], "SCENARIO");
  } else if (state.reported) {
    info("“Thank you for telling me. Leave the land untouched.”");
    info("The interview does not specify what the community decides next. Try a separate observation as a learning exercise.");
    choice("Start a fresh observation", "REASSESS", {}, true);
  } else if (omen(state)) {
    info(omen(state) === "snake" ? "A dead snake lies on the forest floor. This is a bad omen." : "You hear a Griak bird in the canopy. Its call is a bad omen.");
    choice("Report the sign to your elder", "REPORT", {}, true);
  } else {
    if (focused === "forest-floor") info("Fallen leaves cover the ground. You see no dead snake.");
    if (focused === "tree-sounds") info("You listen among the trees. No Griak call is heard.");
    if (focused === "land-observation") info(getDetailsById(focused).description);
    choice("Begin clearing the land", "CLEAR_LAND");
  }
}
function poris() {
  const day = state.porisDays + 1;
  info(["Day 1 · Gawia day", "Day 2 · Staying in the Kupuo", "Day 3 · Another path", "Day 4 · The final day"][day - 1]).className = "count";
  if (day === 2) return options("Your family wants to visit its fields. May you leave the Kupuo today?", [["Yes", "yes"], ["No", "no"]], "DAY", { day });
  const id = day === 1 ? "pakuob" : "side-path";
  if (day !== 4 && !observed(state).includes(id)) return info("Approach the " + (day === 1 ? "village exit." : "alternative path."));
  info(day === 4 ? "Stay within the village until the whole day has passed." : getDetailsById(id).description);
  choice("Observe the rest of day " + day, "DAY", { day }, true);
}

function renderTasks() {
  tasks.replaceChildren();
  actions.replaceChildren();
  const s = detail();
  const seen = observed(state);
  const progress = getStageProgress(state);
  $("stage-status").textContent = progress.label;
  if (busy) {
    info(s.id === "PAAD_SADIS" ? s.steps[state.paadSadisStep] : "Observing · " + s.title);
    if (s.id === "RITUAL_DANCE") {
      const bar = node(tasks, "progress");
      bar.setAttribute("aria-label", "Dance rounds");
      bar.max = DANCE_ROUNDS;
      bar.value = state.danceRounds;
      $("stage-status").textContent = "Round " + (state.danceRounds + 1) + " of " + DANCE_ROUNDS;
    }
    if (s.id === "SACRIFICIAL_OFFERING") info("Sina Atuk · " + getDetailsById("sina-atuk").description + " The ceremony continues off screen.");
    if (s.id === "SADIS_PREPARATION") info("The Dayung Boris sing from the swing. Their song accompanies the preparation of the Sadis.");
    return;
  }
  if (focused && seen.includes(focused) && [1, 3, 5, 6, 7, 9, 11].includes(s.scene)) {
    info(getDetailsById(focused).name).className = "count";
    info(getDetailsById(focused).description);
  }
  if (s.id === "FOOD_PREPARATION" && progress.complete && !state.skuud) {
    prepare();
    renderActions();
    return;
  }
  if (progress.complete) {
    if (s.id === "NGAWAH") {
      info("You found neither of the two documented bad omens. Return to the village with your elder.");
      observationReport(tasks);
      return next("Submit observation report and return");
    }
    if (s.id === "FOOD_PREPARATION") info(getDetailsById("skuud-station").description);
    if (s.id === "PORIS_DECLARATION") info("Four complete days have passed, beginning on Gawia day. The community can now leave the Kupuo.");
    next(s.next === "COMPLETED" ? "Return to your family elder" : "Continue · " + STAGE_DETAILS[s.next].title);
    return;
  }
  if (s.id === "FINAL_OFFERING" && state.call) info("Pinyigar · “" + story.call + "”").className = "caption";
  if (eventReady(state)) {
    button(tasks, events[s.id], observe, true);
    return;
  }
  switch (s.id) {
    case "INTRODUCTION":
      if (!seen.length) {
        info("You wake at the longhouse. Walk with WASD, drag to look and press E beside your elder. You can also use Find to approach a destination.");
      } else {
        info("Saya revealed this first Gawia of the farming year. We ask our ancestors for an abundant harvest of podi.");
        const questions = node(tasks, "details");
        node(questions, "summary", "Ask your family elder");
        story.questions.forEach(({ prompt, answer }, id) => {
          button(questions, prompt, () => {
            if (!state.questions.includes(id)) act("ASK", { id });
            reader(prompt);
            entry("Family elder", answer);
          });
        });
        options("When do we hold Gawia Poris Oran?", [["Every farming year", "annual"], ["When a major year-end Gawia is planned", "major"]], "YEAR");
      }
      break;
    case "NGAWAH": ngawah(); break;
    case "FOOD_PREPARATION": prepare(); break;
    case "ITEM_COLLECTION": info("Press E to inspect and F to collect or confirm. Tab opens your inventory."); break;
    case "STRUCTURE_CONSTRUCTION":
      if (!state.authorised) options("Who may build the structures?", [["I will build them", "player"], ["The Gawia Elders", "elders"]], "BUILDER");
      else if (s.requiredTargets.every(target => seen.includes(target))) arrange(STRUCTURES, "STRUCTURES", "Check the structures");
      break;
    case "SACRIFICIAL_OFFERING":
      info(story.offeringNote);
      options("Why does each family receive a portion?", [["To seek a good paddy harvest", "harvest"], ["To mark the end of Poris", "poris"]], "PURPOSE");
      break;
    case "PAAD_SADIS":
      if (!state.platform) options("Where do the elders place the Sadis?", [[getDetailsById("bawar").name, "bawar"], ["Boris swing", "swing"], ["Depan Bori Oran", "path"]], "PLATFORM");
      else button(tasks, "Observe · " + s.steps[state.paadSadisStep], observe, true);
      break;
    case "GONDANG_OGUONG": arrange(FORMATION, "FORMATION", "Check the formation"); break;
    case "FINAL_OFFERING": choice("Witness the Pinyigar’s call", "CALL", {}, true); break;
    case "AJANG_EXCHANGE":
      if (!state.ajangReady) choice("Receive the Ajang prepared by the elder", "GIFTS", {}, true);
      else info("Each designated exchange counts once in this simulation.");
      break;
    case "CLEARING_BORI_ORAN": choice(story.cleanup[state.cleaned], "CLEAN", { step: state.cleaned }, true); break;
    case "PORIS_DECLARATION": poris(); break;
  }
  renderActions();
}

function render(moved) {
  progressStore.write(state.stage === "COMPLETED" ? null : state);
  const s = detail();
  if (moved) {
    nearby = focused = "";
    scene.setStage(s.id, state);
    $("story-passage").open = true;
    $("toast").hidden = true;
    fade();
  } else {
    scene.syncState(state);
    $("story-passage").open = false;
  }
  if (s.id === "COMPLETED") {
    $("game-hud").hidden = true;
    $("ending-copy").textContent = s.narrative;
    $("achievements").replaceChildren();
    for (const achievement of story.achievements) {
      if (achievement === "Discovered Skuud" && !state.skuud) continue;
      node($("achievements"), "li", achievement);
    }
    $("completion-screen").hidden = false;
    $("completion-screen").scrollTop = 0;
    syncAudio();
  }
  scene.setPaused(!playing());
  if (!playing()) return;
  $("stage-number").textContent = s.kicker + " · Scene " + s.scene + " / 15";
  $("stage-title").textContent = s.title;
  $("stage-progress").value = s.scene;
  $("speaker").textContent = s.scene <= 2 ? "Family elder" : "Story";
  $("narration").textContent = s.narrative;
  $("objective").textContent = s.objective;
  renderTasks();
  card.scrollTop = 0;
  scene.focus();
}
window.addEventListener("keydown", event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") {
    if (overlay) close();
    else if (playing()) modal("pause-overlay");
    return;
  }
  if (!playing() || event.target.closest?.("select,input")) return;
  switch (event.key.toLowerCase()) {
    case "tab": event.preventDefault(); inventory(); break;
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


const scene = createOranScene({
  container: $("oran-scene"),
  onReady() {
    $("scene-loading").hidden = true;
    $("new-game").disabled = false;
    $("continue-game").disabled = false;
    showMenu();
  },
  onNearbyChange(id) { nearby = id; renderActions(); },
  onBoundary() {
    if (Date.now() - lastBoundary > 3200) {
      toast("Poris is still in effect. Remain within the Kupuo.");
      lastBoundary = Date.now();
    }
  },
  onDanceProgress(rounds) {
    const bar = tasks.querySelector("progress");
    if (bar) bar.value = rounds;
    // Save each full circuit without restarting the music or animation.
    // The last circuit is recorded by onEventComplete.
    if (rounds >= DANCE_ROUNDS || Math.floor(rounds) <= state.danceRounds) return;
    const result = transitionRitual(state, { type: "EVENT", id: "RITUAL_DANCE", fraction: 1 });
    if (!result.changed) return;
    state = result.state;
    progressStore.write(state);
    $("stage-status").textContent = "Round " + (state.danceRounds + 1) + " of " + DANCE_ROUNDS;
  },
  onEventComplete(id, result) {
    busy = false;
    syncAudio();
    if (!act("EVENT", { id, ...result })) renderTasks();
  },
  onPaadStepComplete(step) {
    busy = false;
    act("BLESS", { step });
  },
  onAssetError(error) {
    $("scene-loading").querySelector("p").textContent = "Unable to load the village";
    $("scene-loading").querySelector("small").textContent = error.message;
  }
});
const settings = read(SETTINGS_KEY) ?? read("gawia-poris-oran-settings-v1") ?? {};
const quality = $("render-quality");
const sensitivity = $("look-sensitivity");
const volume = $("oran-music-volume");
if (["low", "balanced", "high"].includes(settings.quality)) quality.value = settings.quality;
sensitivity.value = settings.sensitivity ?? 1;
volume.value = settings.volume ?? 0.45;
function applySettings() {
  scene.setQuality(quality.value);
  scene.setSensitivity(sensitivity.value);
  ambient.setVolume(Number(volume.value));
  write(SETTINGS_KEY, { quality: quality.value, sensitivity: Number(sensitivity.value), volume: Number(volume.value) });
}
quality.onchange = sensitivity.onchange = volume.onchange = applySettings;
applySettings();
window.addEventListener("pagehide", () => ambient.stop());
if (import.meta.env.DEV) {
  window.__ORAN__ = {
    getState: () => structuredClone(state),
    getScene: () => scene.getSnapshot(),
    focusTarget: id => scene.focusTarget(id),
    inspectTarget: id => scene.inspectTarget(id)
  };
}
