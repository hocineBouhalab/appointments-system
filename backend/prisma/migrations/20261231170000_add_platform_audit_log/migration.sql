CREATE TABLE "PlatformAuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "targetBusinessId" TEXT,
    "targetBusinessName" TEXT,
    "action" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlatformAuditLog_createdAt_idx"
    ON "PlatformAuditLog"("createdAt");

CREATE INDEX "PlatformAuditLog_targetBusinessId_createdAt_idx"
    ON "PlatformAuditLog"("targetBusinessId", "createdAt");
