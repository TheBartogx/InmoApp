import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";
import { prisma } from "../db";

declare global {
  namespace Express {
    interface Request {
      authUser?: { id: number; role: string } | null;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = (req.cookies as any)?.token;
    if (!token) return res.status(401).json({ message: "No autorizado" });
    const decoded = verifyToken(token);
    if (decoded.jti) {
      const sess = await prisma.session.findUnique({ where: { jti: decoded.jti } });
      if (!sess || sess.revoked) return res.status(401).json({ message: "Sesión inválida" });
    }
    const user = await prisma.user.findUnique({ where: { id: decoded.id }, select: { id: true, role: true } });
    if (!user) return res.status(401).json({ message: "No autorizado" });
    req.authUser = { id: user.id, role: user.role as any };
    next();
  } catch {
    return res.status(401).json({ message: "No autorizado" });
  }
}

export function requireRole(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = req.authUser;
    if (!u) return res.status(401).json({ message: "No autorizado" });
    if (!roles.includes(u.role)) return res.status(403).json({ message: "Prohibido" });
    next();
  };
}

