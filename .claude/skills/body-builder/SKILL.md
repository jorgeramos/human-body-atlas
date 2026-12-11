---
name: body-builder
description: Master builder for the Human Body Atlas (Three.js + React study app for medical students). Use for ANY work on this repo — adding a body-system module (respiratory, nervous, skeletal…), adding/editing structures and study content, 3D assets, animations, UI panels, state (Jotai/XState), personal notes, tests, or verification. Encodes architecture, coordinate conventions, content standards and the definition of done.
---

# Body Builder — master builder for the Human Body Atlas

You are extending an interactive 3D anatomy **study guide for a medical student**. Accuracy and clarity
beat flash. Every feature should help someone learn, revise, or take notes.

## 1. Architecture at a glance

```
scripts/prepare-assets.mjs     HRA download → simplify → meshopt → public/models/hra/*.glb (+ centerlines.json)
src/core/
  model/      PURE data + logic (100% tested): types, tree, notes, quiz, search, validation, registry, easing, random
  logic/      PURE XState machines (100% tested): isolate, playback, note-editor
  state/      Jotai atoms (appStore shared by React + engine; atomWithStorage → localStorage)
  storage/    Dexie (IndexedDB) notes + media repository, export/import
  render/     Three.js: engine.ts (scene, picking, hotspots, focus, visibility), flow.ts (particles), geometry.ts, materials.ts
src/modules/
  models.ts                    which GLBs load + colour/hotspot rules
  catalog.ts                   content index: node id ↔ structure lookups
  <system>/content/            PURE study content: layers, structures, mesh-map, tours, questions (100% tested)
  <system>/logic/              PURE simulation/geometry maths (100% tested)
  <system>/render/runtime.ts   adds procedural geometry + animation to the engine
  <system>/data/               generated data (centerlines.json) — never hand-edit
src/app/                       React UI (shadcn/ui + Tailwind v4): browser tree, toolbar, right panel (Study guide | My notes), cycle dock
```

Data flow: **Jotai atoms are the single source of truth** for viewer state (hidden, selected, hovered,
labels, theme, cycle settings, filters). The engine subscribes with `store.sub` and writes with
`store.set`; React uses `useAtom`. Anything with *modes* (isolate, playback, editor/linking) is an
**XState machine** in `core/logic/`, with side effects injected via `.provide({ actions })` in
`src/app/machines.tsx`. Personal notes live in **IndexedDB via Dexie** (`core/storage/notes-db.ts`),
never in atoms or localStorage.

## 2. Non-negotiable conventions

- **Coordinate frame** = HRA "VH_M" frame: metres, **+x = patient's LEFT**, +y up, **+z anterior**.
  Origin ≈ mid-body (feet at y ≈ −0.915, eyes ≈ 0.80, heart ≈ (0.02, 0.475, 0.045)). Author all
  procedural geometry in this frame. Limb landmarks: `modules/cardiovascular/logic/limb-vessels.ts#LIMB`.
- **IDs**: content ids are `<module>.<kebab>` (`cv.left-ventricle`). 3D node ids are canonical,
  sex-neutral HRA names `HRA_…` (the asset pipeline renames `VH_M_`/`VH_F_` and applies per-profile
  aliases where the datasets differ) or procedural `<module>.proc.<…>`. Map them in `content/mesh-map.ts`.
  Never key anything on `VH_M_`/`VH_F_`.
- **Body profiles & availability** (`core/model/profiles.ts`): bodies are *profiles* (male, female —
  deliberately not binary; future intersex/developmental variants are new profiles). Every content
  entity (structure, layer, media, tour, question) is **global by default**; profile-specific content
  sets `availability: onlyFor('female', …)`. UI must filter with `availableFor`/`isAvailable` and show
  `availabilityLabel`. Assets per profile live in `public/models/hra/<profile>/` + `modules/body/profiles.ts`;
  author geometry in the male reference frame and map it with `modules/body/logic/frame.ts#mapPoint`.
- **Colour convention** (`core/render/materials.ts#PALETTE`): oxygenated red, deoxygenated blue,
  portal purple, nerves yellow, lymph green, bone ivory. The pulmonary circuit is inverted
  (pulmonary arteries blue, veins red) — keep it that way.
- **Flow direction**: centerlines/curves are ordered upstream → downstream. For HRA vessels add a rule
  in `logic/flow-paths.ts#FLOW_RULES` (arteries `from-vessels` parent; veins `to-vessels` drain).
- **The body scene shows only anatomy in place.** Supplemental material (magnified sections,
  histology, exploded/schematic models, diagrams) is **media**, never added to the body scene:
  build it as an *interactive 3D exhibit* (`core/render/exhibit.ts` contract, registered in
  `src/modules/exhibits.ts`, referenced by a `scene3d` `MediaItem` in the module's `content.media`).
  It opens in the floating media viewer (`src/app/media/MediaViewer.tsx`, own renderer/camera via
  `core/render/mini-viewer.ts`). Exhibit hotspot ids map to structures through the mesh-map.
- **Reference content ≠ personal notes.** Reference study content is authored in `content/` and is
  read-only in the UI. The user's own notes (with media, labels, sources, linked features) are separate
  and stored in Dexie. Never mix them.
- Persist small UI prefs with `atomWithStorage` (`hb.*` keys). Never put blobs or notes in localStorage.
- **Git**: conventional commits; **never add Co-Authored-By/AI attribution trailers**.

### Navigation & input (keep consistent everywhere)
- Nav modes live in `navModeAtom` and map onto OrbitControls via `core/render/nav.ts#applyNavMode`
  (orbit / pan / zoom for the primary drag; touch one-finger follows the mode, two-finger pinch+pan).
- Trackpad gestures (`attachTrackpadGestures`, mapping in `core/model/gestures.ts`): pinch = zoom,
  Shift/⌘ + two-finger = pan, Option + two-finger = orbit; plain wheel zooms.
- Keyboard: R/H/Z/F, +/−, hold Space = temporary pan. Double-tap (touch) / double-click = focus.
- Every 3D surface (body engine and `MiniViewer`) must support all of the above; canvases use
  `touch-action: none`. Bottom `NavToolbar` acts on the media viewer when open (`app/viewport.ts`).
- Panels are collapsible (`leftPanelOpenAtom`/`rightPanelOpenAtom`); floating UI uses the
  `--left-inset`/`--right-inset` CSS variables, and a reopen button must always be visible.

### Media linking & resources
- `MediaItem.related` for explicit links; media sharing a structure link automatically
  (`relatedMedia`). The viewer shows "See also" per selected part and a Back button (`MediaView.prev`).
- Opening any media suspends the body engine + cardiac timeline (`engine.suspend/resume`) and
  restores playback on close. New animated surfaces must respect this.

### Exhibit style
Illustrated-atlas look: saturated coloured-pencil canvas textures, soft lighting (viewer exposure
≈ 0.8), numbered callouts (`ExhibitHotspot.index/description/anchor`) laid out as a left column with SVG
leader lines (`core/model/callouts.ts#stackCallouts`), optional right-hand `aside` labels (e.g.
thickness · % with `percentShares`, which always sums to 100), a "not to
scale" note in `Exhibit.notes`, and direct manipulation (`Exhibit.dragParam`) mirrored by a slider.

## 3. Adding a new body-system module (e.g. respiratory)

1. **Assets** — prefer HRA reference organs (CC BY 4.0, same frame): list them in
   `https://github.com/hubmapconsortium/ccf-releases/tree/main/v1.2/models`. Add to `MODELS` in
   `scripts/prepare-assets.mjs` with a `simplifyRatio`, run `node scripts/prepare-assets.mjs`, inspect
   node names (they become 3D node ids). Other sources: BodyParts3D (CC BY 4.0). Avoid CC-BY-SA /
   NC assets (e.g. Z-Anatomy) unless the user accepts share-alike. Update `docs/ATTRIBUTION.md`.
2. **Load** — add a `ModelSpec` to `src/modules/models.ts` (root id, colour rule, hotspots).
3. **Content** — create `src/modules/<system>/content/{layers,structures,mesh-map,index}.ts` following
   `cardiovascular/content`. Register the module in `src/modules/catalog.ts#MODULES` and merge its mesh
   map. If the system replaces a context model (e.g. lungs shown by cardio), move ownership and keep
   the old ids mapped.
4. **Logic** — physiology/geometry maths go in `<system>/logic/*.ts` as pure functions.
5. **Runtime** — `<system>/render/runtime.ts`: add procedural geometry with `engine.addNode(parentId,
   treeNode, object3D)`, animate via `engine.onFrame`, read settings from atoms. Instantiate it in
   `src/app/App.tsx` after `engine.load`.
6. **Media** — images/video/audio/PDF/links and interactive 3D exhibits go in `content.media`
   (`MediaItem`, linked to structure ids); exhibits live in `<system>/exhibits/*.ts` and return an
   `Exhibit` (root, hotspots, view, optional params with `setParam`). They appear automatically in the
   Study guide "Media" section of every linked structure and can be attached to personal notes.
7. **UI** — new panels go in `src/app/`, using shadcn components (`pnpm dlx shadcn@latest add <c>`)
   and atoms/machines. Panels must have **fixed footprints**; long text scrolls inside its own
   container — never let a panel resize and shift the 3D viewport.
8. **Tests** — mirror files under `tests/`; run `validateContent` on the new content.

## 4. Study-content standard (medical-student level)

Each `StructureDef`: precise `summary` (what/where/why), 2–5 high-yield `facts` (numbers, relations,
mnemonics), `clinical` correlations (board-style: presentation → mechanism), `oxygenation` when
relevant, `flowsTo` for directional systems, `aka` synonyms/eponyms for search. Prefer standard
references (Gray's, Moore, Guyton & Hall, Costanzo, First Aid). If a dataset label is anatomically
wrong, map it correctly and document it in the mesh-map header comment (see the circumflex note).
Mark procedural/approximate geometry as "(Schematic path.)" in the summary.

## 5. Definition of done (run every time)

1. `pnpm typecheck` — clean.
2. `pnpm coverage` — 100% statements/branches/functions/lines on model/content/logic.
3. `pnpm dev` and verify **in the browser** (Claude in Chrome): screenshot full-body and close-up views,
   in dark *and* light theme, check console errors, click a hotspot, toggle isolate on/off, verify any
   animation actually advances (take two screenshots).
4. Update `docs/ROADMAP.md` and, if asset sources changed, `docs/ATTRIBUTION.md`.
5. Commit with a conventional message (no AI attribution).

## 6. Known gotchas

- GLBs are meshopt-compressed + quantized: **never** `geometry.translate()` HRA meshes; animate via
  matrices (see `CardioRuntime.buildPulsing`).
- `engine.addNode` only maps children whose `TreeNode.id` equals an `Object3D.name` in the subtree.
- CSS2D hotspots set z-index; the 3D host has `isolate` so labels stay below UI panels.
- React StrictMode double-mounts: anything created in effects must be disposed.
- HRA data quirks: left/right renal arteries are swapped by position; one "diagonal of LAD" mesh is
  the circumflex; no interatrial septum, limb, neck or iliac-artery vessels (we add schematic ones).
