# CMS and publishing

> This document defines the public-platform target. The existing structured CMS and publishing implementation are present, but the reviewed source does not include a dedicated multi-slide homepage hero manager. Current status and sequencing are in [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) and [the readiness roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md).

## Editing surface
The CMS lives inside the LawFirm OS and therefore uses the **internal OS UI system**. Public-site preview is an iframe pointing to `apps/site` so public CSS and OS CSS never collide.

## Structured blocks
Existing structured sections include `HERO`, `HERO_JUSTICE`, FirmIntroduction, PartnerLeadership, Metrics, PracticeAreas, MediaFeature, TeamFeature, Testimonials, Consultation, Quote, RichText, and ImageFeature. `HERO_SLIDER` is a proposed addition, not an implemented contract at the reviewed revision.

## Editors may control
Copy, links, media, SEO, publish state, selected variant, section visibility, approved theme/alignment options.

## Editors may not control
Arbitrary fonts/colors/pixels, custom JavaScript, custom CSS or free-form absolute positioning.

## Lifecycle
Draft → Review → Approved/Scheduled → Published → Superseded → Archived.

Publishing creates an immutable page version and should enqueue site rendering, sitemap/RSS regeneration and cache invalidation. Rollback creates a new published version rather than deleting history.

## Proposed homepage hero slider

Extend the existing section contract/editor/renderer. Support create, duplicate, edit, archive, reorder, desktop/mobile approved media, focal point/crop preview, eyebrow/headline/description, primary and optional secondary CTA, approved brand styling, active/inactive/scheduled visibility, and responsive preview. Preserve existing `HERO` and `HERO_JUSTICE` content when the new contract is introduced.

Manual navigation is the default. If autoplay is offered, make it slow, pausable, keyboard-operable, and respectful of reduced-motion preferences. Publish the slider only through the existing review, approval, release snapshot, deployment verification, and rollback lifecycle.

## Publishing and editor recovery

Show draft saved, awaiting review, approved, queued, building, deployment verification, live and verified, failed, and restored states distinctly. A failed release must leave the last verified public release active and provide actionable recovery guidance. Protect dirty editor state when closing/navigating, retain recoverable drafts where supported, and surface linked-media loading failures with retry. Preview is not publication. Routine content administration must not require HTML, CSS, JSON, terminal commands, or developer intervention.
