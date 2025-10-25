import { Request, Response } from "express";
import { prisma } from "../db";
import jwt from "jsonwebtoken";
import { ENV } from "../env";
import { io, onlineUsers } from "../index"; // 👈 solo onlineUsers, ya no hay onlineSupport

// ======================================================
// 🧠 Función: crear o reutilizar una sala según contexto
// ======================================================
export const upsertRoomSmart = async (req: Request, res: Response) => {
    try {
        const token = req.cookies?.token;
        const payload = token ? (jwt.verify(token, ENV.JWT_SECRET) as { id: number }) : null;
        const me = payload ? await prisma.user.findUnique({ where: { id: payload.id } }) : null;

        const { guestName, guestEmail, guestId, target } = req.body;
        const targetUserId = target?.userId ?? req.body.targetUserId ?? null;


        // ======================================================
        // 🔹 CASO 1: INVITADO (no logueado)
        // ======================================================
        if (!me) {
            // busca soporte disponible (cualquiera con role=SOPORTE que esté online)
            const supportsOnline = Array.from(onlineUsers.keys());
            const soporte = await prisma.user.findFirst({
                where: { id: { in: supportsOnline }, role: "SOPORTE" },
            });

            // crea o reusa sala del invitado
            let room = await prisma.chatRoom.findFirst({
                where: { guestId, status: "OPEN" },
            });

            if (!room) {
                room = await prisma.chatRoom.create({
                    data: {
                        guestId,
                        guestName,
                        guestEmail,
                        topic: "Soporte",
                        targetUserId: soporte?.id ?? null,
                    },
                });
            }

            // mensaje del sistema si no hay soporte online
            if (!soporte) {
                await prisma.message.create({
                    data: {
                        roomId: room.id,
                        content: "No hay agentes de soporte conectados. Te responderemos a la brevedad.",
                        senderType: "SYSTEM",
                    },
                });
            }

            return res.json({
                room,
                supportOnline: Boolean(soporte),
            });
        }

        // ======================================================
        // 🔹 CASO 2: USUARIO LOGUEADO
        // ======================================================
        const role = me.role;

        // ADMIN → solo soporte
        if (role === "ADMIN") {
            const supportsOnline = Array.from(onlineUsers.keys());
            const soporte = await prisma.user.findFirst({
                where: { id: { in: supportsOnline }, role: "SOPORTE" },
            });

            let room = await prisma.chatRoom.findFirst({
                where: { userId: me.id, targetUserId: soporte?.id ?? undefined, status: "OPEN" },
            });

            if (!room) {
                room = await prisma.chatRoom.create({
                    data: { userId: me.id, targetUserId: soporte?.id ?? null, topic: "Soporte" },
                });
            }

            if (!soporte) {
                await prisma.message.create({
                    data: {
                        roomId: room.id,
                        content: "No hay agentes de soporte conectados. Te responderemos a la brevedad.",
                        senderType: "SYSTEM",
                    },
                });
            }

            return res.json({ room, supportOnline: Boolean(soporte) });
        }

        // SOPORTE → puede hablar con admin o responder chats entrantes
        if (role === "SOPORTE") {
            if (!targetUserId) {
                return res.status(400).json({ message: "Soporte no inicia nuevos chats sin destino." });
            }

            let room = await prisma.chatRoom.findFirst({
                where: {
                    OR: [
                        { userId: me.id, targetUserId },
                        { userId: targetUserId, targetUserId: me.id },
                    ],
                    status: "OPEN",
                },
            });

            if (!room) {
                const target = await prisma.user.findUnique({ where: { id: targetUserId } });
                room = await prisma.chatRoom.create({
                    data: { userId: me.id, targetUserId, topic: `Chat con ${target?.name}` },
                });
            }

            return res.json({ room });
        }

        // CLIENTE / EMPRESA → puede hablar con soporte o con su asignado
        let targetUser: any = null;
        if (targetUserId) {
            targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
        } else {
            // buscar un soporte online si no se eligió destino
            const supportsOnline = Array.from(onlineUsers.keys());
            targetUser = await prisma.user.findFirst({
                where: { id: { in: supportsOnline }, role: "SOPORTE" },
            });
        }

        let room = await prisma.chatRoom.findFirst({
            where: {
                OR: [
                    { userId: me.id, targetUserId: targetUser?.id, status: "OPEN" },
                    { userId: targetUser?.id, targetUserId: me.id, status: "OPEN" },
                ],
            },
        });


        if (!room) {
            room = await prisma.chatRoom.create({
                data: {
                    userId: me.id,
                    targetUserId: targetUser?.id ?? null,
                    topic: `Chat con ${targetUser?.name ?? "Soporte"}`,
                },
            });
        }

        if (!targetUser) {
            await prisma.message.create({
                data: {
                    roomId: room.id,
                    content: "El destinatario no está disponible. Te responderán a la brevedad.",
                    senderType: "SYSTEM",
                },
            });
        }

        return res.json({
            room,
            targetOnline: Boolean(targetUser),
        });
    } catch (err) {
        console.error("❌ Error en upsertRoomSmart:", err);
        res.status(500).json({ message: "Error al crear o recuperar sala" });
    }
};

// ======================================================
// 📜 Obtener mensajes de una sala
// ======================================================
export const getMessages = async (req: Request, res: Response) => {
    try {
        const { roomId } = req.params;
        const messages = await prisma.message.findMany({
            where: { roomId },
            orderBy: { createdAt: "asc" },
        });
        res.json({ messages });
    } catch (err) {
        console.error("❌ Error al obtener mensajes:", err);
        res.status(500).json({ message: "Error al obtener mensajes" });
    }
};
