const oranRules = [
  ["PO-R01", "INTRODUCTION", "Major year-end Gawia planned", "Allow relevant celebration scenario", "Meet your family elder and learn why this year matters."],
  ["PO-R02", "INTRODUCTION", "No major year-end Gawia planned", "Explain celebration condition", "Meet your family elder and learn why this year matters."],
  ["PO-R03", "NGAWAH", "Player attempts land clearing before Ngawah", "Prevent action", "Examine the forest floor, listen in the trees and inspect the proposed field."],
  ["PO-R04", "NGAWAH", "Dead snake observed", "Identify bad omen and request report", "Examine the forest floor, listen in the trees and inspect the proposed field."],
  ["PO-R05", "NGAWAH", "Griak bird heard", "Identify bad omen and request report", "Examine the forest floor, listen in the trees and inspect the proposed field."],
  ["PO-R06", "NGAWAH", "Observation incomplete", "Retain Ngawah state", "Examine the forest floor, listen in the trees and inspect the proposed field."],
  ["PO-R07", "NGAWAH", "No recorded bad omen observed", "Allow educational progression", "Examine the forest floor, listen in the trees and inspect the proposed field."],
  ["PO-R08", "FOOD_PREPARATION", "Cooked rice wrapped using Buan leaves", "Accept", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R09", "FOOD_PREPARATION", "Cooked rice wrapped using Manah leaves", "Accept", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R10", "FOOD_PREPARATION", "Unrelated wrapping leaf selected", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R11", "FOOD_PREPARATION", "Ordinary rice selected for Purut", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R12", "FOOD_PREPARATION", "Glutinous rice selected for Purut", "Accept", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R13", "FOOD_PREPARATION", "Incorrect bamboo selected for Purut", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R14", "FOOD_PREPARATION", "Ordinary rice and Abu bamboo selected for Pogang", "Accept", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R15", "FOOD_PREPARATION", "Excessive water selected for Pogang", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R16", "FOOD_PREPARATION", "Sukoi preparation begins without soaking", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R17", "FOOD_PREPARATION", "Sukoi rice soaked for one or two hours", "Accept", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R18", "FOOD_PREPARATION", "Sukoi wrapped using incorrect leaves", "Reject", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R19", "FOOD_PREPARATION", "Sukoi preparation sequence incorrect", "Retain preparation stage", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R20", "FOOD_PREPARATION", "All four food stations completed", "Allow item collection", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R21", "FOOD_PREPARATION", "Peeled Pogang selected", "Reject combination", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R22", "FOOD_PREPARATION", "Unpeeled Purut selected", "Reject combination", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R23", "FOOD_PREPARATION", "Incorrect binding material selected", "Reject combination", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R24", "FOOD_PREPARATION", "Correct Pogang, Purut and Manah combination", "Confirm Skuud", "Prepare all four foods. You can also learn to form a Skuud."],
  ["PO-R25", "ITEM_COLLECTION", "Fewer than six required categories", "Prevent progression", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R26", "ITEM_COLLECTION", "Duplicate material collected", "Maintain unique category count", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R27", "ITEM_COLLECTION", "Pogang quantity below one", "Reject completion", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R28", "ITEM_COLLECTION", "Sukoi quantity below one", "Reject completion", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R29", "ITEM_COLLECTION", "No live hen confirmed", "Reject completion", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R30", "ITEM_COLLECTION", "All six required categories confirmed", "Trigger elder arrival", "Identify all six categories. Villagers supervise the animal checks."],
  ["PO-R31", "STRUCTURE_CONSTRUCTION", "Ordinary villager attempts construction", "Restrict interaction", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R32", "STRUCTURE_CONSTRUCTION", "Authorised elders conduct construction", "Permit ceremonial sequence", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R33", "STRUCTURE_CONSTRUCTION", "Bawar contains fewer than three tiers", "Reject completion", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R34", "STRUCTURE_CONSTRUCTION", "Bawar shape incorrect", "Reject structure validation", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R35", "STRUCTURE_CONSTRUCTION", "Player has not identified Sanggar as another name for Bawar", "Prevent progression", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R36", "STRUCTURE_CONSTRUCTION", "Fewer than two Tajur poles erected", "Prevent progression", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R37", "STRUCTURE_CONSTRUCTION", "All structures completed", "Allow ceremonial sacrifice sequence", "Watch the elders build, then inspect the Bawar (Sanggar) and the two Tajur poles."],
  ["PO-R38", "SADIS_PREPARATION", "Sadis preparation incomplete", "Prevent Paad Sadis", "Notice the white headgear, the Juah and the Boris swing."],
  ["PO-R39", "SADIS_PREPARATION", "Elder moves without Juah during applicable sequence", "Flag animation inconsistency", "Notice the white headgear, the Juah and the Boris swing."],
  ["PO-R40", "PAAD_SADIS", "Sadis placed at incorrect location during Paad Sadis", "Reject selection", "Identify the platform and follow the four actions in order."],
  ["PO-R41", "PAAD_SADIS", "Villager blessing triggered before offering blessing", "Reject transition", "Identify the platform and follow the four actions in order."],
  ["PO-R42", "PAAD_SADIS", "Elder's self-blessing triggered prematurely", "Reject transition", "Identify the platform and follow the four actions in order."],
  ["PO-R43", "PAAD_SADIS", "Blessing sequence completed", "Allow Ngopak Bawar", "Identify the platform and follow the four actions in order."],
  ["PO-R44", "NGOPAK_BAWAR", "Taya missing from Bawar", "Prevent performance validation", "Inspect the Bawar, hanging Taya and Sadis on its floor."],
  ["PO-R45", "NGOPAK_BAWAR", "Sadis missing from Bawar floor", "Prevent performance validation", "Inspect the Bawar, hanging Taya and Sadis on its floor."],
  ["PO-R46", "GONDANG_OGUONG", "Pinyigar incorrectly positioned", "Reject formation", "Check the order of the performers and the Pinyigar’s equipment."],
  ["PO-R47", "GONDANG_OGUONG", "Pinyimong incorrectly positioned", "Reject formation", "Check the order of the performers and the Pinyigar’s equipment."],
  ["PO-R48", "GONDANG_OGUONG", "Dayung Boris positioned ahead of Pinyimong", "Reject formation", "Check the order of the performers and the Pinyigar’s equipment."],
  ["PO-R49", "GONDANG_OGUONG", "Sadis assigned to incorrect hand", "Correct equipment arrangement", "Check the order of the performers and the Pinyigar’s equipment."],
  ["PO-R50", "GONDANG_OGUONG", "Birarang bells assigned to incorrect hand", "Correct equipment arrangement", "Check the order of the performers and the Pinyigar’s equipment."],
  ["PO-R51", "RITUAL_DANCE", "Incomplete dance round", "Do not increase completed-round count", "Observe each full circuit around the Bawar."],
  ["PO-R52", "RITUAL_DANCE", "Fewer than four complete rounds", "Prevent final offering", "Observe each full circuit around the Bawar."],
  ["PO-R53", "RITUAL_DANCE", "Four complete rounds performed", "Permit final ceremonial call", "Observe each full circuit around the Bawar."],
  ["PO-R54", "FINAL_OFFERING", "Final offering attempted before ceremonial call", "Reject transition", "Witness the Pinyigar’s call and placement of the offering."],
  ["PO-R55", "FINAL_OFFERING", "Offering placed correctly on Bawar", "Allow feasting", "Witness the Pinyigar’s call and placement of the offering."],
  ["PO-R56", "AJANG_EXCHANGE", "Ajang exchange attempted before feast", "Prevent exchange", "Receive the gifts prepared by the elder and exchange one with each designated participant."],
  ["PO-R57", "AJANG_EXCHANGE", "Duplicate designated Ajang exchange", "Prevent repeated counting", "Receive the gifts prepared by the elder and exchange one with each designated participant."],
  ["PO-R58", "CLEARING_BORI_ORAN", "Bori Oran cleaning incomplete", "Prevent closing transition", "Help clean the gathering area before the Pinyigar establishes the Pakuob."],
  ["PO-R59", "CLEARING_BORI_ORAN", "Pakuob establishment attempted prematurely", "Retain current state", "Help clean the gathering area before the Pinyigar establishes the Pakuob."],
  ["PO-R60", "PORIS_DECLARATION", "Player attempts to leave Kupuo during Poris", "Restrict movement", "Remain in the Kupuo until four full days have passed."],
  ["PO-R61", "PORIS_DECLARATION", "Gawia day excluded from countdown", "Flag incorrect time calculation", "Remain in the Kupuo until four full days have passed."],
  ["PO-R62", "PORIS_DECLARATION", "Four complete days observed", "Complete Poris sequence", "Remain in the Kupuo until four full days have passed."]
].map(([id, fsmState, condition, expectedResult, feedback]) => ({
  id, ritualId: "gawia-poris-oran", fsmState, condition, expectedResult, feedback,
  validationStatus: "unit-tested",
  implementation: id === "PO-R60" ? "simulation/rules/oran-rules.js#constrainKupuo" : "simulation/fsm/oran-fsm.js#transitionRitual"
}));

const papauRules = [
  ["PP-R01", "bori-gawia-construction", "Bori Gawia incomplete", "Prevent ceremonial progression", "Finish all three hut tasks."],
  ["PP-R02", "material-discovery", "Incorrect banana skin condition", "Reject selection", "Look for old black banana skins."],
  ["PP-R03", "material-discovery", "Whole egg selected instead of eggshell", "Reject selection", "Look for empty shells."],
  ["PP-R04", "material-discovery", "Incorrect traditional material identified", "Provide corrective feedback", "Inspect the labelled materials."],
  ["PP-R05", "material-discovery", "Required preparation activities incomplete", "Retain preparation state", "Complete the journal."],
  ["PP-R06", "material-discovery", "Preparation completed", "Allow progression", "Join the Gawia Chief."],
  ["PP-R07", "jumuo-simongi", "Incorrect basket selected", "Reject selection", "Find the spirit basket."],
  ["PP-R08", "jumuo-simongi", "White cloth missing from displayed arrangement", "Reject identification", "Look for white cloth."],
  ["PP-R09", "jumuo-simongi", "Incorrect contents identified", "Provide corrective feedback", "Look for Tubi Sabud."],
  ["PP-R10", "jumuo-simongi", "Correct Jumuo Simongi identified", "Allow participant assignment", "Accept the covered basket."],
  ["PP-R11", "procession-formation", "Ceremonial head carrier positioned first", "Accept position", "The head carrier leads."],
  ["PP-R12", "procession-formation", "Jumuo Simongi carrier positioned second", "Accept position", "Take the middle position."],
  ["PP-R13", "procession-formation", "Sanang carrier positioned third", "Accept position", "The gong accompanies you from behind."],
  ["PP-R14", "procession-formation", "Incorrect participant order", "Prevent departure", "Review the procession order."],
  ["PP-R15", "procession-formation", "One participant missing", "Prevent departure", "Choose all three roles."],
  ["PP-R16", "procession-formation", "All participants correctly positioned", "Begin Papau", "Leave the hut together."],
  ["PP-R17", "papau-field-exploration", "Player moves too far from procession", "Display movement guidance", "Stay between the two participants."],
  ["PP-R18", "papau-field-exploration", "Agricultural clearing visited", "Record unique location", "Clearing recorded."],
  ["PP-R19", "papau-field-exploration", "Previously visited clearing entered again", "Maintain unique location count", "This clearing is already recorded."],
  ["PP-R20", "papau-field-exploration", "Required clearing skipped", "Prevent return-stage completion", "Visit every clearing in turn."],
  ["PP-R21", "papau-field-exploration", "Sanang accompaniment interrupted", "Pause progression until NPC accompaniment is restored", "Wait for the Sanang."],
  ["PP-R22", "papau-field-exploration", "All designated clearings visited", "Allow return to Bori Gawia", "Return to the Bori Gawia."],
  ["PP-R23", "sadis-preparation", "Participating family missing a basket", "Reject preparation completion", "Match one basket to every family."],
  ["PP-R24", "sadis-completion", "Unequal ceremonial shares", "Reject distribution", "Give each family one equal share."],
  ["PP-R25", "sadis-preparation", "Duplicate family allocation", "Prevent additional assignment", "Each assignment is unique."],
  ["PP-R26", "sadis-completion", "Blessing attempted before offerings completed", "Reject transition", "Complete the offerings first."],
  ["PP-R27", "pinyigar-blessing", "Lunch attempted before blessing", "Prevent lunch", "Witness the blessing before lunch."],
  ["PP-R28", "community-lunch", "Sadis distributed before lunch ends", "Reject distribution", "Wait for the end of lunch."],
  ["PP-R29", "jumuo-safekeeping", "Jumuo Simongi transferred to incorrect recipient", "Reject transfer", "Find the Dayung Borih."],
  ["PP-R30", "jumuo-safekeeping", "Jumuo Simongi handed to Dayung Borih", "Accept transfer", "The basket is safe in the attic."],
  ["PP-R31", "jumuo-safekeeping", "Jumuo Simongi retrieval attempted prematurely", "Restrict interaction", "Wait for the proper ceremonial occasion."],
  ["PP-R32", "pakuob-establishment", "Pakuob established before all participants leave", "Prevent establishment", "Wait for everyone to leave."],
  ["PP-R33", "pakuob-establishment", "Player attempts to enter field during Poris", "Restrict movement", "Remain outside the clearings."],
  ["PP-R34", "poris-observation", "Fewer than four days completed", "Maintain prohibition", "Observe four full days."],
  ["PP-R35", "poris-observation", "Player attempts to remove Pakuob independently", "Reject interaction", "Only the Pinyigar may lift the barrier."],
  ["PP-R36", "pakuob-removal", "Four days completed without bad omen", "Allow Pinyigar to remove barrier", "The Pinyigar may lift the barrier."],
  ["PP-R37", "poris-observation", "Bad omen reported", "Refer matter to Pinyigar", "Report the concern to the Pinyigar."],
  ["PP-R38", "remedial-ritual-required", "Bad omen reported and player attempts to resume farming", "Prevent automatic reopening", "The community awaits guidance."],
  ["PP-R39", "farming-resumed", "Pakuob removed through the appropriate outcome", "Restore agricultural access", "Follow your family into the fields."]
].map(([id, fsmState, condition, expectedResult, feedback]) => ({
  id, ritualId: "gawia-papau-singai", fsmState, condition, expectedResult, feedback,
  validationStatus: "unit-tested",
  implementation: ["PP-R33", "PP-R39"].includes(id)
    ? "simulation/scene/papau-formation.js#constrainPapauFields"
    : "simulation/fsm/papau-journey.js#createPapauJourney"
}));

// The 33 scenarios in the Annah Rais storyline describe observable simulation behaviour.
const panggahRules = [
  ["GP-R01", "ritual-readiness", "Incorrect year of the last recorded Gawai Panggah", "Reject ritual initiation", "Annah Rais last celebrated Gawai Panggah in 1990.", "validatePanggahReadiness"],
  ["GP-R02", "ritual-readiness", "Month outside July or August", "Reject ritual initiation", "Choose July or August.", "validatePanggahReadiness"],
  ["GP-R03", "ritual-readiness", "Paddy still present", "Reject ritual initiation", "Wait until the fields are empty.", "validatePanggahReadiness"],
  ["GP-R04", "ritual-readiness", "Qualified Dukun unavailable", "Reject ritual initiation", "Qualified Dukun must be available.", "validatePanggahReadiness"],
  ["GP-R05", "ritual-readiness", "All readiness requirements fulfilled", "Allow progression", "Preparations can begin.", "validatePanggahReadiness"],
  ["GP-R06", "item-collection", "Incorrect bamboo colour", "Reject selected object", "Find yellow bamboo.", "transitionPadawanJourney"],
  ["GP-R07", "item-collection", "Pogang does not match documented appearance", "Reject selection", "Look for Pogang coloured with turmeric.", "transitionPadawanJourney"],
  ["GP-R08", "item-collection", "Pulut does not match documented appearance", "Reject selection", "Look for yellow Pulut.", "transitionPadawanJourney"],
  ["GP-R09", "item-collection", "Required material missing", "Prevent preparation completion", "Find all twelve materials.", "hasAllPanggahMaterials"],
  ["GP-R10", "item-collection", "Duplicate material collected", "Maintain unique item count", "You have already collected this material.", "transitionPadawanJourney"],
  ["GP-R11", "item-collection", "All twelve materials identified", "Complete collection task", "Meet the Dukun.", "hasAllPanggahMaterials"],
  ["GP-R12", "dukun-taboo-training", "Dukun walks under clothesline", "Restrict movement", "Walk around the clothesline.", "constrainPadawanPosition"],
  ["GP-R13", "dukun-taboo-training", "Dukun attempts to feed pig", "Reject action", "The Dukun must avoid feeding pigs.", "canDukunFeedAnimal"],
  ["GP-R14", "dukun-taboo-training", "Dukun attempts to feed chicken", "Reject action", "The Dukun must avoid feeding chickens.", "canDukunFeedAnimal"],
  ["GP-R15", "dukun-taboo-training", "Dukun attempts to feed duck", "Reject action", "The Dukun must avoid feeding ducks.", "canDukunFeedAnimal"],
  ["GP-R16", "dukun-taboo-training", "Dukun selects Rebung", "Reject food selection", "The Dukun must avoid Rebung.", "canDukunEatFood"],
  ["GP-R17", "dukun-taboo-training", "Dukun selects Paku", "Reject food selection", "The Dukun must avoid Paku.", "canDukunEatFood"],
  ["GP-R18", "sebbang-sarang-procession", "Villager enters central pathway during procession", "Restrict movement", "Leave the middle of the passage clear.", "constrainPadawanPosition"],
  ["GP-R19", "sebbang-sarang-procession", "Villager remains at side", "Allow observation", "Watch from the side of the longhouse.", "constrainPadawanPosition"],
  ["GP-R20", "sebbang-sarang-procession", "Procession incomplete", "Prevent premature transition", "Wait until all the Dukun enter the Panggah.", "transitionPadawanJourney"],
  ["GP-R21", "sebbang-sarang-procession", "Dukun have entered Panggah", "Complete procession stage", "Learn about Tengkorak Panggah.", "transitionPadawanJourney"],
  ["GP-R22", "perih-restrictions", "Visitor attempts to enter during Perih", "Reject entry", "Visitors must wait for Biya.", "canVisitorEnterVillage"],
  ["GP-R23", "perih-restrictions", "Villager attempts to leave house", "Restrict movement", "Stay inside until Biya.", "constrainPadawanPosition"],
  ["GP-R24", "perih-restrictions", "Villager attempts to leave village", "Restrict movement", "Travel must wait for Biya.", "canVillagerLeaveVillage"],
  ["GP-R25", "perih-restrictions", "Villager attempts to bathe in river", "Reject interaction", "Bathing in the river must wait for Biya.", "canBatheInRiver"],
  ["GP-R26", "perih-restrictions", "Perih has lasted fewer than four days", "Maintain restrictions", "Observe all four days.", "transitionPadawanJourney"],
  ["GP-R27", "began-sandek", "Four days completed and Biya reached", "Lift restrictions", "Biya lifts the village restrictions.", "transitionPadawanJourney"],
  ["GP-R28", "biya", "Villager leaves house after Biya", "Permit movement", "Step outside through the doorway.", "constrainPadawanPosition"],
  ["GP-R29", "guna-offering", "Attempt to enter ceremonial sequence before Guna offering", "Reject transition", "Witness the offering at Guna first.", "transitionPadawanJourney"],
  ["GP-R30", "began-sandek", "Began Sandek occurs outside Perih", "Reject transition", "Observe Began Sandek during Perih.", "transitionPadawanJourney"],
  ["GP-R31", "biya", "Pak Biya begins before Biya", "Reject transition", "Wait for Biya.", "transitionPadawanJourney"],
  ["GP-R32", "pak-biya", "Nyaruok attempted before Pak Biya", "Reject transition", "Join the gathering at Pak Biya first.", "transitionPadawanJourney"],
  ["GP-R33", "historical-reflection", "All ceremonial stages completed", "Allow completion", "The ceremony has ended. Its story remains.", "transitionPadawanJourney"]
].map(([id, fsmState, condition, expectedResult, feedback, check]) => ({
  id, ritualId: "gawai-panggah-annah-rais", fsmState, condition, expectedResult, feedback,
  validationStatus: "unit-tested",
  implementation: check === "transitionPadawanJourney"
    ? "simulation/fsm/padawan-journey.js#transitionPadawanJourney"
    : "simulation/rules/padawan-rules.js#" + check
}));

const rules = [
  ...oranRules,
  ...papauRules,
  // MS-R01–14 describe simulation behaviour. Cultural validation is separate.
  {
    id: "MS-R01", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "HOUSEHOLD_REPRESENTATIVE",
    condition: "The player has yet to accept the role.",
    expectedResult: "Require the three conversations and acceptance.",
    feedback: "Speak with your elder and represent your family.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R02", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "The player selects a Julang.",
    expectedResult: "Accept the brass tray.",
    feedback: "Find the Biji Padi.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R03", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "The player selects a Tampi.",
    expectedResult: "Accept the woven winnowing tray.",
    feedback: "Find the Biji Padi.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R04", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "The player selects an ordinary plate.",
    expectedResult: "Keep the current tray choice.",
    feedback: "Look for a Julang or Tampi.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R05", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "The tray has no paddy seeds.",
    expectedResult: "Block the move to the display.",
    feedback: "Collect the paddy seeds and place them in the tray.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R06", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "Biji Padi are placed in the selected Julang or Tampi.",
    expectedResult: "Allow Sajen exploration.",
    feedback: "Learn about the eleven Sajen.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R07", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "PADDY_PREPARATION",
    condition: "The player mistakes Beras for Biji Padi.",
    expectedResult: "Keep the seeds uncollected.",
    feedback: "Beras is uncooked rice. Biji Padi are paddy seeds.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R08", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "HOUSEHOLD_VALIDATION",
    condition: "A player tries to skip the review.",
    expectedResult: "Require the household checks and an explicit review.",
    feedback: "Review the tray with your family elder.",
    validationStatus: "unit-tested", implementation: "simulation/rules/serian-rules.js#validateHousehold"
  },
  {
    id: "MS-R09", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "SANGGAR_DISCOVERY",
    condition: "The Sanggar has not been inspected.",
    expectedResult: "Block the welcome until the structure has been found.",
    feedback: "Inspect the Sanggar on the Tanju Gawai.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R10", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "TRADITIONAL_PROCESSION",
    condition: "The procession has not finished.",
    expectedResult: "Require the welcoming call and the arrival of the performers.",
    feedback: "Join the call and follow the performers.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R11", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "BIREHE_CEREMONY",
    condition: "Birehe presentation is attempted before Tabur.",
    expectedResult: "Require the invitation before presentation.",
    feedback: "Observe Tabur before the unseen guests are served.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R12", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "COMMUNITY_DANCE",
    condition: "The player steps outside the formation.",
    expectedResult: "Pause participation and observation.",
    feedback: "Return to the circle around the Sanggar.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R13", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "COMMUNITY_DANCE",
    condition: "Fewer than two Mipis ceremonies have been witnessed.",
    expectedResult: "Keep the dance active.",
    feedback: "Stay with the gathering to witness both Mipis ceremonies.",
    validationStatus: "unit-tested", implementation: "simulation/fsm/serian-journey.js#transitionSerianJourney"
  },
  {
    id: "MS-R14", ritualId: "gawai-mparing-sawa-kampung-pichin", fsmState: "COMMUNITY_DANCE",
    condition: "The household representative has danced and witnessed both Mipis ceremonies in the gathering.",
    expectedResult: "Unlock the closing reflection.",
    feedback: "Reflect on the harvest with your elder.",
    validationStatus: "unit-tested", implementation: "simulation/rules/serian-rules.js#canFinishDance"
  },
  ...panggahRules,
  {
    id: "PANGGAH-006", ritualId: "gawai-panggah-annah-rais", fsmState: "symbolic-ceremony",
    condition: "The sacred expression is educational text only and historical offering imagery is non-graphic.",
    expectedResult: "No casual/repeatable command or graphic action is available.",
    feedback: "Read about the symbolic ceremony while it takes place off screen.",
    validationStatus: "unit-tested", implementation: "simulation/ui/padawan/app.js#renderTasks"
  },
  {
    id: "PANGGAH-008", ritualId: "gawai-panggah-annah-rais", fsmState: "guna-offering",
    condition: "No verified reference establishes Guna’s exact appearance or location.",
    expectedResult: "Do not reconstruct or place Guna as a factual landmark until a reference is supplied.",
    feedback: "Guna’s appearance and location require a verified cultural reference.",
    validationStatus: "requires-expert-validation", implementation: "simulation/knowledge/gawai-panggah.json#visualConstraints"
  }
];

export const RULE_CATALOG = Object.freeze(rules.map((rule) => Object.freeze(rule)));

export function getRitualRules(ritualId) {
  return RULE_CATALOG.filter((rule) => rule.ritualId === ritualId);
}
