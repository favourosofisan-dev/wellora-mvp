const {
  responseHeaders,
  sanitizeSubscriptionRecord,
  saveSubscription,
  deleteSubscription,
  readNodeRequestBody,
  sendJson
} = require('../lib/push-service');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    for (const [k, v] of Object.entries(responseHeaders)) {
      res.setHeader(k, v);
    }
    res.end('');
    return;
  }

  try {
    const raw = await readNodeRequestBody(req);
    const body = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});

    if (req.method === 'DELETE') {
      const endpoint = body.endpoint || (body.subscription && body.subscription.endpoint) || '';
      const result = await deleteSubscription(endpoint);
      sendJson(res, 200, Object.assign({ ok: true }, result));
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    const record = sanitizeSubscriptionRecord(body);
    if (!record) {
      sendJson(res, 400, { error: 'Valid HTTPS push subscription with keys is required.' });
      return;
    }

    const saved = await saveSubscription(record);
    sendJson(res, 200, { ok: true, id: saved.id, storage: saved.storage });
  } catch (err) {
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    sendJson(res, 500, { error: 'Could not save push subscription.' });
  }
};
