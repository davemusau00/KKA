# 04 | End-to-end operational completion specification

All workflows below are target acceptance contracts unless explicitly described as source-backed. Existing backend services should be reused. Verify exact endpoint, permission and schema before implementation. Dates, fee policy and legal decisions remain subject to authorized firm review.

## Core legal journey

| ID / workflow | User sequence | Server result and failure rules |
|---|---|---|
| MAT-01 Intake | Search client/enquiry; capture contact/incident; record conflict scan; obtain authorized clearance; complete KYC/retainer. | Persist intake and parties, checklist and decision evidence. Duplicate detection; override requires authorized approval and reason. |
| MAT-02 Convert | Review prerequisites; select actual branch and team; confirm open matter. | Atomic client/matter/channel/initial stage creation, canonical numbered matter, idempotent conversion. No generated placeholder email or user IDs. |
| MAT-03 Matter detail | Open by reference; edit permitted data; see assignments, timeline and related records. | Correct matter scope, versioned changes and audit; reload and second session match. |
| MAT-04 Stage handoff | Review stage gates; resolve missing items; nominate owner and handoff note; acknowledge. | Server validates transitions and records stage/handoff; unauthorized skip blocked; work queue updated. |
| TASK-01 Tasks | Create task linked to matter; assignee, due date, priority, dependencies; complete with evidence where required. | Real task and linked notification, no false completion; statutory deadline separate from internal target. |
| CT-01 Court diary | Diarize verified appearance and registry; assign responsible advocate; record outcome and directions. | Existing atomic outcome service should persist next appearance, deadline/revision, prep task and matter next action once; replay safe. |
| CT-02 Filing | Prepare filing package; choose approved document version; submit or record manual CTS evidence. | Status remains prepared/submitted/accepted/rejected according to real evidence; no invented receipt or barcode. |
| CT-03 Service | Register summons/service requirement; assign agent; record attempts and affidavit; record filing. | Persist service attempts with timestamps, outcome, evidence and status; do not mark service completed automatically. |
| CT-04 Compliance | Record court directions, dates, witness/document readiness, review outstanding requirements. | Connected server records and linked tasks/documents; missing evidence prevents claiming readiness. |
| DOC-01 Upload | Choose matter and document type; upload file; inspect version. | Multipart upload, content limits, private storage and audit; authorized second-session download. No base64 local persistence. |
| DOC-02 Review | Select the immutable draft version and an eligible reviewer. The assigned reviewer opens that exact version from Approvals and approves, requests changes or rejects with a reason for a negative decision. | Server persists the assignment, decision and audit. A newer upload keeps its own status. Controlled template and mark processing reports its own operation state and preserves source versions. |
| APR-01 Approvals | Partner opens pending request; inspects underlying item; approves/rejects with reason. | Server decision and domain effect; stale or duplicate decision rejected/handled idempotently. |
| COM-01 Communication | Open authorized matter channel; message, mention, link document/task; review notification. | Real message and membership authorization; recipient and realtime rechecked; delivery states separate from record save. |

## CT-04 pre-trial evidence model

The existing court outcome stores recorded directions and references the authoritative official deadline. A `CourtComplianceRequirement` belongs to a court outcome and records a staff-entered requirement, the type of evidence it needs, and optional links to a task and an exact document version on the same matter. A requirement can be recorded before its evidence exists. Edits carry the last seen revision, and creating a requirement can safely replay the original request.

Evidence is evaluated on each read. A linked task must be completed and a linked document version must have been approved or executed. For requirements that need both, both checks must pass. Missing, incomplete, or inaccessible evidence prevents the direction from showing evidence complete. These results cover the recorded requirements. The responsible advocate confirms completeness of the requirements and the firm retains control of formal readiness and stage transition policy.

## Personal injury stages

| Stage group | Completion work |
|---|---|
| Incident and evidence | Persist incident details, vehicles, witnesses, exhibits and evidence versions. Audit identifies missing evidence calls despite partial profile wiring. |
| Medical management | Preserve current injuries/report API paths; verify treatments, medical documents, follow-up and privacy. |
| Liability and quantum | Preserve wired assessment; require evidence links, authorized opinion, special damages and defensible calculations. |
| Claim negotiations | Preserve offer/counteroffer records; separate client authority, partner approval, discharge and actual payment. |
| Authority and pleadings | Replace local component state for authority to litigate, pleadings bundles and defence pleadings; link approved document versions and review state. |
| Filing, summons and pre-trial | Connect court API and stage requirements; show missing evidence clearly. |
| Hearing and submissions | Save full witness list, documents, issues and submissions; not just hearing notes. Verify local/source-reported gap. |
| Judgment and recovery | Preserve judgment/award endpoint; connect recovery actions and verified enforcement/payment evidence. |
| Settlement and closure | Derive settlement position from actual cleared funds, fee notes and approved expenses; obtain authorization, reconcile outstanding tasks/funds/docs and close via server. |

## Financial workflow contract

FIN-01 receipt: choose client/matter and correct account, enter real payment evidence, generate server receipt, clear/reconcile when bank/payment evidence exists. FIN-02 disbursement: create requisition, review supporting evidence, approve, disburse through authoritative ledger, record voucher. FIN-03 fee note/time: approved time and fee items, versioned fee note, issue/allocate payments; keep tax/fee configuration firm-approved. FIN-04 trust transfer/settlement: authorize required transfers and client payments; validate available cleared client funds and ledger balances, enforce approval/separation. FIN-05 reconciliation: import reviewed statements, match movements, resolve exceptions, reconcile and lock period; audited reversal rather than deleting postings. Acceptance: balanced entries, no commingling, duplicate protection, exact reconciliation and second-session ledger verification. Real accounting policy must be agreed with the firm.

## Other operational domains

| Domain | Target workflow and acceptance |
|---|---|
| Identity | Invite named staff; accept single-use expiring token; sign in; reset password; revoke sessions; deactivate users. Test actual email/provider or approved manual invite flow. |
| Operations/HR | Assign configured leave policy, preview chargeable dates, submit, review/approve; verify calculated balance and historical request snapshots. HR-only restricted records. |
| Procurement/assets | Vendor, requisition, approval, purchase order, goods receipt, custody assignment and return; no skipped approval or negative stock assumptions. |
| Knowledge | Create draft procedure/precedent, review, publish internally, restrict access to linked files; search and reuse. |
| Projects/meetings | Create meeting, decisions and linked action tasks; derive spend only from real financial records. Recurrence/project financial enhancements need independent verification. |
| Reports | Derive active/stalled cases, workload, aging, upcoming obligations and finance metrics from scoped server queries; disclose thresholds and data freshness. |
| Client portal | Invite approved client, grant specific matter access, view approved updates/documents, receive verified uploads; revoke access and test cross-client isolation. |
| Website enquiry | Receive public enquiry, assign owner, log contact, book consultation, qualify and initiate intake. Enquiry is not an accepted client or case. |

## Common definition of done

Every workflow: permitted role, prerequisite and input validation; canonical ID/version; observable audit record; second-session/reload check; negative permission test; duplicate/retry/concurrency test where appropriate; meaningful empty/error/loading states; keyboard/mobile usability; updated Help Center topic; documented remaining limitations. Do not mark complete from UI rendering or controller existence alone.
