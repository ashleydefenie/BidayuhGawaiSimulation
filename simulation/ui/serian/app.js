import bambooMusicUrl from "../../audio/Bidayuh Traditional Music.mp3";
import ritualMusicUrl from "../../audio/Bidayuh Traditional Music - after 14s.mp3";
import gongMusicUrl from "../../audio/Gong Sound Effect.mp3";
import { createSerianScene } from "../../scene/serian-scene.js";
import { createSerianAudio } from "../../audio/serian-audio.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import {
  AGREEMENT_STATUS,
  AGREEMENT_VOTE,
  SERIAN_GLOSSARY,
  SERIAN_HOUSEHOLDS,
  SERIAN_SAJEN,
  validateOfferings
} from "../../rules/serian-rules.js";
import {
  SERIAN_OUTCOME,
  SERIAN_STAGES,
  STAGE,
  createSerianJourney,
  parseSerianSave,
  transitionSerianJourney
} from "../../fsm/serian-journey.js";

const SAVE_KEY = "gawia-mparing-sawa-serian-v1";
const $ = (selector) => document.querySelector(selector);
const elements = {
  scene: $("#serian-scene"), loading: $("#scene-loading"), menu: $("#main-menu"), hud: $("#game-hud"),
  stageNumber: $("#stage-number"), stageTitle: $("#stage-title"), objectiveHeading: $("#objective-heading"),
  objectiveDescription: $("#objective-description"), objectiveList: $("#objective-list"), objectiveFraction: $("#objective-fraction"),
  stageAction: $("#stage-action"), stageHint: $("#stage-next-hint"), inventoryCount: $("#inventory-count"), prompt: $("#interaction-prompt"),
  card: $("#object-card"), cardTitle: $("#object-card-title"), cardDescription: $("#object-card-description"), cardStatus: $("#object-card-status"),
  narrativeKicker: $("#narrative-kicker"), narrativeText: $("#narrative-text"), agreement: $("#agreement-panel"),
  votes: $("#household-votes"), agreementStatus: $("#agreement-status"), agreementContinue: $("#agreement-continue"),
  inventory: $("#inventory-overlay"), householdSelect: $("#household-select"), checklist: $("#offering-checklist"),
  julangTotal: $("#julang-total"), context: $("#context-panel"), contextKicker: $("#context-kicker"),
  contextTitle: $("#context-title"), contextDescription: $("#context-description"), contextStatus: $("#context-status"),
  contextAction: $("#context-action"), pause: $("#pause-overlay"), glossary: $("#glossary-overlay"),
  instructions: $("#instructions-overlay"), completion: $("#completion-screen"), quality: $("#render-quality"),
  audioToggle: $("#audio-toggle"), toast: $("#toast"), cinematic: $("#cinematic-transition"), cinematicTitle: $("#cinematic-title")
};

const CULTURE = {
  [STAGE.ARRIVAL]: {
    objective: "Arrive at the Bidayuh longhouse in Kampung Pichin.",
    text: "Gawai Mparing Sawa, Mparing Sawa – Penghabis Tahun, takes place from 1 June until the middle of June. It marks the completion of one farming cycle and preparation for a new agricultural cycle.",
    action: "Enter the longhouse"
  },
  [STAGE.AGREEMENT]: {
    objective: "Record a collective answer from every household.",
    text: "Every person in the longhouse must agree to holding Gawai Mparing Sawa. Every household sends one representative. If even one person objects, the ceremony cannot take place.",
    action: "Community agreement is required"
  },
  [STAGE.REPRESENTATIVES]: {
    objective: "Confirm that every household representative has gathered.",
    text: "One representative from every household participates inside the longhouse. The gathered representatives are present around the Sanggar before family preparation begins.",
    action: "Prepare family offerings"
  },
  [STAGE.PREPARATION]: {
    objective: "Prepare one representative household’s Julang and Sajen.",
    text: "For this simulation, one household’s complete Julang, padi and exact Sajen quantities represent all six households. Walk close to each labelled 3D offering to inspect it automatically, then arrange the required amounts in one household’s brass tray.",
    action: "Verify the representative Sajen set"
  },
  [STAGE.VERIFICATION]: {
    objective: "Verify the representative Julang before the ceremony begins.",
    text: "One household’s Julang must contain padi and all eleven Sajen in their exact required quantities. For this simulation, that complete offering represents all six households. Missing materials and excess quantities both fail verification.",
    action: "Confirm completeness and continue"
  },
  [STAGE.SANGGAR]: {
    objective: "Inspect the mandatory Sanggar at the Tanju Gawai.",
    text: "At the Tanju Gawai, the Sanggar is a tall bamboo ritual structure decorated with hanging greenery and offerings at its base. During the proses tabur, the Tua Gawai invites the tetamu-tetamu ghaib who participate in the Gawai. Walk close to the Sanggar to inspect it automatically.",
    action: "Continue to the procession"
  },
  [STAGE.PROCESSION]: {
    objective: "Witness the traditional procession and welcome.",
    text: "One performer carries the chicken. Walk inside the longhouse as the guest; the bearer waits at the doorway until you enter, then the procession circles the Sanggar as gong or sebbang music welcomes you.",
    action: "Begin the traditional procession"
  },
  [STAGE.CHICKEN_OFFERING]: {
    objective: "Observe the respectful chicken offering and Birehe.",
    text: "The chicken offering is a non-graphic scripted event. The chicken is then cooked for Birehe, chicken rice porridge, which is served to the tetamu-tetamu ghaib invited by the Tua Gawai during the proses tabur at the Tanju Gawai.",
    action: "Observe the chicken offering and Birehe"
  },
  [STAGE.MAIN_RITUAL]: {
    objective: "Witness Mipis ratus, Mipis ihang padi and the circular dance.",
    text: "All villagers dance around the Sanggar in a circular formation. The Tua Gawai conducts Mipis ratus and Mipis ihang padi with chicken. These actions symbolically drive away spirits and supernatural beings that might disturb the village community, while seeking blessings so rice planting will not be disturbed throughout the year.",
    action: "Begin the main ritual and circular dance"
  },
  [STAGE.COMPLETION]: {
    objective: "Reflect on the three significances of Mparing Sawa.",
    text: "The Gawai expresses gratitude to the tampa-tampa padi and the spirits of ancestors, while mentally preparing the community for the completion of one farming cycle and the beginning of another.",
    action: "Complete Mparing Sawa"
  }
};

const SOURCE_TARGET_COUNT = 2 + SERIAN_SAJEN.length;
let state = createSerianJourney();
let mode = "menu";
let busy = false;
let selectedHousehold = SERIAN_HOUSEHOLDS[0].id;
let nearbyId = "";
let inspected = new Set();
let soundEnabled = true;
let toastTimer = 0;
let returnFocus = null;
let contextHandler = null;

function audioChannel(url, volume, loop = true) {
  const audio = new Audio(url);
  audio.preload = "auto";
  audio.loop = loop;
  audio.volume = volume;
  return audio;
}

const audio = createSerianAudio({
  bamboo: audioChannel(bambooMusicUrl, 0.7),
  ritual: audioChannel(ritualMusicUrl, 0.65),
  gong: audioChannel(gongMusicUrl, 0.6)
});

function showToast(message, duration = 3500) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, duration);
}

const userGate = mountSimulationFrontPage({ simulationId: "serian", showFeedback: showToast });

function currentStage() {
  return SERIAN_STAGES.find((stage) => stage.id === state.stage);
}

function save() {
  if (state.outcome !== SERIAN_OUTCOME.IN_PROGRESS) {
    localStorage.removeItem(SAVE_KEY);
    updateContinue();
    return;
  }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    showToast("Progress could not be saved in this browser.");
  }
}

function updateContinue() {
  let saved = null;
  try { saved = parseSerianSave(localStorage.getItem(SAVE_KEY)); } catch { saved = null; }
  $("#continue-game").disabled = !saved;
  $("#continue-detail").textContent = saved ? `Stage ${saved.stage} · ${SERIAN_STAGES[saved.stage - 1].title}` : "No saved progress";
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function itemDetails(id) {
  if (id === "julang") return { name: "Julang", description: "Brass tray.", quantity: 1, unit: "tray" };
  if (id === "padi") return { name: "Padi grains", description: "Padi grains brought inside the representative Julang.", quantity: 1, unit: "required presence" };
  if (id === "sanggar") return { name: "Sanggar", description: "A tall bamboo ritual structure with hanging greenery and offerings gathered at its base.", quantity: 1, unit: "structure" };
  return SERIAN_SAJEN.find((item) => item.id === id);
}

function setModalPaused() {
  const modal = !elements.inventory.hidden || !elements.pause.hidden || !elements.glossary.hidden || !elements.instructions.hidden || !elements.context.hidden || !elements.agreement.hidden;
  scene.setPaused(mode !== "play" || modal);
  audio.update({ stage: state.stage, processionActive: busy && state.stage === STAGE.PROCESSION, paused: mode !== "play" || modal || !soundEnabled });
}

function renderVotes() {
  elements.votes.replaceChildren();
  for (const household of SERIAN_HOUSEHOLDS) {
    const vote = state.agreement.votes[household.id];
    const card = createElement("article", `household-vote${vote === AGREEMENT_VOTE.AGREE ? " is-agreed" : vote === AGREEMENT_VOTE.OBJECT ? " is-objected" : ""}`);
    const copy = createElement("div", "", "");
    copy.append(createElement("strong", "", household.label), createElement("small", "", vote ? `Answer: ${vote}` : "Representative present · awaiting answer"));
    const agree = createElement("button", "", "Agree");
    const object = createElement("button", "", "Object");
    agree.dataset.household = household.id;
    agree.dataset.vote = AGREEMENT_VOTE.AGREE;
    object.dataset.household = household.id;
    object.dataset.vote = AGREEMENT_VOTE.OBJECT;
    agree.disabled = object.disabled = Boolean(vote);
    card.append(copy, agree, object);
    elements.votes.append(card);
  }
  const answered = Object.keys(state.agreement.votes).length;
  elements.agreementStatus.textContent = state.agreement.status === AGREEMENT_STATUS.OBJECTED
    ? "An objection has been recorded. The ceremony cannot take place. Restart to begin a new community agreement."
    : state.agreement.status === AGREEMENT_STATUS.AGREED
      ? "Every household agrees. The ceremony may continue."
      : `${answered} / ${SERIAN_HOUSEHOLDS.length} households have answered. Every answer is required.`;
  elements.agreementContinue.disabled = state.agreement.status !== AGREEMENT_STATUS.AGREED;
  elements.stageHint.textContent = stageNextHint();
}

function representativeHousehold() {
  const id = validateOfferings(state.julangs).representativeHousehold;
  return SERIAN_HOUSEHOLDS.find((household) => household.id === id) ?? null;
}

function mostCompleteHouseholdId() {
  return SERIAN_HOUSEHOLDS.reduce((best, household) => {
    const julang = state.julangs[household.id];
    const exactSajen = SERIAN_SAJEN.filter((item) => julang.sajen[item.id] === item.quantity).length;
    const score = exactSajen * 100 + Number(julang.presence.julang) + Number(julang.presence.padi);
    return score > best.score ? { id: household.id, score } : best;
  }, { id: SERIAN_HOUSEHOLDS[0].id, score: -1 }).id;
}

function representativeProgressDetails() {
  const representative = representativeHousehold();
  if (representative) return { household: representative, complete: true };

  const household = SERIAN_HOUSEHOLDS.find((entry) => entry.id === mostCompleteHouseholdId()) ?? SERIAN_HOUSEHOLDS[0];
  const julang = state.julangs[household.id];
  const exactSajen = SERIAN_SAJEN.filter((item) => julang.sajen[item.id] === item.quantity).length;
  const rows = [
    { name: "Julang tray", required: 1, actual: Number(julang.presence.julang) },
    { name: "Padi grains", required: 1, actual: Number(julang.presence.padi) },
    ...SERIAN_SAJEN.map((item) => ({ name: item.name, required: item.quantity, actual: julang.sajen[item.id] }))
  ];
  return { household, complete: false, exactSajen, rows };
}

function representativeProgress() {
  const progress = representativeProgressDetails();
  if (progress.complete) return `${progress.household.label} · Complete Sajen set represents all six households`;
  const issues = progress.rows
    .filter((row) => row.actual !== row.required)
    .map((row) => `${row.name} ${row.actual}/${row.required}`);
  return `${progress.household.label}: ${progress.exactSajen}/${SERIAN_SAJEN.length} Sajen exact${issues.length ? ` · ${issues.join(", ")}` : ""}`;
}

function renderInventory() {
  elements.householdSelect.value = selectedHousehold;
  const julang = state.julangs[selectedHousehold];
  elements.checklist.replaceChildren();
  const editable = state.stage === STAGE.PREPARATION;
  const representative = representativeHousehold();
  elements.householdSelect.disabled = !editable || Boolean(representative);
  const rows = [
    { id: "julang", name: "Julang", description: "Brass tray", required: 1, actual: julang.presence.julang ? 1 : 0, presence: true },
    { id: "padi", name: "Padi grains", description: "Required inside the Julang", required: 1, actual: julang.presence.padi ? 1 : 0, presence: true },
    ...SERIAN_SAJEN.map((item) => ({ ...item, required: item.quantity, actual: julang.sajen[item.id], presence: false }))
  ];
  for (const item of rows) {
    const row = createElement("article", `offering-row${item.actual === item.required ? " is-complete" : ""}${!inspected.has(item.id) && editable ? " is-locked" : ""}`);
    const copy = createElement("div");
    copy.append(createElement("strong", "", item.name), createElement("small", "", `${item.description} · Required: ${item.required}${item.unit ? ` ${item.unit}` : ""}`));
    const output = createElement("output", "", `${item.actual} / ${item.required}`);
    const remove = createElement("button", "", "−");
    remove.setAttribute("aria-label", `Remove ${item.name}`);
    remove.disabled = !editable || item.actual === 0;
    remove.addEventListener("click", () => changeOffering(item, -1, item.presence));
    const add = createElement("button", "", "+");
    add.setAttribute("aria-label", `Arrange ${item.name}`);
    add.disabled = !editable || !inspected.has(item.id);
    add.title = inspected.has(item.id) ? "Arrange in the Julang" : "Inspect this object in the 3D scene first";
    add.addEventListener("click", () => changeOffering(item, 1, item.presence));
    row.append(copy, output, remove, add);
    elements.checklist.append(row);
  }
  const represented = representative ? SERIAN_HOUSEHOLDS.length : 0;
  elements.julangTotal.textContent = `${represented} / ${SERIAN_HOUSEHOLDS.length} households represented`;
  elements.inventoryCount.textContent = String(represented);
}

function stageNextHint() {
  const action = CULTURE[state.stage].action;
  switch (state.stage) {
    case STAGE.AGREEMENT:
      return state.agreement.status === AGREEMENT_STATUS.AGREED
        ? "Next: select Continue to household preparation."
        : "Next: record an answer for every household. Unanimous agreement unlocks Continue to household preparation.";
    case STAGE.PREPARATION:
      return inspected.size < SOURCE_TARGET_COUNT
        ? `Next: walk close to every labelled offering to inspect it automatically (${inspected.size}/${SOURCE_TARGET_COUNT}), then arrange exact amounts in Julang.`
        : "Next: open Julang, arrange the exact required amounts, then select Verify the representative Sajen set.";
    case STAGE.VERIFICATION:
      return "Next: check the Julang quantities, then select Confirm completeness and continue.";
    case STAGE.SANGGAR:
      return state.sanggarInspected
        ? "Next: select Continue to the procession."
        : "Next: walk close to the labelled Sanggar. Inspection is automatic and unlocks the procession.";
    case STAGE.PROCESSION:
    case STAGE.CHICKEN_OFFERING:
    case STAGE.MAIN_RITUAL:
      return busy ? "Observe the event; the next stage begins automatically when it ends." : `Next: select ${action}.`;
    default:
      return `Next: select ${action}.`;
  }
}

function render() {
  const stage = currentStage();
  const culture = CULTURE[state.stage];
  elements.stageNumber.textContent = `STAGE ${String(stage.id).padStart(2, "0")} / 10`;
  elements.objectiveFraction.textContent = `${String(stage.id).padStart(2, "0")} / 10`;
  elements.stageTitle.textContent = stage.title;
  elements.objectiveHeading.textContent = culture.objective;
  elements.objectiveDescription.textContent = culture.text;
  elements.narrativeKicker.textContent = `${stage.title} · Kampung Pichin`;
  elements.narrativeText.textContent = culture.text;
  elements.objectiveList.replaceChildren();
  if ([STAGE.PREPARATION, STAGE.VERIFICATION].includes(state.stage)) {
    const progress = representativeProgressDetails();
    if (progress.complete) {
      elements.objectiveList.append(createElement("li", "is-complete", `${progress.household.label} · Complete Sajen set represents all six households`));
    } else {
      elements.objectiveList.append(createElement("li", "offering-progress-summary", `${progress.household.label} · ${progress.exactSajen}/${SERIAN_SAJEN.length} Sajen exact`));
      for (const row of progress.rows) {
        const complete = row.actual === row.required;
        elements.objectiveList.append(createElement(
          "li",
          `offering-progress-item${complete ? " is-complete" : ""}`,
          `${row.name} · ${row.actual} / ${row.required}`
        ));
      }
    }
  } else if (state.stage === STAGE.AGREEMENT) {
    elements.objectiveList.append(createElement("li", state.agreement.status === AGREEMENT_STATUS.AGREED ? "is-complete" : "", "Unanimous community agreement"));
  } else if (state.stage === STAGE.SANGGAR) {
    elements.objectiveList.append(createElement("li", state.sanggarInspected ? "is-complete" : "", "Inspect the Sanggar at the Tanju Gawai"));
  } else {
    elements.objectiveList.append(createElement("li", busy ? "is-current" : "", culture.objective));
  }
  elements.stageAction.textContent = busy ? "Ritual event in progress…" : culture.action;
  elements.stageHint.textContent = stageNextHint();
  elements.stageAction.disabled = busy || (state.stage === STAGE.SANGGAR && !state.sanggarInspected) || state.stage === STAGE.AGREEMENT;
  scene.syncState(state);
  renderInventory();
  renderObjectCard();
  setModalPaused();
  save();
}

function renderObjectCard() {
  const details = itemDetails(nearbyId);
  elements.card.hidden = !details || busy;
  if (!details) return;
  elements.cardTitle.textContent = details.name;
  elements.cardDescription.textContent = details.description;
  const requirement = details.quantity ? `Required: ${details.quantity}${details.unit ? ` ${details.unit}` : ""} · ` : "";
  elements.cardStatus.textContent = `${requirement}${inspected.has(nearbyId) || state.sanggarInspected && nearbyId === "sanggar" ? "Inspected automatically." : "Walk closer to inspect automatically."}`;
  elements.prompt.replaceChildren(createElement("span", "mouse-icon"), createElement("span", "", `${details.name} · automatic inspection`));
}

function showContext({ title, description, status = "", action = "", onAction = null, kicker = "Cultural information" }) {
  returnFocus = document.activeElement;
  contextHandler = onAction;
  elements.contextKicker.textContent = kicker;
  elements.contextTitle.textContent = title;
  elements.contextDescription.textContent = description;
  elements.contextStatus.textContent = status;
  elements.contextStatus.hidden = !status;
  elements.contextAction.hidden = !action;
  elements.contextAction.textContent = action;
  elements.contextAction.disabled = !onAction;
  elements.context.hidden = false;
  setModalPaused();
  (onAction ? elements.contextAction : $("#context-close")).focus();
}

function closeContext() {
  elements.context.hidden = true;
  contextHandler = null;
  setModalPaused();
  returnFocus?.focus();
}

function showCulture() {
  const culture = CULTURE[state.stage];
  showContext({ title: currentStage().title, description: culture.text, status: culture.objective });
}

function changeOffering(item, delta, presence = false) {
  const action = presence
    ? { type: "SET_PRESENCE", householdId: selectedHousehold, item: item.id, present: delta > 0 }
    : { type: "ADJUST_SAJEN", householdId: selectedHousehold, sajenId: item.id, delta };
  apply(transitionSerianJourney(state, action), false);
}

function inspect(id) {
  const details = itemDetails(id);
  if (!details) return;
  if (id === "sanggar") {
    const result = transitionSerianJourney(state, { type: "INSPECT_SANGGAR" });
    apply(result, false);
    showContext({ title: "Sanggar · Tanju Gawai", description: CULTURE[STAGE.SANGGAR].text, status: state.sanggarInspected ? "Sanggar inspected. The procession is unlocked." : "The Sanggar must be inspected at its stage." });
    return;
  }
  if (![STAGE.PREPARATION, STAGE.VERIFICATION].includes(state.stage)) return;
  inspected.add(id);
  const current = id === "julang" || id === "padi"
    ? Number(state.julangs[selectedHousehold].presence[id])
    : state.julangs[selectedHousehold].sajen[id];
  const canEdit = state.stage === STAGE.PREPARATION;
  showContext({
    kicker: "Family offering · identified in 3D",
    title: details.name,
    description: details.description,
    status: `Required: ${details.quantity}${details.unit ? ` ${details.unit}` : ""} · ${SERIAN_HOUSEHOLDS.find((household) => household.id === selectedHousehold).label} currently has ${current}.`,
    action: canEdit ? `Arrange in ${SERIAN_HOUSEHOLDS.find((household) => household.id === selectedHousehold).label} Julang` : "Inspection recorded",
    onAction: canEdit ? () => {
      changeOffering({ id }, 1, id === "julang" || id === "padi");
      closeContext();
      showToast(`${details.name} arranged in the selected Julang.`);
    } : null
  });
  renderInventory();
  elements.stageHint.textContent = stageNextHint();
}

function cinematic(nextStage) {
  elements.cinematicTitle.textContent = SERIAN_STAGES[nextStage - 1].title;
  elements.cinematic.hidden = false;
  requestAnimationFrame(() => elements.cinematic.classList.add("is-visible"));
  window.setTimeout(() => {
    scene.setStage(nextStage);
    elements.cinematic.classList.remove("is-visible");
    window.setTimeout(() => { elements.cinematic.hidden = true; }, 350);
  }, 330);
}

function syncAgreementPanel() {
  elements.agreement.hidden = state.stage !== STAGE.AGREEMENT;
  if (!elements.agreement.hidden) renderVotes();
}

function apply(result, transition = true) {
  if (!result.changed) {
    showToast(result.message);
    return result;
  }
  state = result.state;
  if (transition && state.stage !== scene.getSnapshot().stage) cinematic(state.stage);
  syncAgreementPanel();
  render();
  return result;
}

function stageAction() {
  if (busy) return;
  if (state.stage === STAGE.VERIFICATION) {
    const result = transitionSerianJourney(state, { type: "VERIFY" });
    if (!result.changed) return;
    if (result.state.stage === STAGE.PREPARATION) {
      selectedHousehold = mostCompleteHouseholdId();
      showToast(`Offerings incomplete · ${representativeProgress()}`, 6000);
    }
    apply(result);
    return;
  }
  if ([STAGE.PROCESSION, STAGE.CHICKEN_OFFERING, STAGE.MAIN_RITUAL].includes(state.stage)) {
    if (!scene.playEvent(state.stage)) return;
    busy = true;
    render();
    return;
  }
  apply(transitionSerianJourney(state, { type: "ADVANCE" }));
  if (state.outcome === SERIAN_OUTCOME.COMPLETE) showCompletion();
}

function showCompletion() {
  mode = "completed";
  elements.hud.hidden = true;
  elements.completion.hidden = false;
  elements.pause.hidden = true;
  elements.inventory.hidden = true;
  elements.context.hidden = true;
  scene.setPaused(true);
  audio.update({ paused: true });
  localStorage.removeItem(SAVE_KEY);
  updateContinue();
  $("#completion-menu").focus();
}

function beginNew() {
  if (!userGate.ensureLoggedIn()) return;
  userGate.recordPlay();
  state = createSerianJourney();
  inspected = new Set();
  selectedHousehold = SERIAN_HOUSEHOLDS[0].id;
  mode = "play";
  busy = false;
  nearbyId = "";
  elements.menu.hidden = true;
  elements.completion.hidden = true;
  elements.hud.hidden = false;
  hideOverlays();
  scene.setStage(STAGE.ARRIVAL);
  render();
}

function continueGame() {
  if (!userGate.ensureLoggedIn()) return;
  let saved = null;
  try { saved = parseSerianSave(localStorage.getItem(SAVE_KEY)); } catch { saved = null; }
  if (!saved) return;
  userGate.recordPlay();
  state = saved;
  selectedHousehold = validateOfferings(state.julangs).representativeHousehold ?? mostCompleteHouseholdId();
  inspected = new Set(SERIAN_SAJEN.filter((item) => SERIAN_HOUSEHOLDS.some((household) => state.julangs[household.id].sajen[item.id] > 0)).map((item) => item.id));
  for (const household of SERIAN_HOUSEHOLDS) {
    if (state.julangs[household.id].presence.julang) inspected.add("julang");
    if (state.julangs[household.id].presence.padi) inspected.add("padi");
  }
  mode = "play";
  busy = false;
  elements.menu.hidden = true;
  elements.hud.hidden = false;
  scene.setStage(state.stage);
  syncAgreementPanel();
  render();
}

function returnMenu() {
  save();
  mode = "menu";
  busy = false;
  elements.menu.hidden = false;
  elements.hud.hidden = true;
  elements.completion.hidden = true;
  hideOverlays();
  scene.setStage(STAGE.ARRIVAL);
  setModalPaused();
  updateContinue();
  userGate.refresh();
  $("#new-game").focus();
}

function hideOverlays() {
  for (const overlay of [elements.pause, elements.inventory, elements.context, elements.glossary, elements.instructions, elements.agreement]) overlay.hidden = true;
}

function openOverlay(overlay, trigger) {
  returnFocus = trigger ?? document.activeElement;
  overlay.hidden = false;
  if (overlay === elements.inventory) renderInventory();
  setModalPaused();
  overlay.querySelector("button, select, input")?.focus();
}

function closeOverlay(overlay) {
  overlay.hidden = true;
  setModalPaused();
  returnFocus?.focus();
}

const scene = createSerianScene({
  container: elements.scene,
  onReady: () => { elements.loading.hidden = true; },
  onAssetError: (error) => {
    elements.loading.querySelector("p").textContent = "The high-detail Serian scene could not be loaded";
    elements.loading.querySelector("small").textContent = error.message;
  },
  onNearbyChange: (id) => {
    nearbyId = id;
    if (!id) elements.prompt.replaceChildren(createElement("span", "mouse-icon"), createElement("span", "", "Drag to look · WASD to move · Approach labels to inspect"));
    renderObjectCard();
    if (id && mode === "play" && !busy && elements.context.hidden && elements.inventory.hidden && elements.pause.hidden) inspect(id);
  },
  onEventComplete: (stage) => {
    if (stage !== state.stage) return;
    busy = false;
    apply(transitionSerianJourney(state, { type: "ADVANCE" }));
  },
  onEventProgress: ({ label }) => { elements.narrativeText.textContent = label; }
});
scene.setQuality(elements.quality.value);

for (const household of SERIAN_HOUSEHOLDS) {
  const option = createElement("option", "", household.label);
  option.value = household.id;
  elements.householdSelect.append(option);
}
elements.householdSelect.value = selectedHousehold;
for (const entry of SERIAN_GLOSSARY) {
  const row = createElement("div");
  row.append(createElement("dt", "", entry.term), createElement("dd", "", entry.meaning));
  $("#glossary-list").append(row);
}

elements.votes.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-household]");
  if (!button) return;
  const result = transitionSerianJourney(state, { type: "VOTE", householdId: button.dataset.household, vote: button.dataset.vote });
  if (result.changed) {
    state = result.state;
    showToast(result.message);
    renderVotes();
    save();
  }
});
elements.agreementContinue.addEventListener("click", () => apply(transitionSerianJourney(state, { type: "ADVANCE" })));
$("#agreement-restart").addEventListener("click", beginNew);
$("#new-game").addEventListener("click", beginNew);
$("#continue-game").addEventListener("click", continueGame);
elements.stageAction.addEventListener("click", stageAction);
elements.householdSelect.addEventListener("change", () => { selectedHousehold = elements.householdSelect.value; renderInventory(); });
elements.contextAction.addEventListener("click", () => contextHandler?.());
$("#context-close").addEventListener("click", closeContext);
$("#inventory-open").addEventListener("click", (event) => openOverlay(elements.inventory, event.currentTarget));
$("#close-inventory").addEventListener("click", () => closeOverlay(elements.inventory));
$("#pause-button").addEventListener("click", () => openOverlay(elements.pause, $("#pause-button")));
$("#resume-button").addEventListener("click", () => closeOverlay(elements.pause));
$("#return-menu").addEventListener("click", returnMenu);
$("#restart-game").addEventListener("click", beginNew);
$("#completion-menu").addEventListener("click", returnMenu);
$("#replay-game").addEventListener("click", beginNew);
$("#open-glossary").addEventListener("click", (event) => openOverlay(elements.glossary, event.currentTarget));
$("#close-glossary").addEventListener("click", () => closeOverlay(elements.glossary));
$("#open-instructions").addEventListener("click", (event) => openOverlay(elements.instructions, event.currentTarget));
$("#close-instructions").addEventListener("click", () => closeOverlay(elements.instructions));
$("#read-culture").addEventListener("click", showCulture);
$("#open-stage-culture").addEventListener("click", showCulture);
elements.quality.addEventListener("change", () => scene.setQuality(elements.quality.value));
elements.audioToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  elements.audioToggle.textContent = soundEnabled ? "Sound on" : "Sound off";
  elements.audioToggle.setAttribute("aria-pressed", String(soundEnabled));
  setModalPaused();
});
for (const name of ["bamboo", "ritual"]) {
  $(`#${name}-volume`).addEventListener("input", (event) => {
    $(`#${name}-value`).value = `${Math.round(Number(event.target.value) * 100)}%`;
    audio.setVolume(name, event.target.value);
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!elements.context.hidden) closeContext();
    else if (!elements.inventory.hidden) closeOverlay(elements.inventory);
    else if (!elements.glossary.hidden) closeOverlay(elements.glossary);
    else if (!elements.instructions.hidden) closeOverlay(elements.instructions);
    else if (!elements.pause.hidden) closeOverlay(elements.pause);
    else if (mode === "play") openOverlay(elements.pause, $("#pause-button"));
  }
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  const release = () => scene.setDirection(button.dataset.direction, false);
  button.addEventListener("pointerdown", (event) => { event.preventDefault(); scene.setDirection(button.dataset.direction, true); });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointerleave", release);
  button.addEventListener("pointercancel", release);
});
window.addEventListener("pagehide", () => { if (mode === "play") save(); });
updateContinue();

if (import.meta.env.DEV) {
  window.__SERIAN__ = {
    getState: () => structuredClone(state),
    getScene: () => scene.getSnapshot(),
    act: (action) => apply(transitionSerianJourney(state, action)),
    inspect,
    stageAction,
    focusTarget: (id) => scene.focusTarget(id),
    scene,
    beginNew,
    get inspected() { return [...inspected]; }
  };
}
