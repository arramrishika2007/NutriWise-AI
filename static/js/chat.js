/**
 * chat.js — NutriWise AI Chat page
 * Handles message sending, streaming display, quick prompts,
 * member selection, and conversation download
 */

'use strict';

let _chatReady = false;

document.addEventListener('DOMContentLoaded', async () => {
  await loadFamilyProfiles();
  populateMemberSelect('memberSelect');

  // Pre-select member from URL param
  const urlMember = new URLSearchParams(window.location.search).get('member');
  if (urlMember !== null) {
    document.getElementById('memberSelect').value = urlMember;
    updateMemberPreview(parseInt(urlMember));
  }

  // Auto-grow textarea
  const input = document.getElementById('chatInput');
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    document.getElementById('charCount').textContent =
      `${input.value.length} / 2000`;
  });

  // Enter to send (Shift+Enter = newline)
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Member select change
  document.getElementById('memberSelect').addEventListener('change', e => {
    const v = e.target.value;
    updateMemberPreview(v === '' ? null : parseInt(v));
  });

  scrollToBottom();
  _chatReady = true;
});

/* ── Member Preview ──────────────────────────────────────────────────────── */
function updateMemberPreview(idx) {
  const box = document.getElementById('memberPreview');
  if (!box) return;
  if (idx === null || idx === undefined || !_familyProfiles[idx]) {
    box.innerHTML = '';
    return;
  }
  const p = _familyProfiles[idx];
  box.innerHTML = `
    <div class="d-flex align-items-center gap-2 p-2 bg-body-secondary rounded-3 mt-1">
      <span class="fs-4">${p.avatar || '👤'}</span>
      <div class="flex-grow-1 small">
        <div class="fw-semibold">${p.name}</div>
        <div class="text-muted">${p.age}y · ${p.gender} · ${p.weight}kg · ${p.diet_pref}</div>
        ${p.conditions ? `<div class="text-warning-emphasis"><i class="bi bi-heart-pulse me-1"></i>${p.conditions}</div>` : ''}
      </div>
    </div>`;
}

/* ── Send Message ────────────────────────────────────────────────────────── */
async function sendMessage() {
  const input  = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  const msg    = input.value.trim();
  if (!msg || !_chatReady) return;

  const memberSel = document.getElementById('memberSelect');
  const memberId  = memberSel.value !== '' ? parseInt(memberSel.value) : null;

  // Append user bubble
  appendMessage('user', msg);
  input.value = '';
  input.style.height = 'auto';
  document.getElementById('charCount').textContent = '0 / 2000';

  // Disable input
  input.disabled = true;
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';

  // Show typing indicator
  showTyping();

  try {
    const data = await apiPost('/api/chat', { message: msg, member_id: memberId });
    removeTyping();
    appendMessage('assistant', data.reply);
  } catch (e) {
    removeTyping();
    appendMessage('assistant', `⚠️ **Error:** ${e.message}. Please try again.`);
    showToast(e.message, 'danger');
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    sendBtn.innerHTML = '<i class="bi bi-send-fill"></i>';
    input.focus();
  }
}

/* ── Quick Prompt ────────────────────────────────────────────────────────── */
function sendQuickPrompt(text) {
  const input = document.getElementById('chatInput');
  if (input) {
    input.value = text;
    sendMessage();
  }
}

/* ── Append message bubble ───────────────────────────────────────────────── */
function appendMessage(role, text) {
  const container = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `nw-message ${role === 'user' ? 'nw-message-user' : 'nw-message-ai'}`;

  if (role === 'assistant') {
    div.innerHTML = `
      <div class="nw-message-avatar"><i class="bi bi-robot"></i></div>
      <div class="nw-message-bubble nw-markdown-content">${markdownToHtml(text)}</div>`;
  } else {
    div.innerHTML = `
      <div class="nw-message-bubble">${escHtml(text).replace(/\n/g,'<br>')}</div>
      <div class="nw-message-avatar nw-user-avatar"><i class="bi bi-person-fill"></i></div>`;
  }

  container.appendChild(div);
  scrollToBottom();
}

/* ── Typing indicator ────────────────────────────────────────────────────── */
function showTyping() {
  const tpl = document.getElementById('typingTemplate');
  if (!tpl) return;
  const clone = tpl.content.cloneNode(true);
  document.getElementById('chatMessages').appendChild(clone);
  scrollToBottom();
}

function removeTyping() {
  const t = document.getElementById('typingMsg');
  if (t) t.remove();
}

/* ── Scroll ──────────────────────────────────────────────────────────────── */
function scrollToBottom() {
  const el = document.getElementById('chatMessages');
  if (el) el.scrollTop = el.scrollHeight;
}

/* ── Clear & Download ────────────────────────────────────────────────────── */
async function clearChat() {
  if (!confirm('Clear the entire conversation history?')) return;
  try {
    await apiPost('/api/chat/clear', {});
    const container = document.getElementById('chatMessages');
    // Keep first welcome message only
    const msgs = container.querySelectorAll('.nw-message');
    for (let i = 1; i < msgs.length; i++) msgs[i].remove();
    showToast('Conversation cleared.', 'info');
  } catch {
    showToast('Could not clear history.', 'danger');
  }
}

function downloadChat() {
  const bubbles = document.querySelectorAll('#chatMessages .nw-message');
  let text = 'NutriWise AI — Conversation\n';
  text += `Generated: ${new Date().toLocaleString()}\n`;
  text += '='.repeat(50) + '\n\n';

  bubbles.forEach(b => {
    const isUser = b.classList.contains('nw-message-user');
    const bubble = b.querySelector('.nw-message-bubble');
    if (bubble) {
      text += isUser ? `👤 You:\n` : `🤖 NutriWise AI:\n`;
      text += (bubble.textContent || '').trim() + '\n\n';
    }
  });

  const blob = new Blob([text], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), {
    href: url, download: 'nutriwise-chat.txt'
  });
  a.click();
  URL.revokeObjectURL(url);
  showToast('Conversation downloaded!', 'success');
}
