import { Request, Response } from "express";
import { prisma } from "../db";

export const listLeads = async (req: Request, res: Response) => {
  try {
    const q = req.query as any;
    const where: any = {};
    if (q.status) where.status = q.status;
    if (q.publicationId) where.publicationId = Number(q.publicationId);
    if (q.assigneeId) where.assigneeId = Number(q.assigneeId);
    // Company scoping: EMPRESA solo ve leads de su empresa
    const u = (req as any).authUser as { id:number; role:string } | undefined;
    if (u?.role === 'EMPRESA') {
      where.publication = { companyId: u.id } as any;
    }
    const page = Math.max(1, parseInt(q.page || '1'));
    const pageSize = Math.min(100, Math.max(1, parseInt(q.pageSize || '50')));
    const [total, leads] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page-1)*pageSize, take: pageSize })
    ]);
    res.json({ leads, meta: { page, pageSize, total } });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};
