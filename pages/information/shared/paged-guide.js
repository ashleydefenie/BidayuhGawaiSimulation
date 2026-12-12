import oranModel from "../../../simulation/knowledge/gawai-oran.json" with { type: "json" };
import panggahModel from "../../../simulation/knowledge/gawai-panggah.json" with { type: "json" };
import { PAPAU_STAGES } from "../../../simulation/fsm/papau-journey.js";
import { SERIAN_STAGES } from "../../../simulation/fsm/serian-journey.js";
import { SERIAN_SAJEN } from "../../../simulation/rules/serian-rules.js";

const MIA_IMAGE = "/images/majlis%20adat%20istiadat/majlis%20adat%20istiadat%20sarawak.png";

const oranDetails = new Map([
  ...oranModel.items.map((item) => [item.id, item]),
  ...oranModel.interactables.map((item) => [item.id, item]),
  ...oranModel.foodPreparations.map((item) => [item.id, item])
]);

const oranSequenceCopy = {
  INTRODUCTION: "Gather before land clearing and seek ancestral blessings for the padi fields.",
  NGAWAH: "Visit the intended planting area and observe signs before clearing it.",
  BORI_ORAN_EXPLORATION: "Learn the roles of Bori Oran, Sanggar, Bawar and Depan Bori Oran.",
  FOOD_PREPARATION: "Prepare Purut, Pogang, Sukoi and Skuud at their cooking stations.",
  ITEM_COLLECTION: "Collect the six required items listed on the materials page.",
  ELDER_ARRIVAL: "Gawia elders arrive and prepare the ritual structures.",
  STRUCTURE_CONSTRUCTION: "Pinyigar, Pinotog and Nyoma build the Bawar, Sanggar and Tajur poles.",
  SACRIFICIAL_OFFERING: "The account records a pig offering; the simulation shows it symbolically.",
  SADIS_PREPARATION: "The elder carries a Juah basket as Dayung Boris arrive.",
  PAAD_SADIS: "Place Sadis offerings on the Sanggar and follow the recorded blessing order.",
  NGOPAK_BAWAR: "The performance centres on the Bawar, Taya, vessel and Sadis offering.",
  GONDANG_OGUONG: "Pinyigar leads; Pinyimong beats the Sanang gong.",
  RITUAL_DANCE: "Pinyigar, Pinyimong and Dayung Boris perform four rounds of named dances.",
  FINAL_OFFERING: "After round four, Pinyigar places the offering on the Bawar.",
  FEASTING: "The community gathers to feast before the Ajang exchange.",
  AJANG_EXCHANGE: "Elders prepare Ajang; each participant exchanges one gift.",
  CLEARING_BORI_ORAN: "Clear the Gawia hut and area; Pinyigar sets up Pakuob.",
  PORIS_DECLARATION: "Declare four days of Poris; the account says no one may leave the Kupuo."
};

const oranSequence = oranModel.stages
  .filter((stage) => stage.id !== "START" && stage.id !== "COMPLETED")
  .map((stage) => [stage.title, oranSequenceCopy[stage.id] ?? stage.narrative]);

const papauSequenceCopy = [
  "Build the bori gawia wa one or two days before the ceremony.",
  "The pig offering is represented symbolically in the simulation.",
  "Prepare three carriers for the head, jumuo simongi and sanang.",
  "Carry jumuo simongi, a basket holding tubi sabud offering rice.",
  "Walk between cleared papau areas while the gong sounds.",
  "Share the pig's head among family heads for later burial.",
  "Prepare each family's sadis basket and bless it before lunch.",
  "Distribute sadis baskets; keep jumuo simongi in the longhouse attic.",
  "Declare four days of Poris and place pakuob across the path.",
  "Watch for kokam komuh; lift pakuob if no bad omen is found."
];
const papauSequence = PAPAU_STAGES.map((stage, index) => [stage.title, papauSequenceCopy[index] ?? stage.description]);

const pagawahSequenceCopy = {
  arrival: "Enter the Baruk and review the ceremony's village-protection purpose.",
  preparation: "Inspect the twelve named materials; quantities are not specified.",
  guna: "Dukun present offerings at Guna, a batu jadian associated with ikan semah.",
  procession: "Observe the return procession and the recorded beliefs of Kemang and Geyu.",
  panggah: "Observe the main ceremony around the central Sanggar inside the Baruk.",
  perih: "Observe four days of Perih, Began Sandek and the recorded restrictions.",
  biya: "Biya ends the taboo period and lifts the specified movement restrictions.",
  "pak-biya": "Pak Biya is around 4 a.m.; Sebbang Berkit is associated with entertainment.",
  nyaruok: "Visit another village the next day to strengthen relationships; no destination is named.",
  complete: "Review the protective purpose, restrictions and the Dukun's role."
};
const pagawahSequence = panggahModel.stages.map((stage) => [stage.title, pagawahSequenceCopy[stage.id] ?? stage.narrative]);

const serianSequenceCopy = {
  ARRIVAL: "Gather at the longhouse in Kampung Pichin.",
  AGREEMENT: "Record all six household answers; one objection pauses the ceremony.",
  REPRESENTATIVES: "Six household representatives gather inside around the Sanggar.",
  PREPARATION: "Prepare the representative household's Julang, padi and Sajen set.",
  VERIFICATION: "Check Julang and padi presence and each configured Sajen amount.",
  SANGGAR: "Observe the Sanggar, Tanju Gawai stage and Tua Gawai's role.",
  PROCESSION: "Observe the procession and named bamboo music elements.",
  CHICKEN_OFFERING: "Observe the non-graphic offering and Birehe preparation.",
  MAIN_RITUAL: "Named circular dances seek planting blessings and protection.",
  COMPLETION: "Give thanks for the completed farming cycle and prepare for a new one."
};
const serianSequence = SERIAN_STAGES.map((stage) => [stage.title, serianSequenceCopy[stage.key]]);

const oranRequiredMaterials = oranModel.requiredItemIds.map((id) => {
  const item = oranDetails.get(id);
  return { name: item.name, description: item.description, required: true, quantity: "Not specified", unit: "" };
});
const oranFoodMaterials = oranModel.foodPreparations.map((item) => ({
  name: item.name,
  description: item.description,
  required: false,
  quantity: "Preparation station",
  unit: ""
}));

const papauMaterials = [
  { name: "Live pig", description: "Listed as a ritual item.", quantity: "1", unit: "pig" },
  { name: "Purut", description: "Named ritual food; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Pogang", description: "Named ritual food; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Sukoi", description: "Named ritual food; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Old black banana skins", description: "Listed in the project account; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Egg shells", description: "Listed in the project account; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Pekasam ikan", description: "Listed in the project account; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Pekasam babi hutan", description: "Listed in the project account; no quantity was supplied.", quantity: "Not specified", unit: "" },
  { name: "Tuak", description: "The account lists one or two bottles.", quantity: "1–2", unit: "bottles" }
];

const panggahMaterials = panggahModel.materials.map((item) => ({
  name: item.name,
  description: item.description,
  quantity: "Not specified",
  unit: ""
}));

const serianMaterials = SERIAN_SAJEN.map((item) => ({
  name: item.name,
  description: item.description,
  quantity: String(item.quantity),
  unit: item.unit
}));

const guides = {
  oran: {
    initials: "GO",
    label: "Gawia Poris Oran",
    place: "Bau · Singai",
    locality: "Singai, Bau, Sarawak",
    simulation: "/simulation/ui/oran/index.html",
    banner: "/images/site/backdrop.png",
    bannerAlt: "Project-provided Bidayuh ceremonial scene; a ritual-specific photograph was not supplied.",
    pages: [
      {
        id: "overview", section: "Overview", title: "Before the land is cleared",
        intro: "Gawia Poris Oran is the first Gawia of the farming year as revealed by Saya.",
        type: "overview", highlightTitle: "Purpose and timing",
        highlight: "The ceremony takes place before farmers begin clearing their land. The account describes offerings to the spirit of the ancestors, Ieng Sumuk Ieng Babai, seeking blessings for an abundance of podi fields. It is held when a large Gawia festival is planned at the end of the farming year.",
        facts: [["Locality", "Singai, Bau, Sarawak."], ["First activity", "Ngawah observes the intended planting area before clearing."], ["Learning path", "Read the full sequence and six required gameplay items on the next pages."]]
      },
      {
        id: "sources", section: "Sources", title: "Sources and contributors",
        intro: "The guide uses the project’s recorded cultural information and identifies when contributor details are not present in the available files.",
        type: "sources", image: MIA_IMAGE,
        caption: "Image supplied for the Majlis Adat Istiadat Sarawak project resource.",
        people: [
          ["Main project resource", "Majlis Adat Istiadat Sarawak", "The project's main cultural data resource."],
          ["Contributor record", "No named contributor recorded", "The current project files do not identify an additional named Oran contributor or publication for this guide."]
        ]
      },
      { id: "sequence", section: "Sequence", title: "From Ngawah to Poris", intro: "The full ritual order is presented below. The offering stage is described without graphic depiction.", type: "steps", items: oranSequence },
      { id: "materials", section: "Materials", title: "Required items and food stations", intro: "The six items marked as required come directly from the Oran knowledge file. Quantities are not specified there.", type: "materials", items: [...oranRequiredMaterials, ...oranFoodMaterials], note: "The four food-preparation stations are listed separately from the six required collection items." }
    ]
  },
  papau: {
    initials: "GP",
    label: "Gawia Papau",
    place: "Bau · Singai",
    locality: "Singai, Bau, Sarawak",
    simulation: "/simulation/ui/papau/index.html",
    banner: null,
    bannerAlt: "A ritual-specific Gawia Papau banner photograph has not been supplied.",
    pages: [
      {
        id: "overview", section: "Overview", title: "A ceremony after clearing",
        intro: "Gawia Papau takes place after farmland has been cleared for planting.",
        type: "overview", highlightTitle: "Purpose and setting",
        highlight: "The account describes a ceremony to bless the fields and observe signs relating to the coming podi crop. A bori gawia wa is built one or two days before the ceremony, and the procession travels between cleared areas known as papau.",
        facts: [["Locality", "Singai, Bau, Sarawak."], ["Main location", "The Gawia hut and the cleared farming areas."], ["Closing observance", "Four days of Poris, with farmers watching for omens."]]
      },
      {
        id: "sources", section: "Sources", title: "Sources and contributors",
        intro: "The guide uses the project’s recorded cultural information and identifies when contributor details are not present in the available files.",
        type: "sources", image: MIA_IMAGE,
        caption: "Image supplied for the Majlis Adat Istiadat Sarawak project resource.",
        people: [
          ["Main project resource", "Majlis Adat Istiadat Sarawak", "The project's main cultural data resource."],
          ["Contributor record", "No named contributor recorded", "The current project files do not identify an additional named Papau contributor or publication for this guide."]
        ]
      },
      { id: "sequence", section: "Sequence", title: "The ceremony and Poris", intro: "Ten stages follow preparation of the Gawia hut through the omen observation and closing decision.", type: "steps", items: papauSequence },
      { id: "materials", section: "Materials", title: "Items named in the account", intro: "Only the quantities explicitly recorded in the current project materials are shown.", type: "materials", items: papauMaterials, note: "The account describes family sadis baskets and the jumuo simongi separately from the preparation-item list; see the ritual sequence for their use." }
    ]
  },
  padawan: {
    initials: "GP",
    label: "Gawai Panggah",
    place: "Padawan · Kampung Annah Rais",
    locality: "Kampung Annah Rais, Padawan",
    simulation: "/simulation/ui/padawan/index.html",
    banner: "/game-assets/references/baruk.png",
    bannerAlt: "Baruk model reference used in the Gawai Panggah simulation.",
    pages: [
      {
        id: "overview", section: "Overview", title: "A protective ceremony",
        intro: "Gawai Panggah in Kampung Annah Rais, Padawan, marks an important moment in the community's ritual calendar.",
        type: "overview", highlightTitle: "Purpose and setting",
        highlight: "The supplied account describes Gawai Panggah as a ceremony seeking protection for the village. It is held every five years in July or August when padi is no longer present; qualified Dukun are required.",
        facts: [["Prepare", "Community members prepare the named ritual materials."], ["Gather", "The Dukun travel to Guna and return to Panggah."], ["Observe", "The main ceremony is followed by Perih and later observances."]]
      },
      {
        id: "sources", section: "Sources", title: "Who shared this knowledge",
        intro: "This guide presents ritual knowledge shared for the Gawai Panggah account in Kampung Annah Rais.", type: "sources",
        image: "/images/padawan/padawan.png", caption: "Project photograph associated with Padawan knowledge gathering. The image does not identify the people shown.",
        people: [
          ["Kampung Annah Rais", "Mr Joda", "Ketua Kaum for Kampung Annah Rais, who shared ritual knowledge for this account."],
          ["Biannah cultural history", "Mr Abraham Bowi", "He shared ritual knowledge and is the son of the late Charles Bowi anak Mayot, writer of The Cultures and Traditions of Biannah."]
        ]
      },
      { id: "sequence", section: "Sequence", title: "From arrival to Nyaruok", intro: "Ten stages from the account. Traditional beliefs are identified as beliefs; sacred expressions are not presented as repeatable dialogue.", type: "steps", items: pagawahSequence },
      { id: "materials", section: "Materials", title: "Materials named in the account", intro: "Twelve materials are listed. The project account does not supply quantities.", type: "materials", items: panggahMaterials, note: "The account describes padi as sejuk and Gawai Panggah as panas as a traditional belief." }
    ]
  },
  serian: {
    initials: "MS",
    label: "Gawai Mparing Sawa",
    place: "Serian · Kampung Pichin",
    locality: "Kampung Pichin, Serian",
    simulation: "/simulation/ui/serian/index.html",
    banner: "/images/site/backdrop.png",
    bannerAlt: "Project-provided Bidayuh ceremonial scene; an Mparing Sawa-specific banner image was not supplied.",
    pages: [
      {
        id: "overview", section: "Overview", title: "Completing a farming cycle",
        intro: "Gawai Mparing Sawa is a community observance in Kampung Pichin, Serian.",
        type: "overview", highlightTitle: "Purpose and setting",
        highlight: "The project account places the observance from 1 June until the middle of June. It gives thanks for the completed farming cycle and prepares the community for a new agricultural cycle.",
        facts: [["Give thanks", "The account describes gratitude to the tampa-tampa padi and ancestor spirits."], ["Gather", "Household representatives meet and confirm agreement."], ["Prepare", "The community prepares offerings and observes the ritual sequence."]]
      },
      {
        id: "sources", section: "Sources", title: "Where the information comes from",
        intro: "The project's main cultural data resource is Majlis Adat Istiadat Sarawak. Ritual stories and knowledge were shared by Madam Marteena Joe and Dr Chali Ungang.", type: "sources",
        image: MIA_IMAGE, caption: "Photograph supplied for the Majlis Adat Istiadat Sarawak source material.",
        people: [
          ["Main data resource", "Majlis Adat Istiadat Sarawak", "Provides the project's main cultural reference material for the Mparing Sawa information presented here."],
          ["Ritual knowledge shared by", "Madam Marteena Joe and Dr Chali Ungang", "Their shared accounts inform the ritual story and explanations in this guide and its related learning experience."]
        ]
      },
      { id: "sequence", section: "Sequence", title: "The ceremony, step by step", intro: "Ten stages from the project account. One complete representative household offering set is used in the simulation for all six modeled households.", type: "steps", items: serianSequence },
      { id: "materials", section: "Offerings", title: "Julang, padi and Sajen", intro: "The table shows the configured Sajen amounts and units. Julang and padi are required presence checks, with no quantities supplied.", type: "materials-table", items: serianMaterials, note: "The simulation models six household representatives but uses one complete household offering set to represent all six for the offering activity." }
    ]
  }
};

const guideId = document.body.dataset.guide;
const guide = guides[guideId];
const root = document.querySelector("#reading-guide");

if (guide && root) {
  const pageId = new URLSearchParams(location.search).get("page") || "overview";
  const requestedIndex = guide.pages.findIndex((page) => page.id === pageId);
  const pageIndex = requestedIndex < 0 ? 0 : requestedIndex;
  const page = guide.pages[pageIndex];
  const pageUrl = (id) => `${location.pathname}?page=${encodeURIComponent(id)}`;
  const guideRoutes = {
    oran: "/pages/information/oran/index.html",
    papau: "/pages/information/papau/index.html",
    padawan: "/pages/information/padawan/index.html",
    serian: "/pages/information/serian/index.html"
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function renderOverview(current) {
    return `<div class="paged-guide-overview">
      <article class="overview-highlight"><h2>${escapeHtml(current.highlightTitle)}</h2><p>${escapeHtml(current.highlight)}</p>
        <div class="paged-guide-actions"><a class="button button-secondary" href="${pageUrl("sequence")}">Read the full sequence</a><a class="button button-primary" href="${guide.simulation}">Start Simulation</a></div>
      </article>
      <div class="overview-facts">${current.facts.map(([title, text]) => `<div class="overview-fact"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div>`).join("")}</div>
    </div>`;
  }

  function renderSources(current) {
    return `<div class="source-layout">
      <figure class="source-figure"><img src="${escapeHtml(current.image)}" alt="${escapeHtml(current.caption)}"><figcaption>${escapeHtml(current.caption)}</figcaption></figure>
      <div class="source-people">${current.people.map(([role, name, text]) => `<article class="paged-guide-card"><span class="card-index">${escapeHtml(role)}</span><h2>${escapeHtml(name)}</h2><p>${escapeHtml(text)}</p></article>`).join("")}</div>
    </div>`;
  }

  function renderCards(current) {
    const isMaterials = current.type === "materials";
    const gridType = isMaterials ? "materials" : "steps";
    return `<div class="guide-card-grid guide-card-grid--${gridType}">${current.items.map(([title, text], index) => `<article class="paged-guide-card"><span class="card-index">${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p></article>`).join("")}</div>`;
  }

  function renderMaterials(current) {
    return `<div class="materials-guide-content"><div class="guide-card-grid guide-card-grid--materials">${current.items.map((item, index) => `<article class="paged-guide-card${item.required ? " is-gameplay-required" : ""}"><span class="card-index">${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(item.name)}</h2><p>${escapeHtml(item.description)}</p><span class="material-quantity">${item.required ? "Required in gameplay" : escapeHtml(item.quantity)}${item.unit ? ` · ${escapeHtml(item.unit)}` : ""}</span></article>`).join("")}</div>${current.note ? `<aside class="paged-guide-note">${escapeHtml(current.note)}</aside>` : ""}</div>`;
  }

  function renderMaterialsTable(current) {
    return `<div class="offerings-table-wrap"><table class="offerings-table"><thead><tr><th scope="col">Sajen item</th><th scope="col">Quantity</th><th scope="col">Unit</th><th scope="col">Description</th></tr></thead><tbody>${current.items.map((item) => `<tr><th scope="row">${escapeHtml(item.name)}</th><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(item.description)}</td></tr>`).join("")}</tbody></table><p class="presence-note"><strong>Required presence checks:</strong> Julang and padi. Quantities are not specified.</p>${current.note ? `<aside class="paged-guide-note">${escapeHtml(current.note)}</aside>` : ""}</div>`;
  }

  function renderContent(current) {
    if (current.type === "overview") return renderOverview(current);
    if (current.type === "sources") return renderSources(current);
    if (current.type === "materials-table") return renderMaterialsTable(current);
    if (current.type === "materials") return renderMaterials(current);
    return renderCards(current);
  }

  const tabLinks = guide.pages.map((item) => `<a href="${pageUrl(item.id)}"${item.id === page.id ? " aria-current=\"page\"" : ""}>${escapeHtml(item.section)}</a>`).join("");
  const otherGuides = Object.entries(guides)
    .filter(([id]) => id !== guideId)
    .map(([id, item]) => `<a href="${guideRoutes[id]}">${escapeHtml(item.label)} · ${escapeHtml(item.place.split(" · ")[0])}</a>`)
    .join("");
  const previous = guide.pages[pageIndex - 1];
  const next = guide.pages[pageIndex + 1];
  const banner = guide.banner
    ? `<img src="${escapeHtml(guide.banner)}" alt="${escapeHtml(guide.bannerAlt)}">`
    : `<div class="guide-banner-placeholder" role="img" aria-label="${escapeHtml(guide.bannerAlt)}"><span>Ritual-specific image not supplied</span></div>`;

  document.title = `${guide.label} · ${page.section} — Adat Gawai Bidayuh`;
  document.body.dataset.page = page.id;
  root.innerHTML = `<header class="guide-header">
      <a class="guide-brand" href="/pages/home/index.html" aria-label="Back to the ritual directory"><span class="guide-brand-mark" aria-hidden="true">${guide.initials}</span><span>Adat Gawai Bidayuh<small>${escapeHtml(guide.place)}</small></span></a>
      <nav class="guide-nav" aria-label="Main navigation"><a href="/pages/home/index.html">Home</a><a href="/pages/about/index.html">About</a><a href="/pages/home/index.html#ritual-directory">Explore Rituals</a></nav>
      <a class="button button-primary guide-start-button" href="${guide.simulation}">Start Simulation</a>
    </header>
    <main class="paged-guide-main">
      <nav class="guide-breadcrumb" aria-label="Breadcrumb"><a href="/pages/home/index.html">Home</a><span aria-hidden="true">›</span><a href="/pages/home/index.html#ritual-directory">Explore Rituals</a><span aria-hidden="true">›</span><span aria-current="page">${escapeHtml(guide.label)}</span></nav>
      <section class="paged-guide-heading" aria-labelledby="guide-page-title">
        <div class="guide-title-copy"><p class="guide-eyebrow">${escapeHtml(guide.label)} · ${escapeHtml(guide.locality)} · ${escapeHtml(page.section)}</p><h1 id="guide-page-title">${escapeHtml(page.title)}</h1><p>${escapeHtml(page.intro)}</p></div>
        <figure class="guide-banner">${banner}<figcaption>${escapeHtml(guide.bannerAlt)}</figcaption></figure>
        <span class="page-counter">${pageIndex + 1} / ${guide.pages.length}</span>
      </section>
      <nav class="guide-tabs" aria-label="${escapeHtml(guide.label)} guide pages">${tabLinks}</nav>
      <section class="paged-guide-content" aria-label="${escapeHtml(page.section)}">${renderContent(page)}</section>
      <nav class="guide-page-controls" aria-label="Guide page navigation">
        ${previous ? `<a class="button button-secondary" href="${pageUrl(previous.id)}">← ${escapeHtml(previous.section)}</a>` : `<span></span>`}
        <span class="page-status">${escapeHtml(guide.label)} · Page ${pageIndex + 1} of ${guide.pages.length}</span>
        ${next ? `<a class="button button-primary" href="${pageUrl(next.id)}">${escapeHtml(next.section)} →</a>` : `<a class="button button-primary" href="${guide.simulation}">Start Simulation →</a>`}
      </nav>
    </main>
    <footer class="paged-guide-footer"><div><span>Related guides</span><nav class="related-guides" aria-label="Other ritual guides">${otherGuides}</nav></div><a href="/pages/home/index.html">Return to Explore Rituals</a></footer>`;
}
