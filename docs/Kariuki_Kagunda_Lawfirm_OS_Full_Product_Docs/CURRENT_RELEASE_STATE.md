# KKA Current Release State

**Current review date:** 2026-12-02<br>
**Reviewed repository revision:** `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` on `main`<br>
**Evidence boundary:** Read-only source review plus public CI history. No local tests, production database, live VPS, provider credentials, or authenticated production journeys were exercised for this review.

> This is the current implementation and acceptance register. The 2026-09-13 evidence below is retained as historical verification and does not establish current passing status. See the [Product Readiness and Self-Service Roadmap](docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for the sequenced work and acceptance targets.

> **Working-tree overlay (2026-12-03):** the documentation update also changes the in-app Help Center, guided tours, and onboarding copy, including a website and publishing chapter. These edits are not part of the reviewed revision or its CI run, and no application checks were run on them; do not treat them as released.

## Current readiness snapshot — 2026-12-02

| Area | Source-reviewed state | Acceptance state |
|---|---|---|
| Repository and architecture | The reviewed `main` revision contains the React 19/Vite 6 web app, NestJS/Fastify API, Prisma/PostgreSQL, Redis/BullMQ worker, shared contracts, and public-site app. | Architecture presence is not release acceptance. |
| CI and authorization | The latest visible predeployment run, [#77](https://github.com/davemusau00/KKA/actions/runs/35467381500), failed at authorization and record-access regressions; the four preceding visible runs also failed. | **Release blocked** until the failure is understood, corrected, and the complete candidate pipeline passes. This does not by itself establish a live access vulnerability. |
| Matter and intake UI | `AppContext` still contains local business collections and local mutation paths for matter creation/intake conversion while server operations also exist. | **Unaccepted** until each workflow is server-authoritative, authorized, failure-safe, and proven across sessions. |
| Court filing, pre-trial, recovery, closure | Inspected workspaces save through context state; connected-mode handlers block some operations without a connected server mutation. | **Operational blockers** until connected end-to-end or clearly unavailable with no apparent success. |
| Documents | A legacy document explorer retains browser Data URL handling; server-side private versioned storage and authorized download paths exist. | **Unaccepted** until visible upload, retrieval, review, and version flows use the protected server path. |
| Communications access | CI reports an authorization/record-access regression. | **Unresolved regression.** Reconcile the failing test and database-backed behavior; do not call it a confirmed production exploit. |
| Finance, approvals, reports, portal, and remaining legal workspaces | Backend capabilities and UI integrations differ by workflow; this review did not run authenticated end-to-end acceptance. | **Acceptance incomplete.** Validate each enabled operation against authoritative records and current permissions. |
| Website & Growth | Structured page/content/forms/media editing, preview, publishing history, and release publishing are present. The reviewed editor has unsaved-work and linked-resource error gaps. | **Existing CMS foundation; improvement and authenticated acceptance remain.** |
| Homepage hero slider | Existing website section types include `HERO` and `HERO_JUSTICE`; no dedicated multi-slide contract/editor type was found. | **Proposed.** Extend the current contracts, editor, public renderer, snapshots, and release tests. |
| Help and onboarding | The application includes a Help Center, 16 manual chapters, role-based tours, and server-persisted onboarding progress. | **Existing foundation; contextual guidance and firm setup centre remain planned.** |
| Production and recovery | This review did not inspect live infrastructure or execute a restore. | **Not proven.** Production deployment, provider delivery, staff UAT, and recovery-drill evidence remain separate release gates. |

### Current release decision

Do not classify the reviewed revision as fully production-accepted. Close the CI/access regression, prove the critical operational workflows, and complete deployment, recovery, integration, and staff acceptance gates before unrestricted operational use. Health endpoints, rendered screens, local builds, or old passing tests do not close those gates.

### Current source references

- Frontend state and local mutation paths: [`AppContext.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/context/AppContext.tsx).
- Court filing, pre-trial, recovery, closure, and document workspaces: [`apps/web/src/components/matters/workflows`](https://github.com/davemusau00/KKA/tree/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows) and [`DocumentsWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/documents/DocumentsWorkspace.tsx).
- Website section contract and editor: [`website.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/packages/contracts/src/website.ts) and [`websiteEditorModels.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/website/websiteEditorModels.ts).
- Existing assistance surfaces: [`HelpCenterWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/help/HelpCenterWorkspace.tsx), [`GuidedTourEngine.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/onboarding/GuidedTourEngine.tsx), and [`OnboardingWizard.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/onboarding/OnboardingWizard.tsx).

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
