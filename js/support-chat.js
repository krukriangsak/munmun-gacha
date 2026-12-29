window.activeSupportThreadId = null;

// เปิด/ปิดเมนู 3 จุดด้านบน
window.toggleMoreDropdown = function(event) {
  if (event) event.stopPropagation();
  const panel = document.getElementById('moreDropdownPanel');
  if (!panel) return;
  panel.classList.toggle('open');
  if (window.lucide) window.lucide.createIcons();
};

window.closeMoreDropdown = function() {
  const panel = document.getElementById('moreDropdownPanel');
  if (panel) panel.classList.remove('open');
};

document.addEventListener('click', (e) => {
  const wrap = document.querySelector('.more-menu-wrap');
  if (wrap && !wrap.contains(e.target)) {
    window.closeMoreDropdown();
  }
});

// หา ID ห้องแชทของผู้ใช้งานปัจจุบัน (รองรับทั้ง Google Account และผู้เยี่ยมชม)
window.getMyChatThreadId = function() {
  if (window.currentUser && window.currentUser.uid) {
    return window.currentUser.uid;
  }
  let guestId = localStorage.getItem('munmun_guest_chat_id');
  if (!guestId) {
    guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
    localStorage.setItem('munmun_guest_chat_id', guestId);
  }
  return guestId;
};

// เปิดหน้าต่างแชทติดต่อแอดมิน (ฝั่งผู้ใช้)
window.openSupportChatModal = function() {
  window.closeMoreDropdown();
  const modal = document.getElementById('supportChatModal');
  if (!modal) return;
  modal.style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();

  const threadId = window.getMyChatThreadId();
  if (typeof window.listenToUserSupportChat === 'function') {
    window.listenToUserSupportChat(threadId);
  }
};

window.sendUserSupportMessage = async function() {
  const input = document.getElementById('userChatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  const threadId = window.getMyChatThreadId();
  if (typeof window.postSupportMessageToFirestore === 'function') {
    await window.postSupportMessageToFirestore(threadId, 'user', text);
  }
};

// แสดงข้อความแชทฝั่งผู้ใช้
window.renderUserChatMessages = function(messages) {
  const box = document.getElementById('userChatMessagesBox');
  if (!box) return;

  if (!messages || messages.length === 0) {
    box.innerHTML = `
      <div style="text-align:center; color:#64748b; font-size:12.5px; margin:auto; padding:20px;">
        👋 สวัสดีครับ! หากพบปัญหาการใช้งาน การชำระเงิน VIP หรือมีข้อเสนอแนะ พิมพ์ข้อความทิ้งไว้ได้เลย แอดมินจะรีบตอบกลับครับ
      </div>`;
    return;
  }

  box.innerHTML = messages.map(m => {
    const isUser = m.sender === 'user';
    const timeStr = m.createdAtMs ? new Date(m.createdAtMs).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : 'เมื่อสักครู่';
    return `
      <div class="chat-bubble-row ${isUser ? 'from-user' : 'from-admin'}">
        <div class="chat-bubble">${escapeChatHtml(m.text)}</div>
        <div class="chat-meta">${isUser ? 'คุณ' : '👑 แอดมิน'} • ${timeStr}</div>
      </div>
    `;
  }).join('');

  box.scrollTop = box.scrollHeight;
};

// แสดงรายชื่อห้องแชทฝั่งแอดมิน
window.renderAdminChatThreads = function(threads) {
  const listEl = document.getElementById('adminChatThreadsList');
  const badgeEl = document.getElementById('adminUnreadChatsBadge');
  if (!listEl) return;

  const unreadTotal = threads.filter(t => t.unreadByAdmin).length;
  if (badgeEl) {
    badgeEl.innerText = unreadTotal > 0 ? `(${unreadTotal})` : '';
  }

  if (threads.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; color:#94a3b8; font-size:12px; padding:20px 6px;">ยังไม่มีข้อความติดต่อเข้ามา</div>`;
    return;
  }

  listEl.innerHTML = threads.map(t => {
    const isActive = window.activeSupportThreadId === t.id;
    return `
      <div class="thread-item ${isActive ? 'active' : ''}" onclick="selectAdminChatThread('${t.id}')">
        ${t.unreadByAdmin ? '<span class="thread-unread-pill">ใหม่</span>' : ''}
        <div style="font-size:12.5px; font-weight:700; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          ${escapeChatHtml(t.userName || 'ผู้ใช้งาน')}
        </div>
        <div style="font-size:11px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
          ${escapeChatHtml(t.lastMessage || '-')}
        </div>
      </div>
    `;
  }).join('');
};

window.selectAdminChatThread = function(threadId) {
  window.activeSupportThreadId = threadId;
  if (typeof window.listenToAdminThreadMessages === 'function') {
    window.listenToAdminThreadMessages(threadId);
  }
};

window.renderAdminChatMessages = function(threadInfo, messages) {
  const headerEl = document.getElementById('adminActiveChatHeader');
  const boxEl = document.getElementById('adminChatMessagesBox');
  if (!boxEl) return;

  if (headerEl && threadInfo) {
    headerEl.innerHTML = `💬 กำลังคุยกับ: <b>${escapeChatHtml(threadInfo.userName || threadInfo.id)}</b> <span style="font-size:11px; color:#64748b;">(${escapeChatHtml(threadInfo.userEmail || 'ผู้เยี่ยมชม')})</span>`;
  }

  if (!messages || messages.length === 0) {
    boxEl.innerHTML = `<div style="text-align:center; color:#94a3b8; font-size:12px; margin:auto;">ไม่มีข้อความในห้องนี้</div>`;
    return;
  }

  boxEl.innerHTML = messages.map(m => {
    const isAdmin = m.sender === 'admin';
    const timeStr = m.createdAtMs ? new Date(m.createdAtMs).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
    return `
      <div class="chat-bubble-row ${isAdmin ? 'from-user' : 'from-admin'}">
        <div class="chat-bubble">${escapeChatHtml(m.text)}</div>
        <div class="chat-meta">${isAdmin ? 'แอดมิน (คุณ)' : 'ลูกค้า'} • ${timeStr}</div>
      </div>
    `;
  }).join('');

  boxEl.scrollTop = boxEl.scrollHeight;
};

window.sendAdminReplyMessage = async function() {
  if (!window.activeSupportThreadId) {
    alert('กรุณาเลือกผู้ใช้งานทางด้านซ้ายก่อนตอบกลับครับ');
    return;
  }
  const input = document.getElementById('adminChatReplyInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  if (typeof window.postSupportMessageToFirestore === 'function') {
    await window.postSupportMessageToFirestore(window.activeSupportThreadId, 'admin', text);
  }
};

function escapeChatHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}