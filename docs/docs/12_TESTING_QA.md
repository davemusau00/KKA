# 12. Testing and QA

## Operational-completion and self-service acceptance

The reviewed revision is release-blocked by the authorization/record-access CI regression. Run the complete acceptance pipeline on the release candidate after fixing it; a prior passing test count is historical evidence only.

For each critical workflow, prove the browser operation creates or updates the authoritative server record, survives reload, appears in a second authorized session, is denied to an unauthorized session, records material audit events, and handles failure, stale state, duplicate submission, and retry without false success or data loss.

Add end-to-end journeys for staff invite/password recovery; intake to matter; court outcome propagation; document upload/retrieval/review; balanced finance and closure; CMS edit/preview/publish/verify/rollback; hero-slide create/reorder/disable; permission denial; failed publication preserving the last known-good release; unsaved-draft recovery; and controlled backup restoration. Exercise keyboard and reduced-motion behavior and supported desktop, tablet, and mobile widths.

The 90% task-completion and five-minute homepage-update figures are proposed usability targets. Record baseline, participant roles, tasks, device, and measured result before reporting them as achieved.

## 1. Testing pyramid

### Unit
- validation
- date/deadline calculations
- money formatting
- workflow transition rules
- permission helpers

### Integration
- services against test database
- migrations
- storage metadata
- event creation
- offline queue serializer

### E2E
Core user journeys.

Use Playwright or equivalent.

## 2. Required E2E journeys

### Intake to Matter
- create intake
- accept
- create client
- activate matter
- reference assigned
- matter visible in search

### Stage Handoff
- assign stage owner
- complete checklist
- move stage
- handoff logged
- next tasks generated
- assignee notified

### Court Event
- create hearing
- link matter
- event appears on calendar
- reminder state created
- add outcome
- next task created

### Document Versioning
- create document
- upload v1
- upload v2
- approve v2
- v1 remains accessible
- activity timeline correct

### Expense
- create matter expense
- attach receipt
- submit
- approve
- appears in matter finance
- appears in branch finance report

### Offline Task
- load task
- disconnect
- complete task
- queue visible
- reconnect
- server confirms
- queue clears

## 3. Responsive QA

Test widths:
- 360
- 390
- 768
- 1024
- 1440

Core flows must not require horizontal scroll.

## 4. Accessibility QA

- keyboard traversal
- dialog focus
- labels
- contrast
- reduced motion
- mobile touch target

## 5. Empty states

Test:
- new organization
- branch with no matters
- matter with no documents
- no upcoming calendar
- no notifications

## 6. Failure states

Test:
- expired Google token
- failed file upload
- notification provider down
- database network error
- offline mutation conflict
- duplicate reference attempt

## 7. Seeded test personas

- Managing Partner
- Advocate
- Paralegal
- Administrator
- Court Clerk
- Finance
- Technical Admin

## 8. Acceptance gates

CI must block merge on:
- typecheck failure
- lint failure
- test failure
- build failure

Critical E2E suite should run on main/preview.
