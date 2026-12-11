---
name: learning-hub
description: Master builder for the Study Hub repo — a multi-subject learning platform (medicine/anatomy, science, math, history…) with modules tagged by education level (K-12, college years, graduate/medical school). Use for ANY work on this repo: landing page, catalogue, subjects, adding a new learning module/app, level tagging, routing, deployment. For the 3D anatomy atlas specifically, also load the `body-builder` skill.
---

# Learning Hub — master builder

The repo is a **hub of learning apps**. The landing page (`src/hub/Landing.tsx`) lists **subjects**
and their **modules**; each module is tagged with the **education levels** it suits and opens a
code-split **app** at a hash route. The first app is the 3D anatomy atlas (cardiovascular system) —
see the `body-builder` skill for everything inside it.

## Map
```
src/main.tsx                 Root: Jotai Provider, theme, hash routing, lazy APPS registry
src/hub/model/levels.ts      Level taxonomy (K, grades 1–12, college Y1–Y4, graduate, medical school) + formatLevels
src/hub/model/catalog.ts     SUBJECTS, MODULES (status available|planned, levels, route, tags) + filter/sort/validate
src/hub/Landing.tsx          Landing page: level picker (persisted), search, subject chips, module cards
src/hub/router.ts            Hash router (GitHub Pages-safe): useHashRoute(), navigate()
src/hub/state.ts             Hub atoms (level, subject) + HUB_NAME
src/app/…, src/modules/…     The anatomy atlas app (body-builder skill)
```

## Permanent ids (read before touching the catalogue or notes)
- Subject/module ids are **opaque, machine-generated, permanent**: `node scripts/new-id.mjs mod` →
  `mod_…` (14 chars). Never hand-write, edit or reuse one; refer to them via `SUBJECT_IDS` /
  `MODULE_IDS` constants (the constant *keys* are code-only and can be renamed).
- Titles, routes and a module's subject can change freely. To retire an id, add `old → new` to
  `SUBJECT_ALIASES` / `MODULE_ALIASES` (never delete entries); routes use `ROUTE_ALIASES`.
- Anything stored (notes' `context`, favourites, hub filters, backups) holds ids, never names, and is
  read through the resolvers (`resolveModuleId`, `resolveSubjectId`, `noteContext`).

## Add a learning module
1. Add a `LearningModule` to `MODULES` in `src/hub/model/catalog.ts`: a generated `id` (add a `MODULE_IDS` handle),
   `subject`, `title`, `summary`, `levels` (use `levelRange('g9','g12')`, add `'med'`/`'grad'` explicitly),
   `tags`. Start as `status: 'planned'` (shown muted) until it works.
2. Build the app under its own folder (e.g. `src/apps/<subject>/<module>/`) exporting a component.
   Keep heavy dependencies inside the app so the landing page stays light.
3. Register it in `APPS` in `src/main.tsx` with `lazy(() => import(...))`, set `route` on the module
   and `status: 'available'`. Provide a "Back to the hub" control (`navigate('/')`).
4. `validateCatalog` (tested) must stay clean: known subject & levels, unique ids/routes, available ⇒ route.

## Add a subject
Append to `SUBJECTS` (id, name, description, accent colour, lucide icon name) and map the icon in
`Landing.tsx#ICONS`.

## Level tagging guidance
Tag the levels a module is *designed for* (content depth, vocabulary), not everything it could be
used by. The anatomy atlas is Grades 9–12 + College Y1–Y4 + Medical school (it was inspired by a 9th grader;
its reference notes are college/med depth — a simplified high-school reading level is a planned addition). Grade-school versions of a topic should
be separate modules (or profile/level-limited content inside an app), not one module tagged K-med.

## Conventions
- Pure model code (`model/`, `content/`, `logic/`) has 100% test coverage; UI is verified in the browser.
- Notes have a top-level home: `#/notes` (`src/hub/NotesPage.tsx`) browses/edits every note across
  subjects & modules without loading any module. Entering a module is always explicit ("Open module",
  or a linked structure → `pendingFocusAtom` + navigate; the module focuses it once ready). Shared
  notes UI works with or without a 3D engine (`useEngineOptional`, `NoteEditorProvider`). Module
  cards/rows show note counts that deep-link to `#/notes` filtered by module.
- Personal data (notes) stays on-device unless/until a backend with auth is added. Backup must stay a
  one-click action: the global `BackupMenu` (`src/app/notes/BackupMenu.tsx`, shared `useBackup` hook)
  appears in the landing header and every app toolbar — new apps must include it. Keep the export
  format compatible (see `docs/NOTES-SYNC.md`).
- Static hosting on GitHub Pages: hash routes only, `BASE_PATH` set by the deploy workflow, strict CSP
  in `index.html` (update it if an app needs a new source — never loosen `script-src` beyond 'self').
- Conventional commits, no AI attribution trailers. Definition of done: typecheck, coverage, browser
  check of the landing page and any touched app, then push (deploys automatically).
