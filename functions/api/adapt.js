import { adaptPost, PLATFORM_IDS } from '../../lib/rules.js';

const BASE = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*'
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE, 'Cache-Control': 'no-store' }
  });
}

function fail(code, message, status = 400) {
  return json({ success: false, error: { code, message } }, status);
}

export async function onRequestPost({ request }) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return fail('INVALID_JSON', 'Body must be valid JSON.');
  }
  if (!payload || typeof payload !== 'object') return fail('INVALID_BODY', 'Body must be a JSON object.');
  if (payload.text !== undefined && typeof payload.text !== 'string') return fail('INVALID_TEXT', 'text must be a string.');
  if (typeof payload.text === 'string' && Array.from(payload.text).length > 10000) {
    return fail('TEXT_TOO_LONG', 'text must be 10,000 characters or fewer.');
  }
  if (!Array.isArray(payload.platforms)) return fail('INVALID_PLATFORMS', 'platforms must be an array.');
  if (payload.platforms.length < 1 || payload.platforms.length > PLATFORM_IDS.length) {
    return fail('INVALID_PLATFORMS', `Select between 1 and ${PLATFORM_IDS.length} platforms.`);
  }
  if (payload.overrides !== undefined) {
    if (!payload.overrides || typeof payload.overrides !== 'object' || Array.isArray(payload.overrides)) {
      return fail('INVALID_OVERRIDES', 'overrides must be an object.');
    }
    for (const [key, value] of Object.entries(payload.overrides)) {
      if (typeof value !== 'string') return fail('INVALID_OVERRIDES', `override for ${key} must be a string.`);
      if (Array.from(value).length > 10000) return fail('INVALID_OVERRIDES', `override for ${key} is too long.`);
    }
  }

  const result = adaptPost(payload);
  if (!result.success) return fail(result.error.code, result.error.message);
  return json(result);
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}
