/**
 * calculators.js — NutriWise AI Calculators page
 * BMI, Calorie, Water intake calculations
 */

'use strict';

let _bmiGaugeChart   = null;
let _macroDonutChart = null;

/* ── BMI Calculator ──────────────────────────────────────────────────────── */
async function calcBMI() {
  const weight = parseFloat(document.getElementById('bmiWeight')?.value);
  const height = parseFloat(document.getElementById('bmiHeight')?.value);

  if (!weight || !height) {
    showToast('Please enter valid weight and height.', 'warning');
    return;
  }

  try {
    const data = await apiPost('/api/bmi', { weight_kg: weight, height_cm: height });
    showBMIResult(data);
  } catch (e) {
    showToast(e.message, 'danger');
  }
}

function showBMIResult(data) {
  const resultCard = document.getElementById('bmiResult');
  resultCard.style.display = '';

  document.getElementById('bmiValue').textContent    = data.bmi;
  document.getElementById('bmiAiTip').textContent    = data.ai_tip || data.advice;

  const catEl = document.getElementById('bmiCategory');
  const colorMap = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' };
  catEl.textContent  = data.category;
  catEl.className    = `badge fs-6 rounded-pill mt-2 ${colorMap[data.color] || 'bg-secondary'}`;

  const adviceEl = document.getElementById('bmiAdvice');
  adviceEl.textContent = data.advice;
  adviceEl.className   = `alert alert-${data.color} text-start`;

  drawBMIGauge(data.bmi);
}

function drawBMIGauge(bmi) {
  const ctx = document.getElementById('bmiGaugeChart');
  if (!ctx) return;

  if (_bmiGaugeChart) _bmiGaugeChart.destroy();

  // Map BMI into segments: 0-18.5 / 18.5-25 / 25-30 / 30-40
  const segments  = [18.5, 6.5, 5, 10]; // widths
  const colours   = ['#38bdf8', '#22c55e', '#f59e0b', '#ef4444'];
  const pointer   = Math.min(Math.max(bmi - 10, 0), 30); // offset into 10-40 range
  const pctPointer = pointer / 30;

  _bmiGaugeChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: segments,
        backgroundColor: colours,
        borderWidth: 0,
        circumference: 180,
        rotation: 270,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        tooltip: { enabled: false },
        legend: { display: false },
      },
      animation: { duration: 600 },
    },
  });
}

/* ── Calorie Calculator ──────────────────────────────────────────────────── */
async function calcCalories() {
  const weight   = parseFloat(document.getElementById('calWeight')?.value);
  const height   = parseFloat(document.getElementById('calHeight')?.value);
  const age      = parseInt(document.getElementById('calAge')?.value);
  const gender   = document.getElementById('calGender')?.value;
  const activity = document.getElementById('calActivity')?.value;
  const goal     = document.getElementById('calGoal')?.value;

  if (!weight || !height || !age) {
    showToast('Please fill in all required fields.', 'warning');
    return;
  }

  try {
    const data = await apiPost('/api/calories', {
      weight_kg: weight, height_cm: height,
      age, gender, activity_level: activity, goal,
    });
    showCalorieResult(data);
  } catch (e) {
    showToast(e.message, 'danger');
  }
}

function showCalorieResult(data) {
  const card = document.getElementById('calorieResult');
  card.classList.remove('d-none');

  const cards = [
    { label: 'BMR',    value: data.bmr,    unit: 'kcal', color: 'info',    icon: 'bi-activity', desc: 'Basal metabolic rate' },
    { label: 'TDEE',   value: data.tdee,   unit: 'kcal', color: 'primary', icon: 'bi-fire',     desc: 'Total daily energy' },
    { label: 'Target', value: data.target, unit: 'kcal', color: 'success', icon: 'bi-bullseye', desc: 'Your daily goal' },
  ];

  document.getElementById('calorieCards').innerHTML = cards.map(c => `
    <div class="col-md-4">
      <div class="card border-0 bg-${c.color}-subtle p-3 text-center">
        <i class="bi ${c.icon} text-${c.color} fs-4 mb-1"></i>
        <div class="fw-bold fs-4 text-${c.color}">${c.value}</div>
        <div class="small text-muted">${c.unit}</div>
        <div class="small fw-semibold">${c.label}</div>
        <div class="text-muted" style="font-size:.75rem">${c.desc}</div>
      </div>
    </div>`).join('');

  // Macro doughnut
  if (_macroDonutChart) _macroDonutChart.destroy();
  const ctx = document.getElementById('macroDonut');
  _macroDonutChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: [
        `Protein (${data.macros.protein_g}g)`,
        `Carbs (${data.macros.carbs_g}g)`,
        `Fat (${data.macros.fat_g}g)`,
      ],
      datasets: [{
        data: [data.macros.protein_g * 4, data.macros.carbs_g * 4, data.macros.fat_g * 9],
        backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b'],
        borderWidth: 3, borderColor: 'transparent', hoverOffset: 5,
      }],
    },
    options: {
      cutout: '60%',
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.label}: ${Math.round(ctx.parsed)} kcal`,
          },
        },
      },
    },
  });

  // Meal distribution
  const bd = data.breakdown;
  document.getElementById('mealDistribution').innerHTML = [
    { meal: '🌅 Breakfast', kcal: bd.breakfast, pct: 25 },
    { meal: '☀️ Lunch',     kcal: bd.lunch,     pct: 35 },
    { meal: '🌙 Dinner',    kcal: bd.dinner,    pct: 30 },
    { meal: '🍎 Snacks',    kcal: bd.snacks,    pct: 10 },
  ].map(r => `
    <div class="d-flex align-items-center gap-2 mb-2">
      <div style="width:80px;font-size:.85rem">${r.meal}</div>
      <div class="flex-grow-1">
        <div class="progress" style="height:8px">
          <div class="progress-bar bg-success" style="width:${r.pct}%"></div>
        </div>
      </div>
      <div class="small text-muted" style="width:70px;text-align:right">${r.kcal} kcal</div>
    </div>`).join('');
}

/* ── Water Calculator ────────────────────────────────────────────────────── */
async function calcWater() {
  const weight   = parseFloat(document.getElementById('waterWeight')?.value);
  const activity = document.getElementById('waterActivity')?.value;
  const climate  = document.getElementById('waterClimate')?.value;

  if (!weight) {
    showToast('Please enter your weight.', 'warning');
    return;
  }

  try {
    const data = await apiPost('/api/water', {
      weight_kg: weight, activity_level: activity, climate,
    });
    showWaterResult(data);
  } catch (e) {
    showToast(e.message, 'danger');
  }
}

function showWaterResult(data) {
  const card = document.getElementById('waterResult');
  card.classList.remove('d-none');

  document.getElementById('waterResultCards').innerHTML = [
    { label: 'Litres/day', value: data.litres, unit: 'L',       icon: 'bi-droplet-fill', color: 'info' },
    { label: 'Millilitres', value: data.ml,    unit: 'mL',      icon: 'bi-droplet',      color: 'primary' },
    { label: 'Glasses (250 mL)', value: data.glasses, unit: '🥛', icon: 'bi-cup-straw', color: 'success' },
  ].map(c => `
    <div class="col-md-4">
      <div class="card border-0 bg-${c.color}-subtle p-3 text-center">
        <i class="bi ${c.icon} text-${c.color} fs-4 mb-1"></i>
        <div class="fw-bold fs-4 text-${c.color}">${c.value}</div>
        <div class="small text-muted">${c.unit}</div>
        <div class="small fw-semibold">${c.label}</div>
      </div>
    </div>`).join('');

  const tipsList = document.getElementById('waterTips');
  tipsList.innerHTML = (data.tips || []).map(tip =>
    `<li class="list-group-item bg-transparent border-0 py-1 small">
       <i class="bi bi-check-circle-fill text-success me-2"></i>${tip}
     </li>`
  ).join('');
}
