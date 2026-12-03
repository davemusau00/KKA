# 06 | Website & Growth CMS 2.0

## Preserve the existing foundation

Current source has WebsiteGrowthWorkspace and panels for Overview, Pages, Content, Media, Leads, Publishing and Settings. Existing structured page sections support copy, selected assets, visibility, theme and reordering. Content has professionals, practice areas, insights/video, testimonials, trust metrics and enquiry form. Private iframe preview can merge unsaved changes and select viewport widths. Existing publishing service records durable QUEUED releases and supports restore from completed snapshots. Extend these systems, not a second CMS or arbitrary page-builder engine.

## Task-oriented information architecture

| Proposed surface | User actions |
|---|---|
| Overview | Website health, draft/review count, enquiries, last verified release, task shortcuts. |
| Homepage | Change headline, hero slider, imagery, service order, CTA and other homepage sections. |
| Pages | Find, create, duplicate, archive, edit, preview and review page versions. |
| Our People | Add/update professional portrait, title, biography, credentials, practice areas, order. |
| Practice Areas | Add services, summary, detail, FAQs, related professionals and CTA. |
| Insights & News | Article/video/announcement, author, body, image, tags, publication metadata. |
| Media Library | Upload, search, preview, crop, alt text, replace and view usage. |
| Navigation & Settings | Header/footer, contact info, brand assets, social links, SEO defaults, enquiry form. |
| Enquiries | Assign, contact, consult, qualify and hand off to intake. |
| Publishing | Pending changes, review/preflight, request release, track result, restore. |
| Website Help | Task-specific tours, hints, troubleshooting and status. |

Provide a guided overview and retain deep links or route compatibility for existing tabs. Do not expose raw JSON, IDs, HTML/CSS or arbitrary scripts to ordinary users. Use governed block templates and a public design-system renderer rather than unconstrained pixel editing.

## Visual editor specification

Desktop: left section tree with thumbnails, order and visibility; central preview with desktop/tablet/mobile modes; right inspector with meaningful grouped fields. Tablet: section tree collapses; editing drawer. Phone: sequential section selection/edit/preview with sticky save action. Header contains page name, draft state, last saved time, undo/redo within editor, preview, review and close. Avoid multiple scroll traps; ensure preview frame and editing controls remain keyboard accessible.

Use section template gallery for hero, intro, practice areas, team, media, testimonials, FAQ, contact/consultation, quote, rich text and metrics. Each card shows miniature composition, purpose and required content. Add, duplicate, move with drag and keyboard up/down, hide and remove with undo. Use stable section IDs and optimistic version checks. Preserve existing `HERO`/`HERO_JUSTICE` blocks and page version histories.

## Editor details and validation

| Content type | Required controls and help |
|---|---|
| Page | Title, page address, description, sections, optional SEO; warn about URL changes; propose redirect support only after route handling implemented. |
| Hero | Headline, supporting copy, approved image, CTA, responsive preview; multi-slide spec in doc 07. |
| Professional | Name, accurate title, portrait, summary, bio, credentials, memberships, education, practice links, visibility/order. |
| Practice area | Service title, summary, explanation, service rows, FAQs, related content. |
| Article/video | Title, excerpt, cover, author, rich-text paragraphs/headings/lists/links, tags, related practice; approved video source, captions/transcript where applicable. |
| Testimonial/metrics | Verified claims, consent where required, source/approval evidence, order; no fabricated results or confidential details. |
| Media | File selection with upload progress, type/size validation, alt text, thumbnail, crop/focal point, replacement/version handling; usage count before archive. |
| Settings | Contact details, approved logos by surface, navigation link labels/URLs, footer statement, social links and search settings. Warn against accidentally enabling noindex. |
| Enquiry form | Clear labels, required fields protected by shared contract, consent text, accessibility, no unnecessary sensitive data; test submissions in isolated environment. |

Use structured typed forms and Zod validation; migrate broad `any` models incrementally without breaking old serialized blocks. Use safe formatting for rich text, allowlisted internal/HTTPS links, sanitize user inputs and prevent script injection. Show missing dependencies with retry rather than swallowing errors; protect unsaved changes and confirm close/Escape. Authorized server draft persistence and revision checks are preferred; do not store confidential forms on disk by default. Explain Draft vs Approved vs Live explicitly.

## Publishing workflow

1. Save draft: persistent editable state, revision and last-saved actor/time. Public site remains unchanged.
2. Review: preflight lists missing required sections, invalid links, unapproved references, accessibility/image metadata, required public pages and configuration. Separate blockers from warnings. Show exact changes against last release.
3. Approve: server-enforced editor/reviewer roles; reapproval required for material changes according to policy. Scheduling uses explicit time zone and review policy. Do not promise automatic scheduling until worker behavior is verified.
4. Publish: authorized action creates frozen snapshot and durable queued release; use existing job semantics, preserve last verified release. Disable duplicate submissions or use operation key.
5. Track: display real QUEUED, building, failure, activation/verification and completed status as supported by canonical contract; map labels only after corresponding state exists. Include safe error and retry guidance.
6. Verify public site: route and asset checks, public response matches release, metadata and no unintended private/draft exposure. A queued job is not live. Show release/version and verified time.
7. Restore: select eligible completed snapshot (backend currently accepts PUBLISHED and ROLLED_BACK), explain scope and create a new audited release. Preserve historical assets, never delete old releases to rollback. Confirm last known good remains on failure.

## Enquiries workflow

Existing Leads panel supports assignment, contact logging, consultation booking and intake conversion. Improve readable list and detail: contact method, source, consent, owner, status, next action and timeline. Server enforces valid transitions and one intake handoff per eligible lead. Declined/duplicate/conflict/out-of-scope leads cannot be silently converted. Public form shows only receipt, not private operational status. Staff should handle personal data in FirmOS, not copy to public CMS records.

## Acceptance priorities

CMS-01 unsaved close and error recovery; CMS-02 save and reload page with approved media; CMS-03 complete review and publish actual release; CMS-04 rollback and failed release preservation; CMS-05 responsive editor/keyboard; CMS-06 author/profile/article lifecycle; CMS-07 lead handoff and privacy. Verify via separate editor and reviewer sessions plus public visitor; run on real local/staging services, not mocks alone.
