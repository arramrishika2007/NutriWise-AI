/**
 * dashboard.js — NutriWise AI Dashboard page
 * Initialises charts, water tracker, and diet rec modal
 */

'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  // Set today's date
  const dateEl = document.getElementById('waterDate');
  if (dateEl) {
    dateEl.textContent = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long'
    });
  }

  // Load and render water tracker
  try {
    const water = await apiGet('/api/water/log');
    renderWaterRing(water.glasses, water.target);
    renderWaterGlasses(water.glasses, water.target);
    document.getElementById('waterCount').textContent  = water.glasses;
    document.getElementById('waterGlasses').textContent = water.glasses;
    document.getElementById('waterTarget').textContent  = water.target;
    document.getElementById('waterTargetText').textContent = water.target;
  } catch {
    renderWaterRing(0, 8);
    renderWaterGlasses(0, 8);
  }

  // Load family profiles
  await loadFamilyProfiles();

  // Init charts
  initMacroChart();
  initMealChart();
});

/* ── Nutrition Charts ─────────────────────────────────────────────────────── */
let macroChartInstance = null;
let mealChartInstance  = null;

function initMacroChart() {
  const ctx = document.getElementById('macroChart');
  if (!ctx) return;
  macroChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Protein', 'Carbs', 'Fat', 'Fibre'],
      datasets: [{
        label: 'Daily Target (g)',
        data: [75, 250, 60, 30],
        backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b', '#8b5cf6'],
        borderRadius: 8,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.parsed.y}g`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(128,128,128,.1)' },
          ticks: { callback: v => v + 'g' },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

function initMealChart() {
  const ctx = document.getElementById('mealChart');
  if (!ctx) return;
  mealChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
      datasets: [{
        data: [25, 35, 30, 10],
        backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899'],
        borderWidth: 3,
        borderColor: 'transparent',
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 14, font: { size: 12 } } },
        tooltip: {
          callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed}%` },
        },
      },
    },
  });
}

function showChart(type) {
  const macroDiv = document.getElementById('chartMacro');
  const mealDiv  = document.getElementById('chartMeal');
  document.querySelectorAll('[onclick^="showChart"]').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');

  if (type === 'macro') {
    macroDiv.classList.remove('d-none');
    mealDiv.classList.add('d-none');
  } else {
    mealDiv.classList.remove('d-none');
    macroDiv.classList.add('d-none');
  }
}
