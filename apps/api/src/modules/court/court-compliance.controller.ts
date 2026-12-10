import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { CreateCourtRequirementSchema, UpdateCourtRequirementSchema } from "@kka/contracts";
import type { RequestUser } from "../../platform/auth/auth.types";
import { CurrentUser, RequirePermissions } from "../../platform/auth/decorators";
import { CourtComplianceService } from "./court-compliance.service";

@Controller("court/matters/:matterId/compliance")
export class CourtComplianceController {
  constructor(private readonly compliance: CourtComplianceService) {}

  @Get()
  @RequirePermissions("court.view")
  read(@CurrentUser() user: RequestUser, @Param("matterId") matterId: string) {
    return this.compliance.read(user, matterId);
  }

  @Post("requirements")
  @RequirePermissions("court.view", "court.outcome_record")
  create(@CurrentUser() user: RequestUser, @Param("matterId") matterId: string, @Body() body: unknown) {
    return this.compliance.create(user, matterId, CreateCourtRequirementSchema.parse(body));
  }

  @Patch("requirements/:id")
  @RequirePermissions("court.view", "court.outcome_record")
  update(
    @CurrentUser() user: RequestUser, @Param("matterId") matterId: string, @Param("id") id: string, @Body() body: unknown,
  ) {
    return this.compliance.update(user, matterId, id, UpdateCourtRequirementSchema.parse(body));
  }
}
