import { RITUAL_KNOWLEDGE as model } from "../../../simulation/rules/oran-rules.js";

const $ = (selector) => document.querySelector(selector);
const detailById = new Map([
  ...model.items.map((entry) => [entry.id, entry]),
  ...model.interactables.map((entry) => [entry.id, entry]),
  ...model.foodPreparations.map((entry) => [entry.id, entry])
]);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const scenes = [];
for (const stage of model.stages.filter((entry) => entry.scene > 0 && entry.scene <= 15)) {
  let scene = scenes.find((entry) => entry.number === stage.scene);
  if (!scene) {
    scene = { number: stage.scene, title: stage.title, parts: [] };
    scenes.push(scene);
  }
  scene.parts.push(stage);
}
scenes.sort((a, b) => a.number - b.number);

const readingText = {
  BORI_ORAN_EXPLORATION: "Bori Oran is the Gawia hut. This scene introduces the Sanggar, Bawar and Depan Bori Oran structures.",
  FOOD_PREPARATION: model.foodPreparations.map((food) => `${food.name}: ${food.description}`).join(" "),
  ITEM_COLLECTION: model.requiredItemIds.map((id) => detailById.get(id).name).join(", ") + ".",
  STRUCTURE_CONSTRUCTION: "The Gawia elders construct the Bawar offering stand, Sanggar offering platform and two Tajur bamboo poles."
};

let selectedScene = 0;
const sceneButtons = [];

function renderScene(index, moveFocus = false) {
  selectedScene = Math.max(0, Math.min(scenes.length - 1, index));
  const scene = scenes[selectedScene];
  sceneButtons.forEach((button, buttonIndex) => {
    const active = buttonIndex === selectedScene;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    if (active && moveFocus) button.focus();
  });
  const content = $("#scene-content");
  content.replaceChildren();
  content.append(element("p", "scene-number", `Scene ${String(scene.number).padStart(2, "0")} of 15`));
  scene.parts.forEach((part, partIndex) => {
    const section = element("section", "scene-part");
    section.append(
      element("h3", "", partIndex === 0 ? scene.title : part.title),
      element("p", "", readingText[part.id] ?? part.narrative)
    );
    if (part.steps) {
      const list = element("ol", "scene-steps");
      part.steps.forEach((step) => list.append(element("li", "", step)));
      section.append(list);
    }
    content.append(section);
  });
  $("#scene-position").textContent = `Scene ${scene.number} of 15`;
  $("#scene-progress-fill").style.width = `${scene.number / 15 * 100}%`;
  $("#previous-scene").disabled = selectedScene === 0;
  $("#next-scene").disabled = selectedScene === scenes.length - 1;
  $("#scene-detail").setAttribute("aria-labelledby", `scene-tab-${scene.number}`);
}

scenes.forEach((scene, index) => {
  const button = element("button", "scene-tab");
  button.type = "button";
  button.id = `scene-tab-${scene.number}`;
  button.setAttribute("role", "tab");
  button.setAttribute("aria-controls", "scene-detail");
  button.setAttribute("aria-selected", "false");
  button.tabIndex = -1;
  button.append(
    element("span", "scene-tab-number", String(scene.number).padStart(2, "0")),
    element("span", "", scene.title)
  );
  button.addEventListener("click", () => renderScene(index));
  button.addEventListener("keydown", (event) => {
    let next = null;
    if (["ArrowRight", "ArrowDown"].includes(event.key)) next = (index + 1) % scenes.length;
    if (["ArrowLeft", "ArrowUp"].includes(event.key)) next = (index - 1 + scenes.length) % scenes.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = scenes.length - 1;
    if (next !== null) {
      event.preventDefault();
      renderScene(next, true);
    }
  });
  sceneButtons.push(button);
  $("#scene-list").append(button);
});
renderScene(0);
$("#previous-scene").addEventListener("click", () => renderScene(selectedScene - 1));
$("#next-scene").addEventListener("click", () => renderScene(selectedScene + 1));

model.foodPreparations.forEach((food, index) => {
  const details = element("details", "food-item");
  if (index === 0) details.open = true;
  details.append(element("summary", "", food.name));
  const body = element("div", "food-item-body");
  body.append(element("p", "", food.description));
  const steps = element("ol", "");
  food.steps.forEach((step) => steps.append(element("li", "", step)));
  body.append(steps);
  details.append(body);
  $("#food-accordion").append(details);
});

model.requiredItemIds.forEach((id, index) => {
  const item = detailById.get(id);
  const card = element("article", "required-item");
  card.append(
    element("span", "item-number", String(index + 1).padStart(2, "0")),
    element("h4", "", item.name),
    element("p", "", item.description)
  );
  $("#required-items").append(card);
});

model.interactables.forEach((role) => {
  const card = element("article", "role-card");
  card.append(element("h3", "", role.name), element("p", "", role.description));
  $("#roles-list").append(card);
});

const glossary = [
  ...model.items.map((entry) => ({ ...entry, type: entry.collectible ? "Required collection item" : "Object or observation" })),
  ...model.interactables.map((entry) => ({ ...entry, type: "Ritual role" })),
  ...model.foodPreparations.map((entry) => ({ ...entry, type: "Food preparation" }))
];
glossary.sort((a, b) => a.name.localeCompare(b.name));
glossary.forEach((entry) => {
  const card = element("article", "glossary-card");
  card.dataset.search = `${entry.name} ${entry.description} ${entry.type}`.toLowerCase();
  card.append(
    element("p", "glossary-type", entry.type),
    element("h3", "", entry.name),
    element("p", "", entry.description)
  );
  $("#glossary-list").append(card);
});

function filterGlossary() {
  const query = $("#term-search").value.trim().toLowerCase();
  let visible = 0;
  document.querySelectorAll(".glossary-card").forEach((card) => {
    const matches = !query || card.dataset.search.includes(query);
    card.hidden = !matches;
    if (matches) visible += 1;
  });
  $("#search-status").textContent = query
    ? `${visible} ${visible === 1 ? "entry" : "entries"} found for “${$("#term-search").value.trim()}”.`
    : `Showing all ${glossary.length} entries.`;
}
$("#term-search").addEventListener("input", filterGlossary);
filterGlossary();
$("#print-information").addEventListener("click", () => window.print());
