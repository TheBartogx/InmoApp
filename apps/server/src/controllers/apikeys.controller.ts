import { Request, Response } from "express";
import { prisma } from "../db";
import crypto from "crypto";

export const listApiKeys = async (req: Request, res: Response) => {
  try {
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    if (!u) return res.status(401).json({ message: 'No autorizado' });
    const q = req.query as any;
    const where: any = {};
    if (u.role === 'EMPRESA') where.companyId = u.id;
    if (u.role === 'ADMIN' && q.companyId) where.companyId = Number(q.companyId);
    const items = await prisma.apiKey.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json({ keys: items });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const createApiKey = async (req: Request, res: Response) => {
  try {
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    if (!u) return res.status(401).json({ message: 'No autorizado' });
    const { companyId, scopes } = req.body || {};
    const data: any = {
      key: crypto.randomBytes(24).toString('hex'),
      companyId: u.role === 'ADMIN' ? (companyId || u.id) : u.id,
      scopes: Array.isArray(scopes) ? scopes : ["read:publications","read:media","create:leads"],
      active: true,
    };
    const rec = await prisma.apiKey.create({ data });
    res.status(201).json({ key: rec });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const updateApiKey = async (req: Request, res: Response) => {
  try {
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    if (!u) return res.status(401).json({ message: 'No autorizado' });
    const id = Number(req.params.id);
    const current = await prisma.apiKey.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'No encontrado' });
    if (u.role !== 'ADMIN' && current.companyId !== u.id) return res.status(403).json({ message: 'Prohibido' });
    const { scopes, active } = req.body || {};
    const rec = await prisma.apiKey.update({ where: { id }, data: { scopes, active } });
    res.json({ key: rec });
  } catch { res.status(500).json({ message: 'Error' }); }
};

export const deleteApiKey = async (req: Request, res: Response) => {
  try {
    const u = (req as any).authUser as { id:number; role:string }|undefined;
    if (!u) return res.status(401).json({ message: 'No autorizado' });
    const id = Number(req.params.id);
    const current = await prisma.apiKey.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'No encontrado' });
    if (u.role !== 'ADMIN' && current.companyId !== u.id) return res.status(403).json({ message: 'Prohibido' });
    await prisma.apiKey.delete({ where: { id } });
    res.json({ message: 'Eliminada' });
  } catch { res.status(500).json({ message: 'Error' }); }
};

