import { Request, Response } from "express";
import { prisma } from "../db";
import { audit } from "../utils/audit";

export const createReport = async (req: Request, res: Response) => {
  try {
    const { type, message, publicationId, mediaId } = req.body || {};
    const reporterId = (req as any).authUser?.id || null;
    const r = await prisma.userReport.create({ data: { type, message, publicationId: publicationId ?? null, mediaId: mediaId ?? null, reporterId: reporterId ?? undefined } });
    await audit(req, 'report.created', 'UserReport', String(r.id));
    // enqueue review item
    await prisma.reviewItem.create({ data: { status: 'PENDING', reportId: r.id, publicationId: r.publicationId ?? null, mediaId: r.mediaId ?? null } });
    res.status(201).json({ report: r });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const listReviewQueue = async (req: Request, res: Response) => {
  try {
    const q = req.query as any;
    const status = q.status || 'PENDING';
    const items = await prisma.reviewItem.findMany({ where: { status }, orderBy: { createdAt: 'asc' }, take: 200, include: { report: true } });
    res.json({ items });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const bulkModerate = async (req: Request, res: Response) => {
  try {
    const { ids, action, reason } = req.body as { ids: number[]; action: 'APPROVE'|'REJECT'; reason?: string };
    const reviewerId = (req as any).authUser?.id || null;
    const data: any = { status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', reason: reason || null, reviewerId: reviewerId ?? undefined };
    await prisma.reviewItem.updateMany({ where: { id: { in: ids } }, data });
    for (const id of ids) await audit(req, 'moderation.action', 'ReviewItem', String(id), { action, reason });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: 'Error' }); }
};

