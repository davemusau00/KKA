import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ConvertIntakeSchema, CreateIntakeSchema, IntakePartySchema } from "@kka/contracts";
import { z } from "zod";
import { CurrentUser, RequirePermissions } from "../../platform/auth/decorators";
import type { RequestUser } from "../../platform/auth/auth.types";
import { IntakeService } from "./intake.service";

@Controller("intake")
export class IntakeController {
  constructor(private readonly intake: IntakeService) {}

  @Get()
  @RequirePermissions("module.clients")
  list(@CurrentUser() user: RequestUser, @Query("disposition") disposition?: string) {
    return this.intake.list(user.firmId, disposition);
  }

  @Get(":id")
  @RequirePermissions("module.clients")
  get(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    return this.intake.get(user.firmId, id);
  }

  @Post()
  @RequirePermissions("matter.create")
  create(@CurrentUser() user: RequestUser, @Body() body: unknown) {
    return this.intake.create(user.firmId, user.id, CreateIntakeSchema.parse(body));
  }

  @Post(":id/parties")
  @RequirePermissions("matter.create")
  addParty(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.intake.addParty(user.firmId, user.id, id, IntakePartySchema.parse(body));
  }

  @Patch(":id")
  @RequirePermissions("matter.create")
  update(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.intake.update(user.firmId, user.id, id, CreateIntakeSchema.partial().parse(body));
  }

  @Post(":id/conflict-search")
  @RequirePermissions("matter.create")
  conflict(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    return this.intake.runConflictSearch(user.firmId, user.id, id);
  }

  @Post(":id/conflict-clearance")
  @RequirePermissions("matter.intake_approve")
  clearance(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    const input = z.object({ notes: z.string().min(3).max(3000) }).parse(body);
    return this.intake.clearConflict(user.firmId, user.id, id, input.notes);
  }

  @Post(":id/kyc")
  @RequirePermissions("matter.create")
  kyc(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    const input = z.object({
      idDocumentType: z.string().min(2).max(100),
      idNumber: z.string().min(1).max(100),
      idVerified: z.boolean(),
      kycDocumentIds: z.array(z.string()).max(50),
      warrantToActSigned: z.boolean(),
      retainerAgreementSigned: z.boolean(),
      retainerAgreedAmount: z.number().nonnegative().optional(),
      retainerDepositPaid: z.boolean(),
      depositReceiptRef: z.string().max(250).optional(),
      termsAccepted: z.boolean()
    }).parse(body);
    return this.intake.upsertKyc(user.firmId, user.id, id, input);
  }

  @Post(":id/kyc/partner-approval")
  @RequirePermissions("matter.intake_approve")
  partnerKycApproval(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    const input = z.object({
      decision: z.enum(["APPROVED", "REJECTED", "PENDING"]),
      notes: z.string().max(3000).optional()
    }).parse(body);
    return this.intake.setKycApproval(user.firmId, user.id, id, input.decision, input.notes);
  }

  @Post(":id/decline")
  @RequirePermissions("matter.create")
  decline(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    const input = z.object({ reason: z.string().min(3).max(3000) }).parse(body);
    return this.intake.decline(user.firmId, user.id, id, input.reason);
  }

  @Post(":id/convert")
  @RequirePermissions("matter.create")
  convert(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.intake.convert(user.firmId, user.id, id, ConvertIntakeSchema.parse(body));
  }
}
