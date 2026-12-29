window.isVIP = false;
window.isTrialVIP = false;
window.vipExpiresAt = null;
window.hasUsedTrial = false;
window.isPairMode = false;
window.isPresentMode = false;
window.spinHistory = [];
window.lastSpunResults = [];
window.pendingUploadedImage = '';

let audioCtx = null;
let bgmInterval = null;
let isBgmPlaying = false;
let countdownInterval = null;

localStorage.removeItem('munmun_vip_trial_start');
localStorage.removeItem('munmun_vip_trial_used');

// ลิงก์ชำระเงิน Stripe จริง (Live Payment Link)
const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/28E7sE1m14469A6apdfMA00";

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

window.playBeep = function(freq, duration, type = 'sine', vol = 0.08) {
  if (!document.getElementById('soundToggle').checked) return;
  try {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
};

function playWinFanfare(isJackpot = false) {
  const notes = isJackpot
    ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => setTimeout(() => window.playBeep(n, 0.25, 'triangle', 0.12), i * 95));
}

window.toggleBGM = function() {
  const btn = document.getElementById('bgmBtn');
  if (isBgmPlaying) {
    clearInterval(bgmInterval);
    isBgmPlaying = false;
    if (btn) btn.innerHTML = `<span class="dropdown-item-left"><i data-lucide="music" class="icon-xs"></i> เพลง: ปิด</span>`;
  } else {
    initAudio();
    isBgmPlaying = true;
    if (btn) btn.innerHTML = `<span class="dropdown-item-left" style="color:#16a34a;"><i data-lucide="volume-2" class="icon-xs"></i> เพลง: เปิดอยู่</span>`;
    const melody = [523, 659, 784, 659, 587, 698, 880, 698];
    let step = 0;
    bgmInterval = setInterval(() => {
      if (!isBgmPlaying) return;
      try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(melody[step % melody.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.025, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.35);
        step++;
      } catch (e) {}
    }, 420);
  }
  if (window.lucide) window.lucide.createIcons();
};

function speakResult(text) {
  if (!document.getElementById('ttsToggle').checked) return;
  if (!window.isVipActive()) return;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/^!/, '').replace(/^\[IMG:.*?\]\s*/i, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'th-TH';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }
}

window.getActiveTempExpiry = function() {
  if (!window.currentUser) return null;
  if (window.vipExpiresAt && window.vipExpiresAt > Date.now()) {
    return window.vipExpiresAt;
  }
  return null;
};

window.isVipActive = function() {
  if (!window.currentUser) return false;
  if (window.isVIP) return true;
  const exp = window.getActiveTempExpiry();
  if (exp && exp > Date.now()) {
    window.isTrialVIP = true;
    return true;
  }
  window.isTrialVIP = false;
  return false;
};

window.checkVipAccess = function(featureName) {
  if (window.isVipActive()) return true;
  alert(`ฟีเจอร์ "${featureName}" สำหรับสมาชิก VIP เท่านั้น (เข้าสู่ระบบ Google เพื่อทดลองใช้ฟรี 3 วันได้ครับ)`);
  openVipModal();
  return false;
};

window.activateFreeTrial = async function() {
  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนรับสิทธิ์ทดลองใช้ฟรี 3 วันนะครับ');
    window.handleLoginClick();
    return;
  }
  if (window.hasUsedTrial) {
    alert('บัญชี Google นี้ได้ใช้สิทธิ์ทดลองใช้ฟรี 3 วันไปแล้วครับ');
    return;
  }
  const expiresAtMs = Date.now() + (3 * 24 * 60 * 60 * 1000);
  if (typeof window.syncTrialToCloud === 'function') {
    const ok = await window.syncTrialToCloud(expiresAtMs);
    if (!ok) return alert('ไม่สามารถเปิดสิทธิ์ทดลองได้ กรุณาลองใหม่อีกครั้งครับ');
  }
  window.updateVipUI();
  closeModal('vipModal');
  if (typeof confetti === 'function') confetti({ particleCount: 80, spread: 60 });
  alert('ยินดีด้วย! บัญชีของคุณได้รับสิทธิ์ทดลองใช้ VIP ฟรี 3 วันเรียบร้อยแล้วครับ');
};

function formatCountdownShort(ms) {
  const diff = ms - Date.now();
  if (diff <= 0) return 'หมดเวลา';
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);
  if (d > 0) return `${d}วัน ${h}ชม.`;
  if (h > 0) return `${h}ชม. ${m}น.`;
  return `${m}น. ${s}วิ`;
}

window.updateVipUI = function() {
  const vipBtn = document.getElementById('vipStatusBtn');
  const trialBanner = document.getElementById('trialBanner');
  const countdownBox = document.getElementById('activeCountdownBox');
  const countdownText = document.getElementById('vipModalCountdownText');
  if (!vipBtn) return;

  if (window.currentUser && window.isVIP) {
    vipBtn.innerHTML = `<i data-lucide="crown" class="icon-xs"></i> สมาชิก VIP ถาวร`;
    vipBtn.className = 'pill-btn vip-active';
    if (trialBanner) trialBanner.style.display = 'none';
    if (countdownBox) countdownBox.style.display = 'none';
  } else {
    const tempExp = window.getActiveTempExpiry();
    if (tempExp) {
      const shortStr = formatCountdownShort(tempExp);
      vipBtn.innerHTML = `<i data-lucide="sparkles" class="icon-xs"></i> VIP (${shortStr})`;
      vipBtn.className = 'pill-btn vip-trial';
      if (trialBanner) trialBanner.style.display = 'none';
      if (countdownBox && countdownText) {
        countdownBox.style.display = 'block';
        const diff = tempExp - Date.now();
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const m = Math.floor((diff / (1000 * 60)) % 60);
        const s = Math.floor((diff / 1000) % 60);
        countdownText.innerText = `${d} วัน ${h} ชั่วโมง ${m} นาที ${s} วินาที`;
      }
    } else {
      vipBtn.innerHTML = `<i data-lucide="crown" class="icon-xs"></i> อัปเกรด VIP`;
      vipBtn.className = 'pill-btn vip-badge';
      if (countdownBox) countdownBox.style.display = 'none';
      if (trialBanner) {
        trialBanner.style.display = (window.currentUser && window.hasUsedTrial) ? 'none' : 'block';
      }
    }
  }
  if (window.lucide) window.lucide.createIcons();
};

setInterval(() => {
  if (window.currentUser && !window.isVIP && window.getActiveTempExpiry()) {
    window.updateVipUI();
  }
}, 1000);

window.handleTtsToggle = function(checkbox) {
  if (checkbox.checked && !window.checkVipAccess('เสียงพากย์อ่านผลลัพธ์อัตโนมัติ')) {
    checkbox.checked = false;
  }
};

window.togglePairMode = function() {
  if (!window.checkVipAccess('โหมดสุ่มจับคู่ (2 ลูก)')) return;
  window.isPairMode = !window.isPairMode;
  const btn = document.getElementById('btnPairMode');
  btn.classList.toggle('active', window.isPairMode);
};

window.togglePresentMode = function() {
  if (!window.checkVipAccess('โหมดหน้าจอใหญ่ (Presentation Mode)')) return;
  window.isPresentMode = !window.isPresentMode;
  document.body.classList.toggle('present-mode', window.isPresentMode);
};

function renderSpinHistory() {
  const listEl = document.getElementById('historyList');
  if (!listEl) return;
  if (window.spinHistory.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; color:#999; font-size:13px; margin-top:40px;">ยังไม่มีประวัติการสุ่มในรอบนี้</div>`;
    return;
  }
  listEl.innerHTML = window.spinHistory.map((item, idx) => `
    <div class="history-item">
      <span>#${window.spinHistory.length - idx} ${item.replace(/^!/, '').replace(/^\[IMG:.*?\]\s*/i, '🖼️ ')}</span>
    </div>
  `).join('');
}

window.clearSpinHistory = function() {
  window.spinHistory = [];
  renderSpinHistory();
};

function parseItemData(rawStr) {
  const isJackpot = rawStr.startsWith('!');
  let clean = isJackpot ? rawStr.substring(1).trim() : rawStr;
  let imgUrl = null;
  const imgMatch = clean.match(/^\[IMG:(.*?)\]\s*(.*)$/i);
  if (imgMatch) {
    imgUrl = imgMatch[1].trim();
    clean = imgMatch[2].trim() || 'รูปภาพปริศนา';
  }
  return { isJackpot, text: clean, imgUrl, raw: rawStr };
}

let isSpinning = false;
let knobRotation = 0;

window.spinGacha = function() {
  if (isSpinning) return;

  const weightedEntries = window.parseWeightedEntries ? window.parseWeightedEntries() : [];
  if (weightedEntries.length === 0) {
    alert('กรุณาใส่รายการอย่างน้อย 1 รายการก่อนหมุนนะครับ!');
    return;
  }

  isSpinning = true;
  const btn = document.getElementById('spinBtn');
  btn.disabled = true;
  btn.innerHTML = `<i data-lucide="loader-2" class="icon-md"></i> กำลังหมุนกาชาปอง...`;
  if (window.lucide) window.lucide.createIcons();

  const coin = document.getElementById('flyingCoin');
  if (coin) {
    coin.style.display = 'flex';
    coin.style.animation = 'none';
    coin.offsetHeight;
    coin.style.animation = 'insertCoinAnim 0.55s ease-in forwards';
  }

  document.getElementById('droppedCapsule1').style.display = 'none';
  document.getElementById('droppedCapsule2').style.display = 'none';

  knobRotation += 360;
  document.getElementById('knobHandle').style.transform = `rotate(${knobRotation}deg)`;

  window.isAgitating = true;
  window.agitateTimer = 75;

  window.playBeep(880, 0.08, 'sine');
  setTimeout(() => window.playBeep(1174, 0.12, 'sine'), 90);

  let ticks = 0;
  const tickInterval = setInterval(() => {
    window.playBeep(360 + (ticks % 4) * 60, 0.04, 'triangle');
    ticks++;
    if (ticks > 12) clearInterval(tickInterval);
  }, 90);

  setTimeout(() => {
    const isPair = window.isPairMode && weightedEntries.length >= 2;
    const chosenObj1 = weightedEntries[Math.floor(Math.random() * weightedEntries.length)];
    let chosenObj2 = null;

    if (isPair) {
      const remaining = weightedEntries.filter(item => item.label !== chosenObj1.label);
      if (remaining.length > 0) {
        chosenObj2 = remaining[Math.floor(Math.random() * remaining.length)];
      }
    }

    const parsed1 = parseItemData(chosenObj1.label);
    const parsed2 = chosenObj2 ? parseItemData(chosenObj2.label) : null;
    const anyJackpot = parsed1.isJackpot || (parsed2 && parsed2.isJackpot);

    const c1 = document.getElementById('droppedCapsule1');
    c1.style.display = 'flex';
    c1.style.background = parsed1.isJackpot
      ? 'linear-gradient(180deg, #fffbeb 45%, #f59e0b 55%)'
      : `linear-gradient(180deg, #ffffff 48%, ${window.ballColors[Math.floor(Math.random() * window.ballColors.length)]} 52%)`;
    c1.innerHTML = `<i data-lucide="${parsed1.isJackpot ? 'star' : window.currentIcon}" class="icon-sm"></i>`;

    if (parsed2) {
      const c2 = document.getElementById('droppedCapsule2');
      c2.style.display = 'flex';
      c2.style.background = parsed2.isJackpot
        ? 'linear-gradient(180deg, #fffbeb 45%, #f59e0b 55%)'
        : `linear-gradient(180deg, #ffffff 48%, ${window.ballColors[Math.floor(Math.random() * window.ballColors.length)]} 52%)`;
      c2.innerHTML = `<i data-lucide="${parsed2.isJackpot ? 'star' : window.currentIcon}" class="icon-sm"></i>`;
    }
    if (window.lucide) window.lucide.createIcons();

    const displayText = parsed2 ? `${parsed1.text}  &  ${parsed2.text}` : parsed1.text;
    window.lastSpunResults = parsed2 ? [parsed1, parsed2] : [parsed1];
    window.spinHistory.unshift(displayText);
    renderSpinHistory();

    if (document.getElementById('removeAfterSpin').checked) {
      const lines = document.getElementById('itemInput').value.split('\n').map(s => s.trim()).filter(s => s !== '');
      const updatedLines = lines.filter(l => {
        const clean = l.replace(/\s*\[x\d+\]$/i, '').trim();
        return clean !== chosenObj1.label && (!chosenObj2 || clean !== chosenObj2.label);
      });
      document.getElementById('itemInput').value = updatedLines.join('\n');
      window.syncBalls();
    }

    const brBadge = document.getElementById('brStatusBadge');
    const chosenWeight = chosenObj1.weight || 1;
    const totalBallsCount = weightedEntries.length;
    const chancePercent = ((chosenWeight / totalBallsCount) * 100).toFixed(1);
    const remainingUnique = [...new Set((window.parseWeightedEntries ? window.parseWeightedEntries() : []).map(e => e.label))];

    if (window.vipShowtime && window.vipShowtime.battleRoyaleMode && brBadge) {
      if (remainingUnique.length === 1) {
        brBadge.innerHTML = `<div class="champion-badge">🏆 คัดออก "${parsed1.text}" — ผู้ชนะคนสุดท้ายคือ "${remainingUnique[0]}"!</div>`;
        if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 90, origin: { y: 0.5 } });
      } else if (remainingUnique.length === 0) {
        brBadge.innerHTML = `<div class="champion-badge">🏆 แชมป์ผู้รอดชีวิตคนสุดท้าย: ${parsed1.text}!</div>`;
      } else {
        brBadge.innerHTML = `<div class="eliminated-badge">❌ ถูกคัดออก! (เหลือผู้รอดชีวิต ${remainingUnique.length} คน)</div>`;
      }
    } else if (brBadge) {
      brBadge.innerHTML = chosenWeight > 1 ? `<div class="rate-pill">🎯 เรทออก [x${chosenWeight}] (โอกาส ${chancePercent}%)</div>` : '';
    }

    setTimeout(() => {
      playWinFanfare(anyJackpot);
      showResultModal(parsed1, parsed2);

      isSpinning = false;
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="coins" class="icon-md"></i> หยอดเหรียญ & หมุน!`;
      if (window.lucide) window.lucide.createIcons();
    }, 520);

  }, 1250);
};

function showResultModal(parsed1, parsed2) {
  const anyJackpot = parsed1.isJackpot || (parsed2 && parsed2.isJackpot);
  const statusBadge = document.getElementById('resultStatusBadge');
  const capIcon = document.getElementById('capsuleIcon');
  const resText = document.getElementById('resultText');
  const resImg = document.getElementById('resultImage');

  statusBadge.style.display = anyJackpot ? 'block' : 'none';
  capIcon.className = anyJackpot ? 'capsule-reveal jackpot-glow' : 'capsule-reveal';
  resText.className = anyJackpot ? 'result-text jackpot-box' : 'result-text';

  capIcon.innerHTML = `<i data-lucide="${anyJackpot ? 'star' : window.currentIcon}" class="icon-lg"></i>`;
  const finalString = parsed2 ? `${parsed1.text}  &  ${parsed2.text}` : parsed1.text;
  resText.innerText = finalString;

  if (parsed1.imgUrl) {
    resImg.src = parsed1.imgUrl;
    resImg.style.display = 'block';
  } else {
    resImg.style.display = 'none';
  }

  document.getElementById('timerDisplay').innerText = '00:30';
  document.getElementById('timerDisplay').classList.remove('urgent');
  stopCountdown();

  document.getElementById('resultModal').style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();

  if (typeof confetti === 'function') {
    confetti({ particleCount: anyJackpot ? 130 : 75, spread: anyJackpot ? 85 : 65, origin: { y: 0.6 } });
  }
  speakResult(finalString);
}

window.reopenLastResult = function() {
  if (window.lastSpunResults.length > 0) {
    showResultModal(window.lastSpunResults[0], window.lastSpunResults[1] || null);
  }
};

window.startCountdown = function(seconds) {
  stopCountdown();
  let remaining = seconds;
  const display = document.getElementById('timerDisplay');
  display.classList.remove('urgent');
  updateTimerText(remaining);

  countdownInterval = setInterval(() => {
    remaining--;
    updateTimerText(remaining);
    if (remaining <= 5 && remaining > 0) {
      display.classList.add('urgent');
      window.playBeep(880, 0.08, 'sine');
    }
    if (remaining <= 0) {
      stopCountdown();
      display.innerText = 'หมดเวลา!';
      window.playBeep(330, 0.4, 'sawtooth', 0.12);
    }
  }, 1000);
};

function updateTimerText(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  document.getElementById('timerDisplay').innerText = `${m}:${s}`;
}

window.stopCountdown = function() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
};

window.openGroupModal = function() {
  if (!window.checkVipAccess('ระบบสุ่มแบ่งกลุ่มอัตโนมัติ')) return;
  document.getElementById('groupModal').style.display = 'flex';
  window.generateGroups();
};

window.generateGroups = function() {
  const items = document.getElementById('itemInput').value.split('\n').map(s => s.trim()).filter(s => s !== '');
  const numGroups = parseInt(document.getElementById('groupCountInput').value, 10) || 2;
  const grid = document.getElementById('groupResultGrid');

  if (items.length < numGroups) {
    grid.innerHTML = `<p style="color:#ef4444; font-size:13px;">จำนวนรายการในตู้มีน้อยกว่าจำนวนกลุ่มครับ</p>`;
    return;
  }

  const shuffled = [...items].sort(() => Math.random() - 0.5);
  const groups = Array.from({ length: numGroups }, () => []);
  shuffled.forEach((item, idx) => {
    groups[idx % numGroups].push(item.replace(/^!/, '').replace(/^\[IMG:.*?\]\s*/i, '🖼️ ').replace(/\s*\[x\d+\]$/i, ''));
  });

  grid.innerHTML = groups.map((members, i) => `
    <div class="group-card">
      <h4>กลุ่มที่ ${i + 1} (${members.length} คน)</h4>
      <ul>${members.map(m => `<li>${m}</li>`).join('')}</ul>
    </div>
  `).join('');
  window.playBeep(660, 0.1, 'triangle');
};

window.copyGroupsText = function() {
  const cards = document.querySelectorAll('.group-card');
  if (cards.length === 0) return;
  let text = "ผลการสุ่มแบ่งกลุ่ม MunMun Gacha:\n";
  cards.forEach(c => {
    const title = c.querySelector('h4').innerText;
    const items = Array.from(c.querySelectorAll('li')).map(li => `- ${li.innerText}`).join('\n');
    text += `\n${title}\n${items}\n`;
  });
  navigator.clipboard.writeText(text);
  alert('คัดลอกผลการแบ่งกลุ่มเรียบร้อยแล้วครับ!');
};

window.openImageModal = function() {
  if (!window.checkVipAccess('เพิ่มลูกบอลรูปภาพ')) return;
  window.pendingUploadedImage = '';
  document.getElementById('imgBallCaption').value = '';
  document.getElementById('imgFileInput').value = '';
  const preview = document.getElementById('imgUploadPreview');
  preview.src = '';
  preview.style.display = 'none';
  document.getElementById('imageBallModal').style.display = 'flex';
};

window.handleLocalImageSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const tempCanvas = document.createElement('canvas');
      const maxDim = 280;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      tempCanvas.width = w;
      tempCanvas.height = h;
      const tCtx = tempCanvas.getContext('2d');
      tCtx.drawImage(img, 0, 0, w, h);
      window.pendingUploadedImage = tempCanvas.toDataURL('image/jpeg', 0.8);

      const preview = document.getElementById('imgUploadPreview');
      preview.src = window.pendingUploadedImage;
      preview.style.display = 'block';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
};

window.insertImageBall = function() {
  if (!window.pendingUploadedImage) {
    alert('กรุณาเลือกรูปภาพจากเครื่องก่อนครับ');
    return;
  }
  const caption = document.getElementById('imgBallCaption').value.trim() || 'รูปภาพปริศนา';
  const textarea = document.getElementById('itemInput');
  const line = `[IMG:${window.pendingUploadedImage}] ${caption}`;
  textarea.value = textarea.value.trim() ? `${textarea.value.trim()}\n${line}` : line;
  window.syncBalls();
  closeModal('imageBallModal');
};

window.handleCSVImport = function(event) {
  if (!window.checkVipAccess('นำเข้าไฟล์ CSV / Excel')) {
    event.target.value = '';
    return;
  }
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const lines = e.target.result.split(/\r?\n/).map(l => l.split(',')[0].trim()).filter(l => l !== '');
    if (lines.length > 0) {
      document.getElementById('itemInput').value = lines.join('\n');
      window.syncBalls();
      alert(`นำเข้าข้อมูลสำเร็จ ${lines.length} รายการครับ!`);
    }
  };
  reader.readAsText(file, 'UTF-8');
  event.target.value = '';
};

window.openShareModal = function() {
  const text = document.getElementById('itemInput').value.trim();
  const baseUrl = window.location.origin + window.location.pathname;
  let shareUrl = baseUrl;

  if (text && !text.includes('data:image')) {
    const encoded = btoa(encodeURIComponent(text));
    shareUrl = `${baseUrl}?list=${encoded}&theme=${window.currentThemeId}`;
  }
  document.getElementById('shareLinkInput').value = shareUrl;
  document.getElementById('qrImage').src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(shareUrl)}`;
  document.getElementById('shareModal').style.display = 'flex';
};

window.copyShareLink = function() {
  const input = document.getElementById('shareLinkInput');
  input.select();
  navigator.clipboard.writeText(input.value);
  alert('คัดลอกลิงก์ตู้กาชาปองเรียบร้อยแล้วครับ!');
};

window.resetMachine = function() {
  if (typeof window.unlockCommunityListMode === 'function') window.unlockCommunityListMode();
  document.getElementById('itemInput').value = '';
  document.getElementById('droppedCapsule1').style.display = 'none';
  document.getElementById('droppedCapsule2').style.display = 'none';
  window.syncBalls();
};

window.openModal = function(id) {
  document.getElementById(id).style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();
};

window.closeModal = function(id) {
  document.getElementById(id).style.display = 'none';
  if (id === 'resultModal') stopCountdown();
};

window.openVipModal = function() {
  window.updateVipUI();
  document.getElementById('vipModal').style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();
};

window.checkoutVIP = function() {
  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนอัปเกรด VIP นะครับ เพื่อให้ระบบผูกสิทธิ์ VIP กับบัญชีของคุณตลอดชีพ');
    window.handleLoginClick();
    return;
  }
  const emailParam = encodeURIComponent(window.currentUser.email || '');
  const uidParam = encodeURIComponent(window.currentUser.uid || '');
  window.location.href = `${STRIPE_PAYMENT_LINK}?prefilled_email=${emailParam}&client_reference_id=${uidParam}`;
};

// ================= ระบบจัดการหลังบ้าน (Admin Panel - ใช้ admin / munmun2026) =================
window.openAdminModal = function() {
  const modal = document.getElementById('adminModal');
  if (!modal) return;
  modal.style.display = 'flex';

  if (sessionStorage.getItem('munmun_admin_unlocked') === 'true') {
    document.getElementById('adminLoginBox').style.display = 'none';
    document.getElementById('adminDashboardContent').style.display = 'block';
    if (typeof window.loadAdminData === 'function') window.loadAdminData();
  } else {
    document.getElementById('adminLoginBox').style.display = 'block';
    document.getElementById('adminDashboardContent').style.display = 'none';
    const userInp = document.getElementById('adminUserInput');
    const passInp = document.getElementById('adminPassInput');
    if (userInp) userInp.value = '';
    if (passInp) passInp.value = '';
  }
  if (window.lucide) window.lucide.createIcons();
};

window.verifyAdminLogin = function() {
  const userInp = document.getElementById('adminUserInput');
  const passInp = document.getElementById('adminPassInput');
  if (!userInp || !passInp) return;

  const username = userInp.value.trim();
  const password = passInp.value.trim();

  if (username === 'admin' && password === 'munmun2026') {
    sessionStorage.setItem('munmun_admin_unlocked', 'true');
    document.getElementById('adminLoginBox').style.display = 'none';
    document.getElementById('adminDashboardContent').style.display = 'block';
    userInp.value = '';
    passInp.value = '';
    if (typeof window.loadAdminData === 'function') window.loadAdminData();
  } else {
    alert('ชื่อผู้ใช้หรือรหัสผ่านผู้ดูแลระบบไม่ถูกต้องครับ');
  }
};

window.switchAdminTab = function(tabName) {
  const usersSec = document.getElementById('adminUsersSection');
  const presetsSec = document.getElementById('adminPresetsSection');
  const codesSec = document.getElementById('adminCodesSection');
  const commSec = document.getElementById('adminCommunitySection');
  const chatsSec = document.getElementById('adminChatsSection');

  const tabUsers = document.getElementById('tabUsersBtn');
  const tabPresets = document.getElementById('tabPresetsBtn');
  const tabCodes = document.getElementById('tabCodesBtn');
  const tabComm = document.getElementById('tabCommBtn');
  const tabChats = document.getElementById('tabChatsBtn');

  usersSec.style.display = 'none';
  presetsSec.style.display = 'none';
  codesSec.style.display = 'none';
  if (commSec) commSec.style.display = 'none';
  if (chatsSec) chatsSec.style.display = 'none';

  tabUsers.classList.remove('active');
  tabPresets.classList.remove('active');
  tabCodes.classList.remove('active');
  if (tabComm) tabComm.classList.remove('active');
  if (tabChats) tabChats.classList.remove('active');

  if (tabName === 'users') {
    usersSec.style.display = 'block';
    tabUsers.classList.add('active');
  } else if (tabName === 'presets') {
    presetsSec.style.display = 'block';
    tabPresets.classList.add('active');
  } else if (tabName === 'codes') {
    codesSec.style.display = 'block';
    tabCodes.classList.add('active');
  } else if (tabName === 'community' && commSec) {
    commSec.style.display = 'block';
    tabComm.classList.add('active');
  } else if (tabName === 'chats' && chatsSec) {
    chatsSec.style.display = 'block';
    tabChats.classList.add('active');
  }
};

// ================= ระบบปุ่มเข้าสู่ระบบ / โปรไฟล์ Google / ออกจากระบบ =================
window.handleLoginClick = function() {
  if (typeof window.loginWithGoogle === 'function') {
    window.loginWithGoogle();
  } else {
    alert('กำลังเชื่อมต่อระบบเข้าสู่ระบบ Google กรุณารอสักครู่แล้วลองใหม่อีกครั้งครับ');
  }
};

window.handleLogoutClick = async function() {
  if (typeof window.logoutGoogle === 'function') {
    await window.logoutGoogle();
  }
};

window.syncAuthProfileUI = function() {
  const loginBtn = document.getElementById('loginBtn');
  const userProfile = document.getElementById('userProfile');
  const userAvatar = document.getElementById('userAvatar');
  const userName = document.getElementById('userName');
  if (!loginBtn || !userProfile) return;

  if (window.currentUser) {
    loginBtn.style.setProperty('display', 'none', 'important');
    userProfile.style.setProperty('display', 'inline-flex', 'important');

    const displayName = window.currentUser.displayName || (window.currentUser.email ? window.currentUser.email.split('@')[0] : 'ผู้ใช้งาน');
    if (userName) userName.innerText = displayName;

    if (userAvatar) {
      if (window.currentUser.photoURL) {
        userAvatar.src = window.currentUser.photoURL;
      } else {
        const initial = encodeURIComponent(displayName.charAt(0).toUpperCase());
        userAvatar.src = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='16' fill='%23ff7eb3'/><text x='16' y='21' font-size='16' font-family='sans-serif' fill='white' text-anchor='middle'>${initial}</text></svg>`;
      }
      userAvatar.onerror = function() {
        this.onerror = null;
        this.src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='16' fill='%23ff7eb3'/><text x='16' y='21' font-size='15' fill='white' text-anchor='middle'>U</text></svg>";
      };
    }
  } else {
    loginBtn.style.setProperty('display', 'inline-flex', 'important');
    userProfile.style.setProperty('display', 'none', 'important');
  }
};

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    const resModal = document.getElementById('resultModal');
    if (resModal.style.display === 'flex') closeModal('resultModal');
    else spinGacha();
  }
});

// เริ่มต้นระบบ
window.renderThemeButtons();
window.applyTheme(window.themes[0]);
window.updateVipUI();
window.syncAuthProfileUI();
if (window.lucide) window.lucide.createIcons();

const params = new URLSearchParams(window.location.search);
if (params.get('list')) {
  try {
    const decoded = decodeURIComponent(atob(params.get('list')));
    document.getElementById('itemInput').value = decoded;
    const tId = params.get('theme');
    const foundTheme = window.themes.find(t => t.id === tId);
    if (foundTheme) window.applyTheme(foundTheme);
    window.syncBalls();
  } catch (e) {}
} else {
  window.syncBalls();
}

if (window.location.href.includes('payment=success')) {
  alert('ขอบคุณที่สนับสนุน MunMun Gacha ระบบกำลังปลดล็อก VIP ให้อัตโนมัติครับ');
  window.history.replaceState({}, document.title, window.location.pathname);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}