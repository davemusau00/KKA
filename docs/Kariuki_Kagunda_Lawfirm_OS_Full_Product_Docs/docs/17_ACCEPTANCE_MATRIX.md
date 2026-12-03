# 17. MVP Acceptance Matrix

## Additional readiness and self-service gates

| Area | Required acceptance |
|---|---|
| CI and authorization | Exact release candidate passes the complete predeployment pipeline, including authorization/access regressions, migrations, worker, public-site checks, and authenticated browser acceptance. |
| Operational truth | No visible action reports success unless server-confirmed; failure cannot silently discard input or create synthetic legal/financial state. |
| Contextual assistance | Help explains the active workflow, required information, prerequisites, access limits, and next step without leaking restricted records. |
| Empty/error states | Empty data, filtered results, denied access, failed API, and incomplete setup are distinguishable and have appropriate recovery guidance. |
| Unsaved work | Closing/navigating away protects changed content; recoverable drafts restore only authorized work. |
| Website CMS | Editor can update content, preview, request review, publish an approved change, confirm deployment, and restore a completed release. |
| Hero slider | Slide changes persist, preserve existing hero blocks, render at supported sizes, and meet keyboard/pause/reduced-motion requirements. |
| Firm setup | Checklist progress reflects verified server configuration wherever possible; role onboarding uses isolated training records. |
| Usability evidence | Proposed 90% routine-task completion and five-minute homepage-update targets are reported only after measured staff sessions. |

## Authentication and user
- [ ] Staff can sign in
- [ ] Deactivated user cannot access app
- [ ] Branch context visible
- [ ] Role affects actions

## Clients
- [ ] Create person client
- [ ] Create organization client
- [ ] Search by name/phone/ID
- [ ] View matters for client

## Intake
- [ ] Record new enquiry
- [ ] Assign owner
- [ ] Mark accepted/declined
- [ ] Convert accepted intake

## Matters
- [ ] Create draft matter
- [ ] Activate and generate reference
- [ ] Add parties
- [ ] Add court proceeding
- [ ] Assign staff
- [ ] View timeline
- [ ] Close/archive

## Workflow
- [ ] Personal injury template exists
- [ ] Current stage visible
- [ ] Required checklist visible
- [ ] Stage can complete
- [ ] Handoff recorded
- [ ] New owner notified
- [ ] Stage tasks generated

## Tasks
- [ ] Create/edit/complete
- [ ] Assign/reassign
- [ ] Mark blocked
- [ ] Link to matter
- [ ] Link to calendar event
- [ ] Overdue appears on dashboard

## Deadline
- [ ] Official deadline distinct from task target
- [ ] Critical reminders generated
- [ ] Rescheduling work task does not alter official date

## Calendar
- [ ] Month/week/day/agenda
- [ ] Court event
- [ ] Client meeting
- [ ] Internal meeting
- [ ] Event links to matter
- [ ] Documents accessible
- [ ] Post-event outcome
- [ ] Next date creation

## Documents
- [ ] Upload
- [ ] Version
- [ ] Preview PDF/image
- [ ] View history
- [ ] Review/approve
- [ ] Link to task/event
- [ ] Filed version preserved

## Communications
- [ ] Matter channel
- [ ] Branch/team channel
- [ ] Mention
- [ ] Thread/reply
- [ ] Convert message to task

## Finance
- [ ] Record expense
- [ ] Expense request
- [ ] Approval
- [ ] Attach receipt
- [ ] Petty cash view
- [ ] Matter ledger
- [ ] Payment receipt
- [ ] Client/office account distinction
- [ ] CSV/Excel preview import

## Notifications
- [ ] In-app
- [ ] Email important event
- [ ] WhatsApp adapter for urgent configured event
- [ ] Read/unread
- [ ] Deep link

## Search
- [ ] Matter reference
- [ ] Court number
- [ ] Client name
- [ ] Phone
- [ ] Document title
- [ ] Task

## Dashboard
- [ ] Today
- [ ] Upcoming court
- [ ] Overdue tasks
- [ ] Stalled matters
- [ ] Branch filter
- [ ] Workload view

## Offline/PWA
- [ ] Installable
- [ ] Offline shell
- [ ] Cached recent matters
- [ ] Cached my tasks/upcoming events
- [ ] Queue safe mutation
- [ ] Sync state visible
- [ ] Conflict visible
- [ ] Failed queue retry

## Google
- [ ] User connects Google
- [ ] Internal event syncs to Google
- [ ] Update reflected
- [ ] Disconnect supported
- [ ] Failure shown

## Responsive
- [ ] All core flows at 360px
- [ ] No critical horizontal scroll
- [ ] Touch-friendly actions
- [ ] Desktop dense views remain usable
