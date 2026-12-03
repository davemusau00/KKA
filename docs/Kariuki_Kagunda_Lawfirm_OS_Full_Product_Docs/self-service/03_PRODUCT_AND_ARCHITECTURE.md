# 03 | Product and architectural contract

## Scope and boundaries

The proposed v2.1 delivery is completion and adoption of the existing platform, not a rewrite. Matter is the legal operational spine; a client can have multiple matters and an enquiry must pass intake gates before becoming a matter. Firm records, knowledge, HR, procurement and website content also have their own authorized domain objects. Public website and private operational app must remain separate in design assets, access and data exposure.

| Existing repository area | Responsibility | Delivery direction |
|---|---|---|
| `apps/web` | React/Vite/Tailwind staff OS | Preserve shell and navigation; replace legacy domain state with API-backed queries/mutations; add shared UX components. |
| `apps/api` | NestJS/Fastify service API, authentication, authorization | Keep service transaction boundaries and shared record scoping. |
| `apps/site` | Public site renderer and preview | Preserve independent public design system; typed blocks, accessible slider, static release rendering. |
| `apps/worker` | Redis/BullMQ jobs and website publishing | Durable outbox, retry/idempotency, status and verified activation. |
| `packages/contracts` | Shared contracts | Zod schemas/types for every new operation; maintain compatibility. |
| `packages/database`, `prisma/` | PostgreSQL data models, migrations | Preserve migration history; reviewed additive migrations only. |
| `packages/document-engine` | Controlled generation and rendering | Immutable versioning, approved marks, audited streams. |
| `infra`, `.github/workflows` | Deployment and acceptance | Reproducible images and required release checks. |

## Source of truth and failure semantics

PostgreSQL is authoritative for business records. Redis is queue/session infrastructure, not the sole legal record. The staff UI should use server-derived queries and mutation responses; frontend cache is disposable. Retain AppContext for presentation/compatibility only until migrated slices are complete, and gradually remove business state, seeded IDs and timestamp-based fake records from production paths. Do not delete demo fixtures until the isolated demo environment has its own route, build flag and database boundary.

Use a domain query key by firm, authorization scope, branch, object ID and filter. Server permissions and branch/matter access are enforced regardless of the UI. Invalidate affected detail, list, summary and audit queries after canonical mutation. When roles change, invalidate permission-derived state. Return IDs, versions, timestamps and structured errors from the API. Use stable idempotency keys for operations that may be retried; use concurrency tokens for edits that must not overwrite other users. Never generate missing email addresses, court results, bank details, staff identities or case facts.

| State | Required UX and behavior |
|---|---|
| Loading | Skeleton or explicit loading; controls disabled where dependencies are not loaded. |
| Empty | Verified empty server response, explanation and permitted first action. |
| Filtered empty | Show filter criteria, reset action. |
| Access denied | Explain role restriction without revealing protected record existence. |
| Network unavailable | Explain no server confirmation; preserve in-memory draft safely, allow retry. No business write queue in production release. |
| Validation failure | Field-level errors plus summary; preserve inputs; point to missing prerequisites. |
| Conflict | Show record changed, fetch latest, compare or explicitly reapply; never silently overwrite. |
| Pending job | Show queued/processing state and operation ID. Do not call it delivered, rendered, cleared or live. |
| Confirmed | Display canonical saved reference and next action; reload and second session must confirm. |

## Data and security invariants

- Maintain firm and object-level access, restricted matter policy, session/CSRF protections, private file storage and audited downloads. Server must enforce permission to review, publish, apply firm marks and post funds.
- Financial movements must use balanced authoritative entries, client/office segregation, approved transfer/disbursement rules, reconciliation and locked periods. No user-visible local arithmetic as authoritative accounting.
- Document versions immutable; controlled visual marks are distinct from cryptographic signatures. Preserve source document, rendered output, approval evidence, actor, timestamp and checksums.
- Court dates and statutory deadlines are not interchangeable. A verified court direction must be recorded once and linked to its derivative tasks/events; a calendar suggestion is not a legal determination.
- Public CMS exposes only approved public assets/content and sanctioned enquiry inputs. Draft preview requires authorized, expiring session and origin checks; no private files or client data in public snapshots.
- Offline writes, multi-node HA, MFA/OIDC, OCR, broad extensibility and advanced legal retention automation are separately scoped/deferred unless owner approves additional work. Deferral does not justify reducing existing security controls.

## Migration strategy

Complete vertical slices in order of dependency: identity/access; intake and matters; tasks/court; documents and approvals; financial flows; PI stages; reporting/operations. Maintain compatible APIs during migration. Each slice must include DTO validation, real database writes, audit, errors, responsive accessibility and test evidence. Remove old route or demo fallback only after the replacement is exercised, then regenerate the action capability inventory.
