import jwt from "jsonwebtoken";
import { ENV } from "../env";

export const generateToken = (userId: number, jti?: string) => {
  const payload: any = { id: userId };
  if (jti) payload.jti = jti;
  return jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: "7d" });
};

export const verifyToken = (token: string) => {
  return jwt.verify(token, ENV.JWT_SECRET) as { id: number; jti?: string; iat: number; exp: number };
};
