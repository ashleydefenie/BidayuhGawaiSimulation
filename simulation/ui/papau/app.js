import { createPapauScene } from "../../scene/papau-scene.js";
import { createPapauJourney, PAPAU_OUTCOMES, PAPAU_STAGES } from "../../fsm/papau-journey.js";
import { mountSimulationFrontPage } from "../../session/user-session.js";
import papauRoundMusicUrl from "../../audio/Bidayuh Traditional Music - after 14s.mp3";

const $ = (selector) => document.querySelector(selector);
const papauRoundMusic = new Audio(papauRoundMusicUrl);
papauRoundMusic.loop = true;
papauRoundMusic.preload = "none";
papauRoundMusic.volume = 0.45;
const elements = {
  container: $("#papau-scene"),
  loading: $("#scene-loading"),
  menu: $("#main-menu"),
  hud: $("#game-hud"),
  begin: $("#begin-papau"),
  pause: $("#pause-overlay"),
  scope: $("#scope-overlay"),
  card: $("#object-card"),
  cardClose: $("#object-card-close"),
  cardTitle: $("#object-card-title"),
  cardDescription: $("#object-card-description"),
  objectiveCount: $("#objective-count"),
  objectiveStatus: $("#objective-status"),
  journeyStep: $("#journey-step"),
  journeySummary: $("#journey-summary"),
  symbolicCaption: $("#symbolic-visual-caption"),
  symbolicCaptionText: $("#symbolic-visual-caption-text"),
  symbolicContinue: $("#symbolic-continue"),
  journeyTitle: $("#journey-title"),
  journeyDescription: $("#journey-description"),
  journeyStatus: $("#journey-status"),
  stageHint: $("#stage-next-hint"),
  journeyMaterials: $("#journey-materials"),
  journeyItems: $("#journey-items"),
  journeyContinue: $("#journey-continue"),
  journeyOutcomes: $("#journey-outcomes"),
  journeyCompletion: $("#journey-completion"),
  journeyOutcomeDescription: $("#journey-outcome-description"),
  quality: $("#render-quality"),
  toast: $("#toast")
};
const objectives = new Map(
  [...document.querySelectorAll("[data-objective]")].map((item) => [
    item.dataset.objective,
    item.querySelector(".auto-check")
  ])
);
const visitedPlaces = new Set();
let mode = "menu";
let toastTimer = 0;
let papauRoundInProgress = false;
let papauRoundMusicRequest = 0;
let papauSymbolInProgress = false;
let papauSymbolShown = false;
let activeHotspotId = "";
let dismissedHotspotId = "";

function renderJourney(state) {
  const stage = state.stage;
  const completed = state.complete;
  elements.journeyStep.textContent = completed
    ? `Journey conclusion · ${PAPAU_STAGES.length} stages`
    : `Stage ${state.stageIndex + 1} of ${PAPAU_STAGES.length}`;
  elements.journeySummary.textContent = completed
    ? state.outcome.label
    : `${stage.title} · Visit ${stage.locationName}.`;
  if (completed) {
    elements.stageHint.textContent = "Journey complete. Read the conclusion or select Restart journey.";
    elements.journeyTitle.textContent = state.outcome.label === "No bad omen is found"
      ? "Gawia Papau journey complete"
      : "The pinyigar considers a remedy";
    elements.journeyDescription.textContent = "";
    elements.journeyStatus.textContent = "";
    elements.journeyOutcomeDescription.textContent = state.outcome.description;
    elements.journeyMaterials.hidden = true;
    elements.journeyContinue.hidden = true;
    elements.journeyOutcomes.hidden = true;
    elements.journeyCompletion.hidden = false;
  } else {
    elements.journeyTitle.textContent = stage.title;
    elements.journeyDescription.textContent = stage.description;
    elements.journeyStatus.textContent = papauSymbolInProgress && state.stageIndex === 1
      ? "A symbolic presentation is in progress. The animal remains off-screen."
      : papauSymbolShown && state.stageIndex === 1
        ? "Symbolic presentation complete. The performer displays the sina atuk; the animal remains off-screen."
        : papauRoundInProgress && state.stageIndex === 4
          ? "The three carriers are walking the shortened Papau route between clearings. Traditional music plays during the round."
          : state.ready
            ? `You are at ${stage.locationName}. Continue when ready.`
            : `Hint: Visit ${stage.locationName} to continue.`;
    elements.journeyMaterials.hidden = !stage.items;
    elements.journeyItems.replaceChildren(...(stage.items ?? []).map((item) => {
      const listItem = document.createElement("li");
      listItem.textContent = item;
      return listItem;
    }));
    elements.journeyContinue.hidden = Boolean(stage.requiresOutcome);
    elements.journeyContinue.disabled = !state.ready || papauRoundInProgress || papauSymbolInProgress;
    elements.journeyContinue.textContent = !state.ready
      ? `Visit ${stage.locationName}`
      : state.stageIndex === 4
        ? "Follow the Papau round"
        : state.stageIndex === 1
          ? papauSymbolShown ? "Continue to next stage" : "Show symbolic presentation"
          : "Continue to next stage";
    const nextStage = PAPAU_STAGES[state.stageIndex + 1];
    elements.stageHint.textContent = papauRoundInProgress || papauSymbolInProgress
      ? "Observe the presentation. The next action appears when it finishes."
      : !state.ready
        ? `Next: walk close to the labelled ${stage.locationName}. It is inspected automatically and unlocks the stage button.`
        : stage.requiresOutcome
          ? "Next: choose Bad omen or No bad omen to complete the journey."
          : `Next: select “${elements.journeyContinue.textContent}”${nextStage ? ` to continue to ${nextStage.title}` : ""}.`;
    elements.journeyOutcomes.hidden = !stage.requiresOutcome || !state.ready;
    elements.journeyCompletion.hidden = true;
  }
  scene.setPorisBarrier(state.stageIndex >= 8 && !(completed && state.outcome === PAPAU_OUTCOMES["no-bad-omen"]));
}

const journey = createPapauJourney();

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 3500);
}

const userGate = mountSimulationFrontPage({ simulationId: "papau", showFeedback: showToast });

function playPapauRoundMusic(restart = false) {
  if (!papauRoundInProgress) return;
  const request = ++papauRoundMusicRequest;
  if (restart) papauRoundMusic.currentTime = 0;
  papauRoundMusic.play().catch((error) => {
    if (request !== papauRoundMusicRequest || !papauRoundInProgress) return;
    console.error("Traditional Papau-round music could not be played.", error);
    showToast(`Traditional music could not start: ${error.message}`);
  });
}

function pausePapauRoundMusic() {
  papauRoundMusicRequest += 1;
  papauRoundMusic.pause();
}

function stopPapauRoundMusic() {
  pausePapauRoundMusic();
  papauRoundMusic.currentTime = 0;
}

function updateHotspot(hotspot) {
  const hotspotId = hotspot?.id ?? "";
  if (hotspotId !== activeHotspotId) {
    activeHotspotId = hotspotId;
    dismissedHotspotId = "";
  }
  elements.card.hidden = !hotspot || dismissedHotspotId === hotspotId;
  renderJourney(journey.visit(hotspotId));
  if (!hotspot) return;
  elements.cardTitle.textContent = hotspot.title;
  elements.cardDescription.textContent = hotspot.description;
  if (objectives.has(hotspot.id)) {
    visitedPlaces.add(hotspot.id);
    objectives.get(hotspot.id).checked = true;
    updateObjectiveProgress();
  }
}

function updateObjectiveProgress() {
  elements.objectiveCount.textContent = `${visitedPlaces.size} / ${objectives.size}`;
  if (visitedPlaces.size === objectives.size) {
    elements.objectiveStatus.textContent = "All four places visited. Exploration complete.";
  } else if (visitedPlaces.size > 0) {
    elements.objectiveStatus.textContent = `${visitedPlaces.size} of ${objectives.size} places visited. Keep exploring; each checkbox ticks automatically.`;
  } else {
    elements.objectiveStatus.textContent = "Hint: Walk close to each labelled place. Its note opens and its checkbox ticks automatically.";
  }
}

function resetObjectiveProgress() {
  visitedPlaces.clear();
  objectives.forEach((checkbox) => { checkbox.checked = false; });
  updateObjectiveProgress();
}

const scene = createPapauScene({
  container: elements.container,
  onHotspotChange: updateHotspot,
  onReady: () => { elements.loading.hidden = true; },
  onAssetError: (error) => {
    elements.loading.querySelector("p").textContent = "The Papau scene could not be loaded";
    elements.loading.querySelector("small").textContent = error.message;
  }
});
scene.setQuality(elements.quality.value);

function begin() {
  if (!userGate.ensureLoggedIn()) return;
  userGate.recordPlay();
  stopPapauRoundMusic();
  papauSymbolInProgress = false;
  papauSymbolShown = false;
  elements.symbolicCaption.hidden = true;
  elements.symbolicContinue.hidden = true;
  elements.hud.classList.remove("showing-symbolic-visual");
  mode = "play";
  papauRoundInProgress = false;
  resetObjectiveProgress();
  renderJourney(journey.reset());
  elements.menu.hidden = true;
  elements.hud.hidden = false;
  elements.pause.hidden = true;
  elements.scope.hidden = true;
  scene.begin();
}

function pause() {
  if (mode !== "play") return;
  if (papauRoundInProgress) pausePapauRoundMusic();
  scene.hidePapauKnifeSymbol();
  papauSymbolInProgress = false;
  papauSymbolShown = false;
  elements.symbolicCaption.hidden = true;
  elements.symbolicContinue.hidden = true;
  elements.hud.classList.remove("showing-symbolic-visual");
  elements.pause.hidden = false;
  scene.setPaused(true);
  $("#resume-button").focus();
}

function resume() {
  elements.pause.hidden = true;
  scene.setPaused(false);
  if (papauRoundInProgress) playPapauRoundMusic();
}

function openScope() {
  if (papauRoundInProgress) pausePapauRoundMusic();
  scene.hidePapauKnifeSymbol();
  papauSymbolInProgress = false;
  papauSymbolShown = false;
  elements.symbolicCaption.hidden = true;
  elements.symbolicContinue.hidden = true;
  elements.hud.classList.remove("showing-symbolic-visual");
  elements.scope.hidden = false;
  scene.setPaused(true);
  $("#close-scope").focus();
}

function closeScope() {
  elements.scope.hidden = true;
  if (mode === "play" && elements.pause.hidden) {
    scene.setPaused(false);
    if (papauRoundInProgress) playPapauRoundMusic();
  }
}

function returnToMenu() {
  stopPapauRoundMusic();
  scene.hidePapauKnifeSymbol();
  papauSymbolInProgress = false;
  papauSymbolShown = false;
  elements.symbolicCaption.hidden = true;
  elements.symbolicContinue.hidden = true;
  elements.hud.classList.remove("showing-symbolic-visual");
  mode = "menu";
  elements.menu.hidden = false;
  elements.hud.hidden = true;
  elements.pause.hidden = true;
  elements.scope.hidden = true;
  scene.setPaused(true);
  userGate.refresh();
  elements.begin.focus();
}

function dismissHotspotInfo() {
  if (!activeHotspotId) return;
  dismissedHotspotId = activeHotspotId;
  elements.card.hidden = true;
  scene.focus();
}

elements.begin.addEventListener("click", begin);
elements.cardClose.addEventListener("click", dismissHotspotInfo);
function continuePapauStage() {
  const current = journey.getSnapshot();
  if (!current.ready || current.complete || papauRoundInProgress || papauSymbolInProgress) return;
  if (current.stageIndex === 1 && !papauSymbolShown) {
    papauSymbolInProgress = true;
    elements.card.hidden = true;
    elements.symbolicCaption.hidden = false;
    elements.symbolicCaptionText.textContent = "The performer presents the sina atuk symbolically. The animal is off-screen; no contact or injury is shown.";
    elements.symbolicContinue.hidden = true;
    elements.hud.classList.add("showing-symbolic-visual");
    renderJourney(current);
    scene.showPapauKnifeSymbol().then((completed) => {
      papauSymbolInProgress = false;
      const latest = journey.getSnapshot();
      if (completed && mode === "play" && latest.stageIndex === 1) {
        papauSymbolShown = true;
        elements.symbolicCaptionText.textContent = "Presentation complete. The animal stayed off-screen; no contact or injury was shown.";
        elements.symbolicContinue.hidden = false;
        scene.focus();
        return;
      }
      elements.symbolicCaption.hidden = true;
      elements.symbolicContinue.hidden = true;
      elements.hud.classList.remove("showing-symbolic-visual");
      if (mode === "play") {
        elements.card.hidden = !activeHotspotId || dismissedHotspotId === activeHotspotId;
      }
      renderJourney(latest);
    }).catch((error) => {
      papauSymbolInProgress = false;
      elements.symbolicCaption.hidden = true;
      elements.symbolicContinue.hidden = true;
      elements.hud.classList.remove("showing-symbolic-visual");
      if (mode === "play") {
        elements.card.hidden = !activeHotspotId || dismissedHotspotId === activeHotspotId;
      }
      console.error("The Papau symbolic presentation could not be completed.", error);
      renderJourney(journey.getSnapshot());
      showToast(`The symbolic presentation could not start: ${error.message}`);
    });
    return;
  }
  if (current.stageIndex === 1) scene.hidePapauKnifeSymbol();
  if (current.stageIndex !== 4) {
    if (journey.advance()) {
      elements.symbolicCaption.hidden = true;
      elements.symbolicContinue.hidden = true;
      elements.hud.classList.remove("showing-symbolic-visual");
      elements.card.hidden = !activeHotspotId || dismissedHotspotId === activeHotspotId;
      renderJourney(journey.getSnapshot());
    }
    return;
  }
  papauRoundInProgress = true;
  playPapauRoundMusic(true);
  renderJourney(current);
  scene.startPapauRound().then((completed) => {
    papauRoundInProgress = false;
    stopPapauRoundMusic();
    const latest = journey.getSnapshot();
    if (!completed || mode !== "play" || latest.stageIndex !== 4) {
      renderJourney(latest);
      return;
    }
    journey.visit(latest.stage.locationId);
    if (journey.advance()) renderJourney(journey.getSnapshot());
  }).catch((error) => {
    papauRoundInProgress = false;
    stopPapauRoundMusic();
    console.error("The Papau procession could not be completed.", error);
    renderJourney(journey.getSnapshot());
    showToast(`The Papau procession could not start: ${error.message}`);
  });
}
elements.journeyContinue.addEventListener("click", continuePapauStage);
elements.symbolicContinue.addEventListener("click", continuePapauStage);
document.querySelectorAll("[data-outcome]").forEach((button) => {
  button.addEventListener("click", () => {
    if (journey.chooseOutcome(button.dataset.outcome)) renderJourney(journey.getSnapshot());
  });
});
$("#journey-restart").addEventListener("click", begin);
$("#pause-button").addEventListener("click", pause);
$("#resume-button").addEventListener("click", resume);
$("#return-menu").addEventListener("click", returnToMenu);
$("#open-scope-menu").addEventListener("click", openScope);
$("#open-scope").addEventListener("click", openScope);
$("#close-scope").addEventListener("click", closeScope);
elements.quality.addEventListener("change", () => scene.setQuality(elements.quality.value));

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!elements.scope.hidden) closeScope();
  else if (!elements.pause.hidden) resume();
  else if (!elements.card.hidden) dismissHotspotInfo();
  else if (mode === "play") pause();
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

window.addEventListener("pagehide", () => {
  stopPapauRoundMusic();
  scene.dispose();
}, { once: true });

if (import.meta.env.DEV) {
  window.__PAPAU__ = {
    scene,
    begin,
    getSnapshot: () => scene.getSnapshot(),
    getJourneySnapshot: () => journey.getSnapshot(),
    focusHotspot: (id) => scene.focusHotspot(id)
  };
}
