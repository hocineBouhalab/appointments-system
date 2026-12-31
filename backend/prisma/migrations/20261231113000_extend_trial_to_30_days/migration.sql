UPDATE "User"
SET "subscriptionExpiresAt" = "createdAt" + INTERVAL '30 days'
WHERE "subscriptionPlan" = 'trial';
