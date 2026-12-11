# Human Body Atlas

Interactive 3D human-body study guide for a medical student (Three.js + React + TypeScript + Vite,
shadcn/ui + Tailwind v4, Jotai, XState, Dexie).

**Always load the `body-builder` skill (`.claude/skills/body-builder/SKILL.md`) before working here.**
It holds the architecture, coordinate conventions, content standards and definition of done.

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
