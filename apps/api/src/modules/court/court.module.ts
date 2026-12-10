import { Module } from "@nestjs/common";
import { CourtController } from "./court.controller";
import { CourtService } from "./court.service";
import { MarksModule } from "../marks/marks.module";
import { CourtComplianceController } from "./court-compliance.controller";
import { CourtComplianceService } from "./court-compliance.service";

@Module({
  imports: [MarksModule],
  controllers: [CourtController, CourtComplianceController],
  providers: [CourtService, CourtComplianceService],
  exports: [CourtService],
})
export class CourtModule {}
