import { z } from "zod";

export interface SuperadminBootstrapConfig {
  databaseName: string;
  email: string;
  password: string;
  displayName: string;
}

export function getSuperadminBootstrapConfig(
  env: NodeJS.ProcessEnv = process.env,
): SuperadminBootstrapConfig {
  if (env.NODE_ENV !== "production") {
    throw new Error("This command can only run in production.");
  }
  if (env.SUPERADMIN_BOOTSTRAP_TARGET !== "production") {
    throw new Error("Set SUPERADMIN_BOOTSTRAP_TARGET=production to continue.");
  }

  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must explicitly point to the intended database.");
  }

  let databaseName: string;
  try {
    const parsedUrl = new URL(databaseUrl);
    if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
      throw new Error();
    }
    databaseName = decodeURIComponent(parsedUrl.pathname.slice(1));
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (
    !databaseName ||
    env.SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE !== databaseName
  ) {
    throw new Error(
      "Confirm the target database by setting SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE to its exact database name.",
    );
  }
  if (env.SUPERADMIN_BOOTSTRAP_CONFIRM !== "CREATE_FIRST_SUPERADMIN") {
    throw new Error(
      "Set SUPERADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPERADMIN to continue.",
    );
  }

  const parsedEmail = z.string().trim().email().safeParse(env.SUPERADMIN_EMAIL);
  if (!parsedEmail.success) {
    throw new Error("Set SUPERADMIN_EMAIL to a valid email address.");
  }

  const password = env.SUPERADMIN_PASSWORD;
  if (!password || password.length < 14) {
    throw new Error("SUPERADMIN_PASSWORD must be at least 14 characters.");
  }

  return {
    databaseName,
    email: parsedEmail.data.toLowerCase(),
    password,
    displayName: env.SUPERADMIN_DISPLAY_NAME?.trim() || "Platform Admin",
  };
}
