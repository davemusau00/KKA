# KKA FirmOS Product Readiness and Self-Service Roadmap

**Review date:** 2 December 2026<br>
**Repository:** `davemusau00/KKA`<br>
**Reviewed source revision:** `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` (`main`)<br>
**Purpose:** Set the evidence-backed development order for operational completion and staff self-service.

> This roadmap describes the current source-review baseline and the intended work. A screen, API endpoint, schema, design, or old passing test is not proof that a staff workflow is accepted. Current implementation status, test evidence, and production evidence must remain separate.

## 1. Product outcome

KKA FirmOS should let an administrator, advocate, paralegal, court clerk, finance user, receptionist, HR administrator, website editor, or technical administrator complete ordinary work without developer assistance. Each visible operation must either complete against authoritative server state or clearly explain why it cannot proceed. The interface must explain the task, required information, permission or prerequisite, save state, and next step.

The next release direction is **KKA FirmOS 2.0: Operational Completion and Self-Service**. Preserve the existing React/NestJS/Prisma architecture, matter-centric workflows, server authorization, ledger controls, private document handling, website release history, and public-site identity. Extend existing systems where they fit; do not introduce a parallel workflow for a capability that already has a product service.

## 2. Evidence and current baseline

### Evidence rules

- This review records repository/source inspection and public CI history; no local test suite, production database, VPS, provider credential, or authenticated production workflow was exercised for this document update.
- The latest visible predeployment run on the reviewed head is [run #77](https://github.com/davemusau00/KKA/actions/runs/35467381500), which failed at authorization and record-access regressions. The [four preceding visible runs](https://github.com/davemusau00/KKA/actions) also failed. The regression is an unresolved release gate; this evidence alone does not establish a production data exposure.
- Earlier release and validation reports record useful verification from September 2026. They are historical evidence and must not be restated as current passing status without rerunning the relevant gate on the candidate revision.
- The dated [19 September comprehensive audit](../COMPREHENSIVE_FINDINGS_AUDIT_2026-09-19.md) is retained as a point-in-time source. Use the current register in `docs/CURRENT_RELEASE_STATE.md` for the latest reviewed status.

### Source-reviewed capability summary

| Area | Current source evidence | Readiness interpretation |
|---|---|---|
| Platform | React 19/Vite 6 web app, NestJS/Fastify API, Prisma/PostgreSQL, Redis/BullMQ worker, shared contracts, and public-site app are present. | Architecture exists; release acceptance remains open. |
| Matter and intake | `AppContext` still owns business collections and local mutation paths, including matter creation and intake conversion. Server APIs exist for several corresponding operations. | Reconcile and connect each user workflow; do not infer integration from endpoint existence. |
| Court filing, pre-trial, recovery, closure | The inspected workspaces use context-backed saves and guard some saves/closure execution in connected mode. | These operations are unavailable until the UI is connected or clearly disabled with an explanation. |
| Documents | The legacy document explorer includes browser Data URL handling while the API has private versioned storage and authorized download behavior. | Consolidate visible document operations on the authorized server storage/version path. |
| Communications | A record-access regression is reported by CI. | Keep the gate open until the precise failing assertion is repaired and the complete suite passes; do not describe it as a confirmed live vulnerability. |
| Website CMS | Structured page sections, content, forms, media, previews, publishing history, and release publishing already exist. | Improve the current CMS; do not rebuild it as a separate subsystem. |
| Homepage hero | Existing section contracts include `HERO` and `HERO_JUSTICE`; no dedicated multi-slide hero type was found in the reviewed contract/editor model. | Add the slider through the existing structured block and release pipeline, preserving legacy hero rendering. |
| Staff assistance | The app already has a Help Center, 16 manual chapters, role-based tours, and server-persisted onboarding progress. | Extend screen-level help and real-task guidance; avoid presenting existing help as absent. |
| Firm setup | Existing settings and onboarding surfaces do not amount to a server-verified, firm-wide configuration centre. | Add a checklist whose completion is derived from verified server configuration wherever possible. |

### Priority register

| Priority | Work | Release effect |
|---|---|---|
| P0 | Restore CI and authorization/access regression acceptance. | Blocks release acceptance. |
| P0 | Remove false-success and browser-only writes from critical matter, intake, filing, pre-trial, recovery, closure, and document workflows. | Blocks unrestricted operational use. |
| P0 | Prove permissions, persistence, failure/retry behavior, and audit for every critical operation. | Blocks unrestricted operational use. |
| P1 | Complete approvals, finance UI integration, stage handoffs, evidence, hearing preparation, pleadings, reports, portal journeys, and provider failure handling. | Required for dependable day-to-day operations as enabled. |
| P1 | Deliver CMS 2.0, accessible hero-slider editing, recoverable content drafts, and verified publishing/rollback. | Required for independent website administration. |
| P1 | Add reusable contextual assistance, server-evidenced setup, and role-focused onboarding. | Required for the self-service release. |
| Release gate | Production deployment, migration, provider, monitoring, backup/restore, staff UAT, and handover evidence. | Required before production acceptance. |

## 3. Development sequence and exit gates

Phases are ordered by dependency. A phase is not complete because its screens or endpoints exist; its exit evidence must be attached to the reviewed candidate revision.

| Phase | Workstream | Main deliverables | Exit gate |
|---|---|---|---|
| 1 | CI and authorization | Diagnose the failing access regression; restore the complete predeployment pipeline; retain public-site, worker, migration/bootstrap, and browser gates. | The exact candidate revision passes every required CI job, including authorization and record-access tests. |
| 2 | Authoritative frontend/API integration | Establish consistent typed reads/mutations, server-confirmed save states, validation, error translation, retry/idempotency behavior, and cache refresh for each operational workspace. | A mutation persists, survives reload, appears to another authorized session, and remains inaccessible to unauthorized users. No demo/local fallback is presented as authoritative. |
| 3 | Critical legal and financial operations | Complete intake conversion and matter lifecycle; court filing/service and pre-trial obligations; evidence, hearing preparation, pleadings, recovery, closure; private document upload/download/versioning; approvals and ledger-backed finance. | Critical scenarios pass with server authorization, audit evidence, explicit partial-failure behavior, and no duplicate or fabricated legal/financial state. |
| 4 | Shared self-service patterns | Add contextual help, field explanations, prerequisites, workflow stepper, permission explanations, validation summary, state-aware empty views, save status, recoverable drafts, unsaved-change protection, operation results, integration health, and sanitized support references. | Common states are understandable and reusable across workspaces; no critical error is swallowed or shown only as a technical code. |
| 5 | Website & Growth CMS 2.0 | Add a task-oriented CMS overview/navigation, visual page editor, section library, purpose-built content editors, responsive preview, media guidance, and actionable publishing checklist. | A trained editor can complete routine content changes without HTML, CSS, JSON, terminal commands, or developer help. |
| 6 | Dynamic homepage hero slider | Add `HERO_SLIDER` to shared contracts, API validation, editor models, public renderer, release snapshots, and acceptance coverage. Support slide create/edit/duplicate/archive/reorder, approved desktop/mobile media, crop/focal preview, text, CTAs, brand-safe styling, active/scheduled visibility, and preview. | Slider persists and renders correctly across supported sizes; manual navigation is the default, and any autoplay is slow, pausable, keyboard-accessible, and respects reduced motion. Existing hero blocks still render. |
| 7 | Publishing governance | Explain draft, review, approval, queued build, deployment verification, live/verified, failure, and rollback states; show actionable prepublication checks and operation references. | Failed publication leaves the last known-good public release active; restore and release verification are proven end-to-end. |
| 8 | Firm setup and role onboarding | Build a server-backed setup centre for firm profile, branches, staff, permissions, numbering, finance accounts, leave, documents, communications, website, recovery, and training. Present role-specific priorities while preserving permitted navigation. | Completion reflects verified configuration; onboarding tasks are role-relevant and training records cannot contaminate real matters or ledgers. |
| 9 | Responsive, accessible usability | Validate desktop/tablet/mobile layouts, keyboard operation, focus, reduced motion, contrast, error/empty/loading/denied states, and the critical user journeys with staff. | Critical accessibility and responsive checks pass; task-completion and time measures have a recorded baseline and result. |
| 10 | Production acceptance and handover | Rehearse migrations; verify staging/production configuration and real integrations; complete monitored release, restore drill, user training, permissions review, and incident/support runbooks. | All release gates have dated evidence tied to the deployed revision. No deployment or recovery claim relies on local health checks alone. |

## 4. Self-service and CMS requirements

### CMS experience

- Organize work by user intent: overview, homepage, pages, people, practice areas, insights/news, media, navigation, enquiries, publishing, settings, and website help.
- Give each content type a guided editor. Use approved content structures and explain fields in operational language; do not expose raw block identifiers or design code.
- Protect unsaved work on close/navigation and provide a recoverable draft path. Show linked-media loading errors and retry actions.
- Keep preview separate from publication. The editor must make draft, approval, publication, and rollback states clear.
- Preserve the firm's premium editorial public-site identity and its separation from internal CMS styling.

### FirmOS assistance

- Deliver assistance in three layers: intuitive task-oriented controls and workflows; embedded field explanations, validation, and interactive tours; and a searchable Help Center with role procedures, FAQs, and troubleshooting.
- Extend the current Help Center and role tours with screen-specific procedures and FAQs for intake, matter opening, court outcome, documents, finance, permissions, setup, and website publishing.
- Distinguish a truly empty database from filtered results, denied access, failed API calls, and incomplete setup. Give each state an appropriate next action.
- Never reveal restricted-record existence in permission explanations. Explain the permission or role path without disclosing protected information.
- Translate database, HTTP, provider, and queue failures into a plain-language instruction while retaining a sanitized diagnostic reference for support.
- Show “saved” only after server confirmation. Explain pending/unavailable integrations and recovery paths honestly.

### Cross-platform capabilities

Keep global action search, recent work, personal workspace, activity timeline, notification inbox, consistent forms, keyboard support, responsive navigation, import/export, system health, feedback, and release notes in the product capability register. Prioritize them after the critical operational and self-service dependencies; never label a planned capability as shipped.

## 5. Acceptance scenarios and targets

The acceptance register in [document 34](34_FULL_PRODUCT_ACCEPTANCE_MATRIX.md) must include these complete journeys:

1. Staff invitation, sign-in, and correct permissions; password recovery without developer intervention.
2. Qualified enquiry through conflict/KYC clearance into a persistent client and matter.
3. Court outcome through next hearing, directions, deadlines, tasks, and audit.
4. Document upload, authorized retrieval from another session, review, and immutable version history.
5. Balanced financial posting, reload persistence, and matter closure with reconciliation and approval gates.
6. Website headline/image edit, preview, save, approval, publish, verify, and rollback.
7. Hero slide create/edit/disable/reorder and responsive public rendering.
8. Failed publication, offline interruption, permission denial, stale/duplicate request, and unsaved-change recovery.
9. Backup restore in a controlled environment and successful role-specific onboarding.

**Hard requirements:** no silent loss of user input; no false success; no simulated business record presented as authoritative; server-side permissions remain enforced; financial, document, and matter integrity remain intact; critical acceptance scenarios all pass before the release gate closes.

**Proposed usability targets, not current measurements:** at least 90% routine task completion without developer assistance; a trained editor completes a routine homepage update in five minutes; zero silent failures. Record the test cohort, tasks, device sizes, baseline, and results before using the figures as measured performance.

## 6. Documentation control and traceability

### Source recommendation crosswalk

This crosswalk maps every recommendation in the 2 December product-readiness brief to the current record and its delivery evidence. A destination document is not evidence that the capability is shipped.

| Brief section / recommendation | Canonical destination | Phase and closure evidence |
|---|---|---|
| 1. Operational integrity and independence from developer support | Product outcome (§1), hard requirements (§5), Help Center and role tours | Phases 2–10; enabled workflows are authoritative, understandable, recoverable, and accepted by the intended role. |
| 2. CI, authorization regression, skipped release gates | [Current release register](../CURRENT_RELEASE_STATE.md), [dated project evidence](../PROJECT_STATE.md) | Phase 1; exact candidate revision passes the full pipeline, with no mandatory release job skipped. |
| 3. P0 matter/intake, court filing, pre-trial, recovery, closure, document and access gaps | Source baseline (§2), [workflow specification](04_WORKFLOWS.md), [document specification](07_DOCUMENTS.md) | Phases 2–3; server authorization, persistence across sessions, audit, real identifiers, and truthful validation/failure states are demonstrated for each operation. |
| 3. P1 finance, approvals, court operations, stage handoffs, evidence, hearing preparation, pleadings, reports, portal and provider integrations | Priority register (§2), [finance](08_FINANCE.md), [integrations](10_INTEGRATIONS.md), [acceptance matrix](34_FULL_PRODUCT_ACCEPTANCE_MATRIX.md) | Phases 3 and 10; each enabled journey passes its role, persistence, cross-session, error/retry and provider-specific acceptance; otherwise it is explicitly unavailable. |
| 4. Task-oriented CMS landing page and navigation | CMS experience (§4), [UI/UX specification](05_UI_UX_SYSTEM.md) | Phase 5; a trained editor locates and completes routine tasks without code or developer help. |
| 5. Responsive, accessible managed hero slider | Phase 6 specification, [acceptance matrix](17_ACCEPTANCE_MATRIX.md) | Phase 6; compatible contracts, validation, editor, renderer and release snapshot; create/edit/reorder/schedule/preview and keyboard/reduced-motion behavior pass while existing hero content still renders. |
| 6–7. Visual editor, section library, purpose-built content forms, field explanations, draft protection and recoverable edits | CMS experience (§4), [UI/UX specification](05_UI_UX_SYSTEM.md), [media system](../public-platform/07_MEDIA_SYSTEM.md) | Phases 4–5; typed validation, visible linked-resource errors and retry, unsaved-change protection, accessible responsive editing, and recoverable drafts pass. |
| 7. Understandable review, approval, publish, deployment verification and rollback | Phase 7, [deployment operations](16_DEPLOYMENT_OPERATIONS.md), [acceptance matrix](17_ACCEPTANCE_MATRIX.md) | Phase 7; lifecycle states and preflight are actionable; a failed release preserves the last verified public version and rollback is proven. |
| 8. Contextual help, tooltips, guided empty states, save indicators and support diagnostics | FirmOS assistance (§4), [UI/UX specification](05_UI_UX_SYSTEM.md) | Phase 4; help is task-specific, errors have a user action and sanitized support reference, and “saved” follows server confirmation only. |
| 9–10. Server-backed firm setup and role-specific onboarding | Phase 8, [configuration architecture](20_ADMIN_SETTINGS_CONFIGURATION_ARCHITECTURE.md) | Phase 8; checklist completion derives from verified settings, tasks match roles, and onboarding leaves real matters and ledgers unchanged. |
| 11. Search, recent work, personal workspace, timeline, notifications, forms, keyboard/responsive navigation, imports/exports, system health, feedback and release notes | Cross-platform capabilities (§4), [full-product acceptance matrix](34_FULL_PRODUCT_ACCEPTANCE_MATRIX.md) | Prioritize after critical workflow dependencies; every shipped action has role, error, persistence and accessibility acceptance. Offline business-write synchronization remains deferred. |
| 12–14. End-to-end testing, usability targets, agent rules and the three assistance layers | Acceptance scenarios and hard requirements (§5); phased exit gates (§3); [security scope](15_SECURITY_SCOPE.md), [testing and QA](12_TESTING_QA.md) | Phases 1, 9 and 10; test complete authenticated journeys, record task cohort/baseline/results, preserve security and business invariants, and keep targets marked proposed until measured. |

- `docs/CURRENT_RELEASE_STATE.md` is the implementation/acceptance evidence register. `docs/PROJECT_STATE.md` is the dated verification ledger. This roadmap is the current development order. Product vision/specification documents define targets, not delivered status.
- Every status claim must identify its evidence and reviewed revision/date. Separate source inspection, local tests, CI, staging, production, and restore-drill evidence.
- Link each requirement from the 2 December product-readiness brief to its current-state entry, roadmap phase, affected specification/help content, and acceptance scenario. Keep proposed designs and targets visibly labeled.
- Keep dated audit documents intact as historical snapshots and add a current-status pointer. Synchronize the numbered full-product specification package from `docs/docs/`; do not hand-maintain divergent copies.
- Copied third-party skills under `.agents/skills`, `.claude/skills`, and `.windsurf/skills` are toolchain material, not KKA product documentation, and are outside this roadmap.

## 7. Documentation acceptance

The documentation refresh is complete when:

- the root README, documentation indexes, current release register, project evidence ledger, gap register, production/local conversion plans, agent instructions, domain specifications, public-platform guidance, and in-app Help Center/onboarding agree on the same status and roadmap;
- every product-readiness recommendation is represented in the traceability map and acceptance register, or explicitly recorded as deferred with its priority;
- dated historical audits are identifiable as historical and link to current status;
- the packaged numbered specs match their canonical source files;
- internal links, table of contents, phase dependencies, and source revisions are reviewed; and
- no document claims a test, provider delivery, production deployment, or recovery drill that was not actually evidenced.
