# 14. Seed Data and Demo Scenarios

> These are test/demo scenarios, not real firm records, legal advice, or release evidence. Check [`CURRENT_RELEASE_STATE.md`](../CURRENT_RELEASE_STATE.md) and [the readiness roadmap](38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for current implementation and acceptance.

Seed data should feel like a real firm without using real client secrets.

## Organization
Kariuki Kagunda & Co. Advocates

## Branches
- Nairobi Branch
- Branch Two

Names can be changed when confirmed.

## Users
- Senior Partner
- Advocate A
- Paralegal A
- Administrator
- Court Clerk
- Finance Officer
- Technical Administrator

## Scenario A: Active RTA Matter

Internal ref:
`KKC/PI/2026/00427`

Client:
Jane Wanjiku Demo

Current stage:
Medical Documentation

Tasks:
- Follow up medical report
- Upload police abstract
- Confirm insurer

Documents:
- Treatment Notes v1
- Police Abstract v1
- ID Copy v1

Calendar:
- Client follow-up
- Medical appointment

Expenses:
- medical report request
- transport

## Scenario B: Filed Matter

Current stage:
Service

Court proceeding:
Demo MCCC E1234/2026

Documents:
- Plaint v3 filed
- Verifying Affidavit signed
- Filing receipt

Tasks:
- Serve defendant
- Upload affidavit of service

## Scenario C: Hearing Matter

Calendar:
- Hearing tomorrow 09:00

Linked:
- hearing preparation task
- bundle
- witness statement
- medical report

Post-event test:
- adjourned
- next date created
- follow-up task generated

## Scenario D: Matter with Stalled Warning

No activity for 35 days.
Stage target exceeded.

Expected:
- appears in management stalled list.

## Scenario E: Expense Approval

Paralegal requests:
KES 2,500 process server expense.

Senior partner approves.
Finance disburses.
Receipt later attached.
Request reconciled.

## Scenario F: Offline Task

Advocate opens task while online.
Network drops.
Task marked complete.
Queue persists through refresh.
Network returns.
Task syncs.
Timeline updated.
