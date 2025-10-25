import { Request, Response } from "express";
import { prisma } from "../db";
import jwt from "jsonwebtoken";
import { ENV } from "../env";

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

export const listSavedSearches = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const items = await prisma.savedSearch.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" } });
  res.json({ searches: items });
};

export const createSavedSearch = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const { name, params, notifyEmail = true, notifyPush = false, frequency = "immediate" } = req.body || {};
  if (!params) return res.status(400).json({ message: "params requerido" });
  const created = await prisma.savedSearch.create({ data: { userId: uid, name: name || null, params, notifyEmail, notifyPush, frequency } });
  res.status(201).json({ search: created });
};

export const deleteSavedSearch = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const id = Number(req.params.id);
  const rec = await prisma.savedSearch.findUnique({ where: { id } });
  if (!rec || rec.userId !== uid) return res.status(404).json({ message: "No encontrado" });
  await prisma.savedSearch.delete({ where: { id } });
  res.json({ message: "Eliminado" });
};

function buildWhereFromParams(raw: any) {
  const p = raw || {};
  const where: any = { status: "ACTIVE" };
  if (p.q) where.OR = [{ title: { contains: p.q, mode: "insensitive" } }, { city: { contains: p.q, mode: "insensitive" } }];
  if (p.operation) where.operation = p.operation;
  if (p.type) where.type = p.type;
  if (p.city) where.city = p.city;
  if (p.neighborhood) where.neighborhood = p.neighborhood;
  if (p.priceMin || p.priceMax) where.price = { gte: p.priceMin ? Number(p.priceMin) : undefined, lte: p.priceMax ? Number(p.priceMax) : undefined };
  if (p.areaMin || p.areaMax) where.totalArea = { gte: p.areaMin ? Number(p.areaMin) : undefined, lte: p.areaMax ? Number(p.areaMax) : undefined };
  if (p.bedrooms) where.bedrooms = { gte: Number(p.bedrooms) };
  if (p.bathrooms) where.bathrooms = { gte: Number(p.bathrooms) };
  if (p.ambientes) where.ambientes = { gte: Number(p.ambientes) } as any;
  if (p.condition) where.condition = p.condition;
  if (p.publishedFrom) where.publishedAt = { gte: new Date(p.publishedFrom) };
  if (p.featured) where.priority = { in: ["PREMIUM", "FEATURED"] as any };
  if (p.aptoProfesional) where.features = { path: ["apto_profesional"], equals: true } as any;
  if (p.aptoCredito) where.features = { path: ["apto_credito"], equals: true } as any;
  if (p.pets) where.features = { path: ["mascotas"], equals: true } as any;
  if (p.orientation) where.features = { path: ["orientacion"], equals: p.orientation } as any;
  if (p.amenities && Array.isArray(p.amenities)) {
    where.AND = (where.AND || []).concat(p.amenities.map((a: string) => ({ features: { path: [a], equals: true } }))) as any;
  }
  return where;
}

export const runSavedSearch = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const id = Number(req.params.id);
  const rec = await prisma.savedSearch.findUnique({ where: { id } });
  if (!rec || rec.userId !== uid) return res.status(404).json({ message: "No encontrado" });
  const where = buildWhereFromParams(rec.params);
  const since = rec.lastRunAt ? { gte: rec.lastRunAt } : undefined;
  if (since) (where as any).updatedAt = since;
  const items = await prisma.publication.findMany({ where, orderBy: { updatedAt: "desc" }, take: 100 });
  await prisma.savedSearch.update({ where: { id }, data: { lastRunAt: new Date() } });
  // TODO enviar email/push real
  res.json({ matches: items });
};

