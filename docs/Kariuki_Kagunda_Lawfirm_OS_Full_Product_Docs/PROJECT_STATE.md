# Project State and Release Evidence

> Current cross-domain status is maintained in [CURRENT_RELEASE_STATE.md](CURRENT_RELEASE_STATE.md). This file records dated verification evidence and remains the evidence ledger.

**Current review:** 2026-12-09<br>
**Source-audit revision:** `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` (`main`)<br>
**Implementation base:** `9db3f2bb492e6d26d186253d00e59029091407b4`<br>
**Review type:** Source and public CI-history review plus local candidate access, typecheck, build, isolated PostgreSQL/Redis/worker acceptance, and a 32-test authenticated browser suite. No production, external provider delivery, or restore-drill execution occurred.

The latest visible predeployment run on the source-audit revision failed at authorization and record-access regressions; the four preceding visible runs failed as well. The implementation base adds committed Help Center, tour, onboarding, and inventory-script changes that this run did not test. The detailed current source assessment and release gate are in [CURRENT_RELEASE_STATE.md](CURRENT_RELEASE_STATE.md). The adopted work sequence is in [the v2.1 implementation roadmap](self-service/11_IMPLEMENTATION_ROADMAP.md), with evidence tracked in [acceptance_tracker.csv](self-service/acceptance_tracker.csv).

## Implementation evidence - 2026-12-03

- `pnpm --filter @kka/api test:access`: 106 passed, 0 failed, 0 skipped after correcting the communications query-shape assertion.
- `pnpm --filter @kka/api test:access`: 112 passed, 0 failed, 0 skipped after wiring the intake create/conflict/KYC/partner-decision/decline/convert flow to server operations and adding approval-reset/partner-role regression coverage.
- `pnpm --filter @kka/api test:access`: **116 passed, 0 failed, 0 skipped** after adding server-side stage-gate, skipped-stage, assignment and partner-override checks.
- `pnpm --filter @kka/api typecheck` and `pnpm --filter @kka/web typecheck`: passed after the task lifecycle slice. A full monorepo build passed at the prior matter/stage checkpoint; rerun after the task changes before using it as a candidate release gate.
- Matter detail edits, stage gate validation, handoff transition and recipient acknowledgment now use canonical API records. DB-backed matter-stage acceptance is wired into CI but skipped locally because Docker Desktop's service is stopped. Browser persistence and second-session checks remain pending.
- Added a PostgreSQL-backed communications visibility truth table and CI invocation after migration/fixture setup. Local execution was skipped because this host has no PostgreSQL or Docker service. The CI result is pending.
- Added a PostgreSQL-backed intake conversion test and CI invocation for conflict/KYC prerequisites, same-firm active assignments, canonical matter creation, idempotent retry, private channel, parties and audit. Locally it was discovered and skipped because the test database URL/enable flag is not configured and Docker engine is stopped; it is not a pass.
- Intake conversion unit coverage does not replace T-03. No authenticated browser persistence/second-session run has been completed.
- Enabled the gated Website & Growth Playwright suite in the CI browser step. No full browser suite or complete predeployment workflow has run on this implementation branch yet.
- `pnpm --filter @kka/api test:access`: **119 passed, 0 failed, 0 skipped** at the intermediate task dependency-transition, override-permission/reason, and cycle-regression checkpoint; superseded by the latest 124-test candidate result below. Focused task tests passed 6/6 at that checkpoint.
- Task creation/update/status/dependency calls now send complete typed DTOs and hydrate canonical responses. Temporary task IDs and early success returns were removed. Server enforcement covers active same-firm assignees, matter visibility, incomplete prerequisite checks before starting/completing, cycle rejection, and dedicated permission plus written reason for a dependency override.
- Added `tasks-lifecycle.database.test.ts` and a CI PostgreSQL gate for create/update/dependency/status/override persistence. The local DB test was skipped because the gate and Docker database are unavailable; it is not a pass. Authenticated browser/reload/second-session acceptance remains pending.
- Latest candidate evidence: `pnpm --filter @kka/api test:access` **124 passed, 0 failed, 0 skipped**; API and web typechecks pass; full `pnpm build` passes with Vite large-chunk warnings for the web app and PDF worker. Four PostgreSQL-backed acceptance suites (communications, intake conversion, matter-stage transition and task lifecycle) are wired into CI, but local invocations were skipped because acceptance gates were disabled and Docker Engine was unavailable. Do not treat those as passing database evidence. New-client shortcuts that bypass intake were removed; authenticated browser persistence/reload/second-session checks and full candidate CI remain open.

## Implementation evidence - 2026-12-05

- Candidate implementation commit `922c481` was checked with `pnpm --filter @kka/api test:access`: **126 passed, 0 failed, 0 skipped**. API and web typechecks passed. `pnpm build` passed across the monorepo; Vite emitted large-chunk warnings for the web app and PDF worker.
- Court outcome propagation uses one server transaction for the outcome, requested next court event, explicitly supplied court-directed official deadline and immutable revision, locked deadline calendar event, optional preparation task, matter activity/next action, and audit event. Duplicate submissions return canonical saved records and do not create duplicates.
- Calendar queue insertion occurs after commit with stable `court-outcome-{eventId}` job ID. A queue outage is returned as `RETRY_REQUIRED` without implying the legal write failed. Replays retry only a still-PENDING event. Calendar shows a retry action; Court Operations directs staff to Calendar on queue failure; Mobile Quick Actions selects an existing unrecorded court event. These controls require `calendar.manage`.
- `pnpm prisma:migrate:deploy` applied all 23 migrations to a fresh disposable PostgreSQL 18 database. `test:communications-db`, `test:intake-db`, `test:matter-stage-db`, `test:tasks-db`, and `test:court-outcome-db` each passed **1/1, 0 failed, 0 skipped**. The first court-outcome and matter-stage runs exposed teardown foreign-key ordering; test-only cleanup was corrected in `67a33bf` and both scenarios passed on rerun.
- The disposable database was stopped and removed after those runs. Authenticated browser/reload/second-session acceptance and full candidate CI were not run. CT-01, T-03, T-04 and T-05 remain SOURCE-WIRED pending browser and CI evidence.
- External calendar provider delivery is not implemented. The worker records `NOT_CONFIGURED` or `ADAPTER_NOT_IMPLEMENTED`; Calendar now displays these states and does not equate a queued job with provider completion. Provider integration remains a separate pending capability.

## Implementation evidence - 2026-12-09

- Commit `0b390f6` aligns `MeetingSeries.defaultAttendeeIds` with the default already present in the applied migration. No migration was needed. `pnpm prisma:validate` passed and `pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` returned **No difference detected** against the isolated PostgreSQL 18 database.
- `pnpm --filter @kka/api test:documents` passed **13 tests, 0 failed, 0 skipped** with the local API, disposable PostgreSQL and Redis containers, and the actual worker image. Coverage includes private document assets, authorization, immutable versions, concurrency, structured generation, and DOCX/PDF output.
- `pnpm --filter @kka/web test -- --config playwright.local.config.ts` passed **29 tests, 0 failed**. This includes the T-03 browser path, separate authenticated session and canonical replay; branding/document workflows; template publication and queued generation; leave retries/layouts; Website & Growth at 360–1920px; and workspace route round-trips. The T-03 database acceptance previously passed and confirms no placeholder email is written.
- Browser tests use the locally cached Chromium 158 executable because the CI browser binary could not be downloaded on this host. This is local evidence; the remote candidate workflow still must run with its configured CI browser.
- `pnpm --filter @kka/web typecheck:tests`, `pnpm typecheck`, and `pnpm build` passed. The production build reports the existing large web-app and PDF-worker chunk warnings. Latest retrieved remote candidate run [#47317930188](https://github.com/davemusau00/KKA/actions/runs/47317930188) is a failure on the earlier `e6b1297` revision; no remote run includes commit `0b390f6`.
- At the 29-test checkpoint, DOM-01/T-03 advanced to **VERIFIED-LOCAL**. MAT-03/MAT-04/TASK-01 and CT-01 were still open for their own authenticated browser acceptance. Release CI, production/deployment, external providers and firm UAT remain unverified. No live data or public content was changed.

### Core workflow acceptance update - 2026-12-09 (`0bb2ba5`)

- `pnpm --filter @kka/web test -- --config playwright.local.config.ts` passed **32/32 tests** with cached Chromium 158. T-03/T-04/T-05/T-06 are included; Website & Growth responsive coverage runs with `RUN_WEBSITE_GROWTH_ACCEPTANCE=1`. `pnpm --filter @kka/web typecheck:tests` and `git diff --check` passed.
- T-04: the required-task gate blocks in the UI and rejects a direct API attempt; completing the task permits canonical stage advance; a second authenticated browser session acknowledges the saved handoff. The 5 December PostgreSQL scenario separately covers skip/cross-firm denial and idempotent recipient acknowledgment.
- T-05: UI task creation, dependency persistence, assignment notification, blocked dependent start, protected official deadline, completion and cross-session/reload persistence pass. The 5 December PostgreSQL lifecycle scenario verifies task edits, dependency-cycle rejection, and unauthorized force-complete denial.
- T-06: Calendar UI persists the court outcome and explicitly supplied next appearance, court-directed deadline and preparation task. The locked deadline event and linked records remain visible after reload and in a second authenticated session. Replay returns the same IDs, and a finance-role account without `calendar.manage` is denied. The 5 December PostgreSQL scenario verifies audit, atomicity and queue retry/failure; external provider delivery remains unavailable.
- The document/worker PostgreSQL suite passed **13/13** again and provisions the synthetic finance-role identity used by the permission-denial browser check. MAT-04, TASK-01 and CT-01 move to VERIFIED-LOCAL. MAT-03 stays SOURCE-WIRED pending matter edit, stale-write and edit-authorization browser coverage. Candidate CI and all live/provider/recovery/UAT gates remain open.

### 10 December 2026 ? Manual court filing and service

- Commit `023817b` connected Court Operations and the matter filing and service stages to authorized server records. New records use exact private document versions. Registry transitions and service writes include audit, and concurrent retries of one service attempt return the same attempt ID.
- Migration `20261209120000_court_t07_evidence_versions` adds nullable evidence fields and the service attempt replay key. Existing rows are preserved without assumed evidence versions.
- The T-07 PostgreSQL suite passed **7/7**, access regressions passed **128/128**, and the authenticated browser scenario passed **1/1**. Blank and existing isolated databases migrated, repeat deployment found nothing pending, and the blank schema comparison found no drift.
- The DOM-02 issue remains SOURCE-WIRED. Firm-approved pre-trial requirements still need persisted readiness evidence. Candidate CI and firm acceptance are pending.

### 10 December 2026 ? Matter detail acceptance

- Commit `931ee72` preserves the matter version from the moment the editor opens. The API rejects stale writes and the editor keeps the unsaved draft visible.
- `matter-details.spec.ts` passed against the isolated API and browser. It covers save, reload, a concurrent authorized write and finance read access with write denial. MAT-03 is **VERIFIED-LOCAL**.
- The final serial Chromium run passed **6/6** across T-03 through T-07 and MAT-03 at `35360a4`. Earlier runs encountered browser teardown and workspace hydration timeouts. Candidate CI remains open.

### 10 December 2026 - Matter document upload and retrieval

- Commit 6ad7ab0 connects Matter Documents to the existing private storage and version API. The matter stays fixed to the opened record, and the selected version downloads using the stored filename. When the initial file upload fails after the document record saves, staff can retry the upload on that record. A later file creates a separate immutable version.
- Chromium passed **15/15** across the document, court filing, pre-trial and branding regressions. T-10 verified the failed-first-upload retry, separate-session download of both originals byte-for-byte and cross-firm denial. The focused download authorization and audit suite passed **3/3**. The real-worker document suite passed **13/13**, including byte preservation of the original after controlled mark application. API build, web lint, browser test typecheck and web build passed.
- DOC-01/T-10 is **VERIFIED-LOCAL**. DOM-04 remains **SOURCE-WIRED** while staff submission, reviewer decisions for exact versions and candidate CI remain open.

### 10 December 2026 - Assigned document version review

- Commit `deedce0` connects review submission and decisions to an exact stored version. The assigned reviewer opens that version from Approvals, even after another version becomes current. Decisions and audit commit together. The existing document review model supports the workflow without a schema migration.
- The focused Chromium run passed **2/2** across T-10 upload/download and DOC-02 exact-version review. The isolated API and worker suite passed **14/14**, covering concurrent submissions and decisions, document confidentiality, changed-version and unassigned-reviewer denial, output generation and original preservation. The access suite passed **128/128**. API and web builds, web lint and browser test typecheck passed.
- The broader local Chromium run passed 36 of 37 scenarios. T-07 exposed an older fixture that attempted self-review. Commit 9949050 updates the fixture to use a second staff account and the exact-version API. The serial rerun passed **4/4** across T-07, T-10, DOC-02 and CT-04. Monorepo typecheck, build and public presentation boundary passed.
- DOM-04 is **VERIFIED-LOCAL**. APR-01 is **SOURCE-WIRED** for the document review portion of T-11. Other approval types and domain effects still need acceptance. Candidate CI and firm signoff remain open.

## Historical verification ledger — 2026-09-13

The material below records the state and test results last entered on 13 September 2026. It remains useful as dated evidence, but must not be described as a fresh verification of the reviewed December revision.

## Historical product and launch authority — 2026-09-13

The historical 13 September product/launch note linked to the roadmap available at that time. The current release decision remains in [CURRENT_RELEASE_STATE.md](CURRENT_RELEASE_STATE.md); the adopted v2.1 work order and exit gates are in [the implementation roadmap](self-service/11_IMPLEMENTATION_ROADMAP.md). The historical conversion plan and hostnames below are not evidence of current deployment or acceptance. Business writes remain online and server-confirmed; offline synchronization is deferred.

The implementation register for local-only conversion work is [LOCAL_ONLY_CONVERSION_PLAN.md](LOCAL_ONLY_CONVERSION_PLAN.md). It covers work that can be built and verified against the local API, PostgreSQL, Redis, worker and browser stack without deployment or external provider credentials.

This record supersedes the historical tier checklist. Backend module existence, a rendered screen, compilation and empty test runners do not establish a completed workflow. Branch names, deadlines, retention and accounting defaults in synthetic fixtures require firm approval.

## Implemented Increments and Evidence

| Increment | Implemented Behavior | Evidence and Verification |
|---|---|---|
| Authorization & Record-Access Scope | Uniform `RecordAccessService.matterWhere()` composition with `AND` operators; matter, task, client, finance, calendar, court, audit, and document access checks; role & permission decorators | `test:access` (94/94 passing tests) covering record-access, matter search, restricted reads/writes, notifications, and portal grants. |
| Court Outcome & Calendar Propagation | Atomic propagation in single `$transaction`: updates hearing, creates next court date, records court-directed deadline, creates locked deadline calendar event, generates preparation task, updates matter nextAction, writes audit record, handles P2002 replay | `test/calendar-outcome.test.ts`, `test/deadlines.test.ts`, `test/court-evidence.test.ts` passing. |
| Ledger-Grade Finance | Double-entry journals, balanced debit/credit lines, fund separation (`CLIENT` vs `OFFICE`), sequential numbering, idempotent transfers, cleared receipts, period locks, statement reconciliation, ledger-derived settlement position | `test/finance-access.test.ts` passing. |
| Identity & Session Administration | Single-use hashed invite claim, rate limiting, replacement revocation, user activation, password reset token validation, admin session inspection and revocation with Redis cleanup | `test/invite-lifecycle.test.ts`, `test/foundation.test.ts` passing. Frontend `InviteAcceptancePage` wired at `/auth/invite`. |
| Personal Injury Server Conversion | Server-backed endpoints for profile, vehicles, witnesses, evidence, injuries, treatments, reports, liability/quantum, negotiations, hearing brief, judgment, recovery, settlement, closure | `test/personal-injury-access.test.ts` passing; `LiabilityQuantumWorkspace.tsx` wired to server. |
| Operations, Leave & Procurement | Accrual rules, policy calendar, holiday handling, usage deduction, balance calculation, GRN receipt idempotency, asset custody constraints, vendor compliance, receipt-to-asset/expense linkage | `test/operations-leave-calculation.test.ts`, `test/operations-procurement-integrity.test.ts`, `test/operations-hr-access.test.ts` passing. |
| Branding & Document Engine | Persistent logo management, private marks/signatures, controlled PDF application, immutable drafts, approvals, queued DOCX/structured generation | `test:documents` (document workflows test suite), packaged converters, PDF generation. |
| Clean Bootstrap & Migrations | Explicit firm/branch/admin inputs; atomic creation; concurrent request serialization; demo database refusal; no credential/policy reset on repeat | `scripts/bootstrap.test.ts`, blank/repeat/upgrade migrations deployed to PostgreSQL. |
| Browser/API Security Boundary | Signed expiring CSRF tokens on login/invites and writes, exact-origin checks, credentialed images/favicon, host-only cookies, production startup validation | `test/foundation.test.ts`, CORS/CSRF middleware passing. |
| CI Pipeline Gate | Complete automated verification: Prisma validate, typecheck, monorepo build, public boundary check, worker Docker build, API tests, `test:access`, bootstrap test, migrations, Playwright browser suite | `.github/workflows/predeployment.yml` configured and executing `test:access`. |

---

## Historical verification run — 2026-09-13

- **Authorization & Record-Access Suite (`pnpm --filter @kka/api test:access`)**: **94 tests passed**, 0 failed, 0 skipped across 21 test suites:
  - `record-access.test.ts`, `notifications-access.test.ts`, `personal-injury-access.test.ts`, `audit-access.test.ts`, `finance-access.test.ts`, `calendar-access.test.ts`, `calendar-outcome.test.ts`, `tasks-access.test.ts`, `deadlines.test.ts`, `court-evidence.test.ts`, `invite-lifecycle.test.ts`, `onboarding-state.test.ts`, `operations-leave-calculation.test.ts`, `matter-search-access.test.ts`, `communications-access.test.ts`, `operations-hr-access.test.ts`, `operations-procurement-integrity.test.ts`, `organization-departments.test.ts`, `feature-flags.test.ts`, `portal-grants.test.ts`, `document-download.test.ts`.
- **Foundation & API Tests (`pnpm --filter @kka/api test`)**: **passed**.
- **Document Engine Tests (`pnpm --filter @kka/api test:documents`)**: **passed**.
- **Full Typecheck (`pnpm typecheck`)**: **passed** across all packages (`@kka/contracts`, `@kka/database`, `@kka/document-engine`, `@kka/api`, `@kka/worker`, `@kka/web`).
- **Full Production Build (`pnpm build`)**: **passed** across all packages.
- **Docker Compose Topology**: API, Worker, PostgreSQL 18, Redis 8.2, Caddy 2 reverse proxy defined in `infra/docker-compose.production.yml`.

---

## Remaining predeployment work at the 2026-09-13 review (historical)

| Phase | Description | Status |
|---|---|---|
| **Phase 0** | Capability register, server flags, CI access suite integration | **Completed** |
| **Phase 1** | Identity lifecycle (invites, password reset, session control), shared record-access | **Completed** (MFA deferred) |
| **Phase 2** | Matter lifecycle & stage handoffs, intake conversion gates | **Completed** |
| **Phase 3** | Calendar, atomic court outcome propagation, legal deadlines, court filing & service evidence | **Completed** |
| **Phase 4** | Communications channels & messages, access-safe notifications | **Completed** |
| **Phase 5** | Ledger-grade finance, fund separation, receipts, expenses, transfers, period locks, reconciliation, settlement position | **Completed** |
| **Phase 6** | HR & leave calculation, procurement integrity, asset custody, departments | **Completed** |
| **Phase 7** | Frontend workspace server hydration conversion for remaining PI sub-screens | **In Progress** |
| **Phase 8** | VPS production deployment, live provider credentials (SMTP, SMS/WhatsApp, CTS, Bank), and staff UAT | **Pending Deployment** |

---

## Deployment-dependent gates recorded 2026-09-13 (historical)

Separate staging/production provisioning, real-domain DNS/TLS/cookies/CORS/WebSockets, live provider credentials (SMTP, SMS gateway, Judiciary CTS), production imports and firm policy sign-off, accountable staff acceptance, and off-site backup restore drill remain open. Demonstrate at most one hour of data loss and restoration within four hours on the production VPS.

### 10 December 2026 - CT-04 pre-trial requirements

- Commit `1c3efa5` connects pre-trial requirements to saved court outcomes, official deadlines, tasks and exact document versions. The server derives evidence status on read and audits requirement writes. Staff verify the completeness of the directions and retain control of formal readiness.
- Additive migration `20261210110000_court_compliance_evidence` adds requirements with foreign keys to the existing evidence records. It applied to the prior isolated schema and a blank database. Repeat deploy reported no pending migrations, schema diff reported no drift, and fixture seeding passed.
- The isolated court database suite passed **9/9**. The focused Chromium regression passed **7/7** across T-03 through T-07 and MAT-03. The CT-04 scenario includes a failed save, a successful retry, task completion, refresh, and read with write denial in a second session at 390 px. Repository typecheck, web lint, browser test typecheck, API/web build, and Prisma validation passed.
- DOM-02 is **VERIFIED-LOCAL**. Direct CTS submission is unavailable. Formal readiness and candidate CI remain separate gates.
