const {
  responseHeaders,
  handleTipRequest,
  readNodeRequestBody,
  sendJson
} = require('../lib/gemini-service');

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

  try {
    const body = await readNodeRequestBody(req);
    const result = await handleTipRequest(body);
    sendJson(res, result.statusCode, result.payload);
  } catch (err) {
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    sendJson(res, 500, { error: 'Unable to generate tailored tip.' });
  }
};
