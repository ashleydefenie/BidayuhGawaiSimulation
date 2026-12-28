// The procession order comes from the supplied Gawia Papau account.
// Offsets keep those roles ordered along the illustrative closed route.
export const PAPAU_PROCESSION_FORMATION = Object.freeze([
  Object.freeze({ role: "Pig-head carrier", pathOffsetMetres: 2.4 }),
  Object.freeze({ role: "Jumuo simongi carrier", pathOffsetMetres: 1.2 }),
  Object.freeze({ role: "Sanang carrier", pathOffsetMetres: 0 })
]);

export const PAPAU_ORDER = ["head", "basket", "sanang"];

export function checkPapauFormation(roles) {
  return roles.length === PAPAU_ORDER.length && PAPAU_ORDER.every((role, index) => roles[index] === role);
}

// Distances are simulation tolerances, not ceremonial measurements.
export function checkPapauCompanions(group = {}) {
  if (!group.sanang) return "Wait for the Sanang carrier to rejoin you.";
  if (!group.leader || !group.basket) return "All three participants and the Jumuo Simongi must be present.";
  if (!(group.ahead > 0 && group.behind > 0 && group.ahead <= 3.5 && group.behind <= 3.5 && Math.abs(group.lateral) <= 1.1)) {
    return "Return to the path between the leader and the Sanang carrier.";
  }
  return "";
}

export function constrainPapauFields(x, z, restricted) {
  // All field approaches lie beyond the same line, including paths around the Pakuob.
  const blocked = restricted && z > 7.65;
  return { x, z: blocked ? 7.65 : z, blocked };
}
