import { Request, Response } from "express";
import { prisma } from "../db";
import { sendLeadEvent } from "../utils/webhooks";
import crypto from "crypto";
import { seoPathFor } from "./seo.controller";

const RATE_LIMIT = Number(process.env.PUBLIC_API_RATE_LIMIT || 300);
const rateCounters = new Map<string, { count: number; reset: number }>();

function rateCheck(key: string) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  let bucket = rateCounters.get(key);
  if (!bucket || bucket.reset < now) {
    bucket = { count: 0, reset: now + windowMs };
  }
  bucket.count += 1;
  rateCounters.set(key, bucket);
  return { remaining: Math.max(0, RATE_LIMIT - bucket.count), reset: bucket.reset, allowed: bucket.count <= RATE_LIMIT };
}

function checkVersion(req: Request) {
  const v = (req.headers["x-api-version"] as string) || "1";
  return v === "1";
}

async function requireApiKey(req: Request, requiredScopes: string[] = []) {
  const apiKey = (req.headers["x-api-key"] || req.query["apiKey"]) as string | undefined;
  if (!apiKey) return null;
  const rec = await prisma.apiKey.findUnique({ where: { key: apiKey }, include: { company: true } });
  if (!rec || !rec.active) return null;
  if (requiredScopes.length) {
    const set = new Set(rec.scopes || []);
    for (const s of requiredScopes) if (!set.has(s)) return null;
  }
  const rl = rateCheck(apiKey);
  (req as any)._rate = rl;
  return rec;
}

function etagFor(s: string) { return 'W/"' + crypto.createHash('sha1').update(s).digest('hex') + '"'; }
function xmlEsc(s: string) { return s.replace(/[<>&"']/g, (c) => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;','\'':'&apos;' } as any)[c]); }
function buildPageLinks(req: Request, page: number, pageSize: number, total: number) {
  const url = new URL((req.protocol || 'http') + '://' + req.headers.host + (req.originalUrl || req.url));
  const setPage = (p: number) => { url.searchParams.set('page', String(p)); return url.toString(); };
  const last = Math.max(1, Math.ceil(total / pageSize));
  return { self: setPage(page), next: page < last ? setPage(page+1) : null, prev: page > 1 ? setPage(page-1) : null };
}
function setRateHeaders(res: Response, rl: any) { if (!rl) return; res.setHeader('X-RateLimit-Limit', RATE_LIMIT.toString()); res.setHeader('X-RateLimit-Remaining', String(rl.remaining)); res.setHeader('X-RateLimit-Reset', String(Math.floor(rl.reset/1000))); }
function sendError(res: Response, status: number, code: string, message: string, details?: any) { return res.status(status).json({ error: { code, message, details, traceId: res.req.headers['x-request-id'] || undefined } }); }

export const v1ListPublications = async (req: Request, res: Response) => {
  if (!checkVersion(req)) return sendError(res, 400, "invalid_version", "X-API-Version inválida");
  const key = await requireApiKey(req, ["read:publications"]);
  if (!key) return sendError(res, 401, "unauthorized", "API key inválida o sin scope");
  const { page = "1", pageSize = "20", companyId, agentId, q, operation, type, city, priceMin, priceMax, bedrooms, bathrooms, order, aptoProfesional, aptoCredito, mascotas, orientation, updatedSince } = req.query as any;
  const p = Math.max(1, parseInt(page));
  const ps = Math.min(100, Math.max(1, parseInt(pageSize)));

  const where: any = { status: "ACTIVE" };
  const cid = companyId ? Number(companyId) : key.companyId;
  where.companyId = cid;
  if (q) where.OR = [{ title: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }];
  if (operation) where.operation = operation;
  if (type) where.type = type;
  if (city) where.city = city;
  if (priceMin || priceMax) where.price = { gte: priceMin ? Number(priceMin) : undefined, lte: priceMax ? Number(priceMax) : undefined };
  if (bedrooms) where.bedrooms = { gte: Number(bedrooms) };
  if (bathrooms) where.bathrooms = { gte: Number(bathrooms) };
  if (agentId) where.authorId = Number(agentId);
  if (updatedSince) where.updatedAt = { gte: new Date(updatedSince) } as any;

  let orderBy: any = { updatedAt: "desc" };
  if (order === "price_asc") orderBy = { price: "asc" };
  else if (order === "price_desc") orderBy = { price: "desc" };
  else if (order === "featured") orderBy = [{ priority: "desc" }, { updatedAt: "desc" }];

  const needFeatures = Boolean(aptoProfesional || aptoCredito || mascotas || orientation);
  const [total, itemsRaw] = await prisma.$transaction([
    prisma.publication.count({ where }),
    prisma.publication.findMany({ where, skip: (p - 1) * ps, take: ps, orderBy,
      select: {
        id: true, slug: true, title: true, city: true, price: true, currency: true, type: true, operation: true, ogImageUrl: true, features: needFeatures as any,
        media: { select: { url: true }, orderBy: { ordering: 'asc' }, take: 1 }
      }
    }),
  ] as any);

  // add thumbnail image (first media or ogImageUrl or default)
  let items = (itemsRaw as any[]).map((p:any) => ({
    ...p,
    image: (p.media && p.media[0]?.url) || p.ogImageUrl || '/og-default.png'
  }));
  if (needFeatures) {
    items = items.filter((it) => {
      const f = (it.features || {}) as any;
      if (aptoProfesional && !f.apto_profesional) return false;
      if (aptoCredito && !f.apto_credito) return false;
      if (mascotas && !f.mascotas) return false;
      if (orientation && f.orientacion !== orientation) return false;
      return true;
    });
  }

  const latest = await prisma.publication.findFirst({ where, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } });
  const etag = etagFor(JSON.stringify({ latest: latest?.updatedAt?.toISOString() || 0, p, ps }));
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  res.setHeader('ETag', etag);
  setRateHeaders(res, (req as any)._rate);
  const links = buildPageLinks(req, p, ps, total);
  res.json({ data: items, meta: { page: p, pageSize: ps, total }, links });
};

export const v1GetPublication = async (req: Request, res: Response) => {
  if (!checkVersion(req)) return sendError(res, 400, "invalid_version", "X-API-Version inválida");
  const key = await requireApiKey(req, ["read:publications","read:media"]);
  if (!key) return sendError(res, 401, "unauthorized", "API key inválida o sin scope");
  const id = Number(req.params.id);
  const pub = await prisma.publication.findFirst({ where: { id, status: "ACTIVE", companyId: key.companyId }, include: { media: { orderBy: { ordering: 'asc' } } } });
  if (!pub) return sendError(res, 404, "not_found", "No encontrada");
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
  const host = req.headers.host;
  const seoUrl = `${proto}://${host}${await seoPathFor(pub as any)}`;
  const etag = etagFor(pub.updatedAt?.toISOString() || "0");
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  res.setHeader('ETag', etag);
  setRateHeaders(res, (req as any)._rate);
  res.json({ data: { ...pub, seoUrl } });
};

export const v1CreateLead = async (req: Request, res: Response) => {
  if (!checkVersion(req)) return sendError(res, 400, "invalid_version", "X-API-Version inválida");
  const key = await requireApiKey(req, ["create:leads"]);
  if (!key) return sendError(res, 401, "unauthorized", "API key inválida o sin scope");
  const { publicationId, name, email, phone, message, consent, utmSource, utmMedium, utmCampaign, honeypot } = req.body || {};
  if (!publicationId || !name) return sendError(res, 400, "invalid_request", "publicationId y name son obligatorios");
  if (honeypot) return sendError(res, 400, "spam_detected", "Spam");
  const pub = await prisma.publication.findFirst({ where: { id: Number(publicationId), companyId: key.companyId } });
  if (!pub) return sendError(res, 404, "not_found", "Publicación inválida");

  const idem = (req.headers['idempotency-key'] as string) || '';
  if (idem) {
    const existing = await prisma.lead.findFirst({ where: { idempotencyKey: idem } });
    if (existing) return res.status(201).json({ data: existing });
  }

  const assigneeId = pub.authorId ?? null;
  const slaDueAt = new Date(Date.now() + 1000 * 60 * 60 * 24);
  const lead = await prisma.lead.create({ data: {
    publicationId: pub.id,
    name, email, phone, message,
    consent: !!consent,
    channel: "api",
    utmSource, utmMedium, utmCampaign,
    assigneeId,
    slaDueAt,
    idempotencyKey: idem || null,
  }});
  await sendLeadEvent(key.companyId, 'lead.created', lead);
  // Notificación in‑app al asignado (campanita)
  try {
    const { sendWithTemplate } = await import('./notifications.controller');
    await sendWithTemplate(assigneeId || null, key.companyId, 'lead.new', { leadId: lead.id, publicationId: pub.id, name, phone, email });
  } catch {
    try {
      await prisma.notification.create({ data: { userId: assigneeId || null, companyId: key.companyId, type: 'lead.new', channel: 'in_app', payload: { leadId: lead.id, publicationId: pub.id, name, phone, email }, delivered: true } });
    } catch {}
  }
  setRateHeaders(res, (req as any)._rate);
  res.status(201).json({ data: lead });
};

// Feeds por empresa (JSON)
export const v1FeedJson = async (req: Request, res: Response) => {
  const key = await requireApiKey(req);
  if (!key) return sendError(res, 401, "unauthorized", "API key inválida");
  const companyId = Number(req.params.companyId);
  if (companyId !== key.companyId) return sendError(res, 403, "forbidden", "companyId inválido");
  const pubs = await prisma.publication.findMany({ where: { companyId, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } });
  const portal = (req.query as any).portal as string | undefined;
  const profile = await prisma.companyProfile.findUnique({ where: { userId: companyId } });
  let data: any[] = pubs;
  if (portal && (profile?.integrations as any)?.feedMappings?.[portal]) {
    const mapping = (profile!.integrations as any).feedMappings[portal] as Record<string,string>;
    data = pubs.map(p => {
      const out: any = {};
      for (const [k,v] of Object.entries(mapping)) out[k] = resolvePath(p, v);
      return out;
    });
  }
  const latest = pubs[0]?.updatedAt?.toISOString() || '0';
  const etag = etagFor(latest);
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  res.setHeader('ETag', etag);
  res.json({ data, meta: { companyId, portal: portal || null } });
};

export const v1FeedXml = async (req: Request, res: Response) => {
  const key = await requireApiKey(req);
  if (!key) return sendError(res, 401, "unauthorized", "API key inválida");
  const companyId = Number(req.params.companyId);
  if (companyId !== key.companyId) return sendError(res, 403, "forbidden", "companyId inválido");
  const pubs = await prisma.publication.findMany({ where: { companyId, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } });
  const profile = await prisma.companyProfile.findUnique({ where: { userId: companyId } });
  const portal = (req.query as any).portal as string | undefined;
  let items: string;
  if (portal && (profile?.integrations as any)?.feedMappings?.[portal]) {
    const mapping = (profile!.integrations as any).feedMappings[portal] as Record<string,string>;
    items = pubs.map((p) => {
      const tags = Object.entries(mapping).map(([k,v]) => `<${k}>${xmlEsc(String(resolvePath(p, v) ?? ''))}</${k}>`).join('');
      return `<item>${tags}</item>`;
    }).join('');
  } else {
    items = pubs.map(p => `<item><id>${p.id}</id><title>${xmlEsc(p.title)}</title><city>${xmlEsc(p.city || '')}</city><price>${p.price ?? ''}</price><currency>${xmlEsc(p.currency || '')}</currency></item>`).join('');
  }
  const xml = `<?xml version=\"1.0\" encoding=\"UTF-8\"?><feed>${items}</feed>`;
  res.setHeader('Content-Type', 'application/xml');
  res.send(xml);
};

function resolvePath(obj: any, path: string) {
  return path.split('.').reduce((acc, key) => (acc ? (acc as any)[key] : undefined), obj);
}
