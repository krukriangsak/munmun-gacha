window.vipShowtime = {
  mysteryMode: false,
  battleRoyaleMode: false,
  scoreboardOpen: false,
  scores: JSON.parse(localStorage.getItem('munmun_vip_scores') || '[]'),
  brand: JSON.parse(localStorage.getItem('munmun_vip_brand') || '{"title":"MunMun Gacha","sub":"ARCADE","left":"★ 100% LUCKY","right":"SPIN ME! ✦"}')
};

// 1. แปลงรายชื่อพร้อมระบบถ่วงน้ำหนัก [xN]
window.parseWeightedEntries = function() {
  const raw = document.getElementById('itemInput').value;
  const lines = raw.split('\n').map(s => s.trim()).filter(s => s !== '');
  const entries = [];
  const allowWeight = window.isVipActive ? window.isVipActive() : false;

  lines.forEach(line => {
    let weight = 1;
    let label = line;
    const match = line.match(/^(.*?)\s*\[x(\d+)\]$/i);
    if (match) {
      label = match[1].trim();
      if (allowWeight) {
        weight = Math.min(Math.max(parseInt(match[2], 10) || 1, 1), 15);
      }
    }
    if (label !== '') {
      for (let i = 0; i < weight; i++) {
        entries.push({ label, weight });
      }
    }
  });
  return entries;
};

// ปุ่มช่วยใส่แท็ก [x2] ท้ายบรรทัดที่เลือก
window.insertWeightTag = function() {
  if (!window.checkVipAccess('ระบบถ่วงน้ำหนักโอกาสออก [xN]')) return;
  const ta = document.getElementById('itemInput');
  const start = ta.selectionStart;
  const text = ta.value;
  const lineEnd = text.indexOf('\n', start);
  const insertPos = lineEnd === -1 ? text.length : lineEnd;
  const before = text.substring(0, insertPos);
  const after = text.substring(insertPos);

  if (/\s*\[x\d+\]$/i.test(before)) {
    ta.value = before.replace(/\[x(\d+)\]$/i, (_, n) => `[x${Math.min(parseInt(n, 10) + 1, 10)}]`) + after;
  } else {
    ta.value = before + ' [x2]' + after;
  }
  window.syncBalls();
};

// 2. โหมดลูกบอลปริศนา (?)
window.toggleMysteryMode = function() {
  if (!window.checkVipAccess('โหมดลูกบอลปริศนา (?)')) return;
  window.vipShowtime.mysteryMode = !window.vipShowtime.mysteryMode;
  const btn = document.getElementById('btnMysteryMode');
  if (btn) btn.classList.toggle('active', window.vipShowtime.mysteryMode);
  window.syncBalls();
};

// 3. โหมดคัดออกผู้ชนะคนสุดท้าย (Battle Royale)
window.toggleBattleRoyale = function() {
  if (!window.checkVipAccess('โหมดคัดออกผู้ชนะคนสุดท้าย (Battle Royale)')) return;
  window.vipShowtime.battleRoyaleMode = !window.vipShowtime.battleRoyaleMode;
  const btn = document.getElementById('btnBattleRoyale');
  const banner = document.getElementById('showtimeBanner');
  const removeChk = document.getElementById('removeAfterSpin');

  if (btn) btn.classList.toggle('active', window.vipShowtime.battleRoyaleMode);
  if (banner) banner.style.display = window.vipShowtime.battleRoyaleMode ? 'flex' : 'none';
  if (window.vipShowtime.battleRoyaleMode && removeChk) {
    removeChk.checked = true;
  }
  window.updateBattleRoyaleStatus();
};

window.updateBattleRoyaleStatus = function() {
  const bannerText = document.getElementById('brRemainingText');
  if (!bannerText) return;
  const entries = window.parseWeightedEntries();
  const uniqueNames = [...new Set(entries.map(e => e.label))];
  bannerText.innerText = `ผู้รอดชีวิต: ${uniqueNames.length} คน`;
};

// 4. กระดานนับคะแนนทีม/บุคคล (VIP Scoreboard)
window.toggleScoreboardWidget = function() {
  if (!window.checkVipAccess('กระดานนับคะแนนในตัว')) return;
  const widget = document.getElementById('vipScoreboardWidget');
  const btn = document.getElementById('btnScoreboardToggle');
  if (!widget) return;

  window.vipShowtime.scoreboardOpen = !window.vipShowtime.scoreboardOpen;
  widget.style.display = window.vipShowtime.scoreboardOpen ? 'flex' : 'none';
  if (btn) btn.classList.toggle('active', window.vipShowtime.scoreboardOpen);
  if (window.vipShowtime.scoreboardOpen) window.renderScoreboard();
};

window.addScoreboardTeam = function() {
  const inp = document.getElementById('sbNewNameInput');
  if (!inp) return;
  const name = inp.value.trim();
  if (!name) return;
  window.vipShowtime.scores.push({ name, points: 0 });
  inp.value = '';
  saveAndRenderScores();
};

window.changeTeamScore = function(idx, delta) {
  if (window.vipShowtime.scores[idx]) {
    window.vipShowtime.scores[idx].points += delta;
    if (window.playBeep) window.playBeep(delta > 0 ? 784 : 330, 0.08, 'triangle');
    saveAndRenderScores();
  }
};

window.removeScoreTeam = function(idx) {
  window.vipShowtime.scores.splice(idx, 1);
  saveAndRenderScores();
};

window.resetAllScores = function() {
  window.vipShowtime.scores.forEach(t => t.points = 0);
  saveAndRenderScores();
};

function saveAndRenderScores() {
  localStorage.setItem('munmun_vip_scores', JSON.stringify(window.vipShowtime.scores));
  window.renderScoreboard();
}

window.renderScoreboard = function() {
  const list = document.getElementById('sbListContainer');
  if (!list) return;
  if (window.vipShowtime.scores.length === 0) {
    list.innerHTML = `<div style="text-align:center; color:#999; font-size:12px; padding:14px 0;">ยังไม่มีรายชื่อทีม กดเพิ่มด้านบนได้เลย</div>`;
    return;
  }
  list.innerHTML = window.vipShowtime.scores.map((t, i) => `
    <div class="sb-item">
      <span class="sb-name" title="${t.name}">${t.name}</span>
      <div class="sb-controls">
        <button class="sb-step-btn sb-minus" onclick="changeTeamScore(${i}, -1)">-</button>
        <span class="sb-score">${t.points}</span>
        <button class="sb-step-btn sb-plus" onclick="changeTeamScore(${i}, 1)">+</button>
        <button class="sb-del-btn" onclick="removeScoreTeam(${i})" title="ลบทีม">×</button>
      </div>
    </div>
  `).join('');
};

// 5. ตกแต่งป้ายชื่อตู้ & สติกเกอร์ (Custom Branding)
window.openCustomBrandModal = function() {
  if (!window.checkVipAccess('ตกแต่งป้ายชื่อตู้ & สติกเกอร์')) return;
  const b = window.vipShowtime.brand;
  document.getElementById('customTitleInput').value = b.title;
  document.getElementById('customSubInput').value = b.sub;
  document.getElementById('customStickerLeftInput').value = b.left;
  document.getElementById('customStickerRightInput').value = b.right;
  window.openModal('customBrandModal');
};

window.saveCustomBrand = function() {
  window.vipShowtime.brand = {
    title: document.getElementById('customTitleInput').value.trim() || 'MunMun Gacha',
    sub: document.getElementById('customSubInput').value.trim() || 'ARCADE',
    left: document.getElementById('customStickerLeftInput').value.trim() || '★ 100% LUCKY',
    right: document.getElementById('customStickerRightInput').value.trim() || 'SPIN ME! ✦'
  };
  localStorage.setItem('munmun_vip_brand', JSON.stringify(window.vipShowtime.brand));
  window.applyCustomBrand();
  window.closeModal('customBrandModal');
};

window.resetCustomBrand = function() {
  window.vipShowtime.brand = { title: 'MunMun Gacha', sub: 'ARCADE', left: '★ 100% LUCKY', right: 'SPIN ME! ✦' };
  localStorage.setItem('munmun_vip_brand', JSON.stringify(window.vipShowtime.brand));
  window.applyCustomBrand();
  window.closeModal('customBrandModal');
};

window.applyCustomBrand = function() {
  const b = window.vipShowtime.brand;
  const tEl = document.getElementById('brandTitleText');
  const sEl = document.getElementById('brandSubText');
  const lEl = document.getElementById('stickerLeftText');
  const rEl = document.getElementById('stickerRightText');
  if (tEl) tEl.innerText = b.title;
  if (sEl) sEl.innerText = b.sub;
  if (lEl) lEl.innerText = b.left;
  if (rEl) rEl.innerText = b.right;
};

// 6. VIP QR Live: สร้าง QR Code การ์ดรางวัล / โจทย์ให้ผู้เล่นสแกนรับบนมือถือ
window.openLiveResultQrModal = function() {
  if (!window.checkVipAccess('VIP QR Live สร้างการ์ดรางวัลบนมือถือ')) return;
  if (!window.lastSpunResults || window.lastSpunResults.length === 0) {
    alert('ยังไม่มีผลลัพธ์การหมุนในรอบนี้ครับ');
    return;
  }

  const p1 = window.lastSpunResults[0];
  const p2 = window.lastSpunResults[1] || null;
  const finalString = p2 ? `${p1.text} & ${p2.text}` : p1.text;
  const isJackpot = p1.isJackpot || (p2 && p2.isJackpot);
  const brandTitle = window.vipShowtime.brand.title || 'MunMun Gacha';
  const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

  const payload = JSON.stringify({
    t: finalString,
    j: isJackpot ? 1 : 0,
    b: brandTitle,
    tm: timeStr
  });

  const encoded = btoa(encodeURIComponent(payload));
  const baseUrl = window.location.origin + window.location.pathname;
  const liveCardUrl = `${baseUrl}?prize=${encoded}`;

  document.getElementById('liveQrImage').src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(liveCardUrl)}`;
  document.getElementById('livePrizePreviewText').innerText = finalString;
  document.getElementById('liveCardLinkInput').value = liveCardUrl;

  window.openModal('liveResultQrModal');
};

window.copyLiveCardLink = function() {
  const inp = document.getElementById('liveCardLinkInput');
  if (!inp) return;
  inp.select();
  navigator.clipboard.writeText(inp.value);
  alert('คัดลอกลิงก์การ์ดรางวัลเรียบร้อยแล้วครับ!');
};

// ตรวจสอบหากผู้เล่นเปิดลิงก์จากการสแกน QR การ์ดรางวัลบนมือถือ (?prize=...)
window.checkIncomingPrizeCard = function() {
  const params = new URLSearchParams(window.location.search);
  const prizeParam = params.get('prize');
  if (!prizeParam) return false;

  try {
    const rawJson = decodeURIComponent(atob(prizeParam));
    const data = JSON.parse(rawJson);

    document.getElementById('mobileCardBrand').innerText = data.b || 'MunMun Gacha';
    document.getElementById('mobileCardText').innerText = data.t || 'รางวัลพิเศษ';
    document.getElementById('mobileCardTime').innerText = `บันทึกเมื่อเวลา ${data.tm || '-'} น.`;

    const badge = document.getElementById('mobileCardJackpotBadge');
    if (badge) badge.style.display = data.j === 1 ? 'inline-block' : 'none';

    const overlay = document.getElementById('mobilePrizeCardOverlay');
    if (overlay) overlay.style.display = 'flex';

    if (typeof confetti === 'function') {
      setTimeout(() => confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } }), 300);
    }
    if (window.lucide) window.lucide.createIcons();
    return true;
  } catch (e) {
    console.error("Invalid prize card:", e);
    return false;
  }
};

window.closeMobilePrizeCard = function() {
  const overlay = document.getElementById('mobilePrizeCardOverlay');
  if (overlay) overlay.style.display = 'none';
  window.history.replaceState({}, document.title, window.location.pathname);
};

// โหลดค่าเริ่มต้น
setTimeout(() => {
  window.applyCustomBrand();
  window.checkIncomingPrizeCard();
}, 100);