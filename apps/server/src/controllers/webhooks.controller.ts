import { Request, Response } from "express";
import { prisma } from "../db";

function getUserId(req: Request) { return (req as any).userId || null; }

async function getCurrentUser(req: Request) {
  // Middleware de auth rellena req.authUser
  if (!req.authUser) return null;
  return { id: req.authUser.id, role: req.authUser.role } as any;
}

export const listEndpoints = async (req: Request, res: Response) => {
  try {
    const me = await getCurrentUser(req);
    if (!me) return res.status(401).json({ message: 'No autorizado' });
    const companyId = me.role === 'ADMIN' ? (Number((req.query as any).companyId) || undefined) : me.id;
    const eps = await prisma.webhookEndpoint.findMany({ where: companyId ? { companyId } : undefined, orderBy: { createdAt: 'desc' } });
    res.json({ endpoints: eps });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const createEndpoint = async (req: Request, res: Response) => {
  try {
    const me = await getCurrentUser(req);
    if (!me) return res.status(401).json({ message: 'No autorizado' });
    const { url, secret, events, active = true, algo = 'sha256', sigHeader = 'X-Webhook-Signature', tsHeader = 'X-Webhook-Timestamp', clockSkewSec = 300 } = req.body || {};
    const companyId = me.role === 'ADMIN' ? (Number((req.body as any).companyId) || me.id) : me.id;
    const ep = await prisma.webhookEndpoint.create({ data: { url, secret, events: events || [], active, algo, sigHeader, tsHeader, clockSkewSec, companyId } });
    res.status(201).json({ endpoint: ep });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const updateEndpoint = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const me = await getCurrentUser(req);
    const data = req.body || {};
    const current = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'No encontrado' });
    if (me?.role !== 'ADMIN' && current.companyId !== me?.id) return res.status(403).json({ message: 'Prohibido' });
    if (me?.role !== 'ADMIN') {
      delete (data as any).companyId;
    }
    const ep = await prisma.webhookEndpoint.update({ where: { id }, data });
    res.json({ endpoint: ep });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const deleteEndpoint = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const me = await getCurrentUser(req);
    const current = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ message: 'No encontrado' });
    if (me?.role !== 'ADMIN' && current.companyId !== me?.id) return res.status(403).json({ message: 'Prohibido' });
    await prisma.webhookEndpoint.delete({ where: { id } });
    res.json({ message: 'Eliminado' });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const testDeliver = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const me = await getCurrentUser(req);
    const ep = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!ep) return res.status(404).json({ message: 'No encontrado' });
    if (me?.role !== 'ADMIN' && ep.companyId !== me?.id) return res.status(403).json({ message: 'Prohibido' });
    await prisma.webhookEvent.create({ data: { companyId: ep.companyId, endpointId: ep.id, eventType: 'test.event', payload: { ping: true, ts: new Date().toISOString() } } });
    res.json({ message: 'Enqueued' });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const listEvents = async (req: Request, res: Response) => {
  try {
    const q = req.query as any;
    const me = await getCurrentUser(req);
    const where: any = {};
    if (q.endpointId) where.endpointId = Number(q.endpointId);
    if (q.status) where.status = q.status;
    if (me?.role === 'EMPRESA') {
      // limitar a eventos de su empresa
      where.endpoint = { companyId: me.id } as any;
    }
    const page = Math.max(1, parseInt(q.page || '1'));
    const pageSize = Math.min(200, Math.max(1, parseInt(q.pageSize || '50')));
    const [total, events] = await Promise.all([
      prisma.webhookEvent.count({ where }),
      prisma.webhookEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page-1)*pageSize, take: pageSize }),
    ]);
    res.json({ events, meta: { page, pageSize, total } });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const getEventDetail = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const me = await getCurrentUser(req);
    const ev = await prisma.webhookEvent.findUnique({ where: { id }, include: { endpoint: true } });
    if (!ev) return res.status(404).json({ message: 'No encontrado' });
    if (me?.role !== 'ADMIN' && ev.endpoint.companyId !== me?.id) return res.status(403).json({ message: 'Prohibido' });
    res.json({ event: ev });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const retryEvent = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const me = await getCurrentUser(req);
    const ev = await prisma.webhookEvent.findUnique({ where: { id }, include: { endpoint: true } });
    if (!ev) return res.status(404).json({ message: 'No encontrado' });
    if (me?.role !== 'ADMIN' && ev.endpoint.companyId !== me?.id) return res.status(403).json({ message: 'Prohibido' });
    const updated = await prisma.webhookEvent.update({ where: { id }, data: { status: 'retrying', nextAttemptAt: new Date(), lastError: null } });
    res.json({ event: updated });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};
