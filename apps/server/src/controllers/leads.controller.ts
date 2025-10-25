import { Request, Response } from "express";
import { prisma } from "../db";
import { sendLeadEvent } from "../utils/webhooks";

export const assignLead = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { assigneeId } = req.body as { assigneeId: number };
    const lead = await prisma.lead.update({ where: { id }, data: { assigneeId }, include: { publication: true } });
    if (lead.publication?.companyId) await sendLeadEvent(lead.publication.companyId, 'lead.assigned', { id: lead.id, assigneeId });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'lead.assigned', 'Lead', String(lead.id), { assigneeId }); } catch {}
    res.json({ lead });
  } catch (e) {
    res.status(500).json({ message: 'Error al asignar lead' });
  }
};

export const closeLead = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status = 'closed', notes } = req.body as { status?: string; notes?: string };
    const lead = await prisma.lead.update({ where: { id }, data: { status, closedAt: new Date(), notes }, include: { publication: true } });
    if (lead.publication?.companyId) await sendLeadEvent(lead.publication.companyId, 'lead.closed', { id: lead.id, status });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'lead.closed', 'Lead', String(lead.id), { status }); } catch {}
    res.json({ lead });
  } catch (e) {
    res.status(500).json({ message: 'Error al cerrar lead' });
  }
};
