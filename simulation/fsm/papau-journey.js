export const PAPAU_STAGES = Object.freeze([
  {
    title: "Prepare the Gawia hut",
    description: "One or two days before Gawia Papau, the bori gawia wa is constructed. The ritual items are listed below.",
    locationId: "botang-romin",
    locationName: "the Gawia hut",
    items: [
      "One live pig",
      "Purut",
      "Pogang",
      "Sukoi",
      "Old black banana skins",
      "Egg shells",
      "Pekasam ikan",
      "Pekasam babi hutan",
      "One or two bottles of tuak"
    ]
  },
  {
    title: "Slaughter the pig",
    description: "The account says the pig is slaughtered by piercing it through the heart with a sina atuk, a long, sharp knife. The simulation presents this symbolically: a performer displays the knife while the animal remains off-screen. No contact, wound or blood is shown.",
    locationId: "botang-romin",
    locationName: "the Gawia hut"
  },
  {
    title: "Prepare the procession",
    description: "The pig’s head is placed on a wooden pole. Three men take their places: one carries the pig’s head, the second carries the jumuo simongi, and the third carries the sanang.",
    locationId: "botang-romin",
    locationName: "the Gawia hut"
  },
  {
    title: "Carry the jumuo simongi",
    description: "The jumuo simongi is a small basket covered with white cloth and holding a small amount of tubi sabud, or ritual rice, as an offering to ancestral spirits. The account describes it as containing the invisible spirit of the podi.",
    locationId: "woven-artifacts",
    locationName: "the offering baskets"
  },
  {
    title: "Walk the Papau round",
    description: "The three men leave the Gawia hut and walk from one cleared area to another, beating the gong throughout. The clearings may be far apart, and the journey can take many hours across fallen tree trunks, branches and clusters of bamboo. The simulation presents a shortened route between two illustrative clearings.",
    locationId: "papau-timing",
    locationName: "a cleared farming area"
  },
  {
    title: "Share the pig’s head",
    description: "After the men return to the Gawia hut, the pig’s head is divided equally among the participating heads of families. Each family later buries its portion at the proposed site of its bori poti on the podi field.",
    locationId: "botang-romin",
    locationName: "the Gawia hut"
  },
  {
    title: "Prepare and bless the offerings",
    description: "While the Papau round is in progress, the Gawia chief prepares one complete sadis basket for each family, including the family’s share. The baskets are placed on the offering stand before lunchtime, and the pinyigar conducts a blessing before lunch.",
    locationId: "woven-artifacts",
    locationName: "the offering baskets"
  },
  {
    title: "Distribute the baskets",
    description: "After lunch, the sadis baskets are distributed to the heads of families. The jumuo simongi is placed on the offering stand when the men return, then given to the dayung borih to be kept in the longhouse attic. It is taken down only on the second day of Gawia Obuo Sowa or the smaller Gawia Bikarak.",
    locationId: "botang-romin",
    locationName: "the Gawia hut"
  },
  {
    title: "Announce the Poris period",
    description: "A Gawia elder announces four days of Poris, or taboo. No one may go to the farm clearings during this period. After everyone leaves the hut, the Gawia chief places a pakuob barrier across the main path; anyone who violates the adat will be fined.",
    locationId: "papau-validation",
    locationName: "the Poris barrier"
  },
  {
    title: "Observe omens and reopen the path",
    description: "During the four-day period, farmers watch for bad omens (kokam komuh) relating to the clearings. If one is found, the pinyigar decides what remedial ritual action could be performed. If there is no bad omen, the pinyigar lifts the pakuob and farmers may resume work.",
    locationId: "papau-validation",
    locationName: "the Poris barrier",
    requiresOutcome: true
  }
]);

export const PAPAU_OUTCOMES = Object.freeze({
  "bad-omen": {
    label: "A bad omen is found",
    description: "The pinyigar decides what remedial ritual action could be performed. The account does not specify which action."
  },
  "no-bad-omen": {
    label: "No bad omen is found",
    description: "The pinyigar lifts the pakuob, and farmers may resume work on their fields."
  }
});

export function createPapauJourney(onChange = () => {}) {
  let stageIndex = 0;
  let activeLocation = "";
  let selectedOutcomeId = "";

  function getSnapshot() {
    const stage = PAPAU_STAGES[stageIndex] ?? null;
    return {
      stageIndex,
      stage,
      activeLocation,
      ready: Boolean(stage && activeLocation === stage.locationId),
      complete: Boolean(selectedOutcomeId),
      outcome: PAPAU_OUTCOMES[selectedOutcomeId] ?? null
    };
  }

  function publish() {
    const snapshot = getSnapshot();
    onChange(snapshot);
    return snapshot;
  }

  return {
    getSnapshot,
    visit(locationId) {
      activeLocation = locationId;
      return publish();
    },
    advance() {
      const current = getSnapshot();
      if (!current.ready || current.stage.requiresOutcome) return false;
      stageIndex += 1;
      publish();
      return true;
    },
    chooseOutcome(outcomeId) {
      const current = getSnapshot();
      if (!current.ready || !current.stage.requiresOutcome || !PAPAU_OUTCOMES[outcomeId]) return false;
      selectedOutcomeId = outcomeId;
      publish();
      return true;
    },
    reset() {
      stageIndex = 0;
      activeLocation = "";
      selectedOutcomeId = "";
      return publish();
    }
  };
}
