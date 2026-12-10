import type { CourtComplianceView, CreateCourtRequirement, UpdateCourtRequirement } from '@contracts/court-compliance';
import { apiClient } from './client';

const path = (matterId: string) => `/court/matters/${encodeURIComponent(matterId)}/compliance`;

export const courtComplianceApi = {
  read: (matterId: string) => apiClient.get<CourtComplianceView>(path(matterId)),
  create: (matterId: string, input: CreateCourtRequirement) =>
    apiClient.post<{ id: string }>(`${path(matterId)}/requirements`, input),
  update: (matterId: string, id: string, input: UpdateCourtRequirement) =>
    apiClient.patch<{ id: string }>(`${path(matterId)}/requirements/${encodeURIComponent(id)}`, input),
};
