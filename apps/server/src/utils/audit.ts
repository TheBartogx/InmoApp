import { prisma } from "../db";
import { Request } from "express";

export async function audit(req: Request, action: string, entityType: string, entityId: string, metadata?: any) {
  try {
    const actorId = (req as any).authUser?.id || null;
    const ip = (req.headers['x-forwarded-for'] as string) || req.ip;
    const userAgent = req.headers['user-agent'] as string | undefined;
    await prisma.auditLog.create({ data: { action, entityType, entityId, actorId: actorId || undefined, ip, userAgent, metadata } });
  } catch {}
}

