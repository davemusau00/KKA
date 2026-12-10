ALTER TABLE "CourtFilingPackage"
  ADD COLUMN "courtReceiptDocumentVersionId" TEXT,
  ADD COLUMN "rejectionDocumentId" TEXT,
  ADD COLUMN "rejectionDocumentVersionId" TEXT;

ALTER TABLE "ServiceRecord"
  ADD COLUMN "documentVersionId" TEXT,
  ADD COLUMN "affidavitDocumentVersionId" TEXT,
  ADD COLUMN "affidavitFiledAt" TIMESTAMP(3),
  ADD COLUMN "affidavitFilingReference" TEXT,
  ADD COLUMN "affidavitFiledById" TEXT,
  ADD COLUMN "substituteServiceOrderDocumentVersionId" TEXT;

ALTER TABLE "ServiceAttempt"
  ADD COLUMN "affidavitDocumentVersionId" TEXT,
  ADD COLUMN "substituteServiceOrderDocumentId" TEXT,
  ADD COLUMN "substituteServiceOrderDocumentVersionId" TEXT,
  ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "ServiceAttempt_serviceRecordId_idempotencyKey_key"
  ON "ServiceAttempt"("serviceRecordId", "idempotencyKey");
