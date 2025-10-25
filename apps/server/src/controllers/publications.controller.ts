import { Request, Response } from "express";
import { prisma } from "../db";
import jwt from "jsonwebtoken";
import { ENV } from "../env";
import multer from "multer";
import path from "path";
import fs from "fs";
import QRCode from "qrcode";
import { sendPublicationEvent } from "../utils/webhooks";
import sharp from "sharp";

function getAuth(req: Request) {
  const token = req.cookies?.token;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET) as { id: number };
    return payload.id;
  } catch {
    return null;
  }
}

function canManagePublication(me: any, pub: any): boolean {
  if (!me) return false;
  if (me.role === "ADMIN" || me.role === "SOPORTE") return true;
  if (me.role === "CLIENTE") return pub.authorId === me.id;
  if (me.role === "EMPRESA") {
    return pub.companyId === me.id || pub.author?.assignedToId === me.id;
  }
  return false;
}

function slugifyBase(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

export const listPublications = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });

    const { q, status, operation, type, priceMin, priceMax, areaMin, areaMax, bedrooms, bathrooms, ambientes, neighborhood, condition, featured, publishedFrom, order } = req.query as any;

    const whereBase: any = {};
    if (q) whereBase.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
    ];
    if (status) whereBase.status = status;
    if (operation) whereBase.operation = operation;
    if (type) whereBase.type = type;
    if (neighborhood) whereBase.neighborhood = neighborhood;
    if (priceMin || priceMax) whereBase.price = { gte: priceMin ? Number(priceMin) : undefined, lte: priceMax ? Number(priceMax) : undefined };
    if (areaMin || areaMax) whereBase.totalArea = { gte: areaMin ? Number(areaMin) : undefined, lte: areaMax ? Number(areaMax) : undefined };
    if (bedrooms) whereBase.bedrooms = { gte: Number(bedrooms) };
    if (bathrooms) whereBase.bathrooms = { gte: Number(bathrooms) };
    if (ambientes) whereBase.ambientes = { gte: Number(ambientes) } as any;
    if (condition) whereBase.condition = condition;
    if (featured) whereBase.priority = { in: ["PREMIUM", "FEATURED"] as any };
    if (publishedFrom) whereBase.publishedAt = { gte: new Date(publishedFrom) };

    let where: any = whereBase;
    if (me.role === "CLIENTE") {
      where = { ...whereBase, authorId: me.id };
    } else if (me.role === "EMPRESA") {
      where = {
        ...whereBase,
        OR: [
          { companyId: me.id },
          { author: { assignedToId: me.id } },
        ],
      };
    }

    let orderBy: any = { updatedAt: "desc" };
    if (order === "price_asc") orderBy = { price: "asc" };
    else if (order === "price_desc") orderBy = { price: "desc" };
    else if (order === "featured") orderBy = [{ priority: "desc" }, { updatedAt: "desc" }];

    const needFeatures = Boolean((req.query as any).aptoProfesional || (req.query as any).aptoCredito || (req.query as any).mascotas || (req.query as any).orientation || (req.query as any).amenities);
    const pubsRaw = await prisma.publication.findMany({
      where,
      orderBy,
      select: {
        id: true, title: true, status: true, operation: true, type: true,
        price: true, currency: true, city: true, authorId: true, companyId: true,
        features: needFeatures as any,
      },
      take: order === 'relevance' ? 500 : undefined,
    });

    let pubs: any[] = pubsRaw as any[];
    // Manual features filters
    const { aptoProfesional, aptoCredito, mascotas: pets, orientation, amenities } = req.query as any;
    if (needFeatures) {
      pubs = pubs.filter((p) => {
        const f = (p.features || {}) as any;
        if (aptoProfesional && !f.apto_profesional) return false;
        if (aptoCredito && !f.apto_credito) return false;
        if (pets && !f.mascotas) return false;
        if (orientation && f.orientacion !== orientation) return false;
        if (amenities) {
          const arr = Array.isArray(amenities) ? amenities : String(amenities).split(',');
          for (const a of arr) if (!f[a]) return false;
        }
        return true;
      });
    }

    // Relevance scoring (simple) when order=relevance and q provided
    if (order === 'relevance' && q) {
      const qq = String(q).toLowerCase();
      pubs = [...pubs].sort((a, b) => {
        const sa = scoreDoc(a, qq);
        const sb = scoreDoc(b, qq);
        return sb - sa;
      });
    }

    res.json({ publications: pubs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al listar publicaciones" });
  }
};

export const getPublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    const id = Number(req.params.id);
    const pub = await prisma.publication.findUnique({
      where: { id },
      include: { author: true, media: { orderBy: { ordering: 'asc' } }, history: { orderBy: { timestamp: 'desc' }, take: 50 } },
    });
    if (!pub) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });
    res.json({ publication: pub });
  } catch (err) {
    res.status(500).json({ message: "Error" });
  }
};

export const createPublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });

    const { title, operation, type, price, currency, city, status } = req.body as any;
    if (!title || !operation || !type) {
      return res.status(400).json({ message: "title, operation y type son obligatorios" });
    }

    const slugBase = slugifyBase(title);
    const slug = `${slugBase}-${Date.now()}`;

    // Determinar companyId por rol
    let companyId: number | null = null;
    if (me.role === "EMPRESA") companyId = me.id;
    if (me.role === "CLIENTE" && me.assignedToId) companyId = me.assignedToId;

    // Moneda coherente (uppercase) y validación
    let normalizedCurrency = currency ? String(currency).toUpperCase() : null;
    const allowedCurrencies = new Set(["USD", "ARS", "EUR", "UYU", "BRL"]);
    if (normalizedCurrency && !allowedCurrencies.has(normalizedCurrency)) {
      return res.status(400).json({ message: "Moneda no soportada" });
    }

    // Reglas por operación
    if (operation === "ALQUILER") {
      const period = req.body.pricePeriod;
      if (!period) return res.status(400).json({ message: "ALQUILER requiere pricePeriod" });
    }

    // Detección básica de duplicados
    const totalArea = req.body.totalArea ? Number(req.body.totalArea) : null;
    const addr = req.body.address as string | undefined;
    const lat = req.body.lat ? Number(req.body.lat) : null;
    const lon = req.body.lon ? Number(req.body.lon) : null;
    if (city) {
      const similar = await prisma.publication.findMany({
        where: { operation, type, city },
        select: { id: true, address: true, city: true, totalArea: true, price: true, lat: true, lon: true },
        take: 50,
      });
      const priceNum = price ? Number(price) : null;
      const dup = similar.find((p) => {
        const areaClose = totalArea && p.totalArea ? Math.abs(p.totalArea - totalArea) <= (p.totalArea * 0.05) : false;
        const priceClose = priceNum && p.price ? Math.abs(p.price - priceNum) <= (p.price * 0.05) : false;
        const sameAddr = addr && p.address && p.address.toLowerCase() === addr.toLowerCase();
        const geoClose = lat && lon && p.lat && p.lon ? (Math.abs(p.lat - lat) < 0.0005 && Math.abs(p.lon - lon) < 0.0005) : false;
        return (areaClose && priceClose) && (sameAddr || geoClose);
      });
      if (dup) return res.status(409).json({ message: "Posible publicación duplicada", duplicateId: dup.id });
    }

    // Direccion mínima con geocoding pendiente
    if (addr && city && !lat && !lon) {
      await prisma.systemEvent.create({ data: { level: "info", code: "GEOCODING_REQUIRED", message: `Geocodificar publicación '${title}'`, details: { address: addr, city } as any } as any });
    }

    // Moderación simple
    const badWords = ["insulto", "ofensivo"];
    const desc: string | undefined = req.body.description;
    const text = `${title} ${desc || ""}`.toLowerCase();
    const flagged = badWords.some((w) => text.includes(w));
    let finalStatus = status || "DRAFT";
    if (flagged && me.role === "CLIENTE") finalStatus = "REVIEW";

    const created = await prisma.publication.create({
      data: {
        title,
        slug,
        operation,
        type,
        price: price ?? null,
        currency: normalizedCurrency ?? null,
        city: city ?? null,
        status: finalStatus as any,
        authorId: me.id,
        companyId,
        tags: [],
      },
      select: { id: true, title: true, status: true, operation: true, type: true, companyId: true },
    });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'publication.created', 'Publication', String(created.id)); } catch {}
    if (flagged) {
      await prisma.publicationHistory.create({ data: { publicationId: created.id, action: "moderation_flag", actorId: me.id, data: { reason: "Contenido potencialmente inapropiado" } } });
    }
    if (created.companyId) await sendPublicationEvent(created.companyId, 'publication.created', created);
    res.status(201).json({ publication: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al crear publicación" });
  }
};

export const updatePublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    const id = Number(req.params.id);

    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });

    const data: any = {};
    const { title, price, currency, city, status, operation, type, companyId } = req.body as any;
    if (title !== undefined) data.title = title;
    if (price !== undefined) data.price = price;
    if (currency !== undefined) {
      const cur = String(currency).toUpperCase();
      const allowed = new Set(["USD", "ARS", "EUR", "UYU", "BRL"]);
      if (!allowed.has(cur)) return res.status(400).json({ message: "Moneda no soportada" });
      data.currency = cur;
    }
    if (city !== undefined) data.city = city;
    if (status !== undefined) data.status = status;
    if (operation !== undefined) data.operation = operation;
    if (type !== undefined) data.type = type;

    // Cambios de empresa con permisos
    if (companyId !== undefined) {
      if (me.role === "ADMIN" || me.role === "SOPORTE") {
        data.companyId = companyId;
      } else if (me.role === "EMPRESA") {
        if (Number(companyId) !== me.id) return res.status(403).json({ message: "EMPRESA solo puede asignarse a sí misma" });
        data.companyId = me.id;
      } else {
        return res.status(403).json({ message: "CLIENTE no puede cambiar empresa" });
      }
    }

    // Histórico de precios
    if (data.price !== undefined && data.price !== pub.price) {
      await prisma.publicationHistory.create({ data: { publicationId: id, action: "price_changed", actorId: me.id, data: { from: pub.price, to: data.price } } });
    }

    // Duplicados si cambian campos relevantes
    const addr = (data.address ?? pub.address) as string | undefined;
    const lat = (data.lat ?? pub.lat) as number | undefined as any;
    const lon = (data.lon ?? pub.lon) as number | undefined as any;
    const totalArea = (data.totalArea ?? pub.totalArea) as number | undefined as any;
    const priceNum = (data.price ?? pub.price) as number | undefined as any;
    if ((addr || (lat && lon)) && totalArea && priceNum) {
      const similar = await prisma.publication.findMany({ where: { operation: (data.operation ?? pub.operation), type: (data.type ?? pub.type), city: (data.city ?? pub.city) || undefined, NOT: { id } }, select: { id: true, address: true, city: true, totalArea: true, price: true, lat: true, lon: true }, take: 50 });
      const dup = similar.find((p) => {
        const areaClose = totalArea && p.totalArea ? Math.abs(p.totalArea - (totalArea as number)) <= (p.totalArea * 0.05) : false;
        const priceClose = priceNum && p.price ? Math.abs(p.price - (priceNum as number)) <= (p.price * 0.05) : false;
        const sameAddr = addr && p.address && (data.city ?? pub.city) && p.city && p.address.toLowerCase() === addr.toLowerCase() && p.city.toLowerCase() === ((data.city ?? pub.city) as string).toLowerCase();
        const geoClose = lat && lon && p.lat && p.lon ? (Math.abs(p.lat - (lat as number)) < 0.0005 && Math.abs(p.lon - (lon as number)) < 0.0005) : false;
        return (areaClose && priceClose) && (sameAddr || geoClose);
      });
      if (dup) return res.status(409).json({ message: "Posible publicación duplicada", duplicateId: dup.id });
    }

    const prev = pub;
    const updated = await prisma.publication.update({ where: { id }, data });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'publication.updated', 'Publication', String(id), { data }); } catch {}
    if (updated.companyId) await sendPublicationEvent(updated.companyId, 'publication.updated', { id: updated.id });
    res.json({ publication: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al actualizar" });
  }
};

export const deletePublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    const id = Number(req.params.id);
    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });
    const deleted = await prisma.publication.delete({ where: { id } });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'publication.deleted', 'Publication', String(id)); } catch {}
    if (deleted.companyId) await sendPublicationEvent(deleted.companyId, 'publication.deleted', { id });
    res.json({ message: "Eliminada" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al eliminar" });
  }
};

// ---------- State transitions with history ----------
export const transitionPublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });

    const id = Number(req.params.id);
    const { status, note } = req.body as { status: string; note?: string };
    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub) return res.status(404).json({ message: "No encontrada" });

    // Moderation: if author requiresModeration, CLIENTE can send REVIEW; EMPRESA/SOPORTE/ADMIN can set ACTIVE.
    if (me.role === "CLIENTE") {
      if (status !== "REVIEW" && status !== "PAUSED" && status !== "DRAFT") {
        return res.status(403).json({ message: "Transición no permitida" });
      }
    }
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });

    const updated = await prisma.publication.update({ where: { id }, data: { status: status as any, publishedAt: status === "ACTIVE" ? new Date() : pub.publishedAt } });
    await prisma.publicationHistory.create({ data: { publicationId: id, action: `status:${pub.status}->${status}`, actorId: me.id, data: note ? { note } : undefined } });
    try { const { audit } = await import('../utils/audit'); await audit(req, 'publication.status_changed', 'Publication', String(id), { from: (pub as any).status, to: status }); } catch {}
    if (updated.companyId) await sendPublicationEvent(updated.companyId, 'publication.status_changed', { id, from: (pub as any).status, to: status });
    res.json({ publication: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error en transición" });
  }
};

// ---------- Duplicate as template ----------
export const duplicatePublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    const id = Number(req.params.id);
    const pub = await prisma.publication.findUnique({ where: { id } });
    if (!pub || !me) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });
    const base = slugifyBase(pub.title) || "publicacion";
    const created = await prisma.publication.create({
      data: {
        ...pub,
        id: undefined as any,
        slug: `${base}-${Date.now()}`,
        code: null,
        shortCode: null,
        status: "DRAFT" as any,
        createdAt: new Date(),
        updatedAt: new Date(),
        publishedAt: null,
        expiresAt: null,
        scheduledAt: null,
      },
    } as any);
    res.status(201).json({ publication: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al duplicar" });
  }
};

// ---------- Schedule publication ----------
export const schedulePublication = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    const id = Number(req.params.id);
    const { scheduledAt } = req.body as { scheduledAt: string };
    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub || !me) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });
    const when = new Date(scheduledAt);
    const updated = await prisma.publication.update({ where: { id }, data: { scheduledAt: when, status: "REVIEW" as any } });
    await prisma.publicationHistory.create({ data: { publicationId: id, action: `schedule:${when.toISOString()}`, actorId: me.id } });
    res.json({ publication: updated });
  } catch (err) {
    res.status(500).json({ message: "Error al programar" });
  }
};

// ---------- Media management ----------
const uploadDir = path.resolve(process.cwd(), "data/uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});
function fileFilter(_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.mimetype)) return cb(new Error("Tipo de archivo no permitido"));
  cb(null, true);
}
export const mediaUploader = multer({ storage, fileFilter, limits: { fileSize: 8 * 1024 * 1024 } });

export const uploadMedia = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    const id = Number(req.params.id);
    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub || !me) return res.status(404).json({ message: "No encontrada" });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: "Prohibido" });

    const files = (req as any).files as Express.Multer.File[];
    const count = await prisma.publicationMedia.count({ where: { publicationId: id } });
    const MAX_MEDIA = 30;
    if (count + files.length > MAX_MEDIA) {
      return res.status(400).json({ message: `Límite de imágenes excedido (${MAX_MEDIA})` });
    }
    const created = [] as any[];
    const kindParam = (req.query.kind as string) || (req.body as any)?.kind || 'IMAGE';
    const allowedKinds = new Set(['IMAGE','PLAN','TOUR360','VIDEO','DOC']);
    const mediaKind = allowedKinds.has(kindParam) ? kindParam : 'IMAGE';
    for (const f of files) {
      const inputPath = f.path;
      const base = path.basename(inputPath, path.extname(inputPath));
      const outPath = path.join(path.dirname(inputPath), `${base}.webp`);
      try {
        await sharp(inputPath).resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 80 }).toFile(outPath);
        fs.unlinkSync(inputPath);
      } catch (e) {
        console.error("sharp error", e);
      }
      const rec = await prisma.publicationMedia.create({ data: { publicationId: id, url: `/uploads/${path.basename(outPath)}`, kind: mediaKind as any } });
      created.push(rec);
    }
    res.status(201).json({ media: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al subir media" });
  }
};

export const reorderMedia = async (req: Request, res: Response) => {
  try {
    const { orders } = req.body as { orders: { id: number; ordering: number }[] };
    for (const o of orders) {
      await prisma.publicationMedia.update({ where: { id: o.id }, data: { ordering: o.ordering } });
    }
    res.json({ message: "Orden actualizado" });
  } catch (err) {
    res.status(500).json({ message: "Error al reordenar" });
  }
};

export const toggleWatermark = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.mediaId);
    const { watermark } = req.body as { watermark: boolean };
    const updated = await prisma.publicationMedia.update({ where: { id }, data: { watermark } });
    res.json({ media: updated });
  } catch (err) {
    res.status(500).json({ message: "Error al actualizar marca de agua" });
  }
};

export const deleteMedia = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.mediaId);
    await prisma.publicationMedia.delete({ where: { id } });
    res.json({ message: "Eliminado" });
  } catch (err) {
    res.status(500).json({ message: "Error al eliminar media" });
  }
};

// ---------- Sharing (short link + QR) ----------
export const getShareInfo = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { utm_source, utm_medium, utm_campaign } = req.query as any;
    const pub = await prisma.publication.findUnique({ where: { id } });
    if (!pub) return res.status(404).json({ message: "No encontrada" });
    let shortCode = pub.shortCode;
    if (!shortCode) {
      shortCode = Math.random().toString(36).slice(2, 8);
      await prisma.publication.update({ where: { id }, data: { shortCode } });
    }
    const baseUrl = `https://inmoapi.example/p/${shortCode}`; // placeholder público
    const url = new URL(baseUrl);
    if (utm_source) url.searchParams.set("utm_source", utm_source);
    if (utm_medium) url.searchParams.set("utm_medium", utm_medium);
    if (utm_campaign) url.searchParams.set("utm_campaign", utm_campaign);
    const qrDataUrl = await QRCode.toDataURL(url.toString());
    const og = { title: pub.ogTitle || pub.title, description: pub.ogDescription || pub.seoDescription || "", image: pub.ogImageUrl || null };
    res.json({ url: url.toString(), qrDataUrl, og });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error compartiendo" });
  }
};

function scoreDoc(d: any, q: string): number {
  const t = (d.title || '').toLowerCase();
  const c = (d.city || '').toLowerCase();
  let s = 0;
  if (t === q) s += 100;
  if (c === q) s += 80;
  if (t.startsWith(q)) s += 60;
  if (t.includes(q)) s += 40;
  if (c.includes(q)) s += 30;
  return s;
}

// ---------- Tracking metrics ----------
export const trackPublication = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { event, source } = req.query as any; // event: view|click_phone|click_whatsapp|share
    const data: any = {};
    if (event === 'view') data.views = { increment: 1 };
    if (event === 'click_phone') data.clicksPhone = { increment: 1 };
    if (event === 'click_whatsapp') data.clicksWhatsApp = { increment: 1 };
    if (event === 'share') data.shares = { increment: 1 };
    if (source) data.trafficSource = String(source);
    await prisma.publication.update({ where: { id }, data });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ message: 'Error' });
  }
};

// ---------- Attach media by external link (video/tour/doc) ----------
export const attachMediaLink = async (req: Request, res: Response) => {
  try {
    const authId = getAuth(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    const id = Number(req.params.id);
    const { url, kind } = req.body as { url: string; kind: 'VIDEO'|'TOUR360'|'DOC'|'IMAGE'|'PLAN' };
    if (!url) return res.status(400).json({ message: 'url requerida' });
    const pub = await prisma.publication.findUnique({ where: { id }, include: { author: true } });
    if (!pub || !me) return res.status(404).json({ message: 'No encontrada' });
    if (!canManagePublication(me, pub)) return res.status(403).json({ message: 'Prohibido' });
    const allowed = new Set(['VIDEO','TOUR360','DOC','IMAGE','PLAN']);
    const k = allowed.has(kind as any) ? kind : 'VIDEO';
    const rec = await prisma.publicationMedia.create({ data: { publicationId: id, url, kind: k as any } });
    res.status(201).json({ media: rec });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Error al adjuntar link' });
  }
};

