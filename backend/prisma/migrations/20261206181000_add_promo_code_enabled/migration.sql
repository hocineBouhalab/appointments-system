-- AlterTable
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "promoCodeEnabled" BOOLEAN NOT NULL DEFAULT true;
