# 10 | Acceptance, tests and release gates

## Test strategy

The last retrieved CI run passed build-related steps and failed authorization regression; later stages skipped. Restore full mandatory gate order, then expand tests. Use real isolated DB/Redis, worker and browser stack for persistence and cross-origin acceptance. Unit mocks are useful but insufficient. Website growth browser coverage is currently gated by RUN_WEBSITE_GROWTH_ACCEPTANCE; ensure release CI enables required tests or runs equivalent mandatory journeys. Make root Playwright lifecycle explicit: either managed webServer for local tests or explicitly provision API/web/worker and run against configured origins. Do not weaken split-origin/CSRF acceptance to make tests pass.

| Gate | Minimum evidence |
|---|---|
| G1 Static | Frozen install, Prisma validate, typecheck, build, public SSR, boundary check, worker image. |
| G2 Security and access | Positive/negative access suite and real DB tests for firm, branch, restricted matter, private channel, document and portal scopes. |
| G3 Persistence and migration | Clean bootstrap, repeat deploy, original baseline upgrade, immutable version/ledger data retained. |
| G4 API/worker | Actual jobs, replay, failure/retry, audit, document render, publishing snapshot/restore. |
| G5 Browser | Cross-origin authenticated flows, two sessions, reload, negative permission, actual file/download and financial controls. |
| G6 Usability/accessibility | Role tasks, real editors at mobile/desktop, keyboard, visible focus, errors, reduced motion, contrast. |
| G7 Staging/operations | Approved migration dry run, providers or manual alternatives, backup restore and live-like deployment verification. |
| G8 Handover | Signed firm acceptance, staff training, current guide, outstanding risks disclosed. |

## Required verification matrix

| Test ID | Scenario | Pass criteria |
|---|---|---|
| T-01 | Invite/reset/session | Single-use invite/reset, correct role, revoke and access denial after deactivation. |
| T-02 | Restricted communications | Correct scoped list, direct read/send, realtime, member/assignment/revocation and other-firm denial. |
| T-03 | Intake conversion | Conflict/KYC gates, one canonical matter, same record across reload/session, no fake contact fields. |
| T-04 | Matter stage transition | Server prerequisites enforced, handoff persisted and acknowledged. |
| T-05 | Tasks and deadlines | Linked task and notification; statutory controls preserved. |
| T-06 | Court outcome | Atomic linked dates/deadline/task/audit, duplicate replay safe. |
| T-07 | Filing, service and pre-trial evidence | Real evidence, persisted status and negative transition tests for filing and service. Pre-trial requirements follow saved court directions and deadlines, with current linked evidence, blocked readiness when evidence is incomplete, and verified access and replay. |
| T-08 | PI evidence/hearing | Full details persist and authorized second user retrieves. |
| T-09 | Recovery/closure | Recovery persists; closure blocked until approved evidence/funds/tasks conditions satisfied. |
| T-10 | Document storage | Real binary upload/download/version and permission tests; source preserved after marks. |
| T-11 | Approvals | Correct reviewer, persisted decision and stale or duplicate handling. Document review must open an exact assigned version, preserve newer drafts and deny decision or queue access when document access is lost. Each other approval type must verify its own persisted domain effect. |
| T-12 | Finance | Balanced journals, receipt clearing, requisition, trust separation, reconciliation and period lock. |
| T-13 | Leave/procurement | Correct configured policy, approvals, audit and custody return. |
| T-14 | Reports | Real scoped metrics match controlled fixture totals; no synthetic branch counts. |
| T-15 | Client portal | Invite/access/revoke, cross-client isolation and verified uploads. |
| T-16 | CMS edit | Save/reload page, linked assets, profile/article, errors/retry, unsaved changes guard. |
| T-17 | Hero slider | Add, reorder, duplicate, disable, mobile media, schedule contract, one-slide fallback. |
| T-18 | Preview and permissions | Private preview of saved/unsaved changes, token expiry, origin and noindex/no-store. |
| T-19 | Publishing | Approved snapshot, real job, public routes/assets, verified release; unauthorized publish denied. |
| T-20 | Failed publish/restore | Retain last known good; restore completed snapshot to new audited release. |
| T-21 | Lead handoff | Public form receipt, assign/consult, one intake and consent handling. |
| T-22 | Help/onboarding | Persist state, resume, role-aware tour, correct anchors, no permission changes. |
| T-23 | Error/offline | Connection loss, failed save, no synthetic success, safe retry and duplicate protection. |
| T-24 | Responsive/accessible | 360–1920 widths, no clipped forms, keyboard focus and accessible slider controls. |
| T-25 | Import/restore | Review migration dry run, count/control totals, isolated backup restore. |
| T-26 | Firm setup | Evidence-based configuration state, no manually fabricated verification. |

## Staff usability acceptance (proposed targets)

Recruit representative firm roles; give task goals, not step-by-step coaching. Record completion, errors, time, assistance, confusion and accessibility. Target at least 90% routine task completion without developer help, five minutes for a trained editor to prepare a routine homepage change, 100% critical acceptance scenarios passing, zero silent failures, and no unresolved critical privacy/financial/court blockers. These thresholds are proposals, not measurements. Require partner/finance/administrator review of applicable tasks and accessibility feedback. Keep screen recordings or sanitized screenshots with permission; never capture real client details unnecessarily.

## Evidence template

For every scenario record test ID, commit, environment, date/time, role, synthetic fixture reference, action sequence, expected/actual result, server/audit IDs (sanitized), test log/artifact link, pass/fail/blocked, reviewer and follow-up issue. On failure preserve evidence; do not lower assertions merely to turn CI green. Release gates pass only when mandatory tests execute successfully. Skipped, disabled, pending and unverified are not passes.
