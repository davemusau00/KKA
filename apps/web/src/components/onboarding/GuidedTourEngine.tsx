import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Shield,
  Briefcase,
  Scale,
  DollarSign,
  Users,
  Settings,
  Terminal,
} from 'lucide-react';
import { authApi } from '../../lib/api/auth.api';

export type TourTrackKey =
  | 'core'
  | 'advocate'
  | 'paralegal'
  | 'clerk'
  | 'finance'
  | 'admin'
  | 'partner'
  | 'tech';

export interface TourStep {
  targetSelector: string;
  badge: string;
  title: string;
  description: string;
  workspace?: string;
  actionPrompt?: string;
}

export const TOUR_TRACK_METADATA: Record<
  TourTrackKey,
  { label: string; description: string; icon: React.FC<{ className?: string }> }
> = {
  core: { label: 'Core OS Tour', description: 'Essential navigation, search, and workspace basics', icon: Compass },
  advocate: { label: 'Advocate Tour', description: 'Matter and court workflows available to this account', icon: Briefcase },
  paralegal: { label: 'Paralegal Tour', description: 'Intake, tasks, and document workflows available to this account', icon: Users },
  clerk: { label: 'Court Clerk Tour', description: 'Court workflows, service evidence, and hearing updates available in this release', icon: Scale },
  finance: { label: 'Finance Tour', description: 'Finance views and ledger workflows available to this account', icon: DollarSign },
  admin: { label: 'Administrator Tour', description: 'Staff, roles, branches, and settings available to this account', icon: Settings },
  partner: { label: 'Managing Partner Tour', description: 'Management views and approvals available to this account', icon: Shield },
  tech: { label: 'Technical Admin Tour', description: 'Operational tools and evidence checks available in this release', icon: Terminal },
};

export const TOUR_TRACKS: Record<TourTrackKey, TourStep[]> = {
  core: [
    {
      targetSelector: '[data-tour="search-bar"]',
      badge: 'Global Search',
      title: 'Universal Firm Search (⌘K)',
      description: 'Use the search scopes available in this release. Results remain subject to server permissions, and a displayed match does not grant record access.',
      actionPrompt: 'Press ⌘K or click the search box at any time.',
    },
    {
      targetSelector: '[data-tour="quick-create"]',
      badge: 'Quick Action',
      title: 'One-Click Record Creation',
      description: 'Use only the quick actions shown in this release. Treat a lead, task, time entry, or appearance as recorded only after the server confirms it.',
    },
    {
      targetSelector: '[data-tour="nav-matters"]',
      badge: 'Matter Architecture',
      title: 'Central Legal Matters Register',
      description: 'Matters are the operating spine for legal work. Use a connected workflow and confirm its server result before relying on a change to stage, assignment, deadline, or history.',
      workspace: 'matters',
    },
    {
      targetSelector: '[data-tour="notifications-bell"]',
      badge: 'Notifications',
      title: 'Notification & Activity Center',
      description: 'Review notifications delivered by enabled server-backed workflows. Verify provider delivery or business changes from their confirmed result.',
    },
    {
      targetSelector: '[data-tour="branch-context"]',
      badge: 'Multi-Branch Governance',
      title: 'HQ & Branch Filtering',
      description: 'Choose only branch views available to your role. The server enforces record access; a visible filter does not grant access to restricted work.',
    },
  ],
  advocate: [
    {
      targetSelector: '[data-tour="nav-matters"]',
      badge: 'Active Caseload',
      title: 'Your Matters & Workflow Stages',
      description: 'Review the case information and stages available for the matter. Treat a stage or court event as official only after an authorized server-confirmed operation.',
      workspace: 'matters',
    },
    {
      targetSelector: '[data-tour="nav-tasks"]',
      badge: 'Task Guidance',
      title: 'Dependency-Guarded Tasks',
      description: 'Follow the prerequisites shown for the task. Do not infer that a legal prerequisite was enforced unless the active workflow confirms it.',
      workspace: 'tasks',
    },
    {
      targetSelector: '[data-tour="nav-court"]',
      badge: 'Litigation Diary',
      title: 'Court Diary & Case Tracking',
      description: 'Track upcoming mentions, hearings, and rulings. When the connected court-outcome operation confirms a save, it can propagate the next hearing, deadline, and preparation task. Client SMS is sent only when a real provider is configured and confirms delivery.',
      workspace: 'court',
    },
    {
      targetSelector: '[data-tour="nav-documents"]',
      badge: 'Document Workflow',
      title: 'Documents & Firm Marks',
      description: 'Use the authorized document workflow available in this release and confirm server acceptance before relying on a version or mark. A visual signature image is not a cryptographic digital signature.',
      workspace: 'documents',
    },
  ],
  paralegal: [
    {
      targetSelector: '[data-tour="nav-clients"]',
      badge: 'Client Intake',
      title: 'Prospective Leads & Conflict Clearance',
      description: 'Use the enabled intake, conflict, and KYC steps. Create a client or matter only after the server confirms the checks and returns its reference.',
      workspace: 'clients',
    },
    {
      targetSelector: '[data-tour="nav-tasks"]',
      badge: 'Workflow Support',
      title: 'Task Execution & Dependencies',
      description: 'View available assigned tasks and dependencies. Treat a completion change as authoritative only after server confirmation.',
      workspace: 'tasks',
    },
    {
      targetSelector: '[data-tour="nav-documents"]',
      badge: 'Evidence Bundling',
      title: 'Document Assembly & Uploads',
      description: 'Upload matter evidence only through an enabled, authorized document workflow; verify the confirmed version and integrity evidence before relying on it.',
      workspace: 'documents',
    },
  ],
  clerk: [
    {
      targetSelector: '[data-tour="nav-court"]',
      badge: 'Filing Records',
      title: 'Court Filing Evidence',
      description: 'Open Filing and service. Prepare a package from an approved version and record the actual registry reference after submission. Attach the stored receipt or rejection version when the registry responds.',
      workspace: 'court',
    },
    {
      targetSelector: '[data-tour="nav-court"]',
      badge: 'Process Service',
      title: 'Service Requirements and Attempts',
      description: 'Record each service attempt. Attach the exact affidavit version to record effected service, then record its registry filing reference when available.',
      workspace: 'court',
    },
    {
      targetSelector: '[data-tour="nav-calendar"]',
      badge: 'Court Diary',
      title: 'Daily Court Session Management',
      description: 'Review court dates and assignments present in authorized, verified records. Do not assume live registry synchronization or external court data.',
      workspace: 'calendar',
    },
  ],
  finance: [
    {
      targetSelector: '[data-tour="nav-finance"]',
      badge: 'Finance Views',
      title: 'Strict Fund Separation',
      description: 'The server finance design separates client and office funds. Use the ledger-backed workflow when available and verify the posted transaction before relying on a balance.',
      workspace: 'finance',
    },
    {
      targetSelector: '[data-tour="nav-approvals"]',
      badge: 'Disbursements',
      title: 'Expense & Requisition Approvals',
      description: 'Follow the approval roles and checks configured for the visible workflow. Do not assume an approval tier that is not shown and enforced by the server.',
      workspace: 'approvals',
    },
    {
      targetSelector: '[data-tour="nav-finance"]',
      badge: 'Reconciliation',
      title: 'Bank Statement Reconciliation',
      description: 'Reconcile ledger entries against an imported or otherwise verified bank statement. Do not assume a live bank connection unless its connection and import result are confirmed.',
      workspace: 'finance',
    },
  ],
  admin: [
    {
      targetSelector: '[data-tour="nav-admin"]',
      badge: 'Staff Administration',
      title: 'User Governance & Onboarding',
      description: 'Use enabled staff administration actions and verify server confirmation for invitations, branch assignments, and session changes.',
      workspace: 'admin',
    },
    {
      targetSelector: '[data-tour="nav-integrations"]',
      badge: 'External Services',
      title: 'Telecom & Payment Connectors',
      description: 'Configure only connectors exposed and supported in this release. A saved credential is not proof of connection, provider delivery, payment, or cloud storage.',
      workspace: 'integrations',
    },
    {
      targetSelector: '[data-tour="nav-operations"]',
      badge: 'Firm Operations',
      title: 'Internal Projects, Assets & Procurement',
      description: 'Use the available operations workflows for projects, assets, procurement, and meetings; treat each change as complete only after server confirmation.',
      workspace: 'operations',
    },
  ],
  partner: [
    {
      targetSelector: '[data-tour="nav-dashboard"]',
      badge: 'Executive Oversight',
      title: 'Management Dashboard',
      description: 'Review dashboard measures available from authorized, persisted data. Verify any legal deadline or financial figure from its authoritative record.',
      workspace: 'dashboard',
    },
    {
      targetSelector: '[data-tour="nav-reports"]',
      badge: 'Management Reports',
      title: 'Reports and Source Records',
      description: 'Review report metrics available in this release and confirm their source records before using them for billing, settlement, or management decisions.',
      workspace: 'reports',
    },
    {
      targetSelector: '[data-tour="nav-finance"]',
      badge: 'Settlement Distribution',
      title: 'Settlement Position Sign-off',
      description: 'Use only the server-backed settlement workflow if it is available to your role. Confirm ledger position, approvals, and payment evidence before any release of client funds.',
      workspace: 'finance',
    },
  ],
  tech: [
    {
      targetSelector: '[data-tour="nav-integrations"]',
      badge: 'System Architecture',
      title: 'Health & Integration Monitoring',
      description: 'Verify worker, datastore, and backup state only through authorized operational tooling that reports current evidence; a tour or UI indicator alone is not a successful backup check.',
      workspace: 'integrations',
    },
    {
      targetSelector: '[data-tour="nav-admin"]',
      badge: 'Audit Trail',
      title: 'Audit Events (when available)',
      description: 'Review available authorized audit events. Do not assume every state mutation is covered or that an audit display is immutable without verifying the backend contract.',
      workspace: 'admin',
    },
  ],
};

interface GuidedTourEngineProps {
  track: TourTrackKey;
  onClose: () => void;
  onOpenWorkspace: (workspace: string) => void;
}

export const GuidedTourEngine: React.FC<GuidedTourEngineProps> = ({ track, onClose, onOpenWorkspace }) => {
  const steps = TOUR_TRACKS[track] || TOUR_TRACKS.core;
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [saving, setSaving] = useState(false);

  const step = steps[currentStepIndex] || steps[0];
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === steps.length - 1;

  // Track target element bounding rectangle
  useEffect(() => {
    const updateTarget = () => {
      const el = document.querySelector(step.targetSelector);
      if (el) {
        setTargetRect(el.getBoundingClientRect());
      } else {
        setTargetRect(null);
      }
    };

    updateTarget();
    window.addEventListener('resize', updateTarget);
    window.addEventListener('scroll', updateTarget);
    const interval = setInterval(updateTarget, 400);

    return () => {
      window.removeEventListener('resize', updateTarget);
      window.removeEventListener('scroll', updateTarget);
      clearInterval(interval);
    };
  }, [step.targetSelector]);

  const handleNext = async () => {
    if (isLast) {
      setSaving(true);
      try {
        await authApi.updateOnboarding({ action: 'COMPLETE_TOUR', stepKey: `TOUR_${track.toUpperCase()}` });
      } catch {
        // Continue even if offline
      } finally {
        setSaving(false);
        onClose();
      }
      return;
    }

    const nextIndex = currentStepIndex + 1;
    const nextStep = steps[nextIndex];
    if (nextStep.workspace) {
      onOpenWorkspace(nextStep.workspace);
    }
    setCurrentStepIndex(nextIndex);
  };

  const handleBack = () => {
    if (isFirst) return;
    const prevIndex = currentStepIndex - 1;
    const prevStep = steps[prevIndex];
    if (prevStep.workspace) {
      onOpenWorkspace(prevStep.workspace);
    }
    setCurrentStepIndex(prevIndex);
  };

  const handleOpenWorkspace = () => {
    if (step.workspace) {
      onOpenWorkspace(step.workspace);
    }
  };

  const metadata = TOUR_TRACK_METADATA[track] || TOUR_TRACK_METADATA.core;
  const Icon = metadata.icon;

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      {/* Semi-transparent Backdrop with Cutout Effect */}
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1.5px] pointer-events-auto transition-opacity" />

      {/* Target Element Highlight Box */}
      {targetRect && (
        <div
          style={{
            position: 'absolute',
            top: `${Math.max(0, targetRect.top - 6)}px`,
            left: `${Math.max(0, targetRect.left - 6)}px`,
            width: `${targetRect.width + 12}px`,
            height: `${targetRect.height + 12}px`,
          }}
          className="rounded-xl border-2 border-amber-400 bg-amber-400/10 shadow-[0_0_25px_rgba(245,158,11,0.5)] animate-pulse pointer-events-none transition-all duration-300 z-[101]"
        />
      )}

      {/* Floating Tour Popover Card */}
      <div className="absolute inset-x-4 bottom-6 sm:bottom-auto sm:inset-x-auto sm:right-10 sm:top-20 max-w-md w-full pointer-events-auto z-[102] animate-in fade-in slide-in-from-bottom-4 duration-300">
        <div className="bg-slate-900 border border-amber-600/40 rounded-2xl shadow-2xl p-5 space-y-4 text-slate-100 backdrop-blur-md">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-amber-500">
                  {metadata.label} &bull; Step {currentStepIndex + 1} of {steps.length}
                </span>
                <h3 className="font-serif font-bold text-base text-slate-100">{step.title}</h3>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
              title="Skip Tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Badge & Description */}
          <div className="space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/60 text-amber-300 font-mono text-[10px] font-bold uppercase">
              {step.badge}
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">{step.description}</p>
            {step.actionPrompt && (
              <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-[11px] text-amber-300/90 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span>{step.actionPrompt}</span>
              </div>
            )}
            <p className="text-[10px] leading-relaxed text-slate-500">
              This is account orientation, not proof a workflow is enabled. Rely on business changes only after the server confirms them.
            </p>
          </div>

          {/* Quick Workspace Switch Prompt if on different screen */}
          {step.workspace && (
            <button
              onClick={handleOpenWorkspace}
              className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-between border border-slate-700 transition"
            >
              <span>Go to {step.workspace.toUpperCase()} Workspace</span>
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
            </button>
          )}

          {/* Footer Controls */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div className="flex items-center gap-1">
              {steps.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === currentStepIndex
                      ? 'w-5 bg-amber-400'
                      : idx < currentStepIndex
                      ? 'w-2 bg-emerald-500'
                      : 'w-1.5 bg-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  onClick={handleBack}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 transition"
                >
                  <ArrowLeft className="w-3 h-3" /> Back
                </button>
              )}
              <button
                onClick={handleNext}
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 shadow transition"
              >
                {isLast ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{saving ? 'Completing…' : 'Complete Tour'}</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
