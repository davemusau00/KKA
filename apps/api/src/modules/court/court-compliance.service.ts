import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CourtComplianceView, CourtRequirementView, CreateCourtRequirement, UpdateCourtRequirement } from "@kka/contracts";
import type { Prisma } from "@kka/database";
import { AuditService } from "../../platform/audit/audit.service";
import type { RequestUser } from "../../platform/auth/auth.types";
import { RecordAccessService } from "../../platform/auth/record-access.service";
import { PrismaService } from "../../platform/prisma/prisma.service";
import { DocumentAccessService } from "../marks/document-access.service";

const evidenceSelect = {
  id: true, title: true, revision: true, evidenceKind: true,
  taskId: true, documentVersionId: true,
  task: { select: { matterId: true, title: true, status: true, completedAt: true } },
  documentVersion: {
    select: {
      documentId: true, versionNumber: true, status: true,
      document: { select: { title: true, matterId: true } },
    },
  },
} satisfies Prisma.CourtComplianceRequirementSelect;

type RequirementRow = Prisma.CourtComplianceRequirementGetPayload<{ select: typeof evidenceSelect }>;
type EvidenceFields = Pick<CreateCourtRequirement, "taskId" | "documentVersionId">;
const verifiedDocumentStatuses = new Set(["APPROVED", "SIGNED", "FILED", "SERVED"]);
const replaySelect = { id: true, title: true, evidenceKind: true, taskId: true, documentVersionId: true } as const;
type ReplayRow = Prisma.CourtComplianceRequirementGetPayload<{ select: typeof replaySelect }>;

function replayRequirement(saved: ReplayRow, input: Omit<CreateCourtRequirement, "outcomeId" | "requestKey">) {
  if (saved.title !== input.title || saved.evidenceKind !== input.evidenceKind ||
      saved.taskId !== input.taskId || saved.documentVersionId !== input.documentVersionId) {
    throw new ConflictException("This request already saved a requirement. Refresh to review it before changing its evidence.");
  }
  return { id: saved.id };
}

@Injectable()
export class CourtComplianceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RecordAccessService,
    private readonly documentAccess: DocumentAccessService,
    private readonly audit: AuditService,
  ) {}

  private async assertMatter(user: RequestUser, matterId: string) {
    if (!(await this.access.canViewMatter(user, matterId))) throw new NotFoundException("Matter not found");
  }

  private directionScope(user: RequestUser, matterId: string) {
    return { event: { matterId, firmId: user.firmId, eventType: "COURT" }, directions: { not: null } } as const;
  }

  private async checkEvidenceLinks(user: RequestUser, matterId: string, fields: EvidenceFields) {
    if (fields.taskId) {
      if (!user.permissions.includes("task.view")) throw new ForbiddenException("Task access is required to link a task");
      const task = await this.prisma.client.task.findFirst({
        where: { id: fields.taskId, matterId }, select: { id: true },
      });
      if (!task) throw new BadRequestException("Select a task from this matter");
    }
    if (fields.documentVersionId) {
      if (!user.permissions.includes("document.view")) throw new ForbiddenException("Document access is required to link evidence");
      const version = await this.prisma.client.documentVersion.findFirst({
        where: { id: fields.documentVersionId, document: { matterId } }, select: { documentId: true },
      });
      if (!version) throw new BadRequestException("Select a document version from this matter");
      await this.documentAccess.document(user, version.documentId);
    }
  }

  private async documentVisible(user: RequestUser, documentId: string) {
    if (!user.permissions.includes("document.view")) return false;
    try {
      await this.documentAccess.document(user, documentId);
      return true;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  private async requirementView(user: RequestUser, matterId: string, row: RequirementRow, visibility: Map<string, Promise<boolean>>): Promise<CourtRequirementView> {
    const version = row.documentVersion?.document.matterId === matterId ? row.documentVersion : null;
    const task = row.task?.matterId === matterId ? row.task : null;
    if (version && !visibility.has(version.documentId)) {
      visibility.set(version.documentId, this.documentVisible(user, version.documentId));
    }
    const visibleVersion = version && await visibility.get(version.documentId) ? version : null;
    const visibleTask = user.permissions.includes("task.view") ? task : null;
    const restricted = Boolean((version && !visibleVersion) || (task && !visibleTask));
    const blockers: string[] = [];
    if (restricted) blockers.push("Some linked evidence is unavailable to your account.");
    if (row.evidenceKind !== "DOCUMENT" && (!visibleTask || visibleTask.status !== "COMPLETED" || !visibleTask.completedAt)) {
      if (!task || visibleTask) blockers.push(visibleTask ? "Linked task is incomplete." : "Link a task from this matter.");
    }
    if (row.evidenceKind !== "TASK" && (!visibleVersion || !verifiedDocumentStatuses.has(visibleVersion.status))) {
      if (!version || visibleVersion) blockers.push(visibleVersion ? "Linked document version needs approval." : "Link a document version from this matter.");
    }
    return {
      id: row.id, title: row.title, revision: row.revision, evidenceKind: row.evidenceKind, blockers,
      evidence: restricted ? "RESTRICTED" : blockers.length ? "PENDING" : "COMPLETE",
      taskId: visibleTask ? row.taskId : null,
      documentVersionId: visibleVersion ? row.documentVersionId : null,
      task: visibleTask ? { title: visibleTask.title, status: visibleTask.status } : null,
      document: visibleVersion ? {
        title: visibleVersion.document.title, versionNumber: visibleVersion.versionNumber, status: visibleVersion.status,
      } : null,
    };
  }

  async read(user: RequestUser, matterId: string): Promise<CourtComplianceView> {
    await this.assertMatter(user, matterId);
    const outcomes = await this.prisma.client.courtOutcomeRecord.findMany({
      where: this.directionScope(user, matterId),
      orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
      select: {
        id: true, directions: true, recordedAt: true, deadlineId: true,
        event: { select: { title: true } },
        complianceRequirements: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: evidenceSelect },
      },
    });
    const deadlines = await this.prisma.client.deadline.findMany({
      where: { matterId, id: { in: outcomes.flatMap(row => row.deadlineId ? [row.deadlineId] : []) } },
      select: { id: true, title: true, officialDueAt: true },
    });
    const byId = new Map(deadlines.map(row => [row.id, row]));
    const visibility = new Map<string, Promise<boolean>>();
    return {
      directions: await Promise.all(outcomes.filter(row => row.directions?.trim()).map(async row => {
        const deadline = row.deadlineId ? byId.get(row.deadlineId) : undefined;
        const requirements = await Promise.all(row.complianceRequirements.map(item => this.requirementView(user, matterId, item, visibility)));
        const evidence = requirements.some(item => item.evidence === "RESTRICTED") ? "RESTRICTED"
          : requirements.length && requirements.every(item => item.evidence === "COMPLETE") ? "COMPLETE" : "PENDING";
        return {
          id: row.id, text: row.directions!, title: row.event.title, recordedAt: row.recordedAt.toISOString(),
          deadline: deadline ? { title: deadline.title, officialDueAt: deadline.officialDueAt.toISOString() } : null,
          evidence, requirements,
        };
      })),
    };
  }

  async create(user: RequestUser, matterId: string, input: CreateCourtRequirement) {
    await this.assertMatter(user, matterId);
    const { outcomeId, requestKey, ...fields } = input;
    const outcome = await this.prisma.client.courtOutcomeRecord.findFirst({
      where: { id: outcomeId, ...this.directionScope(user, matterId) }, select: { directions: true },
    });
    if (!outcome?.directions?.trim()) throw new BadRequestException("Select recorded court directions for this matter");
    const key = { outcomeId_requestKey: { outcomeId, requestKey } };
    const existing = await this.prisma.client.courtComplianceRequirement.findUnique({ where: key, select: replaySelect });
    if (existing) return replayRequirement(existing, fields);
    await this.checkEvidenceLinks(user, matterId, fields);
    return this.prisma.client.$transaction(async tx => {
      const [saved] = await tx.courtComplianceRequirement.createManyAndReturn({
        data: [{ ...fields, outcomeId, requestKey }], skipDuplicates: true, select: { id: true },
      });
      if (!saved) {
        return replayRequirement(await tx.courtComplianceRequirement.findUniqueOrThrow({ where: key, select: replaySelect }), fields);
      }
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, matterId,
        action: "court.compliance_requirement_created", entityType: "court_compliance_requirement",
        entityId: saved.id, metadata: { outcomeId, ...fields },
      }, tx);
      return saved;
    });
  }

  async update(user: RequestUser, matterId: string, id: string, input: UpdateCourtRequirement) {
    await this.assertMatter(user, matterId);
    const where = { id, outcome: this.directionScope(user, matterId) };
    const current = await this.prisma.client.courtComplianceRequirement.findFirst({ where, select: evidenceSelect });
    if (!current) throw new NotFoundException("Court requirement not found");
    const { revision, ...fields } = input;
    if (current.revision !== revision) throw new ConflictException("This requirement changed. Refresh before editing it again.");
    // A user cannot detach or replace evidence they cannot review.
    await this.checkEvidenceLinks(user, matterId, current);
    await this.checkEvidenceLinks(user, matterId, fields);
    return this.prisma.client.$transaction(async tx => {
      const changed = await tx.courtComplianceRequirement.updateMany({
        where: { ...where, revision }, data: { ...fields, revision: { increment: 1 } },
      });
      if (changed.count !== 1) throw new ConflictException("This requirement changed. Refresh before editing it again.");
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, matterId,
        action: "court.compliance_requirement_updated", entityType: "court_compliance_requirement",
        entityId: id, metadata: {
          revision: revision + 1, ...fields,
          previous: { title: current.title, evidenceKind: current.evidenceKind, taskId: current.taskId, documentVersionId: current.documentVersionId },
        },
      }, tx);
      return { id };
    });
  }
}
