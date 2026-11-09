import { Server, Socket } from "socket.io";
import { Server as httpServer } from "http";
import { verifyAccessToken } from "../config/authentication";

let io: Server;

export interface DecodedToken {
  userId: string;
  role: string;
  email: string;
}

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

export const setupSocketIo = (httpServer: httpServer) => {
  const rawClientUrls = process.env.CLIENT_URL || "http://localhost:5173";
  const allowedOrigins = rawClientUrls.split(",").map((s) => s.trim().replace(/\/$/, ""));

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      let token = socket.handshake.auth?.token;

      // Extract from Authorization header if present
      if (!token && socket.handshake.headers?.authorization) {
        const parts = socket.handshake.headers.authorization.split(" ");
        if (parts.length === 2 && parts[0] === "Bearer") {
          token = parts[1];
        }
      }

      // Extract from HttpOnly cookie if present
      if (!token && socket.handshake.headers?.cookie) {
        const cookies = socket.handshake.headers.cookie.split(";").reduce((acc: Record<string, string>, c) => {
          const [k, v] = c.trim().split("=");
          if (k && v) acc[k] = decodeURIComponent(v);
          return acc;
        }, {});
        token = cookies["access_token"];
      }

      if (!token) {
        return next(new Error("Authentication token missing"));
      }

      const decodedToken = verifyAccessToken(token);
      socket.data.userId = (decodedToken as DecodedToken).userId;
      next();
    } catch (error) {
      console.log("Error authenticating socket:", error);
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const userId = socket.data.userId;
    console.log("A user connected via socket:", userId);

    // Auto-join the user's room upon authenticated connection
    if (userId) {
      socket.join(`join:${userId}`);
      socket.join(`user:${userId}`);
    }

    socket.on("join", (targetId: string) => {
      if (!targetId) return;
      socket.join(`join:${targetId}`);
      socket.join(`user:${targetId}`);
    });

    socket.on("leave", (targetId: string) => {
      if (!targetId) return;
      socket.leave(`join:${targetId}`);
      socket.leave(`user:${targetId}`);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected from socket:", userId);
    });
  });

  return io;
};

export const getIo = () => {
  if (!io) {
    throw new Error("Socket.IO not initialized");
  }
  return io;
};
