// POST BRIDGE Mini — shared rule engine (browser + Cloudflare Functions)
// Single source of truth. Do not duplicate these rules in UI code.

export const VERSION = 'postbridge-mini/1.0';

export const PLATFORMS = [
  {
    id: 'x', name: 'X', limit: 280, countMode: 'x-weighted', linkPolicy: 'first-comment',
    hashtagMax: 2, mediaRule: '1-4 images, or 1 video/GIF',
    notes: 'URLs count as 23; emoji and CJK characters count as 2. Links move to a first reply.'
  },
  {
    id: 'instagram', name: 'Instagram', limit: 2200, countMode: 'characters', linkPolicy: 'first-comment',
    hashtagMax: 5, mediaRule: '1-10 images, or 1 video; professional account required for API posting',
    notes: 'Captions ignore links; put the link in the first comment. Hashtag cap is 5 since 2025-12.'
  },
  {
    id: 'linkedin', name: 'LinkedIn', limit: 3000, countMode: 'characters', linkPolicy: 'inline',
    hashtagMax: 5, mediaRule: '1-10 images, 1 video, or 1 PDF document',
    notes: 'Links render as previews. Hashtags work best at the end.'
  },
  {
    id: 'facebook', name: 'Facebook', limit: 63206, countMode: 'characters', linkPolicy: 'inline',
    hashtagMax: 5, mediaRule: '1 image or 1 video per post',
    notes: 'Hard cap is high (63,206); 5,000 characters is the practical readability target.'
  },
  {
    id: 'threads', name: 'Threads', limit: 500, countMode: 'characters', linkPolicy: 'inline',
    hashtagMax: 3, mediaRule: 'up to 10 images, or 1 video',
    notes: 'Short-form text with inline links.'
  },
  {
    id: 'bluesky', name: 'Bluesky', limit: 300, countMode: 'graphemes', linkPolicy: 'inline',
    hashtagMax: 3, mediaRule: 'up to 4 images (gallery up to 10 in app), or 1 video',
    notes: '300 graphemes; URLs count at full length through the API, unlike the official app display.'
  },
  {
    id: 'mastodon', name: 'Mastodon', limit: 500, countMode: 'url-23', linkPolicy: 'inline',
    hashtagMax: 4, mediaRule: 'up to 4 attachments',
    notes: 'Default instance limit; URLs count as 23 characters regardless of length.'
  },
  {
    id: 'tiktok', name: 'TikTok', limit: 2200, countMode: 'characters', linkPolicy: 'first-comment',
    hashtagMax: 5, mediaRule: '1 video required',
    notes: 'Links in captions are not clickable; use the first comment or bio.'
  }
];

export const PLATFORM_IDS = PLATFORMS.map(p => p.id);
const BY_ID = Object.fromEntries(PLATFORMS.map(p => [p.id, p]));

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

function normalize(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').trim();
}

const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter('en', { granularity: 'grapheme' })
  : null;

function graphemes(text) {
  return SEGMENTER ? Array.from(SEGMENTER.segment(text), s => s.segment) : Array.from(text);
}

function isEmoji(segment) {
  return /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/u.test(segment);
}

function xWeight(segment) {
  if (isEmoji(segment)) return 2;
  let weight = 0;
  for (const ch of segment) {
    const cp = ch.codePointAt(0);
    const single = cp <= 4351 || (cp >= 8192 && cp <= 8205) ||
      (cp >= 8208 && cp <= 8223) || (cp >= 8242 && cp <= 8247);
    weight += single ? 1 : 2;
  }
  return weight;
}

function countFor(platform, text) {
  if (platform.countMode === 'x-weighted') {
    const source = text.normalize('NFC').replace(URL_RE, 'x'.repeat(23));
    return graphemes(source).reduce((sum, g) => sum + xWeight(g), 0);
  }
  if (platform.countMode === 'url-23') {
    return graphemes(text.replace(URL_RE, 'x'.repeat(23))).length;
  }
  if (platform.countMode === 'graphemes') {
    return graphemes(text).length;
  }
  return Array.from(text).length;
}

function truncateToLimit(text, limit, countMode) {
  // Count-mode aware truncation: approximate by walking graphemes and re-counting URLs.
  const chars = graphemes(text);
  for (let i = chars.length; i >= 0; i--) {
    const candidate = chars.slice(0, i).join('').trimEnd();
    if (!candidate) continue;
    if (countFor({ countMode }, candidate + '…') <= limit) {
      const cut = candidate.replace(/[\s,;:.!?，。；：！？、]+$/, '');
      return cut + '…';
    }
  }
  return '';
}

function extractHashtags(text) {
  return (text.match(/#[\p{L}\p{N}_]{1,60}/gu) || []).length;
}

export function adaptPost(input = {}) {
  const rawText = normalize(input.text);
  const wanted = Array.isArray(input.platforms) ? input.platforms : [];
  const overrides = input.overrides && typeof input.overrides === 'object' ? input.overrides : {};

  if (!rawText && !Object.values(overrides).some(v => String(v || '').trim())) {
    return {
      success: false,
      error: { code: 'EMPTY_TEXT', message: 'Enter a draft, or provide a per-platform override.' }
    };
  }
  if (!wanted.length) {
    return { success: false, error: { code: 'NO_PLATFORMS', message: 'Select at least one platform.' } };
  }
  const invalid = wanted.filter(id => !BY_ID[id]);
  if (invalid.length) {
    return {
      success: false,
      error: { code: 'UNKNOWN_PLATFORM', message: 'Unknown platform: ' + invalid.join(', ') }
    };
  }

  const results = wanted.map(id => {
    const platform = BY_ID[id];
    const override = normalize(overrides[id]);
    const source = override || rawText;
    const urls = source.match(URL_RE) || [];
    const body = platform.linkPolicy === 'first-comment'
      ? source.replace(URL_RE, '').replace(/[ \t]{2,}/g, ' ').replace(/ *\n/g, '\n').trim()
      : source;
    const firstComment = platform.linkPolicy === 'first-comment' && urls.length ? urls.join(' ') : null;
    const length = countFor(platform, body);
    const tags = extractHashtags(body);
    const issues = [];
    let finalText = body;

    if (!body) {
      issues.push({ code: 'EMPTY_TEXT', severity: 'error', message: 'Nothing left to publish after link handling.' });
    }
    if (length > platform.limit) {
      issues.push({
        code: 'OVER_LIMIT', severity: 'error',
        message: `${length - platform.limit} characters over the ${platform.limit}-character limit.`
      });
      finalText = truncateToLimit(body, platform.limit, platform.countMode);
      const fixed = countFor(platform, finalText) <= platform.limit;
      const over = issues.find(i => i.code === 'OVER_LIMIT');
      if (over && fixed) {
        over.severity = 'warning';
        over.message = `Auto-shortened from ${length} to ${countFor(platform, finalText)} characters. Review before publishing.`;
      }
    } else if (length > platform.limit * 0.9) {
      issues.push({ code: 'NEAR_LIMIT', severity: 'warning', message: `Only ${platform.limit - length} characters left.` });
    }
    if (firstComment) {
      issues.push({
        code: 'LINK_MOVED', severity: 'info',
        message: `${urls.length} link${urls.length > 1 ? 's' : ''} moved to the first comment.`
      });
    }
    if (tags > platform.hashtagMax) {
      issues.push({
        code: 'TOO_MANY_HASHTAGS', severity: 'warning',
        message: `${tags} hashtags found; ${platform.hashtagMax} or fewer performs better here.`
      });
    }

    const hasError = issues.some(i => i.severity === 'error');
    const hasWarning = issues.some(i => i.severity === 'warning');
    return {
      platform: id,
      name: platform.name,
      text: finalText,
      length: countFor(platform, finalText),
      limit: platform.limit,
      status: hasError ? 'error' : hasWarning ? 'warning' : 'ok',
      issues,
      firstComment,
      mediaRule: platform.mediaRule,
      notes: platform.notes,
      adapted: finalText !== source || Boolean(firstComment) || Boolean(override)
    };
  });

  return {
    success: true,
    results,
    meta: { count: results.length, generatedAt: new Date().toISOString(), engine: VERSION }
  };
}

export function listPlatforms() {
  return PLATFORMS.map(p => ({ ...p }));
}

export function getPlatform(id) {
  return BY_ID[id] || null;
}
