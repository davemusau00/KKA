import type {
  ConflictCheckRecord,
  ConflictMatch,
  IntakeKycRetainer,
  IntakeLead,
  IntakePartyInput,
  IntakeStatus,
} from '../../types';
import { apiClient } from './client';
import { mapMatterFromApi, type BackendMatter } from './matters.api';

export type IntakeDisposition =
  | 'NEW'
  | 'IN_REVIEW'
  | 'CONFLICT_CHECK_PENDING'
  | 'CONFLICT_CLEARED'
  | 'KYC_PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'CONVERTED';

export type PartyRole =
  | 'CLAIMANT'
  | 'DEFENDANT'
  | 'INSURER'
  | 'WITNESS'
  | 'NEXT_OF_KIN'
  | 'OTHER';

export interface BackendIntakeParty {
  id: string;
  role: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  idOrRegNumber?: string | null;
  insuranceCompany?: string | null;
  policyOrClaimNumber?: string | null;
  notes?: string | null;
}

export interface BackendConflictCheck {
  id: string;
  checkedByUserId: string;
  checkedAt: string;
  status: string;
  partiesSearched: string[];
  matchesFound: Array<{
    partyName?: string;
    matchedEntity?: string;
    matchedEntityId?: string;
    matterId?: string;
    matterRef?: string;
    role?: string;
    matchType?: string;
    severity?: string;
    display?: string;
  }>;
  clearanceNotes?: string | null;
  clearedByPartnerId?: string | null;
  clearedAt?: string | null;
}

export interface BackendKycRecord {
  id: string;
  idDocumentType: string;
  idNumber: string;
  idVerified: boolean;
  kycDocumentIds: string[];
  warrantToActSigned: boolean;
  retainerAgreementSigned: boolean;
  retainerAgreedAmount?: number | string | null;
  retainerDepositPaid: boolean;
  depositReceiptRef?: string | null;
  termsAccepted: boolean;
  partnerApproval: string;
  approvedByUserId?: string | null;
  approvedAt?: string | null;
  updatedAt?: string;
}

export interface BackendIntakeLead {
  id: string;
  firmId: string;
  intakeNumber?: string | null;
  disposition: string;
  source?: string | null;
  referrerName?: string | null;
  clientName: string;
  phone: string;
  email?: string | null;
  nationalId?: string | null;
  incidentDate?: string | null;
  incidentLocation?: string | null;
  briefDescription: string;
  practiceArea: string;
  assignedOwnerId?: string | null;
  matterType?: string | null;
  notes?: string | null;
  clientId?: string | null;
  convertedMatterId?: string | null;
  parties?: BackendIntakeParty[];
  conflictChecks?: BackendConflictCheck[];
  kycRecords?: BackendKycRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateIntakeLeadDto {
  clientName: string;
  phone: string;
  email?: string;
  nationalId?: string;
  practiceArea: string;
  incidentDate?: string;
  incidentLocation?: string;
  briefDescription: string;
  source?: string;
  referrerName?: string;
  matterType?: string;
  assignedOwnerId?: string;
  parties?: Array<Omit<BackendIntakeParty, 'id'>>;
}

export interface ConvertToMatterDto {
  supervisingUserId: string;
  originatingBranchId: string;
  responsibleBranchId: string;
  legalEntityId?: string;
  workflowVersionId?: string;
  stageOwnerId?: string;
  courtClerkId?: string;
  financeContactId?: string;
  initialAction?: string;
}

const dispositionToUi: Record<string, IntakeStatus> = {
  NEW: 'new',
  IN_REVIEW: 'under_review',
  CONFLICT_CHECK_PENDING: 'under_review',
  CONFLICT_CLEARED: 'conflict_cleared',
  KYC_PENDING: 'kyc_pending',
  ACCEPTED: 'accepted',
  REJECTED: 'declined',
  WITHDRAWN: 'declined',
  CONVERTED: 'converted',
};

const roleToUi: Record<string, IntakePartyInput['role']> = {
  CLAIMANT: 'plaintiff',
  PLAINTIFF: 'plaintiff',
  DEFENDANT: 'defendant',
  INSURER: 'insurer',
  WITNESS: 'witness',
  NEXT_OF_KIN: 'other',
  OTHER: 'other',
  OPPOSING_COUNSEL: 'opposing_counsel',
  EMPLOYER: 'employer',
};

function toConflictMatch(checkId: string, match: BackendConflictCheck['matchesFound'][number], index: number): ConflictMatch {
  const matchType = match.matchType?.toLowerCase() ?? 'name';
  const normalizedType: ConflictMatch['matchType'] = matchType.includes('id')
    ? 'id_number'
    : matchType.includes('phone')
      ? 'phone'
      : matchType.includes('vehicle')
        ? 'vehicle_reg'
        : match.role && ['defendant', 'insurer', 'advocate_opposing'].includes(match.role.toLowerCase())
          ? 'adverse_party'
          : 'exact_name';
  const severity = match.severity?.toUpperCase();
  return {
    id: `${checkId}-${index}`,
    partyName: match.partyName ?? '',
    matchedEntity: match.display ?? match.matchedEntity ?? '',
    matchedMatterId: match.matterId,
    matchedMatterRef: match.matterRef,
    matchedRole: match.role ?? match.matchedEntity ?? 'Existing record',
    matchType: normalizedType,
    severity: severity === 'HIGH' ? 'critical' : severity === 'MEDIUM' ? 'high' : 'low',
    details: `Matched ${match.matchType ?? 'name'} in ${match.matchedEntity ?? 'firm records'}.`,
  };
}

function mapConflict(check?: BackendConflictCheck): ConflictCheckRecord | undefined {
  if (!check) return undefined;
  const status: ConflictCheckRecord['status'] = check.status === 'CLEAR'
    ? 'clear'
    : check.status === 'OVERRIDDEN_APPROVED'
      ? 'overridden_approved'
      : check.status === 'CONFLICT_DETECTED'
        ? 'conflict_detected'
        : 'possible_match';
  return {
    id: check.id,
    checkedByUserId: check.checkedByUserId,
    checkedAt: check.checkedAt,
    status,
    partiesSearched: check.partiesSearched ?? [],
    matchesFound: (check.matchesFound ?? []).map((match, index) => toConflictMatch(check.id, match, index)),
    clearanceNotes: check.clearanceNotes ?? undefined,
    clearedByPartnerId: check.clearedByPartnerId ?? undefined,
    clearedAt: check.clearedAt ?? undefined,
  };
}

function mapKyc(record?: BackendKycRecord): IntakeKycRetainer | undefined {
  if (!record) return undefined;
  const amount = record.retainerAgreedAmount == null ? undefined : Number(record.retainerAgreedAmount);
  return {
    idDocumentType: record.idDocumentType,
    idNumber: record.idNumber,
    idVerified: record.idVerified,
    kycDocuments: record.kycDocumentIds ?? [],
    warrantToActSigned: record.warrantToActSigned,
    retainerAgreementSigned: record.retainerAgreementSigned,
    retainerAgreedAmount: amount !== undefined && Number.isFinite(amount) ? amount : undefined,
    retainerDepositPaid: record.retainerDepositPaid,
    depositReceiptRef: record.depositReceiptRef ?? undefined,
    termsAccepted: record.termsAccepted,
    partnerApproval: record.partnerApproval === 'APPROVED'
      ? 'approved'
      : ['REJECTED', 'DECLINED'].includes(record.partnerApproval)
        ? 'declined'
        : 'pending',
    approvedByUserId: record.approvedByUserId ?? undefined,
    approvedAt: record.approvedAt ?? undefined,
  };
}

export function normalizeIntake(raw: BackendIntakeLead): IntakeLead {
  const latestConflict = raw.conflictChecks?.[0];
  const latestKyc = raw.kycRecords?.reduce<BackendKycRecord | undefined>(
    (latest, record) => (!latest || record.updatedAt > latest.updatedAt ? record : latest),
    undefined,
  );
  return {
    id: raw.id,
    source: raw.source ?? '',
    referrerName: raw.referrerName ?? undefined,
    clientName: raw.clientName,
    phone: raw.phone,
    email: raw.email ?? undefined,
    nationalId: raw.nationalId ?? undefined,
    incidentDate: raw.incidentDate ?? undefined,
    incidentLocation: raw.incidentLocation ?? undefined,
    briefDescription: raw.briefDescription,
    practiceArea: raw.practiceArea,
    assignedIntakeOwnerId: raw.assignedOwnerId ?? undefined,
    disposition: dispositionToUi[raw.disposition] ?? 'under_review',
    notes: raw.notes ?? undefined,
    convertedMatterId: raw.convertedMatterId ?? undefined,
    convertedClientId: raw.clientId ?? undefined,
    potentialParties: (raw.parties ?? []).map((party) => ({
      id: party.id,
      name: party.name,
      role: roleToUi[party.role.toUpperCase()] ?? 'other',
      idOrRegNumber: party.idOrRegNumber ?? undefined,
      phone: party.phone ?? undefined,
      email: party.email ?? undefined,
      insuranceCompany: party.insuranceCompany ?? undefined,
      policyOrClaimNumber: party.policyOrClaimNumber ?? undefined,
      notes: party.notes ?? undefined,
    })),
    conflictCheck: mapConflict(latestConflict),
    kycRetainer: mapKyc(latestKyc),
    createdAt: raw.createdAt,
  };
}

function mapConflictResponse(check: BackendConflictCheck): ConflictCheckRecord {
  const mapped = mapConflict(check);
  if (!mapped) throw new Error('The server returned an empty conflict check');
  return mapped;
}

export const intakeApi = {
  list: (params?: { disposition?: IntakeDisposition }) =>
    apiClient.get<BackendIntakeLead[]>('/intake', { params }).then((rows) => rows.map(normalizeIntake)),

  get: (id: string) => apiClient.get<BackendIntakeLead>(`/intake/${id}`).then(normalizeIntake),

  create: (dto: CreateIntakeLeadDto) =>
    apiClient.post<BackendIntakeLead>('/intake', dto).then(normalizeIntake),

  update: (id: string, dto: Partial<CreateIntakeLeadDto>) =>
    apiClient.patch<BackendIntakeLead>(`/intake/${id}`, dto).then(normalizeIntake),

  addParty: (id: string, dto: Omit<BackendIntakeParty, 'id'>) =>
    apiClient.post<BackendIntakeParty>(`/intake/${id}/parties`, dto),

  runConflictSearch: (id: string) =>
    apiClient.post<BackendConflictCheck>(`/intake/${id}/conflict-search`).then(mapConflictResponse),

  overrideConflict: (id: string, notes: string) =>
    apiClient.post<BackendConflictCheck>(`/intake/${id}/conflict-clearance`, { notes }).then(mapConflictResponse),

  updateKyc: (id: string, kyc: IntakeKycRetainer) =>
    apiClient.post<BackendKycRecord>(`/intake/${id}/kyc`, {
      idDocumentType: kyc.idDocumentType,
      idNumber: kyc.idNumber,
      idVerified: kyc.idVerified,
      kycDocumentIds: kyc.kycDocuments,
      warrantToActSigned: kyc.warrantToActSigned,
      retainerAgreementSigned: kyc.retainerAgreementSigned,
      ...(kyc.retainerAgreedAmount === undefined ? {} : { retainerAgreedAmount: kyc.retainerAgreedAmount }),
      retainerDepositPaid: kyc.retainerDepositPaid,
      ...(kyc.depositReceiptRef ? { depositReceiptRef: kyc.depositReceiptRef } : {}),
      termsAccepted: kyc.termsAccepted,
    }),

  setKycApproval: (id: string, decision: 'APPROVED' | 'REJECTED' | 'PENDING', notes?: string) =>
    apiClient.post<BackendKycRecord>(`/intake/${id}/kyc/partner-approval`, { decision, notes }),

  decline: (id: string, reason: string) =>
    apiClient.post<BackendIntakeLead>(`/intake/${id}/decline`, { reason }).then(normalizeIntake),

  convertToMatter: (id: string, dto: ConvertToMatterDto) =>
    apiClient.post<BackendMatter>(`/intake/${id}/convert`, dto).then(mapMatterFromApi),
};

export function mapIntakePartyInput(party: IntakePartyInput): Omit<BackendIntakeParty, 'id'> {
  const role: PartyRole = party.role === 'plaintiff' ? 'CLAIMANT'
    : party.role === 'defendant' ? 'DEFENDANT'
      : party.role === 'insurer' ? 'INSURER'
        : party.role === 'witness' ? 'WITNESS'
          : 'OTHER';
  return {
    name: party.name,
    role,
    ...(party.idOrRegNumber ? { idOrRegNumber: party.idOrRegNumber } : {}),
    ...(party.phone ? { phone: party.phone } : {}),
    ...(party.email ? { email: party.email } : {}),
    ...(party.insuranceCompany ? { insuranceCompany: party.insuranceCompany } : {}),
    ...(party.policyOrClaimNumber ? { policyOrClaimNumber: party.policyOrClaimNumber } : {}),
    ...(party.notes ? { notes: party.notes } : {}),
  };
}
