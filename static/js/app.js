/**
 * app.js — NutriWise AI Global JavaScript
 * Theme toggle, shared utilities, navbar behaviour
 */

'use strict';

/* ── Theme Toggle ─────────────────────────────────────────────────────────── */
(function initTheme() {
  const saved = localStorage.getItem('nw-theme') || 'light';
  applyTheme(saved);
})();

function applyTheme(mode) {
  document.documentElement.setAttribute('data-bs-theme', mode);
  const icon = document.getElementById('themeIcon');
  if (icon) {
    icon.className = mode === 'dark'
      ? 'bi bi-sun-fill'
      : 'bi bi-moon-stars-fill';
  }
  localStorage.setItem('nw-theme', mode);
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }
});

/* ── Toast Helper ─────────────────────────────────────────────────────────── */
function showToast(msg, type = 'success', duration = 3000) {
  // Remove existing
  const old = document.getElementById('nw-toast');
  if (old) old.remove();

  const div = document.createElement('div');
  div.id = 'nw-toast';
  div.className = `toast align-items-center text-bg-${type} border-0 show position-fixed bottom-0 end-0 m-3`;
  div.style.zIndex = 9999;
  div.innerHTML = `
    <div class="d-flex">
      <div class="toast-body fw-medium">${msg}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto"
              onclick="this.closest('.toast').remove()"></button>
    </div>`;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), duration);
}

/* ── Markdown → safe HTML ─────────────────────────────────────────────────── */
function markdownToHtml(text) {
  if (!text) return '';
  let html = text
    // Code blocks
    .replace(/```[\s\S]*?```/g, m => `<pre><code>${escHtml(m.slice(3,-3).trim())}</code></pre>`)
    // Headings
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
    .replace(/^# (.+)$/gm,   '<h1>$1</h1>')
    // Bold / italic
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,    '<em>$1</em>')
    // Unordered list
    .replace(/^\s*[-*+] (.+)$/gm, '<li>$1</li>')
    // Ordered list
    .replace(/^\s*\d+\. (.+)$/gm, '<li>$1</li>')
    // Horizontal rules
    .replace(/^---+$/gm, '<hr />')
    // Paragraphs (double newline)
    .replace(/\n{2,}/g, '</p><p>')
    // Single newlines
    .replace(/\n/g, '<br />');

  // Wrap loose <li> groups in <ul>
  html = html.replace(/(<li>.*?<\/li>(\s*<br \/>)?)+/gs,
    m => `<ul>${m.replace(/<br \/>/g, '')}</ul>`);

  return `<p>${html}</p>`;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ── API Helpers ──────────────────────────────────────────────────────────── */
async function apiPost(url, data) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await resp.json();
  if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
  return json;
}

async function apiGet(url) {
  const resp = await fetch(url);
  const json = await resp.json();
  if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
  return json;
}

/* ── Family profiles cache (shared) ──────────────────────────────────────── */
let _familyProfiles = [];

async function loadFamilyProfiles() {
  try {
    _familyProfiles = await apiGet('/api/family');
  } catch {
    _familyProfiles = [];
  }
  return _familyProfiles;
}

function populateMemberSelect(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const current = sel.value;
  // Keep first option (General)
  while (sel.options.length > 1) sel.remove(1);
  _familyProfiles.forEach((p, i) => {
    const opt = new Option(`${p.avatar || '👤'} ${p.name}`, i);
    sel.add(opt);
  });
  sel.value = current;
}

/* ── Download helpers ─────────────────────────────────────────────────────── */
function downloadTextAsPDF(content, filename) {
  // Simple print-to-PDF approach using a new window
  const win = window.open('', '_blank');
  win.document.write(`
    <!DOCTYPE html><html><head>
    <meta charset="UTF-8">
    <title>${filename}</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.6;
             max-width: 800px; margin: 2rem auto; color: #1f2328; }
      h1,h2,h3 { color: #16a34a; }
      h1 { font-size: 1.4rem; } h2 { font-size: 1.2rem; } h3 { font-size: 1.05rem; }
      ul { padding-left: 1.2rem; }
      @media print { body { margin: 0; } }
    </style></head><body>
    <h1>🥗 NutriWise AI — ${filename}</h1>
    <p><small>Generated: ${new Date().toLocaleString()}</small></p>
    <hr>
    ${markdownToHtml(content)}
    <hr><p><small>⚠️ This is AI-generated nutritional guidance only. Consult a registered dietitian for medical advice.</small></p>
    </body></html>`);
  win.document.close();
  setTimeout(() => { win.print(); }, 500);
}

/* ── Water tracker (used on dashboard) ───────────────────────────────────── */
let waterRingChart = null;

function renderWaterRing(glasses, target) {
  const canvas = document.getElementById('waterRingChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const pct = Math.min(glasses / target, 1);

  if (waterRingChart) waterRingChart.destroy();
  waterRingChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: [pct, 1 - pct],
        backgroundColor: [
          pct >= 1 ? '#22c55e' : '#38bdf8',
          getComputedStyle(document.documentElement)
            .getPropertyValue('--bs-border-color') || '#e5e7eb',
        ],
        borderWidth: 0,
        cutout: '78%',
      }],
    },
    options: {
      responsive: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      animation: { duration: 600 },
    },
  });
}

function renderWaterGlasses(glasses, target) {
  const grid = document.getElementById('waterGlassGrid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < target; i++) {
    const span = document.createElement('span');
    span.textContent = i < glasses ? '💧' : '🫙';
    span.style.fontSize = '1.4rem';
    span.style.cursor = 'pointer';
    span.title = i < glasses ? 'Logged' : 'Click to add';
    grid.appendChild(span);
  }
}

async function updateWater(action) {
  try {
    const data = await apiPost('/api/water/log', { action });
    document.getElementById('waterCount').textContent   = data.glasses;
    document.getElementById('waterGlasses').textContent = data.glasses;
    document.getElementById('waterTarget').textContent  = data.target;
    document.getElementById('waterTargetText').textContent = data.target;
    renderWaterRing(data.glasses, data.target);
    renderWaterGlasses(data.glasses, data.target);

    // Update stat card on dashboard
    const stat = document.getElementById('statWaterGlasses');
    if (stat) stat.textContent = data.glasses;

    if (data.glasses >= data.target) {
      showToast('💧 Hydration goal achieved! Great work!', 'success');
    }
  } catch (e) {
    showToast('Could not update water log.', 'danger');
  }
}

/* ── Diet recommendation (dashboard) ─────────────────────────────────────── */
let _lastDietRecText = '';

async function getDietRec(condition) {
  const box   = document.getElementById('dietRecModalBody');
  const title = document.getElementById('dietRecModalTitle');
  if (!box) return;

  title.innerHTML = `<i class="bi bi-heart-pulse me-2 text-success"></i>Diet for ${condition}`;
  box.innerHTML   = `<div class="text-center py-4">
    <div class="spinner-border text-success mb-3" role="status"></div>
    <p class="text-muted">Loading recommendations…</p></div>`;
  _lastDietRecText = '';

  const modal = new bootstrap.Modal(document.getElementById('dietRecModal'));
  modal.show();

  try {
    const data = await apiPost('/api/diet-recommendation', { condition });
    _lastDietRecText = data.recommendation;
    box.innerHTML = `<div class="nw-markdown-content">${markdownToHtml(data.recommendation)}</div>`;
    document.getElementById('downloadPdfBtn') && (document.getElementById('downloadPdfBtn').style.display = '');
  } catch (e) {
    box.innerHTML = `<div class="alert alert-danger">${e.message}</div>`;
  }
}

function downloadDietRec() {
  if (_lastDietRecText) downloadTextAsPDF(_lastDietRecText, 'Diet-Recommendation');
}

/* ── Quick calorie on dashboard ──────────────────────────────────────────── */
async function quickCalorie() {
  const w = parseFloat(document.getElementById('qWeight')?.value);
  const h = parseFloat(document.getElementById('qHeight')?.value);
  const el = document.getElementById('quickCalResult');
  if (!w || !h || !el) return;

  el.innerHTML = '<small class="text-muted">Calculating…</small>';
  try {
    const d = await apiPost('/api/calories', {
      weight_kg: w, height_cm: h, age: 30,
      gender: 'female', activity_level: 'moderate', goal: 'maintain'
    });
    el.innerHTML = `<div class="d-flex gap-3 flex-wrap mt-1">
      <span class="badge bg-success-subtle text-success border border-success-subtle">
        🔥 TDEE: ${d.tdee} kcal
      </span>
      <span class="badge bg-primary-subtle text-primary border border-primary-subtle">
        Protein: ${d.macros.protein_g}g
      </span>
      <span class="badge bg-warning-subtle text-warning border border-warning-subtle">
        Carbs: ${d.macros.carbs_g}g
      </span>
      <span class="badge bg-info-subtle text-info border border-info-subtle">
        Fat: ${d.macros.fat_g}g
      </span>
    </div>`;
  } catch (e) {
    el.innerHTML = `<small class="text-danger">${e.message}</small>`;
  }
}
