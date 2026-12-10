# KKA Current Release State

**Current review date:** 2026-12-09<br>
**Source-audit revision:** `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` on `main`<br>
**Implementation base:** `9db3f2bb492e6d26d186253d00e59029091407b4`<br>
**Candidate branch:** `firmos-v2.1-operational-completion-2026-12-03`<br>
**Verified implementation commit:** `0bb2ba5e15c195671e831829d238e6d2eb5902a9` (not pushed)<br>
**Evidence boundary:** Source inspection, public CI history, and dated local candidate checks below. Authenticated browser and real-worker document acceptance used isolated synthetic test infrastructure. No current remote candidate CI, live VPS, external provider delivery, or authenticated production journey was exercised.

> This is the current implementation and acceptance register. The 2026-09-13 evidence below is retained as historical verification and does not establish current passing status. The [adopted v2.1 roadmap](self-service/11_IMPLEMENTATION_ROADMAP.md) and [acceptance tracker](self-service/acceptance_tracker.csv) control forward delivery.

> **Committed implementation-base changes (2026-12-03):** revision `9db3f2b` includes updates to the Help Center, role tours, onboarding copy, and UI inventory audit script. The Help Center now has chapter 17 for Website Studio and publishing. These changes postdate the `de743ac8` source audit and have not passed a fresh full acceptance run; do not treat them as release accepted.

> **Implementation progress (2026-12-03):** on `firmos-v2.1-operational-completion-2026-12-03`, intake conversion, authoritative matter detail/stage handoff, and task create/update/status/dependency flows are server-wired. Task UI uses canonical API records and waits for server confirmation; the API enforces firm/matter scope, active same-firm assignee/reviewer access, prerequisite completion, dependency-cycle safety, and permissioned, reasoned overrides. Direct new-client creation shortcuts now route through intake. At that dated checkpoint, `pnpm --filter @kka/api test:access` passed 124/124; API and web typechecks and the full monorepo build passed (with Vite large-chunk warnings). PostgreSQL-backed communications, intake, matter-stage and task tests are wired into CI, but local database acceptance did not execute because the Docker engine was unavailable and the gates were disabled. Authenticated browser persistence, reload and second-session acceptance remain open. These slices are SOURCE-WIRED, not release-accepted.

> **Implementation progress (2026-12-05):** implementation commit `922c481` wires court outcome recording through Calendar, Court Operations, Matter Detail and Mobile Quick Actions to the server-confirmed transaction. Database fixture cleanup is in `67a33bf`. The transaction records the outcome and any explicitly requested next event, official deadline/revision, locked deadline event, preparation task, matter update and audit. Stable queue job IDs and replay support allow calendar queue retry without duplicating legal records; queue failure is reported separately after the legal transaction commits. UI controls require `calendar.manage`; Calendar offers retry for pending queue insertion, Court Operations directs staff there, and Mobile requires an existing unrecorded court event. The latest local access suite passed 126/126, API and web typechecks passed, and `pnpm build` passed with existing large-chunk warnings. A fresh PostgreSQL 18 test database received all 23 migrations; communications, intake conversion, matter-stage, task lifecycle and court outcome database acceptance tests each passed 1/1. Authenticated browser and full candidate CI evidence remain pending. The current worker does not deliver events to external providers: it marks them `NOT_CONFIGURED` or `ADAPTER_NOT_IMPLEMENTED`, which Calendar now displays. CT-01 is SOURCE-WIRED, not release-accepted; provider delivery is separate work.

> **Implementation progress (2026-12-09):** commit `0b390f6` fixes the Prisma model/schema drift for `MeetingSeries.defaultAttendeeIds` without adding a migration; Prisma validation passes and schema-to-isolated-database diff reports no difference. T-03 now passes authenticated browser acceptance: conflict/KYC prerequisites, partner-only approval, UI conversion to one canonical matter, persistence in a separate session, and idempotent replay. The database test verifies no placeholder client email. The full local Playwright suite passed 29/29, the real-worker document suite passed 13/13, browser test typecheck passed, repository typecheck passed, and the monorepo build passed with existing large-chunk warnings. Local browser evidence used the cached Chromium 158 binary rather than the CI-installed browser build. DOM-01 is VERIFIED-LOCAL; other core-spine items remain pending their own acceptance. Remote candidate CI has not been rerun on this commit.

> **Implementation progress (2026-12-09, continued; commit `0bb2ba5`):** T-04, T-05 and T-06 now have authenticated browser acceptance. The full local Playwright suite passed **32/32** with the cached Chromium 158 executable. T-04 verifies a real required-task gate blocks transition, the API rejects bypass, the resolved transition persists, and the receiving advocate acknowledges from another browser session. T-05 verifies task creation, dependency and notification persistence, dependency blocking, official deadline edit rejection, completion and reload/second-session persistence. T-06 verifies outcome, next hearing, locked deadline event and preparation task persistence; reload and second-session visibility; idempotent replay; and 403 denial for a finance-role user without `calendar.manage`. The document/worker PostgreSQL suite passed **13/13** again; the 5 December isolated database tests remain the evidence for matter/task/court database acceptance, including court audit and queue retry/failure. MAT-04, TASK-01 and CT-01 are VERIFIED-LOCAL; MAT-03 remains SOURCE-WIRED because browser matter-edit, stale-write and edit-authorization checks are open. The full candidate CI, external calendar provider, production, restore and firm UAT gates remain open.

## Current readiness snapshot — 2026-12-09

| Area | Source-reviewed state | Acceptance state |
|---|---|---|
| Repository and architecture | The reviewed `main` revision contains the React 19/Vite 6 web app, NestJS/Fastify API, Prisma/PostgreSQL, Redis/BullMQ worker, shared contracts, and public-site app. | Architecture presence is not release acceptance. |
| CI and authorization | Historical source-audit run [#77](https://github.com/davemusau00/KKA/actions/runs/35467381500) failed at authorization. The latest retrieved candidate attempt [#47317930188](https://github.com/davemusau00/KKA/actions/runs/47317930188), on the earlier `e6b1297` revision, failed its Prisma migration/schema-diff step because the Prisma model omitted a default already present in the migration. The model now matches the isolated database; local access tests pass 126/126. | **Candidate pipeline pending.** Full remote predeployment must run on the new commit, including database and browser gates. The historical authorization failure does not by itself establish a live access vulnerability. |
| Matter, intake, and tasks | Intake records and conversion hydrate and mutate through the API; conversion returns canonical matter IDs and validates partner/firm/branch assignments. Matter detail edits use strict server DTOs and stale-write checks. Stage gates, transitions, handoffs and acknowledgments are server-backed. Task create/edit/status/dependency actions use canonical API records; dependency gates, cycle checks and reasoned overrides run server-side. | **DOM-01/T-03, MAT-04/T-04 and TASK-01/T-05 VERIFIED-LOCAL.** Browser acceptance proves intake gates and replay, a blocked then saved stage handoff with recipient acknowledgment, and task/dependency/deadline behavior after reload and in another session. **MAT-03 is VERIFIED-LOCAL** at `931ee72`. The browser tests verify saved fields after reload and in another session, a conflict on a stale draft, and finance read access with write denial. General matter creation and other legal workspace mutations remain unaccepted. |
| Court filing and service | Court Operations and the matter stages record manual registry filing, service attempts, and affidavit filing using exact document versions and server audit. The current workflow records actions performed outside FirmOS. | **T-07 manual filing and service verified locally** at `023817b`. DOM-02 remains SOURCE-WIRED because pre-trial compliance is open. Candidate CI and firm acceptance are pending. |
| Court outcome propagation | Calendar, Court Operations, Matter Detail and Mobile Quick Actions use the server outcome mutation. The transaction writes canonical linked records; replay is idempotent. Calendar queue jobs have stable IDs and a pending queue insertion can be retried without duplicating the outcome. | **CT-01/T-06 VERIFIED-LOCAL.** Browser and PostgreSQL evidence cover linked records, reload, second-session visibility, replay and permission denial. External provider delivery is not implemented and remains separate work; a queued job is not proof of provider completion. |
| Court filing, pre-trial, recovery, closure | Inspected workspaces save through context state; connected-mode handlers block some operations without a connected server mutation. | **Operational blockers** until connected end-to-end or clearly unavailable with no apparent success. |
| Documents | A legacy document explorer retains browser Data URL handling; server-side private versioned storage and authorized download paths exist. | **Unaccepted** until visible upload, retrieval, review, and version flows use the protected server path. |
| Communications access | The predicate assertion now matches channel-level fields; the latest access suite passes 126/126 and the PostgreSQL visibility truth table passes locally. Both are wired into CI. | **Source/unit and local database evidence pass;** full candidate CI and browser acceptance remain pending. Do not infer a production access defect or claim end-to-end closure until those gates pass. |
| Finance, approvals, reports, portal, and remaining legal workspaces | Backend capabilities and UI integrations differ by workflow; this review did not run authenticated end-to-end acceptance. | **Acceptance incomplete.** Validate each enabled operation against authoritative records and current permissions. |
| Website & Growth | Structured page/content/forms/media editing, preview, publishing history, and release publishing are present. The local 32-test browser suite passed, including template publication/generation and responsive Website & Growth checks. The reviewed Page Editor still has unsaved-work and linked-resource error gaps. | **Existing CMS foundation; T-16 Page Editor and broader publication acceptance remain.** |
| Homepage hero slider | Existing website section types include `HERO` and `HERO_JUSTICE`; no dedicated multi-slide contract/editor type was found. | **Proposed.** Extend the current contracts, editor, public renderer, snapshots, and release tests. |
| Help and onboarding | The implementation base includes a Help Center with 17 manual chapters, role-based tours, and server-persisted onboarding progress. | **Existing foundation; committed guidance changes remain unverified. Contextual help and firm setup centre remain planned.** |
| Production and recovery | This review did not inspect live infrastructure or execute a restore. | **Not proven.** Production deployment, provider delivery, staff UAT, and recovery-drill evidence remain separate release gates. |

### Current release decision

Do not classify the reviewed revision as fully production-accepted. Run the complete candidate CI, prove the critical operational workflows, and complete deployment, recovery, integration, and staff acceptance gates before unrestricted operational use. Health endpoints, rendered screens, local builds, or unit tests alone do not close those gates.

### Current source references

- Frontend state and local mutation paths: [`AppContext.tsx`](../apps/web/src/context/AppContext.tsx).
- Court filing, pre-trial, recovery, closure, and document workspaces: [`apps/web/src/components/matters/workflows`](../apps/web/src/components/matters/workflows) and [`DocumentsWorkspace.tsx`](../apps/web/src/components/documents/DocumentsWorkspace.tsx).
- Website section contract and editor: [`website.ts`](../packages/contracts/src/website.ts) and [`websiteEditorModels.ts`](../apps/web/src/components/website/websiteEditorModels.ts).
- Existing assistance surfaces: [`HelpCenterWorkspace.tsx`](../apps/web/src/components/help/HelpCenterWorkspace.tsx), [`GuidedTourEngine.tsx`](../apps/web/src/components/onboarding/GuidedTourEngine.tsx), and [`OnboardingWizard.tsx`](../apps/web/src/components/onboarding/OnboardingWizard.tsx).

---

## Historical verification evidence — last recorded 2026-09-13

The following sections preserve the prior verification record. Treat their test counts and passing statements as evidence from that date only; refresh them on a current candidate revision before using them for release decisions.

**Historical status date:** 2026-09-13
**Repository:** `davemusau00/KKA`

---

## Implemented and Locally Accepted

- **Core Topology & Monorepo Foundation**: React web application (`@kka/web`), NestJS/Fastify API (`@kka/api`), Prisma 7/PostgreSQL data layer (`@kka/database`), document rendering engine (`@kka/document-engine`), Redis sessions/queues, BullMQ worker (`@kka/worker`), shared contracts (`@kka/contracts`), Docker topology, and Caddy reverse proxy configuration.
- **Clean Bootstrap & Boundary Protections**: Explicit firm/branch/admin inputs, atomic creation, demo database refusal, session boundary protections, CSRF token validation, host-only cookies, and production startup validation recorded in [PROJECT_STATE.md](PROJECT_STATE.md).
- **Comprehensive Object-Level Authorization (`RecordAccessService`)**:
  - Shared `RecordAccessService.matterWhere(user)` strictly composes `AND: [matterScope, ...]` across matter lists/details, search queries, clients, tasks, documents, audit logs, and notification reads.
  - Firm scoping, explicit matter access rows, and team memberships are evaluated; `matter.access_manage` operates as the administrative override.
  - Restricted matter reads and writes fail closed (404/403). Document downloads enforce metadata resolution, access checks, and audit recording before opening storage.
  - Verified by 94 tests in `pnpm --filter @kka/api test:access` across 21 test suites.
- **Intake Conversion & Matter Lifecycle**:
  - Server-side conflict/KYC gates, firm scoping, automated sequential numbering (`{firm}/{practice}/{year}/{seq:5}`), transactional creation, initial stage assignment, and communication channel creation.
  - Matter updates, stage validations, stage transitions, and handoff acknowledgements (`acknowledgeHandoff`) enforce object-level matter access before mutation.
- **Client & Task Security**:
  - Client updates require visibility into at least one associated matter (`matters: { some: matterWhere }`).
  - Task creation, updates, status changes, archiving, and dependency resolution enforce matter access; cross-matter dependencies and non-firm assignees are rejected.
- **Notification Visibility & Queuing Integrity**:
  - Notifications are filtered by matter access on read.
  - Recipient matter access is verified before notification persistence and re-checked by the worker before external queueing; queued jobs are cancelled if access is revoked.
- **Atomic Court Outcome Propagation**:
  - `POST /calendar/events/:id/court-outcome` executes entirely within a single Prisma `$transaction`:
    1. Updates the calendar event with outcome status and directions.
    2. Creates the next scheduled court event if a date is provided.
    3. Records a legal deadline with `courtOrderOverride: true`, `riskLevel: 'CRITICAL'`, and `immutable: true`.
    4. Records the initial immutable deadline revision (`DeadlineRevision`).
    5. Creates a locked calendar event (`editPolicy: 'LOCKED'`) for the filing deadline.
    6. Generates a critical preparation task (`priority: 'CRITICAL'`) due 3 days prior to the official deadline.
    7. Updates matter `nextAction` and `lastActivityAt`.
    8. Persists the `CourtOutcomeRecord` and writes an audit event.
    9. Handles concurrency and duplicate retries via P2002 catch, returning the canonical record.
  - Verified in `test/calendar-outcome.test.ts`.
- **Legal Deadlines Engine**:
  - Supports `CALENDAR_DAYS`, `BUSINESS_DAYS`, and `MANUAL` calculations.
  - Explicit source tracking, legal-rule codes, excluded dates, responsible/escalation users, court order overrides, and immutable revision history (`DeadlineRevision`).
  - Verified in `test/deadlines.test.ts`.
- **Ledger-Grade Finance & Client Trust Separation**:
  - Strict fund separation: Journals reject mixed `CLIENT` and `OFFICE` funds unless explicitly marked as `FUND_TRANSFER`.
  - Balanced debit/credit enforcement (`debit === credit > 0`), exclusive debit/credit per line, and sequential voucher numbering (`KKA/JV/{year}/{seq:6}`).
  - Dedicated `POST /finance/transfers` workflow for balanced, idempotent transfers between accounts.
  - Payment receipt clearing: `POST /finance/receipts/:id/clear` distinguishes cleared from uncleared funds, enforces reconciliation permissions, and records clearing references.
  - Ledger period locks: Prevent postings and receipts within locked date intervals.
  - Reconciliation locks: Reconciliations derive period ledger balances, validate statement items, prevent duplicate source references, and block completion while items remain unmatched.
  - Settlement position: `GET /finance/matters/:matterId/settlement-position` derives cleared client receipts, issued fee notes, disbursed expenses, and calculates proposed residual funds.
  - Verified in `test/finance-access.test.ts`.
- **Identity Lifecycle & Session Administration**:
  - Staff invitations: Single-use hashed invite tokens, atomic claim, user activation, password establishment, and automatic revocation of superseded replacement invites.
  - Frontend invite acceptance: Fully wired at `/auth/invite` via `InviteAcceptancePage.tsx`.
  - Password reset: Expiring single-use hashed reset tokens, URL-carried token handling, session revocation, and audit tracking.
  - Admin session control: `GET/POST /auth/users/:userId/sessions|revoke-sessions` allows firm administrators to inspect active sessions and revoke server-held sessions with Redis cleanup.
  - Verified in `test/invite-lifecycle.test.ts`.
- **Personal Injury Backend Conversion**:
  - Complete server-side endpoints in `PersonalInjuryController` and `PersonalInjuryService`:
    - Profile (`PUT /personal-injury/:matterId/profile`)
    - Vehicles (`POST /personal-injury/:matterId/vehicles`)
    - Witnesses (`POST /personal-injury/:matterId/witnesses`)
    - Evidence (`POST /personal-injury/:matterId/evidence`)
    - Injuries (`POST /personal-injury/:matterId/injuries`)
    - Treatments (`POST /personal-injury/:matterId/treatments`)
    - Medical Reports (`POST /personal-injury/:matterId/medical-reports`, `PATCH .../:reportId`)
    - Liability & Quantum (`PUT /personal-injury/:matterId/liability-quantum`)
    - Negotiations (`POST /personal-injury/:matterId/negotiations`)
    - Hearing Brief (`PUT /personal-injury/:matterId/hearing-brief`)
    - Judgment (`PUT /personal-injury/:matterId/judgment`)
    - Recovery Actions (`POST /personal-injury/:matterId/recovery-actions`)
    - Settlement (`PUT /personal-injury/:matterId/settlement`)
    - Closure (`PUT /personal-injury/:matterId/closure`)
  - Shared matter-access policy applied to all reads and writes; material mutations audited.
  - Frontend `LiabilityQuantumWorkspace.tsx` wired to server endpoints; other PI screens have truthful empty states in non-demo mode.
  - Verified in `test/personal-injury-access.test.ts`.
- **Operations, HR & Procurement Integrity**:
  - HR Leave: Date-only inputs, assigned policy calendars, holiday exclusions, front-loaded/month-end accrual with proration, carryover caps, and derived balances from persisted requests.
  - Departments: Firm-scoped with active-manager validation.
  - Procurement: Requisitions with firm-scoped idempotency keys, GRN/delivery receipt reference constraints, asset custody assignment constraints (1 open per asset), and receipt-to-asset / receipt-to-expense linkages.
  - Verified in `test/operations-leave-calculation.test.ts`, `test/organization-departments.test.ts`, and `test/operations-procurement-integrity.test.ts`.
- **Continuous Integration Gate**:
  - `.github/workflows/predeployment.yml` validates Prisma schema, runs typechecking, compiles production builds, executes API foundation tests, document engine tests, the complete `test:access` suite (94 tests), clean bootstrap test, migrations, and Playwright browser acceptance.

---

## Implemented, Acceptance Incomplete

- **Frontend Workspace Server Hydration**:
  - While backend endpoints are complete for Personal Injury, Court operations, and Finance, several frontend workspaces (`IncidentEvidenceWorkspace`, `MedicalManagementWorkspace`, `ClaimNegotiationWorkspace`, `SettlementDistributionWorkspace`) still retain demo-mode toggles and are being converted to direct TanStack Query / API client hooks.
- **Provider Integrations & Real Delivery**:
  - External providers (SMTP email delivery, Africa's Talking SMS, WhatsApp Business API, Judiciary CTS e-filing, Daraja M-Pesa API) have stubbed/mock adapters and fallback handling, but live provider delivery requires production credentials and network provisioning.
- **Client Portal Extended Workflows**:
  - Portal grants and access scoping are enforced server-side. Public client onboarding, SMS magic link delivery, and self-service document uploading require end-to-end browser verification.
- **Bundle Optimization**:
  - Frontend production build succeeds, but route-level code-splitting is recommended to reduce initial chunk size.

---

## Not Implemented or Explicitly Deferred

- **Explicitly Deferred Platform Features**:
  - MFA / TOTP enrollment (deferred to post-core).
  - OIDC / SSO enterprise authentication.
  - OCR full-text search indexing on uploaded documents.
  - Retention policies and cryptographic document timestamping.
  - Multi-node high availability (single VPS deployment is the target architecture).
- **Deployment-Dependent Gates (Require Live VPS)**:
  - Staging and production VPS provisioning.
  - Live domain DNS, Let's Encrypt TLS certificates, and secure cookie validation.
  - Live bank statement imports and M-Pesa statement reconciliation.
  - Real firm data migration dry run and firm-wide legal staff UAT.
  - Disaster recovery drill: 1-hour RPO / 4-hour RTO restoration test on a replacement VPS.

---

## Acceptance Contract

A slice may move to **implemented and locally accepted** only when all of the following are evidenced:

1. A browser mutation writes an authoritative server record.
2. The record survives reload and is visible to a second authorized session.
3. Unauthorized, inactive, and cross-firm access is rejected server-side.
4. Failed, stale, duplicate, and concurrent requests have explicit behavior.
5. Material mutations create audit events.
6. API, service, and browser tests cover desktop, tablet, mobile, keyboard, loading, empty, and failure states.
7. Typecheck, build, and `git diff --check` pass.

## Release Gates

Truthfulness, identity, authorization, matter integrity, PI completion, court/document cohesion, ledger correctness, deployment, recovery, monitoring, migration, UAT, and CI are independent gates. Passing compilation or rendering a screen does not close any of them.
