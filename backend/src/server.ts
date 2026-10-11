import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { setupSocketIo } from "./lib/socketio";
import { createServer } from "http";
import { globalLimiter } from "./middlewares/rateLimiter";

const app = express();

const httpServer = createServer(app);
setupSocketIo(httpServer);

app.use(cookieParser());
app.use(helmet());
app.use(globalLimiter);
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json());

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
