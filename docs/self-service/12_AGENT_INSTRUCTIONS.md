# 12 | Coding-agent implementation contract

Use this file after owner adoption as the working instruction for the existing KKA monorepo. Read 00, 01, 02, 03, the relevant domain specification, acceptance matrix and tracker. Inspect current Git head and CI again before changes. The baseline in this pack is historical after any new commit. Do not infer implementation from planned documents.

## Mandatory execution rules

1. Preserve implemented architecture, public/private boundary, matter authorization, financial integrity, document versions, immutable website releases and current branding. No framework replacement or unrelated rewrite without an ADR.
2. Begin with source trace: current UI control → hook/context → API contract → permission/service → persistence → worker if relevant → response/UI. Identify legacy and connected code paths separately. Verify model field ownership before modifying Prisma conditions.
3. Implement smallest complete vertical slice: schema/migration only when required, typed shared contract, authorized service, UI and test. Use canonical server IDs and actual timestamps. No demo-only operation exposed as authoritative. No duplicate business store or localStorage fallback in production.
4. Retain useful demo data only behind isolated dev mode and prevent production bootstrap from importing fixtures. No fake emails, provider references, document statuses, balances, branch metrics or delivery success.
5. Do not weaken access/session/CSRF, ledger balance, court date controls, private storage or publication permissions to make a test pass. Test both allowed and denied users on real DB where relevant.
6. Each mutation handles loading, validation, connectivity, unauthorized, conflict and success. Protect unsaved work; do not persist confidential drafts in browser storage by default. Show pending jobs distinctly from completed outcomes.
7. Build CMS with governed sections, approved assets and existing public renderer; no arbitrary HTML/CSS/JS. Extend the typed block and publishing lifecycle for HERO_SLIDER with backwards compatibility. Keep old releases readable.
8. Add contextual help and role-aware empty states to every completed slice. Update the shared topic registry, tours, user manual and docs links. Only document actual controls as currently available; future controls labeled proposed.
9. Run targeted tests then full required gates. Report exact commands, exit codes, failures/skips and evidence paths. Do not claim CI green if latest run failed or mandatory tests did not execute. Do not change tests to match incorrect behavior.
10. Never expose credentials, live client data or private paths in public assets, logs or screenshots. Do not deploy, migrate live data or publish content without explicit authorized approval.

## First PRs

- PR 1: REL-01/QA-01. Reproduce communications regression; derive truth table; test channel-level and matter-level conditions against Prisma; fix source/test as appropriate; ensure mandatory CI executes and document exact result.
- PR 2: DOM-01 and MAT-03/04. Replace local intake/matter mutations with authoritative API and query invalidation; use actual returned matter IDs; verify access and conflict/KYC gates.
- PR 3 onward: connected court, documents, approvals, finance, PI recovery/closure, then UX and CMS slices in roadmap order. Parallel UX work must not misrepresent unavailable workflow actions.

## PR response template

Issue IDs; baseline SHA; verified source findings; scope and exclusions; files changed; data migration/rollback; permission/edge cases; UI/UX and help changes; tests and results; known blockers; documentation changes; reviewer requirements. Mark tracker `VERIFIED-LOCAL` only with reproducible evidence; `ACCEPTED-RELEASE` only after required release gates and authorized signoff.

## Root AGENTS entrypoint

The reviewed repository-level entrypoint is `AGENTS.md`. It points contributors to this contract, the existing `docs/agentic/AGENTS.md`, the v2.1 roadmap, and current release evidence. `AGENTS_PROPOSED.md` is retained as provenance and is not the active instruction file.
