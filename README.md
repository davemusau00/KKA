# Kariuki Kagunda & Co. Advocates OS

> **Current readiness:** the reviewed source revision is not release accepted. See [the current release register](docs/CURRENT_RELEASE_STATE.md), [dated project evidence](docs/PROJECT_STATE.md), and the adopted [v2.1 implementation roadmap](docs/self-service/11_IMPLEMENTATION_ROADMAP.md) with its [acceptance tracker](docs/self-service/acceptance_tracker.csv). The latest visible predeployment run failed at authorization and record-access regressions; older passing reports are historical until rerun on a candidate revision.

Enterprise law-firm operating system for Kariuki Kagunda & Co. Advocates, built as a unified TypeScript monorepo with an interactive React frontend, NestJS/Fastify API, BullMQ worker, and Prisma 7 database.

---

## 1. Monorepo Architecture

The repository is structured as a `pnpm` monorepo with strict package boundaries:

```text
KKA/
├── apps/
│   ├── web/           # React 19 + Vite + Tailwind CSS SPA (@kka/web)
│   ├── site/          # Public website and SSR build (@kka/public-site)
│   ├── api/           # NestJS + Fastify REST & Realtime API (@kka/api)
│   └── worker/        # BullMQ Asynchronous Job Processing Daemon (@kka/worker)
├── packages/
│   ├── contracts/     # Shared Zod schemas, DTOs & type definitions (@kka/contracts)
│   ├── database/      # Prisma 7.10.0 Client, repositories & DB schema (@kka/database)
│   ├── document-engine/ # Shared API/worker rendering and application logic
│   ├── site-tokens/   # Public-site design tokens
│   └── site-ui/       # Public-site UI components
├── prisma/
│   ├── schema.prisma  # Authoritative relational database schema
│   └── migrations/    # Version-controlled SQL migration history
├── infra/
│   ├── Caddyfile      # Production reverse proxy and TLS configuration
│   ├── docker-compose.production.yml  # VPS production orchestration
│   └── scripts/       # Deployment, backup, and restore shell runbooks
├── docs/              # Current release evidence, roadmap, and product specifications (00 through 38)
├── pnpm-workspace.yaml
├── prisma.config.ts
├── tsconfig.base.json
└── package.json
```

---

## 2. Technology Stack

- **Runtime & Engines**: Node.js `>=24 <25 || >=26 <27` with `pnpm@10.15.1`. Current verification versions are recorded with acceptance evidence.
- **Backend API**: NestJS 11 with `@nestjs/platform-fastify` and Fastify plugins (rate limiting, multipart, cookies, helmet).
- **Internal web app**: React 19, Vite 6, Tailwind CSS, Lucide icons, Motion, and the FirmOS workspace UI.
- **Public website**: Separate React 19/Vite 6 app in `apps/site`, with shared design packages in `packages/site-tokens` and `packages/site-ui`.
- **Database & ORM**: PostgreSQL 18 with Prisma ORM 7.10.0 (`prisma.config.ts` configuration).
- **Queues & Ephemeral Store**: Redis 8.2 with BullMQ for asynchronous jobs (mail delivery, document conversions, audit aggregation).
- **Realtime**: Socket.IO gateway for live event broadcasting.
- **Reverse Proxy**: Caddy 2 with automatic HTTPS and HTTP/2 proxying to NestJS and static web assets.
- **Security & Auth**: Argon2id password hashing, opaque server-side session tokens in Redis (`kka_sid`), and server-side RBAC guards.

---

## 3. Developer Quickstart

### Prerequisites
- Node.js 24.x or 26.x (`node --version`)
- pnpm 10.15.1 (`npm install -g pnpm@10.15.1`)
- Docker Engine & Compose (for PostgreSQL 18 & Redis 8.2)

### Installation
```bash
# Clone the repository
git clone https://github.com/davemusau00/KKA.git
cd KKA

# Install all monorepo dependencies
pnpm install

# Copy environment configuration
cp .env.backend.example .env
```

Generate the application encryption key:
```bash
openssl rand -base64 32
```
Paste this value into `APP_ENCRYPTION_KEY_BASE64` inside `.env`.

### Database Setup
```bash
# Generate the typed Prisma client
pnpm prisma:generate

# Validate the relational schema
pnpm prisma:validate

# Apply the committed migrations to a clean database
# Confirm DATABASE_URL points to a disposable local database before running.
pnpm prisma:migrate:deploy

# Do not run production bootstrap as part of local setup. It is a gated deployment operation.

# Alternative for an isolated synthetic development/test database only
# pnpm seed:fixtures
```

### Running Local Development Servers

You can launch components individually:

```bash
# Frontend web application (runs Vite on http://localhost:5173 with proxy to API)
pnpm dev:web

# Public website (runs Vite on http://localhost:5174)
pnpm --filter @kka/public-site dev

# Backend API server (set API_PORT=3015 for the default Vite proxy)
pnpm dev:api

# BullMQ asynchronous worker
pnpm dev:worker
```

> Local development uses web port `5173`, public-site port `5174`, and API port `3015` (override `VITE_BACKEND_URL` when needed). Use local `WEB_ORIGIN`, `API_PUBLIC_URL` and cookie settings. The Compose/Caddy target names are `kariukikagunda.com`, `os.kariukikagunda.com`, and `api.kariukikagunda.com`; these names are not proof that a live deployment exists. Historical separate-origin rehearsal evidence is in [PREDEPLOYMENT_FOUNDATION.md](docs/PREDEPLOYMENT_FOUNDATION.md).

---

## 4. Candidate Verification Commands

These commands describe candidate checks; they do not report current results. The latest visible predeployment CI run failed at authorization and record-access regressions. Use an isolated disposable database and follow [the acceptance matrix](docs/docs/34_FULL_PRODUCT_ACCEPTANCE_MATRIX.md) before assessing a release.

```bash
# Validate Prisma schema
pnpm prisma:validate

# Typecheck all workspace packages
pnpm typecheck
pnpm --filter @kka/web typecheck:tests

# Run unit and foundation tests
pnpm test

# Run the dedicated authorization & record-access regression suite
pnpm --filter @kka/api test:access

# Run document workflows and engine tests
pnpm --filter @kka/api test:documents

# Build all workspace packages for production
pnpm build
```

See [CURRENT_RELEASE_STATE.md](docs/CURRENT_RELEASE_STATE.md), [VALIDATION_STATUS.md](VALIDATION_STATUS.md), and [PROJECT_STATE.md](docs/PROJECT_STATE.md) for dated evidence and current blockers. No application checks were run for this documentation update.

---

## 5. Production conversion status

The current dependency-ordered plan is [the adopted v2.1 implementation roadmap](docs/self-service/11_IMPLEMENTATION_ROADMAP.md), tracked by [acceptance_tracker.csv](docs/self-service/acceptance_tracker.csv). [PRODUCTION_CONVERSION.md](docs/PRODUCTION_CONVERSION.md) is retained as a broader historical conversion plan; [DOCUMENT_WORKFLOWS.md](docs/DOCUMENT_WORKFLOWS.md) and [PREDEPLOYMENT_FOUNDATION.md](docs/PREDEPLOYMENT_FOUNDATION.md) contain scoped historical verification that does not establish current release acceptance.

Demo seed data and persona-switching tools are development-only. Some legacy business mutations still exist in `AppContext.tsx` and are not authoritative until connected to a server-confirmed workflow. API failure must not expose synthetic records or report local work as saved. [PROJECT_STATE.md](docs/PROJECT_STATE.md) lists dated evidence; the historical hybrid-bridge tier matrix is superseded.

---

## 6. Deployment topology and operator runbooks

> **Target configuration, not live deployment evidence.** This repository review did not inspect a production host or verify that any listed domain is currently serving this release. The compose and proxy files describe a deployment target. Before an operator uses them, follow [the deployment checklist](docs/infra/DEPLOYMENT_CHECKLIST.md) and [restore runbook](docs/infra/RESTORE_RUNBOOK.md), attach the required release evidence, and confirm the approved target and rollback plan.

### Configured topology
```text
Internet
   │
   ▼
 Caddy (Ports 80 / 443)
   ├── kariukikagunda.com -> public release service (site:5175)
   ├── os.kariukikagunda.com -> FirmOS SPA (apps/web/dist)
   └── api.kariukikagunda.com -> NestJS API (api:3000)
                                  ├── PostgreSQL 18 (private network)
                                  ├── Redis 8.2 (private network)
                                  ├── private document and firm-mark volumes
                                  └── BullMQ worker and public release volume
```

### Operator commands after release approval

These commands operate on the configured Compose project when run on the deployment host. They do not by themselves establish a safe or accepted release.

```bash
# Build and start the configured stack only after the deployment gates above pass
docker compose -f infra/docker-compose.production.yml up -d --build

# View container logs
docker compose -f infra/docker-compose.production.yml logs -f --tail=200
```

### Infrastructure Documents
- [Deployment Checklist](docs/infra/DEPLOYMENT_CHECKLIST.md)
- [Disaster Recovery & Restore Runbook](docs/infra/RESTORE_RUNBOOK.md)
- [Caddy Configuration](infra/Caddyfile)

---

## 7. Required Architectural Invariants

1. **Matter-Centric Spine**: Every operational object (tasks, court mentions, deadlines, documents, invoices, messages) relates back to an authoritative Matter.
2. **Integration Truthfulness**: Provider adapters (Judiciary CTS, M-Pesa Daraja, WhatsApp Cloud, Africa's Talking) never fabricate success. Unavailable or unconfigured providers explicitly report unconfigured status.
3. **Firm Marks, Visual Signatures & Stamps**: The marks subsystem uses controlled, versioned image assets. Applying a mark generates an immutable document version with audited user, checksum, placement, and timestamp. Visual signatures do not imply cryptographic signing.
4. **Trust Fund Separation**: Client trust money is strictly isolated from office operational funds in separate ledgers with double-entry invariants.
5. **Private Document Storage**: All legal documents reside outside the public web root and are accessed exclusively through audited, authorized API streams.

---

## 8. Documentation Index

The repository includes a comprehensive specification suite in the `docs/` directory:

| Section | Key Documents |
|---|---|
| **Full Product Index** | [FULL_PRODUCT_INDEX.md](docs/FULL_PRODUCT_INDEX.md), [MASTER_DEVELOPER_GUIDE.md](docs/MASTER_DEVELOPER_GUIDE.md) |
| **System Architecture** | `01_SYSTEM_ARCHITECTURE.md`, `18_VPS_STACK.md`, `19_FULL_PRODUCT_VISION_AND_CAPABILITY_MAP.md` |
| **Domain & Data Models** | `02_DOMAIN_MODEL.md`, `03_DATA_MODEL.md`, `23_FULL_PRODUCT_DOMAIN_AND_MODULE_EXPANSION.md` |
| **Workflows & Operations** | `04_WORKFLOWS.md`, `06_CALENDAR_TASKS_COMMS.md`, `25_WORKFLOW_AUTOMATION_CUSTOM_FIELDS_FORMS.md` |
| **Documents & Firm Marks** | `07_DOCUMENTS.md`, `21_FIRM_MARKS_SIGNATURES_STAMPS_AND_EXECUTION_BLOCKS.md` |
| **Finance & Ledgers** | `08_FINANCE.md`, `33_SETTINGS_SCOPE_PRECEDENCE_MATRIX.md` |
| **Configuration & Admin** | `20_ADMIN_SETTINGS_CONFIGURATION_ARCHITECTURE.md`, `37_CONFIGURATION_CATALOG_FULL_PRODUCT.md` |
| **Public Website & Publishing** | [Public-platform specifications](docs/public-platform/01_PRODUCT_VISION.md), [CMS and publishing](docs/public-platform/06_CMS_AND_PUBLISHING.md), [release checklist](docs/public-platform/14_MERGE_AND_RELEASE_CHECKLIST.md) |
| **Testing & Deployment** | `12_TESTING_QA.md`, `16_DEPLOYMENT_OPERATIONS.md`, `34_FULL_PRODUCT_ACCEPTANCE_MATRIX.md` |
