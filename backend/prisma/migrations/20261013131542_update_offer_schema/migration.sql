-- CreateEnum
CREATE TYPE "SubscriptionPlan" AS ENUM ('trial', 'monthly', 'yearly');

-- CreateEnum
CREATE TYPE "ClientType" AS ENUM ('vip');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OfferDayType" ADD VALUE 'weekly';
ALTER TYPE "OfferDayType" ADD VALUE 'dateRange';
ALTER TYPE "OfferDayType" ADD VALUE 'promoCode';

-- AlterTable
ALTER TABLE "Offer" ADD COLUMN     "specificDate" TEXT,
ADD COLUMN     "weeklyDays" JSONB;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "clientType" "ClientType" DEFAULT 'vip',
ADD COLUMN     "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "subscriptionPlan" "SubscriptionPlan" DEFAULT 'trial';
