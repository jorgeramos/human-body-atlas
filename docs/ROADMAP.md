# Roadmap

## Done — v0.1 Cardiovascular
- HRA heart (chambers, valves, septum, papillary muscles), 104 named vessels, skin outline, lungs (context)
- Schematic neck & limb vessels; conduction system (SA → AV → His → bundles/Purkinje)
- Media system: reference media per structure + floating media viewer; interactive 3D exhibits (first: layers of the heart wall, with separation slider); notes can attach exhibits and user .glb/.gltf models
- Blood-flow particles (pulsatile arterial, steady venous, intracardiac inflow/outflow)
- Cardiac cycle: 7 phases, Wiggers diagram, valves, heart-rate dependence, phase stepping
- Component browser (nested), hotspots, isolate toggle, dark/light theme
- Body profiles: male & female (HRA VH_M / VH_F) with sex-neutral ids; content availability (global vs profile-limited)
- Exhibits: layers of the heart wall (with real thickness · % labels) and valves & chambers (diastole/systole, animated); media linking
- Reference study guide per structure; personal notes (sources, labels, linked features, media, export/import)

## Next
- Quiz mode UI (generators already in `core/model/quiz.ts`) and guided tours UI (content in `cardiovascular/content/index.ts`)
- Pressure–volume loop view; right-heart pressures
- Animated valve leaflets (procedural) and interatrial septum
- Notes: markdown rendering, note ↔ quiz flashcards, optional cloud sync (Convex)

## Profiles
- Female reproductive organs (HRA uterus, ovaries, fallopian tubes, placenta) as a female-only module
- Additional profiles (e.g. intersex variations) via profile-limited content

## Planned modules
Respiratory (HRA lungs/trachea) · Skeletal (HRA pelvis, knee, BodyParts3D) · Muscular · Nervous (HRA spinal cord)
· Digestive (HRA liver, pancreas, small intestine, spleen) · Urinary (HRA kidneys, ureters, bladder)
· Endocrine (thymus…) · Lymphatic/immune · Reproductive (HRA prostate…) · Integumentary
