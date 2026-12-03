# Local public-platform implementation

> **Historical implementation snapshot.** Keep the original claims tied to their recorded verification date. For current CMS and product status see [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) and the [readiness roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md).

The approved plan covers the public renderer, governed CMS, immutable static publishing, media, lead handoff, local deployment rehearsal and acceptance evidence. Production and staging are excluded.

## Acceptance register

| Area | Required evidence | Status |
| --- | --- | --- |
| Shared presentation boundary | Import check; public/OS builds | Public boundary check passed for 33 files; API, worker and public builds passed; OS typecheck passed |
| Reference fidelity | Desktop/mobile screenshots and inspected responsive states | Nine widths passed without overflow; desktop/mobile inspected. Clean original hero and portrait assets and final visual acceptance remain open |
| CMS and preview | Edit, review, isolated preview, conflict detection | Page/publication conflict detection and review permission verified against PostgreSQL. Authenticated OS page editor and private iframe preview passed, including loaded portrait blobs and persistent noindex. Private token, no-store and unauthenticated rejection passed |
| Publishing | Frozen snapshot, HTML artifacts, atomic activation, rollback | Real render, frozen capture, draft isolation, failed-build preservation and snapshot rollback passed |
| Media | Variants, private drafts, retained release references | Approved portrait variants generated; static copies and file hashes verified; public byte-range response passed. S3 export remains explicitly blocked |
| Leads | Validation, receipt, retries, ownership, calendar, qualified intake | Browser submission persisted and visible to authenticated staff. Replay, cross-firm rejection, concurrent appointments/intakes and conversion gate passed. Local SMTP capture verified |
| Local rehearsal | Real database/Redis, local release server, recovery | Isolated migrated PostgreSQL, Redis and Mailpit running. Caddy origins returned 200. Cold database-outage recovery and isolated backup restore passed |
| Launch readiness | Approved original assets and verified business claims | Future launch gate |

Existing website migration history is preserved. Manifest JSON can hold complete release snapshots without rewriting applied migrations. Reference-derived assets remain development assets. No provider delivery, staging or production success is implied by local checks.

## Evidence from 10 September 2026

- `apps/api/test/website-integration.test.cjs`: passed against `kka_public_local`, including a deliberate unsupported-block build failure and rollback. These failed fixture releases remain in the local release history as evidence.
- API foundation/JSON suite: six tests passed, covering scoped permissions, CSRF and JSON preservation/validation.
- `scripts/check-public-editor.mjs`: authenticated OS navigation to Pages, saved-draft preview, private portrait decoding and noindex passed. Ordinary page links target the configured local public origin.
- `scripts/check-public-browser.mjs`: passed at 360, 390, 430, 640, 768, 1024, 1280, 1440 and 1920 pixels. No browser page errors; menu, validation, persisted receipt, staff visibility, reload, 404, preview token access and media ranges passed.
- Browser evidence: `.artifacts/public-browser/result.json`, with a dated screenshot directory. Public JavaScript: approximately 136.84 KB gzip in the checked build.
- `scripts/check-public-recovery.mjs`: cold-started a separate site process with an unreachable database and verified the cached release HTML and its static media.
- `scripts/check-public-backup.mjs`: restored a fixture dump into `kka_public_restore_1789058203223`, matched key table counts and verified every file in the active release. Evidence: `.artifacts/public-backup/kka_public_restore_1789058203223/verification.json`. This covers the isolated database and active artifact, not a full production storage/retained-history restore.

## Mobile navigation and clean workspace checks

The mobile navigation now renders outside the header's backdrop-filter containing block. Its opaque full-height sheet uses the same 1200px breakpoint as the menu trigger and scrolls in short landscape viewports. Local release 14 contains the fix.

`scripts/check-public-menu.mjs` passed on the published site at 360, 390, 430, 640, 768, 1024 and 1200 pixels, both at the top and after scrolling. It checks viewport coverage, opaque background, navigation visibility, scroll locking, Escape/focus restoration, landscape scrolling and desktop resize. Screenshots: `.artifacts/public-menu/1789059150286`.

The workspace-resolution repair adds composite references for contracts, database and document-engine, with a dependency-ordered package build before root typechecking. A separately installed copy with no pre-existing `dist` directories passed `pnpm typecheck`, the full `pnpm build`, and all six document-engine tests. After cleaning build output again, standalone document-engine typechecking also passed. The main checkout also passed the six API foundation/JSON tests and browser-test typechecking. See [document-engine build instructions](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/packages/document-engine/README.md). These local checks do not imply a completed remote CI run or document workflow acceptance against the CI database.

## Remaining acceptance work

The platform is not yet claimed fully launch-ready. Outstanding work includes clean original visual assets and final reference acceptance, exhaustive accessibility/performance checks, scheduled-publish and interrupted-worker recovery, redirect history, publication video/caption management and playback fixtures, complete role-by-role CMS acceptance, and a full retained-history/storage backup restoration. External delivery and all staging/production work remain outside this local scope.

Use [the local rehearsal runbook](16_LOCAL_REHEARSAL.md) for startup, data isolation, publishing and recovery commands.

## Lawyer-friendly Website & Growth slice (11 September 2026)

The internal management workspace now has structured Settings, Pages, Content, Forms, Media, Publishing, and live preview controls. The work is documented in [the lawyer-friendly management UI plan](18_LAWYER_FRIENDLY_MANAGEMENT_UI_PLAN.md). Typechecking, API schema tests, and public client/SSR builds pass. Authenticated management-browser acceptance is prepared but requires a seeded local admin session and remains unclaimed here.
