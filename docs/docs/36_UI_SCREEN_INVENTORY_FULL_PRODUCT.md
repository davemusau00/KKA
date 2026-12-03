# 36 - Full Product UI Screen Inventory

> **Specification and acceptance target:** this document describes intended product scope, not proof that each capability is currently implemented or accepted. Check [`CURRENT_RELEASE_STATE.md`](../CURRENT_RELEASE_STATE.md) for evidence and [document 38](38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for the active delivery order.


## Self-service surfaces to include

- Contextual “help with this screen” drawer with role-relevant procedure, prerequisites, and next action.
- Field guidance, linked validation summary, save status, unsaved-change guard, and recoverable draft affordances.
- Distinct empty, filtered-empty, access-denied, API-failure, and incomplete-setup views.
- Task-oriented Website Studio overview, homepage hero-slide manager, visual section library, content-specific editors, publishing checklist, deployment result, and release restore.
- Server-evidenced Firm Setup Centre and role-specific onboarding that retains the full permitted navigation.
- Human-readable integration/system health, notification, feedback, and release-note surfaces.

These are target surfaces, not a current implementation inventory. See [document 38](38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for phase and acceptance status.

## 1. Global shell

- Login / MFA / recovery
- Home dashboard
- Global search / command palette
- Quick create
- Notifications centre
- Approvals inbox
- Offline/sync centre
- User profile/preferences
- Help / shortcuts

## 2. CRM and intake

- Intake pipeline
- New intake wizard
- Intake detail
- Potential parties
- Conflict search
- Conflict result review
- KYC/CDD checklist
- Retainer/engagement checklist
- Matter acceptance approval
- Decline/archive
- Referral source dashboard

## 3. Clients

- Client list
- Client detail overview
- Identity/KYC
- Relationships/related persons
- Matters
- Communications
- Documents
- Finance
- Portal users/access
- Audit/activity

## 4. Matters

- Matter list/table
- Matter board by stage
- Saved views
- Matter overview
- Workflow ribbon/timeline
- Stage gate checklist
- Handoff modal/detail
- Parties
- Proceedings
- Tasks
- Deadlines
- Calendar
- Documents
- Communications
- Evidence
- Medical
- Liability & quantum
- Negotiation
- Pleadings bundle
- Filing
- Service
- Pre-trial
- Hearing brief
- Court outcomes
- Judgment
- Recovery/execution
- Settlement distribution
- Finance/time
- Portal sharing
- Timeline/audit
- Closure wizard

## 5. Tasks and projects

- My tasks
- Team queue
- Board
- List
- Calendar/timeline
- Task detail
- Dependency graph
- Recurring task rules
- Workload view
- SLA/escalation view

## 6. Calendar

- Month/week/day/agenda
- Court diary
- Team calendars
- Branch calendar
- Deadlines calendar
- Resource/room calendar
- Event detail
- Court outcome capture
- Scheduling assistant/conflict view
- Calendar sync conflicts

## 7. Court operations

- Court operations dashboard
- Filing queue
- Filing package detail
- Fee requisitions
- Service queue
- Service item/attempts
- Daily court diary
- Attendance/outcome capture
- Orders/directions
- Judgment/recovery queue

## 8. Documents

- Global document browser
- Matter file explorer
- Upload/import
- Document detail
- Version history
- Preview
- Compare versions
- Review/approval
- Signing/mark application
- Document assembly
- Templates
- OCR/index status
- Share/export bundle
- Retention/legal hold

## 9. Communications

- Matter channels
- Firm/branch channels
- Shared inbox/mail triage
- Email thread
- Compose
- Correspondence log
- WhatsApp/SMS thread
- Client update queue
- Call/file notes
- Delivery failure queue

## 10. Finance

- Finance dashboard
- Client-money dashboard
- Accounts
- Client/matter ledger
- Receipts
- Expense requests
- Approval/disbursement
- Petty cash
- Time/WIP
- Fee notes/invoices
- Bank/M-Pesa import
- Reconciliation workbench
- Settlement distribution
- Budgets/cost centres
- Vendor payments
- Period close/lock
- Finance reports

## 11. Knowledge and meetings

- Knowledge home
- Precedents
- Precedent detail/version
- Clause library
- Research notes
- Meeting list
- Meeting minutes
- Decisions/action items
- Expertise directory

## 12. People/HR

- Staff directory
- Employee profile
- Employment documents
- Leave calendar
- Leave request/approval
- Onboarding/offboarding
- Performance cycles
- Training/CPD
- Asset assignments
- Restricted HR records

## 13. Procurement/assets

- Requisitions
- Approvals
- Vendors
- Purchase orders
- Receipts/invoices
- Asset register
- Asset detail/history
- Maintenance/disposal

## 14. Reports

- Executive dashboard
- Matter operations
- PI dashboard
- Intake/CRM
- Finance/client money
- Workload/people
- System health
- Report builder
- Scheduled reports
- Export history

## 15. Client portal

- Portal login/security
- My matters
- Matter milestone summary
- Dates
- Messages
- Information requests
- Shared documents
- Uploads
- Instructions/approvals
- Payments/receipts
- Settlement statement
- Profile/preferences

## 16. Administration

- Configuration Studio home
- Firm/legal entities
- Branches/locations
- Departments/teams/cost centres
- Practice areas
- Matter types
- Participant types
- Workflow builder
- Stage library
- Automation rules
- Custom fields/data collections
- Form builder
- View/layout builder
- Users
- Roles/permissions
- Ethical walls/restricted access
- Delegation/approval limits
- Document types/taxonomy
- Templates/document assembly
- Firm marks/signatures/stamps
- Watermarks
- Email/domains/SMTP/inbound
- WhatsApp/SMS
- Notification rules
- Calendar providers/resources
- Finance policy/accounts/rates/categories
- HR policy
- Procurement policy
- Portal policy
- Integration registry
- API clients/webhooks
- Imports/exports
- Retention/legal holds
- Security/authentication
- Feature flags
- System operations
- Audit/change history

## 17. Responsive behavior

Desktop can be dense and multi-pane. Mobile should prioritize court attendance, task completion, document/photo upload, client contact, expense capture, time tracking, matter summary, notifications and quick court outcome capture. Administration builders may be desktop-optimized but must still be viewable on tablet and provide safe read-only mobile fallbacks where editing complex diagrams is impractical.
