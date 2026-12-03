import type { Task, TaskStatus } from '../../types';
import { apiClient } from './client';

export type BackendTaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'WAITING_EXTERNAL'
  | 'WAITING_REVIEW'
  | 'IN_REVIEW'
  | 'COMPLETED'
  | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface BackendTask {
  id: string;
  matterId?: string | null;
  stageNumber?: number | null;
  calendarEventId?: string | null;
  matterNumber?: string | null;
  matterTitle?: string | null;
  title: string;
  description?: string | null;
  status: BackendTaskStatus;
  priority: TaskPriority;
  assignedToId: string;
  assignedToName?: string | null;
  createdById: string;
  reviewerId?: string | null;
  startAt?: string | null;
  dueAt: string;
  officialDeadlineAt?: string | null;
  blockedReason?: string | null;
  completedAt?: string | null;
  dependencies?: Array<{ dependsOnId: string; dependsOn?: { id: string } }>;
  createdAt: string;
  updatedAt: string;
  matter?: { id: string; internalReference?: string | null; title?: string | null } | null;
  assignedTo?: { id: string; fullName?: string | null } | null;
}

export interface CreateTaskDto {
  title: string;
  description?: string;
  priority?: TaskPriority;
  assignedToId: string;
  reviewerId?: string;
  matterId?: string;
  stageNumber?: number;
  startAt?: string;
  dueAt: string;
  officialDeadlineAt?: string;
  dependencyIds?: string[];
}

export interface UpdateTaskDto {
  title?: string;
  description?: string;
  assignedToId?: string;
  reviewerId?: string;
  priority?: TaskPriority;
  startAt?: string | null;
  dueAt?: string;
  officialDeadlineAt?: string | null;
  dependencyIds?: string[];
}

export interface TasksListResponse {
  data: BackendTask[];
  total: number;
}

export interface UpdateTaskStatusDto {
  status: BackendTaskStatus;
  blockedReason?: string;
  force?: boolean;
  forceReason?: string;
}

const statusFromApi: Record<BackendTaskStatus, TaskStatus> = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  BLOCKED: 'blocked',
  WAITING_EXTERNAL: 'waiting_external',
  WAITING_REVIEW: 'waiting_review',
  IN_REVIEW: 'waiting_review',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const statusToApi: Record<TaskStatus, BackendTaskStatus> = {
  todo: 'TODO',
  in_progress: 'IN_PROGRESS',
  blocked: 'BLOCKED',
  waiting_external: 'WAITING_EXTERNAL',
  waiting_review: 'WAITING_REVIEW',
  completed: 'COMPLETED',
  cancelled: 'CANCELLED',
};

function normalizeTask(task: BackendTask): BackendTask {
  return {
    ...task,
    matterNumber: task.matterNumber ?? task.matter?.internalReference ?? null,
    matterTitle: task.matterTitle ?? task.matter?.title ?? null,
    assignedToId: task.assignedToId ?? task.assignedTo?.id ?? null,
    assignedToName: task.assignedToName ?? task.assignedTo?.fullName ?? null,
    dependencies: task.dependencies ?? [],
  };
}

export function mapTaskFromApi(task: BackendTask): Task {
  const normalized = normalizeTask(task);
  return {
    id: normalized.id,
    title: normalized.title,
    description: normalized.description ?? undefined,
    matterId: normalized.matterId ?? undefined,
    stageId: normalized.stageNumber ?? undefined,
    assignedTo: normalized.assignedToId,
    createdBy: normalized.createdById,
    calendarEventId: normalized.calendarEventId ?? undefined,
    reviewerId: normalized.reviewerId ?? undefined,
    priority: normalized.priority.toLowerCase() as Task['priority'],
    status: statusFromApi[normalized.status] ?? 'todo',
    startAt: normalized.startAt ?? undefined,
    dueAt: normalized.dueAt,
    officialDeadlineAt: normalized.officialDeadlineAt ?? undefined,
    completedAt: normalized.completedAt ?? undefined,
    blockedReason: normalized.blockedReason ?? undefined,
    dependsOnTaskIds: normalized.dependencies?.map((dependency) => dependency.dependsOnId) ?? [],
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
  };
}

export function mapTaskStatusToApi(status: TaskStatus): BackendTaskStatus {
  return statusToApi[status];
}

export const tasksApi = {
  list: (params?: {
    matterId?: string;
    assignedToId?: string;
    status?: BackendTaskStatus;
    priority?: TaskPriority;
    page?: number;
    limit?: number;
  }) => apiClient.get<BackendTask[] | TasksListResponse>('/tasks', { params }).then((rows) => {
    const data = Array.isArray(rows) ? rows : rows.data;
    return { data: data.map(normalizeTask), total: Array.isArray(rows) ? data.length : rows.total };
  }),

  get: (id: string) => apiClient.get<BackendTask>(`/tasks/${id}`).then(normalizeTask),

  create: (dto: CreateTaskDto) => apiClient.post<BackendTask>('/tasks', dto).then(normalizeTask),

  update: (id: string, dto: UpdateTaskDto) =>
    apiClient.patch<BackendTask>(`/tasks/${id}`, dto).then(normalizeTask),

  setStatus: (id: string, input: UpdateTaskStatusDto) =>
    apiClient.post<BackendTask>(`/tasks/${id}/status`, input).then(normalizeTask),

  remove: (id: string) => apiClient.delete<BackendTask>(`/tasks/${id}`).then(normalizeTask),
};
