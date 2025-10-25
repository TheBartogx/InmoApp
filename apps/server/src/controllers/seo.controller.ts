import { Request, Response } from "express";
import { prisma } from "../db";
import sharp from "sharp";

function toSlug(s?: string | null) {
  if (!s) return "";
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

function typeToSlug(t?: string | null) {
  return (t || "").toLowerCase();
}

export async function seoPathFor(pub: any) {
  const city = toSlug(pub.city) || "_";
  const neighborhood = toSlug((pub as any).neighborhood) || "_";
  const typeSlug = typeToSlug(pub.type);
  const amb = (pub.ambientes ?? pub.bedrooms ?? "_").toString();
  const slug = pub.slug || toSlug(pub.title);
  // Prefijo /public para que coincida con la ruta configurada
  return `/public/${city}/${neighborhood}/${typeSlug}-${amb}-${slug}-${pub.id}`;
}

export const seoRedirect = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const pub = await prisma.publication.findUnique({ where: { id } });
  if (!pub) return res.status(404).send("Not found");
  const path = await seoPathFor(pub);
  res.redirect(302, path);
};

export const seoPage = async (req: Request, res: Response) => {
  try {
    const id = Number((req.params as any).id);
    const pub = await prisma.publication.findUnique({ where: { id }, include: { media: { orderBy: { ordering: 'asc' } } } });
    if (!pub) return res.status(404).send("Not found");

    const title = pub.ogTitle || pub.title;
    const desc = pub.ogDescription || pub.seoDescription || "";
    const image = pub.ogImageUrl ? absoluteUrl(res, pub.ogImageUrl) : (pub.media?.[0]?.url ? absoluteUrl(res, pub.media[0].url) : absoluteUrl(res, "/og-default.png"));
    const canonical = (await seoPathFor(pub));
    const noindex = pub.status !== "ACTIVE";
    const price = pub.price ? `${pub.currency || ''} ${pub.price}` : '-';
    const city = pub.city || '-';
    const type = pub.type || '-';
    const op = pub.operation || '-';
    const features = pub.features ? Object.entries(pub.features as any) : [];
    const imgs = (pub.media || []).filter((m:any)=> m.kind==='IMAGE' || !m.kind).map(m => absoluteUrl(res, m.url));
    const tours = (pub.media || []).filter((m:any)=> m.kind==='TOUR360' || m.kind==='VIDEO');
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} · ${escapeHtml(city)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  ${noindex ? '<meta name="robots" content="noindex,nofollow" />' : ''}
  <link rel="canonical" href="${escapeAttr(absoluteUrl(res, canonical))}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  ${image ? `<meta property=\"og:image\" content=\"${escapeAttr(image)}\" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  ${image ? `<meta name=\"twitter:image\" content=\"${escapeAttr(image)}\" />` : ''}
</head>
<body>
  <style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Cantarell,Helvetica Neue,Arial,Noto Sans;background:#f7fafc;margin:0;padding:24px;color:#0f172a}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;max-width:1000px;margin:0 auto}
  .hero{height:380px;background:#f1f5f9;display:flex;align-items:center;justify-content:center}
  .hero img{width:100%;height:100%;object-fit:cover}
  .body{padding:16px}
  .meta{color:#475569;font-size:13px;margin-bottom:8px}
  .grid{display:grid;grid-template-columns:2fr 1fr;gap:24px}
  .box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px}
  .thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}
  .thumbs img{width:100%;height:72px;object-fit:cover;border-radius:6px}
  .h2{font-weight:600;margin:12px 0 6px}
  .row{display:flex;gap:12px;flex-wrap:wrap;font-size:14px}
  .chip{background:#e2e8f0;color:#334155;padding:4px 8px;border-radius:999px}
  .share a{display:inline-block;margin-right:6px;background:#0ea5e9;color:#fff;padding:6px 10px;border-radius:6px;text-decoration:none;font-size:12px}
  </style>
  <div class="card">
    <div class="hero"><img src="${image}" alt="${escapeHtml(title)}" /></div>
    <div class="body">
      <h1 style="margin:0 0 4px 0">${escapeHtml(title)}</h1>
      <div class="meta">${escapeHtml(city)} · ${escapeHtml(type)} · ${escapeHtml(op)}</div>
      <div class="grid">
        <div>
          <div class="h2">Descripción</div>
          <div style="white-space:pre-wrap;font-size:14px;line-height:1.5">${escapeHtml(desc || 'Sin descripción')}</div>
          ${imgs.length>1 ? `<div class="thumbs">${imgs.slice(1,9).map(u=>`<img src="${u}" />`).join('')}</div>` : ''}
          ${tours.length ? `<div class=\"h2\">Recorrido virtual</div>` + tours.map((t:any,i:number)=> `<div style=\"margin:8px 0\"><div style=\"position:relative;padding-top:56.25%;background:#0b1220\"><iframe src=\"${t.url}\" title=\"tour-${'${i}'}\" allowfullscreen style=\"position:absolute;left:0;top:0;width:100%;height:100%;border:0\"></iframe></div></div>`).join('') : ''}
          <div class="h2">Características</div>
          <div class="row">
            ${pub.bedrooms!=null? `<span class="chip">Dormitorios: ${pub.bedrooms}</span>`:''}
            ${pub.bathrooms!=null? `<span class="chip">Baños: ${pub.bathrooms}</span>`:''}
            ${pub.ambientes!=null? `<span class="chip">Ambientes: ${pub.ambientes}</span>`:''}
            ${pub.totalArea!=null? `<span class="chip">Sup. Total: ${pub.totalArea}</span>`:''}
            ${pub.coveredArea!=null? `<span class="chip">Sup. Cubierta: ${pub.coveredArea}</span>`:''}
          </div>
          ${features.length? `<div class="row" style="margin-top:8px">${features.map(([k,v])=> `<span class="chip">${escapeHtml(String(k))}: ${escapeHtml(String(v))}</span>`).join('')}</div>`:''}
        </div>
        <div>
          <div class="box">
            <div style="font-size:12px;color:#64748b">Precio</div>
            <div style="font-size:20px;font-weight:700">${escapeHtml(price)}</div>
          </div>
          <div class="box" style="margin-top:12px">
            <div style="font-size:12px;color:#64748b">Compartir</div>
            <div class="share">
              <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(absoluteUrl(res, canonical))}" target="_blank">Facebook</a>
              <a href="https://wa.me/?text=${encodeURIComponent(title)}%20${encodeURIComponent(absoluteUrl(res, canonical))}" target="_blank">WhatsApp</a>
              <a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(absoluteUrl(res, canonical))}" target="_blank">X</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
      <div class="box" style="margin-top:12px">
        <div style="font-size:12px;color:#64748b">Enviar consulta</div>
        <form id="leadForm" style="display:grid;gap:6px;margin-top:6px">
          <input id="lf_name" placeholder="Nombre" style="border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px" />
          <input id="lf_email" placeholder="Email" style="border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px" />
          <input id="lf_phone" placeholder="Teléfono" style="border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px" />
          <textarea id="lf_msg" placeholder="Mensaje" style="border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px" rows="3">Hola, me interesa esta publicación.</textarea>
          <input id="lf_key" placeholder="API Key (opcional si ya está configurada)" style="border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px" />
          <button type="submit" style="background:#22c55e;color:#fff;border:none;border-radius:8px;padding:8px 10px;cursor:pointer">Enviar</button>
          <div id="lf_status" style="font-size:12px;color:#475569"></div>
        </form>
        <script>
          (function(){
            const form = document.getElementById('leadForm');
            const qs = new URLSearchParams(location.search);
            const pubId = ${pub.id};
            const apiKeyQ = qs.get('apiKey') || '';
            if (apiKeyQ) document.getElementById('lf_key').value = apiKeyQ;
            form.addEventListener('submit', async function(e){
              e.preventDefault();
              const name = (document.getElementById('lf_name')||{}).value || '';
              const email = (document.getElementById('lf_email')||{}).value || '';
              const phone = (document.getElementById('lf_phone')||{}).value || '';
              const message = (document.getElementById('lf_msg')||{}).value || '';
              const key = (document.getElementById('lf_key')||{}).value || apiKeyQ;
              const status = document.getElementById('lf_status');
              status.textContent = 'Enviando...';
              try {
                const url = '/api/v1/leads' + (key? ('?apiKey=' + encodeURIComponent(key)) : '');
                const r = await fetch(url, { method:'POST', headers: { 'Content-Type':'application/json', 'X-API-Version': '1' }, body: JSON.stringify({ publicationId: pubId, name, email, phone, message, consent: true, utmSource: 'seo', utmMedium: 'page' }) });
                if (!r.ok) throw new Error('Error ' + r.status);
                status.textContent = 'Consulta enviada';
              } catch(err){ status.textContent = 'Error al enviar: ' + err.message; }
            });
          })();
        </script>
      </div>
</body>
</html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (err) {
    res.status(500).send("Error");
  }
};

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]);
}
function escapeAttr(s: string) { return escapeHtml(s); }

export const sitemapIndex = async (_req: Request, res: Response) => {
  const total = await prisma.publication.count({ where: { status: "ACTIVE" } });
  const pageSize = 5000;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const urls = Array.from({ length: pages }).map((_, i) => `<sitemap><loc>${baseUrl(res)}/sitemap/properties-${i+1}.xml</loc></sitemap>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</sitemapindex>`;
  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
};

export const sitemapProperties = async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.params as any).page, 10));
  const pageSize = 5000;
  const skip = (page - 1) * pageSize;
  const pubs = await prisma.publication.findMany({ where: { status: "ACTIVE" }, orderBy: { updatedAt: "desc" }, skip, take: pageSize });
  const urls = await Promise.all(pubs.map(async (p) => {
    const loc = `${baseUrl(res)}${await seoPathFor(p)}`;
    const lastmod = p.updatedAt.toISOString();
    return `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`;
  }));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`;
  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
};

function baseUrl(res: Response) {
  const proto = (res.req.headers["x-forwarded-proto"] as string) || res.req.protocol || "http";
  const host = res.req.headers.host;
  return `${proto}://${host}`;
}
function absoluteUrl(res: Response, path: string) { return path.startsWith('http') ? path : `${baseUrl(res)}${path.startsWith('/')?path:`/${path}`}`; }

export const shortRedirect = async (req: Request, res: Response) => {
  const code = (req.params as any).code as string;
  const pub = await prisma.publication.findFirst({ where: { shortCode: code } });
  if (!pub) return res.status(404).send("Not found");
  const path = await seoPathFor(pub);
  res.redirect(302, path);
};

export const ogDefault = async (_req: Request, res: Response) => {
  try {
    const img = await sharp({ create: { width: 1200, height: 630, channels: 3, background: { r: 240, g: 245, b: 255 } } })
      .png()
      .toBuffer();
    res.setHeader('Content-Type', 'image/png');
    res.send(img);
  } catch {
    res.status(500).end();
  }
};
