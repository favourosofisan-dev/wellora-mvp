const { responseHeaders, handleTipRequest } = require('../../lib/gemini-service');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: responseHeaders, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: responseHeaders,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  try {
    const result = await handleTipRequest(event.body || '{}');
    return {
      statusCode: result.statusCode,
      headers: responseHeaders,
      body: JSON.stringify(result.payload)
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return {
        statusCode: 400,
        headers: responseHeaders,
        body: JSON.stringify({ error: 'Invalid JSON request body.' })
      };
    }
    return {
      statusCode: 500,
      headers: responseHeaders,
      body: JSON.stringify({ error: 'Unable to generate tailored tip.' })
    };
  }
};
