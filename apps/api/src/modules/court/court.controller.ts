import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { CurrentUser, RequirePermissions } from "../../platform/auth/decorators";
import type { RequestUser } from "../../platform/auth/auth.types";
import { CourtService } from "./court.service";

const evidenceId = z.string().trim().min(1).max(200);
const registryReference = z.string().trim().min(2).max(200);

const filingDraft = z.object({
  matterId: z.string(), proceedingId: z.string().optional(), courtStation: z.string().min(2), division: z.string().optional(), caseType: z.string().optional(),
  plaintiff: z.string().optional(), defendants: z.array(z.unknown()).optional(), courtAssessmentAmount: z.number().nonnegative().optional(), feeRequisitionApproved: z.boolean().optional(),
  documentId: z.string().optional(), documentVersionId: z.string().optional(), filingMethod: z.string().min(2).optional(), paymentReceiptId: z.string().optional(),
  receiptDocumentId: z.string().optional(), receiptNumber: z.string().optional(), ctsReference: z.string().optional(), courtCaseNumber: z.string().optional(), assignedClerkId: z.string().optional()
});
const filingEdit = filingDraft.omit({ matterId: true, proceedingId: true }).partial();

@Controller("court")
export class CourtController {
  constructor(private readonly court: CourtService) {}

  @Get("dashboard")
  @RequirePermissions("court.view")
  dashboard(@CurrentUser() user: RequestUser, @Query("from") from?: string, @Query("to") to?: string) {
    return this.court.dashboard(user, from ? new Date(from) : undefined, to ? new Date(to) : undefined);
  }

  @Get("proceedings")
  @RequirePermissions("court.view")
  proceedings(@CurrentUser() user: RequestUser, @Query("matterId") matterId?: string) {
    return this.court.proceedings(user, matterId);
  }

  @Get("filings")
  @RequirePermissions("court.view")
  filings(@CurrentUser() user: RequestUser, @Query("matterId") matterId?: string) {
    return this.court.listFilings(user, matterId);
  }

  @Get("service")
  @RequirePermissions("court.view")
  serviceRecords(@CurrentUser() user: RequestUser, @Query("matterId") matterId?: string) {
    return this.court.listServiceRecords(user, matterId);
  }

  @Post("proceedings")
  @RequirePermissions("court.proceeding_manage")
  proceeding(@CurrentUser() user: RequestUser, @Body() body: unknown) {
    return this.court.createProceeding(user, z.object({ matterId: z.string(), courtName: z.string().min(2), station: z.string().min(2), division: z.string().optional(), caseNumber: z.string().min(2), proceedingType: z.string().min(2), filedAt: z.string().datetime().optional(), judgeOrMagistrate: z.string().optional(), opposingCounsel: z.string().optional(), notes: z.string().optional() }).parse(body));
  }

  @Post("filings")
  @RequirePermissions("court.filing_manage")
  filing(@CurrentUser() user: RequestUser, @Body() body: unknown) { return this.court.createFiling(user, filingDraft.parse(body)); }

  @Patch("filings/:id")
  @RequirePermissions("court.filing_manage")
  updateFiling(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) { return this.court.updateFiling(user, id, filingEdit.parse(body)); }

  @Post("filings/:id/transition")
  @RequirePermissions("court.filing_manage")
  transitionFiling(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.court.transitionFiling(user, id, z.discriminatedUnion("action", [
      z.object({ action: z.literal("SUBMIT"), submittedAt: z.string().datetime(), filingReference: registryReference }),
      z.object({ action: z.literal("ACCEPT"), acceptedAt: z.string().datetime(), courtReceiptDocumentId: evidenceId, courtReceiptDocumentVersionId: evidenceId }),
      z.object({ action: z.literal("REJECT"), rejectedAt: z.string().datetime(), reason: z.string().trim().min(2).max(3000), rejectionDocumentId: evidenceId, rejectionDocumentVersionId: evidenceId })
    ]).parse(body));
  }

  @Post("service")
  @RequirePermissions("court.service_manage")
  service(@CurrentUser() user: RequestUser, @Body() body: unknown) {
    return this.court.createServiceRecord(user, z.object({ matterId: z.string(), proceedingId: z.string().optional(), documentId: z.string().min(1), documentVersionId: z.string().min(1), partyName: z.string().min(2), partyAddress: z.string().optional(), partyContact: z.string().optional(), processServerName: z.string().optional(), assignedDate: z.string().datetime().optional(), dueDate: z.string().datetime().optional(), serviceMethod: z.string().min(2).optional(), notes: z.string().optional() }).parse(body));
  }

  @Post("service/:id/attempts")
  @RequirePermissions("court.service_manage")
  attempt(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.court.addServiceAttempt(user, id, z.object({ idempotencyKey: z.string().min(16).max(100), attemptedAt: z.string().datetime(), outcome: z.string().min(2).max(500), serviceAddress: z.string().max(1000).optional(), affidavitDocumentId: z.string().optional(), affidavitDocumentVersionId: z.string().optional(), substituteServiceOrderDocumentId: z.string().optional(), substituteServiceOrderDocumentVersionId: z.string().optional(), returnedService: z.boolean().default(false), failureReason: z.string().max(2000).optional(), nextAction: z.string().max(2000).optional(), nextDeadlineId: z.string().optional(), notes: z.string().max(5000).optional(), served: z.boolean().default(false) }).parse(body));
  }

  @Post("service/:id/affidavit-filed")
  @RequirePermissions("court.service_manage")
  affidavit(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) { return this.court.fileAffidavit(user, id, z.object({ affidavitDocumentId: evidenceId, affidavitDocumentVersionId: evidenceId, filingReference: registryReference, filedAt: z.string().datetime() }).parse(body)); }
}
