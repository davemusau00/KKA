# 05 | Self-service UX and shared component system

## Experience doctrine

Preserve the existing navy/slate workspace, amber actions, serif editorial headings and responsive shell, while improving readability and operational clarity. Every screen must answer: what is this for, what needs my attention, what can I do now, how do I know it worked, and where do I get help? User-facing terms must be understandable to nontechnical staff. Avoid making all actions available to everyone; explain restrictions without disclosing protected data.

## Reusable components

| Component (proposed) | Contract and acceptance |
|---|---|
| `WorkspaceHeader` | Title, one-sentence purpose, scoped context, primary permitted action, help trigger. No decorative dead actions. |
| `ContextualHelpDrawer` | Opens relevant help topic without losing editor state. Keyboard focus, dismissal, search and deep links. |
| `FieldHelp` | Label, short hint, optional accessible tooltip, example and validation message. Associate with field via aria-describedby. Essential instructions remain visible. |
| `WorkflowStepper` | Real lifecycle step, blockers, next actions and permitted transitions. Never advances from visual completion alone. |
| `PrerequisiteChecklist` | Server-derived requirements and evidence references; actionable links. |
| `EmptyStateGuide` | Differentiate empty, filtered, unauthorized, error and not configured. |
| `SaveStatusIndicator` | Unsaved, saving, saved timestamp, conflict, failed; use actual response. |
| `UnsavedChangesGuard` | Intercept dismiss, Escape, route change and refresh when dirty. Save/discard/stay; preserve safe draft. |
| `RecoverableDraft` | Authorized server-side draft where supported; explicit retry; no private durable browser storage by default. |
| `ValidationSummary` | Plain-language issues, focus first invalid field, preserve entered values. |
| `PermissionExplanation` | Non-sensitive reason, contact appropriate role; no role escalation client-side. |
| `OperationResult` | Reference, outcome, next action; queued vs succeeded distinct. |
| `IntegrationHealthCard` | Actual configuration state, last successful probe, last error, permissioned test. |
| `SupportDiagnostics` | Sanitized operation ID, time, module, app version, safe export; exclude client details, tokens and credentials. |
| `ResponsiveTable` | Compact desktop table, readable mobile cards, sort/filter/pagination, keyboard navigation. |
| `MediaPicker` | Visual selection, approved assets, usage metadata and loading/error/retry. |
| `ConfirmAction` | Clear consequences; stronger confirmation for destructive, financial and publishing operations. |

## Interaction rules

Use 44px-equivalent touch targets where feasible; visible focus, logical tab order, accessible dialog names and focus return. Avoid relying on hover or color only. Do not introduce unapproved global theme changes. Preserve reduced-motion preferences. At widths 360, 390, 430, 768, 1024, 1440 and 1920 test actual editors, not just top-level tabs. Avoid horizontal overflow except intentional contained data regions. Display monetary values with currency, date/time with appropriate Africa/Nairobi context and source. Use consistent verbs: Save draft, Submit for review, Approve, Publish, Record outcome, Request approval. Never use Save for a deployment job. Error messages must state what did not happen and the next safe action.

## Navigation and role dashboards

Retain permission-aware modules. Add action search (e.g., Add website article, Invite staff, Record court outcome), recent authorized work, saved filters and task shortcuts. Role-specific dashboard priorities: partner exceptions/stalled/approvals; advocate assigned cases/deadlines; paralegal intake/evidence/tasks; court clerk court diary/filings/outcomes; finance receipts and reconciliation; reception enquiries; HR leave/staff; website editor drafts/media/enquiries; technical admin diagnostics. Default branch follows authorized context; no prototype branch data presented as verified.

## Help content registry

Define one versioned topic model shared by in-app help, role tours and documentation generation. Proposed fields: `id`, `title`, `routeKey`, `roles`, `prerequisiteIds`, `steps`, `expectedResult`, `commonErrors`, `relatedTopicIds`, `tourAnchorIds`, `featureStatus`, `reviewedAt`, `sourceRevision`. Each step uses stable anchors, not screen coordinates. A topic can say unavailable when a workflow is blocked. Help permissions do not grant operational access. Track onboarding through existing server state; record help completion only after server confirmation. Review topics whenever route, control, field or status changes.

## Example microcopy

- Matter: “Complete conflict clearance and client verification before opening the file.”
- Save failure: “Your changes have not been saved. Keep this form open and retry when the connection returns.”
- Publishing: “Your release is queued. The public website will remain unchanged until the new release is verified.”
- Restricted: “Your assigned role cannot perform this action. Contact your administrator if you need access.”
- Image alt text: “Describe the meaningful content of this image for visitors who cannot see it.”

Acceptance: representative staff can locate an action, complete it, identify a saved result and recover from a validation failure without technical assistance. Measure against document 10, not subjective visual polish.
