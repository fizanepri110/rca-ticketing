-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'REJECTED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'ADMIN';

-- AlterEnum
ALTER TYPE "CagnotteStatus" ADD VALUE 'SUSPENDED';

-- AlterTable
ALTER TABLE "cagnottes" ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "eventId" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "reference" TEXT;

-- Référence pour les cagnottes déjà existantes, puis obligatoire
UPDATE "cagnottes" SET "reference" = 'CAG-' || upper(substr(md5("id"), 1, 6)) WHERE "reference" IS NULL;
ALTER TABLE "cagnottes" ALTER COLUMN "reference" SET NOT NULL;

-- AlterTable
ALTER TABLE "cagnotte_contributions" ADD COLUMN     "message" TEXT,
ADD COLUMN     "operatorRef" TEXT;

-- AlterTable
ALTER TABLE "cagnotte_withdrawals" ADD COLUMN     "adminNote" TEXT,
ADD COLUMN     "payoutMethod" "PaymentMethod",
ADD COLUMN     "payoutPhone" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "organizer_applications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "motivation" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizer_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "ticketFeeBps" INTEGER NOT NULL DEFAULT 0,
    "cagnotteFeeBps" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organizer_applications_status_idx" ON "organizer_applications"("status");

-- CreateIndex
CREATE INDEX "organizer_applications_userId_idx" ON "organizer_applications"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "cagnottes_reference_key" ON "cagnottes"("reference");

-- CreateIndex
CREATE INDEX "cagnotte_withdrawals_status_idx" ON "cagnotte_withdrawals"("status");

-- AddForeignKey
ALTER TABLE "cagnottes" ADD CONSTRAINT "cagnottes_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cagnotte_withdrawals" ADD CONSTRAINT "cagnotte_withdrawals_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_applications" ADD CONSTRAINT "organizer_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Réglages par défaut (commissions à 0 %)
INSERT INTO "platform_settings" ("id", "ticketFeeBps", "cagnotteFeeBps", "updatedAt")
VALUES ('default', 0, 0, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
