const {
  responseHeaders,
  dispatchDueReminders,
  isAuthorizedCronRequest,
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

  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (!isAuthorizedCronRequest(req.headers)) {
    sendJson(res, 401, { error: 'Unauthorized' });
    return;
  }

  try {
    const summary = await dispatchDueReminders();
    sendJson(res, 200, Object.assign({ ok: true }, summary));
  } catch {
    sendJson(res, 500, { error: 'Reminder dispatch failed.' });
  }
};
