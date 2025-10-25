import { Request, Response } from "express";
import { prisma } from "../db";
import { audit } from "../utils/audit";

export const listIncidents = async (req: Request, res: Response) => {
  try {
    const q = req.query as any;
    const where: any = {};
    if (q.status) where.status = q.status;
    if (q.severity) where.severity = q.severity;
    if (q.type) where.type = q.type;
    if (q.companyId) where.companyId = Number(q.companyId);
    const page = Math.max(1, parseInt(q.page || '1'));
    const pageSize = Math.min(100, Math.max(1, parseInt(q.pageSize || '50')));
    const [total, items] = await Promise.all([
      prisma.incident.count({ where }),
      prisma.incident.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page-1)*pageSize, take: pageSize })
    ]);
    res.json({ incidents: items, meta: { page, pageSize, total } });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const createIncident = async (req: Request, res: Response) => {
  try {
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    const { companyId, type, severity, title, description, assignedToId } = req.body || {};
    const data: any = { type, severity, title, description: description || null, createdById: u?.id || null };
    if (assignedToId) data.assignedToId = Number(assignedToId);
    if (u?.role === 'ADMIN') { if (companyId) data.companyId = Number(companyId); }
    else if (u?.role === 'EMPRESA') { data.companyId = u.id; }
    const inc = await prisma.incident.create({ data });
    await audit(req, 'incident.created', 'Incident', String(inc.id));
    res.status(201).json({ incident: inc });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const updateIncident = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    const current = await prisma.incident.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'No encontrado' });
    if (u?.role === 'EMPRESA' && current.companyId !== u.id) return res.status(403).json({ message: 'Prohibido' });
    const { status, severity, assignedToId, title, description } = req.body || {};
    const data: any = {};
    if (status !== undefined) data.status = status;
    if (severity !== undefined) data.severity = severity;
    if (assignedToId !== undefined) data.assignedToId = assignedToId ? Number(assignedToId) : null;
    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description;
    const inc = await prisma.incident.update({ where: { id }, data });
    await audit(req, 'incident.updated', 'Incident', String(id), data);
    res.json({ incident: inc });
  } catch { res.status(500).json({ message: 'Error' }); }
};

