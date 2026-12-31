import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const isTestEnv = process.env.NODE_ENV === "test";

const ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || (isTestEnv ? "test_access_secret" : "");
const REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || (isTestEnv ? "test_refresh_secret" : "");

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error(
    "Missing required JWT_ACCESS_SECRET or JWT_REFRESH_SECRET environment variable.",
  );
}

export const hashPassword = async (password: string) => {
  return await bcrypt.hash(password, 10);
};

export const comparePasswords = async (password: string, hash: string) => {
  return await bcrypt.compare(password, hash);
};

export const generateTokens = (userId: string, role: string, email: string) => {
  const accessToken = jwt.sign({ userId, role, email }, ACCESS_SECRET, {
    expiresIn: "15m",
  });
  const refreshToken = jwt.sign({ userId, role, email }, REFRESH_SECRET, {
    expiresIn: "7d",
  });
  return { accessToken, refreshToken };
};

export const verifyAccessToken = (token: string) => {
  return jwt.verify(token, ACCESS_SECRET);
};

export const verifyRefreshToken = (token: string) => {
  return jwt.verify(token, REFRESH_SECRET);
};
