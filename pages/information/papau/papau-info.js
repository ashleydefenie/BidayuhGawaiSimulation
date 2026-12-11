import { PAPAU_STAGES as stages } from "../../../simulation/fsm/papau-journey.js";

const $ = (selector) => document.querySelector(selector);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let selectedStage = 0;
const stageButtons = [];

function renderStage(index, moveFocus = false) {
  selectedStage = Math.max(0, Math.min(stages.length - 1, index));
  const stage = stages[selectedStage];
  stageButtons.forEach((button, buttonIndex) => {
    const active = buttonIndex === selectedStage;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    if (active && moveFocus) button.focus();
  });

  const content = $("#scene-content");
  content.replaceChildren();
  content.append(
    element("p", "scene-number", `Stage ${String(selectedStage + 1).padStart(2, "0")} of ${stages.length}`),
    element("section", "scene-part")
  );
  const stageContent = content.lastElementChild;
  stageContent.append(element("h3", "", stage.title), element("p", "", stage.description));

  $("#scene-position").textContent = `Stage ${selectedStage + 1} of ${stages.length}`;
  $("#scene-progress-fill").style.width = `${(selectedStage + 1) / stages.length * 100}%`;
  $("#previous-scene").disabled = selectedStage === 0;
  $("#next-scene").disabled = selectedStage === stages.length - 1;
  $("#scene-detail").setAttribute("aria-labelledby", `papau-stage-${selectedStage + 1}`);
}

stages.forEach((stage, index) => {
  const button = element("button", "scene-tab");
  button.type = "button";
  button.id = `papau-stage-${index + 1}`;
  button.setAttribute("role", "tab");
  button.setAttribute("aria-controls", "scene-detail");
  button.setAttribute("aria-selected", "false");
  button.tabIndex = -1;
  button.append(
    element("span", "scene-tab-number", String(index + 1).padStart(2, "0")),
    element("span", "", stage.title)
  );
  button.addEventListener("click", () => renderStage(index));
  button.addEventListener("keydown", (event) => {
    let next = null;
    if (["ArrowRight", "ArrowDown"].includes(event.key)) next = (index + 1) % stages.length;
    if (["ArrowLeft", "ArrowUp"].includes(event.key)) next = (index - 1 + stages.length) % stages.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = stages.length - 1;
    if (next !== null) {
      event.preventDefault();
      renderStage(next, true);
    }
  });
  stageButtons.push(button);
  $("#scene-list").append(button);
});

renderStage(0);
$("#previous-scene").addEventListener("click", () => renderStage(selectedStage - 1));
$("#next-scene").addEventListener("click", () => renderStage(selectedStage + 1));

const ritualItems = [
  { name: "Live pig", detail: "One." },
  { name: "Purut" },
  { name: "Pogang" },
  { name: "Sukoi" },
  { name: "Old black banana skins" },
  { name: "Egg shells" },
  { name: "Pekasam ikan" },
  { name: "Pekasam babi hutan" },
  { name: "Tuak", detail: "One or two bottles." }
];

ritualItems.forEach((item, index) => {
  const card = element("article", "required-item");
  card.append(
    element("span", "item-number", String(index + 1).padStart(2, "0")),
    element("h4", "", item.name)
  );
  if (item.detail) card.append(element("p", "", item.detail));
  $("#required-items").append(card);
});

const offeringNotes = [
  {
    title: "A sadis basket for each family",
    description: "The Gawia chief prepares one complete basket, including chopped pig’s head, for each family. It is placed on the offering stand before lunchtime."
  },
  {
    title: "The family share",
    description: "After the Papau round, portions of the pig’s head are divided equally among participating heads of families. Each family later buries its portion at its proposed bori poti site."
  },
  {
    title: "The spirit basket",
    description: "After the procession returns, the jumuo simongi is placed on the offering stand, then given to the dayung borih for keeping in the longhouse attic."
  }
];

offeringNotes.forEach((note, index) => {
  const card = element("article", "required-item");
  card.append(
    element("span", "item-number", String(index + 1).padStart(2, "0")),
    element("h4", "", note.title),
    element("p", "", note.description)
  );
  $("#offering-notes").append(card);
});

const roles = [
  { name: "Pig-head carrier", description: "A strong man carries the pig’s head at the front of the procession." },
  { name: "Spirit-basket carrier", description: "The second man carries the jumuo simongi slung over his shoulder." },
  { name: "Sanang carrier", description: "The third man carries and beats the small brass gong during the Papau round." },
  { name: "Gawia chief", description: "Prepares the sadis basket for each family and sets up the pakuob barrier after people leave the hut." },
  { name: "Pinyigar", description: "Conducts the blessing and decides on possible remedial ritual action if a bad omen is found. The pinyigar also lifts the pakuob if no bad omen is found." },
  { name: "Dayung borih", description: "Keeps the jumuo simongi in the longhouse attic after the ceremony." },
  { name: "Gawia elder", description: "Announces the four-day Poris period." },
  { name: "Farmers and family heads", description: "Participate in the ceremony, receive family offerings and observe signs relating to the clearings during Poris." }
];

roles.forEach((role) => {
  const card = element("article", "role-card");
  card.append(element("h3", "", role.name), element("p", "", role.description));
  $("#roles-list").append(card);
});

const glossary = [
  ["Bori gawia wa", "The Gawia hut constructed one or two days before Gawia Papau."],
  ["Bori poti", "An offering structure planned for a site on the podi field."],
  ["Dayung borih", "The person who keeps the jumuo simongi in the longhouse attic."],
  ["Gawia Bikarak", "The smaller Gawia named in the account as an occasion when the jumuo simongi may be taken down."],
  ["Gawia Obuo Sowa", "The year-end Gawia named in the account as an occasion when the jumuo simongi may be taken down."],
  ["Jumuo simongi", "A small basket covered with white cloth, containing a small amount of tubi sabud."],
  ["Kokam komuh", "Bad omens observed during the four-day period."],
  ["Pakuob", "A barrier set across the main path leading to the farm clearings."],
  ["Papau", "A cleared farming area visited during the procession."],
  ["Pekasam babi hutan", "An item listed for the ritual."],
  ["Pekasam ikan", "An item listed for the ritual."],
  ["Pinyigar", "The person who conducts the blessing and decides on possible remedial ritual action."],
  ["Podi", "The crop named in the account."],
  ["Poris", "The four-day taboo period announced at the close of the ceremony."],
  ["Sadis", "A complete basket prepared for each family and placed on the offering stand."],
  ["Sanang", "A small brass gong carried and beaten during the procession."],
  ["Sina atuk", "A long, sharp knife."],
  ["Tubi sabud", "Ritual rice placed in the jumuo simongi."]
];

glossary.forEach(([name, description]) => {
  const card = element("article", "glossary-card");
  card.dataset.search = `${name} ${description}`.toLowerCase();
  card.append(
    element("p", "glossary-type", "Term in the account"),
    element("h3", "", name),
    element("p", "", description)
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
