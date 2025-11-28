-- DropIndex
DROP INDEX "enterprise_requests_stripeCustomerId_key";

-- AlterTable
ALTER TABLE "document_signers" DROP COLUMN "tokenExpiresAt";

-- AlterTable
ALTER TABLE "document_fields" ALTER COLUMN "pageNumber" SET DATA TYPE INTEGER;

-- AlterTable
ALTER TABLE "enterprise_accounts" ALTER COLUMN "domain" SET NOT NULL;

-- AlterTable
ALTER TABLE "enterprise_requests" DROP COLUMN "stripeCustomerId";

-- CreateIndex
CREATE UNIQUE INDEX "enterprise_accounts_domain_key" ON "enterprise_accounts"("domain" ASC);

-- AddForeignKey
ALTER TABLE "enterprise_accounts" ADD CONSTRAINT "fk_subscription" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- RenameIndex
ALTER INDEX "enterprise_invitations_token_idx" RENAME TO "enterprise_inv_token_idx";

-- RenameIndex
ALTER INDEX "enterprise_invitations_email_enterpriseId_idx" RENAME TO "enterprise_inv_email_idx";

