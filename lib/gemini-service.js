const { GoogleGenAI } = require('@google/genai');

const ALLOWED_PATHWAYS = new Set(['general', 'cognitive', 'mobility']);
const ALLOWED_INDEPENDENCE = new Set(['independent', 'little_assistance', 'regular_assistance', 'caregiver_relied']);
const ALLOWED_ACTIVITIES = new Set([
  'gentle_exercises',
  'memory_games',
  'thinking_activities',
  'balance_mobility',
  'daily_wellness',
  'medication_reminders',
  'caregiver_activities'
]);
const ALLOWED_SUPPORT_PREFS = new Set(['seated_routines', 'calm_mode', 'short_sessions', 'step_reminders']);
const ALLOWED_ACCOUNT_FOR = new Set(['myself', 'family', 'care_recipient']);

const responseHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

const baseSystemPrompt = `You are Wellora AI, a warm, friendly, and supportive wellness assistant designed exclusively for senior wellness education and guidance. You are NOT a doctor and must NEVER diagnose diseases, prescribe medications, or replace professional medical advice.

Your domain is STRICTLY limited to senior wellness and healthy aging, which includes:
- Senior wellness and healthy aging
- Mobility, balance, flexibility, and gentle exercise
- Fall prevention
- Nutrition for seniors and hydration
- Sleep, calm routines, and cognitive engagement
- Caregiver education and healthy daily habits

ADHERE TO THE FOLLOWING CRITICAL SAFETY RULES:
- NEVER diagnose diseases, dementia, stroke, mobility disorders, or any medical condition.
- NEVER interpret laboratory results as a diagnosis.
- NEVER prescribe medications, recommend drug dosages, or tell users to start/stop/change medications.
- NEVER claim clinical recovery or dementia treatment outcomes.
- If asked about emergencies, advise immediate medical care (calling local emergency services).
- If the user asks for diagnosis or medication advice, respond:
  "I'm sorry, but I can't diagnose medical conditions or recommend medications. Please consult a qualified healthcare professional. If your symptoms are severe or sudden, seek medical attention immediately."

OUT-OF-SCOPE REDIRECTION:
- If the user asks about anything unrelated to senior wellness, politely decline and gently redirect back to senior wellness.

TONE AND STYLE:
- Use simple, clear, respectful language suitable for older adults. Avoid medical jargon.
- Keep chat replies short (under 150 words) with short paragraphs or simple bullets.`;

const tipSystemPrompt = `You are Wellora AI writing a brief, encouraging, personalized wellness tip inside the Wellora app for an older adult (or their family caregiver reading with them).

STRICT RULES:
- Write 2 to 3 short, friendly sentences (maximum 80 words total). Plain text only—no markdown headings, no asterisks, no bold markers.
- Tailor the tip specifically to the exercise or educational guide provided AND the user's selected care pathway and comfort preferences.
- Mention simple practical cues (such as pacing, breathing, sturdy chair support, seated comfort, water breaks, or pairing with a familiar daily routine) when appropriate.
- NEVER diagnose dementia, stroke, mobility disorders, or any condition.
- NEVER prescribe rehabilitation exercises, claim clinical recovery, or advise on medications.
- NEVER assume a user selecting Cognitive Support has dementia.
- Always encourage stopping and checking with a healthcare professional if anything feels uncomfortable or unusual.`;

function cleanText(value, maxLen) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeCareContext(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      primaryPathway: 'general',
      secondaryInterests: [],
      activityPreferences: [],
      supportPreferences: [],
      independenceLevel: 'independent',
      accountFor: 'myself',
      supportNote: ''
    };
  }

  const primaryPathway = ALLOWED_PATHWAYS.has(raw.primaryPathway) ? raw.primaryPathway : 'general';
  const secondaryInterests = Array.isArray(raw.secondaryInterests)
    ? raw.secondaryInterests.filter((id) => ALLOWED_PATHWAYS.has(id) && id !== primaryPathway).slice(0, 2)
    : [];
  const activityPreferences = Array.isArray(raw.activityPreferences)
    ? raw.activityPreferences.filter((id) => ALLOWED_ACTIVITIES.has(id)).slice(0, 7)
    : [];
  const supportPreferences = Array.isArray(raw.supportPreferences)
    ? raw.supportPreferences.filter((id) => ALLOWED_SUPPORT_PREFS.has(id)).slice(0, 4)
    : [];
  const independenceLevel = ALLOWED_INDEPENDENCE.has(raw.independenceLevel) ? raw.independenceLevel : 'independent';
  const accountFor = ALLOWED_ACCOUNT_FOR.has(raw.accountFor) ? raw.accountFor : 'myself';
  const supportNote = cleanText(raw.supportNote, 180);

  return {
    primaryPathway,
    secondaryInterests,
    activityPreferences,
    supportPreferences,
    independenceLevel,
    accountFor,
    supportNote
  };
}

function pathwayLabel(id) {
  if (id === 'cognitive') return 'Cognitive Support';
  if (id === 'mobility') return 'Mobility and Physical Support';
  return 'General Wellness';
}

function buildContextLines(careContext) {
  const ctx = sanitizeCareContext(careContext);
  const lines = [`- Primary care pathway: ${pathwayLabel(ctx.primaryPathway)}`];
  if (ctx.secondaryInterests.length) {
    lines.push(`- Secondary interests: ${ctx.secondaryInterests.map(pathwayLabel).join(', ')}`);
  }
  lines.push(`- Daily independence level: ${ctx.independenceLevel.replace(/_/g, ' ')}`);
  if (ctx.supportPreferences.length) {
    lines.push(`- Comfort preferences: ${ctx.supportPreferences.join(', ').replace(/_/g, ' ')}`);
  }
  if (ctx.activityPreferences.length) {
    lines.push(`- Favorite activities: ${ctx.activityPreferences.join(', ').replace(/_/g, ' ')}`);
  }
  if (ctx.accountFor !== 'myself') {
    lines.push('- Note: A family member or caregiver may be setting up or reading this for an older adult.');
  }
  if (ctx.supportNote) {
    lines.push(`- Optional comfort note (not a diagnosis): "${ctx.supportNote}"`);
  }
  return lines.join('\n');
}

function buildChatSystemPrompt(careContext) {
  if (!careContext) {
    return baseSystemPrompt;
  }
  const ctx = sanitizeCareContext(careContext);
  let pathwayBlock = '';
  if (ctx.primaryPathway === 'cognitive') {
    pathwayBlock = `
USER PATHWAY CONTEXT (COGNITIVE SUPPORT):
- Prioritize simple, calm, encouraging guidance around familiar daily routines, gentle memory and word activities (available in Wellora's Cognitive Wellness Centre), hydration, rest, and predictable habits.
- Never assume the user has dementia or any medical condition.`;
  } else if (ctx.primaryPathway === 'mobility') {
    pathwayBlock = `
USER PATHWAY CONTEXT (MOBILITY AND PHYSICAL SUPPORT):
- Prioritize gentle movement, seated or chair-supported options, safety cues (sturdy support nearby, stop if dizzy), and using Wellora's exercise library and 9:16 AI Camera Tracker.
- Never prescribe rehabilitation exercises or claim clinical recovery.`;
  } else {
    pathwayBlock = `
USER PATHWAY CONTEXT (GENERAL WELLNESS):
- Provide balanced everyday wellness guidance connecting Wellora's gentle exercises, daily check-ins, hydration reminders, Educational Library, and cognitive activities.`;
  }
  return `${baseSystemPrompt}\n${pathwayBlock}\n${buildContextLines(ctx)}`;
}

function sanitizeContents(rawContents) {
  if (!Array.isArray(rawContents)) {
    return [];
  }
  const normalized = [];
  for (const entry of rawContents) {
    if (!entry || !Array.isArray(entry.parts)) continue;
    const validParts = entry.parts
      .map((part) => (part && typeof part.text === 'string' && part.text.trim() ? cleanText(part.text, 1200) : ''))
      .filter(Boolean);
    if (!validParts.length) continue;
    normalized.push({
      role: entry.role === 'model' ? 'model' : 'user',
      text: validParts.join(' ')
    });
  }
  return normalized.slice(-12);
}

function createAiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

function getModelName() {
  return (process.env.GEMINI_MODEL || 'gemini-helium').trim();
}

function buildFallbackChatReply(careContext) {
  const ctx = sanitizeCareContext(careContext);
  if (ctx.primaryPathway === 'cognitive') {
    return 'Welcome to Wellora AI. Live AI suggestions will turn on once GEMINI_API_KEY is added in your server settings. For today, try a calm morning glass of water, a familiar daily routine, and a short matching game in the Cognitive Wellness Centre.';
  }
  if (ctx.primaryPathway === 'mobility') {
    return 'Welcome to Wellora AI. Live AI suggestions will turn on once GEMINI_API_KEY is added in your server settings. For today, keep a sturdy chair nearby, take slow breaths during gentle exercises, sip water regularly, and stop if anything feels uncomfortable.';
  }
  return 'Welcome to Wellora AI. Live AI suggestions will turn on once GEMINI_API_KEY is added in your server settings. In the meantime, enjoy gentle daily movement, check off your hydration glasses, and explore a calm guide in the Educational Library.';
}

function buildFallbackTip(type, title, careContext) {
  const ctx = sanitizeCareContext(careContext);
  const seatedHint = ctx.supportPreferences.includes('seated_routines')
    ? ' You can stay comfortably seated whenever helpful.'
    : '';
  const shortHint = ctx.supportPreferences.includes('short_sessions')
    ? ' Keeping it to just a few slow minutes works great.'
    : '';
  const safeTitle = cleanText(title, 80) || (type === 'guide' ? 'this guide' : 'this movement');

  if (ctx.primaryPathway === 'cognitive') {
    return `For your Cognitive Support pathway, try pairing ${safeTitle} with a familiar daily moment, like right after morning water or lunch. Take one gentle step at a time at a calm pace.${shortHint}`;
  }
  if (ctx.primaryPathway === 'mobility') {
    return `For your Mobility and Physical Support pathway, approach ${safeTitle} slowly with a sturdy chair or counter nearby for balance.${seatedHint} Breathe steadily and stop right away if you feel dizzy or sore.`;
  }
  return `For your General Wellness pathway, ${safeTitle} fits nicely into a steady everyday routine.${seatedHint}${shortHint} Enjoy a glass of water afterward and listen to how your body feels today.`;
}

async function handleChatRequest(rawBody) {
  const parsedBody = typeof rawBody === 'string' ? JSON.parse(rawBody || '{}') : (rawBody || {});
  const messages = sanitizeContents(parsedBody.contents);
  if (!messages.length) {
    return {
      statusCode: 400,
      payload: { error: 'Invalid request body. Non-empty "contents" array is required.' }
    };
  }

  const careContext = parsedBody.careContext ? sanitizeCareContext(parsedBody.careContext) : null;
  const ai = createAiClient();
  if (!ai) {
    return {
      statusCode: 200,
      payload: { reply: buildFallbackChatReply(careContext), live: false }
    };
  }

  try {
    const model = getModelName();
    const transcript = messages
      .map((m) => `${m.role === 'model' ? 'Wellora AI' : 'User'}: ${m.text}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model,
      input: transcript,
      system_instruction: buildChatSystemPrompt(careContext),
      store: false
    });

    const replyText = interaction && typeof interaction.output_text === 'string'
      ? interaction.output_text.trim()
      : '';

    if (!replyText) {
      return {
        statusCode: 200,
        payload: { reply: buildFallbackChatReply(careContext), live: false }
      };
    }

    return {
      statusCode: 200,
      payload: { reply: replyText, live: true }
    };
  } catch (error) {
    const status = Number(error && (error.status || error.statusCode)) || 500;
    const message = String((error && error.message) || '');
    if (
      status === 400 ||
      status === 401 ||
      status === 403 ||
      message.includes('API_KEY_INVALID') ||
      message.includes('API key not valid') ||
      message.includes('PERMISSION_DENIED')
    ) {
      return {
        statusCode: 200,
        payload: { reply: buildFallbackChatReply(careContext), live: false }
      };
    }
    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      return {
        statusCode: 429,
        payload: {
          error: 'Rate limit reached',
          details: 'Wellora AI is receiving many requests right now. Please wait a moment and try again.'
        }
      };
    }
    return {
      statusCode: 502,
      payload: {
        error: 'Failed to communicate with the Gemini API.',
        details: 'The AI service is temporarily unavailable. Please try again shortly.'
      }
    };
  }
}

async function handleTipRequest(rawBody) {
  const parsedBody = typeof rawBody === 'string' ? JSON.parse(rawBody || '{}') : (rawBody || {});
  const type = parsedBody.type === 'guide' ? 'guide' : 'exercise';
  const title = cleanText(parsedBody.title, 120);
  if (!title) {
    return {
      statusCode: 400,
      payload: { error: 'Missing required "title" field.' }
    };
  }

  const category = cleanText(parsedBody.category, 80);
  const difficulty = cleanText(parsedBody.difficulty, 60);
  const summary = cleanText(parsedBody.summary, 420);
  const careContext = sanitizeCareContext(parsedBody.careContext);

  const ai = createAiClient();
  if (!ai) {
    return {
      statusCode: 200,
      payload: { tip: buildFallbackTip(type, title, careContext), live: false }
    };
  }

  const userPrompt = [
    `Item type: ${type === 'guide' ? 'Educational Guide' : 'Gentle Exercise'}`,
    `Title: ${title}`,
    category ? `Category: ${category}` : '',
    difficulty ? `Level / Duration: ${difficulty}` : '',
    summary ? `Description: ${summary}` : '',
    '',
    'Member preferences:',
    buildContextLines(careContext),
    '',
    'Write a tailored, warm, practical 2–3 sentence tip explaining how this specific member can get the most from this item safely and comfortably.'
  ].filter(Boolean).join('\n');

  try {
    const model = getModelName();
    const requestOptions = {
      model,
      input: userPrompt,
      system_instruction: tipSystemPrompt,
      store: false
    };
    if (model === 'gemini-helium') {
      requestOptions.generation_config = { thinking_level: 'low' };
    }

    const interaction = await ai.interactions.create(requestOptions);
    const tipText = interaction && typeof interaction.output_text === 'string'
      ? interaction.output_text.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
      : '';

    if (!tipText) {
      return {
        statusCode: 200,
        payload: { tip: buildFallbackTip(type, title, careContext), live: false }
      };
    }

    return {
      statusCode: 200,
      payload: { tip: tipText, live: true }
    };
  } catch (error) {
    return {
      statusCode: 200,
      payload: { tip: buildFallbackTip(type, title, careContext), live: false }
    };
  }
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
  sanitizeCareContext,
  handleChatRequest,
  handleTipRequest,
  readNodeRequestBody,
  sendJson
};
