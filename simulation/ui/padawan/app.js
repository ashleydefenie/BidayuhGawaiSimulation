import { createPadawanScene } from "../../scene/padawan-scene.js";
import { createPadawanAudio } from "../../audio/padawan-audio.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import {
  createPadawanJourney,
  PADAWAN_STAGE,
  PADAWAN_STAGES,
  transitionPadawanJourney
} from "../../fsm/padawan-journey.js";
import { PADAWAN_DUKUN_PANTANG, PADAWAN_GLOSSARY, PADAWAN_PREPARATION_ITEMS, PADAWAN_TIMING, validatePanggahReadiness } from "../../rules/padawan-rules.js";

const $ = (selector) => document.querySelector(selector);
const elements = {
  container: $("#padawan-scene"), loading: $("#scene-loading"), menu: $("#main-menu"), hud: $("#game-hud"),
  begin: $("#begin-panggah"), readiness: $("#readiness-overlay"), readinessResults: $("#readiness-results"),
  readinessStatus: $("#readiness-status"), month: $("#ritual-month"), padi: $("#padi-present"),
  years: $("#years-since-last"), dukun: $("#dukun-available"), confirmReadiness: $("#confirm-readiness"),
  cancelReadiness: $("#cancel-readiness"), stageNumber: $("#stage-number"), stageTitle: $("#stage-title"),
  objectiveFraction: $("#objective-fraction"), objectiveHeading: $("#objective-heading"),
  objectiveDescription: $("#objective-description"), objectiveList: $("#objective-list"), stageAction: $("#stage-action"),
  stageStatus: $("#stage-status"), stageHint: $("#stage-next-hint"), narrativeKicker: $("#narrative-kicker"), narrativeText: $("#narrative-text"),
  nearby: $("#nearby-card"), nearbyTitle: $("#nearby-title"), nearbyDescription: $("#nearby-description"),
  interaction: $("#interaction-prompt"), perihActions: $("#perih-actions"), perihDay: $("#perih-day-label"),
  advancePerihDay: $("#advance-perih-day"), observeBeganSandek: $("#observe-began-sandek"),
  readDukunPantang: $("#read-dukun-pantang"), finishPerih: $("#finish-perih"), pause: $("#pause-overlay"), scope: $("#scope-overlay"),
  glossary: $("#glossary-overlay"), glossaryList: $("#glossary-list"), completion: $("#completion-screen"),
  cinematic: $("#cinematic-transition"), cinematicTitle: $("#cinematic-title"), toast: $("#toast"),
  quality: $("#render-quality")
};

const REQUIRED_OBJECTIVES = [
  ["panggah", "Enter Panggah (Baruk)"],
  ["materials", "Inspect all 12 ritual materials"],
  ["guna", "Learn about the Guna visit"],
  ["procession", "Observe the return procession"],
  ["panggah-ceremony", "Learn about the main ceremony"],
  ["perih", "Observe four days of Perih"],
  ["began-sandek", "Observe Began Sandek from inside"],
  ["dukun-pantang", "Review Dukun Pantang"],
  ["biya", "Reach Biya"],
  ["pak-biya", "Observe Pak Biya"],
  ["nyaruok", "Complete the Nyaruok journey"]
];
const OBJECTIVE_CHECKS = new Map(
  REQUIRED_OBJECTIVES.map(([id]) => [id, document.querySelector(`[data-objective="${id}"] input`)]).filter(([, input]) => input)
);
const STAGE_ACTIONS = {
  [PADAWAN_STAGE.ARRIVAL]: "Continue to ritual materials",
  [PADAWAN_STAGE.PREPARATION]: "Continue to Guna",
  [PADAWAN_STAGE.GUNA]: "Continue to return procession",
  [PADAWAN_STAGE.PROCESSION]: "Start the return procession",
  [PADAWAN_STAGE.PANGGAH]: "Observe ceremony inside Baruk",
  [PADAWAN_STAGE.PERIH]: "Advance through Perih",
  [PADAWAN_STAGE.BIYA]: "Reach Biya",
  [PADAWAN_STAGE.PAK_BIYA]: "Complete Pak Biya observation",
  [PADAWAN_STAGE.NYARUOK]: "Complete Nyaruok",
  [PADAWAN_STAGE.COMPLETE]: "Return to completion"
};

let journey = createPadawanJourney();
const audio = createPadawanAudio();
let mode = "menu";
let sceneReady = false;
let previousOverlay = "play";
let currentStage = "";
let toastTimer = 0;

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 3500);
}

const userGate = mountSimulationFrontPage({ simulationId: "padawan", showFeedback: showToast });

function readinessInput() {
  return {
    month: Number(elements.month.value),
    padiPresent: elements.padi.value === "true",
    yearsSinceLast: Number(elements.years.value),
    qualifiedDukunAvailable: elements.dukun.value === "true"
  };
}

function renderReadiness(result = validatePanggahReadiness(readinessInput())) {
  elements.readinessResults.replaceChildren(...result.checks.map((check) => {
    const item = document.createElement("li");
    item.className = check.passed ? "is-passed" : "is-blocked";
    item.textContent = `${check.passed ? "✓" : "×"} ${check.label}`;
    return item;
  }));
  elements.readinessStatus.textContent = result.allowed
    ? "All required conditions are satisfied for this learning scenario."
    : `The ritual cannot proceed: ${result.reasons.join("; ")}.`;
  elements.readinessStatus.classList.toggle("is-blocked", !result.allowed);
  return result;
}

function setObjectiveChecks() {
  OBJECTIVE_CHECKS.forEach((checkbox, id) => {
    const visited = journey.visited.includes(id)
      || (id === "materials" && PADAWAN_PREPARATION_ITEMS.every((item) => journey.inspectedItems.includes(item.id)))
      || (id === "procession" && journey.processionComplete)
      || (id === "panggah-ceremony" && journey.ceremonyObserved)
      || (id === "perih" && journey.perihDay >= 4)
      || (id === "began-sandek" && journey.beganSandekObserved)
      || (id === "dukun-pantang" && journey.dukunPantangRead)
      || (id === "biya" && journey.biyaComplete)
      || (id === "pak-biya" && journey.pakBiyaComplete)
      || (id === "nyaruok" && journey.visited.includes("nyaruok"));
    checkbox.checked = visited;
  });
}

function stageActionState(stage) {
  const allMaterials = PADAWAN_PREPARATION_ITEMS.every((item) => journey.inspectedItems.includes(item.id));
  switch (stage.id) {
    case PADAWAN_STAGE.ARRIVAL: return { disabled: !journey.visited.includes("panggah"), text: "Continue to ritual materials" };
    case PADAWAN_STAGE.PREPARATION: return { disabled: !allMaterials, text: `Continue to Guna · ${journey.inspectedItems.length} / ${PADAWAN_PREPARATION_ITEMS.length}` };
    case PADAWAN_STAGE.GUNA: return { disabled: !journey.visited.includes("guna"), text: "Continue to return procession" };
    case PADAWAN_STAGE.PROCESSION: return { disabled: journey.processionComplete, text: journey.processionComplete ? "Continue to Panggah" : "Start the return procession" };
    case PADAWAN_STAGE.PANGGAH: return { disabled: journey.ceremonyObserved, text: "Observe ceremony inside Baruk" };
    case PADAWAN_STAGE.PERIH: return { disabled: true, text: "Perih restrictions remain active" };
    case PADAWAN_STAGE.BIYA: return { disabled: journey.biyaComplete, text: "Reach Biya and lift restrictions" };
    case PADAWAN_STAGE.PAK_BIYA: return { disabled: journey.pakBiyaComplete, text: "Complete Pak Biya observation" };
    case PADAWAN_STAGE.NYARUOK: return { disabled: !journey.visited.includes("nyaruok"), text: "Complete Nyaruok" };
    default: return { disabled: false, text: "Journey complete" };
  }
}

function stageStatus(stage) {
  if (stage.id === PADAWAN_STAGE.PREPARATION) {
    return `${journey.inspectedItems.length} of ${PADAWAN_PREPARATION_ITEMS.length} materials inspected. No quantities are specified.`;
  }
  if (stage.id === PADAWAN_STAGE.PROCESSION) {
    return journey.processionComplete ? "The dukun have reached Panggah." : "Stay beside the route. Entering the central path is blocked.";
  }
  if (stage.id === PADAWAN_STAGE.PERIH) {
    return `Perih day ${journey.perihDay} of ${PADAWAN_TIMING.perihDurationDays} · Began Sandek ${journey.beganSandekObserved ? "observed" : "not yet observed"} · Dukun Pantang ${journey.dukunPantangRead ? "reviewed" : "not yet reviewed"}.`;
  }
  if (stage.id === PADAWAN_STAGE.PAK_BIYA) return `${PADAWAN_TIMING.pakBiyaApproximateHour}:00 a.m. · Authentic Sebbang Berkit audio was not supplied.`;
  if (stage.id === PADAWAN_STAGE.PANGGAH) return "You are inside Panggah (Baruk). The main ceremony is represented respectfully off-screen; the sacred expression is shown only as cultural context, never as a player command or audio cue.";
  return journey.visited.includes(stage.target) ? `You have visited ${stage.title.toLowerCase()}.` : "Walk close to a labelled location to inspect it automatically.";
}

function stageNextHint(stage) {
  if (stage.id === PADAWAN_STAGE.COMPLETE) return "Journey complete. Return to the menu or replay from the completion screen.";
  if (stage.id === PADAWAN_STAGE.ARRIVAL && !journey.visited.includes("panggah")) {
    return "Cross the shared bamboo courtyard to the Baruk at the longhouse's front end, then enter through its doorway.";
  }
  if (stage.id === PADAWAN_STAGE.PERIH) {
    return elements.finishPerih.disabled
      ? "Next: advance through all four days, observe Began Sandek and read Dukun Pantang. Then select Continue to Biya."
      : "Next: select Continue to Biya.";
  }
  const action = stageActionState(stage);
  if (action.disabled) return `Next: ${stage.objective} Walk close to the labelled target; inspection happens automatically.`;
  return `Next: select “${action.text}”.`;
}

function renderJourney(message = "") {
  const stageIndex = PADAWAN_STAGES.findIndex((stage) => stage.id === journey.stage);
  const stage = PADAWAN_STAGES[stageIndex] ?? PADAWAN_STAGES[0];
  if (currentStage !== stage.id) {
    currentStage = stage.id;
    scene.setStage(stage.id);
  }
  elements.stageNumber.textContent = `STAGE ${String(stageIndex + 1).padStart(2, "0")} / ${PADAWAN_STAGES.length}`;
  elements.stageTitle.textContent = stage.title;
  elements.objectiveFraction.textContent = `${String(stageIndex + 1).padStart(2, "0")} / ${PADAWAN_STAGES.length}`;
  elements.objectiveHeading.textContent = stage.title;
  elements.objectiveDescription.textContent = stage.objective;
  elements.narrativeKicker.textContent = stage.id === PADAWAN_STAGE.PERIH ? `Perih · Day ${journey.perihDay} of ${PADAWAN_TIMING.perihDurationDays}` : "Kampung Annah Rais";
  elements.narrativeText.textContent = stage.narrative;
  elements.stageStatus.textContent = message || stageStatus(stage);
  const action = stageActionState(stage);
  elements.stageAction.textContent = action.text;
  elements.stageAction.disabled = action.disabled;
  elements.stageAction.hidden = stage.id === PADAWAN_STAGE.PERIH || stage.id === PADAWAN_STAGE.COMPLETE;
  elements.perihActions.hidden = stage.id !== PADAWAN_STAGE.PERIH;
  elements.perihDay.textContent = `Day ${journey.perihDay} of ${PADAWAN_TIMING.perihDurationDays}`;
  elements.advancePerihDay.disabled = journey.perihDay >= PADAWAN_TIMING.perihDurationDays;
  elements.advancePerihDay.textContent = journey.perihDay >= PADAWAN_TIMING.perihDurationDays ? "Four days observed" : `Advance to day ${journey.perihDay + 1}`;
  elements.observeBeganSandek.disabled = journey.perihDay < 1 || journey.beganSandekObserved;
  elements.observeBeganSandek.textContent = journey.beganSandekObserved ? "Began Sandek observed" : "Observe Began Sandek from inside during Perih";
  elements.readDukunPantang.disabled = journey.dukunPantangRead;
  elements.readDukunPantang.textContent = journey.dukunPantangRead ? "Dukun Pantang reviewed" : "Read Dukun Pantang";
  elements.finishPerih.disabled = journey.perihDay < PADAWAN_TIMING.perihDurationDays || !journey.beganSandekObserved || !journey.dukunPantangRead;
  elements.stageHint.textContent = stageNextHint(stage);
  setObjectiveChecks();
}

function updateTransition(action) {
  const result = transitionPadawanJourney(journey, action);
  if (result.changed) journey = result.state;
  renderJourney(result.message);
  if (!result.changed && result.message) showToast(result.message);
  return result;
}

function showNearby(target) {
  elements.nearby.hidden = !target;
  if (target) {
    elements.nearbyTitle.textContent = target.title;
    elements.nearbyDescription.textContent = target.description;
    elements.interaction.innerHTML = "<span class=\"mouse-icon\" aria-hidden=\"true\"></span><span>Inspected automatically · WASD to move</span>";
    handleInteraction(target);
  } else {
    elements.interaction.innerHTML = "<span class=\"mouse-icon\" aria-hidden=\"true\"></span><span>Drag to look · WASD to move · Approach labels to inspect</span>";
  }
}

function handleInteraction(target) {
  if (mode !== "play" || !target) return;
  if (target.id === "panggah" && journey.stage === PADAWAN_STAGE.ARRIVAL) {
    if (!journey.visited.includes("panggah")) updateTransition({ type: "VISIT", id: "panggah", label: "Panggah (Baruk)" });
    return;
  }
  if (target.id === "dukun-briefing" && journey.stage === PADAWAN_STAGE.ARRIVAL) {
    showToast("Qualified dukun lead the ceremony. Their responsibilities include presenting offerings at Guna and returning to Panggah.");
    return;
  }
  if (PADAWAN_PREPARATION_ITEMS.some((item) => item.id === target.id) && journey.stage === PADAWAN_STAGE.PREPARATION) {
    const item = PADAWAN_PREPARATION_ITEMS.find((candidate) => candidate.id === target.id);
    if (journey.inspectedItems.includes(item.id)) return;
    const result = updateTransition({ type: "INSPECT_ITEM", id: item.id, label: item.name });
    if (result.changed) showToast(`${item.name} added to the checklist. ${result.state.inspectedItems.length}/${PADAWAN_PREPARATION_ITEMS.length}`);
    return;
  }
  if (target.id === "guna" && journey.stage === PADAWAN_STAGE.GUNA) {
    if (!journey.visited.includes("guna")) updateTransition({ type: "VISIT", id: "guna", label: "Guna" });
    return;
  }
  if (target.id === "panggah" && journey.stage === PADAWAN_STAGE.PANGGAH) {
    showToast("Use the learning panel to observe the respectful off-screen transition.");
    return;
  }
  if (target.id === "home" && journey.stage === PADAWAN_STAGE.PERIH) {
    showToast("Villagers remain within their homes during Perih.");
    return;
  }
  if (target.id === "nyaruok" && journey.stage === PADAWAN_STAGE.NYARUOK) {
    if (!journey.visited.includes("nyaruok")) updateTransition({ type: "VISIT", id: "nyaruok", label: "Nyaruok route" });
    return;
  }
  showToast("This location is not part of the current stage.");
}

function applyArrival() {
  mode = "play";
  elements.readiness.hidden = true;
  elements.menu.hidden = true;
  elements.hud.hidden = false;
  elements.completion.hidden = true;
  journey = createPadawanJourney();
  const result = updateTransition({ type: "BEGIN", readiness: readinessInput() });
  if (!result.changed) {
    mode = "readiness";
    elements.readiness.hidden = false;
    return;
  }
  currentStage = "";
  userGate.recordPlay();
  scene.begin();
  renderJourney(result.message);
}

function openReadiness() {
  if (!sceneReady) return;
  if (!userGate.ensureLoggedIn()) return;
  mode = "readiness";
  renderReadiness();
  elements.readiness.hidden = false;
  elements.menu.hidden = true;
}

function showOverlay(overlay) {
  previousOverlay = mode;
  mode = "overlay";
  audio.pauseAll();
  scene.setPaused(true);
  elements[overlay].hidden = false;
}

function closeOverlay(overlay) {
  elements[overlay].hidden = true;
  if (previousOverlay === "play") {
    mode = "play";
    if (journey.stage === PADAWAN_STAGE.PROCESSION) audio.play("sebbangSarang");
    scene.setPaused(false);
  } else {
    mode = "menu";
  }
}

async function showCinematic(title, duration = 1600, onTransition) {
  const resumeAfter = mode === "play";
  scene.setPaused(true);
  audio.pauseAll();
  elements.cinematicTitle.textContent = title;
  elements.cinematic.hidden = false;
  elements.hud.classList.add("showing-cinematic");
  requestAnimationFrame(() => elements.cinematic.classList.add("is-visible"));
  await new Promise((resolve) => window.setTimeout(resolve, duration));
  onTransition?.();
  elements.cinematic.classList.remove("is-visible");
  await new Promise((resolve) => window.setTimeout(resolve, 350));
  elements.cinematic.hidden = true;
  elements.hud.classList.remove("showing-cinematic");
  if (resumeAfter && mode === "play") scene.setPaused(false);
}

function advancePerihDay() {
  if (journey.perihDay >= 4) return;
  const result = updateTransition({ type: "PERIH_DAY" });
  const hours = [10, 17, 6, 13];
  scene.setTimeOfDay(hours[Math.max(0, result.state.perihDay - 1)]);
}

elements.begin.addEventListener("click", openReadiness);
elements.confirmReadiness.addEventListener("click", () => {
  const result = renderReadiness();
  if (result.allowed) applyArrival();
});
[elements.month, elements.padi, elements.years, elements.dukun].forEach((input) => input.addEventListener("change", () => renderReadiness()));
elements.cancelReadiness.addEventListener("click", () => {
  mode = "menu";
  elements.readiness.hidden = true;
  elements.menu.hidden = false;
});
elements.stageAction.addEventListener("click", async () => {
  const stage = journey.stage;
  if (stage === PADAWAN_STAGE.PROCESSION) {
    elements.stageAction.disabled = true;
    elements.stageStatus.textContent = "Sebbang Sarang would accompany the procession; no authentic recording was supplied.";
    audio.play("sebbangSarang", { restart: true });
    const completed = await scene.startProcession();
    audio.pause("sebbangSarang");
    if (completed && mode === "play") {
      updateTransition({ type: "PROCESSION_COMPLETE" });
      await showCinematic(
        "The dukun return to Panggah. Participants gather inside the Baruk for the main ceremony.",
        1600,
        () => updateTransition({ type: "ADVANCE" })
      );
    }
    return;
  }
  if (stage === PADAWAN_STAGE.PANGGAH) {
    elements.stageAction.disabled = true;
    await showCinematic(
      "The main ceremony takes place inside Panggah (Baruk) and is represented through a respectful off-screen transition.",
      1600,
      () => {
        updateTransition({ type: "OBSERVE_CEREMONY" });
        updateTransition({ type: "ADVANCE" });
      }
    );
    return;
  }
  if (stage === PADAWAN_STAGE.BIYA) {
    updateTransition({ type: "BIYA_COMPLETE" });
    updateTransition({ type: "ADVANCE" });
    return;
  }
  if (stage === PADAWAN_STAGE.PAK_BIYA) {
    scene.setTimeOfDay(PADAWAN_TIMING.pakBiyaApproximateHour);
    audio.play("sebbangBerkit", { restart: true });
    await showCinematic(`Pak Biya · approximately ${PADAWAN_TIMING.pakBiyaApproximateHour}:00 a.m. · no authentic Sebbang Berkit recording was supplied`);
    audio.pause("sebbangBerkit");
    updateTransition({ type: "PAK_BIYA_COMPLETE" });
    updateTransition({ type: "ADVANCE" });
    return;
  }
  updateTransition({ type: "ADVANCE" });
  if (journey.stage === PADAWAN_STAGE.COMPLETE) {
    mode = "complete";
    elements.hud.hidden = true;
    elements.completion.hidden = false;
    scene.setPaused(true);
  }
});
elements.advancePerihDay.addEventListener("click", advancePerihDay);
elements.observeBeganSandek.addEventListener("click", async () => {
  if (journey.perihDay < 1 || journey.beganSandekObserved) return;
  await showCinematic("Began Sandek · observed from inside the permitted residential area");
  updateTransition({ type: "OBSERVE_BEGAN_SANDEK" });
});
elements.readDukunPantang.addEventListener("click", () => {
  updateTransition({ type: "READ_DUKUN_PANTANG" });
  showToast(PADAWAN_DUKUN_PANTANG.map((rule) => rule.description).join(" "));
});
elements.finishPerih.addEventListener("click", () => {
  if (elements.finishPerih.disabled) return;
  updateTransition({ type: "ADVANCE" });
});

$("#pause-button").addEventListener("click", () => {
  if (mode !== "play") return;
  mode = "paused";
  audio.pauseAll();
  elements.pause.hidden = false;
  scene.setPaused(true);
});
$("#resume-button").addEventListener("click", () => {
  elements.pause.hidden = true;
  mode = "play";
  if (journey.stage === PADAWAN_STAGE.PROCESSION) audio.play("sebbangSarang");
  scene.setPaused(false);
});
$("#return-menu").addEventListener("click", () => {
  audio.stopAll();
  elements.pause.hidden = true;
  elements.hud.hidden = true;
  elements.menu.hidden = false;
  mode = "menu";
  scene.setPaused(true);
  userGate.refresh();
});
$("#open-scope-menu").addEventListener("click", () => {
  previousOverlay = "menu";
  mode = "overlay";
  elements.scope.hidden = false;
});
$("#open-scope").addEventListener("click", () => showOverlay("scope"));
$("#close-scope").addEventListener("click", () => closeOverlay("scope"));
$("#glossary-open").addEventListener("click", () => showOverlay("glossary"));
$("#close-glossary").addEventListener("click", () => closeOverlay("glossary"));
$("#completion-menu").addEventListener("click", () => { window.location.href = "/pages/home/index.html"; });
$("#replay-game").addEventListener("click", () => {
  elements.completion.hidden = true;
  elements.menu.hidden = false;
  journey = createPadawanJourney();
  currentStage = "";
  mode = "menu";
  scene.setTimeOfDay(12);
  scene.setPaused(true);
  userGate.refresh();
});
elements.quality.addEventListener("change", () => scene.setQuality(elements.quality.value));

elements.glossaryList.replaceChildren(...PADAWAN_GLOSSARY.map(([term, definition]) => {
  const row = document.createElement("div");
  const dt = document.createElement("dt");
  const dd = document.createElement("dd");
  dt.textContent = term;
  dd.textContent = definition;
  row.append(dt, dd);
  return row;
}));

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (mode === "play") {
      mode = "paused";
      elements.pause.hidden = false;
      scene.setPaused(true);
    } else if (mode === "overlay") {
      if (!elements.scope.hidden) closeOverlay("scope");
      if (!elements.glossary.hidden) closeOverlay("glossary");
    } else if (mode === "paused") {
      elements.pause.hidden = true;
      mode = "play";
      if (journey.stage === PADAWAN_STAGE.PROCESSION) audio.play("sebbangSarang");
      scene.setPaused(false);
    }
  }
});

document.querySelectorAll(".touch-controls [data-direction]").forEach((button) => {
  const direction = button.dataset.direction;
  const press = (event) => { event.preventDefault(); scene.setDirection(direction, true); };
  const release = (event) => { event.preventDefault(); scene.setDirection(direction, false); };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointerleave", release);
  button.addEventListener("pointercancel", release);
});
const scene = createPadawanScene({
  container: elements.container,
  onReady: () => {
    sceneReady = true;
    elements.loading.hidden = true;
    elements.begin.disabled = false;
  },
  onNearbyChange: showNearby,
  onRestriction: showToast,
  onAreaChange: (area) => showToast(
    area === "inside-baruk"
      ? "You entered Panggah (Baruk). The main ceremony takes place inside."
      : "You stepped outside the Baruk."
  ),
  onAssetError: (error) => {
    elements.loading.querySelector("p").textContent = "The Padawan scene could not be loaded";
    elements.loading.querySelector("small").textContent = error.message;
  }
});
elements.begin.disabled = true;
scene.setQuality(elements.quality.value);

if (import.meta.env.DEV) {
  window.__PADAWAN__ = {
    getJourney: () => structuredClone(journey),
    getScene: () => scene.getSnapshot(),
    focusTarget: (id) => scene.focusTarget(id)
  };
}
