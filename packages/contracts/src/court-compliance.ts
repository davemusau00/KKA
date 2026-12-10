import { z } from "zod";

const id = z.string().trim().min(1).max(200);
const requirementFields = z.object({
  title: z.string().trim().min(3).max(300),
  evidenceKind: z.enum(["TASK", "DOCUMENT", "BOTH"]),
  taskId: id.nullable(),
  documentVersionId: id.nullable(),
});

function consistentEvidence(value: z.infer<typeof requirementFields>) {
  return !(value.evidenceKind === "TASK" && value.documentVersionId
    || value.evidenceKind === "DOCUMENT" && value.taskId);
}

export const CreateCourtRequirementSchema = requirementFields.extend({
  outcomeId: id,
  requestKey: z.uuid(),
}).strict().refine(consistentEvidence, "Choose evidence that matches the requirement.");

export const UpdateCourtRequirementSchema = requirementFields.extend({
  revision: z.number().int().positive(),
}).strict().refine(consistentEvidence, "Choose evidence that matches the requirement.");

export type CreateCourtRequirement = z.infer<typeof CreateCourtRequirementSchema>;
export type UpdateCourtRequirement = z.infer<typeof UpdateCourtRequirementSchema>;

export type CourtRequirementView = z.infer<typeof requirementFields> & {
  id: string;
  revision: number;
  evidence: "PENDING" | "COMPLETE" | "RESTRICTED";
  blockers: string[];
  task: { title: string; status: string } | null;
  document: { title: string; versionNumber: number; status: string } | null;
};

export interface CourtComplianceView {
  directions: {
    id: string;
    title: string;
    text: string;
    recordedAt: string;
    deadline: { title: string; officialDueAt: string } | null;
    evidence: CourtRequirementView["evidence"];
    requirements: CourtRequirementView[];
  }[];
}
