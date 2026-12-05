import { VERSION } from '../../../lib/rules.js';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'public, max-age=3600'
};

const TOOLS = [
  {
    name: 'adapt_post',
    description: 'Adapt one draft into per-platform ready-to-publish text with validation, link handling and first-comment output.',
    inputSchema: {
      type: 'object',
      required: ['text', 'platforms'],
      properties: {
        text: { type: 'string', description: 'The draft text' },
        platforms: { type: 'array', items: { type: 'string' }, description: 'Platform ids: x, instagram, linkedin, facebook, threads, bluesky, mastodon, tiktok' },
        overrides: { type: 'object', description: 'Optional per-platform text overrides' }
      }
    }
  },
  {
    name: 'list_platforms',
    description: 'List supported platforms with character limits, link policy and media rules.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'check_text',
    description: 'Check one platform for character limit, hashtag count and link handling without generating all variants.',
    inputSchema: {
      type: 'object',
      required: ['text', 'platform'],
      properties: {
        text: { type: 'string' },
        platform: { type: 'string' }
      }
    }
  }
];

export async function onRequestGet() {
  return new Response(JSON.stringify({ success: true, engine: VERSION, tools: TOOLS }), {
    status: 200, headers: HEADERS
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}
