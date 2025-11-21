/*
  Warnings:

  - You are about to drop the column `stripeCustomerId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `tier` on the `users` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[subscriptionId]` on the table `enterprise_accounts` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex (safe)
DROP INDEX IF EXISTS "users_stripeCustomerId_key";

-- AlterTable (safe column drops)
ALTER TABLE "enterprise_accounts"
    ADD COLUMN IF NOT EXISTS "subscriptionId" TEXT;

ALTER TABLE "users"
    DROP COLUMN IF EXISTS "stripeCustomerId",
    DROP COLUMN IF EXISTS "tier";

-- CreateTable
CREATE TABLE IF NOT EXISTS "enterprise_invitations" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "enterpriseId" TEXT NOT NULL,
    "invitedBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enterprise_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (safe)
CREATE UNIQUE INDEX IF NOT EXISTS "enterprise_invitations_token_key"
    ON "enterprise_invitations"("token");

CREATE INDEX IF NOT EXISTS "enterprise_invitations_token_idx"
    ON "enterprise_invitations"("token");

CREATE INDEX IF NOT EXISTS "enterprise_invitations_email_enterpriseId_idx"
    ON "enterprise_invitations"("email", "enterpriseId");

CREATE UNIQUE INDEX IF NOT EXISTS "enterprise_accounts_subscriptionId_key"
    ON "enterprise_accounts"("subscriptionId");

-- AddForeignKey (safe)
ALTER TABLE "enterprise_accounts"
    ADD CONSTRAINT "enterprise_accounts_subscriptionId_fkey"
    FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "enterprise_invitations"
    ADD CONSTRAINT "enterprise_invitations_enterpriseId_fkey"
    FOREIGN KEY ("enterpriseId") REFERENCES "enterprise_accounts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
