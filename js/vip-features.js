window.vipShowtime = {
  mysteryMode: false,
  battleRoyaleMode: false,
  eliminatedList: []
};

window.vipScoreboard = [];

// สลับโหมดลูกบอลปริศนา (?)
window.toggleMysteryMode = function() {
  if (typeof window.checkVipAccess === 'function' && !window.checkVipAccess('โหมดลูกบอลปริศนา (?)')) return;
  window.vipShowtime.mysteryMode = !window.vipShowtime.mysteryMode;

  const btn = document.getElementById('btnMysteryMode');
  if (btn) btn.classList.toggle('active', window.vipShowtime.mysteryMode);

  if (typeof window.syncBalls === 'function') window.syncBalls();
  if (typeof window.playBeep === 'function') window.playBeep(720, 0.08, 'sine');
};

// สลับโหมดคัดออกผู้ชนะคนสุดท้าย (Battle Royale)
window.toggleBattleRoyale = function() {
  if (typeof window.checkVipAccess === 'function' && !window.checkVipAccess('โหมดคัดออกหาแชมป์ (Battle Royale)')) return;
  window.vipShowtime.battleRoyaleMode = !window.vipShowtime.battleRoyaleMode;
  window.vipShowtime.eliminatedList = [];

  const btn = document.getElementById('btnBattleRoyale');
  const banner = document.getElementById('showtimeBanner');
  if (btn) btn.classList.toggle('active', window.vipShowtime.battleRoyaleMode);
  if (banner) banner.classList.toggle('active', window.vipShowtime.battleRoyaleMode);

  const removeChk = document.getElementById('removeAfterSpin');
  if (window.vipShowtime.battleRoyaleMode && removeChk) {
    removeChk.checked = true;
  }

  window.updateBattleRoyaleStatus();
  if (typeof window.playBeep === 'function') window.playBeep(620, 0.1, 'triangle');
};

window.updateBattleRoyaleStatus = function() {
  const statusEl = document.getElementById('brRemainingText');
  if (!statusEl) return;
  const entries = window.parseWeightedEntries ? window.parseWeightedEntries() : [];
  const uniqueNames = [...new Set(entries.map(e => e.label))];
  statusEl.innerText = `ผู้รอดชีวิต: ${uniqueNames.length} คน`;
};

// แปลงข้อความที่มี [xจำนวน] เช่น "รางวัลใหญ่ [x3]"
window.parseWeightedEntries = function() {
  const inputEl = document.getElementById('itemInput');
  if (!inputEl) return [];
  const rawLines = inputEl.value.split('\n').map(s => s.trim()).filter(s => s !== '');
  const expanded = [];

  rawLines.forEach(line => {
    const match = line.match(/^(.*?)\s*\[x(\d+)\]$/i);
    if (match) {
      const cleanLabel = match[1].trim();
      let weight = parseInt(match[2], 10);
      if (isNaN(weight) || weight < 1) weight = 1;
      if (weight > 30) weight = 30;

      const isVip = window.isVipActive ? window.isVipActive() : false;
      const effectiveWeight = isVip ? weight : 1;

      for (let i = 0; i < effectiveWeight; i++) {
        expanded.push({
          raw: line,
          label: cleanLabel,
          weight: effectiveWeight,
          totalLines: rawLines.length
        });
      }
    } else {
      expanded.push({
        raw: line,
        label: line,
        weight: 1,
        totalLines: rawLines.length
      });
    }
  });

  return expanded;
};

// แทรก [x2] ต่อท้ายบรรทัดปัจจุบันอย่างรวดเร็ว
window.insertWeightTag = function() {
  if (typeof window.checkVipAccess === 'function' && !window.checkVipAccess('ระบบตั้งเรทโอกาสออก [xN]')) return;
  const textarea = document.getElementById('itemInput');
  if (!textarea) return;
  const start = textarea.selectionStart;
  const val = textarea.value;
  const lineEnd = val.indexOf('\n', start);
  const insertPos = lineEnd === -1 ? val.length : lineEnd;

  const before = val.slice(0, insertPos);
  const after = val.slice(insertPos);
  if (!before.endsWith(']')) {
    textarea.value = before + ' [x2]' + after;
    if (typeof window.syncBalls === 'function') window.syncBalls();
  }
  textarea.focus();
};

// ================= เฟส 2: เปลี่ยนป้ายชื่อตู้ & สติกเกอร์ (VIP Customization) =================
window.openCustomBrandModal = function() {
  if (typeof window.checkVipAccess === 'function' && !window.checkVipAccess('ตกแต่งป้ายชื่อตู้และสติกเกอร์')) return;
  const saved = JSON.parse(localStorage.getItem('munmun_custom_brand') || '{}');
  document.getElementById('customTitleInput').value = saved.title || 'MunMun Gacha';
  document.getElementById('customSubInput').value = saved.sub || 'ARCADE';
  document.getElementById('customStickerLeftInput').value = saved.stickerLeft || '★ 100% LUCKY';
  document.getElementById('customStickerRightInput').value = saved.stickerRight || 'SPIN ME! ✦';
  document.getElementById('customBrandModal').style.display = 'flex';
};

window.saveCustomBrand = function() {
  const data = {
    title: document.getElementById('customTitleInput').value.trim() || 'MunMun Gacha',
    sub: document.getElementById('customSubInput').value.trim() || 'ARCADE',
    stickerLeft: document.getElementById('customStickerLeftInput').value.trim() || '★ 100% LUCKY',
    stickerRight: document.getElementById('customStickerRightInput').value.trim() || 'SPIN ME! ✦'
  };
  localStorage.setItem('munmun_custom_brand', JSON.stringify(data));
  window.applyCustomBrand();
  if (typeof window.closeModal === 'function') window.closeModal('customBrandModal');
  if (typeof window.playBeep === 'function') window.playBeep(880, 0.12, 'triangle');
};

window.resetCustomBrand = function() {
  localStorage.removeItem('munmun_custom_brand');
  window.applyCustomBrand();
  if (typeof window.closeModal === 'function') window.closeModal('customBrandModal');
};

window.applyCustomBrand = function() {
  const saved = JSON.parse(localStorage.getItem('munmun_custom_brand') || '{}');
  const titleEl = document.getElementById('brandTitleText');
  const subEl = document.getElementById('brandSubText');
  const leftEl = document.getElementById('stickerLeftText');
  const rightEl = document.getElementById('stickerRightText');

  if (titleEl) titleEl.innerText = saved.title || 'MunMun Gacha';
  if (subEl) subEl.innerText = saved.sub || 'ARCADE';
  if (leftEl) leftEl.innerText = saved.stickerLeft || '★ 100% LUCKY';
  if (rightEl) rightEl.innerText = saved.stickerRight || 'SPIN ME! ✦';
};

// ================= เฟส 2: กระดานนับคะแนนในตัว (VIP Scoreboard) =================
window.toggleScoreboardWidget = function() {
  if (typeof window.checkVipAccess === 'function' && !window.checkVipAccess('กระดานนับคะแนนทีม/บุคคลในตัว')) return;
  const widget = document.getElementById('vipScoreboardWidget');
  const btn = document.getElementById('btnScoreboardToggle');
  if (!widget) return;

  const isOpen = widget.classList.toggle('active');
  if (btn) btn.classList.toggle('active', isOpen);
  if (isOpen && window.vipScoreboard.length === 0) {
    window.vipScoreboard = [
      { name: 'ทีมที่ 1', score: 0 },
      { name: 'ทีมที่ 2', score: 0 }
    ];
    window.renderScoreboard();
  }
};

window.addScoreboardTeam = function() {
  const input = document.getElementById('sbNewNameInput');
  if (!input) return;
  const name = input.value.trim();
  if (!name) return;
  window.vipScoreboard.push({ name, score: 0 });
  input.value = '';
  window.renderScoreboard();
};

window.changeScore = function(idx, delta) {
  if (!window.vipScoreboard[idx]) return;
  window.vipScoreboard[idx].score += delta;
  window.renderScoreboard();
  if (typeof window.playBeep === 'function') {
    window.playBeep(delta > 0 ? 780 : 420, 0.07, 'sine');
  }
};

window.removeScoreboardTeam = function(idx) {
  window.vipScoreboard.splice(idx, 1);
  window.renderScoreboard();
};

window.resetAllScores = function() {
  window.vipScoreboard.forEach(item => item.score = 0);
  window.renderScoreboard();
};

window.renderScoreboard = function() {
  const listEl = document.getElementById('sbListContainer');
  if (!listEl) return;
  if (window.vipScoreboard.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; font-size:12px; color:#94a3b8; padding:10px;">เพิ่มชื่อทีมหรือนักเรียนด้านบน</div>`;
    return;
  }
  listEl.innerHTML = window.vipScoreboard.map((item, idx) => `
    <div class="sb-row">
      <span class="sb-name" title="${item.name}">${item.name}</span>
      <div class="sb-controls">
        <button class="sb-btn sb-minus" onclick="changeScore(${idx}, -1)">-1</button>
        <span class="sb-score-val">${item.score}</span>
        <button class="sb-btn sb-plus" onclick="changeScore(${idx}, 1)">+1</button>
        <button class="sb-btn sb-del" onclick="removeScoreboardTeam(${idx})" title="ลบ">✕</button>
      </div>
    </div>
  `).join('');
};

// โหลดการตั้งค่าชื่อตู้เมื่อเปิดหน้าเว็บ
window.addEventListener('DOMContentLoaded', () => {
  window.applyCustomBrand();
});