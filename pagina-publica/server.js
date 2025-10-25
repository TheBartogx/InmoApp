const express = require('express');
const path = require('path');
const crypto = require('crypto');
const app = express();

// Static demo (embed + webhooks viewer)
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for webhook events (for demo only)
const events = [];

// Capture raw JSON body for signature verification
app.use('/webhook', express.text({ type: 'application/json' }));

// Webhook receiver (compatible con tu backend)
// Verifica firma HMAC si se define WEBHOOK_SECRET (o si se pasa ?secret= en la URL)
app.post('/webhook', (req, res) => {
  try {
    const secret = req.query.secret || process.env.WEBHOOK_SECRET;
    const tsHeader = req.header('X-Webhook-Timestamp') || req.header('x-webhook-timestamp');
    const sigHeader = req.header('X-Webhook-Signature') || req.header('x-webhook-signature');
    const body = req.body || '';

    if (secret) {
      const base = `${tsHeader}.${body}`;
      const expected = crypto.createHmac('sha256', String(secret)).update(base).digest('hex');
      if (!sigHeader || !timingSafeEqual(expected, String(sigHeader))) {
        return res.status(401).send('invalid signature');
      }
    }

    let parsed;
    try { parsed = JSON.parse(body); } catch { parsed = { raw: body }; }
    const ev = {
      id: Number(req.header('X-Webhook-Id')) || Date.now(),
      type: req.header('X-Webhook-Event') || 'unknown',
      timestamp: new Date().toISOString(),
      headers: req.headers,
      payload: parsed,
    };
    events.unshift(ev);
    events.splice(0, 0); // keep order
    if (events.length > 200) events.length = 200;
    res.set('Retry-After', '0');
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('webhook error', e);
    return res.status(500).json({ ok: false });
  }
});

// Lista de eventos para la UI
app.get('/_events', (req, res) => {
  res.json({ events });
});

app.listen(4100, () => {
  console.log('Public demo server on http://localhost:4100');
  console.log('Webhook receiver at POST http://localhost:4100/webhook');
});

function timingSafeEqual(a, b){
  try {
    const A = Buffer.from(String(a));
    const B = Buffer.from(String(b));
    if (A.length !== B.length) return false;
    return crypto.timingSafeEqual(A, B);
  } catch { return false; }
}
