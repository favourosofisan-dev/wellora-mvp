const crypto = require('node:crypto');
const webpush = require('web-push');

const memoryStore = new Map();
let vapidConfigured = false;
let lastVapidSignature = '';

const responseHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Content-Type': 'application/json'
};

function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:support@wellora.app').trim();
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject
  };
}

function ensureWebPushReady() {
  const cfg = getVapidConfig();
  if (!cfg.configured) {
    return false;
  }
  const sig = `${cfg.publicKey}:${cfg.privateKey}:${cfg.subject}`;
  if (!vapidConfigured || lastVapidSignature !== sig) {
    webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
    vapidConfigured = true;
    lastVapidSignature = sig;
  }
  return true;
}

function isSafePushEndpoint(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || rawUrl.length > 1000) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') {
    return false;
  }
  const host = (parsed.hostname || '').toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return false;
  }
  return true;
}

function hashEndpoint(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint || '')).digest('hex').slice(0, 32);
}

function sanitizeSubscriptionRecord(body) {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const sub = body.subscription;
  if (!sub || typeof sub !== 'object' || !isSafePushEndpoint(sub.endpoint)) {
    return null;
  }
  const keys = sub.keys && typeof sub.keys === 'object' ? sub.keys : null;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') {
    return null;
  }

  const h = body.hydration && typeof body.hydration === 'object' ? body.hydration : {};
  const intervalHours = [1, 2, 3, 4].includes(Number(h.intervalHours)) ? Number(h.intervalHours) : 2;
  const startHour = Math.min(20, Math.max(5, Number(h.startHour) || 8));
  const endHour = Math.min(23, Math.max(startHour + 1, Number(h.endHour) || 20));
  const dailyGoal = Math.min(12, Math.max(2, Number(h.dailyGoal) || 6));

  const m = body.movement && typeof body.movement === 'object' ? body.movement : {};
  const movementTime = typeof m.preferredTime === 'string' && /^\d{2}:\d{2}$/.test(m.preferredTime)
    ? m.preferredTime
    : '09:00';

  const timezone = typeof body.timezone === 'string' && body.timezone.length <= 64
    ? body.timezone.replace(/[^\w/+-]/g, '')
    : 'UTC';

  const userKey = typeof body.userId === 'string' && body.userId.trim()
    ? body.userId.trim().slice(0, 80)
    : 'guest';

  return {
    id: hashEndpoint(sub.endpoint),
    user_id: userKey,
    endpoint: sub.endpoint.trim(),
    subscription: {
      endpoint: sub.endpoint.trim(),
      expirationTime: sub.expirationTime || null,
      keys: {
        p256dh: keys.p256dh,
        auth: keys.auth
      }
    },
    hydration_enabled: Boolean(h.enabled),
    interval_hours: intervalHours,
    start_hour: startHour,
    end_hour: endHour,
    daily_goal: dailyGoal,
    movement_enabled: Boolean(m.enabled),
    movement_time: movementTime,
    timezone: timezone || 'UTC',
    last_hydration_sent_at: null,
    last_movement_sent_date: null,
    updated_at: new Date().toISOString()
  };
}

function getSupabaseRestConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

async function saveSubscription(record) {
  const sb = getSupabaseRestConfig();
  if (sb) {
    const res = await fetch(`${sb.url}/rest/v1/push_subscriptions?on_conflict=endpoint`, {
      method: 'POST',
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(record)
    });
    if (res.ok) {
      return { storage: 'supabase', id: record.id };
    }
  }
  const existing = memoryStore.get(record.endpoint);
  if (existing) {
    record.last_hydration_sent_at = existing.last_hydration_sent_at;
    record.last_movement_sent_date = existing.last_movement_sent_date;
  }
  memoryStore.set(record.endpoint, record);
  return { storage: 'memory', id: record.id };
}

async function deleteSubscription(endpoint) {
  if (!isSafePushEndpoint(endpoint)) {
    return { removed: false };
  }
  const sb = getSupabaseRestConfig();
  if (sb) {
    const encoded = encodeURIComponent(endpoint.trim());
    await fetch(`${sb.url}/rest/v1/push_subscriptions?endpoint=eq.${encoded}`, {
      method: 'DELETE',
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`
      }
    }).catch(() => null);
  }
  memoryStore.delete(endpoint.trim());
  return { removed: true };
}

async function listSubscriptions() {
  const sb = getSupabaseRestConfig();
  if (sb) {
    const res = await fetch(`${sb.url}/rest/v1/push_subscriptions?select=*`, {
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`
      }
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        return { storage: 'supabase', rows };
      }
    }
  }
  return { storage: 'memory', rows: Array.from(memoryStore.values()) };
}

async function patchSubscription(endpoint, updates) {
  const sb = getSupabaseRestConfig();
  if (sb) {
    const encoded = encodeURIComponent(endpoint);
    await fetch(`${sb.url}/rest/v1/push_subscriptions?endpoint=eq.${encoded}`, {
      method: 'PATCH',
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(updates)
    }).catch(() => null);
  }
  const existing = memoryStore.get(endpoint);
  if (existing) {
    memoryStore.set(endpoint, Object.assign({}, existing, updates));
  }
}

async function sendPushNotification(subscription, payload) {
  if (!ensureWebPushReady()) {
    return { sent: false, reason: 'not_configured' };
  }
  if (!subscription || !isSafePushEndpoint(subscription.endpoint)) {
    return { sent: false, reason: 'invalid_endpoint' };
  }
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 3600 });
    return { sent: true };
  } catch (err) {
    const code = Number(err && err.statusCode) || 0;
    if (code === 404 || code === 410) {
      await deleteSubscription(subscription.endpoint);
      return { sent: false, reason: 'expired' };
    }
    return { sent: false, reason: 'delivery_failed' };
  }
}

function getLocalClock(nowDate, timeZone) {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = Object.fromEntries(fmt.formatToParts(nowDate).map((p) => [p.type, p.value]));
    return {
      dateKey: `${parts.year}-${parts.month}-${parts.day}`,
      hour: Number(parts.hour) % 24,
      minute: Number(parts.minute)
    };
  } catch {
    return {
      dateKey: nowDate.toISOString().slice(0, 10),
      hour: nowDate.getUTCHours(),
      minute: nowDate.getUTCMinutes()
    };
  }
}

async function dispatchDueReminders() {
  if (!ensureWebPushReady()) {
    return { configured: false, sent: 0, checked: 0, storage: 'none' };
  }
  const { storage, rows } = await listSubscriptions();
  const now = new Date();
  let sent = 0;

  for (const row of rows) {
    const clock = getLocalClock(now, row.timezone);
    const updates = {};

    if (row.hydration_enabled && clock.hour >= row.start_hour && clock.hour <= row.end_hour) {
      const lastMs = row.last_hydration_sent_at ? Date.parse(row.last_hydration_sent_at) : 0;
      const minGapMs = Math.max(1, Number(row.interval_hours) || 2) * 60 * 60 * 1000 - 5 * 60 * 1000;
      if (!lastMs || now.getTime() - lastMs >= minGapMs) {
        const res = await sendPushNotification(row.subscription, {
          title: 'Time for a sip of water',
          body: 'A gentle hydration break helps keep your energy steady today.',
          url: '/reminders.html',
          tag: 'wellora-hydration',
          type: 'hydration'
        });
        if (res.sent) {
          sent += 1;
          updates.last_hydration_sent_at = now.toISOString();
        }
      }
    }

    if (row.movement_enabled && row.last_movement_sent_date !== clock.dateKey) {
      const parts = String(row.movement_time || '09:00').split(':');
      const targetHour = Number(parts[0]);
      const targetMin = Number(parts[1]) || 0;
      const nowMins = clock.hour * 60 + clock.minute;
      const targetMins = targetHour * 60 + targetMin;
      if (nowMins >= targetMins && nowMins <= targetMins + 45) {
        const res = await sendPushNotification(row.subscription, {
          title: 'Wellora daily movement',
          body: 'Ready for a calm few minutes of gentle stretching or balance practice?',
          url: '/home.html',
          tag: 'wellora-movement',
          type: 'movement'
        });
        if (res.sent) {
          sent += 1;
          updates.last_movement_sent_date = clock.dateKey;
        }
      }
    }

    if (Object.keys(updates).length) {
      await patchSubscription(row.endpoint, updates);
    }
  }

  return { configured: true, sent, checked: rows.length, storage };
}

function isAuthorizedCronRequest(headers) {
  const secret = (process.env.CRON_SECRET || '').trim();
  if (!secret) {
    // Allow local dev checks only when no secret is configured and not production Vercel
    return process.env.NODE_ENV !== 'production' && !process.env.VERCEL;
  }
  const authHeader = String((headers && (headers.authorization || headers.Authorization)) || '');
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

async function readNodeRequestBody(req) {
  if (req && req.body !== undefined && req.body !== null) {
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  for (const [k, v] of Object.entries(responseHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

module.exports = {
  responseHeaders,
  getVapidConfig,
  getSupabaseRestConfig,
  isSafePushEndpoint,
  sanitizeSubscriptionRecord,
  saveSubscription,
  deleteSubscription,
  sendPushNotification,
  dispatchDueReminders,
  isAuthorizedCronRequest,
  readNodeRequestBody,
  sendJson
};
