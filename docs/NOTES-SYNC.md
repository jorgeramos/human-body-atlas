# Personal notes: local today, synced later

## Today (no accounts)
- Notes + media live in the browser's IndexedDB (Dexie, `human-body-notes` DB, schema v3), per device
  and per **origin** (`https://jorgeramos.github.io`). Changing the path (repo rename) keeps them;
  changing the **domain** does not — export first.
- The app requests persistent storage (`navigator.storage.persist()`) once notes exist and shows a
  backup reminder (`backupStatus` in `core/model/notes.ts`) until an export is made / after changes.
- Risks: clearing site data, private browsing, and Safari's ~7-day eviction of script storage for
  sites not added to the Home Screen.

## Compatibility guarantees (keep these!)
- Note ids are UUIDs; `createdAt`/`updatedAt` are ISO timestamps → idempotent upserts. Merge rule
  (`planImport`): write only new or strictly newer notes — an older backup never overwrites edits.
- Every note has `context` = PERMANENT opaque hub ids (`{ module: 'mod_…' }`, or `{ subject: 'sub_…' }`
  for subject-level notes). Subject is derived from the module. Retired ids resolve through
  `SUBJECT_ALIASES` / `MODULE_ALIASES` (`noteContext`), so renames/moves never touch stored notes.
- `topic` is the note's free-text discipline (was `subject` in v1).
- Deletion lifecycle: **Trash** (`trashedAt`, content kept, restorable for `TRASH_DAYS` = 30) →
  **deletion record** (`deletedAt`, content/links/media wiped; created by Delete forever, Empty Trash,
  or automatic expiry on app load). Trash/restore/delete all bump `updatedAt`, so newest-wins
  propagates them through imports and future sync; an older copy can never resurrect a deletion.
  Backups include trashed notes and deletion records. Never hard-delete a note row.
- Import shows a summary (added / updated / up to date). Backup copies of notes deleted here after the
  backup are listed and only come back via an explicit **Restore anyway** (`restoreDeleted` →
  `reviveNote` stamps them newest).
- Linked features use canonical ids (`HRA_…`, `cv.…`); legacy ids are migrated (`canonicalFeatureIds`).
- Export bundle v2: `{ format: 'study-hub-notes', version: 2, notes, media(dataURLs) }`. `parseBundle`
  still reads v1 (`human-body-notes`) and normalises it (`normalizeNote`). Bump `version` for breaking
  changes and keep reading every older version.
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

## Verified lifecycle (2026-12-10)
Create (incl. image attachment) → export → wipe IndexedDB → import → SHA-256 of canonical notes and of
media bytes identical to the backup; legacy v1 backup imports with newest-wins (no overwrite).
Dev builds expose `window.__studyHub.exportBundle()` for automated checks (native Save dialogs can't be driven).
