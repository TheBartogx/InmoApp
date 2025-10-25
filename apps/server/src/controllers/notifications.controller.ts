import { Request, Response } from "express";
import { prisma } from "../db";
import { sendEmail, sendPush } from "../utils/notifications";

export const listTemplates = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const companyId = u.role === 'ADMIN' ? Number((req.query as any).companyId) || undefined : (u.role === 'EMPRESA' ? u.id : undefined);
  const items = await prisma.notificationTemplate.findMany({ where: companyId ? { companyId } : undefined, orderBy: { createdAt: 'desc' } });
  res.json({ templates: items });
};

export const createTemplate = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const { type, channel, subject, body, active = true, companyId } = req.body || {};
  const data: any = { type, channel, subject: subject || null, body, active };
  if (u.role === 'ADMIN') data.companyId = companyId || null; else if (u.role === 'EMPRESA') data.companyId = u.id; else data.companyId = null;
  const t = await prisma.notificationTemplate.create({ data });
  res.status(201).json({ template: t });
};

export const updateTemplate = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const current = await prisma.notificationTemplate.findUnique({ where: { id } });
  if (!current) return res.status(404).json({ message: 'No encontrado' });
  if (u.role !== 'ADMIN' && current.companyId !== u.id) return res.status(403).json({ message: 'Prohibido' });
  const t = await prisma.notificationTemplate.update({ where: { id }, data: req.body || {} });
  res.json({ template: t });
};

export const deleteTemplate = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const current = await prisma.notificationTemplate.findUnique({ where: { id } });
  if (!current) return res.status(404).json({ message: 'No encontrado' });
  if (u.role !== 'ADMIN' && current.companyId !== u.id) return res.status(403).json({ message: 'Prohibido' });
  await prisma.notificationTemplate.delete({ where: { id } });
  res.json({ message: 'Eliminado' });
};

export const getPreferences = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const pref = await prisma.notificationPreference.findFirst({ where: { userId: u.id } });
  res.json({ preference: pref });
};

export const updatePreferences = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const data = req.body || {};
  let pref = await prisma.notificationPreference.findFirst({ where: { userId: u.id } });
  if (!pref) pref = await prisma.notificationPreference.create({ data: { userId: u.id, ...data } });
  else pref = await prisma.notificationPreference.update({ where: { id: pref.id }, data });
  res.json({ preference: pref });
};

export const listInApp = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const items = await prisma.notification.findMany({ where: { userId: u.id, read: false }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ notifications: items });
};

export const markRead = async (req: Request, res: Response) => {
  const u = (req as any).authUser;
  if (!u) return res.status(401).json({ message: 'No autorizado' });
  const id = Number(req.params.id);
  await prisma.notification.update({ where: { id }, data: { read: true, delivered: true } });
  res.json({ ok: true });
};

// Utility: send using templates (stub usage)
export async function sendWithTemplate(userId: number | null, companyId: number | null, type: string, payload: any) {
  const template = await prisma.notificationTemplate.findFirst({ where: { type, active: true, OR: [ { companyId }, { companyId: null } ] }, orderBy: { companyId: 'desc' } });
  if (!template) return;
  const channels = [template.channel];
  for (const ch of channels) {
    await prisma.notification.create({ data: { userId: userId || null, companyId: companyId || null, type, channel: ch, payload, delivered: ch === 'in_app', read: false } });
    if (ch === 'email' && userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user?.email) await sendEmail(user.email, template.subject || type, template.body || JSON.stringify(payload));
    }
    if (ch === 'push' && userId) {
      await sendPush(userId, template.subject || type, template.body || '');
    }
  }
}

