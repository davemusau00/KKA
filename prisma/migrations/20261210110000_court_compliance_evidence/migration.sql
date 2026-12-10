CREATE TYPE "CourtComplianceEvidenceKind" AS ENUM ('TASK', 'DOCUMENT', 'BOTH');

CREATE TABLE "CourtComplianceRequirement" (
    "id" TEXT NOT NULL,
    "outcomeId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "evidenceKind" "CourtComplianceEvidenceKind" NOT NULL,
    "taskId" TEXT,
    "documentVersionId" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CourtComplianceRequirement_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CourtComplianceRequirement_outcomeId_fkey"
        FOREIGN KEY ("outcomeId") REFERENCES "CourtOutcomeRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CourtComplianceRequirement_taskId_fkey"
        FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CourtComplianceRequirement_documentVersionId_fkey"
        FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CourtComplianceRequirement_outcomeId_requestKey_key" ON "CourtComplianceRequirement"("outcomeId", "requestKey");
CREATE INDEX "CourtComplianceRequirement_taskId_idx" ON "CourtComplianceRequirement"("taskId");
CREATE INDEX "CourtComplianceRequirement_documentVersionId_idx" ON "CourtComplianceRequirement"("documentVersionId");
