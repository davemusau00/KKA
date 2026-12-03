# Agentic coding rules

> This is the public-site coding contract, not a release-status report. The current website implementation and prioritized changes are tracked in [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) and [the readiness roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md). Check workspace manifests before assuming a target dependency is installed.

1. Never import internal OS UI components into `apps/site`.
2. Never expose Prisma entities directly from public controllers; map to public DTOs.
3. Never create Client/Matter directly from a public lead.
4. Preserve existing IntakeService numbering/conflict/KYC semantics.
5. Use CMS records for content; avoid realistic hard-coded business values outside fixtures.
6. Every mutation must have validation and explicit success/error states.
7. Every page must work at 360/390/768/1024/1440.
8. Maintain reduced-motion and keyboard accessibility.
9. No source-code changes should be required for ordinary page/media/team/practice-area publishing.
10. A rendered screen is not workflow completion. Add tests that prove persistence and authorization.
11. Do not report a page or release as live until deployment verification confirms the exact public release.
12. Protect unsaved editor changes and keep the last known-good release active when a build or activation fails.
13. Do not claim a multi-slide hero manager is implemented until `HERO_SLIDER` is present in shared contracts, API validation, editor, renderer, release snapshot, and acceptance coverage.
