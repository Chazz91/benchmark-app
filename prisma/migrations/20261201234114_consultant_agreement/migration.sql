-- CreateTable
CREATE TABLE "ConsultantAgreement" (
    "id" TEXT NOT NULL,
    "consultantId" TEXT NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "contractStart" TIMESTAMP(3) NOT NULL,
    "contractEnd" TIMESTAMP(3) NOT NULL,
    "documentUrl" TEXT NOT NULL,
    "documentFileName" TEXT NOT NULL,
    "signedDocumentUrl" TEXT,
    "signedFileName" TEXT,
    "signedUploadedAt" TIMESTAMP(3),
    "emailedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsultantAgreement_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ConsultantAgreement" ADD CONSTRAINT "ConsultantAgreement_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "Consultant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsultantAgreement" ADD CONSTRAINT "ConsultantAgreement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
