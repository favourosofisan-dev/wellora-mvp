const {
  responseHeaders,
  getVapidConfig,
  sendPushNotification,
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

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (!getVapidConfig().configured) {
    sendJson(res, 200, {
      ok: false,
      reason: 'not_configured',
      message: 'Web Push keys are not configured on this server yet.'
    });
    return;
  }

  try {
    const raw = await readNodeRequestBody(req);
    const body = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
    const result = await sendPushNotification(body.subscription, {
      title: 'Wellora test alert',
      body: 'Hydration and daily movement alerts are ready on this device.',
      url: '/reminders.html',
      tag: 'wellora-test',
      type: 'hydration'
    });

    sendJson(res, result.sent ? 200 : 400, {
      ok: result.sent,
      reason: result.reason || null
    });
  } catch (err) {
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    sendJson(res, 500, { error: 'Could not send test push notification.' });
  }
};
