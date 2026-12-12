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
  - 4.7.1 Introduction and Ritual Directory
  - 4.7.2 About the System and Cultural Sources
  - 4.7.3 Bau Information Page
  - 4.7.4 Four Page-by-Page Ritual Guides
  - 4.7.5 Simulation Interfaces
- 4.8 Automated Evaluation Results
- 4.9 Discussion
- 4.10 Chapter Summary
- Screenshot and Code Capture Checklist
- References cited in this chapter

## 4.1 Introduction

This chapter presents the implementation results for the Adat Gawai Bidayuh system. It explains how cultural information is represented as a knowledge base, how finite state machines (FSMs) manage the ritual journeys, how rule-based logic responds to user actions, and how Three.js is used to construct the three-dimensional scenes. The chapter then describes the information pages and simulation interfaces before reporting the results of the project's automated evaluation script.

The system contains learning material and interactive experiences for four celebrations: Gawia Poris Oran and Gawia Papau in Bau, Gawai Panggah in Padawan, and Gawai Mparing Sawa in Serian. Users can read information without entering a simulation. All four ritual guides now use the same four-page structure: overview, sources, complete sequence, and materials or offerings. The complete sequence is presented together on one guide page, and its materials or offerings are presented together on another.

The results in this chapter describe implemented features and automated checks. They do not by themselves demonstrate improved learning, usability, or cultural accuracy. Those outcomes require evaluation with users and Bidayuh cultural knowledge holders.

## 4.2 System Overview

The system combines cultural information pages, four simulation experiences, structured knowledge records, rule functions, FSM journey logic, and Three.js scenes. The introduction page retains the supplied ceremonial background and Bidayuh costume image and links to the main ritual directory. The directory presents four celebration cards with locality filters, direct guide links and simulation entry. It requests a player name only when a user starts a simulation; reading does not require login. A separate About the System page explains the two learning paths and displays the main resource and recorded contributors. The Bau information page remains available for its interview and place-specific context.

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

Papau's cultural information is stored in `simulation/knowledge/gawai-papau.json`. The model contains ten ordered stage records, nine preparation materials, two possible Poris outcomes, four scene interactables, locality and overview information, and the source attribution used by the reading guide. Each stage stores a title, detailed account, shorter guide summary, location and next stage. The first stage's material identifiers are resolved against the same model, so the simulation and guide use a shared list.

`simulation/fsm/papau-journey.js` now handles progression only. It imports the knowledge model and checks the current location, stage and final outcome selection. The Papau reading guide and scene hotspots also read their ritual descriptions and material information from the JSON model.

**[Insert Figure 4.3 here: a short extract from `simulation/knowledge/gawai-papau.json` showing one stage, its `locationId`, `materialIds` or `next` value, plus the two outcome records.]**

*Figure 4.3. Gawia Papau knowledge records used by the guide and simulation.*

### 4.3.3 Gawai Panggah

The Gawai Panggah knowledge model is stored in `simulation/knowledge/gawai-panggah.json`. It contains ten stages, 12 ritual materials, two music cues, four traditional-belief records, four Dukun Pantang rules and ten glossary terms. The model records the readiness conditions, including the allowed months, five-year interval, absence of padi, and availability of qualified Dukun. The two music cues are stored separately from the 12 offering materials.

The stage data identifies Panggah as the Baruk location. In the simulation, the player enters the Baruk for the Panggah stage and observes a non-graphic ceremony transition around the central Sanggar. The knowledge model supplies the stage text and targets; scene code supplies the walkable Baruk and its objects.

**[Insert Figure 4.4 here: an extract from `simulation/knowledge/gawai-panggah.json` showing the readiness data, Panggah stage and material or belief records.]**

*Figure 4.4. Gawai Panggah timing, stage and cultural information records.*

### 4.3.4 Gawai Mparing Sawa

Gawai Mparing Sawa's cultural records are stored in `simulation/knowledge/gawai-mparing-sawa.json`. The file contains ten ordered journey stages with objectives, full explanations, interface actions and guide summaries; eleven Sajen materials with quantities and units; two required presence items, Julang and padi; six illustrative household records; ten glossary entries; and the ceremony overview and source attribution. The file credits Majlis Adat Istiadat Sarawak as the main cultural data resource and Madam Marteena Joe and Dr Chali Ungang as knowledge contributors.

The rule module imports the household, material, glossary and presence records from this model. The FSM imports the stage records, and the simulation UI and reading guide use the same stage descriptions instead of maintaining separate copies. The model states that the six household labels are an editable simulation roster, not an official Kampung Pichin household list. It also identifies the one-household Julang, padi and Sajen set as a simulation representation for all six households.

**[Insert Figure 4.5 here: a short extract from `simulation/knowledge/gawai-mparing-sawa.json` showing one stage and its guide summary, plus a small extract showing a Sajen quantity, unit and the source attribution.]**

*Figure 4.5. Gawai Mparing Sawa stages, offerings and source records in the knowledge model.*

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

Present interface screenshots in the order a user encounters them. Introduce each figure in the text, give it a caption and explain what it allows the user to do. The redesigned non-simulation pages use warm ivory reading surfaces, charcoal text, deep red highlights and muted gold accents, with dark headers and Bidayuh-inspired decorative color details. The supplied ceremonial background and costume image remain in use on the introduction and directory hero. The simulation pages and their costume assets were kept unchanged in this interface update.

### 4.7.1 Introduction and Ritual Directory

The introduction page presents the project title, its learning purpose and an “Enter System” action. Its supplied background image, including the existing Bidayuh costume visual, remains in place. The ritual directory is the system's primary home page. It presents four celebration cards with locality, a short description, a reading-guide link and a separate simulation button. Locality filters allow the user to narrow the cards to Bau, Padawan or Serian. The player login is opened only for simulation entry, while guide links remain available without login. The page footer identifies Majlis Adat Istiadat Sarawak as the main cultural data resource and credits UiTM Cawangan Sarawak, Kota Samarahan 2.

**[Insert Figure 4.13: introduction page, showing the project title, supplied background and Enter System action.]**

*Figure 4.13. Introduction page for the Adat Gawai Bidayuh system.*

**[Insert Figure 4.14: ritual directory, showing the four celebrations, locality filters, reading and simulation actions, and resource footer.]**

*Figure 4.14. Ritual directory and learning-path selection.*

### 4.7.2 About the System and Cultural Sources

The About the System page describes the system's purpose and presents two routes: reading a guide or entering a simulation. Its sources section displays the user-supplied Majlis Adat Istiadat Sarawak image and identifies Majlis Adat Istiadat Sarawak as the main cultural data resource. It links to the ritual-specific source pages and distinguishes named knowledge contributors from records where the project files do not name an additional contributor. The Padawan source page identifies Mr Joda, Ketua Kaum for Kampung Annah Rais, and Mr Abraham Bowi, son of the late Charles Bowi anak Mayot, writer of *The Cultures and Traditions of Biannah*. The Serian source page credits Madam Marteena Joe and Dr Chali Ungang for sharing ritual knowledge.

**[Insert Figure 4.15: About the System page, showing the learning paths, Majlis Adat Istiadat Sarawak resource image and contributor links.]**

*Figure 4.15. Project information, main cultural resource and contributor information.*

### 4.7.3 Bau Information Page

The Bau page retains its overview, oral-history and Gawia sections. It presents the recorded field-interview information and links to the Gawia Poris Oran and Gawia Papau guides and simulations. The reading guides are separate routes, so users can open one directly from the directory or from the Bau page.

**[Insert Figure 4.16: Bau information page showing its navigation tabs, interview details and links to both Bau celebrations.]**

*Figure 4.16. Bau location information and links to the two Bau celebrations.*

### 4.7.4 Four Page-by-Page Ritual Guides

The Oran, Papau, Panggah and Mparing Sawa guides provide an alternative for users who prefer reading to playing. Each guide uses the same four pages: overview, sources, full ritual sequence, and materials or offerings. Tabs and previous/next controls move between the guide pages. The sequence page keeps the stages together, and the materials page keeps that celebration's items together. The Gawai Mparing Sawa offerings page shows configured Sajen quantities and units, while noting that Julang and padi are required presence checks without specified quantities. The Oran page distinguishes six gameplay collection items from four food-preparation stations. The Panggah page lists twelve materials without inventing quantities.

**[Insert Figure 4.17 as a four-panel figure: (A) Oran overview, (B) Oran sources, (C) complete Oran sequence, and (D) Oran required items and food stations.]**

*Figure 4.17. Page-by-page Gawia Poris Oran guide.*

**[Insert Figure 4.18 as a four-panel figure: (A) Papau overview, (B) Papau sources, (C) complete Papau sequence, and (D) Papau materials.]**

*Figure 4.18. Page-by-page Gawia Papau guide.*

**[Insert Figure 4.19 as a four-panel figure: (A) Panggah overview, (B) Panggah source page, (C) complete Panggah sequence, and (D) Panggah materials.]**

*Figure 4.19. Page-by-page Gawai Panggah guide.*

**[Insert Figure 4.20 as a four-panel figure: (A) Mparing Sawa overview, (B) source page with the Majlis Adat Istiadat Sarawak photograph, (C) complete ritual sequence, and (D) Sajen offerings table.]**

*Figure 4.20. Page-by-page Gawai Mparing Sawa guide.*

When a ritual-specific card photograph was not supplied, the directory labels the shared project background as illustrative or shows a labelled placeholder. This avoids presenting a general image as a photograph of that specific ceremony.

### 4.7.5 Simulation Interfaces

The four simulations present their journey stages through a stage title, an objective, contextual explanations and relevant interaction controls. The interfaces are linked to their corresponding knowledge, rules and FSMs. The screenshots below should show representative interactions and visible outcomes rather than duplicate every stage.

**[Insert Figure 4.21: Oran opening screen or stage objective.]**

*Figure 4.21. Gawia Poris Oran simulation entry and initial objective.*

**[Insert Figure 4.22: Oran item collection, food-preparation interaction or progress feedback.]**

*Figure 4.22. Example of staged interaction and progress feedback in the Oran journey.*

**[Insert Figure 4.23: Papau stage with a named destination or the final outcome selection.]**

*Figure 4.23. Location-based progression or outcome selection in Gawia Papau.*

**[Insert Figure 4.24: Panggah readiness screen showing the configured checks.]**

*Figure 4.24. Readiness information before the Gawai Panggah journey begins.*

**[Insert Figure 4.25: Padawan longhouse courtyard and the Baruk at its designated position.]**

*Figure 4.25. Baruk placement in the Padawan longhouse courtyard scene.*

**[Insert Figure 4.26: first-person view inside the Baruk with the central Sanggar visible.]**

*Figure 4.26. Enterable Baruk interior and central Sanggar during the Panggah stage.*

**[Insert Figure 4.27 as a two-panel figure: (A) Serian household agreement and (B) the Sajen checklist showing configured quantities and units.]**

*Figure 4.27. Household agreement and representative offering checklist in Mparing Sawa.*

The interface results can be linked to a small number of implementation excerpts. The shared guide renderer reads the selected page from the route, maps structured ritual data into sequence and materials cards, and keeps navigation consistent across all four celebrations. The directory script filters ritual cards and requires a player name before opening a simulation. The shared stylesheet applies the revised visual system to non-simulation pages.

**[Insert Figure 4.28: a cropped Courier New code extract from `pages/information/shared/paged-guide.js` showing a model-derived stage/material list and the page navigation renderer.]**

*Figure 4.28. Shared data-driven renderer for the four ritual reading guides.*

**[Insert Figure 4.29: a cropped Courier New code extract from `pages/home/homepage.js` showing locality filtering and the login check before simulation navigation.]**

*Figure 4.29. Ritual directory filter and player-login behavior.*

**[Insert Figure 4.30: selected rules from `pages/shared/non-simulation.css` showing the ivory, red and gold theme and responsive page layout.]**

*Figure 4.30. Shared styling for redesigned non-simulation pages.*

## 4.8 Automated Evaluation Results

The project evaluation script (`node simulation/evaluation/evaluate.js`, also exposed by `npm run evaluate`) completed with a `PASS` result during preparation of this report. It performs JSON Schema and logic-integrity checks for Gawia Poris Oran and Gawai Panggah. It does not provide equivalent automated journey results for Gawia Papau or Gawai Mparing Sawa, and it is not a participant usability study or cultural-expert review.

**Table 4.1. Output from the project's automated evaluation script.**

| Evaluation measure | Result |
|---|---:|
| Automated checks | PASS |
| Project unit tests (`npm test`) | 109 passed; 0 failed |
| Oran and Panggah JSON Schema validation | PASS |
| Gawia Poris Oran FSM states / storyboard scenes | 20 / 15 |
| Oran modeled item records / required collection items / food stations | 26 / 6 / 4 |
| Oran stage-target references checked | 34; all references valid |
| Gawai Panggah stages and reference integrity | 10 stages; PASS |
| Panggah materials / music cues / beliefs / Pantang rules / glossary | 12 / 2 / 4 / 4 / 10 |
| Panggah readiness cases | One valid case accepted; four invalid cases blocked |
| Scripted Panggah journey | Reached `complete` |
| `validateOfferingSet` benchmark | 10,000 calls; 10.512 ms total; 0.001051 ms average in this run |
| Review by Bidayuh cultural knowledge holders | Pending |

The Oran checks confirmed that the configured stage targets and next-stage references resolve and that the scripted valid and missing-item collection cases produce the expected result. For Panggah, the evaluation checked stage references, separation of the two music cues from the 12 materials, readiness conditions, selected movement and Pantang rules, Perih restrictions and a scripted journey through Nyaruok to completion.

The benchmark measures only `validateOfferingSet` in the Node.js evaluation process. The measured time can vary by machine and run; it is not a browser response-time, rendering, loading-speed or usability result. The automated evaluation does not report equivalent Papau or Mparing Sawa journey checks. The project also has no reported participant evaluation or completed cultural-expert validation at this stage.

The production build completed successfully. Vite reported the Three.js vendor chunk at 590.35 kB minified and 150.85 kB after gzip, and emitted a chunk-size warning because the minified chunk exceeds 500 kB. This is a bundle-size result, not a measurement of browser download time or rendering performance.

**[Optional Figure 4.31: a cropped terminal capture of the evaluation summary. Include only the PASS status, structural counts and journey completion; do not paste the full JSON output.]**

## 4.9 Discussion

The implementation combines knowledge records, explicit rules, FSM progression and three-dimensional scenes across four celebrations. This structure allows the interface to explain the active stage while the journey logic checks whether the conditions to proceed have been met. The automated results support internal consistency for the Oran and Panggah models, including successful completion of the scripted Panggah journey. They do not establish the same level of evaluated reliability for Papau or Mparing Sawa, because those journeys are not covered by the reported evaluation script.

The reading guides complement the simulations by presenting ritual explanations, source information, sequence and materials to users who do not want to play. All four guides use the same distinct pages, with each full sequence and each materials list grouped on its own screen. The redesigned non-simulation pages use a consistent ivory, charcoal, red and gold palette with a clearer directory, dedicated About page, card-based content and direct guide links. These are implementation outcomes; their usability still needs user feedback.

The Three.js scenes give the four journeys a spatial setting: Oran uses a village and preparation area, Papau uses a Gawia hut and illustrative clearings, Panggah places an enterable Baruk and Sanggar in the longhouse environment, and Mparing Sawa uses longhouse spaces and offering objects. The Baruk interior and Sanggar help place the Panggah ceremony stage inside its specified location. Scene detail should be reviewed by cultural knowledge holders because a visual model can imply detail that is not present in the source account.

Mortara et al. (2014) review the use of serious games for cultural-heritage learning and discuss the importance of an appropriate game environment and interaction approach. The present system shares that design concern by connecting ritual stages to place-based scenes, object interactions and explanatory text. The comparison is conceptual only: this project has not measured whether the scenes improve learning or retention, so no learning-effectiveness claim can be made from the current evaluation results.

The three reporting areas should be aligned with the approved Chapter 1 objectives. For an objective concerning cultural knowledge representation, the results are the four sets of stage, material, glossary and rule data described in Sections 4.3 and 4.5. For an objective concerning system development, the results are the linked reading pages, FSM-controlled journeys and Three.js scenes in Sections 4.4, 4.6 and 4.7. For an objective concerning evaluation, the evidence is the automated Oran and Panggah checks in Section 4.8; the evidence does not yet include usability testing or cultural-expert validation. Replace these descriptions with the exact objective wording used in Chapter 1 if it differs.

The main limitations are the uneven automated coverage across the four journeys, the absence of user evaluation, and cultural-expert review that remains pending. The benchmark is limited to one validation function in Node.js. Future evaluation should include Papau and Mparing Sawa logic checks, task-based usability sessions, performance measurements on target devices, and review by Bidayuh knowledge holders. Conclusions about educational value or cultural accuracy should be limited to evidence collected through those activities.

## 4.10 Chapter Summary

This chapter described the system's knowledge-based representation, FSMs, rule-based validation, Three.js environments and user interfaces for Gawia Poris Oran, Gawia Papau, Gawai Panggah and Gawai Mparing Sawa. It documented the redesigned introduction, ritual directory, About page, Bau information page and four consistent reading guides, as well as the enterable Baruk interior with its central Sanggar. The automated evaluation passed its Oran and Panggah schema and logic checks, and the scripted Panggah journey reached completion. The current results do not provide equivalent automated coverage for Papau and Mparing Sawa, participant usability findings, or completed cultural-expert validation.

## Screenshot and Code Capture Checklist

For interface results, capture the running system at a readable desktop size and arrange screenshots in user-flow order. For coding results, follow the supplied CSP650 guidance: crop the important lines, place them in a text box using Courier New, identify the source file in the caption, and explain what the excerpt demonstrates. Keep explanatory text focused on the result instead of repeating every value already visible in a figure or table.

| Figure | Capture | What to explain |
|---|---|---|
| 4.1 | Architecture diagram | Relationship between cultural records, validation rules, FSM progression, scene interactions and interface feedback. Label it as the system design/architecture, not as an evaluation result. |
| 4.2 | `simulation/knowledge/gawai-oran.json` | How one stage identifies its objective, required targets and next stage. |
| 4.3 | `simulation/knowledge/gawai-papau.json` | How Papau stores ten stages, preparation materials, stage locations and two final outcomes as ritual knowledge. |
| 4.4 | `simulation/knowledge/gawai-panggah.json` | How readiness, stage, material and belief data are represented; distinguish the two music cues from the offering materials. |
| 4.5 | `simulation/knowledge/gawai-mparing-sawa.json` | How Mparing Sawa stores stage narratives, sources, household representation, glossary and Sajen requirements in one model. |
| 4.6 | One transition guard from each of the four FSM modules | How the journeys prevent out-of-order progression and what conditions each checks. |
| 4.7 | `simulation/rules/padawan-rules.js` | The four Panggah readiness checks and the reasons shown when a check fails. |
| 4.8 | `simulation/rules/serian-rules.js` | Unanimous agreement and exact offering quantities; note the simulation's one-set representation. |
| 4.9 | `simulation/rules/oran-rules.js` | Required, missing and unknown item checks. |
| 4.10 | `simulation/fsm/papau-journey.js` | Location requirement and final outcome choice. |
| 4.11 | A scene module and `simulation/assets/game-asset-manager.js` | Renderer, camera, light and model loading; connect the code to an actual scene screenshot. |
| 4.12 | `simulation/scene/padawan-scene.js` and `simulation/objects/sanggar-model.js` | Baruk interior placement, entry and central Sanggar model. |
| 4.13–4.16 | Introduction, ritual directory, About the System and Bau information page | Show the entry path, four celebration cards, locality filters, resource attribution and interview context. |
| 4.17–4.20 | Four panels for each ritual guide: overview, sources, full sequence, and materials/offerings | Show that all four celebrations have the same page structure and that the full sequence and materials are presented together. |
| 4.21–4.27 | Representative screens from the four simulations | Show an objective, meaningful interaction or outcome, including the enterable Baruk and Serian household/offering flow. |
| 4.28 | `pages/information/shared/paged-guide.js` | Show the shared renderer mapping ritual data to separate overview, sources, sequence and materials pages. |
| 4.29 | `pages/home/homepage.js` | Show locality filtering and the player-name check before a simulation starts. |
| 4.30 | `pages/shared/non-simulation.css` | Show the shared Bidayuh-inspired color palette and responsive page styles. |
| 4.31 | Cropped output from `node simulation/evaluation/evaluate.js` | Explain that the displayed automated results cover Oran and Panggah only and are not user-study results. |

## References cited in this chapter

Mortara, M., Catalano, C. E., Bellotti, F., Fiucci, G., Houry-Panchetti, M., & Petridis, P. (2014). Learning cultural heritage by serious games. *Journal of Cultural Heritage, 15*(3), 318–325. https://doi.org/10.1016/j.culher.2013.04.004
