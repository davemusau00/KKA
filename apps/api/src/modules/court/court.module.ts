import { Module } from "@nestjs/common";
import { CourtController } from "./court.controller";
import { CourtService } from "./court.service";
import { MarksModule } from "../marks/marks.module";

@Module({ imports: [MarksModule], controllers: [CourtController], providers: [CourtService], exports: [CourtService] })
export class CourtModule {}
