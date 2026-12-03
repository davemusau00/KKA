# 00 | Documentation authority and navigation

**KKA FirmOS - Self-Service Release specification v2.1**<br>
**Issued:** 2 December 2026; adopted for repository delivery on 3 December 2026.<br>
**Source-audit baseline:** `de743ac8b51a92ca01efd316dc6d1e8f09f2a964` (`main`, 19 September 2026).<br>
**Implementation base:** `9db3f2bb492e6d26d186253d00e59029091407b4`.
**Decision:** release acceptance remains blocked; this package specifies remediation, not completed implementation.

## Executive brief

KKA combines an internal matter-centred operating system, governed public website CMS, and self-hosted service stack. Operational UI paths are not uniformly connected. The latest visible predeployment run failed in the authorization regression step. Complete existing business workflows before broad staff reliance, while making content updates, staff administration, and ordinary support tasks independently operable.

## Read in this order

| Document | Purpose |
|---|---|
| [01_RELEASE_EVIDENCE.md](01_RELEASE_EVIDENCE.md) | Current facts, dated CI evidence, and blocked gates |
| [02_LEGACY_DOCUMENT_REGISTER.md](02_LEGACY_DOCUMENT_REGISTER.md) | Superseded claims, dispositions, and safe migration |
| [03_PRODUCT_AND_ARCHITECTURE.md](03_PRODUCT_AND_ARCHITECTURE.md) | Product boundaries, data authority, and target architecture |
| [04_OPERATIONAL_WORKFLOWS.md](04_OPERATIONAL_WORKFLOWS.md) | Domain-by-domain completion specifications |
| [05_SELF_SERVICE_UX.md](05_SELF_SERVICE_UX.md) | Reusable UX/help components and interaction contracts |
| [06_CMS_2_SPECIFICATION.md](06_CMS_2_SPECIFICATION.md) | Visual CMS, editing, media, leads, and publication |
| [07_HERO_SLIDER_SPECIFICATION.md](07_HERO_SLIDER_SPECIFICATION.md) | Managed responsive homepage slider |
| [08_ONBOARDING_AND_SUPPORT.md](08_ONBOARDING_AND_SUPPORT.md) | Setup centre, training, diagnostics, and escalation |
| [09_DEPLOYMENT_AND_OPERATIONS.md](09_DEPLOYMENT_AND_OPERATIONS.md) | Environment, migration, integrations, and recovery |
| [10_ACCEPTANCE_AND_QA.md](10_ACCEPTANCE_AND_QA.md) | Test matrix, gates, and staff usability acceptance |
| [11_IMPLEMENTATION_ROADMAP.md](11_IMPLEMENTATION_ROADMAP.md) | Controlling delivery order and completion evidence |
| [12_AGENT_INSTRUCTIONS.md](12_AGENT_INSTRUCTIONS.md) | Coding-agent rules and implementation handoff |
| [13_STAFF_GUIDE_ADDENDUM.md](13_STAFF_GUIDE_ADDENDUM.md) | Current staff instructions and planned changes |
| [14_SOURCE_REGISTER.md](14_SOURCE_REGISTER.md) | Pinned source evidence and limitations |
| [acceptance_tracker.csv](acceptance_tracker.csv) | Machine-readable backlog and acceptance records |

## Authority rules

1. Applicable firm-approved legal, accounting, and privacy policy is not replaced by software documentation. Confirm branch identities, file numbering, accounting configuration, deadlines, and publication permissions with the firm.
2. Current implementation claims are determined by inspected source plus dated test evidence. A current red CI run overrides earlier passing assertions; it does not erase historical evidence.
3. This adopted v2.1 suite controls forward delivery and resolves explicitly listed conflicts in older specifications. It does not declare all older domain requirements obsolete. Record unresolved conflicts in an ADR and obtain owner approval.
4. Retain domain-specific evidence and original requirements. Supersede stale status claims with links to the current release register. Do not delete legacy documents without reviewing links and history.
5. Mark every new feature PROPOSED until implemented, then SOURCE-WIRED, then VERIFIED-LOCAL, then ACCEPTED-RELEASE. An endpoint alone is not acceptance. Use BLOCKED, DEFERRED, and UNKNOWN explicitly.

## Implementation baseline

The source and CI audit remains pinned to `de743ac8`. The implementation branch starts from `9db3f2b`, which includes committed Help Center, tour, onboarding, and UI-inventory changes after the audit. The Help Center now has 17 chapters. Those changes have not been established as release accepted. Reinspect source and run the required gates at each candidate revision.

## Status boundary

CMS 2.0, the hero slider, the setup centre, shared contextual help, and workflow remediation are target designs unless their issue has implementation and acceptance evidence. The existing visual user guide v2.0 remains a dated screen-reference aid, subject to the corrections in chapter 13. Repository adoption does not grant permission to deploy, migrate live data, or publish public content.
