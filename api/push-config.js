const {
  responseHeaders,
  getVapidConfig,
  getSupabaseRestConfig,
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

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const vapid = getVapidConfig();
  sendJson(res, 200, {
    configured: vapid.configured,
    publicKey: vapid.configured ? vapid.publicKey : '',
    storage: getSupabaseRestConfig() ? 'supabase' : 'memory'
  });
};
