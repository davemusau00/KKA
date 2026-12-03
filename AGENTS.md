# KKA FirmOS agent entrypoint

Before implementation, read `docs/self-service/00_READ_FIRST.md`, `docs/self-service/12_AGENT_INSTRUCTIONS.md`, `docs/agentic/AGENTS.md`, the relevant domain specification, and the acceptance tracker. `docs/self-service/11_IMPLEMENTATION_ROADMAP.md` controls delivery order; `docs/CURRENT_RELEASE_STATE.md` and `docs/PROJECT_STATE.md` control release status and evidence.

The v2.1 suite is the forward product specification. Historical specifications remain useful where they do not conflict with it. Keep firm-approved legal, accounting, privacy, staffing, deployment, and publication decisions as owner gates. Never present proposed functionality as available or accepted without implementation evidence.

Preserve the monorepo architecture, server-authoritative business writes, authorization, ledger integrity, private document access, immutable versions, and public/private boundaries. Do not add production offline write queues, synthetic business success, or arbitrary CMS markup. Work in tested vertical slices and update the tracker and user guidance with evidence.

Do not deploy, migrate live data, or publish public content without explicit authorization. Follow `docs/agentic/AGENTS.md` for the full engineering workflow and repository invariants.
