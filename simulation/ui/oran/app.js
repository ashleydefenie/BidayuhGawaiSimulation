import { createOranScene } from "../../scene/oran-scene.js";
import { AmbientAudio } from "../../audio/ambient-audio.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import {
  createRitualState,
  getStageProgress,
  isStageComplete,
  isValidSavedState,
  recordInteraction,
  advanceFoodPreparation,
  advancePaadSadis,
  markEventComplete,
  setDanceProgress,
  transitionRitual,
  STAGES,
  STAGE_DETAILS
} from "../../fsm/oran-fsm.js";
import {
  FOOD_PREPARATIONS,
  REQUIRED_GAME_ITEMS,
  RITUAL_KNOWLEDGE,
  getDetailsById
} from "../../rules/oran-rules.js";

const SAVE_KEY = "gawia-poris-oran-progress-v2";
const SETTINGS_KEY = "gawia-poris-oran-settings-v2";
const LEGACY_SETTINGS_KEY = "gawia-poris-oran-settings-v1";
const audio = new AmbientAudio();
const $ = (selector) => document.querySelector(selector);

const elements = {
  scene: $("#village-scene"),
  loading: $("#scene-loading"),
  mainMenu: $("#main-menu"),
  newGame: $("#new-game"),
  continueGame: $("#continue-game"),
  continueDetail: $("#continue-detail"),
  storyScreen: $("#story-screen"),
  storyText: $("#story-text"),
  storyContinue: $("#story-continue"),
  hud: $("#game-hud"),
  stageNumber: $("#stage-number"),
  stageTitle: $("#stage-title"),
  journeyProgress: $("#journey-progress"),
  objectiveKicker: $("#objective-kicker"),
  objectiveHeading: $("#objective-heading"),
  objectiveList: $("#objective-list"),
  objectiveFraction: $("#objective-fraction"),
  objectiveFill: $("#objective-progress-fill"),
  objectiveStatus: $("#objective-status"),
  stageAction: $("#stage-action"),
  inventoryCount: $("#inventory-count"),
  inventoryModalCount: $("#inventory-modal-count"),
  inventoryList: $("#inventory-list"),
  reticle: $("#reticle"),
  prompt: $("#interaction-prompt"),
  objectCard: $("#object-card"),
  objectCardClose: $("#object-card-close"),
  objectCardKicker: $("#object-card-kicker"),
  objectCardTitle: $("#object-card-title"),
  objectCardDescription: $("#object-card-description"),
  objectCardStatus: $("#object-card-status"),
  context: $("#context-panel"),
  contextKicker: $("#context-kicker"),
  contextTitle: $("#context-title"),
  contextDescription: $("#context-description"),
  contextSteps: $("#context-steps"),
  contextStatus: $("#context-status"),
  contextAction: $("#context-action"),
  contextControls: $("#context-controls"),
  narrativeKicker: $("#narrative-kicker"),
  narrativeText: $("#narrative-text"),
  danceCounter: $("#dance-counter"),
  danceRoundLabel: $("#dance-round-label"),
  roundFill: $("#round-progress-fill"),
  pauseOverlay: $("#pause-overlay"),
  inventoryOverlay: $("#inventory-overlay"),
  instructionsOverlay: $("#instructions-overlay"),
  aboutOverlay: $("#about-overlay"),
  porisScreen: $("#poris-screen"),
  completionScreen: $("#completion-screen"),
  audioToggle: $("#audio-toggle"),
  sensitivity: $("#look-sensitivity"),
  sensitivityValue: $("#sensitivity-value"),
  quality: $("#render-quality"),
  toast: $("#toast")
};

let state = createRitualState();
let mode = "menu";
let hasJourney = false;
let busy = false;
let selectedId = "";
let contextActionHandler = null;
let contextOpen = false;
let currentDanceRound = 1;
let toastTimer = 0;
let returnFocus = null;
let nearbyTargetId = "";
let dismissedInfoTargetId = "";
// Mirrors the stylesheet's touch-controls breakpoint, so the wording matches the visible buttons.
const touchLayout = window.matchMedia("(max-width: 760px), (pointer: coarse)");

function showToast(message, duration = 3000) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, duration);
}

const userGate = mountSimulationFrontPage({ simulationId: "oran", showFeedback: showToast });

function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!isValidSavedState(saved)) return null;
    const fresh = createRitualState();
    const validStages = new Set(Object.keys(STAGE_DETAILS));
    return {
      ...fresh,
      ...saved,
      inventory: saved.inventory.filter((id) => REQUIRED_GAME_ITEMS.includes(id)),
      completedStages: saved.completedStages.filter((id) => validStages.has(id)),
      ajangRecipients: saved.ajangRecipients.filter((id) => STAGE_DETAILS.AJANG_EXCHANGE.requiredTargets.includes(id))
    };
  } catch {
    return null;
  }
}

function saveProgress() {
  if (!hasJourney) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    showToast("Progress could not be saved in this browser. The current session remains playable.");
  }
}

function updateContinueButton() {
  const saved = readSave();
  elements.continueGame.disabled = !saved;
  if (!saved) {
    elements.continueDetail.textContent = "No saved progress";
    return;
  }
  const details = STAGE_DETAILS[saved.stage];
  elements.continueDetail.textContent = saved.stage === STAGES.COMPLETED
    ? "Journey completed"
    : `Scene ${String(details.scene).padStart(2, "0")} · ${details.title}`;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function currentObservations() {
  return state.interactions[state.stage] ?? [];
}

function objectiveEntries() {
  const details = STAGE_DETAILS[state.stage];
  if (state.stage === STAGES.FOOD_PREPARATION) {
    return FOOD_PREPARATIONS.map((food) => ({
      id: food.id,
      label: `${food.name} · ${Math.min(state.foodSteps[food.id] ?? 0, food.steps.length)}/${food.steps.length} steps`,
      complete: (state.foodSteps[food.id] ?? 0) >= food.steps.length
    }));
  }
  if (state.stage === STAGES.ITEM_COLLECTION) {
    return REQUIRED_GAME_ITEMS.map((id) => ({
      id,
      label: getDetailsById(id).name,
      complete: state.inventory.includes(id)
    }));
  }
  if (state.stage === STAGES.PAAD_SADIS) {
    return details.steps.map((label, index) => ({
      id: `paad-${index}`,
      label,
      complete: index < state.paadSadisStep,
      current: index === state.paadSadisStep
    }));
  }
  if (state.stage === STAGES.RITUAL_DANCE) {
    return Array.from({ length: 4 }, (_, index) => ({
      id: `round-${index + 1}`,
      label: `Complete round ${index + 1}`,
      complete: index < state.danceRounds,
      current: index === state.danceRounds
    }));
  }
  if (state.stage === STAGES.AJANG_EXCHANGE) {
    return details.requiredTargets.map((id) => ({
      id,
      label: `Give one Ajang to ${getDetailsById(id).name}`,
      complete: state.ajangRecipients.includes(id)
    }));
  }
  if (details.event) {
    return [{
      id: details.event,
      label: details.objective,
      complete: Boolean(state.eventCompleted[state.stage]),
      current: !state.eventCompleted[state.stage]
    }];
  }
  return details.requiredTargets.map((id) => ({
    id,
    label: `Inspect ${getDetailsById(id)?.name ?? id}`,
    complete: currentObservations().includes(id)
  }));
}

function eventActionLabel() {
  return {
    ELDER_ARRIVAL: "Witness the elders' arrival",
    STRUCTURE_CONSTRUCTION: "Observe structure construction",
    SACRIFICIAL_OFFERING: "Read the non-graphic event",
    SADIS_PREPARATION: "Observe Sadis preparation",
    GONDANG_OGUONG: "Start Gondang Oguong",
    RITUAL_DANCE: state.danceRounds ? "Resume the four-round dance" : "Begin the four-round dance",
    FINAL_OFFERING: "Witness the final offering",
    FEASTING: "Join the feasting scene",
    CLEARING_BORI_ORAN: "Witness clearing and Pakuob setup"
  }[state.stage] ?? "Begin scripted event";
}

function renderObjectives() {
  const details = STAGE_DETAILS[state.stage];
  const progress = getStageProgress(state);
  elements.objectiveKicker.textContent = details.kicker;
  elements.objectiveHeading.textContent = details.objective;
  elements.objectiveList.replaceChildren();
  for (const entry of objectiveEntries()) {
    const item = createElement("li", `${entry.complete ? "is-complete" : ""}${entry.current ? " is-current" : ""}`, entry.label);
    elements.objectiveList.append(item);
  }
  elements.objectiveFraction.textContent = `${progress.current} / ${progress.total}`;
  elements.objectiveFill.style.width = `${Math.min(100, progress.current / progress.total * 100)}%`;
  elements.objectiveStatus.textContent = busy
    ? "Scripted event in progress — observe the performers. Continue when it finishes."
    : progress.complete && details.next
      ? `Next: select “Continue · ${STAGE_DETAILS[details.next].title}”.`
      : state.stage === STAGES.FOOD_PREPARATION
        ? "Next: approach each labelled station automatically, then use its step buttons."
        : state.stage === STAGES.PAAD_SADIS
          ? `Next: select “Perform action ${state.paadSadisStep + 1} of ${details.steps.length}”.`
          : details.event
            ? `Next: select “${eventActionLabel()}” in the objective panel.`
            : `${progress.label}. Next: approach each labelled target for automatic interaction, then select Continue.`;

  let actionLabel = "";
  if (busy) {
    actionLabel = "Event in progress…";
  } else if (state.stage === STAGES.PAAD_SADIS && !progress.complete) {
    actionLabel = `Perform action ${state.paadSadisStep + 1} of ${details.steps.length}`;
  } else if (details.event && !progress.complete) {
    actionLabel = eventActionLabel();
  } else if (progress.complete && details.next && state.stage !== STAGES.PORIS_DECLARATION) {
    actionLabel = `Continue · ${STAGE_DETAILS[details.next].title}`;
  }
  elements.stageAction.hidden = !actionLabel;
  elements.stageAction.disabled = busy;
  elements.stageAction.textContent = actionLabel;
}

function renderDanceCounter() {
  const visible = state.stage === STAGES.RITUAL_DANCE;
  elements.danceCounter.hidden = !visible;
  if (!visible) return;
  elements.danceRoundLabel.replaceChildren(
    document.createTextNode(`Round ${currentDanceRound} `),
    createElement("span", "", "/ 4")
  );
  document.querySelectorAll(".round-marks i").forEach((mark, index) => {
    mark.classList.toggle("is-complete", index < state.danceRounds);
    mark.classList.toggle("is-current", index === state.danceRounds && state.danceRounds < 4);
  });
}

function renderHud() {
  if (mode !== "play") return;
  const details = STAGE_DETAILS[state.stage];
  elements.stageNumber.textContent = `SCENE ${String(details.scene).padStart(2, "0")} / 15`;
  elements.stageTitle.textContent = details.title;
  elements.journeyProgress.style.width = `${details.scene / 15 * 100}%`;
  elements.narrativeKicker.textContent = details.kicker;
  elements.narrativeText.textContent = details.narrative;
  elements.inventoryCount.textContent = String(state.inventory.length);
  renderObjectives();
  renderDanceCounter();
  refreshObjectCard();
  refreshInteractionPrompt();
  scene.syncState(state);
  saveProgress();
}

function setContextPaused(paused) {
  if (mode !== "play") return;
  const modalOpen = [elements.pauseOverlay, elements.inventoryOverlay, elements.instructionsOverlay, elements.aboutOverlay]
    .some((overlay) => !overlay.hidden);
  scene.setPaused(paused || modalOpen);
}

function showContext({ id = "", kicker, title, description, steps = [], currentStep = -1, status = "", actionLabel = "", onAction = null, actionDisabled = false }) {
  selectedId = id;
  contextActionHandler = onAction;
  elements.contextKicker.textContent = kicker;
  elements.contextTitle.textContent = title;
  elements.contextDescription.textContent = description;
  elements.contextSteps.replaceChildren();
  elements.contextSteps.hidden = steps.length === 0;
  steps.forEach((text, index) => {
    const className = index < currentStep ? "is-complete" : index === currentStep ? "is-current" : "";
    elements.contextSteps.append(createElement("li", className, text));
  });
  elements.contextStatus.textContent = status;
  elements.contextStatus.hidden = !status;
  elements.contextAction.hidden = !actionLabel;
  elements.contextAction.disabled = actionDisabled;
  elements.contextAction.textContent = actionLabel;
  elements.context.hidden = false;
  contextOpen = true;
  setContextPaused(true);
  elements.contextControls.textContent = actionLabel
    ? "Press Enter to continue · Esc to close"
    : "Scroll to read · Esc to close";
  (actionLabel ? elements.contextAction : $("#context-close")).focus();
}

function closeContext(resume = true) {
  if (!contextOpen) return;
  elements.context.hidden = true;
  contextOpen = false;
  selectedId = "";
  contextActionHandler = null;
  if (resume) setContextPaused(false);
}

function dismissObjectInfo() {
  if (!nearbyTargetId) return;
  dismissedInfoTargetId = nearbyTargetId;
  refreshObjectCard();
  scene.focus();
}

function refreshObjectCard() {
  const details = nearbyTargetId ? getDetailsById(nearbyTargetId) : null;
  const collected = state.stage === STAGES.ITEM_COLLECTION && state.inventory.includes(nearbyTargetId);
  elements.objectCard.hidden = !details || collected || dismissedInfoTargetId === nearbyTargetId;
  if (elements.objectCard.hidden) return;

  let kicker = "Automatic object inspection";
  let status = currentObservations().includes(nearbyTargetId) ? "Inspected automatically." : "Walk close to inspect automatically.";
  if (state.stage === STAGES.ITEM_COLLECTION) {
    kicker = "Required ritual item";
    status = "Collected automatically at close range.";
  } else if (state.stage === STAGES.AJANG_EXCHANGE) {
    status = state.ajangRecipients.includes(nearbyTargetId)
      ? "Ajang exchange complete with this participant."
      : "One Ajang is given automatically at close range.";
  } else if (state.stage === STAGES.FOOD_PREPARATION) {
    const current = state.foodSteps[nearbyTargetId] ?? 0;
    kicker = "Interactive food preparation";
    status = current >= details.steps.length
      ? "Preparation complete."
      : `Station opened automatically. Next: step ${current + 1} of ${details.steps.length}.`;
  } else if (STAGE_DETAILS[state.stage].event || state.stage === STAGES.PAAD_SADIS) {
    status = "Use the objective panel to begin this stage's action.";
  }

  elements.objectCardKicker.textContent = kicker;
  elements.objectCardTitle.textContent = details.name;
  elements.objectCardDescription.textContent = details.description;
  elements.objectCardStatus.textContent = status;
  elements.objectCardStatus.hidden = !status;
}

function nearbyActionLabel(id) {
  if (!id || busy) return "";
  if (state.stage === STAGES.FOOD_PREPARATION) return "Station opens automatically";
  if (state.stage === STAGES.ITEM_COLLECTION) return state.inventory.includes(id) ? "Collected" : "Collects automatically";
  if (state.stage === STAGES.AJANG_EXCHANGE) return state.ajangRecipients.includes(id) ? "Exchange complete" : "Ajang given automatically";
  if (STAGE_DETAILS[state.stage].event || state.stage === STAGES.PAAD_SADIS) return "Use the objective panel to continue";
  return currentObservations().includes(id) ? "Inspected automatically" : "Approach to inspect";
}

function refreshInteractionPrompt() {
  const label = nearbyActionLabel(nearbyTargetId);
  elements.reticle.classList.toggle("is-active", Boolean(label));
  if (label) {
    elements.prompt.replaceChildren(createElement("span", "mouse-icon"), createElement("span", "", `${getDetailsById(nearbyTargetId)?.name ?? nearbyTargetId} · ${label}`));
  } else {
    const idleText = touchLayout.matches
      ? "Drag to look · use the pad to move · approach labels to inspect"
      : "Drag to look · WASD to move · approach labels to inspect";
    elements.prompt.replaceChildren(createElement("span", "mouse-icon"), createElement("span", "", idleText));
  }
}

function handleNearbyChange(id) {
  if (id !== nearbyTargetId) dismissedInfoTargetId = "";
  nearbyTargetId = id;
  elements.objectCard.scrollTop = 0;
  if (id && mode === "play" && !busy && STAGE_DETAILS[state.stage].requiredTargets.includes(id)) {
    if (state.stage === STAGES.FOOD_PREPARATION) openFoodStation(id);
    else if (!STAGE_DETAILS[state.stage].event && state.stage !== STAGES.PAAD_SADIS) onInteract(id);
  }
  refreshInteractionPrompt();
  refreshObjectCard();
}

function openFoodStation(id) {
  const food = FOOD_PREPARATIONS.find((entry) => entry.id === id);
  if (!food) return;
  const current = state.foodSteps[id] ?? 0;
  const complete = current >= food.steps.length;
  showContext({
    id,
    kicker: "Interactive food preparation",
    title: food.name,
    description: food.description,
    steps: food.steps,
    currentStep: current,
    status: complete ? "Preparation complete." : `Next: step ${current + 1} of ${food.steps.length}.`,
    actionLabel: complete ? "Preparation complete" : `Perform step ${current + 1}`,
    actionDisabled: complete,
    onAction: complete ? null : () => {
      state = advanceFoodPreparation(state, id);
      scene.animateFood(id);
      const updated = state.foodSteps[id];
      showToast(`${food.name} · Step ${updated} of ${food.steps.length} complete`);
      renderHud();
      openFoodStation(id);
    }
  });
}

function openStageNotes() {
  const details = STAGE_DETAILS[state.stage];
  const progress = getStageProgress(state);
  let actionLabel = "";
  let onAction = null;
  if (details.event && !progress.complete && !busy) {
    actionLabel = state.stage === STAGES.SACRIFICIAL_OFFERING ? "Observe the non-graphic event" : eventActionLabel();
    onAction = () => {
      closeContext();
      beginCeremony();
    };
  } else if (progress.complete && details.next && state.stage !== STAGES.PORIS_DECLARATION) {
    actionLabel = `Continue · ${STAGE_DETAILS[details.next].title}`;
    onAction = () => {
      closeContext(false);
      advanceStage();
    };
  }
  showContext({
    kicker: details.kicker,
    title: details.title,
    description: details.narrative,
    steps: details.steps ?? [],
    currentStep: state.stage === STAGES.PAAD_SADIS ? state.paadSadisStep : -1,
    status: progress.complete ? "Stage objective complete." : details.objective,
    actionLabel,
    onAction
  });
}

function onInteract(id, { touch = false } = {}) {
  if (mode !== "play" || busy || !elements.pauseOverlay.hidden || !elements.inventoryOverlay.hidden) return;
  if (!STAGE_DETAILS[state.stage].requiredTargets.includes(id)) {
    showToast("This object is not part of the current stage objective.");
    return;
  }
  if (state.stage === STAGES.FOOD_PREPARATION) {
    openFoodStation(id);
    return;
  }
  // Scripted events and PAAD steps always start from their stage controls.
  if (STAGE_DETAILS[state.stage].event || state.stage === STAGES.PAAD_SADIS) {
    if (touch) openStageNotes();
    return;
  }
  const previousState = state;
  state = recordInteraction(state, id);
  if (state !== previousState && id === "griak-bird") audio.playGriak();
  if (state.stage === STAGES.ITEM_COLLECTION && state.inventory.length > previousState.inventory.length) {
    showToast(`${getDetailsById(id).name} added to inventory`);
    audio.playBell();
  } else if (state.stage === STAGES.AJANG_EXCHANGE && state.ajangRecipients.length > previousState.ajangRecipients.length) {
    showToast(`One Ajang given to ${getDetailsById(id).name}`);
    audio.playBell();
    scene.playExchange(id);
  }
  renderHud();
}

function beginCeremony() {
  if (busy || state.eventCompleted[state.stage]) return;
  const started = scene.playEvent(state.stage);
  if (!started) return;
  busy = true;
  if (state.stage === STAGES.SADIS_PREPARATION) audio.playBorisSong();
  if (state.stage === STAGES.GONDANG_OGUONG) audio.startTaboh();
  if (state.stage === STAGES.RITUAL_DANCE) {
    currentDanceRound = Math.min(4, state.danceRounds + 1);
    audio.startTaboh();
  }
  if (state.stage === STAGES.FINAL_OFFERING) {
    audio.playShout();
    showToast("Pinyigar: “Tra! Tra! Tra! Tra! Ooiii..!”", 4500);
  }
  renderHud();
}

function beginPaadSadisStep() {
  if (busy || state.paadSadisStep >= STAGE_DETAILS.PAAD_SADIS.steps.length) return;
  if (!scene.playPaadStep(state.paadSadisStep)) return;
  busy = true;
  if (state.paadSadisStep >= 1) audio.playBell();
  closeContext(false);
  renderHud();
}

function enterStage({ reposition = true } = {}) {
  busy = false;
  currentDanceRound = Math.min(4, state.danceRounds + 1);
  closeContext(false);
  audio.stopMusic();
  if (reposition) scene.setStage(state.stage, state);
  else scene.syncState(state);

  if (state.stage === STAGES.PORIS_DECLARATION) {
    mode = "poris";
    elements.hud.hidden = true;
    elements.porisScreen.hidden = false;
    scene.setPaused(true);
    saveProgress();
    $("#accept-poris").focus();
    return;
  }
  if (state.stage === STAGES.COMPLETED) {
    showCompletion();
    return;
  }
  mode = "play";
  elements.hud.hidden = false;
  elements.porisScreen.hidden = true;
  elements.completionScreen.hidden = true;
  scene.setPaused(false);
  renderHud();
  scene.focus();
}

function advanceStage() {
  if (busy) return;
  const result = transitionRitual(state, { type: "ADVANCE" });
  if (!result.changed) {
    showToast(result.message);
    return;
  }
  state = result.state;
  showToast(result.message);
  enterStage();
}

function showCompletion() {
  mode = "completed";
  closeContext(false);
  elements.hud.hidden = true;
  elements.porisScreen.hidden = true;
  elements.completionScreen.hidden = false;
  scene.setStage(STAGES.COMPLETED, state);
  scene.setPaused(true);
  audio.stopMusic();
  audio.playGong();
  saveProgress();
  updateContinueButton();
  $("#return-menu").focus();
}

function beginNewGame() {
  if (!userGate.ensureLoggedIn()) return;
  userGate.recordPlay();
  state = createRitualState();
  const result = transitionRitual(state, { type: "START" });
  state = result.state;
  hasJourney = true;
  mode = "story";
  busy = false;
  for (const screen of [elements.mainMenu, elements.hud, elements.porisScreen, elements.completionScreen, elements.pauseOverlay, elements.inventoryOverlay]) {
    screen.hidden = true;
  }
  elements.storyScreen.hidden = false;
  elements.storyText.textContent = STAGE_DETAILS.INTRODUCTION.narrative;
  scene.setStage(STAGES.INTRODUCTION, state);
  scene.setPaused(true);
  saveProgress();
  setAmbience(true);
  elements.storyContinue.focus();
}

function continueStory() {
  elements.storyScreen.hidden = true;
  mode = "play";
  advanceStage();
}

function continueSavedGame() {
  if (!userGate.ensureLoggedIn()) return;
  const saved = readSave();
  if (!saved) return;
  userGate.recordPlay();
  state = saved;
  hasJourney = true;
  elements.mainMenu.hidden = true;
  elements.completionScreen.hidden = true;
  setAmbience(true);
  if (state.stage === STAGES.INTRODUCTION) {
    mode = "story";
    elements.storyScreen.hidden = false;
    elements.storyText.textContent = STAGE_DETAILS.INTRODUCTION.narrative;
    scene.setStage(state.stage, state);
    scene.setPaused(true);
    elements.storyContinue.focus();
    return;
  }
  elements.storyScreen.hidden = true;
  enterStage();
}

function returnToMenu() {
  saveProgress();
  closeContext(false);
  mode = "menu";
  busy = false;
  for (const screen of [elements.storyScreen, elements.hud, elements.porisScreen, elements.completionScreen, elements.pauseOverlay, elements.inventoryOverlay, elements.instructionsOverlay, elements.aboutOverlay]) {
    screen.hidden = true;
  }
  elements.mainMenu.hidden = false;
  scene.setMenuView();
  scene.setPaused(true);
  audio.stopMusic();
  updateContinueButton();
  userGate.refresh();
  elements.newGame.focus();
}

function openOverlay(overlay, trigger) {
  returnFocus = trigger ?? document.activeElement;
  closeContext(false);
  scene.setPaused(true);
  overlay.hidden = false;
  overlay.querySelector("button, input, select")?.focus();
}

function closeOverlay(overlay) {
  overlay.hidden = true;
  if (mode === "play" && !contextOpen) scene.setPaused(false);
  if (overlay === elements.pauseOverlay && mode === "play") scene.focus();
  else returnFocus?.focus();
}

function openPause() {
  if (mode !== "play" || !elements.pauseOverlay.hidden) return;
  openOverlay(elements.pauseOverlay, $("#pause-button"));
}

function renderInventory() {
  elements.inventoryList.replaceChildren();
  elements.inventoryModalCount.textContent = `${state.inventory.length} / ${REQUIRED_GAME_ITEMS.length}`;
  REQUIRED_GAME_ITEMS.forEach((id, index) => {
    const details = getDetailsById(id);
    const collected = state.inventory.includes(id);
    const item = createElement("article", `inventory-item${collected ? " is-collected" : " is-empty"}`);
    const icon = createElement("span", "inventory-icon");
    icon.append(createElement("span", "", collected ? "✓" : String(index + 1).padStart(2, "0")));
    const copy = document.createElement("div");
    copy.append(
      createElement("strong", "", details.name),
      createElement("p", "", details.description),
      createElement("small", "", collected ? "Collected" : "Not yet collected")
    );
    item.append(icon, copy);
    elements.inventoryList.append(item);
  });
}

function openInventory() {
  if (mode !== "play") return;
  renderInventory();
  openOverlay(elements.inventoryOverlay, $("#inventory-open"));
}

async function setAmbience(enabled) {
  try {
    if (enabled) await audio.start();
    else await audio.stop();
    elements.audioToggle.textContent = audio.enabled ? "Sound on" : "Sound off";
    elements.audioToggle.setAttribute("aria-pressed", String(audio.enabled));
  } catch (error) {
    showToast(`Audio could not start: ${error.message}`);
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      sensitivity: Number(elements.sensitivity.value),
      quality: elements.quality.value
    }));
  } catch {
    return;
  }
}

let scene;
try {
  scene = createOranScene({
    container: elements.scene,
    onInteract,
    onNearbyChange: handleNearbyChange,
    onReady: () => {
      elements.loading.hidden = true;
    },
    onAssetError: (error) => {
      elements.loading.querySelector("p").textContent = "The high-detail assets could not be loaded";
      elements.loading.querySelector("small").textContent = `${error.message} · Reload after checking the local asset files.`;
    },
    onEventComplete: (stageId) => {
      if (state.stage !== stageId) return;
      state = markEventComplete(state, stageId);
      busy = false;
      if ([STAGES.GONDANG_OGUONG, STAGES.RITUAL_DANCE].includes(stageId)) audio.stopMusic();
      if (stageId === STAGES.CLEARING_BORI_ORAN) audio.playGong();
      showToast(`${STAGE_DETAILS[stageId].title} complete`);
      renderHud();
    },
    onDanceProgress: ({ completedRounds, currentRound, fraction }) => {
      currentDanceRound = currentRound;
      elements.danceRoundLabel.replaceChildren(document.createTextNode(`Round ${currentRound} `), createElement("span", "", "/ 4"));
      elements.roundFill.style.width = `${fraction * 100}%`;
      document.querySelectorAll(".round-marks i").forEach((mark, index) => {
        mark.classList.toggle("is-complete", index < completedRounds);
        mark.classList.toggle("is-current", index === completedRounds && completedRounds < 4);
      });
      if (completedRounds > state.danceRounds) {
        state = setDanceProgress(state, completedRounds);
        renderHud();
        if (completedRounds < 4) showToast(`Round ${completedRounds} complete · ${4 - completedRounds} remaining`);
      }
    },
    onPaadStepComplete: () => {
      state = advancePaadSadis(state);
      busy = false;
      audio.playGong();
      showToast(`Paad Sadis action ${state.paadSadisStep} of 4 complete`);
      renderHud();
    }
  });
} catch (error) {
  elements.loading.querySelector("p").textContent = "The 3D scene could not start";
  elements.loading.querySelector("small").textContent = error.message;
  throw error;
}

const restored = readSave();
if (restored) {
  state = restored;
  hasJourney = true;
}
updateContinueButton();

try {
  const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY));
  const legacySettings = JSON.parse(localStorage.getItem(LEGACY_SETTINGS_KEY));
  const sensitivity = settings?.sensitivity ?? legacySettings?.sensitivity;
  if (sensitivity) elements.sensitivity.value = String(sensitivity);
  if (["high", "balanced", "low"].includes(settings?.quality)) elements.quality.value = settings.quality;
} catch {
  // Default settings remain available.
}
elements.sensitivityValue.value = Number(elements.sensitivity.value).toFixed(1);
scene.setSensitivity(elements.sensitivity.value);
scene.setQuality(elements.quality.value);
scene.setPaused(true);

elements.newGame.addEventListener("click", beginNewGame);
elements.continueGame.addEventListener("click", continueSavedGame);
elements.storyContinue.addEventListener("click", continueStory);
elements.stageAction.addEventListener("click", () => {
  const progress = getStageProgress(state);
  if (state.stage === STAGES.PAAD_SADIS && !progress.complete) beginPaadSadisStep();
  else if (STAGE_DETAILS[state.stage].event && !progress.complete) {
    if (state.stage === STAGES.SACRIFICIAL_OFFERING) openStageNotes();
    else beginCeremony();
  } else if (progress.complete) advanceStage();
});
elements.contextAction.addEventListener("click", () => contextActionHandler?.());
$("#context-close").addEventListener("click", () => closeContext());
elements.objectCardClose.addEventListener("click", dismissObjectInfo);
$("#open-stage-notes").addEventListener("click", openStageNotes);
$("#objective-read-notes").addEventListener("click", openStageNotes);
$("#inventory-open").addEventListener("click", openInventory);
$("#close-inventory").addEventListener("click", () => closeOverlay(elements.inventoryOverlay));
$("#pause-button").addEventListener("click", openPause);
$("#resume-simulation").addEventListener("click", () => closeOverlay(elements.pauseOverlay));
$("#pause-menu").addEventListener("click", returnToMenu);
$("#restart-game").addEventListener("click", beginNewGame);
$("#return-menu").addEventListener("click", returnToMenu);
$("#replay-story").addEventListener("click", beginNewGame);
$("#accept-poris").addEventListener("click", advanceStage);
$("#open-instructions").addEventListener("click", (event) => openOverlay(elements.instructionsOverlay, event.currentTarget));
$("#close-instructions").addEventListener("click", () => closeOverlay(elements.instructionsOverlay));
$("#open-about").addEventListener("click", (event) => openOverlay(elements.aboutOverlay, event.currentTarget));
$("#close-about").addEventListener("click", () => closeOverlay(elements.aboutOverlay));
elements.audioToggle.addEventListener("click", () => setAmbience(!audio.enabled));
elements.sensitivity.addEventListener("input", () => {
  elements.sensitivityValue.value = Number(elements.sensitivity.value).toFixed(1);
  scene.setSensitivity(elements.sensitivity.value);
  saveSettings();
});
elements.quality.addEventListener("change", () => {
  scene.setQuality(elements.quality.value);
  saveSettings();
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  const release = () => scene.setDirection(button.dataset.direction, false);
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    scene.setDirection(button.dataset.direction, true);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointerleave", release);
  button.addEventListener("pointercancel", release);
});

// Only a card whose text overflows takes pointer events, so the text can be scrolled; otherwise it stays click-through.
const objectCardSizeObserver = new ResizeObserver(() => {
  const card = elements.objectCard;
  card.classList.toggle("is-scrollable", card.scrollHeight - card.clientHeight > 1);
});
objectCardSizeObserver.observe(elements.objectCard);

touchLayout.addEventListener("change", () => {
  refreshInteractionPrompt();
  refreshObjectCard();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.repeat) {
    const focusedControl = event.target instanceof HTMLElement
      ? event.target.closest("button, input, select, textarea, a")
      : null;
    if (focusedControl && !focusedControl.closest("[hidden]")) return;
    const continueButton = !elements.storyScreen.hidden ? elements.storyContinue
      : contextOpen ? (elements.contextAction.hidden ? $("#context-close") : elements.contextAction)
        : !elements.pauseOverlay.hidden ? $("#resume-simulation")
          : !elements.inventoryOverlay.hidden ? $("#close-inventory")
            : !elements.instructionsOverlay.hidden ? $("#close-instructions")
              : !elements.aboutOverlay.hidden ? $("#close-about")
                : !elements.porisScreen.hidden ? $("#accept-poris")
                  : mode === "play" && !elements.stageAction.hidden ? elements.stageAction
                    : null;
    if (continueButton && !continueButton.disabled) {
      event.preventDefault();
      continueButton.click();
    }
    return;
  }
  if (event.key === "Escape") {
    if (!elements.instructionsOverlay.hidden) closeOverlay(elements.instructionsOverlay);
    else if (!elements.aboutOverlay.hidden) closeOverlay(elements.aboutOverlay);
    else if (!elements.inventoryOverlay.hidden) closeOverlay(elements.inventoryOverlay);
    else if (!elements.pauseOverlay.hidden) closeOverlay(elements.pauseOverlay);
    else if (contextOpen) closeContext();
    else if (!elements.objectCard.hidden) dismissObjectInfo();
    else if (mode === "play") openPause();
    return;
  }
  if (event.key.toLowerCase() === "i" && !event.repeat && mode === "play") {
    if (event.target instanceof HTMLElement && event.target.closest("input, select, textarea")) return;
    event.preventDefault();
    if (elements.inventoryOverlay.hidden) openInventory();
    else closeOverlay(elements.inventoryOverlay);
  }
});

window.addEventListener("pagehide", saveProgress);

if (import.meta.env.DEV) {
  window.__GAWIA__ = {
    getState: () => structuredClone(state),
    getScene: () => scene.getSnapshot(),
    interact: onInteract,
    closeContext,
    stageAction: () => elements.stageAction.click(),
    contextAction: () => elements.contextAction.click(),
    advance: advanceStage,
    focusTarget: (id) => scene.focusTarget(id),
    scene,
    get knowledge() { return RITUAL_KNOWLEDGE; }
  };
}
