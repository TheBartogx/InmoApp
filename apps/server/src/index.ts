import http from "http";
import { Server } from "socket.io";
import app from "./app";
import { ENV } from "./env";
import { prisma } from "./db";
import * as cookie from "cookie";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { sendPublicationEvent } from "./utils/webhooks";
import jwt from "jsonwebtoken";

// ================================
// 🔌 Listas en memoria de usuarios online
// ================================
const onlineUsers = new Map<number, string>(); // userId → socket.id

// ================================
// 🚀 Inicialización del servidor HTTP + Socket.IO
// ================================
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173"], // Frontend
    credentials: true,
  },
});

// ================================
// 🔐 Middleware de autenticación opcional y tolerante
// ================================
io.use((socket, next) => {
  try {
    // 👇 Log de depuración
    console.log("🍪 Headers del socket:", socket.handshake?.headers);
    console.log("🍪 Cookies recibidas:", socket.handshake?.headers?.cookie);

    const rawCookies = socket.handshake?.headers?.cookie as string;


    // ⚠️ Si no hay cookies, seguir como invitado sin error
    if (!rawCookies || typeof rawCookies !== "string") {
      (socket as any).userId = null;
      return next();
    }

    let parsedCookies: Record<string, string> = {};

    try {
      // Normalizamos el header y evitamos errores por espacios
      const cleanCookies = rawCookies.trim().replace(/; +/g, "; ");
      parsedCookies = cookie.parse(cleanCookies) as Record<string, string>;
    } catch (err) {
      console.warn("⚠️ Error parseando cookies del socket:", err);
    }



    const token = parsedCookies?.token;
    if (!token) {
      (socket as any).userId = null;
      return next();
    }

    try {
      const payload = jwt.verify(token, ENV.JWT_SECRET) as { id: number };
      console.log("✅ JWT válido, ID:", payload.id);
      (socket as any).userId = payload.id;
    } catch (jwtErr) {
      console.warn("⚠️ Token JWT inválido o expirado:", jwtErr);
      (socket as any).userId = null;
    }


    next();
  } catch (err) {
    console.warn("⚠️ Error en auth de socket (capturado globalmente):", err);
    (socket as any).userId = null;
    next();
  }
});



// ================================
// 📡 Evento principal de conexión
// ================================
io.on("connection", async (socket) => {
  const userId: number | null = (socket as any).userId ?? null;

  if (userId) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, role: true },
      });

      if (user) {
        onlineUsers.set(user.id, socket.id);
        console.log(`✅ ${user.name} (${user.role}) conectado`);
        await broadcastPresence();
      }
    } catch (err) {
      console.error("❌ Error al registrar conexión:", err);
    }
  } else {
    console.log("👤 Invitado conectado al socket");
  }

  // ================================
  // ✉️ Unirse a sala
  // ================================
  socket.on("chat:join", ({ roomId }) => {
    socket.join(roomId);
  });

  // ================================
  // 💬 Enviar mensaje
  // ================================
  socket.on(
    "chat:message",
    async ({
      roomId,
      content,
      guestId,
    }: {
      roomId: string;
      content: string;
      guestId?: string;
    }) => {
      try {
        const sender = userId
          ? await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, role: true },
          })
          : null;

        const senderType = sender
          ? sender.role === "SOPORTE" || sender.role === "ADMIN"
            ? "AGENT"
            : "USER"
          : "GUEST";

        const message = await prisma.message.create({
          data: {
            roomId,
            content,
            senderType: senderType as any,
            userId: userId ?? null,
            guestId: userId ? null : guestId,
            senderName: sender ? sender.name : "Invitado",
          },
        });

        const payload = {
          ...message,
          senderName: sender?.name || message.senderName || "Invitado",
        };

        io.to(roomId).emit("chat:message", payload);
      } catch (err) {
        console.error("❌ Error al guardar mensaje:", err);
      }
    }
  );

  // ================================
  // ✍️ Indicador de escritura
  // ================================
  socket.on("chat:typing", ({ roomId, typing }) => {
    socket.to(roomId).emit("chat:typing", { roomId, typing });
  });

  // ================================
  // 🔌 Desconexión
  // ================================
  socket.on("disconnect", async (reason: string) => {
    if (userId) {
      if (onlineUsers.has(userId)) {
        onlineUsers.delete(userId);
        console.log(`❌ Usuario desconectado [${userId}] (${reason})`);
        await broadcastPresence();
      }
    } else {
      console.log("👋 Invitado desconectado del socket");
    }
  });
});

// ================================
// 📣 Emitir lista global de usuarios conectados
// ================================
async function broadcastPresence() {
  try {
    // Todos los usuarios
    const all = await prisma.user.findMany({
      select: { id: true, name: true, role: true },
    });

    // Marcar online los que estén conectados
    const result = all.map((u) => ({
      ...u,
      online: onlineUsers.has(u.id),
    }));

    io.emit("presence:update", result);
  } catch (err) {
    console.error("⚠️ Error emitiendo presencia:", err);
  }
}

// ================================
// 🚀 Arranque del servidor
// ================================
server.listen(ENV.PORT, () => {
  console.log(`🚀 Servidor activo en http://localhost:${ENV.PORT}`);
});

export { io, onlineUsers };

// ------------------------
// Simple scheduler: activate scheduled publications
// ------------------------
async function schedulerTick() {
  try {
    const now = new Date();
    const pubs = await prisma.publication.findMany({
      where: { scheduledAt: { lte: now }, status: { in: ["REVIEW", "DRAFT"] as any } },
      select: { id: true, companyId: true },
      take: 50,
    });
    if (!pubs.length) return;
    for (const p of pubs) {
      const updated = await prisma.publication.update({ where: { id: p.id }, data: { status: "ACTIVE" as any, publishedAt: now, scheduledAt: null } });
      await prisma.publicationHistory.create({ data: { publicationId: p.id, action: "scheduled_activate", actorId: null } });
      if (updated.companyId) await sendPublicationEvent(updated.companyId, 'publication.scheduled_activated', { id: updated.id });
    }
  } catch (err) {
    console.warn("Scheduler error", err);
  }
}
setInterval(schedulerTick, 60 * 1000);

// ------------------------
// Saved searches runner (immediate)
// ------------------------
async function savedSearchTick() {
  try {
    const since = new Date(Date.now() - 10 * 60 * 1000);
    const searches = await prisma.savedSearch.findMany({ where: { frequency: "immediate" } });
    for (const ss of searches) {
      const params: any = ss.params || {};
      const where: any = { status: "ACTIVE", updatedAt: { gte: ss.lastRunAt || since } };
      if (params.q) where.OR = [{ title: { contains: params.q, mode: "insensitive" } }, { city: { contains: params.q, mode: "insensitive" } }];
      if (params.operation) where.operation = params.operation;
      if (params.type) where.type = params.type;
      if (params.city) where.city = params.city;
      if (params.priceMin || params.priceMax) where.price = { gte: params.priceMin ? Number(params.priceMin) : undefined, lte: params.priceMax ? Number(params.priceMax) : undefined };
      const matches = await prisma.publication.findMany({ where, select: { id: true, title: true } });
      if (matches.length) {
        console.log(`[alerts] user:${ss.userId} matches:${matches.length}`);
        // TODO: obtener email del usuario para enviar email real
        const user = await prisma.user.findUnique({ where: { id: ss.userId }, select: { email: true } });
        if (ss.notifyEmail && user?.email) {
          // placeholder: console log en vez de enviar real
          console.log(`[email] to=${user.email} subject="Nuevas coincidencias"`);
        }
        if (ss.notifyPush) {
          console.log(`[push] user=${ss.userId} Nuevas coincidencias`);
        }
        await prisma.savedSearch.update({ where: { id: ss.id }, data: { lastRunAt: new Date(), lastNotifiedAt: new Date() } });
      }
    }
  } catch (err) {
    console.warn("SavedSearch runner error", err);
  }
}
setInterval(savedSearchTick, 10 * 60 * 1000);

// ------------------------
// Alerts scheduler
// ------------------------
async function alertsTick() {
  try {
    const now = new Date();
    // Leads sin atender (SLA vencido)
    const overdue = await prisma.lead.findMany({ where: { status: 'new', slaDueAt: { lte: now } }, include: { publication: true } });
    for (const l of overdue) {
      await prisma.systemEvent.create({ data: { level: 'warn', code: 'LEAD_SLA_OVERDUE', message: `Lead ${l.id} venció SLA`, details: { leadId: l.id, publicationId: l.publicationId } as any } as any });
      await prisma.notification.create({ data: { type: 'lead.overdue', channel: 'in_app', payload: { leadId: l.id, publicationId: l.publicationId }, userId: l.assigneeId ?? null, companyId: l.publication?.companyId ?? null } });
    }
    // Publicaciones por vencer
    const soon = new Date(Date.now() + 3*24*3600*1000);
    const expiring = await prisma.publication.findMany({ where: { expiresAt: { lte: soon, gte: now } }, select: { id:true, companyId:true } });
    for (const p of expiring) {
      await prisma.notification.create({ data: { type: 'publication.expiring', channel: 'in_app', payload: { publicationId: p.id, inDays: 3 }, companyId: p.companyId ?? null } });
    }
  } catch (e) {
    console.warn('alertsTick error', e);
  }
}
setInterval(alertsTick, 5 * 60 * 1000);

// ------------------------
// Digest scheduler (daily/weekly)
// ------------------------
async function digestTick() {
  try {
    const now = new Date();
    const prefs = await prisma.notificationPreference.findMany({});
    for (const p of prefs) {
      const user = await prisma.user.findUnique({ where: { id: p.userId } });
      if (!user) continue;
      const hour = now.getHours();
      if (p.quietStart != null && p.quietEnd != null) {
        const inQuiet = p.quietStart <= p.quietEnd ? (hour >= p.quietStart && hour < p.quietEnd) : (hour >= p.quietStart || hour < p.quietEnd);
        if (inQuiet) continue;
      }
      const sendDaily = p.dailyDigest && hour === 9; // 9hs
      const sendWeekly = p.weeklyDigest && now.getDay() === 1 && hour === 10; // Lunes 10hs
      if (!sendDaily && !sendWeekly) continue;
      const since = new Date(now.getTime() - (sendDaily ? 24*3600*1000 : 7*24*3600*1000));
      const leads = await prisma.lead.findMany({ where: { createdAt: { gte: since }, OR: [ { assigneeId: p.userId }, { publication: { authorId: p.userId } } ] } });
      const pubs = await prisma.publication.findMany({ where: { updatedAt: { gte: since } }, orderBy: { updatedAt: 'desc' }, take: 10 });
      const body = `Resumen ${sendDaily? 'diario':'semanal'}\nLeads: ${leads.length}\nPublicaciones actualizadas: ${pubs.length}`;
      if (p.email && user.email) await (await import('./utils/notifications')).sendEmail(user.email, 'Resumen', body);
      if (p.push) await (await import('./utils/notifications')).sendPush(p.userId, 'Resumen', body);
    }
  } catch (e) { console.warn('digestTick error', e); }
}
setInterval(digestTick, 60 * 60 * 1000); // evalúa cada hora

// ------------------------
// Webhook queue processor (ordered per endpoint)
// ------------------------
async function webhookTick() {
  try {
    const now = new Date();
    const endpoints = await prisma.webhookEndpoint.findMany({ where: { active: true } });
    for (const ep of endpoints) {
      const evt = await prisma.webhookEvent.findFirst({ where: { endpointId: ep.id, nextAttemptAt: { lte: now }, status: { in: ["pending","retrying"] as any } }, orderBy: { createdAt: "asc" } });
      if (!evt) continue;
      const earlier = await prisma.webhookEvent.findFirst({ where: { endpointId: ep.id, createdAt: { lt: evt.createdAt }, status: { in: ["pending","retrying"] as any } } });
      if (earlier) continue;
      const body = JSON.stringify({ id: evt.id, type: evt.eventType, data: evt.payload, createdAt: evt.createdAt });
      const ts = Math.floor(Date.now()/1000).toString();
      const base = `${ts}.${body}`;
      const algo = (ep as any).algo || 'sha256';
      const sig = crypto.createHmac(algo, ep.secret).update(base).digest('hex');
      const sigHeader = (ep as any).sigHeader || 'X-Webhook-Signature';
      const tsHeader = (ep as any).tsHeader || 'X-Webhook-Timestamp';
      const headers: any = { 'Content-Type': 'application/json', 'X-Webhook-Event': evt.eventType, 'X-Webhook-Id': String(evt.id), [tsHeader]: ts, [sigHeader]: sig, 'X-Retry-Count': String(evt.attempts || 0) };
      let ok = false; let statusText = '';
      let respStatus: number | null = null;
      let respHeaders: any = null;
      let respBody: string | null = null;
      try {
        // @ts-ignore
        const resp = await fetch(ep.url, { method: 'POST', headers, body });
        ok = resp.ok;
        respStatus = resp.status;
        statusText = `${resp.status} ${resp.statusText}`;
        try { respBody = await resp.text(); } catch {}
        try { respHeaders = {}; resp.headers.forEach((v,k)=> (respHeaders[k]=v)); } catch {}
      } catch (err: any) {
        statusText = err?.message || 'request_error';
      }
      if (ok) {
        await prisma.webhookEvent.update({ where: { id: evt.id }, data: { status: 'delivered', deliveredAt: new Date(), lastError: null, responseStatus: respStatus, responseHeaders: respHeaders, responseBody: respBody, requestHeaders: headers } });
      } else {
        const attempts = (evt.attempts || 0) + 1;
        // Retry-After support (seconds)
        let retryAfterSec: number | null = null;
        try { /* @ts-ignore */ const ra = (respHeaders && respHeaders['retry-after']) ? respHeaders['retry-after'] : null; if (ra) retryAfterSec = Number(ra); } catch {}
        const backoffSec = retryAfterSec ?? Math.min(3600, Math.floor(30 * Math.pow(2, attempts-1)));
        const next = new Date(Date.now() + backoffSec * 1000);
        await prisma.webhookEvent.update({ where: { id: evt.id }, data: { status: attempts >= 10 ? 'failed' : 'retrying', attempts, lastError: statusText, nextAttemptAt: next, responseStatus: respStatus, responseHeaders: respHeaders, responseBody: respBody, requestHeaders: headers } });
      }
    }
  } catch (err) {
    console.warn('webhookTick error', err);
  }
}
setInterval(webhookTick, 15 * 1000);

// ------------------------
// Scheduled feeds cache generator
// ------------------------
async function feedsTick() {
  try {
    const companies = await prisma.user.findMany({ where: { role: 'EMPRESA' as any }, select: { id: true } });
    const dir = path.resolve(process.cwd(), 'data/feeds');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    for (const c of companies) {
      const pubs = await prisma.publication.findMany({ where: { companyId: c.id, status: 'ACTIVE' as any }, orderBy: { updatedAt: 'desc' } });
      const json = { companyId: c.id, generatedAt: new Date().toISOString(), data: pubs };
      fs.writeFileSync(path.join(dir, `${c.id}.json`), JSON.stringify(json));
      const items = pubs.map(p => `<item><id>${p.id}</id><title>${escapeXml(p.title)}</title><city>${escapeXml(p.city || '')}</city><price>${p.price ?? ''}</price><currency>${escapeXml(p.currency || '')}</currency></item>`).join('');
      const xml = `<?xml version="1.0" encoding="UTF-8"?><feed>${items}</feed>`;
      fs.writeFileSync(path.join(dir, `${c.id}.xml`), xml);
    }
  } catch (err) {
    console.warn('feedsTick error', err);
  }
}
function escapeXml(s: string) { return s.replace(/[<>&"']/g, (c) => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;','\'':'&apos;' } as any)[c]); }
setInterval(feedsTick, 15 * 60 * 1000);
