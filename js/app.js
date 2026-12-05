import { adaptPost, PLATFORMS, VERSION } from '../lib/rules.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let lastResult = null;
let offline = false;

function initTheme() {
  const saved = localStorage.getItem('pb-theme');
  const theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
  $('#themeToggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('pb-theme', next);
  });
}

function selectedPlatforms() {
  return Array.from(document.querySelectorAll('.platform-toggle input:checked')).map(i => i.value);
}

function renderToggles() {
  const grid = $('#platformGrid');
  if (!grid) return;
  const defaults = new Set(['x', 'instagram', 'linkedin']);
  grid.innerHTML = PLATFORMS.map(p => `
    <label class="platform-toggle">
      <input type="checkbox" value="${p.id}" ${defaults.has(p.id) ? 'checked' : ''}>
      <span>${esc(p.name)}</span>
    </label>`).join('');
  grid.addEventListener('change', renderOverrides);
  renderOverrides();
}

function renderOverrides() {
  const box = $('#overrides');
  if (!box) return;
  const ids = selectedPlatforms();
  if (!ids.length) { box.innerHTML = ''; return; }
  const existing = {};
  box.querySelectorAll('textarea').forEach(t => { existing[t.dataset.platform] = t.value; });
  box.innerHTML = `
    <label style="font-weight:700;font-size:.875rem;display:block;margin-bottom:8px">Per-platform overrides <span style="font-weight:400;color:var(--text3)">(optional)</span></label>
    ${ids.map(id => {
      const p = PLATFORMS.find(x => x.id === id);
      return `<div class="override-row"><label for="ov-${id}">${esc(p.name)} · ${p.limit} chars</label>
        <textarea id="ov-${id}" data-platform="${id}" placeholder="Leave empty to use the draft above">${esc(existing[id] || '')}</textarea></div>`;
    }).join('')}`;
}

function updateCounter() {
  const el = $('#draftCount');
  if (el) el.textContent = `${Array.from($('#draft')?.value || '').length} characters`;
}

function collectOverrides() {
  const out = {};
  document.querySelectorAll('#overrides textarea').forEach(t => {
    if (t.value.trim()) out[t.dataset.platform] = t.value;
  });
  return out;
}

function renderResults(data) {
  lastResult = data;
  const box = $('#results');
  if (!box) return;
  if (!data.success) {
    box.innerHTML = `<div class="result-card error"><strong>${esc(data.error?.message || 'Request failed')}</strong></div>`;
    return;
  }
  $('#resultCount').textContent = `${data.meta.count} platform${data.meta.count === 1 ? '' : 's'}`;
  const cards = data.results.map(r => `
    <div class="result-card ${r.status}">
      <div class="result-top">
        <div><span class="result-name">${esc(r.name)}</span> <span class="result-meta">${r.length}/${r.limit}</span></div>
        <span class="pill ${r.status}">${r.status === 'ok' ? 'Ready' : r.status}</span>
      </div>
      ${r.issues.map(i => `<div class="issue ${i.severity}">${esc(i.message)}</div>`).join('')}
      <div class="result-text">${esc(r.text) || '<em style="color:var(--text3)">Empty</em>'}</div>
      ${r.firstComment ? `<div class="result-comment"><strong>First comment:</strong> ${esc(r.firstComment)}</div>` : ''}
      <div class="result-comment">Media: ${esc(r.mediaRule)}</div>
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" data-copy="${esc(r.platform)}">Copy text</button>
        ${r.firstComment ? `<button class="btn btn-outline btn-sm" data-copy-comment="${esc(r.platform)}">Copy comment</button>` : ''}
      </div>
    </div>`).join('');
  box.innerHTML = cards;
  $('#modeNote').style.display = offline ? 'block' : 'none';
}

async function adapt() {
  const payload = {
    text: $('#draft').value,
    platforms: selectedPlatforms(),
    overrides: collectOverrides()
  };
  if (!payload.platforms.length) { alert('Select at least one platform.'); return; }
  const btn = $('#adaptBtn');
  btn.disabled = true; btn.textContent = 'Adapting…';
  try {
    const res = await fetch('/api/adapt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    offline = false;
    renderResults(await res.json());
  } catch (e) {
    offline = true;
    renderResults(adaptPost(payload));
  } finally {
    btn.disabled = false; btn.textContent = 'Adapt now';
  }
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    document.execCommand('copy'); t.remove();
  }
}

function wireActions() {
  $('#draft')?.addEventListener('input', updateCounter);
  $('#adaptBtn')?.addEventListener('click', adapt);
  $('#clearBtn')?.addEventListener('click', () => {
    $('#draft').value = ''; updateCounter(); $('#results').innerHTML = '<div class="empty-state">Results will appear here.</div>'; lastResult = null;
  });
  $('#results')?.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    const commentBtn = e.target.closest('[data-copy-comment]');
    if (!lastResult?.results) return;
    if (copyBtn) {
      const r = lastResult.results.find(x => x.platform === copyBtn.dataset.copy);
      if (r) await copy(r.text);
    }
    if (commentBtn) {
      const r = lastResult.results.find(x => x.platform === commentBtn.dataset.copyComment);
      if (r?.firstComment) await copy(r.firstComment);
    }
  });
  $('#copyAllBtn')?.addEventListener('click', async () => {
    if (!lastResult?.results) return;
    await copy(lastResult.results.map(r => `${r.name}\n${r.text}${r.firstComment ? '\nFirst comment: ' + r.firstComment : ''}`).join('\n\n---\n\n'));
  });
  $('#downloadBtn')?.addEventListener('click', () => {
    if (!lastResult?.results) return;
    const blob = new Blob([JSON.stringify(lastResult, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'postbridge-queue-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); URL.revokeObjectURL(a.href);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  renderToggles();
  updateCounter();
  wireActions();
  const v = $('#engineVersion');
  if (v) v.textContent = VERSION;
});
