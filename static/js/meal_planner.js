/**
 * meal_planner.js — NutriWise AI Meal Planner page
 * Generate, display, copy, and download meal plans
 */

'use strict';

let _currentPlan = '';

document.addEventListener('DOMContentLoaded', async () => {
  await loadFamilyProfiles();
  populateMemberSelect('planMember');

  // Pre-select member from URL param
  const urlMember = new URLSearchParams(window.location.search).get('member');
  if (urlMember !== null) {
    document.getElementById('planMember').value = urlMember;
  }
});

/* ── Generate ────────────────────────────────────────────────────────────── */
async function generateMealPlan() {
  const btn = document.getElementById('generateBtn');
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Generating…`;

  // Show loading
  document.getElementById('planEmptyState').classList.add('d-none');
  document.getElementById('planLoading').classList.remove('d-none');
  document.getElementById('planContent').classList.add('d-none');
  document.getElementById('downloadPdfBtn').classList.add('d-none');
  document.getElementById('copyPlanBtn').classList.add('d-none');

  const memberVal = document.getElementById('planMember').value;

  const payload = {
    member_id:  memberVal !== '' ? parseInt(memberVal) : null,
    diet_type:  document.getElementById('dietType').value,
    plan_type:  document.querySelector('input[name="planType"]:checked').value,
    goal:       document.getElementById('dietGoal').value,
    calories:   document.getElementById('planCalories').value,
    allergies:  document.getElementById('planAllergies').value,
    conditions: document.getElementById('planConditions').value,
  };

  try {
    const data = await apiPost('/api/meal-plan', payload);
    _currentPlan = data.plan;

    const content = document.getElementById('planContent');
    content.innerHTML = markdownToHtml(data.plan);
    content.classList.remove('d-none');

    document.getElementById('planLoading').classList.add('d-none');
    document.getElementById('planTitle').innerHTML =
      `<i class="bi bi-calendar-check text-success me-2"></i>Your ${payload.plan_type === 'weekly' ? 'Weekly' : 'Daily'} Meal Plan`;

    document.getElementById('downloadPdfBtn').classList.remove('d-none');
    document.getElementById('copyPlanBtn').classList.remove('d-none');

    showToast('Meal plan generated! 🥗', 'success');
  } catch (e) {
    document.getElementById('planLoading').classList.add('d-none');
    document.getElementById('planContent').innerHTML =
      `<div class="alert alert-danger"><i class="bi bi-exclamation-triangle me-2"></i>${e.message}</div>`;
    document.getElementById('planContent').classList.remove('d-none');
    showToast(e.message, 'danger');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-magic me-2"></i>Generate Meal Plan`;
  }
}

/* ── Load Template ───────────────────────────────────────────────────────── */
function loadTemplate(dietType, goal, calories) {
  document.getElementById('dietType').value    = dietType;
  document.getElementById('dietGoal').value    = goal;
  document.getElementById('planCalories').value = calories;
  document.getElementById('planWeekly').checked = true;
  generateMealPlan();
}

/* ── Copy ────────────────────────────────────────────────────────────────── */
async function copyPlan() {
  if (!_currentPlan) return;
  try {
    await navigator.clipboard.writeText(_currentPlan);
    showToast('Meal plan copied to clipboard!', 'success');
  } catch {
    showToast('Could not copy — please select and copy manually.', 'warning');
  }
}

/* ── Download PDF ────────────────────────────────────────────────────────── */
function downloadPlanPDF() {
  if (!_currentPlan) return;
  const goal = document.getElementById('dietGoal').value.replace(/_/g, ' ');
  downloadTextAsPDF(_currentPlan, `Meal-Plan-${goal}`);
}
