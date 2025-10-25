// Documentation generator for the inmobiliaria project
// Produces a Word document with a professional, Spanish write‑up.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Document, Packer, Paragraph, HeadingLevel, TextRun, AlignmentType, PageOrientation, Table, TableRow, TableCell, WidthType } from 'docx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

function addHeading(doc, text, level = 1) {
  doc.addSection({
    children: [
      new Paragraph({ text, heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : level === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_4 }),
    ],
  });
}

function para(text, opts = {}) {
  const runs = Array.isArray(text) ? text : [text];
  return new Paragraph({
    alignment: opts.center ? AlignmentType.CENTER : undefined,
    children: runs.map((t) =>
      typeof t === 'string' ? new TextRun({ text: t }) : t
    ),
    spacing: { after: 120 },
  });
}

function heading(text, level = 1) {
  return new Paragraph({ text, heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : level === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_4 });
}

function bullets(items) {
  return items.map((t) => new Paragraph({ text: t, bullet: { level: 0 } }));
}

function read(file, limit = 20000) {
  try { return fs.readFileSync(file, 'utf8').slice(0, limit); } catch { return ''; }
}

function listFiles(dir) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'data') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) stack.push(p); else out.push(p);
    }
  }
  return out;
}

function parseRoutes(dir) {
  const routes = {};
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.ts')) continue;
    const name = f.replace('.routes.ts', '');
    const src = read(path.join(dir, f));
    const lines = src.split(/\r?\n/);
    const items = [];
    for (const l of lines) {
      const m = l.match(/router\.(get|post|put|delete)\(\"([^\"]+)\"/);
      if (m) items.push(`${m[1].toUpperCase()} ${m[2]}`);
    }
    routes[name] = items;
  }
  return routes;
}

function parseSchemaModels(schemaText) {
  const models = [];
  const re = /model\s+(\w+)\s*\{/g;
  let m;
  while ((m = re.exec(schemaText))) models.push(m[1]);
  const enums = [];
  const reE = /enum\s+(\w+)\s*\{/g;
  while ((m = reE.exec(schemaText))) enums.push(m[1]);
  return { models, enums };
}

async function main() {
  const doc = new Document({
    creator: 'Inmo Docs Generator',
    title: 'Documentación del Proyecto Inmobiliaria',
    description: 'Documento técnico y funcional del sistema',
    sections: [],
  });

  // Cover
  doc.addSection({
    properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } },
    children: [
      para(new TextRun({ text: 'Documentación del Proyecto Inmobiliaria', bold: true, size: 40 }), { center: true }),
      para(`Fecha: ${new Date().toLocaleString()}`, { center: true }),
      para('Versión: 1.0', { center: true }),
    ],
  });

  // Executive summary
  doc.addSection({ children: [
    heading('Resumen Ejecutivo', 1),
    para('Este documento describe la arquitectura, módulos, API, esquema de datos, seguridad, flujos y responsabilidades por perfil del sistema inmobiliario. Está orientado a desarrolladores, soporte y negocio.'),
  ]});

  // Architecture overview
  const docker = read(path.join(root, 'docker-compose.yml'));
  doc.addSection({ children: [
    heading('Arquitectura', 1),
    heading('Componentes', 2),
    ...bullets([
      'Backend (apps/server): Node.js + Express + Socket.IO + Prisma (PostgreSQL) \u2014 API interna y pública, chat, schedulers.',
      'Frontend (apps/web): React + Vite \u2014 panel (auth, publicaciones, leads, notificaciones, chat).',
      'Demo pública (pagina-publica): Express estático \u2014 embed, tester de webhooks y envío de leads.',
      'Base de datos: PostgreSQL (docker-compose) y Prisma como ORM.',
      'Almacenamiento: `data/uploads` (medios) y `data/feeds` (feeds cacheados).',
    ]),
    heading('Docker & Servicios', 2),
    para('Archivo docker-compose.yml:'),
    para(docker.substring(0, 2000)),
  ]});

  // Backend routes
  const routesDir = path.join(root, 'apps', 'server', 'src', 'routes');
  const routes = parseRoutes(routesDir);
  doc.addSection({ children: [
    heading('API Interna (Express)', 1),
    ...Object.keys(routes).sort().flatMap((k) => [
      heading(`/api/${k}`, 2),
      ...bullets(routes[k].length ? routes[k] : ['(Sin endpoints detectados)'])
    ]),
  ]});

  // Public API v1 quick summary
  doc.addSection({ children: [
    heading('API Pública v1', 1),
    ...bullets([
      'Autenticación por API Key (header X-API-Key o query ?apiKey=), versión por X-API-Version=1 y rate limiting.',
      'GET /api/v1/publications, GET /api/v1/publications/:id, POST /api/v1/leads, GET /api/v1/feeds/:companyId.json, GET /api/v1/feeds/:companyId.xml.',
      'Respuestas con ETag, filtros por compañía, agente, texto libre y atributos clave.'
    ]),
  ]});

  // Socket & schedulers
  doc.addSection({ children: [
    heading('Tiempo Real y Schedulers', 1),
    heading('Eventos Socket.IO', 2),
    ...bullets([
      'Autenticación opcional vía cookie JWT; invitados admitidos.',
      'Eventos: chat:join, chat:message, chat:typing; broadcast de presence:update.',
    ]),
    heading('Tareas Programadas', 2),
    ...bullets([
      'schedulerTick: activa publicaciones programadas (cada 60s).',
      'savedSearchTick: ejecuta alertas de búsquedas guardadas (cada 10 min).',
      'webhookTick: despacha cola de webhooks con reintentos y backoff (cada 15s).',
      'feedsTick: genera feeds JSON/XML por empresa (cada 15 min).',
      'digestTick: resúmenes diarios/semanales (ejecutado por intervalo horario).',
    ]),
  ]});

  // Security & auth
  doc.addSection({ children: [
    heading('Seguridad y Autenticación', 1),
    ...bullets([
      'JWT en cookie httpOnly; sesiones en tabla (revocación por jti).',
      'MFA TOTP (speakeasy) con init/confirm/disable.',
      'Middleware requireAuth y requireRole para proteger rutas internas.',
      'Gestión de contraseñas (bcrypt), reseteo con tokens temporales.',
    ]),
  ]});

  // Roles & permissions
  doc.addSection({ children: [
    heading('Perfiles y Permisos', 1),
    heading('Roles', 2),
    ...bullets([
      'CLIENTE: gestiona sus publicaciones, favoritos, búsquedas guardadas, chat (hacia EMPRESA/SOPORTE).',
      'EMPRESA: gestiona publicaciones propias y de agentes; leads; incidentes; notificaciones; API Keys; Webhooks; analytics básicos.',
      'SOPORTE: ve usuarios; modera cola; administra incidentes y leads; soporte de clientes/empresas; permisos restringidos en cambios de rol.',
      'ADMIN: gestión completa (usuarios, roles, endpoints y claves de cualquier empresa).',
    ]),
    heading('Reglas específicas', 2),
    ...bullets([
      'Publicaciones: canManagePublication permite ADMIN/SOPORTE o autores; EMPRESA sobre propias/relacionadas.',
      'Users: list/create/update/delete limitado a ADMIN (list también SOPORTE); asignaciones cliente-empresa por ADMIN/SOPORTE.',
      'Webhooks/API Keys/Notificaciones: ADMIN y EMPRESA.',
      'Leads/Incidentes: ADMIN, SOPORTE y EMPRESA; CLIENTE limitado.',
      'Moderación: reporte abierto a usuarios; cola y acciones reservadas a ADMIN/SOPORTE.',
    ]),
  ]});

  // Database
  const schemaText = read(path.join(root, 'apps', 'server', 'prisma', 'schema.prisma'), 200000);
  const { models, enums } = parseSchemaModels(schemaText);
  doc.addSection({ children: [
    heading('Modelo de Datos (Prisma)', 1),
    heading('Modelos principales', 2),
    ...bullets(models.map((m) => m)),
    heading('Enums', 2),
    ...bullets(enums.map((e) => e)),
    para('Nota: ver apps/server/prisma/schema.prisma para definiciones detalladas (campos, índices y relaciones).'),
  ]});

  // Public SEO & Embeds
  doc.addSection({ children: [
    heading('SEO y Embeds', 1),
    ...bullets([
      'Rutas SEO: /public/seo/:id (redirect) y /public/:city/:neighborhood/:rest-:id (página SEO con OG/Twitter).',
      'Sitemaps: /sitemap.xml y /sitemap/properties-:page.xml.',
      'Imagen OG por defecto: /og-default.png.',
      'Embed (pagina-publica/public/embed.js): carga por data-publication-id y data-api-key; muestra ficha resumida.',
    ]),
  ]});

  // Webhooks & Feeds
  doc.addSection({ children: [
    heading('Webhooks, Feeds y Notificaciones', 1),
    ...bullets([
      'Webhooks: endpoints por empresa, firma HMAC configurable (algoritmo, headers); cola con reintentos y Retry-After.',
      'Feeds: JSON/XML por empresa, con mapping opcional por portal vía CompanyProfile.integrations.feedMappings.',
      'Notificaciones: plantillas por tipo/canal; preferencias por usuario; in-app + email/push (stubs listos para integrar).',
    ]),
  ]});

  // Frontend overview
  doc.addSection({ children: [
    heading('Frontend (Panel Web)', 1),
    ...bullets([
      'React + Vite con rutas de panel (Login, Registro, Dashboard, Soporte, Publicaciones, Leads, Usuarios, Webhooks, Analytics).',
      'Autenticación con cookies, helper axios con withCredentials.',
      'ChatWidget con presencia y mensajes en tiempo real (Socket.IO).',
    ]),
  ]});

  // Operations
  doc.addSection({ children: [
    heading('Operación y Puesta en Marcha', 1),
    heading('Pre-requisitos', 2),
    ...bullets([
      'Docker/Docker Compose para PostgreSQL (opcional si ya hay base).',
      'Node.js LTS para backend y frontend.',
    ]),
    heading('Base de datos', 2),
    ...bullets([
      'Levantar PostgreSQL: docker-compose up -d (servicios postgres y pgadmin).',
      'Configurar DATABASE_URL en apps/server/.env.',
      'Ejecutar Prisma migrate/seed según sea necesario.',
    ]),
    heading('Backend', 2),
    ...bullets([
      'Instalar deps: npm install (en apps/server).',
      'Desarrollo: npm run dev (porta 4000).',
    ]),
    heading('Frontend', 2),
    ...bullets([
      'Instalar deps: npm install (en apps/web).',
      'Desarrollo: npm run dev (Vite, porta 5173).',
    ]),
    heading('Demo Pública', 2),
    ...bullets([
      'Iniciar: npm install && npm run start (en pagina-publica) para puerto 4100.',
      'send-lead.html para probar leads; webhooks.html para recibir eventos.',
    ]),
  ]});

  // Responsibilities by persona
  doc.addSection({ children: [
    heading('Funciones por Perfil (Personas)', 1),
    heading('CLIENTE', 2),
    ...bullets([
      'Crear/editar sus publicaciones; favoritos; búsquedas guardadas y alertas.',
      'Chat con su empresa asignada y soporte; recibir notificaciones in‑app.',
    ]),
    heading('EMPRESA', 2),
    ...bullets([
      'Gestionar publicaciones del equipo; administrar leads (asignar/cerrar).',
      'Configurar API Keys y Webhooks; ver incidentes; definir plantillas de notificación.',
      'Consumir feeds; revisar analíticas de rendimiento.',
    ]),
    heading('SOPORTE', 2),
    ...bullets([
      'Ver usuarios (listado), moderar cola de revisión y actuar sobre incidentes.',
      'Asistir a clientes y empresas; operar chat como agente.',
    ]),
    heading('ADMIN', 2),
    ...bullets([
      'Administración global: usuarios, roles, sesiones, dominios permitidos.',
      'Gestión de endpoints de webhooks y claves para cualquier empresa.',
    ]),
  ]});

  // Append file tree (high-level)
  const files = listFiles(root)
    .filter((p) => /apps[\\\/]server|apps[\\\/]web|pagina-publica/.test(p))
    .map((p) => path.relative(root, p))
    .slice(0, 2000);
  doc.addSection({ children: [
    heading('Estructura de Archivos (resumen)', 1),
    ...files.map((f) => new Paragraph({ text: f, style: undefined })),
  ]});

  const outPath = path.join(root, 'DOCUMENTACION_PROYECTO.docx');
  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(outPath, buf);
  console.log('Generated:', outPath);
}

main().catch((e) => { console.error(e); process.exit(1); });
