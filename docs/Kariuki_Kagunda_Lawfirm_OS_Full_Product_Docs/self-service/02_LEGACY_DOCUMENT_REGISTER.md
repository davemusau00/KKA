# 02 | Legacy documentation reconciliation

## Purpose

The repository contains successive additive documentation layers. Older material is often useful as a domain specification, but the old claims and instructions must not compete with current release evidence. This register is a proposed disposition map, not an assertion that files have already been edited or moved.

## Reviewed file-level dispositions

| Existing file | Disposition | Conflict or action |
|---|---|---|
| `README.md` | RETAIN + UPDATE | Keep architecture and invariants; add public `apps/site` to topology where omitted, replace old 94-test reference with dated evidence link; link v2.1. |
| `VALIDATION_STATUS.md` | SUPERSEDE status | 13 Sep says access suite passes without regression; latest retrieved 19 Sep CI fails. Preserve dated results, add current red-run warning. |
| `docs/CURRENT_RELEASE_STATE.md` | SUPERSEDE status | 13 Sep normative register predates 19 Sep audit/CI. Keep backend/domain evidence; replace current-readiness authority after adoption. |
| `docs/PROJECT_STATE.md` | RETAIN evidence + UPDATE pointer | Dated 94/94 access pass is historical. Add later CI result; retain evidence ledger. |
| `docs/COMPREHENSIVE_FINDINGS_AUDIT_2026-09-19.md` | RETAIN audit + QUALIFY | Most recent detailed repo audit found. Do not blindly apply suggested Prisma predicate; verify model semantics. Warnings/disabled buttons qualify silent-write findings. |
| `docs/UI_INTEGRATION_AUDIT.md` | HISTORICAL | 7 Sep inventory and mock findings are dated, not current defect counts. Re-run inventory and compare each U-ID before closing. |
| `docs/UI_SURFACE_INVENTORY.json` | REGENERATE | Dated control counts are not operational completion percentages. Regenerate using repo script and pin commit. |
| `docs/INTEGRATION_INSTRUCTIONS.md` | PARTIALLY SUPERSEDE | Explicit graceful fallback to local storage/queued sync conflicts with online-only authoritative writes. Replace production fallback guidance; reconcile port examples with runtime config. |
| `docs/PRODUCTION_CONVERSION.md` | RETAIN contract + UPDATE plan | Online confirmed writes, clean DB, split origins and launch gates remain; 7 Sep phase/status table is dated. |
| `docs/LOCAL_ONLY_CONVERSION_PLAN.md` | RETAIN engineering rules + UPDATE | Valuable vertical-slice acceptance rules; replace old phase state with tracker. |
| `docs/PREDEPLOYMENT_FOUNDATION.md` | RETAIN evidence | Historical bootstrap and split-origin verification; not current release signoff. Recheck current migrations and runtime configuration. |
| `docs/DOCUMENT_WORKFLOWS.md` | RETAIN scoped evidence | Real document-engine milestone is not evidence that every explorer/matter upload path is connected. |
| `docs/DEV-PHASE-2.MD` | PARTIALLY SUPERSEDE | Opening says no persisted onboarding and progress is localStorage-only. Source now calls authApi.updateOnboarding; server state migration exists. Preserve proposed future recurring meetings/spend ideas pending verification. |
| `docs/CALCULATED_LEAVE.md` | RETAIN scoped specification/evidence | Leave calculations and known limits remain useful. Revalidate implementation and firm-approved policy before operational signoff. |
| `docs/ENTERPRISE_SUBSYSTEMS_IMPLEMENTATION.md` | RETAIN increment evidence | Increment describes activation of existing models; not full platform acceptance. |
| `docs/FULL_PRODUCT_INDEX.md` | RETAIN vision + UPDATE authority | Full-product doctrine and index remain useful; avoid treating every proposed capability as current. |
| `docs/CHANGELOG_FULL_PRODUCT_2026-09-06.md` | ARCHIVAL changelog | Keep immutable historical record. |
| `docs/README.md` | REWRITE as navigation | Already warns old same-host, seed and MVP instructions are historical. Add v2.1 precedence and remove mixed live/legacy instructions from the primary index. |
| `docs/MASTER_DEVELOPER_GUIDE.md` | RETAIN reference + SUPERSEDE conflicts | 4,803-line compilation of older specs. Keep domain intent, but supersede conflicting MVP/authority/offline/security claims and deduplicate rather than edit blindly. |
| `docs/agentic/AGENTS.md`, `BUILD_PROMPT.md` | UPDATE agent entrypoints | Existing agent contract contains MVP and older stack targets; preserve vertical-slice rules. Add source precedence, online-only production writes, public site and current gate evidence. |
| `docs/docs/09_OFFLINE_PWA.md` | DEFER offline business writes | IndexedDB mutation queue/background sync is future scope, not current operational behavior. PWA shell/installability is separate. |
| `docs/docs/22_CURRENT_REPOSITORY_AUDIT_AND_GAP_REGISTER.md` | HISTORICAL | 6 Sep audited commit `932a4919`; prototype-era findings should not be called current. |
| `docs/public-platform/06_CMS_AND_PUBLISHING.md` | RETAIN + EXTEND | Governed blocks and separate preview boundary retained; add slider, draft safety, preflight and release verification. |
| `docs/public-platform/15_LOCAL_IMPLEMENTATION_STATUS.md` | RETAIN dated local evidence | 10/11 Sep local renderer, lead, preview and release tests; not VPS or current CI acceptance. |
| `docs/public-platform/17_GAP_AUDIT.md` | RETAIN remediation history | Distinguish original pre-fix gaps from documented local fixes; remote runtime/release still requires current evidence. |
| `docs/public-platform/18_LAWYER_FRIENDLY_MANAGEMENT_UI_PLAN.md` | EXTEND, not replace | Structured forms and private preview already exist; next increment adds dirty-state guard, visual studio, CMS help and hero slider. |

## Directory-level triage (inventory only)

The numbered `docs/docs/00–37` set includes charter, architecture, data model, workflows, UI, security, deployment, full-product extension, configuration and acceptance matrices. Retain it as a domain reference pending individual review. Except files explicitly named above, contents were not comprehensively inspected. `docs/public-platform/01–18` includes public design system, components, deployment and acceptance; preserve useful public style and boundary rules. `docs/Kariuki_Kagunda_Lawfirm_OS_Full_Product_Docs/` and reference/asset directories need deduplication and provenance review, not blanket deletion. Check canonical links before moving any file. Do not copy secrets from environment examples into documentation.

## Replacement text for stale documents

Suggested banner for the old validation files:

> Historical evidence dated 13 September 2026. Not current release acceptance. The retrieved 19 September 2026 predeployment run failed at authorization/access regressions and skipped subsequent gates. See docs/self-service/01_RELEASE_EVIDENCE.md and the linked CI run. Earlier passes remain evidence of their original scope.

Suggested banner for older implementation plans:

> Historical specification. Preserve domain requirements unless explicitly superseded by the adopted v2.1 authority rules. Production business writes must be server-confirmed. Do not implement local-storage or synthetic success fallback. New release status is tracked in docs/self-service/acceptance_tracker.csv.

## Documentation migration procedure

1. Inventory docs, links, duplicate titles, screenshots, version/date and owners. Create a baseline branch/tag or commit reference before edits.
2. Add `docs/self-service/` and update index pointers. Add suggested banners, not mass deletions.
3. Compare numbered scope docs against schema, API contracts, UI and current policies. Record conflicts and decisions by ID, including original quotation, replacement and rationale.
4. Mark docs `CURRENT`, `HISTORICAL`, `SUPERSEDED`, `DRAFT` or `DEFERRED`. Use current status only when evidence matches the release. Keep redirects or stub index files when moving docs.
5. Reconcile guide screenshots and labels after implemented changes, remove synthetic identifiers or redact sensitive example data, update Help Center content and test links. Rebuild PDF after acceptance.
6. Require documentation updates in PR review. For each new feature record status, routes, roles, prerequisites, real acceptance evidence, known limits, and source SHA. Use date and revision metadata.

No repository files have been modified in preparing this register.
