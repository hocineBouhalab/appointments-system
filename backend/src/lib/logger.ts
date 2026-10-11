import pino, { Logger } from "pino";

const logger: Logger = pino({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  transport:
    process.env.NODE_ENV === "development"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            singleLine: false,
            ignore: "hostname, pid",
          },
        }
      : undefined,
});

export default logger;
