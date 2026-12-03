# 08 | Onboarding, configuration and support

## Existing capabilities and extension

At implementation base `9db3f2b`, OnboardingWizard calls the onboarding API and displays explicit save failure. GuidedTourEngine defines eight tracks (core, advocate, paralegal, court clerk, finance, admin, partner, technical admin). HelpCenterWorkspace has 17 manual chapters and uses server onboarding state. Extend those features rather than replacing them. Older DEV-PHASE-2 opening claims that onboarding is not persisted are outdated relative to this source. The committed help/tour changes have not yet passed a fresh full acceptance run.

## Firm Setup Centre (proposed)

Use permissioned setup status derived from real server configuration. Each item has Not started, Needs attention, Configured, Verified or Not applicable; owner, last verification and deep link. Some policy approvals need human signoff. Do not let a tick-box grant access or claim test success.

| Setup item | Evidence and owner (proposed) |
|---|---|
| Firm identity & branch register | Approved name, contact, logo and real branches; firm admin. |
| Staff and role assignments | Personal invitations, least-privilege grants, verified sign-in; admin/partner. |
| Matter references & workflows | Agreed numbering, practice template, stage gates, responsible staff; partner. |
| Calendar/deadlines | Reviewed date policies, branch context, real court processes; advocates/clerk. |
| Finance | Approved accounts, client/office separation, opening balances, reconciliation; finance/partner. |
| Documents and marks | Templates, reviewers, execution policies, authorized marks; partner/admin. |
| HR/operations | Leave policies, staff profiles, procurement approval rules; HR/admin. |
| Communication | Real SMTP/SMS sender and delivery tests, approved manual alternatives; admin. |
| Website | Approved pages, brand images, contacts, consent text, verified public release; website editor/partner. |
| Recovery | Backup evidence and tested restore; technical admin. |
| Staff training | Role-specific accepted workflow tasks; team leads. |

## User onboarding

Invitation → accept and set password → sign in → confirm identity/role/branch → core tour → role tour → Help Center → complete. Allow postpone and resume using canonical server state. If role changes, present relevant new guidance without resetting historical evidence unnecessarily. Never grant permissions from onboarding. Add website editor and reception/HR tracks or task-based playlists if role model supports them; maintain existing eight tracks. Use stable route and data-tour anchors. Skip unavailable/unauthorized steps with clear message; don't invent demo records in live DB.

## Contextual training map

Advocate: open assigned matter, next action, stage evidence, tasks, court date and document review. Paralegal: intake checks, evidence and handoff. Clerk: diary, filing/service evidence and outcome. Finance: receipt, clearing, requisition, reconciliation, trust controls. Partner: reviews, exceptions, closure. HR: leave and procurement approvals. Admin: invitations, access, branches and setup. Editor: update hero, add professional/article, select media, review/preview, publish and verify. Training records must be isolated from actual files and financial ledgers.

## Support levels

Level 0: contextual hints, FAQ and search. Level 1: firm administrator handles configuration, invitations, permissions and common errors. Level 2: technical operator handles verified provider failures, queues, release problems and deployment recovery. Level 3: engineering investigates defects with operation references and logs. Provide safe diagnostics export (time, module, operation ID, code, revision, sanitized service status), not credentials, session tokens or client content. Require escalation for failed/uncertain court or financial records; never advise repeated posting blindly.

## Minimum FAQs to maintain

Why is an action missing? (permission/configuration or unavailable feature); Why can I not save? (connectivity/validation/conflict); How do I recover a password? (existing recovery and approved admin route); What is the difference between task due date and legal deadline?; How do I publish website content?; Why is my website update not live?; How do I replace an image or restore a release?; How do I know an SMS/payment/filing succeeded?; What can I do while offline? (no offline business writes in current release). Link each FAQ to real screen/topic and verify after changes.
