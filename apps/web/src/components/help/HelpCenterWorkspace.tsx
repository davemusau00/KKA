import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Compass,
  Search,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Play,
  Briefcase,
  Users,
  Scale,
  DollarSign,
  Settings,
  Shield,
  Terminal,
  FileText,
  Calendar,
  Layers,
  AlertTriangle,
  FolderLock,
  MessageSquare,
  Building,
  GraduationCap,
  HardDrive,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { authApi, type OnboardingState } from '../../lib/api/auth.api';
import {
  type TourTrackKey,
  TOUR_TRACK_METADATA,
  TOUR_TRACKS,
} from '../onboarding/GuidedTourEngine';

interface ManualChapter {
  chapterNumber: number;
  title: string;
  workspace: string;
  who: string;
  needs: string;
  steps: string[];
  saved: string;
  evidence: string;
  pitfalls: string;
  deepLink: string;
}

const manualChapters: ManualChapter[] = [
  {
    chapterNumber: 1,
    title: 'Getting Started & Firm Architecture',
    workspace: 'dashboard',
    who: 'Every authenticated advocate, paralegal, clerk, and administrator.',
    needs: 'An authenticated user session and the branch/role access assigned to your account by the firm.',
    steps: [
      'Authenticate with your firm email and secure password or SSO credential.',
      'Review the account and branch context shown by the active release; ask an administrator if your assignment looks wrong.',
      'Open only the workspaces and records available to your account.',
      'Use the search scopes provided in this release and follow server permission checks when opening a result.',
      'Review available notifications, then confirm important assignments or approvals in their authoritative workspace.',
    ],
    saved: 'Onboarding progress only when the server confirms the update; session and access state remain server-controlled.',
    evidence: 'The server-confirmed account, role, branch, and session information available to your account.',
    pitfalls: 'Attempting to switch roles in production; expecting browser storage to act as firm record without server write confirmation.',
    deepLink: '/dashboard',
  },
  {
    chapterNumber: 2,
    title: 'Client Intake, Conflicts & KYC Verification',
    workspace: 'clients',
    who: 'Advocates, Paralegals, Intake Coordinators, and Front Desk Staff.',
    needs: 'Prospective client details, national ID/passport/registration number, adverse party names, and incident facts.',
    steps: [
      'Complete the prospective client name, identity number, phone, incident date and factual description. Email and incident location are optional; never invent contact details.',
      'Save the intake and wait for the server response. A failed save leaves no new inquiry on the list; correct the error or retry while online.',
      'Run conflict search and review its saved result and matched records. A clear result is recorded by the search; only a possible match can be overridden, with partner permission and written justification.',
      'Save the KYC checklist with the actual identity number and verified evidence. Every later checklist edit returns partner approval to Pending.',
      'A managing or senior partner with intake approval permission records the approval after identity, warrant, retainer and terms are complete. Rejection needs a reason.',
      'Decline an intake only after recording the firm’s reason. The decision is saved and audited on the server.',
      'Convert only after conflict clearance, complete KYC and partner approval. Select active same-firm branches and an authorized supervising partner; the server creates the canonical client and matter in one transaction.',
      'Wait for the returned matter reference, then confirm it in Matters. A connection or validation error means conversion did not complete; do not treat a local screen change as success.',
    ],
    saved: 'The server-confirmed inquiry, conflict check and clearance, saved KYC record, partner decision, decline reason, or returned canonical matter. These actions require an online API connection.',
    evidence: 'The intake number, persisted conflict result and clearance notes, saved checklist and partner decision, decline audit, or server-returned client/matter reference.',
    pitfalls: 'Inventing email, branch or staff identifiers; assuming deposit or retainer amounts; approving your own conflict without partner authority; converting before server prerequisites pass; retrying after an ambiguous response without checking the intake.',
    deepLink: '/clients',
  },
  {
    chapterNumber: 3,
    title: 'Matter Management & Workflow Lifecycle',
    workspace: 'matters',
    who: 'Lead Advocates, Assigned Associates, and Managing Partners.',
    needs: 'Authoritative matter record and assigned practice area workflow (e.g. Kenya Personal Injury High Court / Subordinate Court).',
    steps: [
      'Select matter from the Central Legal Matters Register.',
      'Review the matter stage and next action available in the current release.',
      'Check the prerequisites displayed by the enabled workflow; ask the responsible supervisor if a required step is unclear.',
      'Request or acknowledge a handoff only through an authorized workflow that confirms the server change.',
      'Change a matter stage only through the server-confirmed operation and review its returned result.',
    ],
    saved: 'A server-confirmed matter, handoff, or stage transition only where that workflow is enabled.',
    evidence: 'The authorized approval, returned transition result, and corresponding audit entry when provided by the server.',
    pitfalls: 'Manually editing status tags without completing stage prerequisite checklist; bypassing partner sign-off on closure.',
    deepLink: '/matters',
  },
  {
    chapterNumber: 4,
    title: 'Tasks, Deadlines & Work Delegation',
    workspace: 'tasks',
    who: 'All firm staff, litigation teams, supervisors, and assigning advocates.',
    needs: 'Target matter reference, clear deliverable description, due date/time, and assigned staff member.',
    steps: [
      'Create a matter-linked or general task using an enabled, authorized workflow and confirm the server saved it.',
      'Set dependencies only when the active workflow supports them and shows the blocking relationship.',
      'Record an official legal deadline only through the authorized deadline process, with its source and calculation evidence.',
      'Use the task states shown in the current release and wait for server confirmation after a change.',
      'Follow the responsible supervisor’s review process where approval is required.',
    ],
    saved: 'A server-confirmed task or deadline and any supported dependency/revision records.',
    evidence: 'The saved task/deadline result, its authoritative due-date source, and server-provided audit details when available.',
    pitfalls: 'Marking dependent tasks complete before prerequisites are finished; ignoring court deadline calculation flags (calendar vs business days).',
    deepLink: '/tasks',
  },
  {
    chapterNumber: 5,
    title: 'Court Diary, Filings & Service of Process',
    workspace: 'court',
    who: 'Court clerks and other authorized staff.',
    needs: 'An accessible matter, an approved filing or summons version, and the registry or service evidence for the action being recorded.',
    steps: [
      'Enter hearing and reschedule times in Nairobi time. Check the saved calendar entry, including its time and date.',
      'Open Filing and service in Court Operations. Choose the matter and approved document version to prepare a filing package.',
      'After submitting through the registry, record its actual reference and time. Attach the exact stored receipt or rejection version to record the registry decision.',
      'Add the service requirement and record each attempt. Choose the affidavit version when service was effected. Record the affidavit filing reference and time after filing it through the registry.',
      'Enter a court outcome through the enabled server-backed operation and review which follow-up records it confirms.',
      'Use the confirmed Nairobi time for the next appearance and any timed official filing deadline. If the court gave a date without a time, record the date as given in the outcome notes.',
    ],
    saved: 'The court record and supporting evidence version remain available to authorized staff after reload.',
    evidence: 'The official filing/service evidence and the returned court-outcome result; verify each follow-up separately.',
    pitfalls: 'Enter references from the actual registry evidence. Refresh and reconcile the saved record before re-entering a write whose result is uncertain.',
    deepLink: '/court',
  },
  {
    chapterNumber: 6,
    title: 'Hearing Preparation, Briefs & Pre-Trial Compliance',
    workspace: 'matters',
    who: 'Trial Advocates, Supervising Partners, and Litigation Paralegals.',
    needs: 'Matter set for hearing or pre-trial conference, completed pleadings bundle.',
    steps: [
      'Record the court outcome and its actual directions. Open Workflow and select Pre-Trial Directions in the matter.',
      'Enter each requirement confirmed with the responsible advocate. Link a task, a document version, or both as required.',
      'Prepare and review the hearing materials through the enabled document workflow.',
      'Confirm the assigned team and witness arrangements with the supervising advocate.',
      'Record preparation actions only when the server confirms the applicable matter/task update.',
    ],
    saved: 'The server saves each pre-trial requirement against its court outcome. Refresh records after completing a task or approving a document version.',
    evidence: 'The recorded court directions, their linked official deadline, and each requirement’s task and exact document version. Formal readiness remains a firm decision.',
    pitfalls: 'Entering trial without confirmed witness attendance or without certified medical expert presence.',
    deepLink: '/matters',
  },
  {
    chapterNumber: 7,
    title: 'Controlled Documents, Versioning & Approvals',
    workspace: 'documents',
    who: 'Drafting Associates, Document Reviewers, and Partner Approvers.',
    needs: 'An authorized matter and an enabled document workflow for the requested upload, review, version, or approval.',
    steps: [
      'Open Documents within the matter to create a private document record and upload its first file. Use the firm-wide Documents workspace for files across accessible matters.',
      'Request review only when the active document process offers that action.',
      'Select a stored version to download its original bytes. Use Upload a new version to preserve earlier files.',
      'Select a draft version and choose an eligible reviewer. Reviewers can open the assigned version from Approvals and save their decision. Upload a new version when changes are requested.',
      'Approve or request changes only if you have the required permission and the server confirms the decision.',
      'Preserve approved versions; do not overwrite or treat a browser preview as an authoritative document.',
    ],
    saved: 'The authoritative document/version and review record, only where the controlled workflow is enabled and the server confirms the change.',
    evidence: 'A server-confirmed version history, authorized reviewer identity, and an authorized document retrieval result.',
    pitfalls: 'If the record exists after an interrupted upload, check its version list before retrying the file. Confirm approval before relying on a version for filing.',
    deepLink: '/documents',
  },
  {
    chapterNumber: 8,
    title: 'Controlled Marks & Visual Signatures',
    workspace: 'documents',
    who: 'Authorized Partners, Managing Advocates, and Registered Signatories.',
    needs: 'An authorized approved document and access to a controlled-mark operation enabled for your role.',
    steps: [
      'Open the approved document only if the controlled-mark operation is available in this release.',
      'Choose an approved controlled mark or visual signature asset that you are authorized to use.',
      'Position mark coordinates with visual bounding box.',
      'Apply the mark to create a new derived document version; do not overwrite the source version.',
    ],
    saved: 'A derived DocumentVersion and applicable audit record, when the controlled-mark operation is available and server-confirmed.',
    evidence: 'The resulting version and its recorded mark metadata. A visual signature image is not a cryptographic digital signature.',
    pitfalls: 'Treating a visual mark as a cryptographic signature; editing the source version; sharing signatory credentials.',
    deepLink: '/documents',
  },
  {
    chapterNumber: 9,
    title: 'Client Communications, Channels & Mentions',
    workspace: 'comms',
    who: 'All firm staff and designated client relationship advocates.',
    needs: 'Active matter or internal topic channel, team members assigned.',
    steps: [
      'Open matter channel or direct staff thread.',
      'Use mentions and notifications only where the active release confirms they are available and delivered.',
      'Attach referenced legal documents or court filings only through an authorized document workflow.',
      'Create a formal task from an action item only through an enabled workflow that confirms the server saved it.',
    ],
    saved: 'The server-confirmed message and any separately created task, where those workflows are enabled.',
    evidence: 'A confirmed message or task result and the corresponding delivery/audit evidence when available.',
    pitfalls: 'Discussing confidential client matter details in public channels; assuming unread notifications will be received without acknowledgment.',
    deepLink: '/comms',
  },
  {
    chapterNumber: 10,
    title: 'Fee Notes, Invoicing & Billing Workflows',
    workspace: 'finance',
    who: 'Billing Advocates, Finance Officers, and Managing Partners.',
    needs: 'Billable time entries, disbursements ledger, and fee agreement terms (Advocates Remuneration Order or Agreed Fixed Fee).',
    steps: [
      'Open Finance & Billing workspace.',
      'Use only the billing and time-record actions available to your role in this release.',
      'Verify the matter, approved engagement terms, tax settings, and supporting disbursement evidence before preparing a charge.',
      'Request review through the configured approval workflow when available.',
      'Issue or deliver a fee note only through a server-confirmed, authorized operation.',
      'Record a receipt or trust-fund application only through the enabled ledger workflow and verify the returned result.',
    ],
    saved: 'A server-confirmed fee note, receipt, or trust application only where the corresponding workflow is enabled.',
    evidence: 'Approved engagement terms, supported charges, required authorization, and the returned ledger/reference details.',
    pitfalls: 'Billing client for unverified third-party expenses without supporting voucher; issuing fee notes without partner sign-off.',
    deepLink: '/finance',
  },
  {
    chapterNumber: 11,
    title: 'Client Trust Accounts & Financial Operations',
    workspace: 'finance',
    who: 'Chief Financial Officer, Senior Partner, and Trust Accountant.',
    needs: 'Approved transaction request, valid trust bank account, and client authorization or court decree.',
    steps: [
      'Keep Client Trust Account and Office Operating Account strictly separate.',
      'Record client funds only through an enabled, server-confirmed trust-ledger workflow.',
      'Verify that the configured posting is balanced and supported by the transaction evidence.',
      'Process disbursements only against verified credit balances and required approvals.',
      'Reconcile against an imported or otherwise verified bank statement; do not assume a live bank connection.',
      'Close a financial period only through an authorized workflow that confirms the server recorded the lock.',
    ],
    saved: 'The server-confirmed financial transaction, reconciliation, or period lock, only where the relevant workflow is enabled.',
    evidence: 'Source transaction evidence, an authorized balanced journal, and server-confirmed reconciliation/period status.',
    pitfalls: 'Commingling client trust funds with firm office accounts; disbursing funds exceeding client credit balance; altering transactions in locked periods.',
    deepLink: '/finance',
  },
  {
    chapterNumber: 12,
    title: 'Settlement Distribution & Matter Closure',
    workspace: 'matters',
    who: 'Lead Advocate, Managing Partner, and Head of Finance.',
    needs: 'Judgment award or signed settlement agreement, and independently confirmed recovery funds deposited into client trust account.',
    steps: [
      'Use the Settlement Distribution workspace only if it is available to your role in the active release.',
      'Confirm the authoritative server ledger position before calculating a distribution.',
      'Calculate applicable deductions using the approved engagement terms, current tax configuration, supported disbursements, liens, and third-party claims.',
      'Verify net client recovery.',
      'Obtain dual-partner authorization.',
      'Record a disbursement only through the configured, authorized process and confirm the external payment evidence before marking funds paid.',
      'Complete 7-point Matter Closure Audit (zero trust balance, all pleadings archived, client feedback received).',
      'Complete closure only after the server confirms the required checks and closure record.',
    ],
    saved: 'A server-confirmed distribution, payout, and closure record only where the authorized workflows are available and complete.',
    evidence: 'Client authority, external payment confirmation, reconciled ledger position, and server-confirmed closure audit.',
    pitfalls: 'Closing a matter with outstanding trust balance; releasing settlement funds before insurer cheque or EFT has cleared.',
    deepLink: '/matters',
  },
  {
    chapterNumber: 13,
    title: 'People, Leave & Human Resources',
    workspace: 'operations',
    who: 'HR Manager, Department Heads, and All Staff Members.',
    needs: 'An active employee account and the leave policy/reviewer configured by the firm.',
    steps: [
      'Navigate to Operations → People & Leave.',
      'Submit a leave request using the types and dates available in the configured policy; review the server-calculated balance.',
      'The authorized reviewer checks coverage and confirms an approval or rejection in the server-backed workflow.',
      'Use other HR records only when their specific workspace and permission are available.',
    ],
    saved: 'A server-confirmed leave request or HR record only where that workflow is enabled.',
    evidence: 'The applicable leave policy, supporting documentation where required, and the server-confirmed decision.',
    pitfalls: 'Taking leave without covering advocate handover on active court hearings; approving overlapping leave for sole department advocates.',
    deepLink: '/operations',
  },
  {
    chapterNumber: 14,
    title: 'Procurement, Purchasing & Asset Custody',
    workspace: 'operations',
    who: 'Procurement Officer, Operations Director, and Asset Custodians.',
    needs: 'Approved branch budget, qualified vendor directory profile, and requisition justification.',
    steps: [
      'Raise Purchase Requisition in Operations → Procurement.',
      'Follow the approval steps shown by the enabled workflow; do not assume an unconfigured approval role.',
      'Create a purchase order only after the server confirms the approved requisition and generated reference.',
      'Receive delivery and upload Goods Received Note (GRN) with vendor invoice.',
      'Tag hardware or equipment into Asset Custody register.',
      'Assign asset serial number to staff member with custody receipt acknowledgment.',
    ],
    saved: 'PurchaseRequisition, PurchaseOrder, GoodsReceivedNote, AssetCustodyRecord.',
    evidence: 'Signed delivery note, asset custody sign-off document, matched invoice and PO.',
    pitfalls: 'Accepting delivered goods without inspecting GRN quantity match; reallocating company laptops without updating asset custody register.',
    deepLink: '/operations',
  },
  {
    chapterNumber: 15,
    title: 'Internal Projects, Meetings & Action Items',
    workspace: 'operations',
    who: 'Operations Committee, Managing Partners, and Project Leads.',
    needs: 'Internal project charter or recurring meeting series schedule.',
    steps: [
      'Setup internal project with milestones, target completion dates, and allocated budget.',
      'Schedule a meeting or recurrence only through the options shown in the enabled workflow; confirm each saved occurrence with the server.',
      'Record meeting minutes, attendee presence, and board decisions.',
      'Convert action items directly into assigned tasks with due dates.',
      'Review project financial figures only when their source and server-backed calculation are available.',
    ],
    saved: 'A server-confirmed project, meeting, decision, or task only where the relevant workflow is enabled.',
    evidence: 'Approved minutes, confirmed actions, and source-backed financial evidence when those functions are available.',
    pitfalls: 'Recording minutes without recording formal decisions; allowing projects to exceed budget without partner approval.',
    deepLink: '/operations',
  },
  {
    chapterNumber: 16,
    title: 'Knowledge Base, Precedents & System Administration',
    workspace: 'knowledge',
    who: 'Knowledge Managers, Research Advocates, and Technical System Administrators.',
    needs: 'Standardized firm legal precedent, case digest, practice policy, or system configuration access.',
    steps: [
      'Draft knowledge item (Precedent, Case Summary, Practice Note, Checklist, Regulatory Guideline).',
      'Submit for senior research review.',
      'Publish to firm-wide knowledge registry with practice area tags and keyword index.',
      'For system administrators: use available role/permission controls and verified operational monitoring. Confirm audit, worker, and backup evidence through their authorized server or deployment tools; do not infer completed backups from a UI label.',
    ],
    saved: 'A server-confirmed knowledge item or configuration change where that workflow is enabled; backup and audit evidence remains in its authoritative operational system.',
    evidence: 'Server-confirmed publication/configuration result and separately verified operational evidence for any backup or audit control.',
    pitfalls: 'Publishing unvetted legal precedent templates without citation review; treating an unverified backup or audit display as proof of system integrity.',
    deepLink: '/knowledge',
  },
  {
    chapterNumber: 17,
    title: 'Website Studio & Publishing',
    workspace: 'website',
    who: 'Authorized website editors, reviewers, and publishers.',
    needs: 'Website access permission, approved media where needed, and the required review/publishing role.',
    steps: [
      'Open Website & Growth and choose the task area: pages, people, practice areas, insights, media, enquiries, or settings.',
      'Edit content with the labelled fields and approved section controls; use the private preview to review the draft.',
      'Save the draft and wait for an explicit server confirmation before leaving the editor.',
      'Use the review/approval workflow available to your role. Publishing is a separate action from saving or previewing.',
      'After an authorized publish, confirm that the release is deployed and marked live/verified before telling visitors it has changed.',
      'The multi-slide homepage hero manager is planned and is not available in the current section contract.',
    ],
    saved: 'A versioned website draft and, after an authorized publish, a release record. Treat either as saved only when the server confirms it.',
    evidence: 'Draft version, reviewer/approval state, release identifier, and deployment verification result.',
    pitfalls: 'Assuming a preview is public; treating a queued or failed release as live; closing an editor with unsaved changes; expecting a hero slider that is not yet implemented.',
    deepLink: '/website',
  },
];

const guides = [
  { title: 'Open a new personal injury matter', body: 'Start in Clients & Intake and complete conflict/KYC checks. Convert only through an enabled workflow that confirms the server-created client and matter reference. If conversion is blocked or fails, do not treat local screen changes as an opened legal file.' },
  { title: 'Record a court outcome', body: 'Choose an existing, unrecorded court event and save its actual outcome through Calendar or Court Operations. Use Calendar to record a court-directed official deadline and optional preparation task. External calendar delivery is unavailable; FirmOS remains the authoritative record. If queueing remains pending, retry sync on the saved event in Calendar. Do not infer a deadline, filing, service, notification, or provider delivery.' },
  { title: 'Work with controlled documents', body: 'Use the enabled Documents workflow and confirm the server accepted the upload/version before relying on it. New versions should remain immutable. A visual firm mark or signature image is not a cryptographic digital signature.' },
  { title: 'Request leave', body: 'Open Operations → People & Leave. Submit the date range and chargeable days. HR users see the firm leave register and can approve or reject submitted requests.' },
  { title: 'Raise a purchase requisition', body: 'Open Operations → Procurement. Select the branch and vendor, enter the business purpose and amount, then submit. Approval, purchase-order creation and receipt are separate audited states.' },
  { title: 'Assign a laptop or other asset', body: 'Open Operations → Asset Custody. Choose an in-stock asset and assign it to a staff member. Returning the asset closes the custody record and moves it back to stock.' },
  { title: 'Capture meeting decisions', body: 'Open Operations → Projects & Meetings. Select the meeting, save minutes, record decisions and convert assigned actions with due dates into tasks.' },
  { title: 'Publish internal know-how', body: 'Open Knowledge. Create a draft procedure, precedent, case note or policy. Move it to review, then publish it once the summary is complete.' },
  { title: 'Update and publish the public website', body: 'Use Website & Growth structured editors and private preview. Save, review, approve, publish, and then confirm deployment verification. Drafts and previews are not public releases; failed or queued releases are not live.' },
  { title: 'Know whether an operation was saved', body: 'Treat a business change as saved only after the application confirms the server accepted it. If a save is unavailable or fails, keep the source information and share the displayed error with support; provide a diagnostic reference only if the screen shows one. Do not assume a local display change reached the firm record.' },
  { title: 'Use the homepage hero', body: 'The current website supports structured hero sections. A multi-slide hero manager is planned; do not expect to add or reorder homepage slides until the feature is released and shown in Website & Growth.' },
];

const faq = [
  ['Why does a button sometimes disappear?', 'Most screens are capability-driven. The server permissions assigned to your roles determine which modules and actions you can use.'],
  ['Can I work when the API is unavailable?', 'Do not treat browser-local state as a saved business record. Preserve your input, wait for the service to return, and follow support guidance. Do not repeat a legal or financial operation under a new request if its first result is uncertain.'],
  ['Where do court deadlines come from?', 'Use an enabled, authorized deadline workflow. Treat a due date as official only after the server confirms its source and saved deadline; check court directions with the responsible advocate.'],
  ['Does applying a signature alter the source document?', 'Where the controlled-mark operation is enabled, it should create a derived version and preserve the source. Confirm the server result before relying on it. A visual signature image is not a cryptographic digital signature.'],
  ['How do I know a business change was saved?', 'Wait for the explicit server-confirmed result. A changed screen, preview, or local draft alone is not proof that an authoritative record was saved.'],
  ['Is the homepage hero slider available?', 'No multi-slide manager is present in the current website section contract. Use the existing hero section controls; the slider is a planned improvement.'],
  ['Can I publish a website draft from preview?', 'No. Preview helps review the draft. Use the authorized review and Publishing workflow, then confirm the release is live and verified.'],
  ['What is the difference between a requisition and a purchase order?', 'A requisition asks the firm to approve a purchase. An approved requisition can become a purchase order, which is then separately received.'],
  ['Where should reusable legal research live?', 'Use the Knowledge workspace for procedures, case notes, precedents, checklists and policies. Matter-specific evidence should remain on the matter/document record.'],
];

export const HelpCenterWorkspace: React.FC = () => {
  const { currentUser, setActiveWorkspace, startTour } = useApp();
  const [query, setQuery] = useState('');
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [savingGuide, setSavingGuide] = useState<number | null>(null);
  const [progressError, setProgressError] = useState('');
  const [expandedChapter, setExpandedChapter] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let state = await authApi.onboarding();
        if (!state.manualViewedAt) state = (await authApi.updateOnboarding({ action: 'VIEW_MANUAL' })).state;
        if (active) setOnboarding(state);
      } catch {
        if (active) setProgressError('Help progress is unavailable. Checklist changes will not be saved.');
      } finally {
        if (active) setLoadingProgress(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const filteredGuides = useMemo(() => guides.filter((guide) => `${guide.title} ${guide.body}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const filteredFaq = useMemo(() => faq.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const filteredChapters = useMemo(() => manualChapters.filter((chapter) =>
    `${chapter.title} ${chapter.who} ${chapter.needs} ${chapter.steps.join(' ')} ${chapter.saved} ${chapter.evidence} ${chapter.pitfalls}`.toLowerCase().includes(query.toLowerCase())
  ), [query]);

  const completed = useMemo(() => new Set(onboarding?.completedSteps ?? []), [onboarding]);
  const completedGuideCount = useMemo(() => guides.filter((_guide, index) => completed.has(`HELP_${index}`)).length, [completed]);

  const markGuideComplete = async (index: number) => {
    if (!onboarding || completed.has(`HELP_${index}`)) return;
    setSavingGuide(index);
    setProgressError('');
    try {
      const result = await authApi.updateOnboarding({ action: 'COMPLETE_STEP', stepKey: `HELP_${index}` });
      setOnboarding(result.state);
    } catch {
      setProgressError('Help progress could not be saved. No completion was recorded.');
    } finally {
      setSavingGuide(null);
    }
  };

  const userRoleKey = currentUser.role || (currentUser.roles && currentUser.roles[0]) || 'advocate';
  const roleRecommendationMap: Record<string, TourTrackKey> = {
    advocate: 'advocate',
    senior_partner: 'partner',
    managing_partner: 'partner',
    paralegal: 'paralegal',
    court_clerk: 'clerk',
    accountant: 'finance',
    finance_director: 'finance',
    office_admin: 'admin',
    admin: 'admin',
    system_administrator: 'tech',
  };
  const recommendedTrack = roleRecommendationMap[userRoleKey] || 'core';

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8 text-slate-100 font-sans">
      {/* Header Banner */}
      <header className="rounded-3xl border border-amber-900/40 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-amber-500/10 p-3 text-amber-400 shrink-0">
              <CircleHelp className="h-8 w-8" />
            </div>
            <div>
              <p className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-amber-500">
                KKA Legal OS Documentation & Onboarding
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-white">
                Help Center & Operational Manual
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
                Role-guided procedures and FAQs for {currentUser.fullName}. These are process guidance and intended evidence, not proof that every named workspace, integration, or action is enabled in this release. Use only available actions; treat a business operation as saved only after explicit server confirmation. If it is blocked or fails, preserve your input and share the displayed error with support; include a diagnostic reference only if the screen provides one.
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => startTour('core')}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg shadow-amber-950/50 transition active:scale-95"
            >
              <Compass className="w-4 h-4" />
              <span>Start Core Tour</span>
            </button>
          </div>
        </div>

        {/* Global Search Input */}
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 shadow-inner">
          <Search className="h-5 w-5 text-amber-500 shrink-0" />
          <input
            className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search manual chapters, role tours, procedures, and FAQs…"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-xs text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      {/* Guided Tour Engine Launchpad (8 Tracks) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">Interactive Guided Tours (8 Role Tracks)</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Select your role track to begin a step-by-step interactive walk-through highlighting target workspaces, navigation spines, and governance rules.
            </p>
          </div>
          <span className="text-xs text-amber-500/80 font-mono">
            {Object.keys(TOUR_TRACK_METADATA).length} Tracks Available
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(TOUR_TRACK_METADATA) as TourTrackKey[]).map((trackKey) => {
            const meta = TOUR_TRACK_METADATA[trackKey];
            const stepsCount = TOUR_TRACKS[trackKey]?.length || 0;
            const Icon = meta.icon;
            const isRecommended = trackKey === recommendedTrack;

            return (
              <div
                key={trackKey}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isRecommended
                    ? 'border-amber-500/60 bg-gradient-to-b from-amber-950/30 to-slate-900/90 shadow-lg shadow-amber-950/20'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                {isRecommended && (
                  <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider shadow">
                    Recommended
                  </span>
                )}

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="rounded-xl bg-amber-500/10 p-2 text-amber-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-md">
                      {stepsCount} steps
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm text-slate-100">{meta.label}</h3>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {meta.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 font-mono capitalize">
                    {trackKey} track
                  </span>
                  <button
                    type="button"
                    onClick={() => startTour(trackKey)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
                  >
                    <span>Launch</span>
                    <Play className="w-3 h-3 fill-current" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 16-Chapter KKA OS User Manual */}
      <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-400 shrink-0">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-serif font-bold text-white">
                16-Chapter KKA OS User Manual & Standard Procedures
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
                The authoritative operational handbook for the law firm. Each chapter specifies authorized personnel, prerequisites,
                step-by-step procedures, server-persisted records, audit requirements, common pitfalls, and deep-link pathways.
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono self-end sm:self-auto">
            Showing {filteredChapters.length} of {manualChapters.length} Chapters
          </div>
        </div>

        <div className="space-y-3">
          {filteredChapters.map((chapter) => {
            const isExpanded = expandedChapter === chapter.chapterNumber;
            return (
              <div
                key={chapter.chapterNumber}
                className={`rounded-2xl border transition-all duration-150 overflow-hidden ${
                  isExpanded
                    ? 'border-amber-600/50 bg-slate-950/80 shadow-md'
                    : 'border-slate-800/80 bg-slate-950/40 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedChapter(isExpanded ? null : chapter.chapterNumber)}
                  className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-slate-800/80 text-amber-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-slate-700">
                      {chapter.chapterNumber < 10 ? `0${chapter.chapterNumber}` : chapter.chapterNumber}
                    </span>
                    <div className="truncate">
                      <div className="font-semibold text-sm text-slate-100 truncate">
                        {chapter.title}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        Target: {chapter.who}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 capitalize">
                      {chapter.workspace}
                    </span>
                    <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-90 text-amber-400' : ''}`} />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-6 pt-2 border-t border-slate-800/60 space-y-4 text-xs leading-relaxed text-slate-300">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-amber-400" /> Authorized Roles
                        </div>
                        <p className="text-slate-400">{chapter.who}</p>
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" /> Required Prerequisites
                        </div>
                        <p className="text-slate-400">{chapter.needs}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                      <div className="font-semibold text-slate-200 mb-2.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-amber-400" /> Step-by-Step Procedure
                      </div>
                      <ol className="space-y-1.5 list-decimal list-inside text-slate-300">
                        {chapter.steps.map((step, sIdx) => (
                          <li key={sIdx} className="leading-relaxed">
                            <span className="text-slate-300">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                          <HardDrive className="w-3.5 h-3.5 text-amber-400" /> Expected server record (when supported)
                        </div>
                        <p className="text-slate-400">{chapter.saved}</p>
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Evidence & Audit Requirement
                        </div>
                        <p className="text-slate-400">{chapter.evidence}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-rose-900/40 bg-rose-950/15 p-3 text-rose-200">
                      <div className="font-semibold mb-1 flex items-center gap-1.5 text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" /> Common Pitfalls & Forbidden Actions
                      </div>
                      <p className="text-xs text-rose-200/90">{chapter.pitfalls}</p>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500 font-mono">
                        Target Workspace: {chapter.workspace}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveWorkspace(chapter.workspace)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/40 bg-amber-950/30 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-900/50 transition"
                      >
                        <span>Open {chapter.workspace === 'help' ? 'Help Center' : `${chapter.workspace} Workspace`}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filteredChapters.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No manual chapter matches your query "{query}".
            </div>
          )}
        </div>
      </section>

      {/* Bottom Split: Operational Progress Checklist & Rules of the OS */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        {/* Interactive Checklist */}
        <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-amber-500" />
                <h3 className="font-bold text-slate-100">Operational Checklist & Understanding</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Mark tasks as understood. Your progress is recorded server-side against your user onboarding state.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-800/40">
              {loadingProgress ? '…' : `${completedGuideCount}/${guides.length}`}
            </span>
          </div>

          {progressError && (
            <p role="status" className="rounded-xl border border-amber-900/60 bg-amber-950/20 p-3 text-xs text-amber-200">
              {progressError}
            </p>
          )}

          <div className="space-y-2">
            {filteredGuides.map((guide) => {
              const originalIndex = guides.indexOf(guide);
              const done = completed.has(`HELP_${originalIndex}`);
              return (
                <button
                  key={guide.title}
                  disabled={loadingProgress || savingGuide === originalIndex || done || !onboarding}
                  onClick={() => void markGuideComplete(originalIndex)}
                  className={`w-full rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed ${
                    done
                      ? 'border-emerald-800/60 bg-emerald-950/20'
                      : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    )}
                    <div>
                      <div className="font-semibold text-xs text-slate-100">
                        {guide.title}
                        {savingGuide === originalIndex ? ' · Saving…' : ''}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                        {guide.body}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Rules of the OS & FAQ */}
        <div className="space-y-6">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-500" />
              <h3 className="font-bold text-slate-100">Three Rules of the OS</h3>
            </div>
            <ol className="space-y-2 text-xs leading-relaxed text-slate-400">
              <li className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/40">
                <span className="font-semibold text-slate-200 block mb-0.5">1. Server-confirmed means saved.</span>
                Use only the explicit server-confirmed result as proof of a saved business change. A changed screen or local browser state alone is not authoritative.
              </li>
              <li className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/40">
                <span className="font-semibold text-slate-200 block mb-0.5">2. Matter access follows the server.</span>
                Protected records must be authorized by the server. A visible screen or search result does not grant permission to open or change a record.
              </li>
              <li className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/40">
                <span className="font-semibold text-slate-200 block mb-0.5">3. Evidence beats labels.</span>
                Filed, paid, served, signed and reconciled states require the corresponding persisted documentary evidence.
              </li>
            </ol>
          </section>

          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-amber-500" />
              <h3 className="font-bold text-slate-100">Frequently Asked Questions</h3>
            </div>
            <div className="space-y-2">
              {filteredFaq.map(([question, answer]) => (
                <details key={question} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-200">
                    {question}
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
