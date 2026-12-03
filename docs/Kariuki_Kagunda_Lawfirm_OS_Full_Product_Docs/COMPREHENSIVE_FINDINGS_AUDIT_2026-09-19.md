# Comprehensive Audit of Failing Features and Missing Integrations

> **Historical audit dated 2026-09-19.** The source findings below remain useful for traceability but do not establish the current state. See [CURRENT_RELEASE_STATE.md](CURRENT_RELEASE_STATE.md) for the 2026-12-02 source/CI snapshot and [the readiness roadmap](docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for current priorities.

**Date of Audit**: 19 September 2026<br>
**Audited Target**: Kariuki Kagunda & Co. Advocates Lawfirm OS (`davemusau00/KKA`)<br>
**Scope**: All packages (`@kka/contracts`, `@kka/database`, `@kka/document-engine`), apps (`apps/api`, `apps/worker`, `apps/web`, `apps/site`), test suites, and frontend-to-backend integration slices.

---

## 1. Executive Summary

A comprehensive, code-level and test-verified audit was conducted across the monorepo.

### Key Findings at a Glance:
1. **Compilation & Typecheck**: `pnpm typecheck` compiles cleanly across all 9 workspaces with **0 TypeScript errors**.
2. **Access & Authorization Suite**: 22 out of 23 test suites pass cleanly (**105 passing tests, 1 failure**).
3. **Active Test Regression Identified**: `test/communications-access.test.ts` fails due to a malformed Prisma `WHERE` clause in `CommunicationsService.channelWhere()` that breaks composite record-access scoping.
4. **Environment-Coupled Test Suites**: `test:documents` fails when run against the default development database because it requires an isolated database whose name matches `/kka_documents_/`.
5. **CI & Monorepo Test Command**: `pnpm test` fails from the monorepo root because `apps/web/playwright.config.ts` attempts to connect to `http://localhost:5173` without a managed `webServer` lifecycle hook.
6. **Frontend-Backend Integration Reality**: While backend foundations across 34 NestJS modules are mature and feature ledger-grade double-entry accounting, atomic court outcome propagation, and record-level security, the frontend (`apps/web`) remains split:
   - **Fully Integrated**: Authentication, Sessions, Staff/Roles, Directory, Clients, Tasks, Calendar Events, Notifications, and Search.
   - **Partially Integrated**: Personal Injury stages (5 of 11 workspaces wired to `/personal-injury/:matterId/*`).
   - **Completely Disconnected / Mock**: Matters Pipeline (`/matters`), Court Operations (`/court`), Approvals Hub (`/approvals`), Binary Document Uploads (`/documents`), Ledger-Grade Finance (`/finance`), and Intake-to-Matter Conversion (`/intake/:id/convert`).
7. **Silent Write Aborts in Connected Mode**: In several stage components (`CourtFilingWorkspace`, `RecoveryExecutionWorkspace`, `MatterClosureWizard`, `PreTrialComplianceWorkspace`), save handlers begin with `if (!runtimeConfig.enableDemoMode) return;`, silently discarding user input when running in live/production mode.

---

## 2. Deep Dive: Failing Features & Regressions

### 2.1 Regression in `CommunicationsService.channelWhere` (Failing Test)
- **Files**:
  - Implementation: [`apps/api/src/modules/communications/communications.service.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/api/src/modules/communications/communications.service.ts#L24-L41)
  - Test: [`apps/api/test/communications-access.test.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/api/test/communications-access.test.ts#L10-L21)
- **Command**: `pnpm --filter @kka/api test:access`
- **Failure Output**:
  ```
  ✖ matter communication lists include the shared record-access predicate and message reads resolve channel access first (6.3364ms)
    TypeError: Cannot read properties of undefined (reading '0')
        at TestContext.<anonymous> (test/communications-access.test.ts:19:20)
  ```
- **Code Breakdown & Root Cause**:
  In `communications.service.ts`, lines 24–41 define `channelWhere(user: RequestUser)`:
  ```typescript
  private async channelWhere(user: RequestUser): Promise<Prisma.CommunicationChannelWhereInput> {
    const matterScope = await this.access.matterWhere(user);
    return {
      firmId: user.firmId,
      OR: [
        { matterId: null, private: false },
        { matterId: null, memberships: { some: { userId: user.id } } },
        {
          matter: matterScope,
          OR: [
            { private: false },
            { memberships: { some: { userId: user.id } } },
            { matter: { assignments: { some: { userId: user.id, endsAt: null } } } }
          ]
        }
      ]
    };
  }
  ```
  **Why it fails**:
  1. `channelsWhere.OR[2]` defines `matter: matterScope` directly.
  2. The test asserts:
     ```typescript
     const matterBranch = channelsWhere.OR[2].matter.AND;
     assert.deepEqual(matterBranch[0], scope);
     assert.equal(matterBranch[1].OR.length, 3);
     ```
  3. Because `matter: matterScope` lacks the `AND: [matterScope, ...]` wrapper, `channelsWhere.OR[2].matter.AND` is `undefined`, triggering `TypeError: Cannot read properties of undefined (reading '0')`.
  4. Furthermore, line 36 places `{ matter: { assignments: ... } }` inside an `OR` array on `CommunicationChannel`, which is syntactically invalid because `assignments` belongs to the `Matter` relation, not `CommunicationChannel`.
- **Intended Structure**:
  ```typescript
  {
    matter: {
      AND: [
        matterScope,
        {
          OR: [
            { private: false },
            { memberships: { some: { userId: user.id } } },
            { assignments: { some: { userId: user.id, endsAt: null } } }
          ]
        }
      ]
    }
  }
  ```

---

### 2.2 Document Workflow Test Environment Requirement (`test:documents`)
- **File**: [`apps/api/test/document-workflows.test.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/api/test/document-workflows.test.ts#L21-L23)
- **Command**: `pnpm --filter @kka/api test:documents`
- **Failure Output**:
  ```
  AssertionError [ERR_ASSERTION]: Use the isolated document test database
    expected: /kka_documents_/
  ```
- **Root Cause**:
  Line 22 enforces:
  ```typescript
  before(() => {
    assert.match(process.env.DATABASE_URL || '', /kka_documents_/, 'Use the isolated document test database');
  });
  ```
  When executed in standard development where `.env` defines `DATABASE_URL=.../kka_os`, all 8 tests abort immediately. The isolated, ignored `.env.documents.local` should point to `kka_documents_verified`; it is local configuration and must not be committed or copied into this package.

---

### 2.3 Monorepo Test Script Playwright Connection Failure (`pnpm test`)
- **Files**:
  - [`apps/web/package.json`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/package.json#L11): `"test": "playwright test"`
  - [`apps/web/playwright.config.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/playwright.config.ts#L2):
    ```typescript
    export default defineConfig({
      testDir: './test',
      timeout: 60000,
      workers: 1,
      use: {
        baseURL: process.env.TEST_WEB_URL || 'http://localhost:5173',
        channel: process.env.CI ? undefined : 'chrome',
      },
      reporter: 'list',
    });
    ```
- **Symptom**: Running `pnpm test` executes `playwright test` across 28 test cases. Because no Vite dev server is running automatically on `http://localhost:5173`, every test fails with connection errors.
- **Remediation**: Add a `webServer` block to `playwright.config.ts`:
  ```typescript
  webServer: {
    command: 'pnpm --filter @kka/web dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  }
  ```

---

### 2.4 Silent Write Aborts in Connected Mode (`!enableDemoMode`)
- **Affected Files**:
  1. [`apps/web/src/components/matters/workflows/CourtFilingWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/CourtFilingWorkspace.tsx#L51-L54):
     ```typescript
     const handleSave = () => {
       if (!runtimeConfig.enableDemoMode) return;
       // ... local state save
     ```
  2. [`apps/web/src/components/matters/workflows/RecoveryExecutionWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/RecoveryExecutionWorkspace.tsx#L40):
     ```typescript
     const handleSave = () => {
       if (!runtimeConfig.enableDemoMode) return;
       // ... local state save
     ```
  3. [`apps/web/src/components/matters/workflows/MatterClosureWizard.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/MatterClosureWizard.tsx#L59):
     ```typescript
     const handleExecuteClosure = (e: React.FormEvent) => {
       e.preventDefault();
       if (!canClose || !runtimeConfig.enableDemoMode) return;
     ```
  4. [`apps/web/src/components/matters/workflows/PreTrialComplianceWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/PreTrialComplianceWorkspace.tsx#L33):
     ```typescript
     const handleSave = () => {
       if (!runtimeConfig.enableDemoMode) return;
     ```
- **Impact**: In connected mode (`runtimeConfig.enableDemoMode === false`), user actions appear to succeed or silently do nothing without providing user feedback or persisting to the backend.

---

## 3. Deep Dive: Missing Integrations

### 3.1 Domain Gap: Central Matters Pipeline (`/matters`)

```
Backend Controller: MattersController (apps/api/src/modules/matters/matters.controller.ts)
  ├── GET   /matters                             (List matters with filtering & record access)
  ├── GET   /matters/:id                         (Get authoritative matter detail)
  ├── POST  /matters                             (Create matter with sequential reference)
  ├── PATCH /matters/:id                         (Update matter details)
  ├── GET   /matters/:id/stage-validation/:toStage (Validate stage gates)
  ├── POST  /matters/:id/stage-transitions       (Advance stage with handoff notes)
  └── POST  /matters/handoffs/:id/acknowledge    (Acknowledge stage handoff)

Frontend Client:   MISSING (No apps/web/src/lib/api/matters.api.ts exists)
Frontend UI:       MattersWorkspace.tsx & MatterDetailWorkspace.tsx
State Source:      LocalStorage / SEED_MATTERS in AppContext.tsx
```

#### Detailed Deficiencies:
1. **No API Client**: The frontend has no typed API client for the `/matters` endpoints. Only `DocumentStudio.tsx` makes a direct fetch to `/matters`.
2. **Local Persistence**: `AppContext.tsx` (line 586) initializes `matters` from `localStorage.getItem('kka_matters')` or falls back to `SEED_MATTERS`. Newly created matters in the database are not visible in the web UI.
3. **Stage Transitions**: In [`StageTransitionModal.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/StageTransitionModal.tsx#L30), clicking "Advance Stage" calls `advanceMatterStageExpanded` in `AppContext.tsx`, which only updates React state and creates a local `hnd-${Date.now()}` handoff record. The server gate validation endpoint (`GET /matters/:id/stage-validation/:toStage`) and stage transition mutation (`POST /matters/:id/stage-transitions`) are never invoked.

---

### 3.2 Domain Gap: Court Operations, Filings & Process Service (`/court`)

```
Backend Controller: CourtController (apps/api/src/modules/court/court.controller.ts)
  ├── GET   /court/dashboard                     (Court diary attendances & statistics)
  ├── GET   /court/proceedings                   (Case proceedings list)
  ├── POST  /court/proceedings                   (Create proceeding record)
  ├── POST  /court/filings                       (Create CTS filing package)
  ├── PATCH /court/filings/:id                   (Update filing details)
  ├── POST  /court/filings/:id/transition        (SUBMIT, ACCEPT, or REJECT filing)
  ├── POST  /court/service                       (Create process service record)
  ├── POST  /court/service/:id/attempts          (Log service attempt with affidavit)
  └── POST  /court/service/:id/affidavit-filed   (Record filed affidavit in CTS)

Frontend Client:   MISSING (No apps/web/src/lib/api/court.api.ts exists)
Frontend UI:       CourtOperationsWorkspace.tsx & CourtFilingWorkspace.tsx
State Source:      InMemory courtFilingPackages & serviceQueue in AppContext.tsx
```

#### Detailed Deficiencies:
1. **Filing Queue**: [`CourtFilingWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/CourtFilingWorkspace.tsx) and [`CourtOperationsWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/court/CourtOperationsWorkspace.tsx) update local `courtFilingPackages` without invoking `POST /court/filings` or `POST /court/filings/:id/transition`.
2. **Process Service**: Service records, attempts, and affidavits are stored in `AppContext.serviceQueue` with fake IDs (`sq-${Date.now()}`) without calling `POST /court/service` or `POST /court/service/:id/attempts`.

---

### 3.3 Domain Gap: Centralized Approvals Hub (`/approvals`)

```
Backend Controller: ApprovalsController (apps/api/src/modules/approvals/approvals.controller.ts)
  ├── GET  /approvals?status=                    (List unified approvals: PENDING/APPROVED/REJECTED)
  └── POST /approvals/:id/decision               (Record APPROVED or REJECTED with comment)

Frontend Client:   MISSING (No apps/web/src/lib/api/approvals.api.ts exists)
Frontend UI:       ApprovalsWorkspace.tsx
State Source:      Derived from in-memory arrays in AppContext.tsx
```

#### Detailed Deficiencies:
1. **Disconnected Approval List**: [`ApprovalsWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/approvals/ApprovalsWorkspace.tsx#L58-L80) synthesizes pending items by filtering local `expenses`, `documents`, `claimNegotiations`, `stageHandoffs`, and `closureAudits`.
2. **No Decision Persistence**: Clicking "Approve" or "Reject" modifies local context variables and does not call `POST /approvals/:id/decision`. A partner approving an expense in the Approvals Hub does not update the server-side approval request.

---

### 3.4 Domain Gap: Document Explorer & Binary Uploads (`/documents`)

```
Backend Controller: DocumentsController (apps/api/src/modules/documents/documents.controller.ts)
  ├── GET  /documents?matterId=&q=               (Query documents with permissions)
  ├── POST /documents                            (Create document metadata)
  ├── POST /documents/:id/versions               (Multipart streaming upload)
  ├── GET  /documents/versions/:id/download      (Authorized stream download)
  ├── POST /documents/:id/review                 (Submit for review)
  └── POST /documents/:id/review-decision        (Approve or request changes)

Frontend Client:   MISSING (No apps/web/src/lib/api/documents.api.ts exists)
Frontend UI:       DocumentsWorkspace.tsx
State Source:      Base64 Data URLs in localStorage / AppContext.tsx
```

#### Detailed Deficiencies:
1. **Base64 Data URLs in LocalStorage**: In [`DocumentsWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/documents/DocumentsWorkspace.tsx#L58), file uploads are converted to Data URLs via `FileReader` and stored directly in `AppContext.documents`.
2. **No Multipart Stream Upload**: The Fastify multipart endpoint `POST /documents/:id/versions` is never invoked by `DocumentsWorkspace.tsx`.
3. **No Authorized Binary Download**: Downloads read from the in-memory Data URL rather than streaming from `GET /documents/versions/:id/download`.

---

### 3.5 Domain Gap: Ledger-Grade Finance Workspace (`/finance`)

```
Backend Controller: FinanceController (apps/api/src/modules/finance/finance.controller.ts)
  ├── POST /finance/journals                     (Balanced double-entry journal postings)
  ├── POST /finance/transfers                    (Idempotent fund transfers)
  ├── POST /finance/expenses                     (Expense requisitions)
  ├── POST /finance/expenses/:id/approve         (Expense approval)
  ├── POST /finance/expenses/:id/disburse        (Disbursement from Office Bank / Petty Cash)
  ├── POST /finance/receipts                     (Receipt generation with sequential voucher)
  ├── POST /finance/receipts/:id/clear           (Receipt clearing)
  ├── GET  /finance/matters/:id/settlement-position (Authoritative settlement derivation)
  └── POST /finance/reconciliations/*            (Bank statement reconciliations)

Frontend Client:   MISSING (No apps/web/src/lib/api/finance.api.ts exists)
Frontend UI:       FinanceWorkspace.tsx
State Source:      In-memory expenses, payments, feeNotes, timeEntries in AppContext.tsx
```

#### Detailed Deficiencies:
1. **Mock Accounting**: [`FinanceWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/finance/FinanceWorkspace.tsx#L31-L49) computes client trust balances, accounts overview, fee notes, and requisitions using local arithmetic in `AppContext.tsx`.
2. **Missing Journal Integration**: Actions like "Apply Trust Funds" or "Disburse Expense" do not submit double-entry journal lines to `POST /finance/journals`.
3. **Exception**: [`SettlementDistributionWorkspace.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/matters/workflows/SettlementDistributionWorkspace.tsx#L47) successfully queries `GET /finance/matters/:matterId/settlement-position`, demonstrating the correct pattern for the rest of the finance workspace.

---

### 3.6 Domain Gap: Intake-to-Matter Conversion

```
Backend Controller: IntakeController (apps/api/src/modules/intake/intake.controller.ts)
  ├── POST /intake/:id/convert                   (Converts lead to Client + Matter in DB)
  ├── POST /intake/:id/conflict-search           (Executes full relational conflict search)
  ├── POST /intake/:id/conflict-clearance        (Partner sign-off on conflicts)
  └── POST /intake/:id/kyc                       (KYC document checklist update)

Frontend Client:   intake.api.ts exists with convertToMatter, runConflictSearch, clearConflict, updateKyc
Frontend UI:       IntakeWorkflowManager.tsx
Gap:               AppContext.tsx bypasses intake.api.ts and creates in-memory records
```

#### Detailed Deficiencies:
1. While [`apps/web/src/lib/api/intake.api.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/lib/api/intake.api.ts#L182) properly defines `convertToMatter`, `runConflictSearch`, `clearConflict`, and `updateKyc`, [`IntakeWorkflowManager.tsx`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/web/src/components/intake/IntakeWorkflowManager.tsx#L34-L46) delegates to `AppContext.tsx`.
2. In `AppContext.tsx`, `convertIntakeWithWorkflow` (line 1742) allocates a simulated client (`cli-${Date.now()}`) and matter (`mat-${Date.now()}`) and appends them to local state without calling `intakeApi.convertToMatter`.

---

### 3.7 Domain Gap: Personal Injury Stage Workspaces Integration Matrix

The backend provides 14 dedicated endpoints under `/personal-injury/:matterId/*` in [`personal-injury.controller.ts`](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/api/src/modules/personal-injury/personal-injury.controller.ts). The frontend integration status across all stage workspaces is as follows:

| Stage Component | Backend Target Endpoints | Integration Status | Findings & Missing Operations |
|---|---|---|---|
| **IncidentEvidenceWorkspace.tsx** | `GET /personal-injury/:id`<br>`PUT /personal-injury/:id/profile`<br>`POST/DELETE /vehicles`<br>`POST/DELETE /witnesses`<br>`POST/DELETE /evidence` | **Partial** | Profile, vehicles, and witnesses are wired to the API. **Evidence exhibits (`/evidence`) are completely omitted** from the API client calls. |
| **MedicalManagementWorkspace.tsx** | `GET /personal-injury/:id`<br>`POST/DELETE /injuries`<br>`POST/PATCH/DELETE /medical-reports` | **Connected** | Injuries and medical reports are wired to API endpoints with reload-safe synchronization. |
| **LiabilityQuantumWorkspace.tsx** | `GET /personal-injury/:id`<br>`PUT /personal-injury/:id/liability-quantum` | **Connected** | Liability percentages, special damages ledger, and general damages opinion are wired to the API. |
| **ClaimNegotiationWorkspace.tsx** | `GET /personal-injury/:id`<br>`POST/DELETE /negotiations`<br>`PUT /settlement` | **Connected** | Offers and counter-offers are wired to the API. |
| **HearingPreparationWorkspace.tsx** | `GET /personal-injury/:id`<br>`PUT /hearing-brief` | **Partial** | Court name, date, opposing counsel, and notes persist to `/hearing-brief`. **Witness list, documents list, and framed issues in UI are not persisted** to the server. |
| **JudgmentAwardWorkspace.tsx** | `GET /personal-injury/:id`<br>`PUT /judgment` | **Connected** | Court decree details, principal sums, interest, and costs are wired to the API. |
| **SettlementDistributionWorkspace.tsx** | `GET /finance/matters/:id/settlement-position`<br>`PUT /settlement`<br>`POST /settlement/disburse` | **Connected** | Reads ledger-derived settlement position and updates settlement state. |
| **PreTrialComplianceWorkspace.tsx** | None (Backend has court outcome & task dependencies) | **Disconnected** | Pure mock with silent save abort (`if (!runtimeConfig.enableDemoMode) return;`). |
| **DefencePleadingsWorkspace.tsx** | None | **Disconnected** | Pleading items are stored in local component `useState` and lost upon tab change. |
| **RecoveryExecutionWorkspace.tsx** | `POST/DELETE /recovery-actions` | **Disconnected** | Silent save abort (`if (!runtimeConfig.enableDemoMode) return;`) despite backend having `/recovery-actions`. |
| **MatterClosureWizard.tsx** | `PUT /personal-injury/:id/closure` | **Disconnected** | Silent save abort (`if (!runtimeConfig.enableDemoMode) return;`) despite backend having `PUT /personal-injury/:id/closure`. |
| **AuthorityToLitigateWorkspace.tsx** | None | **Disconnected** | Retains state only in local component `useState`. |
| **PleadingsBundleWorkspace.tsx** | None | **Disconnected** | Operates on local mock state. |
| **CourtFilingWorkspace.tsx** | `POST /court/filings` | **Disconnected** | Silent save abort (`if (!runtimeConfig.enableDemoMode) return;`). |
| **ServiceQueueWorkspace.tsx** | `POST /court/service/*` | **Disconnected** | Operates on in-memory `AppContext.serviceQueue`. |
| **SubmissionsWorkspace.tsx** | None | **Disconnected** | Operates on local component `useState`. |

---

## 4. Architectural Deficiencies & Technical Debt

### 4.1 The 4,200-Line `AppContext.tsx` State Container
- `AppContext.tsx` contains 4,226 lines and acts as a complete, parallel in-memory relational database.
- It contains collections for matters, clients, tasks, deadlines, documents, stages, handoffs, expenses, payments, fee notes, time entries, intakes, and court filings.
- When an API client succeeds in writing to the database, `AppContext` often duplicates or manually patches its local state rather than leveraging a unified query cache (e.g., TanStack Query).
- This dual-source-of-truth causes data drift where refreshing the browser can revert edited records back to `localStorage` or `SEED_*` fixtures.

### 4.2 Demo-Mode Branching Anti-Pattern
- Components frequently check `if (runtimeConfig.enableDemoMode)` to decide whether to update local React state or make an API call.
- Because connected mode sets `enableDemoMode: false`, any component where the `else` branch was not yet implemented silently returns without performing any action or notifying the user.

---

## 5. Prioritized Remediation Roadmap

```
┌─────────────────────────────────────────────────────────────┐
│                      REMEDIATION PHASES                     │
├─────────────────────────────────────────────────────────────┤
│ PHASE 1: Immediate Test & Stability Fixes                   │
│  - Fix CommunicationsService.channelWhere Prisma query      │
│  - Fix playwright.config.ts webServer lifecycle            │
│                                                             │
│ PHASE 2: Core Domain API Clients                            │
│  - Create matters.api.ts                                    │
│  - Create court.api.ts                                      │
│  - Create approvals.api.ts                                  │
│  - Create documents.api.ts                                  │
│  - Create finance.api.ts                                    │
│                                                             │
│ PHASE 3: Wire Core Workspaces & Stage Gates                 │
│  - Wire Intake-to-Matter conversion to /intake/:id/convert  │
│  - Wire MattersWorkspace & Detail to /matters               │
│  - Wire StageTransitionModal to /matters/:id/stage-*        │
│  - Wire CourtOperationsWorkspace to /court/*                │
│  - Wire ApprovalsWorkspace to /approvals                    │
│                                                             │
│ PHASE 4: Complete Personal Injury Workspaces                │
│  - Wire Evidence exhibits to /personal-injury/:id/evidence  │
│  - Wire Recovery execution to /recovery-actions             │
│  - Wire Matter closure to /personal-injury/:id/closure      │
│  - Remove silent !enableDemoMode return guards              │
└─────────────────────────────────────────────────────────────┘
```

---
*Report compiled from direct source inspection and test executions on 19 September 2026.*
