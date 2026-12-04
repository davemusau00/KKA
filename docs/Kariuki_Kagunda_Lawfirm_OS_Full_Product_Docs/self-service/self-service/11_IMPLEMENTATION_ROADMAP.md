# 11 | Implementation roadmap and backlog governance

## Sequence and dependencies

| Phase | Priority | Deliverables | Exit gate |
|---|---|---|---|
| 0 Stabilize | P0 | Pin baseline, verify auth regression, fix test infrastructure, capture CI evidence. | G1–G2 pass, remaining gates execute. |
| 1 Core spine | P0 | Typed domain adapters, canonical queries, real intake conversion/matter updates/stages, remove production local fallback. | T-03/T-04/T-05 pass. |
| 2 Legal workflow | P0 | Court filing/service/outcomes, PI stages, recovery/closure, approvals and documents. | T-06–T-11 pass; blocked actions truthful until complete. |
| 3 Money & operations | P0/P1 | Finance authoritative UI, reporting, HR/procurement, portal acceptance. | T-12–T-15 pass or explicitly owner-scoped release exclusions. |
| 4 UX foundation | P1 | Shared errors, help, draft guards, action search, empty states, role dashboards. Can parallelize once core conventions agreed. | T-22/T-23/T-24 for completed slices. |
| 5 CMS 2.0 | P1 | Task landing, typed editors, media, private preview, preflight and verified release/restore. | T-16/T-18–T-21 pass. |
| 6 Hero slider | P1 | Compatible schema/editor/renderer, accessibility, publishing and schedule behavior. Depends on CMS/renderer contracts. | T-17/T-19/T-20/T-24 pass. |
| 7 Adoption | P1 | Firm Setup Centre, role tours, contextual topics, documentation refresh. | T-22/T-26 and staff usability targets. |
| 8 Release | P0 gate | Full CI, staged migration and provider testing, recovery rehearsal, firm UAT, guide and support handoff. | G1–G8; firm signoff. |

## Implementation tickets

The tracker CSV is initialized with evidence-based statuses, proposed role owners and linked tests. Each issue should be implemented as a bounded vertical slice, not a broad mockup. Use issue ID in PR title, state actual paths changed, compatibility and migrations, role/permission checks, before/after behavior and test evidence. Record blocked dependencies instead of closing tickets prematurely. Example issue: DOM-01 — replace intake conversion with authorized API, use canonical returned IDs, invalidate client/intake/matter queries, remove fake email/default user IDs, exercise conflict/KYC rejection, replay and cross-session persistence; update help topic and screenshot only after passing T-03.

## Definition of ready and done

Ready: user goal, authority/permission, scope, exact existing paths, acceptance IDs, required migration/provider/firm decision and dependencies identified. Done: code review, tests executed, evidence saved, documented status changed, UX states and help updated, rollback impact considered. P0 issues may not be waived by hiding defects behind polished screens; an explicitly reduced release requires owner approval, safe unavailable state and a documented limitation. No arbitrary percentage-complete based on screens or API counts.

## Ownership and governance

Proposed owners: engineering lead for code/CI, firm partner for legal workflows and release approval, finance lead for ledger policy, administrator for staff and branches, editor/reviewer for public content, technical operator for infrastructure. The user must confirm assignments. Review progress per issue, dependency, status and evidence; retain a dated decisions register for firm-specific policy, schedule implementation, media claims, release scopes and architecture changes. Avoid rewriting prior historical evidence; add a newer dated record.
