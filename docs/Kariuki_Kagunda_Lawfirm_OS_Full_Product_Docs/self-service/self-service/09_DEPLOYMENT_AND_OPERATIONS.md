# 09 | Deployment, data migration and operations

## Existing deployment contract

Repository docs specify self-hosted VPS with Docker Compose, Caddy, private document storage, PostgreSQL, Redis, API, worker, private OS and separate public site. Historical planned internal hosts are `os.kariukikagunda.com` and `api.kariukikagunda.com/api/v1`; actual production DNS, TLS and domains require operator confirmation. Keep public website origin separate. Do not assume screenshots' branch names, bank details, provider status or balances are real configuration. Never seed production with demo data.

## Local and staging runbook

1. Record commit SHA, Node/pnpm versions, environment template and actual Compose topology. Use the lockfile. Keep environment values in secret manager/restricted env files; do not commit credentials or log tokens.
2. Provision isolated PostgreSQL/Redis and private file volumes; run `pnpm install --frozen-lockfile`, `pnpm prisma:generate`, `pnpm prisma:validate`, `pnpm typecheck`, `pnpm build`. Check exact scripts in package.json. Use `pnpm --filter @kka/public-site build:ssr` and the public boundary script in CI.
3. Run committed migrations with `pnpm prisma:migrate:deploy` on isolated clean and upgrade databases, never reset production. Verify repeated migrations and bootstrap. Review production bootstrap settings; use `pnpm bootstrap:production` only with correct environment and explicit firm/branch/admin configuration. Remove bootstrap password after use. For synthetic local acceptance only use the approved fixture commands and isolated DB names; document tests require isolated document DB per audit.
4. Start API, worker, web and site using repository scripts or Compose, check readiness, API/browser origin/session/CSRF configuration, private media, queues and preview. Run mandatory CI-equivalent acceptance; test real provider alternatives separately. Do not change production cookie/CSRF policy to get tests passing.
5. Create staging from reviewed synthetic or approved sanitized migration data. Run full end-to-end tests, staff UAT, public release rehearsal, migration and recovery drill. Record version, results, rollback plan and approvers.

## Data migration and launch

Inventory physical file references, Excel/CSV registers, client data, matter assignments, court dates, document versions and accounting balances. Map fields, normalize dates and identifiers; validate required fields, duplicates, relationships and access; preview import errors with downloadable safe report; obtain firm review; write transactional/idempotent batches with source IDs and import audit. Reconcile counts, control totals, client money and outstanding legal obligations. Never invent missing contact data or replace official dates with guesses. Do not upload client files to public CMS. Conduct dry run and reconciliation before live cutover; obtain explicit owner approval and keep an authorized rollback/restore plan.

## Integration operations

| Provider | Required evidence before relying on service |
|---|---|
| SMTP/email | Correct authorized sender, test delivery and receipt, failure/retry, account recovery and invitation. |
| SMS | Approved sender/provider credentials, real accepted message ID and delivery callbacks where available; distinguish queued/sent/delivered. |
| WhatsApp | Approved business credentials/template, webhook verification, actual delivery status; fallback agreed. |
| Judiciary/CTS | Confirm supported access and official submission/receipt workflow. If unavailable use auditable manual evidence; no fabricated live polling. |
| Daraja/M-Pesa | Correct environment/account, actual transaction references and reconciled statements; manual verified entry if automated service unavailable. |
| Calendar | Authorized calendar and scoped sync, stable event ID, failure/conflict behavior. |
| Website publishing | Worker readiness, static artifact generation, verified public activation, retained release and rollback drill. |

## Backups and recovery

Back up DB, private document/media volumes, configuration references and public release artifacts according to agreed RPO/RTO. Encrypted off-site copies with restricted access, retention and integrity checks; record actual job/size/checksum and last verified restore. Rehearse restoring to isolated environment, confirm database consistency, file hashes, record scopes, public release, critical cases and financial balances. Do not expose backup secrets or private data in admin diagnostics. Never call a generated fake snapshot a backup. Rollback app deployment only after checking migration compatibility; use reviewed recovery strategy rather than destructive down migrations.

## Operator checklist

Check service readiness and current revision; monitor queue backlog, failed jobs, disk and backups; inspect public release status; investigate failed provider callbacks using safe operation IDs. Report exceptions to responsible role, distinguish service failure from unconfirmed operation. Deployment signoff requires full CI, staging acceptance, firm UAT, agreed configuration and recovery evidence; live VPS was not checked in this review.
