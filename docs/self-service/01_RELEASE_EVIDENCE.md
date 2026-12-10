# 01 | Current release evidence and blockers

## Baseline and verdict

Source-audit head retrieved on 2 December: `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` (`main`, commit message `gap audit`, 19 September 2026). The implementation branch starts at `9db3f2bb492e6d26d186253d00e59029091407b4` (3 December 2026) and includes committed assistance and inventory-script changes not covered by that audit run. As of 3 December, the latest visible main-branch [predeployment run](https://github.com/davemusau00/KKA/actions/runs/35467381500) still concludes failure; the four previous retrieved main-branch runs also failed. **Do not authorize unrestricted production use on this evidence.** This is not a live infrastructure assessment.

| CI step | Recorded result |
|---|---|
| Frozen-lockfile install; Prisma validate; typecheck; build | Passed |
| Public site SSR build; public boundary check; worker image build | Passed |
| Web test typecheck; API and document-engine test command | Passed |
| Authorization and record-access regression suite | Failed |
| Blank bootstrap/migrations; repeat deployment; baseline upgrade | Skipped |
| API + real worker acceptance; separate-origin browser acceptance | Skipped |

The [19 September audit](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/docs/COMPREHENSIVE_FINDINGS_AUDIT_2026-09-19.md) reports 105 passing access tests and one failing test in its local run, and reports root Playwright failures without a running dev server and a document test isolation requirement. The remote run's failed status is independently verified; its detailed log requires GitHub sign-in and was not retrieved. Candidate test results below are separate local evidence, not results from that remote run.

### Implementation progress - 3 December 2026

- The communications authorization assertion was corrected to match channel-level field ownership and nested Matter scope. Earlier 106/112/116/119 counts are retained as dated checkpoints. The latest `pnpm --filter @kka/api test:access` result is **124 passed, 0 failed, 0 skipped**.
- `pnpm --filter @kka/api typecheck`, `pnpm --filter @kka/web typecheck`, and the full `pnpm build` pass on the current candidate. The build emits Vite large-chunk warnings (the web app and PDF worker); it exits successfully.
- PostgreSQL-backed communications, intake conversion, matter-stage and task lifecycle acceptance tests are wired into CI after isolated migration/fixture setup. They were not run locally: Docker is installed, but the Docker engine is stopped and no local PostgreSQL service is available. Their database evidence remains pending, not passed.
- The intake create, conflict search/override, KYC, partner decision, decline, and conversion paths are server-wired. Intake is **SOURCE-WIRED**; T-03 is still pending database and authenticated browser persistence/reload/second-session acceptance.
- Matter detail edits now use a strict API contract, reject stale edits, validate active same-firm assignments, and return canonical server records. Stage transitions now recheck workflow/task/document/checklist/approval prerequisites inside a serializable transaction, reject stale/skip requests and cross-firm owners, and require a partner role plus reason for an override. Handoffs and recipient acknowledgments are persisted and idempotent. The UI no longer inserts local stage changes, task completions, or document placeholders.
- `pnpm --filter @kka/api test:access` now passes **124/124** after adding task dependency, override permission/reason, and cycle checks on top of stage gate coverage. API and web typechecks and the full monorepo build pass. PostgreSQL-backed stage and task lifecycle acceptance tests are wired into CI; local invocations were skipped because the Docker engine is unavailable and the database acceptance gates were not enabled.
- Task create, metadata updates, status transitions, dependency edits and hydration now use typed API DTOs and canonical server records. The UI no longer invents task IDs or reports task saves/completions before API confirmation. The server checks firm/matter access for both creator and assignee, persists an in-app assignment notification, protects official deadlines, blocks incomplete prerequisites and cycles, and requires a dedicated permission plus reason for overrides. TASK-01 remains **SOURCE-WIRED** until its PostgreSQL and authenticated browser acceptance pass.
- Direct new-client forms that bypass intake and create placeholder identifiers/emails were removed. New client onboarding starts from Intake; existing client records remain available for authorized directory updates.
- The gated Website & Growth browser suite is enabled in the CI browser step. This does not establish that all CMS, publishing, slider, or responsive acceptance journeys are covered or passing. No full browser suite or complete candidate predeployment workflow has run.

### Implementation progress - 5 December 2026

- Implementation commit `922c481` and database-fixture cleanup commit `67a33bf` were checked on 5 December. `pnpm --filter @kka/api test:access` passes **126 tests, 0 failed, 0 skipped**; API and web typechecks pass; `pnpm build` passes across the monorepo. Vite reports the existing large web-app and PDF-worker chunk warnings.
- A fresh disposable PostgreSQL 18 test database received all 23 Prisma migrations. The communications visibility, intake conversion, matter-stage handoff, task lifecycle and court outcome database acceptance commands each passed **1/1, 0 failed, 0 skipped**. The first court and matter-stage runs exposed fixture teardown foreign-key ordering; commit `67a33bf` fixes cleanup, and both passed on rerun. The disposable database was removed afterward. These local results do not replace the candidate CI run.
- Court outcome recording now returns canonical linked records and a distinct calendar queue result. The database transaction saves the outcome and any explicitly supplied next court date, official court-directed deadline, immutable deadline revision, locked deadline event, preparation task, matter next action and audit record atomically. Optional linked records are created only when the corresponding date/directions are supplied; no court deadline is inferred.
- Queue insertion happens after the legal record transaction. Jobs use the stable ID `court-outcome-{eventId}`. If queue insertion fails, the saved event remains marked pending and the API reports `RETRY_REQUIRED`; replay re-queues using the same job ID without duplicating the legal records. Calendar exposes a retry action, Court Operations points staff there when needed, and Mobile Quick Actions requires selection of an existing unrecorded court event. A queued job is not evidence that a worker completed synchronization.
- Recording controls require `calendar.manage`. API unit coverage includes initial propagation, duplicate replay, pending-sync retry, queue failure after commit, access denial, and one stable queue ID. The PostgreSQL court outcome acceptance scenario passes locally and is wired into CI. Authenticated browser persistence/reload, second-session, and permission-denial evidence remain pending. CT-01 is **SOURCE-WIRED**, not accepted.
- External calendar provider delivery is not implemented: the worker marks events `NOT_CONFIGURED` when no provider connection exists or `ADAPTER_NOT_IMPLEMENTED` when one does. Calendar now shows these states and keeps the FirmOS record clearly authoritative. Provider integration remains separate work; queue acceptance must not be represented as external sync completion.
- No full candidate CI workflow, authenticated browser acceptance, live deployment, external calendar delivery, or staff UAT was completed in this review.

### Implementation progress - 9 December 2026

- Candidate implementation commit `0b390f6` aligns Prisma's `MeetingSeries.defaultAttendeeIds` model default with the already-applied database migration. The latest retrieved remote candidate run, [#47317930188](https://github.com/davemusau00/KKA/actions/runs/47317930188), failed its migration/schema-diff step on the earlier `e6b1297` revision; later mandatory gates were skipped. `pnpm prisma:validate` passes, and `pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` reports **No difference detected** against the isolated PostgreSQL database. No migration was added because the existing migration already defines the default.
- Added authenticated browser acceptance for T-03. It proves premature conversion is rejected, conflict and KYC prerequisites are recorded, a non-partner receives 403 for partner approval, a separate partner session can approve, conversion through the Intake UI returns a canonical matter reference, the persisted matter is visible through another authenticated session, and replay returns the same matter. The database acceptance also verifies no placeholder client email is created. The full browser run passed **29/29, 0 failed** on 9 December, including T-03, document/template workflows, Website & Growth responsive checks, leave retry layouts, and route serialization.
- `pnpm --filter @kka/api test:documents` passed **13/13, 0 failed, 0 skipped**, including actual worker-backed structured letter and DOCX/PDF generation. The run used disposable PostgreSQL 18 and Redis containers plus the real worker image; fixture data is synthetic.
- `pnpm --filter @kka/web typecheck:tests`, `pnpm prisma:validate`, repository `pnpm typecheck`, and `pnpm build` passed. The build retains the existing large web-app and PDF-worker chunk warnings. Browser acceptance used the locally cached Chromium 158 executable through `apps/web/playwright.local.config.ts`; CI installs its own Playwright Chromium build, so this local run does not replace candidate CI.
- At this 29-test checkpoint, DOM-01/T-03 was **VERIFIED-LOCAL**. REL-01's local access and communications database evidence passes, but candidate CI remains **BLOCKED** because the implementation had not run through the remote predeployment workflow. T-04/T-05/T-06 were still pending then; see the continued acceptance update below. T-01/T-16/T-24, the outstanding T-01/T-16/T-24 criteria, production readiness, external provider delivery, and staff acceptance remain open where listed in the tracker.
- No live database was migrated, no release was deployed, and no public content was published.

### Acceptance progress - 9 December 2026 (commit `0bb2ba5`)

- Added authenticated browser coverage for T-04, T-05 and T-06. The complete local Playwright run passed **32/32 tests** with the locally cached Chromium 158 executable. CI's installed browser and the candidate predeployment workflow have not run on this commit.
- T-04 browser evidence: the stage gate blocks a matter while its required task is open; direct transition submission is rejected; completing the prerequisite enables the canonical stage transition; an authorized receiving advocate views and acknowledges the saved handoff in a separate browser session. The isolated PostgreSQL scenario from 5 December separately verifies skipped-stage and cross-firm-owner rejection, audit persistence, recipient-only acknowledgment, and safe acknowledgment replay.
- T-05 browser evidence: tasks are created through the task workspace, dependencies and assignment notification persist, the dependent task cannot start early, the official deadline rejects an ordinary edit, and the completed prerequisite enables the dependent task. The new status and task links remain visible after reload and in a second authorized session. The isolated PostgreSQL lifecycle scenario from 5 December covers edit, dependency and override persistence.
- T-06 browser evidence: Calendar records an adjournment and explicit next appearance, court-directed deadline, locked deadline event and preparation task. The saved records remain visible after reload and in a second authenticated session; replay returns the same linked record IDs; a finance-role session without `calendar.manage` receives 403. The 5 December PostgreSQL scenario covers the audit record, queue retry/failure and duplicate replay. The worker/provider status remains separate from the legal record; external calendar delivery is unavailable.
- `pnpm --filter @kka/api test:documents` passed **13/13 tests** again, including real-worker structured generation. `pnpm --filter @kka/web typecheck:tests` and `git diff --check` passed. T-04, T-05 and T-06 advance to **VERIFIED-LOCAL**. MAT-03 remains **SOURCE-WIRED** because browser checks for matter edits, stale writes and edit authorization are still outstanding.
- T-01, Page Editor portions of T-16, complete keyboard/accessibility coverage in T-24, full candidate CI, external provider delivery, live deployment, restore rehearsal and firm UAT remain open. No live data was migrated and no public content was published.

## Current findings register

| ID | Priority | Evidence and impact | Next action |
|---|---|---|---|
| REL-01 | P0 | Historical CI access step failed. The source/unit assertion mismatch is corrected; 126/126 access tests and the communications PostgreSQL visibility truth table pass locally. | Confirm the full candidate CI workflow, including its PostgreSQL and browser gates. |
| REL-02 | P0 | Later release steps skipped. | Complete full clean and upgrade acceptance without skipped mandatory tests. |
| DOM-01 | P0 | Intake create, conflict, KYC, partner decision, and conversion use canonical server records. Isolated PostgreSQL and authenticated T-03 browser acceptance pass locally, including denial, reload, second-session visibility, no placeholder email, and idempotent retry. | Confirm the candidate CI run; retain owner review of legal onboarding policy. |
| MAT-03 | P0 | Matter detail reads hydrate canonical server matters; permitted title, summary, next-action and priority edits are validated and version-checked server-side. The latest access suite passes 126/126. | Complete authenticated browser reload, second-session, stale-write and authorization-denial checks. |
| MAT-04 | P0 | The T-04 authenticated browser path proves a prerequisite blocks transition, API bypass is rejected, canonical stage advancement persists, and the receiving advocate acknowledges from a separate session. The isolated PostgreSQL scenario additionally proves skipped-stage and cross-firm-owner denial plus acknowledgment replay. | **VERIFIED-LOCAL.** Run the candidate CI PostgreSQL/browser gates; positive partner-override browser acceptance and firm policy review remain open. |
| TASK-01 | P0 | The T-05 authenticated browser path proves UI creation, dependency persistence, assignment notification, prerequisite blocking, deadline edit rejection, completion and second-session persistence. The isolated task lifecycle scenario covers task edits, dependency-cycle denial and unauthorized force-complete denial. | **VERIFIED-LOCAL.** Run the candidate CI database/browser gates; task override UI acceptance remains open before release acceptance. |
| CT-01 | P0 | T-06 browser evidence covers canonical court outcome and linked records, reload, second-session visibility, replay with stable record IDs, and denial to a finance role without `calendar.manage`. The isolated PostgreSQL scenario covers atomic audit, queue retry/failure, and duplicate replay. External calendar provider delivery is not implemented. | **VERIFIED-LOCAL.** Run candidate CI; provider delivery, live operations, and firm review remain separate gates. |
| DOM-02 | P0 | Manual filing and service use stored evidence versions and server audit. CT-04 checks the recorded pre-trial requirements against tasks and immutable document versions. | **VERIFIED-LOCAL.** Candidate CI, formal readiness policy and staff acceptance remain open. |
| DOM-03 | P0 | Recovery and matter closure save paths unavailable in connected mode. | Persist recovery and gated closure. |
| DOM-04 | P0 | DOC-01 and DOC-02 passed local browser acceptance for private storage and exact-version review. The real worker retained original files. | Run candidate CI and firm acceptance. |
| DOM-05 | P0 | Finance and approvals integration gaps reported in 19 September audit. | Trace each visible operation, implement or disable; test real ledger and decisions. |
| DOM-06 | P1 | PI evidence/hearing details and additional stage workspaces incomplete per dated audit. | Complete stage-by-stage persistence and validate reload. |
| CMS-01 | P1 | Page editor closes on Escape without checking dirty state and swallows linked resource load errors. | Guard drafts; visible errors, retry and stale data handling. |
| CMS-02 | P1 | Publishing panel shows release metadata, not actionable readiness; restore UI narrower than service. | Preflight, change summary, operation state, eligible rollback. |
| CMS-03 | P1 | Current contracts and API enum lack dedicated HERO_SLIDER. | Implement compatible structured block; preserve existing hero. |
| UX-01 | P1 | Eight existing role tours, server-backed onboarding and 17 Help Center chapters at implementation base; website-specific adoption gap. | Extend existing help model with website track and contextual help; acceptance remains to be verified. |
| QA-01 | P0 | The full 32-test authenticated browser suite passes locally and the CI workflow enables Website & Growth acceptance. Acceptance criteria T-01, Page Editor portions of T-16, and full keyboard/accessibility checks in T-24 remain incomplete. | Add and run the remaining identity, CMS edit/error/draft-guard, and accessibility scenarios in the mandatory candidate workflow. |

## Important qualifications

The historical communications review identified a query-shape mismatch between the [service](https://github.com/davemusau00/KKA/blob/de743ac8b51a92ca01efd316dc6d1e8f09f2a964/apps/api/src/modules/communications/communications.service.ts#L24-L41) and its test. On this branch the assertion now checks channel-level authorization fields and nested Matter scope; the access suite passes. That is source/unit evidence only. The PostgreSQL-backed visibility truth table must still prove membership, assignment, revoked access, restricted matter, other firm, and message reads/realtime.

Some connected-mode screens already state that server persistence is unavailable. Preserve these truthful warnings while completing implementation; do not characterize all incomplete flows as falsely successful. `runtime.ts` disables demo mode in production. Legacy seed imports or a local code path are evidence of technical debt, not proof every seed is visible to production users.

## Evidence labels

- VERIFIED SOURCE: directly inspected source behavior; not a runtime pass.
- DATED EVIDENCE: historical test or verification report, scoped to its date and environment.
- REPORTED GAP: repository audit finding needing retrace or runtime confirmation.
- PROPOSED: design specification only.
- UNKNOWN: not tested or inspected. All live VPS, firm configuration and external delivery are unknown for this review.


### 10 December 2026 ? MAT-03 matter details

Implementation `931ee72`. The editor submits the server version captured when the form opens. The authenticated Playwright scenario verifies save and reload for title, summary, next action and priority. A second authorized session makes an independent edit. The server rejects the stale write, the form retains its unsaved text, and the concurrent edit remains authoritative. An authenticated finance account sees the current matter and receives HTTP 403 on a direct write. MAT-03 is **VERIFIED-LOCAL**. Candidate CI remains open.

The final serial Chromium run passed **6/6** across `core-spine.spec.ts`, `court-workflows.spec.ts`, and `matter-details.spec.ts` at `35360a4`. Earlier combined runs encountered browser teardown and workspace hydration timeouts. The fixture login now uses the same authenticated API session as the browser context, and the finance-role assertion waits for the matter view to load.

### 10 December 2026 ? T-07 manual court evidence

Implementation `023817b`. The fixture API and browser used separate localhost origins with session cookies and CSRF enabled, isolated Docker PostgreSQL and Redis, and cached Chromium. The authenticated browser attached uploaded PDF versions, rejected acceptance before submission and service without an affidavit, recorded submission and acceptance, and recorded service and affidavit filing. Reload and a second browser session retrieved the saved records. The paralegal could read them and received HTTP 403 on a direct filing write.

- `RUN_COURT_WORKFLOW_DB_ACCEPTANCE=1 pnpm --filter @kka/api test:court-db` passed **7/7**, including rejection evidence, document confidentiality, wrong-version rejection, audit and concurrent attempt replay.
- `pnpm --filter @kka/api test:access` passed **128/128**. API build, web and browser test typechecks, and the targeted `court-workflows.spec.ts` browser test passed.
- `prisma migrate deploy` applied the additive migration on an existing isolated database and all 24 migrations on a blank one. Repeat deploy found no pending migrations and `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` found no drift on the blank fixture.
- DOM-02 remains **SOURCE-WIRED**. CT-04 pre-trial readiness needs persisted requirements and evidence. GitHub predeployment run #48362485004 was on earlier commit `83d6a5e` and timed out in T-05. Candidate CI has not run on `023817b`.

### 10 December 2026 - CT-04 pre-trial requirements

Implementation `1c3efa5`. The court database suite (`RUN_COURT_WORKFLOW_DB_ACCEPTANCE=1 pnpm --filter @kka/api test:court-db`) passed **9/9**. It verified isolation, replay without duplicate audit, rejection of changed replays and stale edits, exact-version approval, confidentiality, and a return to pending when a linked task reopens. The service rejects payloads that assert compliance directly.

The isolated Chromium run passed **7/7** across `core-spine.spec.ts`, `court-workflows.spec.ts`, `matter-details.spec.ts`, and `pre-trial-compliance.spec.ts`. CT-04 verified the empty state, existing directions and official deadline, a failed save with draft retained, successful retry, and live task evidence after refresh. A paralegal session at 390 px read the requirement and received HTTP 403 when attempting to create one.

Prisma validation, existing and blank migrations, blank repeat deploy, schema comparison and fixture seed passed. Repository typecheck, web lint and API/web build passed. Firm staff confirm the requirement list and formal readiness policy. Remote predeployment run #48362485004 still refers to the earlier candidate.

### 10 December 2026 - DOC-01 matter document upload and retrieval

Implementation 6ad7ab0. Matter Documents in connected mode reuses the server-backed document studio and holds the opened matter scope. In the isolated split-origin Chromium run, one initial upload failed after metadata save. The same record accepted a retry, then a second immutable version. A separate authorized browser session downloaded both files byte-for-byte, and a different firm received HTTP 404. The upload reply omitted the private storage path. The initial browser run timed out on the attachment response. An explicit authenticated byte-transfer mode resolved the issue while preserving the download authorization and audit path.

The final combined Chromium run passed **15/15** across branding, court filing and service, matter documents and pre-trial evidence. Download authorization and audit checks passed **3/3**. The real-worker document suite passed **13/13**, including byte preservation of the original after controlled mark application. API build, web lint, browser test typecheck and web build passed. DOM-04 remains SOURCE-WIRED pending DOC-02 submission and reviewer decisions. Remote candidate CI and firm acceptance are open.

### 10 December 2026 - DOC-02 exact-version document review

Implementation `deedce0`. In Matter Documents, an authorized submitter selects a draft and an active reviewer with document access and approval permission. The submitter and uploader are excluded from reviewer selection. Only the assigned eligible reviewer can record the decision. Approvals links to the stored version. Each request and decision is saved with its audit event. A newer upload keeps its own status.

The Chromium run passed **2/2** in `matter-documents.spec.ts`. In the DOC-02 scenario, a second authenticated session opened version 1 from Approvals after version 2 was uploaded. The reviewer recorded a request for changes with a reason. Reload retained the decision and version 2 remained a draft. The resolved assignment left the pending queue.

`pnpm --filter @kka/api test:documents` passed **14/14** using isolated PostgreSQL, Redis and the real worker. It verified denied cross-firm submission, denied unassigned or restricted reviewers, a wrong-version decision, one success and one conflict for concurrent duplicate requests, and single audit events for submission and decision. The access suite passed **128/128**. API and web builds, web lint and browser test typecheck passed. DOM-04 is VERIFIED-LOCAL. APR-01 remains SOURCE-WIRED for the document portion of T-11. Candidate CI and firm acceptance are open.

The broader Chromium run passed **36/37**. T-07 failed during fixture setup because the uploader was also the reviewer. The fixture at 9949050 uses a separate authorized reviewer for the exact uploaded version. A concurrent rerun received a transient HTTP 500 during sign-in. The serial rerun passed **4/4** across court filing and service, private document storage, version review and pre-trial evidence. The monorepo typecheck, build, public presentation boundary check and final browser test typecheck passed.

### 10 December 2026 - Hosted browser gaps and fresh-account rerun

[GitHub predeployment run #48584799649](https://github.com/davemusau00/KKA/actions/runs/48584799649) passed migration and bootstrap, authorization, database checks and real-worker acceptance on 9949050. Hosted Chromium passed 34 of 37 tests, including DOC-02. T-07, T-10 and CT-04 timed out. The T-07 trace showed the first-login dialog intercepting input in the second account. The browser fixture now waits for the saved onboarding status and uses the staff postponement action when prompted. The four affected court and document scenarios passed locally after resetting onboarding for the synthetic accounts. Hosted acceptance of the fixture change is pending.

Browser test typecheck passed. The fixture fix is commit f180ca2. The release and firm gates remain open.
