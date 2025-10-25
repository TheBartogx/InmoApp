Sistema de Publicaciones Inmobiliarias — Resumen API

Rutas internas (panel)

- GET /api/publications
  Query: q, status, operation, type
  Respuesta: { publications: [{ id, title, status, operation, type, price, currency, city }] }

- POST /api/publications
  Body: { title, operation, type, price?, currency?, city? }
  Respuesta: { publication }

- GET /api/publications/:id
  Detalle propio/visible según rol

- PUT /api/publications/:id
  Body parcial: { title?, status?, operation?, type?, price?, currency?, city? }
  Respuesta: { publication }

- DELETE /api/publications/:id

Rutas públicas (API v1)

- GET /api/v1/publications
  Headers: X-API-Key: <apiKey>, X-API-Version: 1
  Query: page, pageSize, companyId?, agentId?, q?, operation?, type?, city?, priceMin?, priceMax?, bedrooms?, bathrooms?, order?, updatedSince?, aptoProfesional?, aptoCredito?, mascotas?, orientation?
  Respuesta: { data, meta: { page, pageSize, total }, links }

- GET /api/v1/publications/:id
  Headers: X-API-Key, X-API-Version: 1

- POST /api/v1/leads
  Headers: X-API-Key, X-API-Version: 1, Idempotency-Key?: string
  Body: { publicationId, name, email?, phone?, message?, consent?, utmSource?, utmMedium?, utmCampaign? }

Notas API pública

- Scopes por endpoint: read:publications, read:media, create:leads
- Rate limit: PUBLIC_API_RATE_LIMIT (minuto) + headers X-RateLimit-*
- Caching condicional: ETag + If-None-Match
- Errores estándar: { error: { code, message, details?, traceId? } }

Webhooks — Firma y verificación (ejemplo)

- Headers:
  - X-Webhook-Event, X-Webhook-Id, X-Webhook-Timestamp, X-Webhook-Signature, X-Retry-Count
  - Algoritmo configurable (default sha256), headers de firma/ts configurables por endpoint.
- Firma: HMAC sobre `${timestamp}.${body}`
- Validación sugerida (pseudo):

```
ts = int(req.headers[tsHeader]); now = unix()
if abs(now - ts) > clockSkewSec: reject
base = `${ts}.${rawBody}`
expected = HMAC(algo, secret, base)
if !constant_time_equal(expected, req.headers[sigHeader]): reject
```

Node.js (Express) ejemplo:

```
app.post('/webhook', express.raw({ type: 'application/json' }), (req,res)=>{
  const sigHeader = req.header('X-Webhook-Signature');
  const ts = req.header('X-Webhook-Timestamp');
  const secret = process.env.WEBHOOK_SECRET;
  const base = `${ts}.${req.body.toString('utf8')}`;
  const expected = require('crypto').createHmac('sha256', secret).update(base).digest('hex');
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(sigHeader))) return res.status(401).end();
  const evt = JSON.parse(req.body.toString('utf8'));
  // procesar evt
  res.status(200).end();
});
function timingSafeEqual(a,b){ if(a.length!==b.length) return false; const crypto=require('crypto'); const bufA=Buffer.from(a); const bufB=Buffer.from(b); return crypto.timingSafeEqual(bufA, bufB); }
```

Python (Flask) ejemplo:

```
from flask import Flask, request, abort
import hmac, hashlib, time

app = Flask(__name__)

@app.route('/webhook', methods=['POST'])
def webhook():
    sig = request.headers.get('X-Webhook-Signature')
    ts = request.headers.get('X-Webhook-Timestamp')
    if abs(time.time() - int(ts)) > 300:
        abort(401)
    secret = b'secret'
    base = f"{ts}.".encode() + request.data
    expected = hmac.new(secret, base, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig):
        abort(401)
    # procesar
    return '', 200
```

Feeds cacheados

- Generados cada 15m en data/feeds/{companyId}.json y .xml
- Servidos en /feeds-cache/{companyId}.json y .xml

Ejemplo de mapping por portal

```
// CompanyProfile.integrations.feedMappings
{
  "myPortal": {
    "externalId": "id",
    "title": "title",
    "city": "city",
    "price": "price",
    "currency": "currency",
    "type": "type",
    "operation": "operation"
  }
}
```

- Uso: `GET /api/v1/feeds/{companyId}.json?portal=myPortal` o `.xml?portal=myPortal`

Notas de permisos (interno)

- Cliente (rol CLIENTE): CRUD de sus propias publicaciones.
- Empresa (EMPRESA): CRUD de publicaciones propias y de clientes asignados (assignedToId).
- Soporte/Admin: acceso total y moderación.

Checklist de publicación (básico)

- Título claro y tipo/operación coherentes
- Precio y moneda configurados
- Ciudad/ubicación provista
- Estado (status) correcto: DRAFT/ACTIVE/etc.
- Tags y descripción enriquecida (opcional)

Checklist SEO/OG (para futuro)

- slug único y legible
- meta description, OG:image (1200×630), OG:title
- canonical y sitemap

Checklist integraciones/webhooks (para futuro)

- API Key por empresa
- Feeds JSON/XML por empresa
- Webhooks con firma HMAC
