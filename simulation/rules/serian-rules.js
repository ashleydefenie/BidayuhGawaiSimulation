import knowledge from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };

export const SERIAN_HOUSEHOLDS = knowledge.households;
export const SERIAN_GLOSSARY = knowledge.glossary;
export const SERIAN_SAJEN = knowledge.sajen;
export const FOODS = SERIAN_SAJEN.filter((entry) => entry.display === "food");
export const GALLERY_NOTES = SERIAN_SAJEN.filter((entry) => entry.display === "information");
export const QUESTIONS = knowledge.familyQuestions;
export const VESSELS = ["julang", "tampi"];
export const MIPIS = ["Mipis Ratus", "Mipis Ihang Padi"];

export function hasAll(entries, ids) {
  return entries.every(({ id }) => ids.includes(id));
}

export function preparationChecks(state) {
  return [
    ["Represent your family", state.representative],
    ["Learn the three meanings", hasAll(QUESTIONS, state.answers)],
    ["Select a Julang or Tampi", VESSELS.includes(state.vessel)],
    ["Collect Biji Padi", state.seeds],
    ["Place the seeds inside the tray", state.placed],
    ["Identify the eight foods", hasAll(FOODS, state.foods)],
    ["Read the other three Sajen entries", state.notesRead]
  ];
}

export function validateHousehold(state) {
  const missing = preparationChecks(state).find(([, done]) => !done);
  return missing ? { valid: false, message: missing[0] + " before joining the gathering." }
    : { valid: true, message: "Your household is ready to join the other families." };
}

export function paddyHint(state) {
  if (!VESSELS.includes(state.vessel)) return "Look for the golden brass Julang or the woven Tampi.";
  if (!state.seeds) return "Find the golden Biji Padi in the basket.";
  if (!state.placed) return "Return to the mat and put the seeds in your tray.";
  return "Your tray is ready. Meet the Tua Gawai at the Sajen display.";
}

export function canFinishDance(state) {
  return state.inCircle && state.danced && MIPIS.every((name) => state.witnessed.includes(name));
}
