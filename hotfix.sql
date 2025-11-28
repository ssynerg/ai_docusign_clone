-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'FILE_ACCESSED';
ALTER TYPE "AuditAction" ADD VALUE 'DOCUMENT_ACCESS_DENIED';

-- DropIndex
DROP INDEX "enterprise_accounts_domain_key";

-- AlterTable
ALTER TABLE "document_fields" ALTER COLUMN "pageNumber" SET DATA TYPE BIGINT;

-- AlterTable
ALTER TABLE "document_signers" ADD COLUMN     "tokenExpiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "enterprise_accounts" ALTER COLUMN "domain" DROP NOT NULL;

-- AlterTable
ALTER TABLE "enterprise_requests" ADD COLUMN     "stripeCustomerId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "enterprise_requests_stripeCustomerId_key" ON "enterprise_requests"("stripeCustomerId");

