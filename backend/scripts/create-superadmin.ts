import "dotenv/config";
import { hashPassword } from "../src/config/authentication";

const createFirstSuperAdmin = async () => {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL must explicitly point to the intended database.");
  }
  let databaseName: string;
  let databaseHost: string;
  try {
    const parsedDatabaseUrl = new URL(databaseUrl);
    databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.slice(1));
    databaseHost = parsedDatabaseUrl.hostname.toLowerCase();
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }
  if (!["localhost", "127.0.0.1", "postgres"].includes(databaseHost)) {
    throw new Error("This bootstrap command only allows a local/test database host.");
  }
  if (process.env.SUPERADMIN_BOOTSTRAP_TARGET !== "test") {
    throw new Error("Set SUPERADMIN_BOOTSTRAP_TARGET=test to confirm this is a test database.");
  }
  if (
    !databaseName ||
    process.env.SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE !== databaseName
  ) {
    throw new Error(
      "Confirm the target database by setting SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE to its exact database name.",
    );
  }
  if (process.env.SUPERADMIN_BOOTSTRAP_CONFIRM !== "CREATE_FIRST_SUPERADMIN") {
    throw new Error(
      "Set SUPERADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPERADMIN to run this one-time account creation.",
    );
  }
  if (!email || !password) {
    throw new Error("Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD for this command.");
  }
  if (password.length < 14) {
    throw new Error("SUPERADMIN_PASSWORD must be at least 14 characters.");
  }

  if (databaseHost === "postgres") {
    const localDatabaseUrl = new URL(databaseUrl);
    localDatabaseUrl.hostname = "localhost";
    localDatabaseUrl.port = "5433";
    process.env.DATABASE_URL = localDatabaseUrl.toString();
  }

  const { prisma } = await import("../src/lib/prisma");
  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error("That email already belongs to an account; no changes were made.");
    }

    const existingSuperAdmin = await prisma.user.findFirst({
      where: { role: "superAdmin" },
      select: { id: true },
    });
    if (existingSuperAdmin) {
      throw new Error("A superadmin already exists; this one-time bootstrap was not run.");
    }

    await prisma.user.create({
      data: {
        email,
        password: await hashPassword(password),
        displayName: process.env.SUPERADMIN_DISPLAY_NAME?.trim() || "Platform Admin",
        role: "superAdmin",
        subscriptionPlan: null,
      },
    });

    console.log("The first superadmin account was created.");
  } finally {
    await prisma.$disconnect();
  }
};

createFirstSuperAdmin()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Superadmin bootstrap failed.",
    );
    process.exitCode = 1;
  });
