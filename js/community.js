window.communityPosts = [];
window.isListLockedByCommunity = false;

const SUBJECT_NAMES = {
  pastel: 'พาสเทลคลาสสิก / ทั่วไป',
  thai: 'ภาษาไทย',
  math: 'คณิตศาสตร์',
  sci: 'วิทยาศาสตร์และเทคโนโลยี',
  social: 'สังคมศึกษาฯ',
  health: 'สุขศึกษาและพลศึกษา',
  art: 'ศิลปะ',
  career: 'การงานอาชีพ',
  lang: 'ภาษาต่างประเทศ'
};

window.openCommunityModal = async function() {
  const modal = document.getElementById('communityModal');
  if (!modal) return;
  modal.style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();
  if (typeof window.fetchCommunityPosts === 'function') {
    await window.fetchCommunityPosts();
  }
};

window.openPublishCommunityModal = function() {
  const items = document.getElementById('itemInput').value.trim();
  if (!items) {
    alert('กรุณากรอกรายการในตู้กาชาปองก่อนแชร์ขึ้นคลังสาธารณะนะครับ!');
    return;
  }
  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนแชร์กิจกรรมขึ้นคลังสาธารณะนะครับ');
    if (typeof window.handleLoginClick === 'function') window.handleLoginClick();
    return;
  }
  document.getElementById('pubTitleInput').value = '';
  document.getElementById('pubDescInput').value = '';
  const subjSelect = document.getElementById('pubSubjectSelect');
  if (subjSelect && SUBJECT_NAMES[window.currentThemeId]) {
    subjSelect.value = window.currentThemeId;
  }
  document.getElementById('pubPermissionSelect').value = 'editable';
  window.openModal('publishCommunityModal');
};

window.submitCommunityPost = async function() {
  const title = document.getElementById('pubTitleInput').value.trim();
  const desc = document.getElementById('pubDescInput').value.trim();
  const subject = document.getElementById('pubSubjectSelect').value;
  const permission = document.getElementById('pubPermissionSelect').value; // 'editable' | 'locked'
  const items = document.getElementById('itemInput').value.trim();

  if (!title) return alert('กรุณาตั้งชื่อชุดกิจกรรมครับ');
  if (!items) return alert('ไม่พบรายการในตู้กาชาปองครับ');

  if (typeof window.createCommunityPostInFirestore === 'function') {
    const ok = await window.createCommunityPostInFirestore({
      title,
      desc,
      subject,
      permission,
      items
    });
    if (ok) {
      window.closeModal('publishCommunityModal');
      if (typeof confetti === 'function') confetti({ particleCount: 90, spread: 70 });
      alert('แชร์ชุดกิจกรรมขึ้นคลังสาธารณะเรียบร้อยแล้วครับ!');
      window.openCommunityModal();
    }
  }
};

window.renderCommunityFeed = function() {
  const grid = document.getElementById('communityFeedGrid');
  if (!grid) return;

  const searchQ = (document.getElementById('commSearchInput')?.value || '').trim().toLowerCase();
  const filterSubj = document.getElementById('commSubjectFilter')?.value || 'all';
  const sortBy = document.getElementById('commSortSelect')?.value || 'popular';

  let list = [...window.communityPosts];

  if (filterSubj !== 'all') {
    list = list.filter(p => p.subject === filterSubj);
  }
  if (searchQ) {
    list = list.filter(p =>
      (p.title || '').toLowerCase().includes(searchQ) ||
      (p.desc || '').toLowerCase().includes(searchQ) ||
      (p.authorName || '').toLowerCase().includes(searchQ)
    );
  }

  if (sortBy === 'popular') {
    list.sort((a, b) => ((b.likesCount || 0) * 2 + (b.playsCount || 0)) - ((a.likesCount || 0) * 2 + (a.playsCount || 0)));
  } else if (sortBy === 'most_played') {
    list.sort((a, b) => (b.playsCount || 0) - (a.playsCount || 0));
  } else {
    list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }

  if (list.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px 10px; color:#94a3b8; font-size:14px;">ยังไม่มีชุดกิจกรรมในหมวดหมู่นี้ กดปุ่ม "+ แชร์ชุดสุ่มของฉัน" เพื่อเป็นคนแรกได้เลยครับ!</div>`;
    return;
  }

  const currentUid = window.currentUser ? window.currentUser.uid : null;

  grid.innerHTML = list.map(post => {
    const lines = (post.items || '').split('\n').map(s => s.trim()).filter(Boolean);
    const previewItems = lines.slice(0, 3).map(l => l.replace(/^!/, '⭐ ').replace(/^\[IMG:.*?\]\s*/i, '🖼️ ').replace(/\s*\[x\d+\]$/i, '')).join(', ');
    const moreText = lines.length > 3 ? ` (+อีก ${lines.length - 3} รายการ)` : '';
    const isLiked = currentUid && Array.isArray(post.likedBy) && post.likedBy.includes(currentUid);
    const isLocked = post.permission === 'locked';
    const subjLabel = SUBJECT_NAMES[post.subject] || 'ทั่วไป';

    return `
      <div class="comm-card">
        <div>
          <div class="comm-card-top">
            <span class="comm-subject-pill">${subjLabel}</span>
            <span class="comm-lock-badge ${isLocked ? 'badge-locked' : 'badge-editable'}">
              ${isLocked ? '🔒 ห้ามแก้ไข' : '✏️ แก้ไขได้'}
            </span>
          </div>
          <h4 class="comm-title">${escapeHtml(post.title)}</h4>
          <p class="comm-desc">${escapeHtml(post.desc || 'ชุดกิจกรรมพร้อมสุ่มสำหรับห้องเรียน')}</p>
        </div>

        <div class="comm-preview-box">
          <b>ตัวอย่าง (${lines.length} ลูก):</b> ${escapeHtml(previewItems)}${moreText}
        </div>

        <div>
          <div class="comm-author-row">
            <span>โดย <b>${escapeHtml(post.authorName || 'คุณครู')}</b></span>
            <span>🎮 เล่นแล้ว ${post.playsCount || 0} ครั้ง</span>
          </div>
          <div class="comm-actions-row" style="margin-top:8px;">
            <button class="like-btn ${isLiked ? 'liked' : ''}" onclick="handleToggleLike('${post.id}')">
              ♥ ${post.likesCount || 0}
            </button>
            <button class="play-now-btn" onclick="playCommunityPost('${post.id}')">
              <i data-lucide="play" class="icon-xs"></i> ดึงไปเล่นทันที
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
};

window.handleToggleLike = async function(postId) {
  if (!window.currentUser) {
    alert('กรุณาเข้าสู่ระบบ Google ก่อนกดหัวใจให้กำลังใจผู้สร้างนะครับ');
    if (typeof window.handleLoginClick === 'function') window.handleLoginClick();
    return;
  }
  if (typeof window.toggleLikeCommunityPost === 'function') {
    await window.toggleLikeCommunityPost(postId);
  }
};

window.playCommunityPost = async function(postId) {
  const post = window.communityPosts.find(p => p.id === postId);
  if (!post) return;

  const textarea = document.getElementById('itemInput');
  textarea.value = post.items || '';

  // เปลี่ยนธีมตู้ให้ตรงกับหมวดวิชาของชุดกิจกรรม (ถ้ามี)
  if (post.subject && Array.isArray(window.themes)) {
    const matchedTheme = window.themes.find(t => t.id === post.subject);
    if (matchedTheme && !matchedTheme.vip) {
      window.applyTheme(matchedTheme);
    }
  }

  // ตรวจสอบสิทธิ์ (แก้ไขได้ / ห้ามแก้ไข)
  const lockBanner = document.getElementById('lockedListBanner');
  if (post.permission === 'locked') {
    window.isListLockedByCommunity = true;
    textarea.readOnly = true;
    textarea.style.background = '#f8fafc';
    if (lockBanner) {
      lockBanner.style.display = 'flex';
      document.getElementById('lockedBannerTitle').innerText = `ชุดกิจกรรม "${post.title}" ถูกล็อกไม่ให้แก้ไขรายการโดยผู้สร้าง`;
    }
  } else {
    window.unlockCommunityListMode();
  }

  window.syncBalls();
  window.closeModal('communityModal');
  window.playBeep(784, 0.12, 'triangle');

  if (typeof window.incrementCommunityPlayCount === 'function') {
    window.incrementCommunityPlayCount(postId);
  }
};

window.unlockCommunityListMode = function() {
  window.isListLockedByCommunity = false;
  const textarea = document.getElementById('itemInput');
  if (textarea) {
    textarea.readOnly = false;
    textarea.style.background = '#ffffff';
  }
  const lockBanner = document.getElementById('lockedListBanner');
  if (lockBanner) lockBanner.style.display = 'none';
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}