# Media and insights

> This is the target media model. The existing CMS has structured media management; crop/focal-point preview, clearer staff guidance, and the homepage slider media path are part of the current improvement sequence in [the readiness roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md).

Content types: article, video, press release, podcast and downloadable guide. Each publication owns slug, title, excerpt, body blocks, author, practice areas, topics, cover/media assets, SEO, social artwork, publish schedule and revision history.

Video should use asynchronous thumbnail/transcode jobs in the existing worker queue. Public playback never auto-starts audible media. Article pages use a ~760px reading measure and connect back to relevant partners/practice areas.

For hero slides, staff should be able to select approved desktop/mobile assets, inspect crop and focal position in a responsive preview, and receive actionable guidance for missing or unsuitable media. Preserve alternative text and image rights/approval metadata through preview, publication, rollback, and release history. A configured storage path or queued job is not proof that a public asset is available; verify the published release.
