import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Users,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Matter, PracticeAreaWorkflow, WorkflowStageConfig } from '../../../types';
import { mattersApi, MatterStageGate } from '../../../lib/api';

interface StageTransitionModalProps {
  matter: Matter;
  onClose: () => void;
}

export const StageTransitionModal: React.FC<StageTransitionModalProps> = ({ matter, onClose }) => {
  const { practiceWorkflows, users, advanceMatterStageExpanded, currentUser } = useApp();
  const fallbackWorkflow: PracticeAreaWorkflow | undefined = practiceWorkflows.find((workflow) => workflow.id === matter.workflowTemplateId);
  const [serverMatter, setServerMatter] = useState<Matter | null>(null);
  const currentStageNum = serverMatter?.currentStageId ?? matter.currentStageId;
  const currentWfStages = serverMatter?.workflowStages?.length ? serverMatter.workflowStages : fallbackWorkflow?.stages;
  const [targetStageId, setTargetStageId] = useState<number>(matter.currentStageId + 1);
  const [newOwnerId, setNewOwnerId] = useState<string>(matter.currentStageOwnerId || currentUser.id);
  const [handoffNotes, setHandoffNotes] = useState<string>('');
  const [partnerOverride, setPartnerOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [gate, setGate] = useState<MatterStageGate | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    mattersApi.get(matter.id).then((saved) => { if (active) setServerMatter(saved); }).catch(() => undefined);
    return () => { active = false; };
  }, [matter.id]);

  const targetStageConfig: WorkflowStageConfig | undefined = currentWfStages?.find((stage) => stage.id === targetStageId);
  const isPartner = currentUser.roles.some((role) => role === 'managing_partner' || role === 'senior_partner');

  useEffect(() => {
    let active = true;
    setIsValidating(true);
    setGate(null);
    setGateError(null);
    setPartnerOverride(false);
    setOverrideReason('');
    mattersApi.validateTransition(matter.id, targetStageId)
      .then((result) => { if (active) setGate(result); })
      .catch((error: unknown) => {
        if (active) setGateError(error instanceof Error ? error.message : 'The server could not validate this stage transition.');
      })
      .finally(() => { if (active) setIsValidating(false); });
    return () => { active = false; };
  }, [matter.id, targetStageId, currentStageNum]);

  const canSubmit = Boolean(
    gate && !isValidating && !isSubmitting && handoffNotes.trim().length >= 3 &&
    (gate.canAdvance || (isPartner && partnerOverride && overrideReason.trim().length >= 3))
  );

  const handleAdvance = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !gate) return;
    setIsSubmitting(true);
    setSubmissionError(null);
    const result = await advanceMatterStageExpanded(matter.id, targetStageId, newOwnerId, handoffNotes.trim(), {
      criticalNextAction: 'Execute Stage ' + targetStageId + ': ' + (targetStageConfig?.name || 'In Progress'),
      checklistItems: gate.canAdvance ? [] : gate.blockers.map((blocker) => ({ text: blocker.message, completed: false })),
      override: partnerOverride,
      overrideReason: partnerOverride ? overrideReason.trim() : undefined,
      expectedCurrentStageId: currentStageNum,
    });
    setIsSubmitting(false);
    if (result.success) onClose();
    else setSubmissionError(result.error || 'The stage handoff was not saved.');
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <span className="text-xs font-mono uppercase text-amber-700 dark:text-amber-500 font-bold">Stage Transition &amp; Work Handover</span>
            <h2 className="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">Advance Matter: {matter.internalReference}</h2>
            <p className="text-slate-500 mt-1">Current stage {currentStageNum}: {currentWfStages?.find((stage) => stage.id === currentStageNum)?.name || 'Workflow stage'}</p>
          </div>
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">Close</button>
        </div>

        <form onSubmit={handleAdvance} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-slate-700 dark:text-slate-300 font-medium">
              Target stage
              <select value={targetStageId} onChange={(event) => setTargetStageId(Number(event.target.value))} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                {(currentWfStages || []).filter((stage) => stage.id > currentStageNum).map((stage) => (
                  <option key={stage.id} value={stage.id}>Stage {stage.id}: {stage.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-slate-700 dark:text-slate-300 font-medium">
              Stage owner
              <select value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                {users.filter((user) => user.isActive).map((user) => (
                  <option key={user.id} value={user.id}>{user.fullName} — {user.roles.join(', ')}</option>
                ))}
              </select>
              <span className="text-[10px] text-slate-500 block mt-1">The supervising partner remains assigned for governance and approvals.</span>
            </label>
          </div>

          <section className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="font-mono uppercase font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Server-checked stage gate
            </h3>
            {isValidating && <div className="flex items-center gap-2 text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Checking current server prerequisites…</div>}
            {gateError && <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-rose-800 dark:text-rose-200">{gateError}</div>}
            {gate && !isValidating && (
              <>
                {gate.canAdvance ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3 text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 shrink-0" /> Server reports that stage prerequisites are met.
                  </div>
                ) : (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 space-y-2 text-rose-800 dark:text-rose-200">
                    <div className="flex items-center gap-2 font-bold"><ShieldAlert className="w-4 h-4" /> Transition is blocked by server prerequisites.</div>
                    <ul className="list-disc pl-5 space-y-1">{gate.blockers.map((blocker, index) => <li key={blocker.type + index}>{blocker.message}</li>)}</ul>
                    <p className="text-[10px]">Resolve tasks, attach real documents, or obtain the required approval in the relevant workspace, then recheck this gate.</p>
                  </div>
                )}
                {gate.warnings.map((warning, index) => (
                  <div key={index} className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {warning}
                  </div>
                ))}
              </>
            )}
            {gate && !gate.canAdvance && isPartner && !isValidating && (
              <div className="space-y-2 border-t border-amber-300 dark:border-amber-800 pt-3">
                <label className="flex items-start gap-2 text-amber-800 dark:text-amber-200">
                  <input type="checkbox" checked={partnerOverride} onChange={(event) => setPartnerOverride(event.target.checked)} className="mt-0.5 accent-amber-600" />
                  <span>Record a managing or senior partner override for this blocked transition.</span>
                </label>
                {partnerOverride && <label className="block text-slate-700 dark:text-slate-300">Reason required for the audit record<textarea required minLength={3} maxLength={3000} rows={3} value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-950" /></label>}
              </div>
            )}
          </section>

          <label className="block text-slate-700 dark:text-slate-300 font-medium">
            Handoff instructions and critical next action
            <textarea rows={4} required minLength={3} maxLength={5000} value={handoffNotes} onChange={(event) => setHandoffNotes(event.target.value)} placeholder="Record the verified work completed, remaining issues, and the next action for the receiving owner." className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
          </label>

          {targetStageConfig?.autoCreateTasks?.length ? (
            <div className="flex items-start gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 p-3 text-slate-600 dark:text-slate-300">
              <Users className="w-4 h-4 shrink-0" /> The server workflow will create its configured tasks for this stage when the transition is saved.
            </div>
          ) : null}
          {submissionError && <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-rose-800 dark:text-rose-200">{submissionError}</div>}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg">Cancel</button>
            <button type="submit" disabled={!canSubmit} className="px-5 py-2 font-semibold rounded-lg shadow transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-amber-600 hover:bg-amber-500 text-white">
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSubmitting ? 'Saving handoff…' : 'Execute Stage Advance'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
