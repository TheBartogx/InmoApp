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

export const listFavorites = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const favs = await prisma.favorite.findMany({ where: { userId: uid }, select: { publicationId: true } });
  res.json({ publicationIds: favs.map(f => f.publicationId) });
};

export const addFavorite = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const pubId = Number(req.params.pubId);
  try {
    await prisma.favorite.create({ data: { userId: uid, publicationId: pubId } });
  } catch {}
  res.json({ ok: true });
};

export const removeFavorite = async (req: Request, res: Response) => {
  const uid = getAuth(req);
  if (!uid) return res.status(401).json({ message: "No autorizado" });
  const pubId = Number(req.params.pubId);
  await prisma.favorite.deleteMany({ where: { userId: uid, publicationId: pubId } });
  res.json({ ok: true });
};

