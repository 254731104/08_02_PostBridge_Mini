import { listPlatforms, VERSION } from '../../lib/rules.js';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'public, max-age=3600'
};

export async function onRequestGet() {
  return new Response(JSON.stringify({
    success: true,
    platforms: listPlatforms(),
    engine: VERSION
  }), { status: 200, headers: HEADERS });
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
