ALTER TABLE "User"
ADD COLUMN "subscriptionExpiresAt" TIMESTAMP(3);

UPDATE "User"
SET "subscriptionExpiresAt" = "createdAt" + INTERVAL '7 days'
WHERE "subscriptionPlan" = 'trial';
