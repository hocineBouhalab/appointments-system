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
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        throw new Error("Authentication error");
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
    console.log("A user connected", socket.data.userId);

    socket.on("join", (userId: string) => {
      if (!userId) {
        return;
      }
      console.log("User joined", userId);
      socket.join(`join: ${userId}`);
    });

    socket.on("leave", (userId: string) => {
      if (!userId) {
        return;
      }
      console.log("User left", userId);
      socket.leave(`leave: ${userId}`);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected");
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
