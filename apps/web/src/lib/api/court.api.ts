import { apiClient } from './client';

export type CourtFilingStatus = 'READY_TO_FILE' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED';
export type ServiceRecordStatus = 'REQUESTED' | 'ATTEMPTED' | 'RETURNED' | 'SERVED' | 'FILED';

export interface CourtFilingDto {
  id: string;
  matterId: string;
  proceedingId: string | null;
  courtStation: string;
  division: string | null;
  caseType: string | null;
  plaintiff: string | null;
  defendants: unknown;
  courtAssessmentAmount: string | number | null;
  feeRequisitionApproved: boolean;
  documentId: string | null;
  documentVersionId: string | null;
  filingMethod: string | null;
  courtReceiptDocumentId: string | null;
  courtReceiptDocumentVersionId: string | null;
  rejectionDocumentId: string | null;
  rejectionDocumentVersionId: string | null;
  filingReference: string | null;
  courtCaseNumber: string | null;
  status: CourtFilingStatus;
  submittedAt: string | null;
  acceptedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAttemptDto {
  id: string;
  serviceRecordId: string;
  attemptNo: number;
  attemptedAt: string;
  outcome: string;
  serviceAddress: string | null;
  affidavitDocumentId: string | null;
  affidavitDocumentVersionId: string | null;
  substituteServiceOrderDocumentId: string | null;
  substituteServiceOrderDocumentVersionId: string | null;
  returnedService: boolean;
  failureReason: string | null;
  notes: string | null;
}

export interface ServiceRecordDto {
  id: string;
  matterId: string;
  proceedingId: string | null;
  documentId: string | null;
  documentVersionId: string | null;
  partyName: string;
  partyAddress: string | null;
  partyContact: string | null;
  processServerName: string | null;
  assignedDate: string | null;
  dueDate: string | null;
  serviceDate: string | null;
  serviceMethod: string | null;
  affidavitDocumentId: string | null;
  affidavitDocumentVersionId: string | null;
  affidavitFiledAt: string | null;
  affidavitFilingReference: string | null;
  affidavitStatus: string;
  substituteServiceOrderDocumentId: string | null;
  substituteServiceOrderDocumentVersionId: string | null;
  returnedService: boolean;
  nextAction: string | null;
  nextDeadlineId: string | null;
  status: ServiceRecordStatus;
  notes: string | null;
  attempts: ServiceAttemptDto[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionDto {
  id: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number | string;
  checksumSha256: string;
  status: string;
  createdAt: string;
  changeSummary?: string | null;
}

export interface MatterDocumentDto {
  id: string;
  matterId: string;
  title: string;
  category: string;
  documentType: string;
  currentVersionId: string | null;
  currentVersion: DocumentVersionDto | null;
  versions: DocumentVersionDto[];
}

export interface CreateCourtFilingDto {
  matterId: string;
  courtStation: string;
  division?: string;
  caseType?: string;
  documentId?: string;
  documentVersionId?: string;
  filingMethod?: string;
}

export interface CreateServiceRecordDto {
  matterId: string;
  documentId: string;
  documentVersionId: string;
  partyName: string;
  partyAddress?: string;
  processServerName?: string;
  assignedDate?: string;
  dueDate?: string;
  serviceMethod?: string;
}

export const courtApi = {
  filings: (matterId?: string) => apiClient.get<CourtFilingDto[]>('/court/filings', { params: { matterId } }),
  serviceRecords: (matterId?: string) => apiClient.get<ServiceRecordDto[]>('/court/service', { params: { matterId } }),
  documents: (matterId: string) => apiClient.get<MatterDocumentDto[]>('/documents', { params: { matterId } }),
  createFiling: (input: CreateCourtFilingDto) => apiClient.post<CourtFilingDto>('/court/filings', input),
  submitFiling: (id: string, filingReference: string, submittedAt: string) => apiClient.post<CourtFilingDto>(`/court/filings/${id}/transition`, { action: 'SUBMIT', filingReference, submittedAt }),
  acceptFiling: (id: string, courtReceiptDocumentId: string, courtReceiptDocumentVersionId: string, acceptedAt: string) => apiClient.post<CourtFilingDto>(`/court/filings/${id}/transition`, { action: 'ACCEPT', courtReceiptDocumentId, courtReceiptDocumentVersionId, acceptedAt }),
  rejectFiling: (id: string, reason: string, rejectionDocumentId: string, rejectionDocumentVersionId: string, rejectedAt: string) => apiClient.post<CourtFilingDto>(`/court/filings/${id}/transition`, { action: 'REJECT', reason, rejectionDocumentId, rejectionDocumentVersionId, rejectedAt }),
  createServiceRecord: (input: CreateServiceRecordDto) => apiClient.post<ServiceRecordDto>('/court/service', input),
  addServiceAttempt: (id: string, input: {
    idempotencyKey: string;
    attemptedAt: string;
    outcome: string;
    serviceAddress?: string;
    affidavitDocumentId?: string;
    affidavitDocumentVersionId?: string;
    returnedService: boolean;
    failureReason?: string;
    notes?: string;
    served: boolean;
  }) => apiClient.post<{ record: ServiceRecordDto; attempt: ServiceAttemptDto; replayed: boolean }>(`/court/service/${id}/attempts`, input),
  fileAffidavit: (id: string, input: { affidavitDocumentId: string; affidavitDocumentVersionId: string; filingReference: string; filedAt: string }) => apiClient.post<ServiceRecordDto>(`/court/service/${id}/affidavit-filed`, input),
};
