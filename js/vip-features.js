window.vipShowtime = {
  mysteryMode: false,
  battleRoyaleMode: false,
  eliminatedList: []
};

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

  // บังคับเปิดโหมดสุ่มไม่ซ้ำอัตโนมัติเมื่อเล่น Battle Royale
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
    // ตรวจจับรูปแบบ [xตัวเลข] ท้ายบรรทัด
    const match = line.match(/^(.*?)\s*\[x(\d+)\]$/i);
    if (match) {
      const cleanLabel = match[1].trim();
      let weight = parseInt(match[2], 10);
      // จำกัดสูงสุดไม่เกิน 30 ลูกต่อรายการเพื่อไม่ให้เครื่องค้าง
      if (isNaN(weight) || weight < 1) weight = 1;
      if (weight > 30) weight = 30;

      // ตรวจสอบสิทธิ์ VIP สำหรับการใช้เรทน้ำหนักมากกว่า 1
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