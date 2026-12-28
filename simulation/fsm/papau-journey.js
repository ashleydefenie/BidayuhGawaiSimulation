import story from "../knowledge/gawai-papau.json" with { type: "json" };
import { checkPapauCompanions, checkPapauFormation } from "../scene/papau-formation.js";

export const PAPAU_KNOWLEDGE = story;
export const PAPAU_MATERIALS = story.materials;
export const PAPAU_STAGES = story.stages;
export const PAPAU_OUTCOMES = story.outcomes;
const byId = new Map(story.stages.map(stage => [stage.id, stage]));
const indexOf = id => story.stages.findIndex(stage => stage.id === id);
const add = (list, id) => list.includes(id) ? list : [...list, id];

export function validatePapauPreparation(entries = []) {
  const missing = story.materials.filter(item => !entries.includes(item.id)).map(item => item.id);
  const unknown = entries.filter(id => !story.materials.some(item => item.id === id));
  return { valid: !missing.length && !unknown.length && new Set(entries).size === entries.length, missing, unknown };
}

export function shouldPorisBarrierRemain(state) {
  return state.barrierPlaced && !state.barrierRemoved;
}

export const PAPAU_DAYS = [
  { target: "barrier", title: "The restriction begins", text: "Check the closed path and record the restriction in your journal." },
  { target: "farmer", title: "The farmers’ observations", text: "Find a farmer in the village and ask how the community responds to a report." },
  { target: "farmer", title: "Growing uncertainty", text: "Listen to today’s report. Bring any concern to the Pinyigar." },
  { target: "barrier", title: "The final observation", text: "Meet the Pinyigar and the farmers beside the Pakuob." }
];

function nextTarget(s) {
  switch (s.id) {
    case "introduction": return "family";
    case "gawia-introduction": return "elder";
    case "bori-gawia-construction": return ["structure", "roof", "interior"][s.build] ?? "";
    case "material-discovery": return story.materials.find(item => item.mode !== "journal" && !s.entries.includes(item.id))?.id ?? "";
    case "ceremonial-objects": return "objects";
    case "jumuo-simongi": return s.identified ? "basket" : "";
    case "procession-formation": return s.roles.length ? "formation" : "";
    case "papau-field-exploration": return s.parallel ? "" : story.fields[s.fields.length]?.id ?? "";
    case "return-to-bori-gawia": return s.returned ? "stand" : "return";
    case "community-lunch": return "lunch";
    case "jumuo-safekeeping": return { stand: "stand", retrieved: "keeper" }[s.basket] ?? "";
    case "pakuob-establishment": return s.barrierPlaced ? "barrier" : s.vacated ? "" : "exit";
    case "poris-observation": return PAPAU_DAYS[s.days]?.target ?? "";
    case "farming-resumed": return "open-path";
    default: return "";
  }
}

function initial() {
  return {
    id: "start", scenario: "", visited: "", questions: [], build: 0, entries: [], inspected: [],
    objects: [], quiz: false, identified: false, basket: "", roles: [], fields: [], parallel: false,
    assignments: {}, returned: false, shares: [], onStand: false, blessed: false, lunch: false,
    delivered: [], vacated: false, barrierPlaced: false, barrierRemoved: false,
    days: 0, report: "", referred: false, decision: false, message: "", error: false
  };
}

export function createPapauJourney(onChange = () => {}) {
  let s = initial();
  let porisCheckpoint;
  const family = value => Number.isInteger(value) && value >= 1 && value <= story.familyCount;
  const assigned = () => Object.keys(s.assignments).length === story.familyCount;

  function getSnapshot() {
    const stage = byId.get(s.id);
    const target = nextTarget(s);
    return {
      ...structuredClone(s), stage, stageIndex: indexOf(s.id), display: s.parallel ? story.parallel : stage,
      target: target && target !== s.visited ? target : "",
      preparationValidation: validatePapauPreparation(s.entries),
      porisActive: indexOf(s.id) >= indexOf("poris-declaration") && !s.barrierRemoved,
      barrierVisible: shouldPorisBarrierRemain(s),
      complete: s.id === "completed",
      outcome: s.days === 4 ? story.outcomes[s.scenario] : null
    };
  }
  function publish() {
    onChange(getSnapshot());
    return !s.error;
  }
  function accept(patch, message = "") {
    s = { ...s, ...patch, message, error: false };
    return publish();
  }
  function reject(message = byId.get(s.id).objective) {
    s = { ...s, message, error: true };
    return publish();
  }
  function advance(patch = {}, next = byId.get(s.id).next) {
    if (!byId.has(next)) return reject();
    if (next === "poris-declaration") porisCheckpoint = structuredClone(s);
    return accept({ ...patch, id: next, visited: "" });
  }

  function dispatch(type, data = {}) {
    const { id, familyId, basketId } = data;
    const proceed = type === "ADVANCE";
    if (type === "BEGIN" && s.id === "start" && Object.hasOwn(story.outcomes, id)) {
      return advance({ scenario: id });
    }
    if (type === "OTHER_OUTCOME" && s.id === "completed" && porisCheckpoint) {
      const scenario = s.scenario === "bad-omen" ? "no-bad-omen" : "bad-omen";
      s = structuredClone(porisCheckpoint);
      return advance({ scenario });
    }
    if (type === "REMOVE_BARRIER") return reject("Only the Pinyigar can lift the Pakuob after four days without a reported omen.");
    if (type === "RETRIEVE" && s.basket === "attic") return reject("The Jumuo Simongi stays with the Dayung Borih until the appropriate ceremonial occasion.");

    if (type === "VISIT") {
      if (!id || id !== nextTarget(s) || id === s.visited || s.id === "material-discovery") return reject();
      if (s.id === "papau-field-exploration" || id === "return") {
        const message = checkPapauCompanions(data.group);
        if (message || !checkPapauFormation(s.roles) || s.basket !== "shoulder") return reject(message || "Restore the procession formation.");
        if (id === "return") {
          if (s.fields.length !== story.fields.length || !assigned()) return reject();
          return accept({ returned: true }, "All three participants have returned. Bring the spirit basket to the stand.");
        }
        const fields = add(s.fields, id);
        return accept({ fields, parallel: fields.length === 2 }, "Clearing recorded · " + fields.length + " of " + story.fields.length);
      }
      if (s.id === "bori-gawia-construction") return accept({ build: s.build + 1 }, ["The frame stands.", "The roof is in place.", "The gathering space is ready."][s.build]);
      if (s.id === "jumuo-simongi") return advance({ basket: "shoulder" });
      if (s.id === "jumuo-safekeeping" && id === "stand") return accept({ basket: "retrieved" }, "You lift the covered basket from the stand.");
      if (id === "exit") return accept({ vacated: true }, "Everyone has left the hut.");
      if (s.id === "poris-observation" && s.days === 2) {
        return accept({ visited: id, report: s.scenario }, s.scenario === "bad-omen"
          ? "A farmer reports a possible Kokam Komuh connected with a clearing." : "The farmers have reported no Kokam Komuh.");
      }
      const place = story.interactables.find(item => item.id === id);
      return accept({ visited: id }, place.description);
    }

    if (s.parallel || (type === "DISTRIBUTE" && s.id === "sadis-distribution")) {
      if (s.parallel && type === "RESUME" && assigned()) return accept({ parallel: false }, "Every Sadis awaits its final portion. Return to the procession.");
      if (!family(familyId) || !family(basketId)) return reject("Match one different Sadis to each family.");
      if (s.parallel && type === "ASSIGN") {
        if (s.assignments[familyId] || Object.values(s.assignments).includes(basketId)) return reject("This family or basket has already been matched.");
        return accept({ assignments: { ...s.assignments, [familyId]: basketId } });
      }
      if (!s.parallel && s.lunch && s.blessed && s.assignments[familyId] === basketId && !s.delivered.includes(familyId)) {
        return accept({ delivered: add(s.delivered, familyId) });
      }
      return reject("Check the family number on the Sadis. Each family receives its own basket once.");
    }

    switch (s.id) {
      case "introduction":
        if (proceed && s.visited === "family") return advance();
        break;
      case "gawia-introduction": {
        const question = story.questions.find(item => item.id === id);
        if (s.visited === "elder" && type === "ASK" && question) return accept({ questions: add(s.questions, id) }, question.description);
        if (proceed && s.questions.length === story.questions.length) return advance();
        break;
      }
      case "bori-gawia-construction":
        if (proceed && s.build === 3) return advance();
        return reject("Finish the frame, roof and gathering space before continuing.");
      case "material-discovery": {
        if (proceed && validatePapauPreparation(s.entries).valid) return advance();
        const item = story.materials.find(item => item.id === id);
        const decoy = story.decoys.find(item => item.id === id);
        if (decoy) return reject(decoy.description);
        if (!item || s.entries.includes(id)) return reject("Check your journal for missing materials.");
        if (type === "INSPECT" && item.mode !== "journal") {
          return accept({ inspected: add(s.inspected, id), entries: item.mode === "observe" ? add(s.entries, id) : s.entries }, item.description);
        }
        if (type === "READ" && item.mode === "journal") return accept({ entries: add(s.entries, id) }, item.description);
        if (type === "COLLECT" && item.mode === "collect" && s.inspected.includes(id)) {
          return accept({ entries: add(s.entries, id) }, item.name + " recorded.");
        }
        return reject("Inspect the material first.");
      }
      case "ceremonial-objects":
        if (type === "EXAMINE" && s.visited && story.objects.some(obj => obj.id === id)) return accept({ objects: add(s.objects, id) });
        if (type === "QUIZ" && s.objects.length === story.objects.length) {
          return id === "jumuo-simongi" ? advance({ quiz: true }) : reject("Look for the small basket beneath the white cloth.");
        }
        break;
      case "ceremonial-sacrifice":
        if (type === "WITNESS") return advance();
        break;
      case "jumuo-simongi":
        if (type === "IDENTIFY" && data.whiteCloth === true && data.contents === "tubi-sabud") return accept({ identified: true }, "The covered basket holds a small amount of Tubi Sabud.");
        return reject("Find the small basket with only a little Tubi Sabud beneath a white cloth.");
      case "procession-formation":
        if (type === "ORDER" && checkPapauFormation(data.roles ?? [])) return accept({ roles: [...data.roles] });
        if (proceed && s.visited === "formation" && s.basket === "shoulder") return advance();
        return reject("The head carrier leads. Take the middle position with the Jumuo Simongi. The Sanang follows.");
      case "papau-departure":
        if (proceed && checkPapauFormation(s.roles) && s.basket === "shoulder") return advance();
        break;
      case "papau-field-exploration":
        if (proceed && s.fields.length === story.fields.length && assigned()) return advance();
        break;
      case "return-to-bori-gawia":
        if (type === "PLACE" && id === "stand" && s.visited === id && s.returned) return advance({ basket: "stand" });
        return reject("The three participants must return before the Jumuo Simongi goes on the offering stand.");
      case "sadis-completion":
        if (type === "SHARE" && s.returned && family(familyId) && data.portions === 1 && !s.shares.includes(familyId)) return accept({ shares: add(s.shares, familyId) });
        if (type === "SET_OUT" && s.shares.length === story.familyCount) return advance({ onStand: true });
        return reject("Give every participating family one equal share. No family receives a second portion.");
      case "pinyigar-blessing":
        if (type === "BLESS" && s.basket === "stand" && s.onStand && assigned() && s.returned && !s.lunch) return advance({ blessed: true });
        return reject("The Pinyigar must bless the completed offerings before lunch.");
      case "community-lunch":
        if (proceed && s.blessed && s.visited === "lunch") return advance({ lunch: true });
        return reject("Wait until lunch ends before distributing the Sadis.");
      case "sadis-distribution":
        if (proceed && s.delivered.length === story.familyCount) return advance();
        break;
      case "jumuo-safekeeping":
        if (type === "HAND_OVER" && id === "keeper" && s.visited === id && s.basket === "retrieved") return accept({ basket: "attic" }, "The Dayung Borih places the covered basket in the longhouse attic.");
        if (proceed && s.basket === "attic") return advance();
        return reject("Entrust the Jumuo Simongi to the Dayung Borih.");
      case "poris-declaration":
        if (proceed) return advance();
        break;
      case "pakuob-establishment":
        if (type === "ESTABLISH" && s.vacated && !s.barrierPlaced) return accept({ barrierPlaced: true });
        if (proceed && s.barrierPlaced && s.visited === "barrier") return advance();
        return reject("Everyone must leave before the Gawia Chief establishes the Pakuob.");
      case "poris-observation":
        if (type !== "RECORD" || s.visited !== PAPAU_DAYS[s.days].target || data.day !== s.days + 1) break;
        if (s.days === 2 && s.report === "bad-omen" && id !== "pinyigar") return reject("Refer the reported omen to the Pinyigar.");
        if (s.days === 3) {
          const stage = byId.get(s.id);
          return advance({ days: 4 }, s.report === "bad-omen" ? stage.alternative : stage.next);
        }
        return accept({ days: s.days + 1, visited: "", referred: s.days === 2 && s.report === "bad-omen" });
      case "pakuob-removal":
        if (type === "PINYIGAR_LIFTS" && s.days === 4 && s.report === "no-bad-omen") return advance({ barrierRemoved: true });
        break;
      case "farming-resumed":
        if (proceed && s.barrierRemoved && s.visited === "open-path") return advance();
        break;
      case "remedial-ritual-required":
        if (type === "RESPOND" && s.referred && id === "pinyigar") return accept({ decision: true }, story.outcomes["bad-omen"].description);
        if (proceed && s.decision) return advance();
        return reject("The Pinyigar must decide whether a further ceremony is appropriate. The fields remain closed.");
      case "closing-reflection":
        if (proceed) return advance();
    }
    return reject();
  }
  return {
    dispatch, getSnapshot,
    visit: (id, group) => dispatch("VISIT", { id, group }),
    advance: () => dispatch("ADVANCE"),
    reset() { s = initial(); porisCheckpoint = null; return getSnapshot(); }
  };
}
