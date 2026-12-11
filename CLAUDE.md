# Study Hub

A multi-subject learning hub (landing page → subjects → level-tagged modules). First app: the
interactive 3D Human Body Atlas (Three.js + React + TypeScript + Vite, shadcn/ui + Tailwind v4,
Jotai, XState, Dexie). Live: https://jorgeramos.github.io/human-body-atlas/

**Always load the `learning-hub` skill first** (hub, catalogue, levels, adding modules, deployment).
For work inside the anatomy atlas also load **`body-builder`** (architecture, coordinate conventions,
content standards, definition of done).

## Commands

- `pnpm dev` — dev server on http://127.0.0.1:5180
- `pnpm typecheck` · `pnpm test` · `pnpm coverage` (100% thresholds on model/content/logic)
- `pnpm assets` — re-download/process HRA models and regenerate vessel centerlines
- `pnpm build` — production build

## Working agreements

- Reference study content (in `src/modules/*/content`) is separate from the user's personal notes
  (Dexie/IndexedDB). Never mix them.
- State: Jotai atoms for app state (localStorage via `atomWithStorage` where useful), XState for modes.
- UI panels keep fixed footprints; scrolling happens inside panels.
- Conventional commits, no AI attribution trailers.
