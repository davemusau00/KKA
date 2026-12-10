# 13 | Staff guide addendum and safe usage notes

The illustrated user guide v2.0 is based on supplied September 2026 screens and earlier source review. It remains useful for orientation, but it is not evidence that all operations are connected, approved or deployed. This addendum corrects the usage boundary and distinguishes future features from current source. Do not publish the proposed editor images or new workflows as existing UI until implemented.

## Current everyday navigation

Sign in with your own account; verify branch context and assigned role; open Help Center for the Core OS Tour and role guide; review notifications, tasks and court dates; use global search before creating duplicates. Use Clients & Intake for opening a new instruction and authorized conflict/KYC/retainer review. Do not use Quick Create to bypass prerequisites. Some matter, court, document, approval and finance paths need completion or verification. If a save button is disabled or an unavailable-server notice appears, contact the responsible administrator and use a firm-approved controlled alternative; do not assume the record was saved. Confirm authoritative reference and saved record before relying on it.

## Intake and matter opening (verified locally; release acceptance pending)

Enter real prospective-client details and save while online. The intake is added to the list only after the API returns a server record. Email and incident location may be omitted; never create a placeholder email. Run the server conflict search and review its persisted results. A clear search is recorded directly; a possible match needs a partner with intake approval permission and written justification to override. Save the KYC checklist before requesting partner approval; editing the checklist later resets that approval to Pending. Only an active managing or senior partner with the dedicated permission can approve or reject the checklist. A rejection requires a reason.

Record the actual reason before declining an intake. To open a matter, the server requires conflict clearance, verified identity, signed warrant and retainer, accepted terms, partner approval, active branches in this firm, and an active same-firm supervising partner. Optional assignments can be left unassigned. On success, use the returned matter reference and verify it in Matters. A displayed error means the save or conversion was not confirmed; preserve the error and check the record before retrying. Local PostgreSQL and authenticated browser checks verify the prerequisite gates, partner approval, canonical conversion, reload, separate-session visibility and safe replay. Firm legal-policy review and candidate release CI remain outstanding.

Start a new client relationship from Intake. The direct new-client shortcuts were removed so a placeholder client profile cannot stand in for conflict, KYC or partner review. Existing client records remain available in the directory for authorized updates.

## Edit matter details

Use **Edit details** on an authorized matter to change its title, summary, next action or priority. The dialog closes when the server confirms the save. If another user saves a change while your editor is open, the server rejects the older edit and the dialog keeps your draft. Review the latest matter details before reapplying your changes.

## Tasks and deadlines (verified locally; release acceptance pending)

Create tasks with an active same-firm assignee, matter where applicable, internal due date, priority, dependencies and a separate official deadline when one exists. A task appears as saved only after the server returns its record. Incomplete prerequisites prevent a task from starting or completing. A dependency override requires the dedicated firm permission and a written reason; the reason is audited. Failed saves leave the displayed task unchanged. Local PostgreSQL and authenticated browser checks verify task creation, assignment notice, dependency blocking, official deadline protection, completion and reload/second-session visibility. Candidate release CI and broader task-edit/override UI review remain outstanding.

## Court outcomes (verified locally; release acceptance pending)

Only staff with `calendar.manage` can record an outcome. Start from an existing, unrecorded court diary event in Calendar or Court Operations. Mobile Quick Actions also requires choosing an existing event; it does not create a court appearance. Enter the actual result and the next date only when the court gave one. Court Operations and Mobile Quick Actions capture the result and optional next date. To record an official court-directed filing deadline and create its preparation task, use Calendar and enter the deadline from the actual direction; the task is optional. Do not infer a deadline, court order, filing, service, SMS, or provider delivery from an outcome note.

The server saves the outcome and requested linked records atomically. A duplicate submission returns the existing records. "Calendar synchronization queued" means a background job was accepted; it does not confirm that an external calendar provider processed it. External provider delivery is currently unavailable. If the screen reports that queueing is still pending, keep the saved outcome, open Calendar, and use **Retry calendar sync** on the same event. The retry does not create a second outcome. Local PostgreSQL and authenticated browser checks verify the outcome, explicitly supplied next date and deadline, preparation task, reload, second-session visibility, safe replay and denial without `calendar.manage`. This is local verification; candidate release CI and provider delivery remain outstanding.

## Manual court filing and service (verified locally)

Open **Court Operations ? Filing and service** or the corresponding matter workflow stage. Choose the matter and an approved filing or summons version already stored in Documents. Save a prepared filing package, then enter the registry reference and time after the filing is actually submitted. Attach the exact stored receipt or rejection evidence version to record a registry decision.

For service, register the summons, party and responsible agent. Record each attempt with its actual time and outcome. To record effected service, select the exact affidavit version. After filing the affidavit externally, record its filing reference and time. FirmOS records the evidence and does not submit directly to CTS. If a save is uncertain, refresh and compare the saved record against its source before retrying.

Historical filing and service records with missing evidence versions should be reconciled against the source documents by authorized staff.

## Pre-trial requirements (verified locally)

Record the actual court directions and any official deadline with the court outcome. In the matter, open **Workflow**, then **Pre-Trial Directions**. Review the directions and official date, and add each requirement the responsible advocate confirms. Choose whether it needs a completed task, an approved document version, or both. Evidence can be linked later.

Use **Refresh records** after completing a linked task or approving a document. Evidence stays pending when a required link is missing or incomplete. If evidence is restricted, ask an authorized reviewer to check it. The completed evidence message covers the requirements entered under the recorded directions. The firm decides formal readiness and stage progression.

## Upload and retrieve matter documents (verified locally)

Open the matter and choose **Documents**. An authorized uploader can create a document record and attach its first file. If FirmOS reports that the record saved but the file upload failed, keep the saved record and use **Retry file upload**. If you already closed the page, reopen the existing record, check its versions, and attach the file there if needed.

To add a revision, select the existing document and use **Upload a new version**. Use the **Version** selector and **Download selected version** to retrieve the exact copy you need. Each upload retains the previous versions. A saved upload records the file as received.

## Review an exact document version (verified locally)

In **Matter Documents**, select the draft version and choose an eligible **Reviewer**. Add an optional note and select **Submit version for review**. If the reviewer list is empty, ask a firm administrator to confirm the proposed reviewer's access and permissions.

Reviewers open **Approvals**, then **Assigned document reviews**, and choose **Open version** for the requested file. Check the version number and file, choose **Approve**, **Request changes** or **Reject**, and select **Save review decision**. A request for changes or rejection requires a reason. To respond to a request for changes, upload the revised file as a new draft and submit that version. Controlled mark application and filing have their own controls and audit history.

## Current CMS quick guide (source-backed controls; runtime acceptance pending)

| Goal | Current navigation and action |
|---|---|
| Change a page | Website & Growth → Pages → edit page → Page sections → choose section, edit supported fields → Save draft. |
| Create page | Pages → New page → title/address/description → Add section → choose type → Save draft. |
| Change an advocate | Content → Professionals → add/edit profile, portrait, title, biography, credentials and practice links. |
| Change services or news | Content → Practice areas or Insights & video → add/edit item and save through editor. |
| Upload image | Media → Upload media → select approved file, provide alt text and inspect item. |
| Change contact details | Settings → public website settings → phone/email/address, menus/logo/footer as needed → Save settings. |
| Preview | Open preview in page editor/settings, choose width; check text, images, links and mobile layout. Private preview does not mean public. |
| Publish | Publishing → authorized Publish website → track release → verify public website. Saving alone is not publication. |
| Restore | Publishing → eligible completed release → Restore; verify new release. If desired release isn't available contact administrator. |
| Handle enquiry | Leads → select enquiry → assign, log contact, book consultation, qualify and initiate intake when permitted. |

Use the current page editor carefully: save before closing, since the inspected Escape handler does not protect unsaved changes. If image or linked record choices are unexpectedly empty, retry or contact admin; do not assume no records exist. CMS hero fields currently belong to single hero blocks; the dedicated slide manager is proposed, not yet available. No code, DNS or server access should be required for routine content editing once verified. Website publish actions and approval must be performed by authorized staff; do not use unapproved public claims or client information.

## What will change after implementation

Visual Homepage and People/Services shortcuts; hero slide manager; page canvas with section thumbnails; contextual help and editor tips; safer unsaved-change handling; actionable review and publishing checklist; verified setup centre; new website and role-specific guided training. Update the external guide and built-in manual when accepted; do not conflate design concepts with existing screenshots.

## Staff escalation

If a court date, payment, document or client record is uncertain, stop repeating the action. Record the safe operation reference, time and error, notify the appropriate authorized role, and reconcile the underlying evidence. During connectivity loss the current release requires online, server-confirmed business writes; there is no approved offline business synchronization promise. The software does not replace legal or accounting judgment.
