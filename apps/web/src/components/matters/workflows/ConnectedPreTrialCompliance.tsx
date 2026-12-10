import { useEffect, useState, type FormEvent } from 'react';
import type { CourtComplianceView, CourtRequirementView, UpdateCourtRequirement } from '@contracts/court-compliance';
import { apiUrl } from '../../../config/runtime';
import { useApp } from '../../../context/AppContext';
import { courtComplianceApi } from '../../../lib/api/court-compliance.api';
import { courtApi, type MatterDocumentDto } from '../../../lib/api/court.api';
import { tasksApi, type BackendTask } from '../../../lib/api/tasks.api';
import { ApiError } from '../../../lib/api/types';

type Draft = Pick<UpdateCourtRequirement, 'title' | 'evidenceKind' | 'taskId' | 'documentVersionId'> & {
  outcomeId: string;
  edit: { id: string; revision: number } | null;
  requestKey: string;
};

const field = 'min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950 p-2 text-slate-100';
const button = 'min-h-11 rounded-lg border border-slate-600 px-3 py-2 text-slate-100 hover:bg-slate-800 disabled:opacity-50';
const dateFormat = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' });
const evidenceLabel = { PENDING: 'Evidence pending', COMPLETE: 'Evidence complete', RESTRICTED: 'Evidence restricted' };

function describeError(error: unknown) {
  if (ApiError.isApiError(error)) {
    if (error.status === 403) return 'Your role cannot access this action or evidence.';
    if (error.status === 409) return `${error.message} Your draft is still here.`;
    if (error.status === 404) return 'This record is no longer available.';
    if (error.status === 400) return error.message;
  }
  return 'The server response could not be confirmed. Check your connection and refresh to see the saved record.';
}

export function ConnectedPreTrialCompliance({ matterId }: { matterId: string }) {
  const { hasUserPermission, setSelectedMatterTab } = useApp();
  const canRead = hasUserPermission('court.view');
  const canWrite = canRead && hasUserPermission('court.outcome_record');
  const canReadTasks = hasUserPermission('task.view');
  const canReadDocuments = hasUserPermission('document.view');
  const [data, setData] = useState<CourtComplianceView | null>(null);
  const [documents, setDocuments] = useState<MatterDocumentDto[]>([]);
  const [tasks, setTasks] = useState<BackendTask[]>([]);
  const [loadError, setLoadError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setLoading(true);
    setLoadError('');
    courtComplianceApi.read(matterId).then(value => {
      if (active) setData(value);
    }).catch(error => {
      if (active) {
        setData(null);
        setLoadError(describeError(error));
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [canRead, matterId, refresh]);

  const editing = Boolean(draft);
  useEffect(() => {
    if (!canWrite || !editing) return;
    let active = true;
    setOptionsError('');
    setLoadingOptions(true);
    Promise.allSettled([
      canReadTasks ? tasksApi.list({ matterId }).then(result => result.data) : Promise.resolve([]),
      canReadDocuments ? courtApi.documents(matterId) : Promise.resolve([]),
    ]).then(([taskResult, documentResult]) => {
      if (!active) return;
      setTasks(taskResult.status === 'fulfilled' ? taskResult.value : []);
      setDocuments(documentResult.status === 'fulfilled' ? documentResult.value : []);
      if (taskResult.status === 'rejected' || documentResult.status === 'rejected') {
        setOptionsError('Some evidence choices could not be loaded. Refresh records before saving.');
      }
      setLoadingOptions(false);
    });
    return () => { active = false; };
  }, [canWrite, canReadTasks, canReadDocuments, matterId, editing, refresh]);

  useEffect(() => {
    if (!editing) return;
    function keepDraft(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', keepDraft);
    return () => window.removeEventListener('beforeunload', keepDraft);
  }, [editing]);

  function openEditor(outcomeId: string, item?: CourtRequirementView) {
    setNotice('');
    setSaveError('');
    setDraft({
      outcomeId, requestKey: crypto.randomUUID(),
      edit: item ? { id: item.id, revision: item.revision } : null,
      title: item?.title ?? '', evidenceKind: item?.evidenceKind ?? 'DOCUMENT',
      taskId: item?.taskId ?? null, documentVersionId: item?.documentVersionId ?? null,
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || !draft || saving || loadingOptions || optionsError) return;
    const { edit, outcomeId, requestKey, ...fields } = draft;
    setSaving(true);
    setSaveError('');
    try {
      if (edit) await courtComplianceApi.update(matterId, edit.id, { ...fields, revision: edit.revision });
      else await courtComplianceApi.create(matterId, { ...fields, outcomeId, requestKey });
      setDraft(null);
      setNotice('Requirement saved.');
      setRefresh(value => value + 1);
    } catch (error) {
      setSaveError(describeError(error));
    } finally {
      setSaving(false);
    }
  }

  if (!canRead) return <p role="status">Your role cannot view court directions or requirements.</p>;
  const versions = documents.flatMap(document => document.versions.map(version => ({ ...version, title: document.title })));
  const visibleDirections = loading ? [] : data?.directions ?? [];

  return (
    <section aria-labelledby="pre-trial-title" className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="pre-trial-title" className="text-lg font-semibold text-slate-100">Pre-trial requirements</h2>
          <p className="mt-1 text-slate-300">Track the work and evidence required by recorded court directions.</p>
        </div>
        <button type="button" className={button} disabled={loading || saving} onClick={() => setRefresh(value => value + 1)}>Refresh records</button>
      </div>
      <details className="text-slate-300">
        <summary className="w-fit cursor-pointer py-2 font-medium text-sky-300">How evidence is checked</summary>
        <p className="mt-2">Select a completed task, an approved document version, or both for each requirement. Confirm the full set of directions with the responsible advocate. The evidence check covers the requirements entered here. Formal readiness is a firm decision.</p>
      </details>
      {!canWrite && <p className="text-slate-300">Your role can review these records. Ask the responsible advocate or court clerk to make changes.</p>}
      {notice && <p role="status" className="text-emerald-300">{notice}</p>}
      {loading && <p role="status" className="text-slate-300">Loading court directions and evidence…</p>}
      {loadError && <p role="alert" className="text-rose-300">{loadError}</p>}
      {!loading && data?.directions.length === 0 && (
        <div className="space-y-2 text-slate-300">
          <p>No court directions are recorded for this matter. Record the actual directions on the court outcome first.</p>
          <button type="button" className={button} onClick={() => setSelectedMatterTab('calendar')}>Open Court &amp; Dates</button>
        </div>
      )}
      {visibleDirections.map(direction => (
        <article key={direction.id} className="space-y-3 rounded-lg border border-slate-700 p-3">
          <h3 className="font-semibold text-slate-100">{direction.title}</h3>
          <p className="whitespace-pre-wrap break-words text-slate-200">{direction.text}</p>
          <p className="text-xs text-slate-300">Recorded {dateFormat.format(new Date(direction.recordedAt))} EAT</p>
          {direction.deadline
            ? <p className="text-amber-200">{direction.deadline.title} · Official deadline {dateFormat.format(new Date(direction.deadline.officialDueAt))} EAT</p>
            : <p className="text-slate-300">No official deadline is linked to this outcome.</p>}
          {direction.evidence === 'COMPLETE' && <p className="text-emerald-300">All recorded requirements for these directions have evidence.</p>}
          {direction.evidence === 'RESTRICTED' && <p className="text-amber-200">Some requirements need review by a staff member with evidence access.</p>}
          {direction.requirements.length === 0
            ? <p className="text-slate-300">No requirements recorded. Evidence is pending.</p>
            : <ul className="space-y-3">
              {direction.requirements.map(item => (
                <li key={item.id} className="space-y-1 rounded-lg bg-slate-950/60 p-3">
                  <p className="break-words font-medium text-slate-100">{item.title}</p>
                  <p className={item.evidence === 'COMPLETE' ? 'text-emerald-300' : 'text-amber-200'}>{evidenceLabel[item.evidence]}</p>
                  {item.task && <p className="break-words text-slate-300">Task: {item.task.title} ({item.task.status.toLowerCase().replaceAll('_', ' ')})</p>}
                  {item.document && item.documentVersionId && (
                    <p className="break-words text-slate-300">
                      Document: <a className="text-sky-300 underline" href={apiUrl(`/documents/versions/${encodeURIComponent(item.documentVersionId)}/download`)}>
                        {item.document.title}, version {item.document.versionNumber}
                      </a>
                    </p>
                  )}
                  {item.blockers.map(blocker => <p key={blocker} className="text-slate-300">{blocker}</p>)}
                  {canWrite && item.evidence !== 'RESTRICTED' && (
                    <button type="button" className={button} disabled={editing} onClick={() => openEditor(direction.id, item)}>Edit requirement</button>
                  )}
                </li>
              ))}
            </ul>}
          {canWrite && <button type="button" className={button} disabled={editing} onClick={() => openEditor(direction.id)}>Add requirement</button>}
        </article>
      ))}

      {canWrite && draft && (
        <form onSubmit={save} aria-label={draft.edit ? 'Edit pre-trial requirement' : 'Add pre-trial requirement'} className="space-y-3 rounded-lg border border-slate-700 p-3">
          <h3 className="font-semibold">{draft.edit ? 'Edit pre-trial requirement' : 'Add pre-trial requirement'}</h3>
          <label className="block space-y-1">
            <span>Requirement</span>
            <input className={field} required minLength={3} maxLength={300} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} disabled={saving} />
          </label>
          <label className="block space-y-1">
            <span>Evidence needed</span>
            <select className={field} value={draft.evidenceKind} onChange={event => {
              const evidenceKind = event.target.value as Draft['evidenceKind'];
              setDraft({ ...draft, evidenceKind, taskId: evidenceKind === 'DOCUMENT' ? null : draft.taskId,
                documentVersionId: evidenceKind === 'TASK' ? null : draft.documentVersionId });
            }} disabled={saving}>
              <option value="DOCUMENT">Approved document version</option>
              <option value="TASK">Completed task</option>
              <option value="BOTH">Task and document version</option>
            </select>
          </label>
          {draft.evidenceKind !== 'DOCUMENT' && (
            <label className="block space-y-1">
              <span>Linked task</span>
              <select className={field} value={draft.taskId ?? ''} onChange={event => setDraft({ ...draft, taskId: event.target.value || null })} disabled={saving || loadingOptions || !canReadTasks}>
                <option value="">{canReadTasks ? 'Link later' : 'Task access required'}</option>
                {draft.taskId && !tasks.some(task => task.id === draft.taskId) && <option value={draft.taskId}>Keep linked task</option>}
                {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
            </label>
          )}
          {draft.evidenceKind !== 'TASK' && (
            <label className="block space-y-1">
              <span>Linked document version</span>
              <select className={field} value={draft.documentVersionId ?? ''} onChange={event => setDraft({ ...draft, documentVersionId: event.target.value || null })} disabled={saving || loadingOptions || !canReadDocuments}>
                <option value="">{canReadDocuments ? 'Link later' : 'Document access required'}</option>
                {draft.documentVersionId && !versions.some(version => version.id === draft.documentVersionId) && <option value={draft.documentVersionId}>Keep linked version</option>}
                {versions.map(version => <option key={version.id} value={version.id}>{version.title} · v{version.versionNumber} · {version.status.toLowerCase()}</option>)}
              </select>
            </label>
          )}
          {loadingOptions && <p role="status">Loading evidence choices…</p>}
          {(saveError || optionsError) && <p role="alert" className="text-rose-300">{saveError || optionsError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={button} disabled={saving || loading || loadingOptions || Boolean(optionsError) || !data}>{saving ? 'Saving…' : 'Save requirement'}</button>
            <button type="button" className={button} disabled={saving} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
