# Chapter 4: Results and Discussion

> **Drafting note:** This draft follows the supplied CSP650 Chapter 4 guidance and the implementation and evaluation output in this project. Replace the bracketed screenshot prompts, add the comparison with studies already cited in Chapter 2, and include participant or expert evaluation results only after collecting them. The lecture slide's acknowledgment of PM Dr Norizan is slide credit, not a required section of this FYP chapter.

## Table of Contents

- 4.1 Introduction
- 4.2 System Overview
- 4.3 Knowledge-Based Representation Across Four Celebrations
  - 4.3.1 Gawia Poris Oran Knowledge Base
  - 4.3.2 Gawia Papau Knowledge Representation
  - 4.3.3 Gawai Panggah Knowledge Base
  - 4.3.4 Gawai Mparing Sawa Knowledge Representation
- 4.4 FSM and Rule-Based Validation Across Four Celebrations
  - 4.4.1 Finite State Machine (FSM)
  - 4.4.2 Rule-Based Validation
    - 4.4.2.1 Gawia Poris Oran Rules
    - 4.4.2.2 Gawia Papau Rules
    - 4.4.2.3 Gawai Panggah Rules
    - 4.4.2.4 Gawai Mparing Sawa Rules
- 4.5 Three-Dimensional Modelling with Three.js
  - 4.5.1 Scene Construction and Rendering
  - 4.5.2 Three.js Scenes for the Four Celebrations
  - 4.5.3 Baruk Interior and Sanggar
- 4.6 User Interfaces and Simulation Results
  - 4.6.1 Landing and Place Selection
  - 4.6.2 Bau Information Page and Standalone Ritual Guides
  - 4.6.3 Gawia Poris Oran Simulation
  - 4.6.4 Gawia Papau Simulation
  - 4.6.5 Gawai Panggah Simulation
  - 4.6.6 Mparing Sawa Simulation
- 4.7 Evaluation Results
- 4.8 Discussion
- 4.9 Chapter Summary

## 4.1 Introduction

This chapter presents the results of implementing the Adat Gawai Bidayuh interactive system. It describes how ritual information is represented, how the ritual journeys are controlled, how the system applies rules to user actions, and how Three.js is used to construct interactive three-dimensional environments. It then presents the user interfaces in the order a user encounters them and reports the results produced by the project's automated evaluation command.

The project provides information pages and interactive simulations for Gawia Poris Oran, Gawia Papau, Gawai Panggah in Padawan, and Mparing Sawa in Serian. The simulations combine structured cultural information with staged objectives and three-dimensional scenes. Standalone reading guides let users learn without starting a simulation; each guide separates its overview, knowledge sources, ritual sequence, and materials or offerings into distinct pages. The system is an educational representation; it is not a replacement for participation in, or guidance from, Bidayuh communities and cultural knowledge holders.

## 4.2 System Overview

The system separates page presentation from ritual data and simulation logic. Page files display the landing page, place selection, cultural information, and simulation interfaces. JSON knowledge files hold structured ritual details for Gawia Poris Oran and Gawai Panggah; JavaScript records hold the Papau stages and outcomes, and the Mparing Sawa knowledge is represented across its journey, interface and rule modules. State-machine modules track all four journeys, while rule logic checks stage-specific actions, readiness, offerings, movement limits and other restrictions. Four Three.js scene modules render the distinct environments and expose interactions to the page interface.

The main processing sequence is:

**Knowledge data → validation and rules → journey state → scene and interaction → interface feedback.**

Table 4.1 maps the knowledge representation, progression and rules, and three-dimensional scene for each celebration. The implementation stores the cultural content in different forms: Oran and Panggah use JSON knowledge files, Papau stores its stage and outcome records in JavaScript, and Mparing Sawa combines journey-stage descriptions with household, offering and glossary records. In all four cases, the knowledge content remains distinct from the conditions that validate player actions.

| Celebration | Knowledge representation | Progression and rule examples | Three.js scene |
|---|---|---|---|
| Gawia Poris Oran | `gawai-oran.json` stores stages, targets, items and food-preparation steps. | A 20-state journey validates six required items, preparation steps, ritual events, four dance rounds and the four-day Poris restriction. | `oran-scene.js` renders a Bidayuh settlement with village houses, Bori Oran, offering structures, preparation stations, items and performers. |
| Gawia Papau | `PAPAU_STAGES` and `PAPAU_OUTCOMES` store ten stages, the preparation list and the two modeled omen outcomes. | A player must visit the location required by each stage; the final stage requires choosing a defined omen outcome. | `papau-scene.js` renders the Gawia hut, forested clearings, ritual artifacts, carriers and the Poris barrier. |
| Gawai Panggah | `gawai-panggah.json` stores ten stages, twelve materials, music cues, beliefs, pantang rules and glossary entries. | Readiness, procession and Perih movement, Dukun pantang and village restrictions are checked before progression. | `padawan-scene.js` renders the village courtyard and walkable Baruk interior with its central Sanggar. |
| Gawai Mparing Sawa | `serian-journey.js`, the stage explanations in `serian/app.js`, and `serian-rules.js` hold ten stages, six household records, eleven Sajen entries and glossary terms. | Household agreement, required offering quantities, Julang and padi presence, stage order and Sanggar inspection are validated. | `serian-scene.js` and `serian-longhouse.js` render the longhouse, household offering positions, Sanggar, performers and ritual events. |

*Table 4.1. Knowledge, progression and Three.js scene coverage across the four celebrations.*

For example, when a player starts Gawai Panggah, the readiness rules check the supplied conditions. If the conditions pass, the finite state machine begins at the arrival stage. The scene then presents the current location and its learning targets. The interface reports progress and permits the player to advance when that stage's conditions have been met.

**[Insert Figure 4.1 here: a simple architecture diagram showing the five steps above, with each celebration's knowledge records feeding its rules/FSM modules, then its Three.js scene and page UI.]**

*Figure 4.1. Main data and interaction flow in the Adat Gawai Bidayuh system.*

## 4.3 Knowledge-Based Representation Across Four Celebrations

In this project, the knowledge-based component means that cultural facts, stage explanations, materials and ritual outcomes are stored as explicit records that the interfaces and simulations can display. It is a content representation, not a machine-learning model. Each of the four celebrations has a defined source for its knowledge. Rule functions evaluate whether actions meet stated conditions, while each FSM controls the order in which the stages are presented.

### 4.3.1 Gawia Poris Oran Knowledge Base

The Gawia Poris Oran model contains 20 ordered journey states, from the start menu and introduction through Ngawah, preparation, offerings, performance, exchange, Poris, and completion. It also contains 15 storyboard scenes, 26 modeled item records, six required collection items, and four interactive food-preparation stations. Required targets connect a stage to the objects or actions that the player must inspect or complete.

For example, the collection logic reads the six required identifiers from the knowledge file. The interface can display the corresponding item names and descriptions, while the state machine records which items have been collected. The JSON Schema and the reference checks help identify missing or misspelled stage, item, or target identifiers before those inconsistencies affect the journey.

**[Insert Figure 4.2 here: a short code extract from `simulation/knowledge/gawai-oran.json` showing one stage with its `id`, `title`, `objective`, `requiredTargets`, and `next` fields. Use a text box and Courier New font.]**

*Figure 4.2. Example of a Gawia Poris Oran stage represented as structured knowledge.*

### 4.3.2 Gawia Papau Knowledge Representation

Gawia Papau stores its journey knowledge in `simulation/fsm/papau-journey.js` through `PAPAU_STAGES` and `PAPAU_OUTCOMES`. The ten stages describe preparation, the symbolic pig offering, procession roles, the Papau round between illustrative clearings, distribution of offerings, the Poris period and omen observation. Each stage names the location that the player needs to visit and supplies the explanatory text shown by the interface. The preparation stage also lists the ritual items, and the final stage records two possible outcomes: a bad omen is found, or no bad omen is found. This JavaScript representation provides the Papau simulation with its domain content without a separate Papau JSON file.

**[Insert Figure 4.3 here: a short code extract from `simulation/fsm/papau-journey.js` showing one `PAPAU_STAGES` entry with its location and a `PAPAU_OUTCOMES` entry.]**

*Figure 4.3. Gawia Papau stage and outcome knowledge represented in JavaScript.*

### 4.3.3 Gawai Panggah Knowledge Base

The Gawai Panggah model contains ten ordered stages: arrival, preparation, Guna, procession, Panggah, Perih, Biya, Pak Biya, Nyaruok, and completion. It records 12 preparation materials, two music cues, four beliefs, four Dukun Pantang rules, and ten glossary terms. The model also supplies timing, readiness, movement, and village-restriction information used by the rule functions.

The Baruk is represented as the Panggah ceremony location in the stage data. This connects the ritual sequence to the scene: the Panggah stage can present the player with the Baruk interior and its Sanggar, while the journey logic still controls when that stage begins and ends.

**[Insert Figure 4.4 here: a short extract from `simulation/knowledge/gawai-panggah.json` showing the Panggah stage and a small selection of materials or restrictions.]**

*Figure 4.4. Gawai Panggah stage and cultural data used by the simulation.*

### 4.3.4 Gawai Mparing Sawa Knowledge Representation

Gawai Mparing Sawa knowledge is represented across the Serian journey, interface and rule modules. `SERIAN_STAGES` in `simulation/fsm/serian-journey.js` defines ten ordered stages. The `CULTURE` records in `simulation/ui/serian/app.js` provide each stage's objective, explanation and action label. `simulation/rules/serian-rules.js` defines six household records, the eleven Sajen names and required quantities, the Julang and padi presence checks, and a ten-term glossary. Together these records let the interface show the ritual account, household checklist and terminology while retaining explicit source values for validation.

The simulation uses one representative household's complete Julang, padi and Sajen set to represent the six households. The interface explains this modeling choice to the player. The reported quantities are stored with their units in the offering records, allowing the checklist and validation logic to use the same values.

**[Insert Figure 4.5 here: a short extract from `simulation/fsm/serian-journey.js` showing `SERIAN_STAGES`, and from `simulation/rules/serian-rules.js` showing a household and Sajen record.]**

*Figure 4.5. Gawai Mparing Sawa stage, household and offering knowledge records.*

## 4.4 FSM and Rule-Based Validation Across Four Celebrations

### 4.4.1 Finite State Machine (FSM)

A finite state machine represents a process as a set of named states and controlled transitions between them. In this project, a state corresponds to the current ritual stage. An action such as `ADVANCE`, `VISIT`, or `INSPECT_ITEM` is evaluated against the current state. The state machine returns an updated state when the action is valid, or keeps the current state and returns a message when the action is invalid.

For Gawia Poris Oran, `simulation/fsm/oran-fsm.js` creates the journey state, records interactions and progress, and handles transitions. A player cannot advance merely by clicking the next control: `transitionRitual` checks that the current stage is complete and that a next stage exists. Completion depends on the type of stage. It may require inspecting targets, collecting all required items, completing food steps, finishing the required dance rounds, completing an event, or recording all exchanges.

For Gawai Panggah, `simulation/fsm/padawan-journey.js` uses the stage sequence supplied by the Panggah knowledge model. Its `canAdvance` logic checks stage-specific conditions. These include inspecting the preparation materials, completing the return procession, observing the Panggah ceremony, observing all four days of Perih with the required information, and completing Biya and Pak Biya before proceeding to Nyaruok. This prevents users from skipping required learning activities.

Gawia Papau uses `createPapauJourney` in `simulation/fsm/papau-journey.js`. Its ten states are indexed by `stageIndex`; the current stage, visited location, readiness and final outcome determine which action is available. Gawai Mparing Sawa uses `createSerianJourney` and `transitionSerianJourney` in `simulation/fsm/serian-journey.js`. Its ten stages track the household votes, Julang contents, completed stages and whether the Sanggar has been inspected. These models keep the active ritual stage explicit for each of the four celebrations.

The FSM is useful here because ritual activities have an order and stage-specific completion conditions. It also makes the current stage explicit, which allows the interface to show a stage title, objective, progress and feedback consistently.

**[Insert Figure 4.6 here: short code extracts from all four journey modules: Oran's `transitionRitual`, Panggah's `canAdvance`, Papau's `advance`/`chooseOutcome`, and Serian's `transitionSerianJourney`. Focus on one transition guard from each FSM.]**

*Figure 4.6. FSM transition guards across the four celebration journeys.*

### 4.4.2 Rule-Based Validation

Rule-based logic applies explicit conditions to a situation and returns an allowed or blocked result. Unlike the knowledge base, which stores cultural facts and stage data, the rule functions decide what the system should do when a player supplies values or performs an action. These are deterministic application rules; they are not machine-learning predictions. The following four subsections describe the rules implemented for each celebration.

#### 4.4.2.1 Gawia Poris Oran Rules

`validateOfferingSet` compares selected identifiers with the six required item identifiers and distinguishes unknown, incorrect, and missing items. The set is accepted when all required items are present and no extra or invalid items are selected. Other constraints avoid a graphic representation of the offering, require four complete dance rounds, and represent the four-day Poris restriction. The interface and journey logic use these checks to prevent progression until the configured conditions are met.

#### 4.4.2.2 Gawia Papau Rules

`createPapauJourney` applies a location gate at every stage: the player must visit the location named by the active stage before advancing. At the closing stage, ordinary advancement is disabled and the player must choose one of the two defined omen outcomes. The journey rejects unknown outcomes and actions that do not match the current stage. The Papau rules therefore connect stage order, location and outcome selection.

#### 4.4.2.3 Gawai Panggah Rules

Before Gawai Panggah begins, `validatePanggahReadiness` checks the allowed month, whether padi is still present, the interval since the previous ceremony, and whether qualified Dukun are available. The result reports each check and its failure reason so the interface can explain what needs correction. During the journey, movement and Dukun Pantang rules constrain selected actions. For example, the system restricts movement through the procession area and limits residential movement during Perih; the restriction changes at the appropriate later stage according to the village-rule data.

**[Insert Figure 4.7 here: the readiness-check array in `simulation/rules/padawan-rules.js` and the result object returned by `validatePanggahReadiness`. Keep the extract short enough to read.]**

*Figure 4.7. Rule-based readiness checks for beginning Gawai Panggah.*

#### 4.4.2.4 Gawai Mparing Sawa Rules

Rules in `simulation/rules/serian-rules.js` require all six household representatives to agree before the ceremony can proceed; one objection blocks it. Julang validation checks that the Julang and padi are present and that Sajen quantities match their configured values. The journey permits offering edits only during preparation, requires the offerings to be verified before the ritual advances, and requires Sanggar inspection at its stage. The validator reports which household offerings are complete or incomplete, providing a correction path instead of silently accepting an incomplete set.

**[Insert Figure 4.8 here: the `advance` and `chooseOutcome` functions in `simulation/fsm/papau-journey.js`, showing the location gate and required outcome choice.]**

*Figure 4.8. Gawia Papau location and outcome transition rules.*

**[Insert Figure 4.9 here: `agreementStatusFor` and `validateJulang` or `validateOfferings` in `simulation/rules/serian-rules.js`. Show unanimous agreement and the configured required quantities.]**

*Figure 4.9. Household agreement and offering validation rules for Gawai Mparing Sawa.*

**[Insert Figure 4.10 here: `validateOfferingSet` in `simulation/rules/oran-rules.js`, showing the missing, incorrect and unknown item checks.]**

*Figure 4.10. Rule-based validation of the Gawia Poris Oran offering set.*

## 4.5 Three-Dimensional Modelling with Three.js

### 4.5.1 Scene Construction and Rendering

Three.js provides the browser-based rendering used by the simulations. Scene modules create a `WebGLRenderer`, a perspective camera, lighting, materials, objects and an animation loop. The asset manager loads GLB or glTF models, while material modules apply texture maps and environment lighting. The scenes use instanced meshes for repeated objects such as plants or bamboo poles, reducing the number of separate draw objects needed for repeated geometry.

The scenes combine imported assets and objects constructed in code. Surface appearance is produced using material maps such as diffuse, normal and roughness maps, with high-dynamic-range environment lighting where configured. User movement, camera direction and nearby-object detection connect the 3D scene to the simulation interface. When the player approaches an interactable target, the interface can display its name, explanation and current objective status.

**[Insert Figure 4.11 here: a code extract from a scene module showing renderer and camera setup, or from `simulation/assets/game-asset-manager.js` showing GLB loading. If space permits, include one code segment for rendering and one for asset loading.]**

*Figure 4.11. Three.js renderer and asset-loading implementation.*

### 4.5.2 Three.js Scenes for the Four Celebrations

Each celebration has a separate Three.js scene module that connects its knowledge identifiers to positioned objects, locations and interactions. The scenes share the asset manager, PBR material setup, lighting and first-person controls, while presenting different ritual environments.

| Celebration | Scene modelling and interaction |
|---|---|
| Gawia Poris Oran | `simulation/scene/oran-scene.js` builds a village clearing with several houses, a Bori Oran, offering structures, preparation stations and collection items. Scene targets use identifiers from the Oran knowledge model, and character models animate selected ritual events. |
| Gawia Papau | `simulation/scene/papau-scene.js` combines a modeled Gawia hut, forested terrain, two cleared farming areas, offering artifacts, carriers and a Pakuob barrier. The procession is represented as a shortened route between clearings, and the barrier changes according to the journey state. |
| Gawai Panggah | `simulation/scene/padawan-scene.js` places the Baruk within the longhouse courtyard. The player can move up the entrance and enter a raised interior containing the central Sanggar. Collision boundaries support movement around the exterior and inside the structure. |
| Gawai Mparing Sawa | `simulation/scene/serian-scene.js` and `simulation/scene/serian-longhouse.js` construct a detailed longhouse with household areas, Julang and Sajen models, a central Sanggar, performers and scripted procession and offering events. The scene uses the stage state to arrange and reveal the corresponding offerings. |

The models are made from imported GLB/glTF assets and geometry built in code. PBR materials, texture maps, environment lighting, shadows and animation provide consistent visual treatment across the four scenes. Nearby-target detection connects each scene object to the cultural explanation or objective shown in the interface.

### 4.5.3 Baruk Interior and Sanggar

The Gawai Panggah scene places a larger Baruk model at a defined location in the longhouse courtyard environment, based on the supplied longhouse environment reference. The exterior uses the supplied Baruk model. When the player enters through the doorway, the scene presents an interior shell with a raised floor, walls, roof, lighting and collision boundaries. The player movement code uses the Baruk floor height and entrance ramp so that the player can move from the courtyard into the raised structure.

A redesigned procedural Sanggar is placed at the centre of the interior and identified as an interactable ritual object. The model uses a tall bamboo frame, radiating hanging greenery, yellow cloth panels, woven baskets and padi details based on the supplied Sanggar reference image. Its position and label are created in `createBarukInterior` in `simulation/scene/padawan-scene.js`; the shared model is built by `createRitualSanggar` in `simulation/objects/sanggar-model.js`. The interior becomes visible as the player enters, allowing the Panggah ritual learning stage to take place inside the Baruk rather than at an unrelated exterior point. Collision boundaries prevent the player from walking through the structure walls or the Sanggar platform.

**[Insert Figure 4.12 here: a short extract from `simulation/scene/padawan-scene.js` showing Sanggar loading/placement and the Baruk interior setup. Pair this with a browser screenshot of the Baruk interior.]**

*Figure 4.12. Sanggar placement in the walkable Baruk interior.*

## 4.6 User Interfaces and Simulation Results

The interfaces should be presented in user-flow order. Each figure should be introduced in the text, have a caption, and be followed by an explanation of what the user can do and what result the screen communicates.

### 4.6.1 Landing and Place Selection

The landing page introduces the project, identifies Majlis Adat Istiadat Sarawak as its main cultural data resource, and provides an entry point to the place-selection page. The home page lets a user select a place and enter a username that is shared across the simulations in the browser. The selection screen routes the user to the available Bau, Padawan or Serian experience. Simulation entry screens omit the former floating location-summary panel; the launch interface stays focused on starting the simulation, while the detailed cultural context and source credits are available on the information pages.

**[Insert Figure 4.13: landing page.]**

*Figure 4.13. Project landing page introducing the Adat Gawai Bidayuh experience.*

**[Insert Figure 4.14: place selection and player login.]**

*Figure 4.14. Place selection and username entry before starting a simulation.*

### 4.6.2 Bau Information Page and Standalone Ritual Guides

The Bau page presents the interview and local background, then provides links to the Gawia Poris Oran and Gawia Papau information pages and simulations. The place-selection page also offers standalone reading guides for Gawai Panggah and Gawai Mparing Sawa, so users can learn by reading without entering a simulation. The guides use separate, non-scrollable pages for the overview, sources, ritual sequence, and materials or offerings. All ten stages of each sequence appear together on its ritual page, and the complete materials or offerings list appears together on its own page. Previous/next controls and section links let the reader move between pages.

The Mparing Sawa guide identifies Majlis Adat Istiadat Sarawak as the project's main cultural data resource, includes the supplied Majlis Adat Istiadat Sarawak image, and credits Madam Marteena Joe and Dr Chali Ungang for sharing ritual knowledge. The Padawan guide credits Mr Joda, Ketua Kaum for Kampung Annah Rais, and Mr Abraham Bowi, son of the late Charles Bowi anak Mayot, author of *The Cultures and Traditions of Biannah*. Attribution is presented separately from the ritual account so readers can see where the information came from.

**[Insert Figure 4.15: Bau page, showing the navigation tabs and interview information.]**

*Figure 4.15. Bau information page and its topic navigation.*

**[Insert Figure 4.16 as a four-panel figure: (A) guide overview, (B) source-credit page, (C) full ritual-sequence page, and (D) full materials/offering page. Use the Mparing Sawa source page to show the supplied Majlis Adat Istiadat Sarawak photograph. Capture each whole page at a normal desktop viewport to demonstrate that each section is presented without scrolling.]**

*Figure 4.16. Paginated ritual reading guide with separate source, sequence and materials pages.*

### 4.6.3 Gawia Poris Oran Simulation

The Oran simulation presents its journey through staged objectives, object inspection, item collection, food preparation and ritual events. The current stage and completion requirements are communicated through the interface. A player must complete the active objective before the FSM advances to the next stage. The simulation contains 20 FSM states, of which 15 are storyboard scenes, and the evaluation checks 34 required-target references across those stages.

**[Insert Figure 4.17: Oran simulation start or opening stage.]**

*Figure 4.17. Gawia Poris Oran simulation entry screen and initial objective.*

**[Insert Figure 4.18: Oran interaction or required-item checklist.]**

*Figure 4.18. Object inspection and progress feedback during the Oran journey.*

### 4.6.4 Gawia Papau Simulation

The Papau simulation presents a separate post-clearing ceremony journey. Its stages, object interactions, procession and ceremony outcomes are implemented separately from Gawia Poris Oran. The distinction is also visible in the Bau information page and in the separate Papau simulation entry point.

**[Insert Figure 4.19: Papau simulation menu or active stage.]**

*Figure 4.19. Gawia Papau interface showing its separate ceremony sequence.*

### 4.6.5 Gawai Panggah Simulation

The Panggah simulation begins with a readiness screen, then proceeds through preparation, travel, procession, Panggah, Perih, Biya, Pak Biya and Nyaruok. The stage panel explains the current objective, and proximity interactions let the player inspect materials and locations. During the Panggah stage, the player can enter the Baruk and encounter the redesigned Sanggar inside. The system also communicates movement restrictions during the relevant stages.

**[Insert Figure 4.20: Panggah readiness screen showing the four checks.]**

*Figure 4.20. Readiness conditions presented before the Gawai Panggah journey begins.*

**[Insert Figure 4.21: courtyard view showing the longhouse and the larger Baruk at its defined location.]**

*Figure 4.21. Longhouse courtyard and Baruk placement in the Padawan scene.*

**[Insert Figure 4.22: first-person view inside the Baruk with the central Sanggar visible and labelled.]**

*Figure 4.22. Walkable Baruk interior with the Sanggar at its centre.*

### 4.6.6 Mparing Sawa Simulation

The Serian simulation presents a separate journey with household agreement, household offerings, ritual events and stage-specific progression. The standalone guide provides longer cultural explanations for users who prefer to read. During the journey, the interface includes a stage objective, offering and inventory panels, cultural information and movement controls. The Sajen checklist displays the configured required quantities and units from the offering data. It is included as a separate place-based experience rather than being merged into the Bau or Padawan journeys.

**[Insert Figure 4.23 as a two-panel figure: (A) Serian household-agreement screen and (B) Sajen checklist showing required quantities and units.]**

*Figure 4.23. Mparing Sawa household agreement and configured offering requirements.*

## 4.7 Evaluation Results

The existing project evaluation command, `npm run evaluate`, completed successfully during preparation of this draft. It performs schema checks and scripted logic-integrity checks for the Oran and Panggah models; it does not validate the Papau or Mparing Sawa journeys and is not a participant usability study. Table 4.2 summarizes its reported output.

*Table 4.2. Results from the project's automated evaluation command.*

| Evaluation measure | Result |
|---|---:|
| Automated checks and JSON Schema validation | Pass |
| Gawia Poris Oran FSM states | 20 |
| Gawia Poris Oran storyboard scenes | 15 |
| Gawia Poris Oran modeled item records | 26 |
| Required Oran collection items | 6 |
| Interactive Oran food stations | 4 |
| Oran stage-target references checked | 34 |
| Gawai Panggah journey stages | 10 |
| Panggah materials / music cues / beliefs / Dukun Pantang rules / glossary terms | 12 / 2 / 4 / 4 / 10 |
| Panggah scripted journey | Reached completion |
| Offering validation benchmark | 10,000 calls; average 0.000455 ms per call in this run |
| Cultural expert validation | Pending |

The checks confirmed that the Oran knowledge model's stage links and required-target identifiers were valid and that the required six-item collection passed its valid case while a missing-item case was rejected. The scripted Panggah journey also reached the completion stage after applying readiness, preparation, procession, Panggah, Perih, Biya, Pak Biya and Nyaruok actions in order. These automated checks provide evidence for those two implementations only. Papau and Mparing Sawa are described from their implementation; the reported command does not provide equivalent automated coverage for them. The benchmark measures only the `validateOfferingSet` function in Node.js; it does not measure browser frame rate, download time, or overall user experience.

The production build also completed. Vite reported a Three.js vendor chunk of approximately 590 kB before gzip and 151 kB after gzip. This is a build-size observation rather than an evaluation of rendering quality or device performance.

**[Optional Figure 4.24: a cropped terminal result showing the PASS fields from `npm run evaluate`. Prefer the summary table above for the full results; do not paste the entire JSON output as an image.]**

## 4.8 Discussion

The results show that all four celebrations use three complementary approaches. Their knowledge records store stage descriptions, ritual terms, materials, targets and outcomes in forms suited to each celebration. Rule-based functions evaluate conditions and provide reasons or correction feedback when an action is blocked. Each finite state machine controls progress through the ordered journey. This separation makes the stages and conditions explicit and easier to review than embedding all ritual facts directly in page event handlers.

The standalone guides provide a reading path for users who do not want to play. Separating overview, source information, the complete sequence, and the complete materials or offerings into page-sized sections keeps each part available without requiring users to scroll through a long article. The simulation entry screens focus on beginning the experience, while the detailed explanations remain available in the guides.

The four Three.js scenes add spatial context to the staged learning flow: Oran models the village, offering structures and preparation stations; Papau models the Gawia hut, forest clearings and Poris barrier; Padawan models the longhouse courtyard and walkable Baruk interior; and Serian models household areas, offerings, the Sanggar and procession events. In Gawai Panggah, the player can enter the Baruk and inspect its central Sanggar, redesigned with a bamboo frame, hanging greenery, yellow cloth, baskets and padi details. Rendered assets, collision checks and nearby-target detection make each scene interactive. The build result indicates that Three.js contributes a large vendor chunk, so the final deployment should be evaluated on target devices for initial loading and rendering performance.

The automated results demonstrate internal consistency and successful completion of scripted journeys. They do not establish that users understand every ritual, that the 3D scenes are culturally accurate, or that the interface is easy to use. The evaluation output explicitly marks cultural expert validation as pending. Therefore, claims about cultural accuracy or learning effectiveness should wait until feedback is collected from Bidayuh knowledge holders and representative users.

To connect the findings with prior work as required by the report guidance, compare the system with relevant digital-heritage or serious-game studies already reviewed in Chapter 2. State whether those studies also use staged interaction, rule-driven feedback, or 3D cultural environments, and explain how the present system is similar or different. **[Add the relevant Chapter 2 citation(s) and comparison here; do not claim agreement or improvement without evidence.]**

## 4.9 Chapter Summary

This chapter presented knowledge representation, FSM progression, rule-based validation and Three.js modelling across Gawia Poris Oran, Gawia Papau, Gawai Panggah and Gawai Mparing Sawa. The automated evaluation reported schema and logic-integrity passes for Oran and Panggah, and the scripted Panggah journey reached completion; the command does not provide equivalent automated evaluation for Papau and Mparing Sawa. The interface results include non-scrolling reading guides for users who prefer to read and a walkable Baruk interior with a redesigned central Sanggar. Participant feedback and cultural expert review remain necessary before drawing conclusions about usability, learning outcomes or cultural validation.

## Screenshot and Code Capture Checklist

Use screenshots of the running pages for interface results. For code, follow the supplied guidance: crop each important segment, paste it into a report text box using Courier New, include the source file in the caption, and explain what the segment demonstrates. Avoid screenshots that include unrelated editor panels or unreadably small code.

| Capture | Source or screen | What to show and explain |
|---|---|---|
| Figure 4.1 | Architecture diagram | Flow from JSON knowledge to rules/FSM, scene interaction and UI feedback. |
| Figure 4.2 | `simulation/knowledge/gawai-oran.json` | One Oran stage, its objective, required targets and next stage. Explain the data-driven sequence. |
| Figure 4.3 | `simulation/fsm/papau-journey.js`, `PAPAU_STAGES` and `PAPAU_OUTCOMES` | Show one stage's location and one modeled outcome. Explain the JavaScript knowledge records. |
| Figure 4.4 | `simulation/knowledge/gawai-panggah.json` | Panggah stage and a small sample of preparation or restrictions. Explain stored knowledge separately from executable rules. |
| Figure 4.5 | `simulation/fsm/serian-journey.js`, `SERIAN_STAGES`, and `simulation/rules/serian-rules.js` | Show one journey stage, a household record and one Sajen quantity. Explain how these records provide stage and offering knowledge. |
| Figure 4.6 | `simulation/fsm/oran-fsm.js`, `simulation/fsm/padawan-journey.js`, `simulation/fsm/papau-journey.js` and `simulation/fsm/serian-journey.js` | Show one transition guard from each FSM. Explain how each celebration prevents invalid progression. |
| Figure 4.7 | `simulation/rules/padawan-rules.js`, `validatePanggahReadiness` | The four readiness checks and returned reasons. Explain pass and fail feedback. |
| Figure 4.8 | `simulation/fsm/papau-journey.js`, `advance` and `chooseOutcome` | Show the location guard and required omen outcome. Explain that location and outcome govern Papau progression. |
| Figure 4.9 | `simulation/rules/serian-rules.js`, `agreementStatusFor` and `validateJulang` or `validateOfferings` | Show unanimity and the configured Sajen quantity checks. Explain the household agreement and offering requirements. |
| Figure 4.10 | `simulation/rules/oran-rules.js`, `validateOfferingSet` | Unknown, incorrect and missing item handling. Explain how the required set is accepted. |
| Figure 4.11 | Any scene module and `simulation/assets/game-asset-manager.js` | Camera, WebGL renderer, lights/materials and GLB loading. Explain scene setup and rendering. |
| Figure 4.12 | `simulation/scene/padawan-scene.js`, `createBarukInterior` | Baruk interior and Sanggar positioning/label. Explain entry, interior rendering and collision boundaries. |
| Figures 4.13–4.23 | Running application pages | Capture the landing page, place selector with guide links, Bau page, the four distinct reading-guide pages as panels in Figure 4.16 (overview, sources, full sequence, full materials/offerings), each celebration's simulation opening or representative activity, and the Baruk interior in the sequence listed in Section 4.6. |
| Figure 4.24 | Terminal output from `npm run evaluate` | Show only the evaluation summary. Explain that these are scripted checks for Oran and Panggah, not participant testing or coverage of all four journeys. |

The attached guidance's acknowledgment line names PM Dr Norizan as the lecturer for the teaching material. It should not be copied into the report body as a system result; follow the university's separate acknowledgment format if the student wishes to acknowledge a supervisor or lecturer.
