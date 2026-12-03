import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { PrismaService } from "../../platform/prisma/prisma.service";
import { AuditService } from "../../platform/audit/audit.service";
import { NumberingService } from "../numbering/numbering.service";
import { RecordAccessService } from "../../platform/auth/record-access.service";
import type { RequestUser } from "../../platform/auth/auth.types";
import type { Prisma } from "@kka/database";

@Injectable()
export class MattersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly numbering: NumberingService,
    private readonly access: RecordAccessService
  ) {}

  /** Creates the matter and its opening records inside a caller-owned transaction. */
  async createInTransaction(tx: any, firmId: string, input: {
    clientId: string;
    legalEntityId?: string;
    title: string;
    practiceArea: string;
    practiceCode: string;
    matterType: string;
    workflowVersionId?: string;
    originatingBranchId: string;
    responsibleBranchId: string;
    supervisingUserId: string;
    currentStageOwnerId?: string;
    courtClerkId?: string;
    financeContactId?: string;
    priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    summary?: string;
    nextAction?: string;
  }) {
    const branch = await tx.branch.findFirst({ where: { id: input.originatingBranchId, firmId, active: true } });
    if (!branch) throw new BadRequestException("Originating branch is invalid");

    const internalReference = await this.numbering.next({
      firmId,
      branchId: input.originatingBranchId,
      entityType: "MATTER",
      year: new Date().getFullYear(),
      pattern: "{firm}/{practice}/{year}/{seq:5}",
      tokens: { practice: input.practiceCode.toUpperCase() }
    }, tx);

    const initialStage = input.workflowVersionId
      ? await tx.workflowStage.findFirst({ where: { workflowVersionId: input.workflowVersionId, stageNumber: 1 } })
      : null;
    const created = await tx.matter.create({
      data: {
        firmId,
        legalEntityId: input.legalEntityId,
        clientId: input.clientId,
        internalReference,
        title: input.title,
        practiceArea: input.practiceArea,
        matterType: input.matterType,
        workflowVersionId: input.workflowVersionId,
        originatingBranchId: input.originatingBranchId,
        responsibleBranchId: input.responsibleBranchId,
        supervisingUserId: input.supervisingUserId,
        currentStageOwnerId: input.currentStageOwnerId ?? input.supervisingUserId,
        courtClerkId: input.courtClerkId,
        financeContactId: input.financeContactId,
        currentStageId: initialStage?.stageNumber ?? 1,
        priority: input.priority,
        summary: input.summary,
        nextAction: input.nextAction
      }
    });

    if (initialStage) {
      const stageInstance = await tx.matterStageInstance.create({ data: { matterId: created.id, workflowStageId: initialStage.id, ownerUserId: input.currentStageOwnerId ?? input.supervisingUserId } });
      if (initialStage.checklistItems.length) {
        await tx.matterStageChecklistItem.createMany({ data: initialStage.checklistItems.map((label: string, index: number) => ({ stageInstanceId: stageInstance.id, key: `item_${index + 1}`, label })) });
      }
    }
    await tx.communicationChannel.create({ data: { firmId, matterId: created.id, type: "MATTER", name: internalReference.replace(/\//g, "-"), description: input.title, private: true } });
    return created;
  }

  async list(
    firmId: string,
    filters: { q?: string; status?: string; branchId?: string; practiceArea?: string; stageOwnerId?: string },
    user: RequestUser
  ): Promise<any[]> {
    const matterScope = await this.access.matterWhere(user);
    const filtersWhere: Prisma.MatterWhereInput = {
      ...(filters.status ? { status: filters.status as any } : {}),
      ...(filters.branchId ? { responsibleBranchId: filters.branchId } : {}),
      ...(filters.practiceArea ? { practiceArea: filters.practiceArea } : {}),
      ...(filters.stageOwnerId ? { currentStageOwnerId: filters.stageOwnerId } : {}),
      ...(filters.q ? { OR: [
        { internalReference: { contains: filters.q, mode: "insensitive" } },
        { title: { contains: filters.q, mode: "insensitive" } },
        { client: { displayName: { contains: filters.q, mode: "insensitive" } } }
      ] } : {})
    };
    return this.prisma.client.matter.findMany({
      where: { AND: [matterScope, filtersWhere] },
      include: {
        client: { select: { id: true, displayName: true, phone: true } },
        responsibleBranch: { select: { id: true, name: true, code: true } },
        supervisor: { select: { id: true, fullName: true } },
        currentStageOwner: { select: { id: true, fullName: true } }
      },
      orderBy: [{ priority: "desc" }, { lastActivityAt: "desc" }],
      take: 500
    });
  }

  async get(firmId: string, id: string, user?: RequestUser) {
    const matterScope = user ? await this.access.matterWhere(user) : { firmId };
    const matter = await this.prisma.client.matter.findFirst({
      where: { id, ...matterScope },
      include: {
        client: true,
        originatingBranch: true,
        responsibleBranch: true,
        workflowVersion: { include: { template: true, stages: true } },
        supervisor: { select: { id: true, fullName: true, email: true, jobTitle: true } },
        currentStageOwner: { select: { id: true, fullName: true, email: true, jobTitle: true } },
        assignments: true,
        parties: true,
        proceedings: true,
        stageInstances: { include: { stage: true, checklist: true }, orderBy: { enteredAt: "desc" } },
        handoffs: { include: { items: true }, orderBy: { createdAt: "desc" } }
      }
    });
    if (!matter) throw new NotFoundException("Matter not found");
    return matter;
  }

  async create(
    firmId: string,
    actorId: string,
    input: {
      clientId: string;
      legalEntityId?: string;
      title: string;
      practiceArea: string;
      practiceCode: string;
      matterType: string;
      workflowVersionId?: string;
      originatingBranchId: string;
      responsibleBranchId: string;
      supervisingUserId: string;
      currentStageOwnerId?: string;
      courtClerkId?: string;
      financeContactId?: string;
      priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      summary?: string;
      nextAction?: string;
    }
  ) {
    const branch = await this.prisma.client.branch.findFirst({
      where: { id: input.originatingBranchId, firmId, active: true }
    });
    if (!branch) throw new BadRequestException("Originating branch is invalid");

    const internalReference = await this.numbering.next({
      firmId,
      branchId: input.originatingBranchId,
      entityType: "MATTER",
      year: new Date().getFullYear(),
      pattern: "{firm}/{practice}/{year}/{seq:5}",
      tokens: { practice: input.practiceCode.toUpperCase() }
    });

    const initialStage = input.workflowVersionId
      ? await this.prisma.client.workflowStage.findFirst({
          where: { workflowVersionId: input.workflowVersionId, stageNumber: 1 }
        })
      : null;

    const matter = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.matter.create({
        data: {
          firmId,
          legalEntityId: input.legalEntityId,
          clientId: input.clientId,
          internalReference,
          title: input.title,
          practiceArea: input.practiceArea,
          matterType: input.matterType,
          workflowVersionId: input.workflowVersionId,
          originatingBranchId: input.originatingBranchId,
          responsibleBranchId: input.responsibleBranchId,
          supervisingUserId: input.supervisingUserId,
          currentStageOwnerId: input.currentStageOwnerId ?? input.supervisingUserId,
          courtClerkId: input.courtClerkId,
          financeContactId: input.financeContactId,
          currentStageId: initialStage?.stageNumber ?? 1,
          priority: input.priority,
          summary: input.summary,
          nextAction: input.nextAction
        }
      });

      if (initialStage) {
        const stageInstance = await tx.matterStageInstance.create({
          data: {
            matterId: created.id,
            workflowStageId: initialStage.id,
            ownerUserId: input.currentStageOwnerId ?? input.supervisingUserId
          }
        });
        if (initialStage.checklistItems.length) {
          await tx.matterStageChecklistItem.createMany({
            data: initialStage.checklistItems.map((label, index) => ({
              stageInstanceId: stageInstance.id,
              key: `item_${index + 1}`,
              label
            }))
          });
        }
      }

      await tx.communicationChannel.create({
        data: {
          firmId,
          matterId: created.id,
          type: "MATTER",
          name: internalReference.replace(/\//g, "-"),
          description: input.title,
          private: true
        }
      });

      return created;
    });

    await this.audit.record({
      firmId,
      actorUserId: actorId,
      action: "matter.created",
      entityType: "matter",
      entityId: matter.id,
      matterId: matter.id,
      clientId: input.clientId,
      metadata: { internalReference, practiceArea: input.practiceArea, matterType: input.matterType }
    });

    return this.get(firmId, matter.id);
  }

  async update(user: RequestUser, id: string, input: {
    title?: string;
    responsibleBranchId?: string;
    supervisingUserId?: string;
    currentStageOwnerId?: string | null;
    courtClerkId?: string | null;
    financeContactId?: string | null;
    priority?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    summary?: string | null;
    nextAction?: string | null;
    expectedUpdatedAt?: string;
  }) {
    const existing = await this.prisma.client.matter.findFirst({ where: { id, ...(await this.access.matterWhere(user)) } });
    if (!existing) throw new NotFoundException("Matter not found");
    const { expectedUpdatedAt, ...data } = input;
    if (expectedUpdatedAt && existing.updatedAt.getTime() !== new Date(expectedUpdatedAt).getTime()) {
      throw new ConflictException("Matter changed since it was loaded. Refresh before saving.");
    }
    if (!Object.keys(data).length) throw new BadRequestException("No matter changes were supplied");

    if (data.responsibleBranchId) {
      const branch = await this.prisma.client.branch.findFirst({ where: { id: data.responsibleBranchId, firmId: user.firmId, active: true }, select: { id: true } });
      if (!branch) throw new BadRequestException("Responsible branch must be active and belong to this firm");
    }

    const assignedUserIds = [data.supervisingUserId, data.currentStageOwnerId, data.courtClerkId, data.financeContactId]
      .filter((value): value is string => Boolean(value));
    if (assignedUserIds.length) {
      const activeUsers = await this.prisma.client.user.findMany({
        where: { id: { in: assignedUserIds }, firmId: user.firmId, status: "ACTIVE" },
        select: { id: true }
      });
      if (activeUsers.length !== new Set(assignedUserIds).size) {
        throw new BadRequestException("Matter assignees must be active users in this firm");
      }
    }

    const result = await this.prisma.client.matter.updateMany({
      where: { id, ...(await this.access.matterWhere(user)), updatedAt: existing.updatedAt },
      data: { ...data, lastActivityAt: new Date() }
    });
    if (result.count !== 1) throw new ConflictException("Matter changed while saving. Refresh before retrying.");
    const matter = await this.get(user.firmId, id, user);

    await this.audit.record({
      firmId: user.firmId,
      actorUserId: user.id,
      action: "matter.updated",
      entityType: "matter",
      entityId: id,
      matterId: id,
      metadata: { changedKeys: Object.keys(data) }
    });
    return matter;
  }

  async listHandoffs(user: RequestUser) {
    return this.prisma.client.stageHandoff.findMany({
      where: { matter: await this.access.matterWhere(user) },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 500
    });
  }

  async validateTransition(user: RequestUser, matterId: string, toStageNumber: number, db: Prisma.TransactionClient = this.prisma.client) {
    const matter = await db.matter.findFirst({
      where: { id: matterId, ...(await this.access.matterWhere(user)) },
      include: {
        workflowVersion: {
          include: { stages: true }
        },
        tasks: true,
        documents: { include: { currentVersion: true } },
        stageInstances: {
          include: { checklist: true, stage: true },
          orderBy: { enteredAt: "desc" },
          take: 1
        }
      }
    });
    if (!matter) throw new NotFoundException("Matter not found");
    const workflow = matter.workflowVersion;
    if (!workflow) {
      return {
        canAdvance: false,
        warnings: [],
        blockers: [{ type: "workflow", message: "This matter has no workflow version; a partner must resolve the workflow before advancing." }]
      };
    }

    const currentStage = workflow.stages.find((stage) => stage.stageNumber === matter.currentStageId);
    const targetStage = workflow.stages.find((stage) => stage.stageNumber === toStageNumber);
    if (!targetStage) throw new BadRequestException("Target stage does not exist in this workflow version");

    const blockers: Array<{ type: string; message: string; ids?: string[] }> = [];
    const warnings: string[] = [];

    if (!currentStage) {
      blockers.push({ type: "transition", message: "The current matter stage is missing from its workflow version" });
    } else if (currentStage.allowedNextStageCodes.length
      ? !currentStage.allowedNextStageCodes.includes(targetStage.code)
      : targetStage.stageNumber !== currentStage.stageNumber + 1) {
      blockers.push({ type: "transition", message: `Transition ${currentStage.code} -> ${targetStage.code} is not allowed` });
    }

    const incompleteTasks = matter.tasks.filter(
      (task) => task.stageNumber === matter.currentStageId &&
                task.status !== "COMPLETED" &&
                task.status !== "CANCELLED"
    );
    if (incompleteTasks.length) {
      blockers.push({
        type: "tasks",
        message: `${incompleteTasks.length} current-stage tasks are incomplete`,
        ids: incompleteTasks.map((task) => task.id)
      });
    }

    const incompleteRequiredTasks = (currentStage?.requiredTaskTitles ?? []).filter((requiredTitle) =>
      !matter.tasks.some((task) => task.stageNumber === matter.currentStageId && task.title === requiredTitle &&
        (task.status === "COMPLETED" || task.status === "CANCELLED"))
    );
    if (incompleteRequiredTasks.length) {
      blockers.push({ type: "required_tasks", message: `Required tasks are incomplete: ${incompleteRequiredTasks.join(", ")}` });
    }

    const missingDocs = (currentStage?.requiredDocumentTypes ?? []).filter(
      (requiredType) => !matter.documents.some((document) =>
        document.documentType.toLowerCase() === requiredType.toLowerCase() && document.currentVersion !== null &&
        !["ARCHIVED", "REJECTED", "SUPERSEDED"].includes(document.currentVersion.status)
      )
    );
    if (missingDocs.length) {
      blockers.push({ type: "documents", message: `Missing required documents: ${missingDocs.join(", ")}` });
    }

    const currentInstance = matter.stageInstances[0];
    const incompleteChecklist = currentInstance?.checklist.filter((item) => !item.completed) ?? [];
    if (incompleteChecklist.length) {
      blockers.push({
        type: "checklist",
        message: `${incompleteChecklist.length} current-stage checklist items are incomplete`,
        ids: incompleteChecklist.map((item) => item.id)
      });
    }

    if (currentStage?.requiresApproval) {
      const approval = await db.approvalRequest.findFirst({
        where: {
          firmId: user.firmId,
          type: "STAGE_GATE",
          entityType: "Matter",
          entityId: matterId,
          status: "APPROVED"
        },
        orderBy: { resolvedAt: "desc" }
      });
      if (!approval) blockers.push({ type: "approval", message: "Required stage-gate approval has not been granted" });
    }

    return {
      canAdvance: blockers.length === 0,
      blockers,
      warnings,
      currentStage: currentStage ? { stageNumber: currentStage.stageNumber, code: currentStage.code, name: currentStage.name } : null,
      targetStage: { stageNumber: targetStage.stageNumber, code: targetStage.code, name: targetStage.name }
    };
  }

  async transition(
    user: RequestUser,
    matterId: string,
    input: {
      toStageNumber: number;
      expectedCurrentStageId?: number;
      newOwnerUserId: string;
      handoffNotes: string;
      criticalNextAction?: string;
      checklistItems?: Array<{ key: string; label: string; completed: boolean }>;
      override: boolean;
      overrideReason?: string;
    }
  ) {
    const visibleMatter = await this.prisma.client.matter.findFirst({
      where: { id: matterId, ...(await this.access.matterWhere(user)) },
      select: { id: true }
    });
    if (!visibleMatter) throw new NotFoundException("Matter not found");

    const result = await this.prisma.client.$transaction(async (tx) => {
      const matter = await tx.matter.findFirst({
        where: { id: matterId, ...(await this.access.matterWhere(user)) },
        include: { workflowVersion: { include: { stages: true } } }
      });
      if (!matter) throw new NotFoundException("Matter not found");
      if (matter.status !== "ACTIVE") throw new BadRequestException("Only active matters can advance stages");
      if (input.expectedCurrentStageId !== undefined && input.expectedCurrentStageId !== matter.currentStageId) {
        throw new ConflictException("Matter stage changed. Refresh before submitting this handoff.");
      }
      const validation = await this.validateTransition(user, matterId, input.toStageNumber, tx);
      if (!validation.canAdvance && !input.override) {
        throw new BadRequestException({ message: "Stage transition blocked", ...validation });
      }
      if (input.override) {
        if (!user.roleKeys.some((role) => ["managing_partner", "senior_partner"].includes(role.toLowerCase()))) {
          throw new ForbiddenException("Only a managing or senior partner may override a stage gate");
        }
        if (!input.overrideReason?.trim()) throw new BadRequestException("A partner override reason is required");
      }
      const targetStage = matter.workflowVersion?.stages.find((stage) => stage.stageNumber === input.toStageNumber);
      if (!targetStage) throw new BadRequestException("Target workflow stage not found");
      const owner = await tx.user.findFirst({
        where: { id: input.newOwnerUserId, firmId: user.firmId, status: "ACTIVE" },
        select: { id: true }
      });
      if (!owner) throw new BadRequestException("Stage owner must be an active user in this firm");

      const currentInstance = await tx.matterStageInstance.findFirst({
        where: { matterId, completedAt: null },
        orderBy: { enteredAt: "desc" }
      });
      if (currentInstance) {
        await tx.matterStageInstance.update({
          where: { id: currentInstance.id },
          data: {
            completedAt: new Date(),
            completionNote: input.handoffNotes,
            overrideReason: input.override ? input.overrideReason : undefined
          }
        });
      }

      const handoff = await tx.stageHandoff.create({
        data: {
          matterId,
          fromStageNumber: matter.currentStageId,
          toStageNumber: input.toStageNumber,
          fromUserId: user.id,
          toUserId: input.newOwnerUserId,
          handoffNotes: input.handoffNotes,
          criticalNextAction: input.criticalNextAction,
          supervisorSignOffJson: input.override ? {
            actorUserId: user.id,
            reason: input.overrideReason!.trim(),
            recordedAt: new Date().toISOString()
          } : undefined,
          items: input.checklistItems?.length ? {
            create: input.checklistItems.map((item) => ({ text: item.label, completed: item.completed }))
          } : undefined
        },
        include: { items: true }
      });

      const newInstance = await tx.matterStageInstance.create({
        data: {
          matterId,
          workflowStageId: targetStage.id,
          ownerUserId: input.newOwnerUserId
        }
      });

      if (targetStage.checklistItems.length) {
        await tx.matterStageChecklistItem.createMany({
          data: targetStage.checklistItems.map((label, index) => ({
            stageInstanceId: newInstance.id,
            key: `item_${index + 1}`,
            label
          }))
        });
      }

      const autoTasks = Array.isArray(targetStage.autoCreateTasks) ? targetStage.autoCreateTasks as any[] : [];
      for (const taskDef of autoTasks) {
        await tx.task.create({
          data: {
            matterId,
            stageNumber: input.toStageNumber,
            title: String(taskDef.title),
            assignedToId: input.newOwnerUserId,
            createdById: user.id,
            priority: (taskDef.priority ?? "MEDIUM") as any,
            dueAt: new Date(Date.now() + Number(taskDef.dueInDays ?? 3) * 86400_000)
          }
        });
      }

      const updated = await tx.matter.updateMany({
        where: { id: matterId, ...(await this.access.matterWhere(user)), currentStageId: matter.currentStageId, updatedAt: matter.updatedAt },
        data: {
          currentStageId: input.toStageNumber,
          currentStageOwnerId: input.newOwnerUserId,
          nextAction: input.criticalNextAction ?? targetStage.name,
          lastActivityAt: new Date()
        }
      });
      if (updated.count !== 1) throw new ConflictException("Matter changed while the handoff was being saved");

      return { handoff, stageInstanceId: newInstance.id, fromStage: matter.currentStageId };
    }, { isolationLevel: "Serializable" }).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "P2034") {
        throw new ConflictException("Matter changed during stage validation. Refresh the matter and retry.");
      }
      throw error;
    });

    await this.audit.record({
      firmId: user.firmId,
      actorUserId: user.id,
      action: input.override ? "matter.stage_transition_overridden" : "matter.stage_transitioned",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: {
        fromStage: result.fromStage,
        toStage: input.toStageNumber,
        newOwnerUserId: input.newOwnerUserId,
        handoffId: result.handoff.id,
        overrideReason: input.overrideReason
      }
    });

    return this.get(user.firmId, matterId, user);
  }

  async acknowledgeHandoff(user: RequestUser, handoffId: string) {
    const matterScope = await this.access.matterWhere(user);
    const handoff = await this.prisma.client.stageHandoff.findFirst({
      where: { id: handoffId, matter: matterScope }
    });
    if (!handoff) throw new NotFoundException("Handoff not found");
    if (handoff.toUserId !== user.id) throw new ForbiddenException("Only the handoff recipient can acknowledge it");
    if (handoff.acknowledgedAt) return handoff;

    const updateResult = await this.prisma.client.stageHandoff.updateMany({
      where: { id: handoffId, toUserId: user.id, acknowledgedAt: null, matter: matterScope },
      data: { acknowledgedAt: new Date(), acknowledgedByUserId: user.id }
    });
    const updated = await this.prisma.client.stageHandoff.findFirst({ where: { id: handoffId, matter: matterScope }, include: { items: true } });
    if (!updated) throw new NotFoundException("Handoff not found");
    if (updateResult.count === 0 && updated.acknowledgedByUserId !== user.id) {
      throw new ConflictException("Handoff was acknowledged by another action. Refresh to see its current status.");
    }
    if (updateResult.count === 0) return updated;
    await this.audit.record({
      firmId: user.firmId,
      actorUserId: user.id,
      action: "handoff.acknowledged",
      entityType: "handoff",
      entityId: handoffId,
      matterId: handoff.matterId,
      metadata: {}
    });
    return updated;
  }

  async timeline(firmId: string, matterId: string, user: RequestUser) {
    const matterScope = await this.access.matterWhere(user);
    const visible = await this.prisma.client.matter.findFirst({ where: { id: matterId, ...matterScope }, select: { id: true } });
    if (!visible) throw new NotFoundException("Matter not found");
    return this.prisma.client.auditEvent.findMany({
      where: { firmId, matterId },
      orderBy: { occurredAt: "desc" },
      take: 1000
    });
  }
}
