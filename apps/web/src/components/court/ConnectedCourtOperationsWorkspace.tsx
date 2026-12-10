import React, {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  Clock3,
  FileCheck2,
  LoaderCircle,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  courtApi,
  CourtFilingDto,
  MatterDocumentDto,
  ServiceRecordDto,
} from '../../lib/api';
import { ApiError } from '../../lib/api/types';

function localDateTimeValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function versionKey(documentId: string, versionId: string) {
  return `${documentId}::${versionId}`;
}

function selectedVersion(
  value: string
): { documentId: string; versionId: string } | null {
  const separator = value.indexOf('::');
  if (separator < 1) return null;
  return {
    documentId: value.slice(0, separator),
    versionId: value.slice(separator + 2),
  };
}

function describeError(error: unknown) {
  if (ApiError.isApiError(error)) {
    if (error.status === 403)
      return 'Your account is not authorized for this court record action.';
    if (error.status === 409)
      return 'The record changed in another session. Refresh the queue and review its current status.';
    return error.message;
  }
  return error instanceof Error
    ? error.message
    : 'The court record could not be saved.';
}

function StatusBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
      {children}
    </span>
  );
}

function DocumentVersionSelect({
  documents,
  value,
  onChange,
  label,
  approvedOnly = false,
}: {
  documents: MatterDocumentDto[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  approvedOnly?: boolean;
}) {
  const options = documents.flatMap((document) =>
    document.versions
      .filter(
        (version) =>
          !approvedOnly ||
          ['APPROVED', 'SIGNED', 'FILED'].includes(version.status)
      )
      .map((version) => ({ document, version }))
  );

  return (
    <label className="block space-y-1.5 text-xs text-slate-300">
      <span>{label}</span>
      <select
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
      >
        <option value="">Choose a stored document version</option>
        {options.map(({ document, version }) => (
          <option key={version.id} value={versionKey(document.id, version.id)}>
            {document.title} · v{version.versionNumber} · {version.status}
          </option>
        ))}
      </select>
      {options.length === 0 && (
        <span className="block text-[11px] text-amber-300">
          {approvedOnly
            ? 'No approved or signed versions are available for this matter.'
            : 'No stored document versions are available for this matter.'}
        </span>
      )}
    </label>
  );
}

export const ConnectedCourtOperationsWorkspace: React.FC<{
  fixedMatterId?: string;
  section?: 'filing' | 'service';
}> = ({ fixedMatterId, section }) => {
  const { matters, hasUserPermission } = useApp();
  const canManageFilings = hasUserPermission('court.filing_manage');
  const canManageService = hasUserPermission('court.service_manage');
  const [filings, setFilings] = useState<CourtFilingDto[]>([]);
  const [serviceRecords, setServiceRecords] = useState<ServiceRecordDto[]>([]);
  const [documents, setDocuments] = useState<MatterDocumentDto[]>([]);
  const [matterId, setMatterId] = useState(fixedMatterId ?? '');
  const [documentsForMatterId, setDocumentsForMatterId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showFilingForm, setShowFilingForm] = useState(false);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [filingActionId, setFilingActionId] = useState<string | null>(null);
  const [serviceActionId, setServiceActionId] = useState<string | null>(null);
  const [affidavitActionId, setAffidavitActionId] = useState<string | null>(
    null
  );
  const attemptKey = useRef<string | null>(null);
  const [newFiling, setNewFiling] = useState({
    courtStation: '',
    division: '',
    filingMethod: 'MANUAL_CTS',
    documentVersion: '',
  });
  const [submission, setSubmission] = useState({
    filingReference: '',
    submittedAt: localDateTimeValue(),
  });
  const [registryDecision, setRegistryDecision] = useState({
    acceptanceVersion: '',
    rejectionVersion: '',
    reason: '',
    acceptedAt: localDateTimeValue(),
    rejectedAt: localDateTimeValue(),
  });
  const [newService, setNewService] = useState({
    documentVersion: '',
    partyName: '',
    partyAddress: '',
    processServerName: '',
    serviceMethod: 'Personal service',
    dueAt: '',
  });
  const [serviceAttempt, setServiceAttempt] = useState({
    attemptedAt: localDateTimeValue(),
    outcome: '',
    serviceAddress: '',
    failureReason: '',
    notes: '',
    served: false,
    affidavitVersion: '',
  });
  const [affidavitFiling, setAffidavitFiling] = useState({
    filingReference: '',
    filedAt: localDateTimeValue(),
  });

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [filingRows, serviceRows] = await Promise.all([
        courtApi.filings(fixedMatterId),
        courtApi.serviceRecords(fixedMatterId),
      ]);
      setFilings(filingRows);
      setServiceRecords(serviceRows);
    } catch (loadError) {
      setError(describeError(loadError));
    } finally {
      setLoading(false);
    }
  }, [fixedMatterId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (!matterId && matters.length > 0) setMatterId(matters[0].id);
  }, [matterId, matters]);

  useEffect(() => {
    if (!matterId) {
      setDocuments([]);
      setDocumentsForMatterId('');
      return;
    }
    let active = true;
    setLoadingDocuments(true);
    setDocumentError(null);
    courtApi
      .documents(matterId)
      .then((rows) => {
        if (!active) return;
        setDocuments(rows);
        setDocumentsForMatterId(matterId);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setDocuments([]);
          setDocumentsForMatterId(matterId);
          setDocumentError(describeError(loadError));
        }
      })
      .finally(() => {
        if (active) setLoadingDocuments(false);
      });
    return () => {
      active = false;
    };
  }, [matterId]);

  const matterById = useMemo(
    () => new Map(matters.map((matter) => [matter.id, matter])),
    [matters]
  );
  const docsReady = documentsForMatterId === matterId && !loadingDocuments;

  const withSave = async (
    action: () => Promise<void>,
    successMessage: string
  ) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      await refresh();
      setNotice(successMessage);
    } catch (saveError) {
      setError(describeError(saveError));
    } finally {
      setSaving(false);
    }
  };

  const createFiling = async (event: FormEvent) => {
    event.preventDefault();
    const evidence = selectedVersion(newFiling.documentVersion);
    if (!evidence || !matterId || !docsReady) return;
    await withSave(async () => {
      await courtApi.createFiling({
        matterId,
        courtStation: newFiling.courtStation,
        division: newFiling.division || undefined,
        filingMethod: newFiling.filingMethod,
        documentId: evidence.documentId,
        documentVersionId: evidence.versionId,
      });
      setShowFilingForm(false);
      setNewFiling({
        courtStation: '',
        division: '',
        filingMethod: 'MANUAL_CTS',
        documentVersion: '',
      });
    }, 'Prepared filing package saved on the server. No CTS submission was made by this workspace.');
  };

  const submitFiling = async (event: FormEvent, filing: CourtFilingDto) => {
    event.preventDefault();
    await withSave(async () => {
      await courtApi.submitFiling(
        filing.id,
        submission.filingReference.trim(),
        new Date(submission.submittedAt).toISOString()
      );
      setFilingActionId(null);
    }, 'Manual CTS submission evidence saved. The court portal was not contacted.');
  };

  const acceptFiling = async (event: FormEvent, filing: CourtFilingDto) => {
    event.preventDefault();
    const evidence = selectedVersion(registryDecision.acceptanceVersion);
    if (!evidence) return;
    await withSave(async () => {
      await courtApi.acceptFiling(
        filing.id,
        evidence.documentId,
        evidence.versionId,
        new Date(registryDecision.acceptedAt).toISOString()
      );
      setFilingActionId(null);
    }, 'Registry acceptance and its receipt document version were saved.');
  };

  const rejectFiling = async (event: FormEvent, filing: CourtFilingDto) => {
    event.preventDefault();
    const evidence = selectedVersion(registryDecision.rejectionVersion);
    if (!evidence) return;
    await withSave(async () => {
      await courtApi.rejectFiling(
        filing.id,
        registryDecision.reason.trim(),
        evidence.documentId,
        evidence.versionId,
        new Date(registryDecision.rejectedAt).toISOString()
      );
      setFilingActionId(null);
    }, 'Registry rejection and its evidence document version were saved.');
  };

  const createService = async (event: FormEvent) => {
    event.preventDefault();
    const process = selectedVersion(newService.documentVersion);
    if (!process || !matterId || !docsReady) return;
    await withSave(async () => {
      await courtApi.createServiceRecord({
        matterId,
        documentId: process.documentId,
        documentVersionId: process.versionId,
        partyName: newService.partyName.trim(),
        partyAddress: newService.partyAddress.trim() || undefined,
        processServerName: newService.processServerName.trim() || undefined,
        serviceMethod: newService.serviceMethod,
        dueDate: newService.dueAt
          ? new Date(newService.dueAt).toISOString()
          : undefined,
      });
      setShowServiceForm(false);
      setNewService({
        documentVersion: '',
        partyName: '',
        partyAddress: '',
        processServerName: '',
        serviceMethod: 'Personal service',
        dueAt: '',
      });
    }, 'Service requirement saved on the server.');
  };

  const recordAttempt = async (event: FormEvent, record: ServiceRecordDto) => {
    event.preventDefault();
    const affidavit = serviceAttempt.served
      ? selectedVersion(serviceAttempt.affidavitVersion)
      : null;
    if (serviceAttempt.served && !affidavit) {
      setError(
        'Choose the exact affidavit document version before recording service as effected.'
      );
      return;
    }
    attemptKey.current ??= crypto.randomUUID();
    const replayKey = attemptKey.current;
    await withSave(async () => {
      const result = await courtApi.addServiceAttempt(record.id, {
        idempotencyKey: replayKey,
        attemptedAt: new Date(serviceAttempt.attemptedAt).toISOString(),
        outcome: serviceAttempt.outcome.trim(),
        serviceAddress: serviceAttempt.serviceAddress.trim() || undefined,
        affidavitDocumentId: affidavit?.documentId,
        affidavitDocumentVersionId: affidavit?.versionId,
        returnedService: false,
        failureReason: serviceAttempt.failureReason.trim() || undefined,
        notes: serviceAttempt.notes.trim() || undefined,
        served: serviceAttempt.served,
      });
      attemptKey.current = null;
      setServiceActionId(null);
      setServiceAttempt({
        attemptedAt: localDateTimeValue(),
        outcome: '',
        serviceAddress: '',
        failureReason: '',
        notes: '',
        served: false,
        affidavitVersion: '',
      });
      if (result.replayed)
        setNotice(
          'The earlier service attempt was retrieved; no duplicate attempt was created.'
        );
    }, 'Service attempt and its evidence were saved.');
  };

  const fileAffidavit = async (event: FormEvent, record: ServiceRecordDto) => {
    event.preventDefault();
    if (!record.affidavitDocumentId || !record.affidavitDocumentVersionId) {
      setError(
        'This service record has no exact affidavit version to file. Record that evidence first.'
      );
      return;
    }
    await withSave(async () => {
      await courtApi.fileAffidavit(record.id, {
        affidavitDocumentId: record.affidavitDocumentId!,
        affidavitDocumentVersionId: record.affidavitDocumentVersionId!,
        filingReference: affidavitFiling.filingReference.trim(),
        filedAt: new Date(affidavitFiling.filedAt).toISOString(),
      });
      setAffidavitActionId(null);
    }, 'Affidavit filing reference saved against the recorded evidence version.');
  };

  const availableMatter = Boolean(matterId && matterById.has(matterId));
  const availableDocuments = docsReady && documents.length > 0;

  return (
    <div className="text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-blue-300">
              <Scale className="h-4 w-4" /> Court operations · manual record
              mode
            </div>
            <h1 className="mt-1 text-xl font-semibold">
              Filing and service evidence
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-400">
              Record actions completed outside FirmOS and attach the stored
              document version that supports each status. This workspace does
              not submit to CTS or contact process servers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading || saving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{' '}
            Refresh records
          </button>
        </header>

        {(error || notice) && (
          <div
            role={error ? 'alert' : 'status'}
            className={`rounded-lg border p-3 text-sm ${error ? 'border-rose-800 bg-rose-950/40 text-rose-200' : 'border-emerald-800 bg-emerald-950/30 text-emerald-200'}`}
          >
            {error || notice}
          </div>
        )}

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          {!fixedMatterId && (
            <label className="block max-w-xl space-y-1.5 text-sm text-slate-300">
              <span>Current matter for new records and evidence selection</span>
              <select
                aria-label="Current matter for court records"
                value={matterId}
                disabled={saving || showFilingForm || showServiceForm}
                onChange={(event) => setMatterId(event.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
              >
                <option value="">Select a matter</option>
                {matters.map((matter) => (
                  <option key={matter.id} value={matter.id}>
                    {matter.internalReference} · {matter.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {loadingDocuments && (
            <p
              role="status"
              className="mt-2 inline-flex items-center gap-2 text-xs text-slate-400"
            >
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Loading
              authorized document versions…
            </p>
          )}
          {documentError && (
            <p role="alert" className="mt-2 text-xs text-rose-300">
              Document list: {documentError}
            </p>
          )}
          {!loadingDocuments &&
            !documentError &&
            matterId &&
            !availableDocuments && (
              <p className="mt-2 text-xs text-amber-300">
                No stored documents are available for this matter. Upload and
                review the required evidence through Documents before recording
                a filing or service action.
              </p>
            )}
        </section>

        {section !== 'service' && (
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Filing packages</h2>
                <p className="text-xs text-slate-400">
                  Accepted and rejected statuses require the exact stored
                  registry evidence version.
                </p>
              </div>
              {canManageFilings && (
                <button
                  type="button"
                  onClick={() => setShowFilingForm((shown) => !shown)}
                  disabled={!availableMatter || !availableDocuments || saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> Prepare filing package
                </button>
              )}
            </div>
            {showFilingForm && canManageFilings && (
              <form
                onSubmit={createFiling}
                className="grid gap-3 rounded-lg border border-slate-700 bg-slate-950 p-3 md:grid-cols-2"
              >
                <label className="space-y-1 text-xs text-slate-300">
                  <span>Court station</span>
                  <input
                    required
                    minLength={2}
                    value={newFiling.courtStation}
                    onChange={(event) =>
                      setNewFiling({
                        ...newFiling,
                        courtStation: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-300">
                  <span>Division (optional)</span>
                  <input
                    value={newFiling.division}
                    onChange={(event) =>
                      setNewFiling({
                        ...newFiling,
                        division: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-300">
                  <span>Filing method</span>
                  <select
                    value={newFiling.filingMethod}
                    onChange={(event) =>
                      setNewFiling({
                        ...newFiling,
                        filingMethod: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  >
                    <option value="MANUAL_CTS">Manual CTS record</option>
                    <option value="MANUAL_REGISTRY">
                      Manual registry record
                    </option>
                  </select>
                </label>
                <DocumentVersionSelect
                  documents={documents}
                  value={newFiling.documentVersion}
                  onChange={(value) =>
                    setNewFiling({ ...newFiling, documentVersion: value })
                  }
                  label="Approved filing document version"
                  approvedOnly
                />
                <div className="flex gap-2 md:col-span-2">
                  <button
                    disabled={saving || !availableMatter}
                    className="rounded bg-blue-700 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    Save prepared package
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFilingForm(false)}
                    className="rounded border border-slate-700 px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
            {loading ? (
              <p role="status" className="py-5 text-sm text-slate-400">
                Loading filing records…
              </p>
            ) : filings.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">
                No server filing packages are recorded.
              </p>
            ) : (
              <div className="space-y-3">
                {filings.map((filing) => {
                  const matter = matterById.get(filing.matterId);
                  const sourceDocument = documents.find(
                    (document) => document.id === filing.documentId
                  );
                  return (
                    <article
                      key={filing.id}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge>
                              {filing.status === 'READY_TO_FILE'
                                ? 'Prepared'
                                : filing.status}
                            </StatusBadge>
                            <strong className="font-mono text-amber-300">
                              {matter?.internalReference || filing.matterId}
                            </strong>
                          </div>
                          <p className="text-sm text-slate-200">
                            {filing.courtStation}
                            {filing.division ? ` · ${filing.division}` : ''}
                          </p>
                          <p className="text-xs text-slate-400">
                            Filing version:{' '}
                            {sourceDocument?.title ||
                              filing.documentId ||
                              'Not attached'}
                            {filing.documentVersionId
                              ? ` · ${sourceDocument?.versions.find((version) => version.id === filing.documentVersionId)?.originalFilename || filing.documentVersionId}`
                              : ''}
                          </p>
                          {filing.filingReference && (
                            <p className="text-xs text-slate-300">
                              Recorded reference:{' '}
                              <span className="font-mono">
                                {filing.filingReference}
                              </span>
                            </p>
                          )}
                          {filing.status === 'ACCEPTED' && (
                            <p className="text-xs text-slate-400">
                              Receipt version:{' '}
                              {filing.courtReceiptDocumentVersionId ||
                                'Missing on historical record'}
                            </p>
                          )}
                          {filing.status === 'REJECTED' && (
                            <p className="text-xs text-slate-400">
                              Registry rejection version:{' '}
                              {filing.rejectionDocumentVersionId ||
                                'Missing on historical record'}
                            </p>
                          )}
                          {filing.rejectionReason && (
                            <p className="text-xs text-rose-300">
                              Registry reason: {filing.rejectionReason}
                            </p>
                          )}
                        </div>
                        {canManageFilings &&
                          filing.status !== 'ACCEPTED' &&
                          filing.status !== 'REJECTED' && (
                            <button
                              type="button"
                              disabled={
                                saving || showFilingForm || showServiceForm
                              }
                              onClick={() => {
                                setMatterId(filing.matterId);
                                setFilingActionId(
                                  filing.id === filingActionId
                                    ? null
                                    : filing.id
                                );
                                setSubmission({
                                  filingReference: filing.filingReference || '',
                                  submittedAt: localDateTimeValue(),
                                });
                                setRegistryDecision({
                                  acceptanceVersion: '',
                                  rejectionVersion: '',
                                  reason: '',
                                  acceptedAt: localDateTimeValue(),
                                  rejectedAt: localDateTimeValue(),
                                });
                              }}
                              className="rounded border border-slate-700 px-3 py-2 text-xs hover:bg-slate-900"
                            >
                              Record evidence
                            </button>
                          )}
                      </div>
                      {filingActionId === filing.id &&
                        canManageFilings &&
                        matterId === filing.matterId &&
                        docsReady && (
                          <div className="mt-3 grid gap-3 border-t border-slate-800 pt-3 md:grid-cols-2">
                            {filing.status === 'READY_TO_FILE' && (
                              <form
                                onSubmit={(event) =>
                                  void submitFiling(event, filing)
                                }
                                className="space-y-3 rounded-lg bg-slate-900 p-3"
                              >
                                <h3 className="text-sm font-semibold">
                                  Record completed manual submission
                                </h3>
                                <label className="block space-y-1 text-xs">
                                  <span>Actual CTS/registry reference</span>
                                  <input
                                    required
                                    minLength={2}
                                    value={submission.filingReference}
                                    onChange={(event) =>
                                      setSubmission({
                                        ...submission,
                                        filingReference: event.target.value,
                                      })
                                    }
                                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
                                  />
                                </label>
                                <label className="block space-y-1 text-xs">
                                  <span>Submission time</span>
                                  <input
                                    required
                                    type="datetime-local"
                                    value={submission.submittedAt}
                                    onChange={(event) =>
                                      setSubmission({
                                        ...submission,
                                        submittedAt: event.target.value,
                                      })
                                    }
                                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
                                  />
                                </label>
                                <button
                                  disabled={saving}
                                  className="inline-flex items-center gap-2 rounded bg-blue-700 px-3 py-2 text-xs disabled:opacity-50"
                                >
                                  <Send className="h-3.5 w-3.5" /> Save
                                  submission evidence
                                </button>
                              </form>
                            )}
                            {filing.status === 'SUBMITTED' && (
                              <>
                                <form
                                  onSubmit={(event) =>
                                    void acceptFiling(event, filing)
                                  }
                                  className="space-y-3 rounded-lg bg-slate-900 p-3"
                                >
                                  <h3 className="text-sm font-semibold">
                                    Record registry acceptance
                                  </h3>
                                  <DocumentVersionSelect
                                    documents={documents}
                                    value={registryDecision.acceptanceVersion}
                                    onChange={(value) =>
                                      setRegistryDecision({
                                        ...registryDecision,
                                        acceptanceVersion: value,
                                      })
                                    }
                                    label="Court receipt document version"
                                  />
                                  <label className="block space-y-1 text-xs">
                                    <span>Acceptance time</span>
                                    <input
                                      required
                                      type="datetime-local"
                                      value={registryDecision.acceptedAt}
                                      onChange={(event) =>
                                        setRegistryDecision({
                                          ...registryDecision,
                                          acceptedAt: event.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
                                    />
                                  </label>
                                  <button
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 rounded bg-emerald-800 px-3 py-2 text-xs disabled:opacity-50"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" /> Save
                                    acceptance evidence
                                  </button>
                                </form>
                                <form
                                  onSubmit={(event) =>
                                    void rejectFiling(event, filing)
                                  }
                                  className="space-y-3 rounded-lg bg-slate-900 p-3"
                                >
                                  <h3 className="text-sm font-semibold">
                                    Record registry rejection
                                  </h3>
                                  <DocumentVersionSelect
                                    documents={documents}
                                    value={registryDecision.rejectionVersion}
                                    onChange={(value) =>
                                      setRegistryDecision({
                                        ...registryDecision,
                                        rejectionVersion: value,
                                      })
                                    }
                                    label="Registry rejection evidence version"
                                  />
                                  <label className="block space-y-1 text-xs">
                                    <span>Reason recorded by the registry</span>
                                    <textarea
                                      required
                                      minLength={2}
                                      maxLength={3000}
                                      value={registryDecision.reason}
                                      onChange={(event) =>
                                        setRegistryDecision({
                                          ...registryDecision,
                                          reason: event.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
                                    />
                                  </label>
                                  <label className="block space-y-1 text-xs">
                                    <span>Rejection time</span>
                                    <input
                                      required
                                      type="datetime-local"
                                      value={registryDecision.rejectedAt}
                                      onChange={(event) =>
                                        setRegistryDecision({
                                          ...registryDecision,
                                          rejectedAt: event.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2"
                                    />
                                  </label>
                                  <button
                                    disabled={saving}
                                    className="rounded bg-rose-900 px-3 py-2 text-xs disabled:opacity-50"
                                  >
                                    Save rejection evidence
                                  </button>
                                </form>
                              </>
                            )}
                          </div>
                        )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {section !== 'filing' && (
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">
                  Service requirements and attempts
                </h2>
                <p className="text-xs text-slate-400">
                  A service attempt does not mark service complete without an
                  affidavit version.
                </p>
              </div>
              {canManageService && (
                <button
                  type="button"
                  onClick={() => setShowServiceForm((shown) => !shown)}
                  disabled={!availableMatter || !availableDocuments || saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-purple-800 px-3 py-2 text-xs font-semibold hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> Add service requirement
                </button>
              )}
            </div>
            {showServiceForm && canManageService && (
              <form
                onSubmit={createService}
                className="grid gap-3 rounded-lg border border-slate-700 bg-slate-950 p-3 md:grid-cols-2"
              >
                <DocumentVersionSelect
                  documents={documents}
                  value={newService.documentVersion}
                  onChange={(value) =>
                    setNewService({ ...newService, documentVersion: value })
                  }
                  label="Approved summons/process document version"
                  approvedOnly
                />
                <label className="space-y-1 text-xs">
                  <span>Party to serve</span>
                  <input
                    required
                    minLength={2}
                    value={newService.partyName}
                    onChange={(event) =>
                      setNewService({
                        ...newService,
                        partyName: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span>Service address</span>
                  <input
                    value={newService.partyAddress}
                    onChange={(event) =>
                      setNewService({
                        ...newService,
                        partyAddress: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span>Process server or responsible agent</span>
                  <input
                    value={newService.processServerName}
                    onChange={(event) =>
                      setNewService({
                        ...newService,
                        processServerName: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span>Service method</span>
                  <input
                    required
                    minLength={2}
                    value={newService.serviceMethod}
                    onChange={(event) =>
                      setNewService({
                        ...newService,
                        serviceMethod: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span>Service due time (optional)</span>
                  <input
                    type="datetime-local"
                    value={newService.dueAt}
                    onChange={(event) =>
                      setNewService({
                        ...newService,
                        dueAt: event.target.value,
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                  />
                </label>
                <div className="flex gap-2 md:col-span-2">
                  <button
                    disabled={saving || !availableMatter}
                    className="rounded bg-purple-800 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    Save service requirement
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowServiceForm(false)}
                    className="rounded border border-slate-700 px-3 py-2 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
            {loading ? (
              <p role="status" className="py-5 text-sm text-slate-400">
                Loading service records…
              </p>
            ) : serviceRecords.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">
                No server service records are recorded.
              </p>
            ) : (
              <div className="space-y-3">
                {serviceRecords.map((record) => {
                  const matter = matterById.get(record.matterId);
                  return (
                    <article
                      key={record.id}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge>{record.status}</StatusBadge>
                            <strong className="font-mono text-amber-300">
                              {matter?.internalReference || record.matterId}
                            </strong>
                          </div>
                          <p className="text-sm font-semibold">
                            {record.partyName}
                          </p>
                          <p className="text-xs text-slate-400">
                            {record.serviceMethod || 'Method not recorded'} ·{' '}
                            {record.processServerName ||
                              'No process server recorded'}
                            {record.dueDate
                              ? ` · Due ${new Date(record.dueDate).toLocaleString()}`
                              : ''}
                          </p>
                          <p className="text-xs text-slate-400">
                            Summons version: {record.documentId || 'missing'} ·{' '}
                            {record.documentVersionId || 'missing'}
                          </p>
                          {['SERVED', 'FILED'].includes(record.status) && (
                            <p className="text-xs text-slate-400">
                              Affidavit version:{' '}
                              {record.affidavitDocumentVersionId ||
                                'Missing on historical record'}
                            </p>
                          )}
                          {record.affidavitFilingReference && (
                            <p className="text-xs text-emerald-300">
                              Affidavit filing reference:{' '}
                              {record.affidavitFilingReference}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {canManageService &&
                            !['SERVED', 'FILED'].includes(record.status) && (
                              <button
                                type="button"
                                disabled={
                                  saving || showFilingForm || showServiceForm
                                }
                                onClick={() => {
                                  setMatterId(record.matterId);
                                  setServiceActionId(
                                    serviceActionId === record.id
                                      ? null
                                      : record.id
                                  );
                                  setServiceAttempt({
                                    attemptedAt: localDateTimeValue(),
                                    outcome: '',
                                    serviceAddress: record.partyAddress || '',
                                    failureReason: '',
                                    notes: '',
                                    served: false,
                                    affidavitVersion: '',
                                  });
                                  attemptKey.current = crypto.randomUUID();
                                }}
                                className="rounded border border-slate-700 px-3 py-2 text-xs hover:bg-slate-900"
                              >
                                Record attempt
                              </button>
                            )}
                          {canManageService &&
                            record.status === 'SERVED' &&
                            record.affidavitDocumentVersionId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAffidavitActionId(
                                    affidavitActionId === record.id
                                      ? null
                                      : record.id
                                  );
                                  setAffidavitFiling({
                                    filingReference: '',
                                    filedAt: localDateTimeValue(),
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 rounded bg-teal-900 px-3 py-2 text-xs hover:bg-teal-800"
                              >
                                <FileCheck2 className="h-3.5 w-3.5" /> Record
                                affidavit filing
                              </button>
                            )}
                        </div>
                      </div>
                      {serviceActionId === record.id &&
                        canManageService &&
                        matterId === record.matterId &&
                        docsReady && (
                          <form
                            onSubmit={(event) =>
                              void recordAttempt(event, record)
                            }
                            className="mt-3 grid gap-3 border-t border-slate-800 pt-3 md:grid-cols-2"
                          >
                            <label className="space-y-1 text-xs">
                              <span>Attempt date and time</span>
                              <input
                                type="datetime-local"
                                required
                                value={serviceAttempt.attemptedAt}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    attemptedAt: event.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                              />
                            </label>
                            <label className="space-y-1 text-xs">
                              <span>Attempt outcome</span>
                              <input
                                required
                                minLength={2}
                                value={serviceAttempt.outcome}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    outcome: event.target.value,
                                  })
                                }
                                placeholder="Record what happened"
                                className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                              />
                            </label>
                            <label className="space-y-1 text-xs">
                              <span>Address visited</span>
                              <input
                                value={serviceAttempt.serviceAddress}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    serviceAddress: event.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                              />
                            </label>
                            <label className="space-y-1 text-xs">
                              <span>Failure reason (if applicable)</span>
                              <input
                                value={serviceAttempt.failureReason}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    failureReason: event.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                              />
                            </label>
                            <label className="flex items-center gap-2 text-xs md:col-span-2">
                              <input
                                type="checkbox"
                                checked={serviceAttempt.served}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    served: event.target.checked,
                                    affidavitVersion: '',
                                  })
                                }
                              />
                              Service was effected and the affidavit version
                              below is attached
                            </label>
                            {serviceAttempt.served && (
                              <div className="md:col-span-2">
                                <DocumentVersionSelect
                                  documents={documents}
                                  value={serviceAttempt.affidavitVersion}
                                  onChange={(value) =>
                                    setServiceAttempt({
                                      ...serviceAttempt,
                                      affidavitVersion: value,
                                    })
                                  }
                                  label="Affidavit of service version"
                                />
                              </div>
                            )}
                            <label className="space-y-1 text-xs md:col-span-2">
                              <span>Additional attempt notes</span>
                              <textarea
                                value={serviceAttempt.notes}
                                onChange={(event) =>
                                  setServiceAttempt({
                                    ...serviceAttempt,
                                    notes: event.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                              />
                            </label>
                            <button
                              disabled={saving}
                              className="w-fit rounded bg-blue-700 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                            >
                              Save service attempt
                            </button>
                          </form>
                        )}
                      {affidavitActionId === record.id && canManageService && (
                        <form
                          onSubmit={(event) =>
                            void fileAffidavit(event, record)
                          }
                          className="mt-3 grid gap-3 border-t border-slate-800 pt-3 md:grid-cols-2"
                        >
                          <p className="text-xs text-slate-300 md:col-span-2">
                            This records filing of the same affidavit version
                            attached to the service attempt. No CTS submission
                            is made here.
                          </p>
                          <label className="space-y-1 text-xs">
                            <span>Actual CTS/registry filing reference</span>
                            <input
                              required
                              minLength={2}
                              value={affidavitFiling.filingReference}
                              onChange={(event) =>
                                setAffidavitFiling({
                                  ...affidavitFiling,
                                  filingReference: event.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span>Filed at</span>
                            <input
                              type="datetime-local"
                              required
                              value={affidavitFiling.filedAt}
                              onChange={(event) =>
                                setAffidavitFiling({
                                  ...affidavitFiling,
                                  filedAt: event.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                            />
                          </label>
                          <button
                            disabled={saving}
                            className="w-fit rounded bg-teal-900 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                          >
                            Save affidavit filing evidence
                          </button>
                        </form>
                      )}
                      <div className="mt-3 border-t border-slate-800 pt-2">
                        <p className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500">
                          <Clock3 className="h-3 w-3" />
                          Attempt history
                        </p>
                        {record.attempts.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No service attempt has been recorded.
                          </p>
                        ) : (
                          <ol className="space-y-1">
                            {record.attempts.map((attempt) => (
                              <li
                                key={attempt.id}
                                className="text-xs text-slate-300"
                              >
                                #{attempt.attemptNo} ·{' '}
                                {new Date(attempt.attemptedAt).toLocaleString()}{' '}
                                · {attempt.outcome}
                                {attempt.affidavitDocumentVersionId
                                  ? ' · affidavit version attached'
                                  : ''}
                                {attempt.notes ? ` · ${attempt.notes}` : ''}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <footer className="flex items-start gap-2 rounded-lg border border-amber-900/70 bg-amber-950/20 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Pre-trial compliance has no server-backed checklist/evidence model
            yet. Do not certify readiness from the demo checklist. Record court
            directions and deadlines through the court diary and task workflows;
            the pre-trial checklist remains unavailable for production status
            claims.
          </p>
        </footer>
      </div>
    </div>
  );
};
