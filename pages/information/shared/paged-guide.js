import oranModel from "../../../simulation/knowledge/gawai-oran.json" with { type: "json" };
import panggahModel from "../../../simulation/knowledge/gawai-panggah.json" with { type: "json" };
import papauModel from "../../../simulation/knowledge/gawai-papau.json" with { type: "json" };
import serianModel from "../../../simulation/knowledge/gawai-mparing-sawa.json" with { type: "json" };

// The Bau interview documents the locality. Neither sequence has a named narrator.
const singaiInterview = {
  image: "/images/bau/bauInterview.png",
  alt: "Interview participants standing together in Kampung Barieng, Singai, Bau",
  profile: {
    role: "Field interview",
    name: "Encik Rayer Anak Dogep",
    description: "As Ketua Adat of Singai, Bau, he carries on a family tradition spanning five generations. His interest in Adat Bidayuh began in childhood in 1971. He has taken part in Adat Gawai since 2011."
  }
};

function sourcePage(model, { intro, image, alt, profile, references }) {
  return {
    id: "sources", section: "Sources", type: "sources", title: "Sources & contributors",
    intro, image, alt, profile, references, attribution: model.sourceAttribution
  };
}

const oranDetails = new Map([
  ...oranModel.items.map((item) => [item.id, item]),
  ...oranModel.interactables.map((item) => [item.id, item]),
  ...oranModel.foodPreparations.map((item) => [item.id, item])
]);

const oranSequence = [
  "Before clearing the forest, families honour Ieng Sumuk Ieng Babai and seek blessings for their paddy. A major Gawia is planned for the end of this farming year.",
  "During Ngawah, look for a dead snake and listen for a Griak bird. Report either bad omen to the elder. Reassessment is a learning activity in the simulation.",
  "Explore the Bori Oran, the log path, carved figures, Sanar and the site of the Bawar (Sanggar).",
  "Wrap cooked rice and prepare Purut, Pogang and Sukoi. An optional lesson shows how to tie unpeeled Pogang and peeled Purut together with Manah leaves to form Skuud.",
  "Gather four types of food and confirm the hen and boar with the villagers.",
  "Meet the Gawia Elders and learn the roles of the Pinyimong and Dayung Boris.",
  "The authorised elders build the Bawar, also called the Sanggar. They erect two Tajur poles beside this square, three-tier offering platform.",
  "Families receive portions from the morning sacrifice as offerings for a good paddy harvest.",
  "As the Dayung Boris sing from their swing, elders in white headgear prepare the Sadis and carry Juah baskets.",
  "The elders place the Sadis on the Bawar (Sanggar). An elder uses a live hen to bless the Sadis, then the people and finally himself.",
  "Look for the hanging Taya and the Sadis on the floor of the Bawar. The Taya recalls the descent of Ngoma and Gonuot.",
  "The Pinyigar leads with Sadis at his left hip and Birarang bells in his right hand. The Pinyimong follows with the Sanang, ahead of the Dayung Boris.",
  "The performers dance Nyigar and Ngirindang. After four full rounds the Pinyigar makes the ceremonial call and presents the offering on the Bawar.",
  "Following the communal feast, elders prepare Ajang from the offerings. Each participant gives one gift and receives one in exchange.",
  "The community clears the Bori Oran. The Pinyigar establishes the Pakuob. No one may leave the Kupuo for four days, counting Gawia day as day one."
].map((description, index) => [
  oranModel.stages.find(stage => stage.scene === index + 1).title, description
]);

const papauSequence = [...papauModel.stages, papauModel.parallel]
  .filter(stage => stage.scene && stage.id !== "farming-resumed")
  .sort((a, b) => a.scene - b.scene)
  .map(stage => [stage.title, stage.summary]);

const panggahSequence = panggahModel.stages
  .filter(stage => stage.scene)
  .map(stage => [stage.title, stage.summary]);

const serianSequence = serianModel.stages.filter((stage) => stage.scenes.length).map((stage) => [stage.title, stage.guideSummary]);

const oranQuantities = {
  "cooked-rice": "Unspecified", purut: "Several containers", pogang: "At least one container",
  sukoi: "At least one container", "live-chicken": "One or more hens", boar: "One boar"
};
const oranRequiredMaterials = oranModel.requiredItemIds.map((id) => {
  const item = oranDetails.get(id);
  return { name: item.name, description: item.description, required: true, quantity: oranQuantities[id], unit: "" };
});
const oranFoodMaterials = oranModel.foodPreparations.map((item) => ({
  name: item.name,
  description: item.description,
  required: false,
  quantity: "Preparation station",
  unit: ""
}));

const papauMaterials = papauModel.materials;

const panggahMaterials = panggahModel.materials.map((item) => ({
  name: item.name,
  description: item.description,
  quantity: "Not specified",
  unit: ""
}));

const serianMaterials = serianModel.sajen.map((item) => ({
  name: item.name,
  description: item.description,
  quantity: String(item.quantity),
  unit: item.unit
}));

const guides = {
  oran: {
    label: "Gawia Poris Oran",
    locality: "Singai, Bau, Sarawak",
    simulation: "/simulation/ui/oran/index.html",
    banner: "/images/bau/gawiaporisoran.png",
    bannerAlt: "Gawia Poris Oran ritual image from Singai, Bau, supplied for the project.",
    pages: [
      {
        id: "overview", section: "Overview", title: "Before the land is cleared",
        intro: "Gawia Poris Oran is the first Gawia of the farming year as revealed by Saya.",
        type: "overview", highlightTitle: "Purpose and timing",
        highlight: "When families plan a large Gawia festival for the end of the farming year, they hold this ceremony before clearing their land. They make offerings to the ancestral spirits, Ieng Sumuk Ieng Babai, and ask for a plentiful harvest of podi (paddy).",
        facts: [["Locality", "Singai, Bau, Sarawak."], ["First activity", "Ngawah observes the intended planting area before clearing."], ["Learning path", "Read the full sequence and six required gameplay items on the next pages."]]
      },
      sourcePage(oranModel, {
        ...singaiInterview,
        intro: "Gawia Poris Oran opens the farming year in Singai. Families pass down customs that connect rice cultivation with the land and their ancestors. Oral tradition links the origins of Adat Bidayuh to Bitang Sikora.",
        references: [
          {
            title: "A Dayak Bidayuh Community: Rituals, Ceremonies & Festivals",
            citation: "Patrick Rigep Nuek (2002). Published by Patrick Rigep Nuek in Kuching, Sarawak, Malaysia."
          }
        ]
      }),
      { id: "sequence", section: "Sequence", title: "From Ngawah to Poris", intro: "The full ritual order is presented below. The offering stage is described without graphic depiction.", type: "steps", items: oranSequence },
      { id: "materials", section: "Materials", title: "Required items and food stations", intro: "Prepare the four foods and confirm both animals with the villagers.", type: "materials", items: [...oranRequiredMaterials, ...oranFoodMaterials], note: "Skuud is an optional combination exercise after the four food stations." }
    ]
  },
  papau: {
    label: papauModel.name,
    locality: papauModel.location,
    simulation: "/simulation/ui/papau/index.html",
    banner: "/images/bau/gawiapapau.png",
    bannerAlt: "Gawia Papau ritual image from Singai, Bau, supplied for the project.",
    pages: [
      {
        id: "overview", section: "Overview", title: papauModel.overview.title,
        intro: papauModel.overview.intro,
        type: "overview", highlightTitle: papauModel.overview.highlightTitle,
        highlight: papauModel.overview.highlight,
        facts: papauModel.overview.facts
      },
      sourcePage(papauModel, {
        ...singaiInterview,
        intro: "Gawia Papau follows land clearing in Singai. Families pass down knowledge about rice cultivation, the land and spiritual life. Oral tradition links the origins of Adat Bidayuh to Bitang Sikora."
      }),
      { id: "sequence", section: "Sequence", title: "The ceremony and Poris", intro: `Follow 22 scenes from the longhouse to the agricultural clearings. Scene 21 shows two possible outcomes of the four days of Poris.`, type: "steps", items: papauSequence },
      { id: "materials", section: "Materials", title: "Items used in Gawia Papau", intro: "Some items have no quantity listed because the project notes do not say how much is needed.", type: "materials", items: papauMaterials, note: "The Sadis baskets and the Jumuo Simongi have separate roles in the ceremonial sequence." }
    ]
  },
  padawan: {
    label: "Gawai Panggah",
    locality: "Kampung Annah Rais, Padawan",
    simulation: "/simulation/ui/padawan/index.html",
    banner: "/images/padawan/gawaipanggah.png",
    bannerAlt: "Gawai Panggah ritual image from Kampung Annah Rais, Padawan, supplied for the project.",
    pages: [
      {
        id: "overview", section: "Overview", title: "The Guardians of Annah Rais",
        intro: "In this historical reconstruction, a young villager in Kampung Annah Rais helps prepare for Gawai Panggah in 1990.",
        type: "overview", highlightTitle: "Purpose and setting",
        highlight: "The village sought protection, a good harvest and safety from misfortune. The ceremony required qualified Dukun and a five-year interval. It took place in July or August after the last paddy was gone.",
        facts: [["Prepare", "Community members prepare the named ritual materials."], ["Gather", "The Dukun travel to Guna and return to Panggah."], ["Observe", "The main ceremony is followed by Perih and later observances."]]
      },
      sourcePage(panggahModel, {
        intro: "The people of Kampung Annah Rais gathered for Gawai Panggah to ask for protection for their village. Two community members helped us understand this tradition.",
        image: "/images/padawan/padawan.png",
        alt: "Participants gathered around a table for the Padawan project discussion"
      }),
      { id: "sequence", section: "Sequence", title: "From the longhouse to Nyaruok", intro: "Follow nineteen scenes of preparation, offering and execution, ending with a reflection on 1990.", type: "steps", items: panggahSequence },
      { id: "materials", section: "Materials", title: "Materials used in Gawai Panggah", intro: "Villagers prepared twelve kinds of materials. The project notes do not say how much of each was needed.", type: "materials", items: panggahMaterials, note: "In Annah Rais tradition, elders describe white padi (paddy) as sejuk (cold) and Gawai Panggah as panas (hot)." }
    ]
  },
  serian: {
    label: serianModel.name,
    locality: "Kampung Pichin, Serian",
    simulation: "/simulation/ui/serian/index.html",
    banner: "/images/serian/gawaimparingsawa.png",
    bannerAlt: "Gawai Mparing Sawa ritual image from Kampung Pichin, Serian, supplied for the project.",
    pages: [
      {
        id: "overview", section: "Overview", title: serianModel.overview.title,
        intro: serianModel.overview.intro,
        type: "overview", highlightTitle: serianModel.overview.highlightTitle,
        highlight: serianModel.overview.highlight,
        facts: serianModel.overview.facts
      },
      sourcePage(serianModel, {
        intro: `This guide draws on stories people told about Gawai Mparing Sawa and research by ${serianModel.sourceAttribution.mainResource}.`,
        image: "/images/majlis%20adat%20istiadat/majlis%20adat%20istiadat%20sarawak.png",
        alt: "A project discussion among displays of traditional instruments and photographs at Majlis Adat Istiadat Sarawak"
      }),
      { id: "sequence", section: "Sequence", title: "From the family mat to the Sanggar", intro: `${serianModel.simulationRepresentation.note} ${serianModel.simulationRepresentation.timingNote}`, type: "steps", items: serianSequence },
      { id: "materials", section: "Offerings", title: "Biji Padi and the eleven Sajen", intro: serianModel.simulationRepresentation.offeringParticipationNote, type: "materials-table", items: serianMaterials, note: "A Julang is a brass tray. A Tampi is a woven winnowing tray. Biji Padi are paddy seeds. Beras is uncooked rice listed separately among the Sajen." }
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
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function renderOverview(current) {
    return `<div class="paged-guide-overview">
      <article class="overview-highlight"><h2>${escapeHtml(current.highlightTitle)}</h2><p>${escapeHtml(current.highlight)}</p></article>
      <div class="overview-facts">${current.facts.map(([title, text]) => `<div class="overview-fact"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div>`).join("")}</div>
      <div class="paged-guide-actions">
        <a class="button button-primary" href="${guide.simulation}">Start simulation</a>
        <a class="button button-secondary" href="${pageUrl("sequence")}">Sequence &amp; Materials</a>
        <a class="button button-secondary" href="${pageUrl("sources")}">Source</a>
      </div>
    </div>`;
  }

  function renderSources(current) {
    const { contributors, contributorNote } = current.attribution;
    const people = current.profile ? [current.profile, ...contributors] : contributors;
    return `<div class="source-layout">
      <div class="source-people">${people.map(({ role, name, description }) => `
        <article class="paged-guide-card">
          <span class="card-index">${escapeHtml(role)}</span>
          <h2>${escapeHtml(name)}</h2>
          <p>${escapeHtml(description)}</p>
        </article>`).join("")}
      </div>
      ${contributorNote ? `<p class="source-note">${escapeHtml(contributorNote)}</p>` : ""}
      ${renderReferences(current.references)}
    </div>`;
  }

  function renderReferences(references) {
    if (!references?.length) return "";
    return `<section class="source-reading" aria-labelledby="published-title">
        <h2 id="published-title">Published ${references.length === 1 ? "reference" : "references"}</h2>
        ${references.map(({ title, url, citation, scope }) => `
          <article>
            <h3>${url
              ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)} <span aria-hidden="true">↗</span></a>`
              : escapeHtml(title)}</h3>
            <p class="source-citation">${escapeHtml(citation)}</p>
            ${scope ? `<p>${escapeHtml(scope)}</p>` : ""}
          </article>`).join("")}
      </section>`;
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
    return `<div class="offerings-table-wrap"><table class="offerings-table"><thead><tr><th scope="col">Sajen item</th><th scope="col">Quantity</th><th scope="col">Unit</th><th scope="col">Description</th></tr></thead><tbody>${current.items.map((item) => `<tr><th scope="row">${escapeHtml(item.name)}</th><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(item.description)}</td></tr>`).join("")}</tbody></table>${current.note ? `<aside class="paged-guide-note">${escapeHtml(current.note)}</aside>` : ""}</div>`;
  }

  function renderContent(current) {
    if (current.type === "overview") return renderOverview(current);
    if (current.type === "sources") return renderSources(current);
    if (current.type === "materials-table") return renderMaterialsTable(current);
    if (current.type === "materials") return renderMaterials(current);
    return renderCards(current);
  }

  const previous = guide.pages[pageIndex - 1];
  const next = guide.pages[pageIndex + 1];
  const isOverview = page.id === "overview";
  const banner = isOverview ? "/images/site/backdrop.png" : guide.banner;
  const bannerAlt = isOverview ? "" : guide.bannerAlt;

  document.title = `${guide.label} · ${page.section} — Adat Gawai Bidayuh`;
  document.body.dataset.page = page.id;
  root.innerHTML = `<main class="paged-guide-main">
      <header class="paged-guide-heading">
        <div class="guide-meta">
          <a class="guide-home-link" href="/pages/home/index.html" aria-label="Back to Explore rituals" title="Explore rituals">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
          </a>
          <p class="guide-eyebrow">${escapeHtml(guide.label)} · ${escapeHtml(guide.locality)}</p>
          <span class="page-counter">${pageIndex + 1} / ${guide.pages.length}</span>
        </div>
        <h1 id="guide-page-title">${escapeHtml(page.title)}</h1>
        ${isOverview ? "" : `<p class="guide-intro">${escapeHtml(page.intro)}</p>`}
      </header>
      <section class="paged-guide-content" aria-label="${escapeHtml(page.section)}">${renderContent(page)}</section>
      ${isOverview ? "" : `<nav class="guide-page-controls" aria-label="Guide page navigation">
        <a class="button button-secondary" href="${pageUrl(previous.id)}">← ${escapeHtml(previous.section)}</a>
        <span class="page-status">${escapeHtml(guide.label)} · Page ${pageIndex + 1} of ${guide.pages.length}</span>
        ${next ? `<a class="button button-primary" href="${pageUrl(next.id)}">${escapeHtml(next.section)} →</a>` : `<a class="button button-primary" href="${guide.simulation}">Start Simulation →</a>`}
      </nav>`}
    </main>
    ${page.type === "sources" ? `
      <figure class="guide-banner source-figure">
        <img src="${escapeHtml(page.image)}" alt="${escapeHtml(page.alt)}">
        <figcaption>${escapeHtml(page.attribution.mainResource)}</figcaption>
      </figure>` : `
      <div class="guide-banner"><img src="${escapeHtml(banner)}" alt="${escapeHtml(bannerAlt)}"></div>`}`;
}
