import { describe, expect, it } from "vitest";
import { getSuperadminBootstrapConfig } from "../scripts/superadminBootstrapConfig";

const validEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  DATABASE_URL:
    "postgresql://db-user:db-password@postgres:5432/appointmentSaaS_db?schema=public",
  SUPERADMIN_BOOTSTRAP_TARGET: "production",
  SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE: "appointmentSaaS_db",
  SUPERADMIN_BOOTSTRAP_CONFIRM: "CREATE_FIRST_SUPERADMIN",
  SUPERADMIN_EMAIL: " Admin@example.com ",
  SUPERADMIN_PASSWORD: "a-strong-password-123",
};

describe("getSuperadminBootstrapConfig", () => {
  it("only allows an explicitly confirmed production target", () => {
    expect(() =>
      getSuperadminBootstrapConfig({
        ...validEnvironment,
        NODE_ENV: "development",
      }),
    ).toThrow("This command can only run in production.");
    expect(() =>
      getSuperadminBootstrapConfig({
        ...validEnvironment,
        SUPERADMIN_BOOTSTRAP_TARGET: "test",
      }),
    ).toThrow("Set SUPERADMIN_BOOTSTRAP_TARGET=production to continue.");
  });

  it("requires the exact database name and confirmation phrase", () => {
    expect(() =>
      getSuperadminBootstrapConfig({
        ...validEnvironment,
        SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE: "wrong_database",
      }),
    ).toThrow("Confirm the target database");
    expect(() =>
      getSuperadminBootstrapConfig({
        ...validEnvironment,
        SUPERADMIN_BOOTSTRAP_CONFIRM: "",
      }),
    ).toThrow("Set SUPERADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPERADMIN");
  });

  it("normalizes the email and rejects weak passwords", () => {
    expect(getSuperadminBootstrapConfig(validEnvironment)).toMatchObject({
      databaseName: "appointmentSaaS_db",
      email: "admin@example.com",
    });
    expect(() =>
      getSuperadminBootstrapConfig({
        ...validEnvironment,
        SUPERADMIN_PASSWORD: "short",
      }),
    ).toThrow("SUPERADMIN_PASSWORD must be at least 14 characters.");
  });
});
