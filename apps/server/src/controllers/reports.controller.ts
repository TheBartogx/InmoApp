import { Request, Response } from "express";
import { prisma } from "../db";
// Lightweight CSV generator to avoid extra deps
function toCsv(rows: any[]): string {
  if (!rows || rows.length === 0) return "";
  const cols = Array.from(rows.reduce((set: Set<string>, r: any) => {
    Object.keys(r || {}).forEach(k => set.add(k));
    return set;
  }, new Set<string>()));
  const esc = (v: any) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const head = cols.map(esc).join(",");
  const body = rows.map(r => cols.map(c => esc((r as any)[c])).join(",")).join("\n");
  return head + "\n" + body;
}

function toDay(d: Date) {
  const x = new Date(d);
  x.setHours(0,0,0,0);
  return x.toISOString().slice(0,10);
}

export const summary = async (req: Request, res: Response) => {
  try {
    const { companyId, days = "30" } = req.query as any;
    const n = Math.min(180, Math.max(1, parseInt(days)));
    const since = new Date(Date.now() - n*24*60*60*1000);
    const wherePub: any = { updatedAt: { gte: since } };
    const whereLead: any = { createdAt: { gte: since } };
    if (companyId) { wherePub.companyId = Number(companyId); whereLead.publication = { companyId: Number(companyId) } as any; }

    const pubs = await prisma.publication.findMany({ where: wherePub, select: { id: true, status: true, updatedAt: true } });
    const leads = await prisma.lead.findMany({ where: whereLead, select: { id: true, createdAt: true, status: true } });
    const out: any = { publications: {}, leads: {}, totals: { pubs: pubs.length, leads: leads.length } };

    for (const p of pubs) {
      const day = toDay(p.updatedAt);
      out.publications[day] = (out.publications[day] || 0) + 1;
    }
    for (const l of leads) {
      const day = toDay(l.createdAt);
      out.leads[day] = (out.leads[day] || 0) + 1;
    }
    res.json(out);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error en reportes" });
  }
};

export const publicationMetrics = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const pub = await prisma.publication.findUnique({ where: { id }, select: { id: true, views: true, clicksPhone: true, clicksWhatsApp: true, shares: true, formSubmits: true, conversionRate: true, trafficSource: true, title: true } });
    if (!pub) return res.status(404).json({ message: 'No encontrada' });
    const ctrContact = (pub.views && (pub.clicksPhone + pub.clicksWhatsApp) > 0) ? (pub.clicksPhone + pub.clicksWhatsApp) / pub.views : 0;
    res.json({ metrics: { ...pub, ctrContact } });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const companyMetrics = async (req: Request, res: Response) => {
  try {
    const q = req.query as any;
    const companyId = Number(q.companyId);
    const since = q.since ? new Date(q.since) : new Date(Date.now() - 30*24*3600*1000);
    // Top listings por vistas
    const pubs = await prisma.publication.findMany({ where: { companyId, updatedAt: { gte: since } }, orderBy: { views: 'desc' }, select: { id: true, title: true, views: true, clicksPhone: true, clicksWhatsApp: true, shares: true }, take: 20 });
    // SLA y respuesta
    const leads = await prisma.lead.findMany({ where: { publication: { companyId }, createdAt: { gte: since } }, select: { id: true, createdAt: true, firstResponseAt: true, status: true } });
    const responded = leads.filter(l => l.firstResponseAt);
    const responseRate = leads.length ? responded.length / leads.length : 0;
    const slaTimes = responded.map(l => (new Date(l.firstResponseAt as any).getTime() - l.createdAt.getTime())/3600000);
    const avgSlaHours = slaTimes.length ? (slaTimes.reduce((a,b)=>a+b,0)/slaTimes.length) : 0;
    const conversions = leads.filter(l => l.status === 'closed').length;
    res.json({ topListings: pubs, responseRate, avgSlaHours, conversions, leadsCount: leads.length });
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};

export const exportCSV = async (req: Request, res: Response) => {
  try {
    const type = (req.query as any).type;
    let data: any[] = [];
    if (type === 'publications') {
      data = await prisma.publication.findMany({ select: { id: true, title: true, city: true, price: true, currency: true, views: true, clicksPhone: true, clicksWhatsApp: true, shares: true, updatedAt: true } });
    } else if (type === 'leads') {
      data = await prisma.lead.findMany({ select: { id: true, publicationId: true, name: true, email: true, phone: true, status: true, createdAt: true, firstResponseAt: true, closedAt: true } });
    } else {
      return res.status(400).json({ message: 'type inválido' });
    }
    const csv = toCsv(data);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${type}.csv`);
    res.send(csv);
  } catch (e) { res.status(500).json({ message: 'Error' }); }
};
