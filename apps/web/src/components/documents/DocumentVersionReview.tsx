import { useEffect, useState, type FormEvent } from 'react';
import type { DocumentReviewDecision, DocumentReviewRecord, DocumentReviewer } from '@contracts/document-workflows';
import type { CurrentAuthUser } from '../../lib/api/auth.api';
import { apiClient } from '../../lib/api/client';

const decisions: Record<DocumentReviewDecision, string> = {
  APPROVED: 'Approved',
  CHANGES_REQUESTED: 'Changes requested',
  REJECTED: 'Rejected',
};

interface Props {
  documentId: string;
  version: { id: string; versionNumber: number; status: string; reviews?: DocumentReviewRecord[] };
  user: CurrentAuthUser;
  disabled: boolean;
  onSave: (save: () => Promise<unknown>, success: string) => Promise<void>;
}

export function DocumentVersionReview({ documentId, version, user, disabled, onSave }: Props) {
  const [reviewers, setReviewers] = useState<DocumentReviewer[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [reviewerId, setReviewerId] = useState('');
  const [comment, setComment] = useState('');
  const [decision, setDecision] = useState<DocumentReviewDecision>('APPROVED');
  const requestPath = `/documents/${encodeURIComponent(documentId)}`;
  const canSubmit = version.status === 'DRAFT' && user.permissions.includes('document.review_submit');
  const pending = version.reviews?.find(review => !review.decidedAt && review.reviewerId === user.id);
  const canDecide = version.status === 'IN_REVIEW' && pending && user.permissions.includes('document.approve');

  useEffect(() => {
    if (!canSubmit) return;
    const controller = new AbortController();
    setReviewers(null);
    setLoadError('');
    apiClient.get<DocumentReviewer[]>(`${requestPath}/versions/${encodeURIComponent(version.id)}/reviewers`, { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setReviewers(rows); })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error.message); });
    return () => controller.abort();
  }, [canSubmit, refresh, requestPath, version.id]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit && reviewers?.some(reviewer => reviewer.id === reviewerId)) {
      void onSave(
        () => apiClient.post(`${requestPath}/review`, { versionId: version.id, reviewerId, comment: comment.trim() || undefined }),
        'Version submitted for review.',
      );
    } else if (canDecide && (decision === 'APPROVED' || comment.trim())) {
      void onSave(
        () => apiClient.post(`${requestPath}/review-decision`, { versionId: version.id, reviewId: pending.id, decision, comment: comment.trim() || undefined }),
        'Version review decision saved.',
      );
    }
  }

  return <section className="admin-card space-y-3" aria-label="Version review">
    <h3 className="font-semibold">Review version {version.versionNumber}</h3>
    {version.reviews?.map(review => <div key={review.id} className="border-b border-slate-500/20 pb-2">
      <p>{review.decision ? decisions[review.decision] : review.reviewerId === user.id ? 'Assigned to you' : 'Awaiting assigned reviewer'}</p>
      {review.comment && <p className="whitespace-pre-wrap break-words text-sm">{review.comment}</p>}
    </div>)}
    {version.status === 'IN_REVIEW' && !version.reviews?.length && <p>Review assignment unavailable. Contact a firm administrator.</p>}
    {canSubmit && loadError && <div className="space-y-2">
      <p role="alert">Could not load eligible reviewers. {loadError}</p>
      <button type="button" className="admin-btn-secondary" onClick={() => setRefresh(value => value + 1)}>Retry reviewer lookup</button>
    </div>}
    {canSubmit && !loadError && !reviewers && <p role="status">Loading eligible reviewers…</p>}
    {canSubmit && reviewers?.length === 0 && <p>No eligible reviewer has access to this version. Contact a firm administrator.</p>}
    {((canSubmit && Boolean(reviewers?.length)) || canDecide) && <form className="space-y-3" onSubmit={submit}>
      {canSubmit && <label className="block">Reviewer
        <select className="admin-input" value={reviewerId} onChange={event => setReviewerId(event.target.value)} required disabled={disabled}>
          <option value="">Choose eligible reviewer</option>
          {reviewers?.map(reviewer => <option key={reviewer.id} value={reviewer.id}>{reviewer.fullName}</option>)}
        </select>
      </label>}
      {canDecide && <label className="block">Review decision
        <select className="admin-input" value={decision} onChange={event => setDecision(event.target.value as DocumentReviewDecision)} disabled={disabled}>
          <option value="APPROVED">Approve</option>
          <option value="CHANGES_REQUESTED">Request changes</option>
          <option value="REJECTED">Reject</option>
        </select>
      </label>}
      <label className="block">{canDecide && decision !== 'APPROVED' ? 'Reason for decision' : 'Review note (optional)'}
        <textarea className="admin-input" value={comment} onChange={event => setComment(event.target.value)}
          maxLength={3000} disabled={disabled} required={Boolean(canDecide && decision !== 'APPROVED')} />
      </label>
      <button className="admin-btn-primary" disabled={disabled || (canSubmit ? !reviewers?.some(row => row.id === reviewerId) : decision !== 'APPROVED' && !comment.trim())}>
        {canSubmit ? 'Submit version for review' : 'Save review decision'}
      </button>
    </form>}
    {!canSubmit && !canDecide && !version.reviews?.length && version.status === 'DRAFT' && <p>Draft version.</p>}
  </section>;
}
