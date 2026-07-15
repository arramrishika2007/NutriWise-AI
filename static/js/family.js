/**
 * family.js — NutriWise AI Family Profiles page
 * Add, edit, delete family member profiles
 */

'use strict';

let _editingId = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadFamilyProfiles();
  if (_familyProfiles.length > 0) renderProfiles();
});

/* ── Avatar Picker ───────────────────────────────────────────────────────── */
function selectAvatar(emoji, btn) {
  document.getElementById('memberAvatar').value = emoji;
  document.querySelectorAll('.nw-avatar-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}

/* ── Render profiles dynamically ────────────────────────────────────────── */
function renderProfiles() {
  const grid = document.getElementById('profilesGrid');
  if (!grid) return;
  if (_familyProfiles.length === 0) {
    grid.innerHTML = `
      <div class="col-12">
        <div class="nw-empty-state text-center py-5">
          <div class="nw-empty-icon mb-3">👨‍👩‍👧‍👦</div>
          <h5 class="fw-semibold text-muted">No family members yet</h5>
          <p class="text-muted small mb-3">Add family members for personalised nutrition plans.</p>
          <button class="btn btn-success rounded-pill" data-bs-toggle="modal"
                  data-bs-target="#addMemberModal">
            <i class="bi bi-plus-circle me-2"></i>Add First Member
          </button>
        </div>
      </div>`;
    return;
  }

  grid.innerHTML = _familyProfiles.map((p, i) => `
    <div class="col-md-6 col-lg-4 animate-fade-in" style="--delay:${i * 0.07}s">
      <div class="card border-0 nw-card nw-profile-card h-100">
        <div class="card-body p-4">
          <div class="d-flex align-items-start gap-3 mb-3">
            <div class="nw-avatar-circle"><span class="fs-3">${p.avatar || '👤'}</span></div>
            <div class="flex-grow-1">
              <h5 class="fw-semibold mb-0">${p.name}</h5>
              <small class="text-muted">${p.age} yrs · ${p.gender}</small>
            </div>
            <div class="dropdown">
              <button class="btn btn-sm btn-outline-secondary border-0" data-bs-toggle="dropdown">
                <i class="bi bi-three-dots-vertical"></i>
              </button>
              <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                <li><a class="dropdown-item" href="#" onclick="editProfile(${i})">
                  <i class="bi bi-pencil me-2 text-primary"></i>Edit</a></li>
                <li><a class="dropdown-item" href="/chat?member=${i}">
                  <i class="bi bi-chat-dots me-2 text-success"></i>Chat for ${p.name}</a></li>
                <li><a class="dropdown-item" href="/meal-planner?member=${i}">
                  <i class="bi bi-calendar-week me-2 text-info"></i>Plan Meals</a></li>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item text-danger" href="#" onclick="deleteProfile(${i}, '${p.name}')">
                  <i class="bi bi-trash3 me-2"></i>Delete</a></li>
              </ul>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-2 mb-2">
            <span class="badge bg-body-secondary text-body-secondary border">⚖️ ${p.weight} kg</span>
            <span class="badge bg-body-secondary text-body-secondary border">📏 ${p.height} cm</span>
            <span class="badge bg-body-secondary text-body-secondary border">${dietIcon(p.diet_pref)} ${capitalize(p.diet_pref)}</span>
          </div>
          ${p.conditions ? `<div class="small text-muted mb-1"><i class="bi bi-heart-pulse text-warning me-1"></i>${p.conditions}</div>` : ''}
          ${p.allergies  ? `<div class="small text-muted mb-1"><i class="bi bi-exclamation-triangle text-danger me-1"></i>${p.allergies}</div>` : ''}
          <div class="d-flex gap-2 mt-3 pt-3 border-top">
            <a href="/chat?member=${i}" class="btn btn-sm btn-success flex-fill rounded-pill">
              <i class="bi bi-chat-dots me-1"></i>Chat
            </a>
            <a href="/meal-planner?member=${i}" class="btn btn-sm btn-outline-success flex-fill rounded-pill">
              <i class="bi bi-calendar me-1"></i>Plan
            </a>
          </div>
        </div>
      </div>
    </div>`).join('');
}

function dietIcon(pref) {
  const map = { vegetarian: '🌿', 'non-vegetarian': '🍗', vegan: '🌱', jain: '🪷', eggetarian: '🥚' };
  return map[pref] || '🍽️';
}
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

/* ── Save Member ─────────────────────────────────────────────────────────── */
async function saveMember() {
  const form = document.getElementById('memberForm');
  form.classList.add('was-validated');

  if (!form.checkValidity()) {
    showToast('Please fill in all required fields.', 'warning');
    return;
  }

  const payload = {
    id:         _editingId,
    name:       document.getElementById('memberName').value.trim(),
    age:        document.getElementById('memberAge').value,
    gender:     document.getElementById('memberGender').value,
    weight:     document.getElementById('memberWeight').value,
    height:     document.getElementById('memberHeight').value,
    diet_pref:  document.getElementById('memberDietPref').value,
    goal:       document.getElementById('memberGoal').value,
    conditions: document.getElementById('memberConditions').value,
    allergies:  document.getElementById('memberAllergies').value,
    avatar:     document.getElementById('memberAvatar').value,
  };

  try {
    await apiPost('/api/family', payload);
    _familyProfiles = await apiGet('/api/family');
    renderProfiles();

    // Update stat card on dashboard (if visible)
    const stat = document.getElementById('statFamilyCount');
    if (stat) stat.textContent = _familyProfiles.length;

    bootstrap.Modal.getInstance(document.getElementById('addMemberModal'))?.hide();
    showToast(`${payload.name} saved successfully! 🎉`, 'success');
    resetForm();
  } catch (e) {
    showToast(e.message, 'danger');
  }
}

/* ── Edit Member ─────────────────────────────────────────────────────────── */
function editProfile(idx) {
  const p = _familyProfiles[idx];
  if (!p) return;

  _editingId = idx;
  document.getElementById('memberModalTitle').innerHTML =
    `<i class="bi bi-pencil text-success me-2"></i>Edit ${p.name}`;

  document.getElementById('memberId').value         = idx;
  document.getElementById('memberName').value       = p.name;
  document.getElementById('memberAge').value        = p.age;
  document.getElementById('memberGender').value     = p.gender;
  document.getElementById('memberWeight').value     = p.weight;
  document.getElementById('memberHeight').value     = p.height;
  document.getElementById('memberDietPref').value   = p.diet_pref;
  document.getElementById('memberGoal').value       = p.goal;
  document.getElementById('memberConditions').value = p.conditions || '';
  document.getElementById('memberAllergies').value  = p.allergies || '';
  document.getElementById('memberAvatar').value     = p.avatar || '👤';

  // Highlight selected avatar
  document.querySelectorAll('.nw-avatar-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.emoji === p.avatar);
  });

  new bootstrap.Modal(document.getElementById('addMemberModal')).show();
}

/* ── Delete Member ───────────────────────────────────────────────────────── */
async function deleteProfile(idx, name) {
  if (!confirm(`Remove ${name} from family profiles?`)) return;

  try {
    const resp = await fetch(`/api/family/${idx}`, { method: 'DELETE' });
    if (!resp.ok) throw new Error((await resp.json()).error);
    _familyProfiles = await apiGet('/api/family');
    renderProfiles();
    showToast(`${name} removed.`, 'info');
  } catch (e) {
    showToast(e.message, 'danger');
  }
}

/* ── Reset form ──────────────────────────────────────────────────────────── */
function resetForm() {
  _editingId = null;
  document.getElementById('memberForm').reset();
  document.getElementById('memberForm').classList.remove('was-validated');
  document.getElementById('memberAvatar').value = '👤';
  document.querySelectorAll('.nw-avatar-btn').forEach(b => b.classList.remove('selected'));
  document.getElementById('memberModalTitle').innerHTML =
    `<i class="bi bi-person-plus text-success me-2"></i>Add Family Member`;
}

// Reset form when modal closes
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('addMemberModal');
  if (modal) modal.addEventListener('hidden.bs.modal', resetForm);
});
