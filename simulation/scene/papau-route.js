import { CatmullRomCurve3, Vector3 } from "three";
import { PAPAU_PROCESSION_FORMATION, checkPapauCompanions } from "./papau-formation.js";
import story from "../knowledge/gawai-papau.json" with { type: "json" };

// Illustrative path, in metres. The return leg uses the same gateway as the outward leg.
export const WAYPOINTS = [
  [6, 1], [6, 5], [6, 9], [6, 13], [4, 16], [0, 16], [-5, 13],
  [-7, 14], [-9, 17], [-12, 19], [-16, 18], [-19, 14], [-19, 10],
  [-14, 9.6], [-5, 9.6], [3, 10], [6, 9], [6, 6], [6, 3], [6, 0]
];
export const STOPS = [...story.fields.map((field, i) => ({
  id: field.id, point: [3, 6, 9, 12][i]
})), { id: "return", point: 18 }];

export function createPapauRoute() {
  const curve = new CatmullRomCurve3(WAYPOINTS.map(([x, z]) => new Vector3(x, 0, z)));
  curve.arcLengthDivisions = (WAYPOINTS.length - 1) * 40;
  const lengths = curve.getLengths();
  const length = curve.getLength();
  const stops = new Map(STOPS.map(stop => [stop.id, lengths[stop.point * 40]]));
  const start = lengths[40];
  let distance = start;
  let lateral = 0;
  let stop = "";
  let guided = false;
  const at = value => curve.getPointAt(Math.max(0, Math.min(1, value / length)));
  const offset = index => PAPAU_PROCESSION_FORMATION[index].pathOffsetMetres - PAPAU_PROCESSION_FORMATION[1].pathOffsetMetres;
  const leader = () => at(distance + offset(0));
  const rear = () => at(distance + offset(2));
  function group(present) {
    return { ...present, lateral, ahead: leader().distanceTo(at(distance)), behind: rear().distanceTo(at(distance)) };
  }
  function tick(seconds, forward, side, present) {
    const end = stops.get(stop);
    if (!end) return "";
    const step = seconds * 3.6;
    if (guided) lateral -= Math.sign(lateral) * Math.min(Math.abs(lateral), step);
    else lateral = Math.max(-2, Math.min(2, lateral + side * step));
    const error = checkPapauCompanions(group(present));
    if (error) return error;
    if (forward < 0 && !guided) return "The procession waits. Move forward towards the lead participant.";
    if (guided || forward > 0) distance = Math.min(end, distance + step);
    if (distance === end) guided = false;
    return "";
  }
  return {
    at, length, leader, rear, group, tick,
    reset(visited = 0) {
      distance = visited ? stops.get(STOPS[visited - 1].id) : start;
      lateral = 0;
      guided = false;
      stop = "";
    },
    setStop(id) { if (id !== stop) guided = false; stop = id; },
    toggleGuide() { guided = !guided; return guided; },
    get guided() { return guided; },
    get progress() { return (distance - start) / (stops.get("return") - start); },
    get arrived() { return distance === stops.get(stop) && Math.abs(lateral) <= 1.1; },
    get point() {
      const direction = curve.getTangentAt(distance / length);
      return at(distance).addScaledVector(new Vector3(-direction.z, 0, direction.x), lateral);
    },
    get lookAt() { return at(distance + 3); }
  };
}
