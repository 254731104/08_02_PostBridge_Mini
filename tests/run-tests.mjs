// Zero-dependency validation for the shared rule engine and file contract.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adaptPost, PLATFORMS, PLATFORM_IDS } from '../lib/rules.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

const draft = 'Launch day is here. Details: https://example.com/launch';
const r1 = adaptPost({ text: draft, platforms: ['x'] });
check('x basic adapt', r1.success && r1.results[0].status === 'ok');
check('x link moved', r1.results[0].firstComment === 'https://example.com/launch');
check('x body has no url', !r1.results[0].text.includes('http'));

const long = 'a'.repeat(400);
const r2 = adaptPost({ text: long, platforms: ['x'] });
check('x over limit auto-shortened', r2.results[0].status === 'warning');
check('x truncated within limit', r2.results[0].length <= 280, String(r2.results[0].length));
check('x over-limit issue present', r2.results.some(r => r.issues.some(i => i.code === 'OVER_LIMIT')));

check('empty text rejected', adaptPost({ text: '', platforms: ['x'] }).success === false);
check('no platform rejected', adaptPost({ text: draft, platforms: [] }).success === false);
check('unknown platform rejected', adaptPost({ text: draft, platforms: ['myspace'] }).success === false);

const r3 = adaptPost({ text: draft, platforms: PLATFORM_IDS });
check('all 8 platforms', r3.success && r3.results.length === 8);
check('inline link kept', r3.results.find(x => x.platform === 'linkedin').text.includes('https://'));
check('tiktok link moved', Boolean(r3.results.find(x => x.platform === 'tiktok').firstComment));

const r4 = adaptPost({ text: draft, platforms: ['linkedin'], overrides: { linkedin: 'Override text only.' } });
check('override used', r4.results[0].text === 'Override text only.');
check('override marked adapted', r4.results[0].adapted === true);

const tags = Array.from({ length: 12 }, (_, i) => '#tag' + i).join(' ');
const r5 = adaptPost({ text: tags, platforms: ['instagram'] });
check('hashtag warning', r5.results[0].issues.some(i => i.code === 'TOO_MANY_HASHTAGS'));

const urlText = 'Short ' + 'https://example.com/' + 'x'.repeat(120);
const r6 = adaptPost({ text: urlText, platforms: ['x'] });
check('url counted as 23', r6.results[0].length < 20, String(r6.results[0].length));

const rCjk = adaptPost({ text: '你好世界', platforms: ['x'] });
check('x CJK counts as 2', rCjk.results[0].length === 8, String(rCjk.results[0].length));
const rEmoji = adaptPost({ text: '👨‍👩‍👧‍👧', platforms: ['x'] });
check('x emoji family counts as 2', rEmoji.results[0].length === 2, String(rEmoji.results[0].length));

const longUrl = 'https://example.com/' + 'x'.repeat(40);
const rBsky = adaptPost({ text: longUrl, platforms: ['bluesky'] });
check('bluesky URL counted full length', rBsky.results[0].length === 60, String(rBsky.results[0].length));
const rMasto = adaptPost({ text: longUrl, platforms: ['mastodon'] });
check('mastodon URL counted as 23', rMasto.results[0].length === 23, String(rMasto.results[0].length));

const required = [
  'index.html', 'app.html', 'docs.html', 'privacy.html', 'terms.html',
  'css/main.css', 'js/app.js', 'lib/rules.js', 'functions/api/health.js',
  'functions/api/platforms.js', 'functions/api/adapt.js', 'functions/api/mcp/tools.js',
  'wrangler.toml', 'sitemap.xml', 'robots.txt'
];
const missing = required.filter(f => !fs.existsSync(path.join(ROOT, f)));
check('required files present', missing.length === 0, missing.join(', '));

const allJs = [
  'js/app.js', 'lib/rules.js', 'functions/api/health.js',
  'functions/api/platforms.js', 'functions/api/adapt.js', 'functions/api/mcp/tools.js'
];
for (const f of allJs) {
  try { new Function(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')); check('syntax ' + f, true); }
  catch (e) { check('syntax ' + f, false, e.message); }
}

console.log(`\nTOTAL ${pass} passed, ${fail} failed; platforms=${PLATFORMS.length}`);
process.exit(fail ? 1 : 0);
