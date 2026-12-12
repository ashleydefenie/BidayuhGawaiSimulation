# Chapter 4: Results and Discussion

> **Report note:** This draft follows the supplied CSP650 guidance and the current repository implementation. Replace the screenshot prompts with captures from the running system, use the exact research-objective wording from Chapter 1 when discussing objective alignment, and merge the cited source into the thesis reference list. The lecture-slide acknowledgment to PM Dr Norizan is not presented as a system result.

## Table of Contents

- 4.1 Introduction
- 4.2 System Overview
- 4.3 Knowledge-Based Representation of the Four Gawai Celebrations
  - 4.3.1 Gawia Poris Oran
  - 4.3.2 Gawia Papau
  - 4.3.3 Gawai Panggah
  - 4.3.4 Gawai Mparing Sawa
- 4.4 Finite State Machine (FSM)
- 4.5 Rule-Based Validation
- 4.6 Three-Dimensional Modelling with Three.js
- 4.7 User Interfaces and Functional Results
  - 4.7.1 Landing and Place Selection
  - 4.7.2 Bau and Gawia Information Pages
  - 4.7.3 Page-by-Page Reading Guides
  - 4.7.4 Simulation Interfaces
- 4.8 Automated Evaluation Results
- 4.9 Discussion
- 4.10 Chapter Summary
- Screenshot and Code Capture Checklist
- References cited in this chapter

## 4.1 Introduction

This chapter presents the implementation results for the Adat Gawai Bidayuh system. It explains how cultural information is represented as a knowledge base, how finite state machines (FSMs) manage the ritual journeys, how rule-based logic responds to user actions, and how Three.js is used to construct the three-dimensional scenes. The chapter then describes the information pages and simulation interfaces before reporting the results of the project's automated evaluation script.

The system contains learning material and interactive experiences for four celebrations: Gawia Poris Oran and Gawia Papau in Bau, Gawai Panggah in Padawan, and Gawai Mparing Sawa in Serian. Users can read information without entering a simulation. The Padawan and Serian guides divide their overview, knowledge sources, ritual sequence, and materials or offerings into separate page-by-page screens. The Bau, Oran and Papau information pages use topic navigation within longer reading pages.

The results in this chapter describe implemented features and automated checks. They do not by themselves demonstrate improved learning, usability, or cultural accuracy. Those outcomes require evaluation with users and Bidayuh cultural knowledge holders.

## 4.2 System Overview

The system combines cultural information pages, four simulation experiences, structured knowledge records, rule functions, FSM journey logic, and Three.js scenes. The landing page introduces the project. The place-selection page provides entry points to Bau, Padawan and Serian, offers reading guides, and asks the user to log in with a player name before starting a simulation. The Bau page links to Gawia Poris Oran and Gawia Papau information and simulations. Padawan and Serian each have a separate reading guide and simulation.

The main cultural data resource named in the system is Majlis Adat Istiadat Sarawak. The guides also identify the people who shared ritual knowledge for the relevant account: Mr Joda and Mr Abraham Bowi for Gawai Panggah, and Madam Marteena Joe and Dr Chali Ungang for Gawai Mparing Sawa. The system presents this attribution alongside its reading content so a user can learn without playing.

The system separates three technical responsibilities. The knowledge-based representation stores ritual stages, descriptions, materials, glossary terms and other domain records. Rule-based functions check conditions and decide whether an action is accepted. FSMs track the current stage and control valid transitions. Three.js scenes provide places and objects through which users encounter the information.

**[Insert Figure 4.1 here: a project architecture diagram showing cultural knowledge records → rule checks and FSM transitions → Three.js scene interactions → interface feedback.]**

*Figure 4.1. Main information and interaction flow in the Adat Gawai Bidayuh system.*

## 4.3 Knowledge-Based Representation of the Four Gawai Celebrations

In this project, “knowledge-based” refers to structured cultural facts and journey data that the system can display and use. It is not a machine-learning model. Depending on the celebration, these records are stored in JSON files or JavaScript modules. The system uses the records to present stages, ritual explanations, named materials and constraints in the interface.

### 4.3.1 Gawia Poris Oran

The Gawia Poris Oran knowledge model is stored in `simulation/knowledge/gawai-oran.json` and validated against its JSON Schema. It contains 20 ordered journey states, 15 storyboard-scene references, 26 item records, six required collection items and four food-preparation stations. A stage can identify its objective, required interaction targets and next stage. The separate target records supply names and explanations for items and interactable objects.

The evaluation script checks that each stage reference resolves to a known target or next stage and that all 15 storyboard scenes are represented. It also confirms that the configured six-item collection passes its valid offering check and that a collection missing an item is rejected.

**[Insert Figure 4.2 here: a readable extract from `simulation/knowledge/gawai-oran.json` showing one stage's `id`, `title`, `objective`, `requiredTargets` and `next` fields.]**

*Figure 4.2. Example of a Gawia Poris Oran stage represented as structured knowledge.*

### 4.3.2 Gawia Papau

Gawia Papau's journey information is represented by `PAPAU_STAGES` and `PAPAU_OUTCOMES` in `simulation/fsm/papau-journey.js`. The module defines ten stages and two selectable outcomes. Stage records include descriptive text and the location the player must visit. The final stage requires an outcome choice. This keeps Papau's journey data with its FSM module rather than in a separate Papau JSON knowledge file.

**[Insert Figure 4.3 here: a short extract from `simulation/fsm/papau-journey.js` showing one stage with its location and the two `PAPAU_OUTCOMES` entries.]**

*Figure 4.3. Gawia Papau journey stages and outcome records.*

### 4.3.3 Gawai Panggah

The Gawai Panggah knowledge model is stored in `simulation/knowledge/gawai-panggah.json`. It contains ten stages, 12 ritual materials, two music cues, four traditional-belief records, four Dukun Pantang rules and ten glossary terms. The model records the readiness conditions, including the allowed months, five-year interval, absence of padi, and availability of qualified Dukun. The two music cues are stored separately from the 12 offering materials.

The stage data identifies Panggah as the Baruk location. In the simulation, the player enters the Baruk for the Panggah stage and observes a non-graphic ceremony transition around the central Sanggar. The knowledge model supplies the stage text and targets; scene code supplies the walkable Baruk and its objects.

**[Insert Figure 4.4 here: an extract from `simulation/knowledge/gawai-panggah.json` showing the readiness data, Panggah stage and material or belief records.]**

*Figure 4.4. Gawai Panggah timing, stage and cultural information records.*

### 4.3.4 Gawai Mparing Sawa

Gawai Mparing Sawa information is represented across `SERIAN_STAGES` in `simulation/fsm/serian-journey.js`, the `CULTURE` records in `simulation/ui/serian/app.js`, and the offering and glossary records in `simulation/rules/serian-rules.js`. These modules describe ten journey stages, six editable household spaces, eleven Sajen records with required quantities and units, presence checks for the Julang and padi, and ten glossary terms.

The system requires unanimous agreement from all six household representatives. For the offering task, one household's complete Julang, padi and Sajen set represents all six households in the simulation. This is stated in the interface; it is a modelling choice for this experience rather than a claim that every household's real-world offerings are identical.

**[Insert Figure 4.5 here: a short extract from `simulation/fsm/serian-journey.js` showing the stage records, paired with a small extract from `simulation/rules/serian-rules.js` showing a Sajen quantity and unit.]**

*Figure 4.5. Gawai Mparing Sawa journey and offering knowledge records.*

## 4.4 Finite State Machine (FSM)

A finite state machine represents a process as a finite set of states and rules for moving between them. In this system, the active state represents the current ritual stage. A user action is checked against the current stage and its completion conditions. If the action is valid, the FSM updates the journey state; if it is invalid, the journey remains at the current state and the interface can show a reason.

The four journeys use different FSM implementations to match their requirements:

- **Gawia Poris Oran:** `simulation/fsm/oran-fsm.js` uses the stages in the Oran knowledge model. A transition can depend on inspected targets, collection items, food-preparation steps, performance rounds, events or recorded exchanges.
- **Gawia Papau:** `simulation/fsm/papau-journey.js` tracks a stage index, location visits and readiness. The user must visit the active stage's location before advancing and must select a defined outcome at the final stage.
- **Gawai Panggah:** `simulation/fsm/padawan-journey.js` follows the ten Panggah stages. Transition conditions include inspecting all preparation materials, completing the procession and ceremony observations, completing four Perih days, and completing later Biya, Pak Biya and Nyaruok activities.
- **Gawai Mparing Sawa:** `simulation/fsm/serian-journey.js` tracks ten stages, agreement votes, offering state, completed stages and Sanggar inspection. The journey blocks progression while household agreement is incomplete or objected, until offerings are verified, or until the Sanggar is inspected at its stage.

The FSM gives each experience an explicit order and makes stage progress visible to the interface. It also provides a place to reject an out-of-order action rather than silently advancing the ritual sequence.

**[Insert Figure 4.6 here: four compact code extracts, one from each journey module, showing a transition guard or completion condition. Use Courier New and keep each extract readable.]**

*Figure 4.6. Stage-transition conditions in the four ritual journeys.*

## 4.5 Rule-Based Validation

Rule-based validation applies explicit conditions to current data or a user action. It differs from the knowledge records: the knowledge records describe the ritual and its stages, while the rules determine whether an action satisfies a configured condition. These are deterministic software rules; they do not predict outcomes using machine learning.

### Gawia Poris Oran

`validateOfferingSet` in `simulation/rules/oran-rules.js` checks selected item identifiers against the configured required set. It can report unknown, incorrect or missing items. Other Oran constraints represent the non-graphic offering treatment, the four dance rounds and the four-day Poris restriction. The evaluation script directly checks the valid six-item set and a missing-item case; it does not report separate automated cases for every offering error category.

### Gawia Papau

Papau's journey logic requires the player to visit the location for the active stage. It prevents an unknown outcome and requires one of the two configured outcomes at the closing stage. These guards connect stage order, location and outcome selection. The current automated evaluation script does not include a Papau journey result.

### Gawai Panggah

`validatePanggahReadiness` in `simulation/rules/padawan-rules.js` checks the allowed month, whether padi is absent, the interval since the previous ceremony and whether a qualified Dukun is available. It returns check results and reasons. Movement rules constrain the procession and Perih areas, then permit movement again at Biya. Additional functions represent Dukun Pantang and visitor, village, household and river restrictions during Perih.

The evaluation script confirms that one valid readiness case is accepted and four invalid cases—wrong month, padi present, too-short interval and no qualified Dukun—are blocked. It also checks selected movement and Pantang restrictions and the lifting of Perih restrictions at Biya.

**[Insert Figure 4.7 here: the four readiness checks and returned result from `simulation/rules/padawan-rules.js`. Show one accepted and one blocked example if space permits.]**

*Figure 4.7. Gawai Panggah readiness validation and user-facing reasons.*

### Gawai Mparing Sawa

`agreementStatusFor` and `recordAgreementVote` in `simulation/rules/serian-rules.js` require an answer from each of the six modeled household representatives. Agreement is reached only if every vote is “agree”; one objection prevents the ceremony from proceeding. `validateJulang` checks for the Julang and padi and compares each Sajen amount with its configured quantity. The journey permits offering edits only in preparation, requires verification before continuing, and requires Sanggar inspection at the appropriate stage. The current automated evaluation script does not include a Mparing Sawa rule-evaluation result.

**[Insert Figure 4.8 here: `agreementStatusFor` and a small part of `validateJulang` in `simulation/rules/serian-rules.js`, showing unanimity and exact-quantity checks.]**

*Figure 4.8. Household agreement and offering checks in Gawai Mparing Sawa.*

**[Insert Figure 4.9 here: `validateOfferingSet` in `simulation/rules/oran-rules.js`, showing required, missing and unknown item handling.]**

*Figure 4.9. Rule-based offering validation in Gawia Poris Oran.*

**[Insert Figure 4.10 here: the location guard and final outcome guard in `simulation/fsm/papau-journey.js`.]**

*Figure 4.10. Location and outcome conditions in the Gawia Papau journey.*

## 4.6 Three-Dimensional Modelling with Three.js

Three.js renders the simulation environments in the browser. Each scene module sets up a scene, a perspective camera, lighting, materials, objects and a render loop. The asset manager loads local GLB or glTF assets; other models and repeated objects are created or positioned in code. The scenes combine those models with player movement, camera direction and proximity-based interactions so that approaching a labelled object can reveal its name or cultural explanation.

The four scene modules provide different settings:

| Celebration | Three-dimensional environment represented in the system |
|---|---|
| Gawia Poris Oran | The Bau scene includes a village clearing, houses, Bori Oran, offering structures, food-preparation stations, collection objects and selected character animations. |
| Gawia Papau | The Papau scene includes a Gawia hut, forested terrain, two illustrative clearings, offering objects, procession characters and a Pakuob barrier linked to journey progress. |
| Gawai Panggah | The Padawan scene places a larger Baruk at a defined point in the longhouse courtyard. The player can enter a raised interior with a floor, walls, roof, lighting and collision boundaries. |
| Gawai Mparing Sawa | The Serian scene models longhouse and household areas, a Tanju Gawai, Julang and Sajen objects, performers, a Sanggar and procession activity. |

The Gawai Panggah Baruk interior includes a procedural Sanggar placed at its centre. The model uses a bamboo frame, hanging greenery, yellow cloth and woven-basket details based on the reference image supplied for the project. The player can enter the Baruk during the Panggah stage and encounter the Sanggar there. `createRitualSanggar` in `simulation/objects/sanggar-model.js` constructs the model, while the Padawan scene creates the interior and places its interactable objects.

**[Insert Figure 4.11 here: a code extract from a scene module showing Three.js scene, renderer, camera or asset setup.]**

*Figure 4.11. Three.js scene initialization and asset integration.*

**[Insert Figure 4.12 here: `createBarukInterior` or the Baruk placement code in `simulation/scene/padawan-scene.js`, together with a browser capture of the Baruk interior and central Sanggar.]**

*Figure 4.12. Walkable Baruk interior with the Sanggar at its centre.*

## 4.7 User Interfaces and Functional Results

Present interface screenshots in the order a user encounters them. Introduce each figure in the text, give it a caption and explain what it allows the user to do. The redesigned non-simulation pages use a consistent dark, red and gold Bidayuh-inspired colour palette, left-aligned page structure, clear page navigation, and card-based information sections. The simulation pages are separate interactive experiences and are not included in this visual redesign.

### 4.7.1 Landing and Place Selection

The landing page introduces the experience and identifies Majlis Adat Istiadat Sarawak as the main cultural data resource. Its footer also credits UiTM Cawangan Sarawak, Kota Samarahan 2. The place-selection page lets a user choose Bau, Padawan or Serian, read a guide, and sign in with a player name before continuing. The place cards distinguish the available experiences and keep the reading-guide links separate from simulation entry.

**[Insert Figure 4.13: redesigned landing page, showing the project title, introduction and start action.]**

*Figure 4.13. Landing page for the Adat Gawai Bidayuh system.*

**[Insert Figure 4.14: redesigned place-selection page, showing the three locations, guide links, login control and resource footer.]**

*Figure 4.14. Place selection and player entry before a simulation.*

### 4.7.2 Bau and Gawia Information Pages

The Bau page uses tabs for the overview, origins and Gawia sections. It presents the field-interview information and offers access to Gawia Poris Oran and Gawia Papau learning content. The Oran and Papau information pages provide topic navigation for the overview, ceremony sequence, materials or food, and cultural terms. These pages are reading-oriented pages with in-page navigation; they are not the non-scrolling page-by-page format used for Padawan and Serian.

**[Insert Figure 4.15: Bau page showing its navigation tabs and field-interview section.]**

*Figure 4.15. Bau information page with overview, origins and Gawia sections.*

**[Insert Figure 4.16 as a two-panel figure: (A) Gawia Poris Oran information page and (B) Gawia Papau information page. Include their topic navigation and source attribution where displayed.]**

*Figure 4.16. Reading pages for the two Bau Gawia celebrations.*

### 4.7.3 Page-by-Page Reading Guides

The Padawan Gawai Panggah guide and Serian Gawai Mparing Sawa guide provide an alternative for users who prefer reading to playing. Each guide has four separate screens: overview, knowledge sources, full ritual sequence, and materials or offerings. The complete ritual sequence appears on one page, and the materials or offerings list appears on one page. Previous and next controls move between screens without turning the guide into one long scrolling article.

The Padawan source page credits Mr Joda, Ketua Kaum for Kampung Annah Rais, and Mr Abraham Bowi, son of the late Charles Bowi anak Mayot, writer of *The Cultures and Traditions of Biannah*. The Serian source page identifies Majlis Adat Istiadat Sarawak as the main cultural data resource, includes the supplied Majlis Adat Istiadat Sarawak photograph, and credits Madam Marteena Joe and Dr Chali Ungang for sharing ritual knowledge.

**[Insert Figure 4.17 as a four-panel figure: (A) Padawan overview, (B) Padawan source page, (C) complete Panggah sequence, and (D) complete materials list.]**

*Figure 4.17. Page-by-page Gawai Panggah reading guide.*

**[Insert Figure 4.18 as a four-panel figure: (A) Serian overview, (B) Serian source page with the Majlis Adat Istiadat Sarawak photograph, (C) complete Mparing Sawa sequence, and (D) complete offering list.]**

*Figure 4.18. Page-by-page Gawai Mparing Sawa reading guide.*

### 4.7.4 Simulation Interfaces

The four simulations present their journey stages through a stage title, an objective, contextual explanations and relevant interaction controls. The interfaces are linked to their corresponding knowledge, rules and FSMs. The screenshots below should show representative interactions and visible outcomes rather than duplicate every stage.

**[Insert Figure 4.19: Oran opening screen or stage objective.]**

*Figure 4.19. Gawia Poris Oran simulation entry and initial objective.*

**[Insert Figure 4.20: Oran item collection, food-preparation interaction or progress feedback.]**

*Figure 4.20. Example of staged interaction and progress feedback in the Oran journey.*

**[Insert Figure 4.21: Papau stage with a named destination or the final outcome selection.]**

*Figure 4.21. Location-based progression or outcome selection in Gawia Papau.*

**[Insert Figure 4.22: Panggah readiness screen showing the configured checks.]**

*Figure 4.22. Readiness information before the Gawai Panggah journey begins.*

**[Insert Figure 4.23: Padawan longhouse courtyard and the Baruk at its designated position.]**

*Figure 4.23. Baruk placement in the Padawan longhouse courtyard scene.*

**[Insert Figure 4.24: first-person view inside the Baruk with the central Sanggar visible.]**

*Figure 4.24. Enterable Baruk interior and central Sanggar during the Panggah stage.*

**[Insert Figure 4.25 as a two-panel figure: (A) Serian household agreement and (B) the Sajen checklist showing configured quantities and units.]**

*Figure 4.25. Household agreement and representative offering checklist in Mparing Sawa.*

## 4.8 Automated Evaluation Results

The project evaluation script (`node simulation/evaluation/evaluate.js`, also exposed by `npm run evaluate`) completed with a `PASS` result during preparation of this report. It performs JSON Schema and logic-integrity checks for Gawia Poris Oran and Gawai Panggah. It does not provide equivalent automated journey results for Gawia Papau or Gawai Mparing Sawa, and it is not a participant usability study or cultural-expert review.

**Table 4.1. Output from the project's automated evaluation script.**

| Evaluation measure | Result |
|---|---:|
| Automated checks | PASS |
| Oran and Panggah JSON Schema validation | PASS |
| Gawia Poris Oran FSM states / storyboard scenes | 20 / 15 |
| Oran modeled item records / required collection items / food stations | 26 / 6 / 4 |
| Oran stage-target references checked | 34; all references valid |
| Gawai Panggah stages and reference integrity | 10 stages; PASS |
| Panggah materials / music cues / beliefs / Pantang rules / glossary | 12 / 2 / 4 / 4 / 10 |
| Panggah readiness cases | One valid case accepted; four invalid cases blocked |
| Scripted Panggah journey | Reached `complete` |
| `validateOfferingSet` benchmark | 10,000 calls; 5.769 ms total; 0.000577 ms average in this run |
| Review by Bidayuh cultural knowledge holders | Pending |

The Oran checks confirmed that the configured stage targets and next-stage references resolve and that the scripted valid and missing-item collection cases produce the expected result. For Panggah, the evaluation checked stage references, separation of the two music cues from the 12 materials, readiness conditions, selected movement and Pantang rules, Perih restrictions and a scripted journey through Nyaruok to completion.

The benchmark measures only `validateOfferingSet` in the Node.js evaluation process. The measured time can vary by machine and run; it is not a browser response-time, rendering, loading-speed or usability result. The automated evaluation does not report equivalent Papau or Mparing Sawa journey checks. The project also has no reported participant evaluation or completed cultural-expert validation at this stage.

The production build completed successfully. Vite reported the Three.js vendor chunk at 590.35 kB minified and 150.85 kB after gzip, and emitted a chunk-size warning because the minified chunk exceeds 500 kB. This is a bundle-size result, not a measurement of browser download time or rendering performance.

**[Optional Figure 4.26: a cropped terminal capture of the evaluation summary. Include only the PASS status, structural counts and journey completion; do not paste the full JSON output.]**

## 4.9 Discussion

The implementation combines knowledge records, explicit rules, FSM progression and three-dimensional scenes across four celebrations. This structure allows the interface to explain the active stage while the journey logic checks whether the conditions to proceed have been met. The automated results support internal consistency for the Oran and Panggah models, including successful completion of the scripted Panggah journey. They do not establish the same level of evaluated reliability for Papau or Mparing Sawa, because those journeys are not covered by the reported evaluation script.

The reading guides complement the simulations by presenting ritual explanations, source information, sequence and materials to users who do not want to play. The separate Padawan and Serian pages keep those topics distinct and make the sequence and materials available as complete sections. The updated non-simulation pages also use a consistent red, gold and dark palette with clearer navigation and information cards. These are implementation outcomes; their usability still needs user feedback.

The Three.js scenes give the four journeys a spatial setting: Oran uses a village and preparation area, Papau uses a Gawia hut and illustrative clearings, Panggah places an enterable Baruk and Sanggar in the longhouse environment, and Mparing Sawa uses longhouse spaces and offering objects. The Baruk interior and Sanggar help place the Panggah ceremony stage inside its specified location. Scene detail should be reviewed by cultural knowledge holders because a visual model can imply detail that is not present in the source account.

Mortara et al. (2014) review the use of serious games for cultural-heritage learning and discuss the importance of an appropriate game environment and interaction approach. The present system shares that design concern by connecting ritual stages to place-based scenes, object interactions and explanatory text. The comparison is conceptual only: this project has not measured whether the scenes improve learning or retention, so no learning-effectiveness claim can be made from the current evaluation results.

The three reporting areas should be aligned with the approved Chapter 1 objectives. For an objective concerning cultural knowledge representation, the results are the four sets of stage, material, glossary and rule data described in Sections 4.3 and 4.5. For an objective concerning system development, the results are the linked reading pages, FSM-controlled journeys and Three.js scenes in Sections 4.4, 4.6 and 4.7. For an objective concerning evaluation, the evidence is the automated Oran and Panggah checks in Section 4.8; the evidence does not yet include usability testing or cultural-expert validation. Replace these descriptions with the exact objective wording used in Chapter 1 if it differs.

The main limitations are the uneven automated coverage across the four journeys, the absence of user evaluation, and cultural-expert review that remains pending. The benchmark is limited to one validation function in Node.js. Future evaluation should include Papau and Mparing Sawa logic checks, task-based usability sessions, performance measurements on target devices, and review by Bidayuh knowledge holders. Conclusions about educational value or cultural accuracy should be limited to evidence collected through those activities.

## 4.10 Chapter Summary

This chapter described the system's knowledge-based representation, FSMs, rule-based validation, Three.js environments and user interfaces for Gawia Poris Oran, Gawia Papau, Gawai Panggah and Gawai Mparing Sawa. It documented the reading pages for users who prefer not to play and the enterable Baruk interior with its central Sanggar. The automated evaluation passed its Oran and Panggah schema and logic checks, and the scripted Panggah journey reached completion. The current results do not provide equivalent automated coverage for Papau and Mparing Sawa, participant usability findings, or completed cultural-expert validation.

## Screenshot and Code Capture Checklist

For interface results, capture the running system at a readable desktop size and arrange screenshots in user-flow order. For coding results, follow the supplied CSP650 guidance: crop the important lines, place them in a text box using Courier New, identify the source file in the caption, and explain what the excerpt demonstrates. Keep explanatory text focused on the result instead of repeating every value already visible in a figure or table.

| Figure | Capture | What to explain |
|---|---|---|
| 4.1 | Architecture diagram | Relationship between cultural records, validation rules, FSM progression, scene interactions and interface feedback. Label it as the system design/architecture, not as an evaluation result. |
| 4.2 | `simulation/knowledge/gawai-oran.json` | How one stage identifies its objective, required targets and next stage. |
| 4.3 | `simulation/fsm/papau-journey.js` | How Papau stores stage locations and the two final outcomes in its journey module. |
| 4.4 | `simulation/knowledge/gawai-panggah.json` | How readiness, stage, material and belief data are represented; distinguish the two music cues from the offering materials. |
| 4.5 | `simulation/fsm/serian-journey.js` and `simulation/rules/serian-rules.js` | How the ten stages relate to Sajen requirements and units. |
| 4.6 | One transition guard from each of the four FSM modules | How the journeys prevent out-of-order progression and what conditions each checks. |
| 4.7 | `simulation/rules/padawan-rules.js` | The four Panggah readiness checks and the reasons shown when a check fails. |
| 4.8 | `simulation/rules/serian-rules.js` | Unanimous agreement and exact offering quantities; note the simulation's one-set representation. |
| 4.9 | `simulation/rules/oran-rules.js` | Required, missing and unknown item checks. |
| 4.10 | `simulation/fsm/papau-journey.js` | Location requirement and final outcome choice. |
| 4.11 | A scene module and `simulation/assets/game-asset-manager.js` | Renderer, camera, light and model loading; connect the code to an actual scene screenshot. |
| 4.12 | `simulation/scene/padawan-scene.js` and `simulation/objects/sanggar-model.js` | Baruk interior placement, entry and central Sanggar model. |
| 4.13–4.18 | Landing, place selection, Bau, Oran, Papau and four-page Padawan/Serian guides | Show navigation and reading alternatives. Use four panels for each page-by-page guide: overview, sources, full sequence, and full materials/offerings. |
| 4.19–4.25 | Representative screens from the four simulations | Show an objective, meaningful interaction or outcome, including the enterable Baruk and Serian household/offering flow. |
| 4.26 | Cropped output from `node simulation/evaluation/evaluate.js` | Explain that the displayed automated results cover Oran and Panggah only and are not user-study results. |

## References cited in this chapter

Mortara, M., Catalano, C. E., Bellotti, F., Fiucci, G., Houry-Panchetti, M., & Petridis, P. (2014). Learning cultural heritage by serious games. *Journal of Cultural Heritage, 15*(3), 318–325. https://doi.org/10.1016/j.culher.2013.04.004
