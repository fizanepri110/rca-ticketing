-- Tables cagnottes déjà présentes en production (créées hors migrations).
-- En production, cette migration est marquée comme appliquée sans être rejouée :
--   npx prisma migrate resolve --applied 20261223120000_cagnottes_baseline

-- CreateEnum
CREATE TYPE "CagnotteStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateTable
CREATE TABLE "cagnottes" (
    "id" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "goalAmount" INTEGER,
    "status" "CagnotteStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cagnottes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cagnotte_contributions" (
    "id" TEXT NOT NULL,
    "cagnotteId" TEXT NOT NULL,
    "contributorName" TEXT NOT NULL,
    "contributorPhone" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "notifToken" TEXT,
    "transactionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cagnotte_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cagnotte_withdrawals" (
    "id" TEXT NOT NULL,
    "cagnotteId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "justification" TEXT NOT NULL,
    "proofUrl" TEXT,
    "requestedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cagnotte_withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cagnottes_organizerId_idx" ON "cagnottes"("organizerId");

-- CreateIndex
CREATE INDEX "cagnottes_status_idx" ON "cagnottes"("status");

-- CreateIndex
CREATE UNIQUE INDEX "cagnotte_contributions_notifToken_key" ON "cagnotte_contributions"("notifToken");

-- CreateIndex
CREATE UNIQUE INDEX "cagnotte_contributions_transactionId_key" ON "cagnotte_contributions"("transactionId");

-- CreateIndex
CREATE INDEX "cagnotte_contributions_cagnotteId_idx" ON "cagnotte_contributions"("cagnotteId");

-- CreateIndex
CREATE INDEX "cagnotte_contributions_status_idx" ON "cagnotte_contributions"("status");

-- CreateIndex
CREATE INDEX "cagnotte_contributions_transactionId_idx" ON "cagnotte_contributions"("transactionId");

-- CreateIndex
CREATE INDEX "cagnotte_withdrawals_cagnotteId_idx" ON "cagnotte_withdrawals"("cagnotteId");

-- AddForeignKey
ALTER TABLE "cagnottes" ADD CONSTRAINT "cagnottes_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cagnotte_contributions" ADD CONSTRAINT "cagnotte_contributions_cagnotteId_fkey" FOREIGN KEY ("cagnotteId") REFERENCES "cagnottes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cagnotte_withdrawals" ADD CONSTRAINT "cagnotte_withdrawals_cagnotteId_fkey" FOREIGN KEY ("cagnotteId") REFERENCES "cagnottes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cagnotte_withdrawals" ADD CONSTRAINT "cagnotte_withdrawals_requestedBy_fkey" FOREIGN KEY ("requestedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

