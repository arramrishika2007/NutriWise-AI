/**
 * substitutions.js — NutriWise AI Substitutions page
 */

'use strict';

async function findSubstitutions() {
  const input    = document.getElementById('subsFoodInput');
  const foodItem = input.value.trim();
  if (!foodItem) { showToast('Please enter a food item.', 'warning'); return; }

  const emptyEl   = document.getElementById('subsEmpty');
  const resultsEl = document.getElementById('subsResults');
  const gridEl    = document.getElementById('subsGrid');
  const aiBox     = document.getElementById('aiInsightBox');
  const aiText    = document.getElementById('aiInsightText');

  emptyEl.classList.add('d-none');
  resultsEl.classList.add('d-none');
  gridEl.innerHTML = `<div class="col-12 text-center py-4">
    <div class="spinner-border text-success"></div>
    <p class="text-muted mt-2 small">Finding healthy alternatives…</p>
  </div>`;
  resultsEl.classList.remove('d-none');
  aiBox.style.display = 'none';

  try {
    const data = await apiPost('/api/substitutions', { food_item: foodItem });

    document.getElementById('subsTitle').innerHTML =
      `Healthy Substitutes for <span class="text-success">${escHtml(data.food_item)}</span>`;

    gridEl.innerHTML = data.substitutions.map(s => `
      <div class="col-md-6">
        <div class="nw-sub-card">
          <div class="d-flex align-items-start gap-2">
            <span class="text-success fs-4">✅</span>
            <div>
              <div class="fw-semibold">${escHtml(s.item)}</div>
              <div class="text-muted small">${escHtml(s.benefit)}</div>
            </div>
          </div>
        </div>
      </div>`).join('');

    if (data.ai_insight) {
      aiText.textContent  = data.ai_insight;
      aiBox.style.display = '';
    }
  } catch (e) {
    gridEl.innerHTML = `<div class="col-12"><div class="alert alert-danger">${e.message}</div></div>`;
    showToast(e.message, 'danger');
  }
}

function quickSub(item) {
  document.getElementById('subsFoodInput').value = item;
  findSubstitutions();
}
