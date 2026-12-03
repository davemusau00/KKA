# Test strategy

> The scenarios below are product acceptance requirements. They do not indicate that the current CI is passing. Current release evidence and the roadmap are in [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) and [the readiness roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md).

## Front-end
Unit tests for primitives and form validation, interaction tests for menu/carousel/forms, visual regression at 360/390/768/1024/1440/1920, accessibility checks and route-level smoke tests.

## API
Public DTO denial tests, rate-limit tests, lead dedupe tests, lifecycle tests, admin permission tests and lead→intake integration tests.

## Publishing
Verify draft invisibility, scheduled activation, supersede behavior, rollback, sitemap generation and static-release switching.

Also verify that a failed publication preserves the previous verified release, release status is understandable, authorized restore works, and assets from already-issued pages remain available through a release switch.

## CMS and hero slider

Verify structured edit/save/reload, dirty-state protection, recoverable drafts, linked-resource load retry, review/approval permissions, desktop/tablet/mobile preview, slide reordering/visibility/scheduling, keyboard/pause/reduced-motion behavior, legacy hero rendering, and deployment verification.

## Failure tests
Missing image, long heading/name, API unavailable, duplicate lead, slow network, form timeout, failed publish job, stale CMS edit.
