import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Gavel, Loader2, ShieldAlert } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { runtimeConfig } from '../../../config/runtime';
import { NAIROBI_TIME_ZONE } from '../../../lib/nairobiDateTime';
import { CalendarEvent, CourtEventStatus, Matter } from '../../../types';

interface CourtOutcomeWorkspaceProps {
  matter: Matter;
}

function eventDateLabel(event: CalendarEvent): string {
  return new Date(event.startAt).toLocaleString(undefined, {
    timeZone: NAIROBI_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const CourtOutcomeWorkspace: React.FC<CourtOutcomeWorkspaceProps> = ({ matter }) => {
  const { calendarEvents, recordCourtOutcome, hasUserPermission, setActiveWorkspace } = useApp();
  const canRecord = hasUserPermission('calendar.manage');
  const [eventId, setEventId] = useState('');
  const [status, setStatus] = useState<Extract<CourtEventStatus, 'attended' | 'adjourned' | 'completed'>>('attended');
  const [outcome, setOutcome] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [hasFilingDirection, setHasFilingDirection] = useState(false);
  const [officialDeadline, setOfficialDeadline] = useState('');
  const [deadlineTitle, setDeadlineTitle] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const courtEvents = useMemo(
    () => calendarEvents
      .filter((event) => event.matterId === matter.id && event.eventType === 'court')
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [calendarEvents, matter.id],
  );
  const pendingEvents = useMemo(
    () => courtEvents.filter((event) => !event.courtOutcome && event.courtStatus !== 'cancelled'),
    [courtEvents],
  );
  const recordedEvents = useMemo(
    () => courtEvents.filter((event) => Boolean(event.courtOutcome)),
    [courtEvents],
  );
  const selectedEvent = pendingEvents.find((event) => event.id === eventId);

  useEffect(() => {
    if (!pendingEvents.some((event) => event.id === eventId)) {
      setEventId(pendingEvents[0]?.id || '');
    }
  }, [eventId, pendingEvents]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEvent || !canRecord || saving) return;
    setError(null);
    setSuccess(null);
    if (!outcome.trim()) {
      setError('Enter the result and directions recorded by the court.');
      return;
    }
    if (hasFilingDirection && (!officialDeadline || !deadlineTitle.trim())) {
      setError('Enter the official date and title from the court direction.');
      return;
    }

    const title = selectedEvent.title;
    setSaving(true);
    try {
      const result = await recordCourtOutcome(
        selectedEvent.id,
        status,
        outcome.trim(),
        nextDate || undefined,
        hasFilingDirection
          ? {
              filingDeadlineDate: officialDeadline,
              filingTitle: deadlineTitle.trim(),
              draftingTaskTitle: taskTitle.trim() || undefined,
            }
          : undefined,
      );
      if (!result.success) {
        setError(result.error || 'The court outcome was not saved.');
        return;
      }
      const source = runtimeConfig.enableDemoMode ? 'demo workspace' : 'FirmOS';
      const replayNote = result.replayed ? 'The existing saved outcome was retrieved.' : 'The linked records were saved.';
      setSuccess(`${title}: court outcome confirmed in the ${source}. ${replayNote}`);
      setOutcome('');
      setNextDate('');
      setHasFilingDirection(false);
      setOfficialDeadline('');
      setDeadlineTitle('');
      setTaskTitle('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The court outcome was not saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5 text-sm" aria-labelledby="court-outcome-heading">
      <header className="rounded-xl border border-slate-700 bg-slate-900 p-4">
        <div className="flex items-center gap-2 text-amber-400">
          <Gavel className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wide">Court outcome</span>
        </div>
        <h2 id="court-outcome-heading" className="mt-2 text-base font-semibold text-slate-100">
          Record an outcome for {matter.internalReference}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Choose an existing court diary entry. Saving can create its linked next date, official deadline,
          preparation task, and audit record. If the court gave a date without a time, write it in the outcome notes.
        </p>
        {runtimeConfig.enableDemoMode && (
          <p className="mt-3 rounded-lg border border-amber-700/60 bg-amber-950/30 p-2 text-xs text-amber-200">
            Demo mode: changes here are not authoritative firm records.
          </p>
        )}
      </header>

      {success && (
        <p role="status" aria-live="polite" className="flex items-start gap-2 rounded-lg border border-emerald-800 bg-emerald-950/30 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {success}
        </p>
      )}
      {error && <p role="alert" className="rounded-lg border border-rose-800 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</p>}

      {!canRecord && (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-slate-300">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          Your account does not have permission to record court outcomes. Ask a calendar manager to make the update.
        </p>
      )}

      {canRecord && selectedEvent && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-4">
          <div>
            <label htmlFor="court-outcome-event" className="mb-1 block text-xs font-medium text-slate-300">Court diary entry</label>
            <select
              id="court-outcome-event"
              value={selectedEvent.id}
              onChange={(change) => setEventId(change.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
            >
              {pendingEvents.map((courtEvent) => (
                <option key={courtEvent.id} value={courtEvent.id}>
                  {eventDateLabel(courtEvent)} — {courtEvent.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="court-outcome-status" className="mb-1 block text-xs font-medium text-slate-300">Appearance status</label>
              <select
                id="court-outcome-status"
                value={status}
                onChange={(change) => setStatus(change.target.value as typeof status)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
              >
                <option value="attended">Attended</option>
                <option value="adjourned">Adjourned</option>
                <option value="completed">Concluded</option>
              </select>
            </div>
            <div>
              <label htmlFor="court-next-date" className="mb-1 block text-xs font-medium text-slate-300">Next appearance date and time (Nairobi)</label>
              <input
                id="court-next-date"
                type="datetime-local"
                value={nextDate}
                onChange={(change) => setNextDate(change.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="court-outcome-text" className="mb-1 block text-xs font-medium text-slate-300">Court result and directions</label>
            <textarea
              id="court-outcome-text"
              rows={4}
              required
              maxLength={10_000}
              value={outcome}
              onChange={(change) => setOutcome(change.target.value)}
              placeholder="Record the result and exact follow-up directions from the court."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
            />
          </div>

          <div className="rounded-lg border border-slate-700 p-3">
            <label className="flex items-start gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={hasFilingDirection}
                onChange={(change) => setHasFilingDirection(change.target.checked)}
                className="mt-0.5"
              />
              The court issued a filing direction with an official deadline
            </label>
            {hasFilingDirection && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="court-official-deadline" className="mb-1 block text-xs text-slate-300">Official filing date and time (Nairobi)</label>
                  <input
                    id="court-official-deadline"
                    type="datetime-local"
                    required={hasFilingDirection}
                    value={officialDeadline}
                    onChange={(change) => setOfficialDeadline(change.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="court-deadline-title" className="mb-1 block text-xs text-slate-300">Required filing</label>
                  <input
                    id="court-deadline-title"
                    required={hasFilingDirection}
                    maxLength={300}
                    value={deadlineTitle}
                    onChange={(change) => setDeadlineTitle(change.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="court-preparation-task" className="mb-1 block text-xs text-slate-300">Preparation task title (optional)</label>
                  <input
                    id="court-preparation-task"
                    maxLength={300}
                    value={taskTitle}
                    onChange={(change) => setTaskTitle(change.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">The server creates the task for the court event’s assigned advocate and keeps the official date separate from its internal target.</p>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Gavel className="h-4 w-4" aria-hidden="true" />}
            {saving ? 'Saving outcome…' : 'Save court outcome'}
          </button>
        </form>
      )}

      {canRecord && pendingEvents.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
          <p className="text-sm font-medium text-slate-200">No unrecorded court diary entry is available.</p>
          <p className="mt-1 text-xs text-slate-400">Create or review a real court appearance in the calendar before recording its outcome.</p>
          <button
            type="button"
            onClick={() => setActiveWorkspace('calendar')}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Open court calendar
          </button>
        </div>
      )}

      {recordedEvents.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Recorded outcomes</h3>
          {recordedEvents.map((courtEvent) => (
            <article key={courtEvent.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
              <p className="text-xs font-medium text-slate-200">{eventDateLabel(courtEvent)} — {courtEvent.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">{courtEvent.courtOutcome}</p>
            </article>
          ))}
        </div>
      )}

      {!runtimeConfig.enableDemoMode && pendingEvents.length === 0 && courtEvents.length === 0 && canRecord && (
        <p className="text-[11px] text-slate-500">Only server-loaded court diary entries appear here.</p>
      )}
    </section>
  );
};
