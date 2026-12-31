import { Writable } from "node:stream";
import express from "express";
import pino from "pino";
import pinoHttp from "pino-http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { requestLogRedactions } from "../middlewares/requestLogger";

describe("request logger redaction", () => {
  it("does not log auth cookies or authorization headers", async () => {
    const output: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        output.push(chunk.toString());
        callback();
      },
    });
    const app = express();
    app.use(
      pinoHttp({
        logger: pino({}, destination),
        redact: requestLogRedactions,
      }),
    );
    app.get("/private", (_req, res) => {
      res.setHeader("Set-Cookie", "refresh_token=response-secret; HttpOnly");
      res.status(204).end();
    });

    await request(app)
      .get("/private")
      .set("Authorization", "Bearer authorization-secret")
      .set("Cookie", "refresh_token=request-secret");
    await new Promise((resolve) => setImmediate(resolve));

    const logs = output.join("");
    expect(logs).not.toContain("authorization-secret");
    expect(logs).not.toContain("request-secret");
    expect(logs).not.toContain("response-secret");
    expect(logs).toContain("[REDACTED]");
  });
});
