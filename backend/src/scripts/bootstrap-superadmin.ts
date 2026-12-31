import { getSuperadminBootstrapConfig } from "./superadminBootstrapConfig";

async function main() {
  const config = getSuperadminBootstrapConfig();
  const [{ hashPassword }, { prisma }] = await Promise.all([
    import("../config/authentication"),
    import("../lib/prisma"),
  ]);
  const password = await hashPassword(config.password);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        WITH advisory_lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(73100421, 1)
        )
        SELECT 1 FROM advisory_lock
      `;

      const enumValue = await tx.$queryRaw<Array<{ present: boolean }>>`
        SELECT EXISTS (
          SELECT 1
          FROM pg_type AS type
          JOIN pg_enum AS value ON value.enumtypid = type.oid
          WHERE type.typname = 'UserRole'
            AND value.enumlabel = 'superAdmin'
        ) AS present
      `;
      if (!enumValue[0]?.present) {
        throw new Error(
          "The production database is missing UserRole.superAdmin; apply the relevant migration first.",
        );
      }

      const existingUser = await tx.user.findUnique({
        where: { email: config.email },
        select: { id: true },
      });
      if (existingUser) {
        throw new Error("That email already belongs to an account; no changes were made.");
      }

      const existingSuperadmin = await tx.user.findFirst({
        where: { role: "superAdmin" },
        select: { id: true },
      });
      if (existingSuperadmin) {
        throw new Error("A superadmin already exists; no changes were made.");
      }

      await tx.user.create({
        data: {
          email: config.email,
          password,
          displayName: config.displayName,
          role: "superAdmin",
          subscriptionPlan: null,
        },
      });
    });

    console.log(
      `The first superadmin account was created in database "${config.databaseName}".`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Superadmin bootstrap failed.",
    );
    process.exitCode = 1;
  });
}
