# VPS deployment

> **Public-site specification status:** this document defines target behavior and does not establish current completeness or live deployment. Use [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) for evidence and [the current roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for delivery order.


The site should share the existing PostgreSQL, Redis, API, worker, Caddy and backup infrastructure. It is a separate static public frontend, not a second LawFirm OS.

Recommended domains:
- `kariukikagunda.co.ke` public site
- `os.kariukikagunda.com` internal OS
- `api.kariukikagunda.com` API

Caddy serves versioned static releases from `/srv/kka-site/releases/<release-id>` with `/srv/kka-site/current` as an atomic symlink. The worker can build a release after CMS publish or CI can build and upload an identified artifact.

Rollbacks switch the symlink to the previous verified release.
