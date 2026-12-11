# Personal notes: local today, synced later

## Today (no accounts)
- Notes + media live in the browser's IndexedDB (Dexie, `human-body-notes` DB, schema v2), per device
  and per **origin** (`https://jorgeramos.github.io`). Changing the path (repo rename) keeps them;
  changing the **domain** does not — export first.
- The app requests persistent storage (`navigator.storage.persist()`) once notes exist and shows a
  backup reminder (`backupStatus` in `core/model/notes.ts`) until an export is made / after changes.
- Risks: clearing site data, private browsing, and Safari's ~7-day eviction of script storage for
  sites not added to the Home Screen.

## Compatibility guarantees (keep these!)
- Note ids are UUIDs; `createdAt`/`updatedAt` are ISO timestamps → idempotent upserts, newest wins.
- Linked features use canonical ids (`HRA_…`, `cv.…`); legacy ids are migrated (`canonicalFeatureIds`).
- Export bundle: `{ format: 'human-body-notes', version: 1, notes, media(dataURLs) }`. Never rename the
  `format` string without accepting the old one in `parseBundle`; bump `version` for breaking changes.
- Dexie schema changes go through `version(n).upgrade(...)` — never edit an existing version.

## Migration plan (Convex + Better Auth)
1. Tables: `notes` (same fields + `userId`, indexes on `userId`, `userId+studiedOn`, `userId+features`),
   media in Convex file storage (`attachment.mediaId` → storage id).
2. All queries/mutations scoped to the authenticated user; per-user storage quota, max upload size,
   rate limits; invite code or school-domain sign-up for the first cohort.
3. First sign-in: if local notes exist → "Import N notes from this device". Upload with
   `upsert(id)`; skip if remote `updatedAt` ≥ local. Upload media blobs, rewrite `mediaId`s.
   The same importer accepts an exported bundle file (any device).
4. Afterwards Dexie becomes an offline cache: write locally, sync via a queue; `NotesRepository`
   stays the single UI-facing interface (swap `DexieNotesRepository` for a syncing implementation).
