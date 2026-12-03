import type { Matter, StageHandoff, WorkflowStageConfig } from '../../types';
import { apiClient } from './client';

export interface BackendMatter {
  id: string;
  internalReference: string;
  title: string;
  clientId: string;
  practiceArea: string;
  matterType: string;
  workflowVersionId?: string | null;
  originatingBranchId: string;
  responsibleBranchId: string;
  supervisingUserId: string;
  currentStageOwnerId?: string | null;
  courtClerkId?: string | null;
  financeContactId?: string | null;
  currentStageId: number;
  openedAt: string;
  status: string;
  priority: string;
  summary?: string | null;
  nextAction?: string | null;
  closedAt?: string | null;
  closureReason?: string | null;
  lastActivityAt: string;
  assignments?: Array<{ userId?: string | null }>;
  proceedings?: Array<{ id: string }>;
  createdAt?: string;
  updatedAt?: string;
  workflowVersion?: {
    template?: { name?: string; practiceArea?: string };
    stages?: Array<{
      stageNumber: number;
      code: string;
      name: string;
      description?: string | null;
      targetDurationDays: number;
      responsibleRoleKeys?: string[];
      requiresApproval?: boolean;
      approvalRoleKey?: string | null;
      requiredTaskTitles?: string[];
      requiredDocumentTypes?: string[];
      checklistItems?: string[];
      autoCreateTasks?: unknown;
    }>;
  } | null;
}

export interface BackendStageHandoff {
  id: string;
  matterId: string;
  fromStageNumber: number;
  toStageNumber: number;
  fromUserId: string;
  toUserId: string;
  handoffNotes: string;
  criticalNextAction?: string | null;
  supervisorSignOffJson?: unknown;
  acknowledgedAt?: string | null;
  acknowledgedByUserId?: string | null;
  createdAt: string;
  items?: Array<{ text: string; completed: boolean }>;
}

export interface MatterStageGate {
  canAdvance: boolean;
  blockers: Array<{ type: string; message: string; ids?: string[] }>;
  warnings: string[];
  currentStage?: { stageNumber: number; code: string; name: string } | null;
  targetStage?: { stageNumber: number; code: string; name: string };
}

export function mapMatterFromApi(raw: BackendMatter): Matter {
  const assignedUserIds = new Set<string>([
    raw.supervisingUserId,
    ...(raw.currentStageOwnerId ? [raw.currentStageOwnerId] : []),
    ...(raw.courtClerkId ? [raw.courtClerkId] : []),
    ...(raw.financeContactId ? [raw.financeContactId] : []),
    ...(raw.assignments ?? []).flatMap((assignment) => assignment.userId ? [assignment.userId] : []),
  ]);
  const workflowStages: WorkflowStageConfig[] | undefined = raw.workflowVersion?.stages?.map((stage) => ({
    id: stage.stageNumber,
    name: stage.name,
    description: stage.description ?? '',
    targetDurationDays: stage.targetDurationDays,
    responsibleRoles: stage.responsibleRoleKeys as WorkflowStageConfig['responsibleRoles'],
    requiredTasks: stage.requiredTaskTitles ?? [],
    requiredDocuments: stage.requiredDocumentTypes ?? [],
    requiredDocumentTypes: stage.requiredDocumentTypes ?? [],
    checklistItems: stage.checklistItems ?? [],
    requiresApproval: stage.requiresApproval,
    approvalRole: stage.approvalRoleKey as WorkflowStageConfig['approvalRole'],
    autoCreateTasks: Array.isArray(stage.autoCreateTasks) ? stage.autoCreateTasks as WorkflowStageConfig['autoCreateTasks'] : [],
  }));
  return {
    id: raw.id,
    internalReference: raw.internalReference,
    title: raw.title,
    clientId: raw.clientId,
    practiceArea: raw.practiceArea as Matter['practiceArea'],
    matterType: raw.matterType,
    workflowTemplateId: raw.workflowVersionId ?? '',
    originatingBranchId: raw.originatingBranchId,
    responsibleBranchId: raw.responsibleBranchId,
    supervisingUserId: raw.supervisingUserId,
    currentStageOwnerId: raw.currentStageOwnerId ?? undefined,
    courtClerkId: raw.courtClerkId ?? undefined,
    financeContactId: raw.financeContactId ?? undefined,
    currentStageId: raw.currentStageId,
    workflowStages,
    openedAt: raw.openedAt,
    status: raw.status.toLowerCase() as Matter['status'],
    priority: raw.priority.toLowerCase() as Matter['priority'],
    summary: raw.summary ?? '',
    nextAction: raw.nextAction ?? '',
    closedAt: raw.closedAt ?? undefined,
    closureReason: raw.closureReason ?? undefined,
    courtProceedingIds: (raw.proceedings ?? []).map((proceeding) => proceeding.id),
    assignedUserIds: [...assignedUserIds],
    lastActivityAt: raw.lastActivityAt,
    updatedAt: raw.updatedAt,
  };
}

export function mapHandoffFromApi(raw: BackendStageHandoff): StageHandoff {
  const signOff = raw.supervisorSignOffJson && typeof raw.supervisorSignOffJson === 'object'
    ? raw.supervisorSignOffJson as { actorUserId?: string; reason?: string; recordedAt?: string }
    : undefined;
  return {
    id: raw.id,
    matterId: raw.matterId,
    fromStageId: raw.fromStageNumber,
    toStageId: raw.toStageNumber,
    fromUserId: raw.fromUserId,
    toUserId: raw.toUserId,
    handoffNotes: raw.handoffNotes,
    criticalNextAction: raw.criticalNextAction ?? undefined,
    checklistCompleted: (raw.items ?? []).every((item) => item.completed),
    checklistItems: (raw.items ?? []).map((item) => ({ text: item.text, completed: item.completed })),
    supervisorSignOff: signOff ? {
      supervisorId: signOff.actorUserId ?? raw.fromUserId,
      signatureNote: signOff.reason ?? 'Partner stage gate override recorded',
      signedAt: signOff.recordedAt ?? raw.createdAt,
    } : undefined,
    createdAt: raw.createdAt,
    acknowledgedAt: raw.acknowledgedAt ?? undefined,
    acknowledgedByUserId: raw.acknowledgedByUserId ?? undefined,
  };
}

export const mattersApi = {
  list: () => apiClient.get<BackendMatter[]>('/matters').then((matters) => matters.map(mapMatterFromApi)),
  get: (id: string) => apiClient.get<BackendMatter>(`/matters/${id}`).then(mapMatterFromApi),
  listHandoffs: () => apiClient.get<BackendStageHandoff[]>('/matters/handoffs').then((rows) => rows.map(mapHandoffFromApi)),
  update: (id: string, updates: Record<string, unknown>) =>
    apiClient.patch<BackendMatter>(`/matters/${id}`, updates).then(mapMatterFromApi),
  validateTransition: (id: string, toStageNumber: number) =>
    apiClient.get<MatterStageGate>(`/matters/${id}/stage-validation/${toStageNumber}`),
  transition: (id: string, input: {
    toStageNumber: number;
    expectedCurrentStageId: number;
    newOwnerUserId: string;
    handoffNotes: string;
    criticalNextAction?: string;
    checklistItems?: Array<{ key: string; label: string; completed: boolean }>;
    override: boolean;
    overrideReason?: string;
  }) => apiClient.post<BackendMatter>(`/matters/${id}/stage-transitions`, input).then(mapMatterFromApi),
  acknowledgeHandoff: (handoffId: string) =>
    apiClient.post<BackendStageHandoff>(`/matters/handoffs/${handoffId}/acknowledge`).then(mapHandoffFromApi),
};
