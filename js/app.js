window.localImageStore = {};
window.imageCounter = 1;
let pendingCompressedBase64 = '';
let backupItems = '';
let knobRotation = 0;
let lastChosenItems = [];
let isPairMode = false;
let spinHistory = [];
let countdownInterval = null;

// ================= ระบบเสียงส่วนกลาง (แก้ปัญหาเสียงหายเมื่อสุ่มครั้งที่ 4+) =================
let sharedAudioCtx = null;
function getAudioContext() {
  if (!sharedAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

window.playSound = function(type) {
  if (!document.getElementById('soundToggle').checked) return;
  const audioCtx = getAudioContext();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'coin') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.08);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.36);
  } else if (type === 'crank') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(160 + Math.random() * 80, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.055);
  } else if (type === 'drop') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.15);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.17);
  } else if (type === 'win') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.1);
    osc.frequency.setValueAtTime(783.99, now + 0.2);
    osc.frequency.setValueAtTime(1046.50, now + 0.3);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.start(now);
    osc.stop(now + 0.56);
  }
};

// เสียงดนตรี BGM
let bgmInterval = null;
let isBgmPlaying = false;
let bgmStep = 0;
const melodyNotes = [523.25, 659.25, 783.99, 659.25, 880.00, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 523.25, 587.33, 523.25];

window.toggleBGM = function() {
  const btn = document.getElementById('bgmBtn');
  if (isBgmPlaying) {
    clearInterval(bgmInterval);
    isBgmPlaying = false;
    btn.classList.remove('active-mode');
    btn.innerHTML = `<i data-lucide="music" class="icon-sm"></i> เพลง: ปิด`;
  } else {
    isBgmPlaying = true;
    btn.classList.add('active-mode');
    btn.innerHTML = `<i data-lucide="volume-2" class="icon-sm"></i> เพลง: เปิด`;
    const audioCtx = getAudioContext();
    bgmInterval = setInterval(() => {
      if (!isBgmPlaying || !audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(melodyNotes[bgmStep % melodyNotes.length], now);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.33);
      bgmStep++;
    }, 380);
  }
  if (window.lucide) window.lucide.createIcons();
};

function playCoinInsertAnimation() {
  const coin = document.getElementById('flyingCoin');
  coin.style.display = 'flex';
  coin.style.animation = 'none';
  void coin.offsetWidth;
  coin.style.animation = 'insertCoinAnim 0.55s ease-in forwards';
  window.playSound('coin');
  setTimeout(() => { coin.style.display = 'none'; }, 580);
}

function speakThaiResult(text) {
  if (!document.getElementById('ttsToggle').checked) return;
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'th-TH';
  utterance.rate = 1.02;
  utterance.pitch = 1.1;
  window.speechSynthesis.speak(utterance);
}

function parseLineItem(rawLine) {
  let working = rawLine.trim();
  let isJackpot = false;
  if (working.startsWith('*')) {
    isJackpot = true;
    working = working.substring(1).trim();
  }
  const localMatch = working.match(/^(.*?)\s*\[(IMG\d+)\]$/);
  if (localMatch) {
    return {
      raw: rawLine,
      text: localMatch[1].trim(),
      imageUrl: window.localImageStore[localMatch[2]] || '',
      isJackpot
    };
  }
  const parts = working.split('|');
  return {
    raw: rawLine,
    text: parts[0].trim(),
    imageUrl: parts[1] ? parts[1].trim() : '',
    isJackpot
  };
}

window.getItems = function() {
  return document.getElementById('itemInput').value
    .split('\n')
    .map(s => s.trim())
    .filter(s => s !== '')
    .map(parseLineItem);
};

window.manualShakeGlobe = function() {
  if (window.shakeBallsPhysics) window.shakeBallsPhysics();
  window.playSound('crank');
};

// ================= ระบบสุ่มแบ่งกลุ่ม =================
window.openGroupModal = function() {
  if (!window.isUserVip) { window.openVipModal(); return; }
  document.getElementById('groupResultContainer').innerHTML = '';
  document.getElementById('groupModal').style.display = 'flex';
  window.generateRandomGroups();
};

window.generateRandomGroups = function() {
  const items = window.getItems().map(i => i.text);
  const groupCount = Math.max(2, Math.min(20, Number(document.getElementById('groupCountInput').value || 4)));
  const container = document.getElementById('groupResultContainer');

  if (items.length < groupCount) {
    container.innerHTML = `<div style="grid-column:1/-1; color:#ef4444; font-size:13px;">จำนวนรายการในตู้ (${items.length} รายการ) น้อยกว่าจำนวนกลุ่มที่ต้องการครับ</div>`;
    return;
  }

  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const groups = Array.from({ length: groupCount }, () => []);
  shuffled.forEach((member, idx) => {
    groups[idx % groupCount].push(member);
  });

  container.innerHTML = '';
  groups.forEach((members, gIdx) => {
    const card = document.createElement('div');
    card.className = 'group-card';
    const listHtml = members.map(m => `<li>${m}</li>`).join('');
    card.innerHTML = `<h4>กลุ่มที่ ${gIdx + 1} (${members.length} คน)</h4><ul>${listHtml}</ul>`;
    container.appendChild(card);
  });
  window.playSound('win');
};

// ================= ระบบอัปโหลดรูปภาพ =================
window.handleLocalImageSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxW = 480;
      let w = img.width;
      let h = img.height;
      if (w > maxW) {
        h = Math.round((h * maxW) / w);
        w = maxW;
      }
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = w;
      tempCanvas.height = h;
      const tCtx = tempCanvas.getContext('2d');
      tCtx.drawImage(img, 0, 0, w, h);

      pendingCompressedBase64 = tempCanvas.toDataURL('image/jpeg', 0.78);
      const previewEl = document.getElementById('localImagePreview');
      previewEl.src = pendingCompressedBase64;
      previewEl.style.display = 'block';
      document.getElementById('uploadLabelText').innerText = `เลือกไฟล์แล้ว: ${file.name}`;
      document.getElementById('imgBallUrl').value = '';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
};

window.clearLocalImageSelection = function() {
  pendingCompressedBase64 = '';
  document.getElementById('localImagePreview').style.display = 'none';
  document.getElementById('uploadLabelText').innerText = 'คลิกเพื่อเลือกรูปภาพจากเครื่อง (JPG, PNG, WEBP)';
  document.getElementById('localImageInput').value = '';
};

window.openImageModal = function() {
  if (!window.isUserVip) { window.openVipModal(); return; }
  window.clearLocalImageSelection();
  document.getElementById('imgBallTitle').value = '';
  document.getElementById('imgBallUrl').value = '';
  document.getElementById('imageModal').style.display = 'flex';
};

window.addImageBall = function() {
  const title = document.getElementById('imgBallTitle').value.trim();
  const url = document.getElementById('imgBallUrl').value.trim();
  if (!title) { alert('กรุณากรอกชื่อรายการก่อนครับ'); return; }
  if (!pendingCompressedBase64 && !url) {
    alert('กรุณาเลือกรูปภาพจากเครื่อง หรือวางลิงก์รูปภาพอย่างใดอย่างหนึ่งครับ');
    return;
  }

  const textarea = document.getElementById('itemInput');
  const currentText = textarea.value.trim();
  if (pendingCompressedBase64) {
    const imgId = 'IMG' + (window.imageCounter++);
    window.localImageStore[imgId] = pendingCompressedBase64;
    textarea.value = (currentText ? currentText + '\n' : '') + `${title} [${imgId}]`;
  } else {
    textarea.value = (currentText ? currentText + '\n' : '') + `${title} | ${url}`;
  }

  window.clearLocalImageSelection();
  document.getElementById('imgBallTitle').value = '';
  document.getElementById('imgBallUrl').value = '';
  window.closeModal('imageModal');
  window.syncBalls();
};

// ================= เครื่องมือ VIP & CSV =================
window.togglePresentMode = function() {
  if (!window.isUserVip) { window.openVipModal(); return; }
  document.body.classList.toggle('present-mode');
  const isPresent = document.body.classList.contains('present-mode');
  const btn = document.getElementById('presentBtn');
  if (isPresent) {
    btn.classList.add('active-mode');
    btn.innerHTML = `<i data-lucide="minimize-2" class="icon-sm"></i> ออกจากโหมดจอใหญ่`;
  } else {
    btn.classList.remove('active-mode');
    btn.innerHTML = `<i data-lucide="monitor-play" class="icon-sm"></i> โหมดหน้าจอใหญ่ <span class="vip-tag">VIP</span>`;
  }
  if (window.lucide) window.lucide.createIcons();
};

window.togglePairMode = function() {
  if (!window.isUserVip) { window.openVipModal(); return; }
  isPairMode = !isPairMode;
  const btn = document.getElementById('pairModeBtn');
  btn.classList.toggle('active', isPairMode);
  btn.innerHTML = isPairMode
    ? `<i data-lucide="users" class="icon-xs"></i> โหมดจับคู่: เปิดอยู่`
    : `<i data-lucide="users" class="icon-xs"></i> สุ่มจับคู่ (2 ลูก)`;
  if (window.lucide) window.lucide.createIcons();
};

window.triggerCsvUpload = function() {
  if (!window.isUserVip) { window.openVipModal(); return; }
  document.getElementById('csvFileInput').click();
};

window.handleCsvFile = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const lines = e.target.result.split(/\r?\n/).map(line => line.split(',')[0].trim()).filter(line => line !== '');
    if (lines.length > 0) {
      document.getElementById('itemInput').value = lines.join('\n');
      backupItems = lines.join('\n');
      window.syncBalls();
      alert(`นำเข้ารายการสำเร็จทั้งหมด ${lines.length} รายการ!`);
    }
  };
  reader.readAsText(file, 'UTF-8');
  event.target.value = '';
};

// ================= ตัวจับเวลา =================
window.startCountdown = function(seconds) {
  clearInterval(countdownInterval);
  let remaining = seconds;
  const display = document.getElementById('timerDisplay');
  display.classList.remove('urgent');

  const updateText = () => {
    const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
    const secs = String(remaining % 60).padStart(2, '0');
    display.innerText = `${mins}:${secs}`;
  };
  updateText();

  countdownInterval = setInterval(() => {
    remaining--;
    if (remaining <= 5 && remaining > 0) { display.classList.add('urgent'); window.playSound('crank'); }
    if (remaining <= 0) {
      clearInterval(countdownInterval);
      display.innerText = 'หมดเวลา!';
      display.classList.add('urgent');
      window.playSound('win');
    } else { updateText(); }
  }, 1000);
};

window.stopCountdown = function() {
  clearInterval(countdownInterval);
  document.getElementById('timerDisplay').classList.remove('urgent');
};

// ================= แอดมิน UI =================
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'munmun2026';

window.openAdminModal = function() {
  document.getElementById('adminModal').style.display = 'flex';
  if (sessionStorage.getItem('munmun_admin') === 'true') {
    showAdminControls();
  } else {
    document.getElementById('adminLoginBox').style.display = 'block';
    document.getElementById('adminControlBox').style.display = 'none';
  }
};

window.checkAdminLogin = function() {
  const u = document.getElementById('adminUser').value.trim();
  const p = document.getElementById('adminPass').value.trim();
  if (u === ADMIN_USER && p === ADMIN_PASS) {
    sessionStorage.setItem('munmun_admin', 'true');
    showAdminControls();
  } else {
    alert('ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้องครับ');
  }
};

function showAdminControls() {
  document.getElementById('adminLoginBox').style.display = 'none';
  document.getElementById('adminControlBox').style.display = 'block';
  if (window.loadAllUsersForAdmin) window.loadAllUsersForAdmin();
  if (window.loadPromoCodesForAdmin) window.loadPromoCodesForAdmin();
}

window.switchAdminTab = function(tabName, btnEl) {
  document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');
  document.getElementById('adminTab-users').style.display = tabName === 'users' ? 'block' : 'none';
  document.getElementById('adminTab-codes').style.display = tabName === 'codes' ? 'block' : 'none';
  document.getElementById('adminTab-settings').style.display = tabName === 'settings' ? 'block' : 'none';
};

window.toggleCodeDaysInput = function() {
  const type = document.getElementById('newCodeType').value;
  document.getElementById('newCodeDays').style.display = type === 'trial' ? 'inline-block' : 'none';
};

window.adminLogout = function() {
  sessionStorage.removeItem('munmun_admin');
  window.closeModal('adminModal');
};

// ================= ประวัติการสุ่ม & พรีเซ็ต =================
function addToHistory(text) {
  const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  spinHistory.unshift({ text, time: timeStr });
  const list = document.getElementById('historyList');
  list.innerHTML = '';
  spinHistory.forEach((item, idx) => {
    const div = document.createElement('div');
    div.className = 'history-item';
    div.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px;">
        <span style="background:var(--accent-color); color:white; padding:2px 8px; border-radius:10px; font-size:12px;">#${spinHistory.length - idx}</span>
        <span>${item.text}</span>
      </div>
      <span style="font-size:11px; color:#888; font-weight:normal;">${item.time}</span>
    `;
    list.appendChild(div);
  });
}

window.exportHistoryCsv = function() {
  if (spinHistory.length === 0) { alert('ยังไม่มีประวัติการสุ่มให้ส่งออกครับ'); return; }
  let csvContent = '\uFEFFลำดับ,ผลลัพธ์ที่สุ่มได้,เวลาที่สุ่ม\n';
  [...spinHistory].reverse().forEach((row, index) => {
    csvContent += `${index + 1},"${row.text.replace(/"/g, '""')}",${row.time}\n`;
  });
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `MunMunGacha_History_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

window.clearHistory = function() {
  spinHistory = [];
  document.getElementById('historyList').innerHTML = '<div style="color:#999; font-size:13px; text-align:center; margin-top:40px;">ล้างประวัติเรียบร้อยแล้ว</div>';
};

window.refreshPresetDropdown = function() {
  const presets = window.currentUser ? window.cloudPresets : JSON.parse(localStorage.getItem('munmun_presets') || '{}');
  const select = document.getElementById('presetSelect');
  select.innerHTML = '<option value="default">-- เลือกชุดรายการที่บันทึก --</option>';
  Object.keys(presets).forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.innerText = name;
    select.appendChild(opt);
  });
};

window.loadPreset = function() {
  const name = document.getElementById('presetSelect').value;
  if (name === 'default') return;
  const presets = window.currentUser ? window.cloudPresets : JSON.parse(localStorage.getItem('munmun_presets') || '{}');
  if (presets[name]) {
    window.localImageStore = presets[name].images || {};
    document.getElementById('itemInput').value = presets[name].text;
    backupItems = presets[name].text;
    const foundTheme = window.themes.find(t => t.id === presets[name].theme);
    if (foundTheme) window.applyTheme(foundTheme);
    window.syncBalls();
  }
};

// ================= การหมุนตู้กาชาปอง =================
function showResultPopup(chosenList) {
  window.stopCountdown();
  document.getElementById('timerDisplay').innerText = '00:30';
  const imgEl = document.getElementById('modalResultImage');
  const subTitle = document.getElementById('modalSubTitle');
  const textEl = document.getElementById('modalResultText');
  const iconBox = document.getElementById('modalIcon');
  const isAnyJackpot = chosenList.some(it => it.isJackpot);

  iconBox.classList.toggle('jackpot-glow', isAnyJackpot);
  textEl.classList.toggle('jackpot-box', isAnyJackpot);
  iconBox.innerHTML = `<i data-lucide="${isAnyJackpot ? 'trophy' : window.currentIcon}" class="icon-lg"></i>`;

  if (chosenList.length === 2) {
    subTitle.innerText = isAnyJackpot ? 'ยินดีด้วย! เปิดได้แคปซูลทองคำจับคู่' : 'เปิดแคปซูลจับคู่สำเร็จ (คู่ที่สุ่มได้)';
    imgEl.style.display = 'none';
    textEl.innerHTML = `${chosenList[0].text}<br><span style="font-size:15px; color:#888;">จับคู่กับ</span><br>${chosenList[1].text}`;
    speakThaiResult(`จับคู่สำเร็จ ${chosenList[0].text} คู่กับ ${chosenList[1].text}`);
  } else {
    const single = chosenList[0];
    subTitle.innerText = single.isJackpot ? 'ยินดีด้วย! เปิดได้แคปซูลทองคำพิเศษ' : 'เปิดแคปซูลกาชาปองได้ผลลัพธ์คือ';
    if (single.imageUrl) {
      imgEl.src = single.imageUrl;
      imgEl.style.display = 'block';
    } else {
      imgEl.style.display = 'none';
    }
    textEl.innerText = single.text;
    speakThaiResult(single.text);
  }
  document.getElementById('resultModal').style.display = 'flex';
  if (window.lucide) window.lucide.createIcons();
}

window.spinGacha = function() {
  const items = window.getItems();
  const drawCount = (isPairMode && items.length >= 2) ? 2 : 1;

  if (items.length === 0) {
    alert('ลูกบอลหมดตู้แล้ว! กดปุ่ม "รีเซ็ตตู้" หรือพิมพ์รายการเพิ่มได้เลยครับ');
    return;
  }
  if (!backupItems) backupItems = document.getElementById('itemInput').value;

  const spinBtn = document.getElementById('spinBtn');
  const cap1 = document.getElementById('droppedCapsule1');
  const cap2 = document.getElementById('droppedCapsule2');
  spinBtn.disabled = true;
  cap1.style.display = 'none';
  cap2.style.display = 'none';

  playCoinInsertAnimation();

  setTimeout(() => {
    knobRotation += 360;
    document.getElementById('knobHandle').style.transform = `rotate(${knobRotation}deg)`;

    if (window.shakeBallsPhysics) window.shakeBallsPhysics();
    let shakeCount = 0;
    const shakeInterval = setInterval(() => {
      window.playSound('crank');
      if (shakeCount % 2 === 0 && window.shakeBallsPhysics) window.shakeBallsPhysics();
      if (++shakeCount > 10) clearInterval(shakeInterval);
    }, 110);
  }, 320);

  setTimeout(() => {
    const picked = [];
    const pickedColors = [];
    const removeAfter = document.getElementById('removeAfterSpin').checked;

    for (let k = 0; k < drawCount; k++) {
      if (items.length === 0) break;
      const idx = Math.floor(Math.random() * items.length);
      const chosen = items[idx];
      picked.push(chosen);
      pickedColors.push(chosen.isJackpot ? '#f59e0b' : window.ballColors[(idx + k) % window.ballColors.length]);
      if (removeAfter) items.splice(idx, 1);
    }

    lastChosenItems = picked;
    if (removeAfter) {
      document.getElementById('itemInput').value = items.map(it => it.raw).join('\n');
      window.syncBalls();
    }

    const historyLabel = picked.length === 2 ? `${picked[0].text} + ${picked[1].text}` : picked[0].text;
    addToHistory(historyLabel);

    window.playSound('drop');
    cap1.style.background = `linear-gradient(180deg, #ffffff 48%, ${pickedColors[0]} 52%)`;
    cap1.innerHTML = `<i data-lucide="${picked[0].isJackpot ? 'trophy' : window.currentIcon}" class="icon-md"></i>`;
    cap1.style.display = 'flex';

    if (picked.length === 2) {
      cap2.style.background = `linear-gradient(180deg, #ffffff 48%, ${pickedColors[1]} 52%)`;
      cap2.innerHTML = `<i data-lucide="${picked[1].isJackpot ? 'trophy' : window.currentIcon}" class="icon-md"></i>`;
      cap2.style.display = 'flex';
    }
    if (window.lucide) window.lucide.createIcons();
  }, 1550);

  setTimeout(() => {
    spinBtn.disabled = false;
    window.playSound('win');
    const isJackpotHit = lastChosenItems.some(it => it.isJackpot);
    if (typeof confetti === 'function') {
      confetti({
        particleCount: isJackpotHit ? 160 : 75,
        spread: isJackpotHit ? 110 : 70,
        origin: { y: 0.6 }
      });
    }
    showResultPopup(lastChosenItems);
  }, 2050);
};

window.reopenLastResult = function() {
  if (lastChosenItems.length > 0) showResultPopup(lastChosenItems);
};

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    const resultModal = document.getElementById('resultModal');
    if (resultModal.style.display === 'flex') {
      window.closeModal('resultModal');
    } else if (!document.getElementById('spinBtn').disabled) {
      window.spinGacha();
    }
  }
});

window.closeModal = function(id) {
  if (id === 'resultModal') window.stopCountdown();
  document.getElementById(id).style.display = 'none';
};

window.openRedeemModal = function() {
  document.getElementById('redeemCodeInput').value = '';
  document.getElementById('redeemModal').style.display = 'flex';
};

window.openVipModal = function() {
  if (window.evaluateVipStatus) window.evaluateVipStatus();
  document.getElementById('vipModal').style.display = 'flex';
};

window.handlePaymentClick = function() {
  if (window.isPermanentVip) {
    alert('บัญชีของคุณเป็นสมาชิก VIP ถาวรแล้ว ไม่จำเป็นต้องชำระเงินซ้ำครับ');
    return;
  }
  if (!window.currentUser) {
    alert('กรุณากดปุ่ม "เข้าสู่ระบบ Google" มุมขวาบนก่อนชำระเงิน เพื่อให้ระบบผูกสิทธิ์ VIP เข้ากับบัญชีของคุณอัตโนมัติครับ');
    window.closeModal('vipModal');
    window.loginWithGoogle();
    return;
  }
  const stripeUrl = `https://buy.stripe.com/28E7sE1m14469A6apdfMA00?client_reference_id=${window.currentUser.uid}&prefilled_email=${encodeURIComponent(window.currentUser.email)}`;
  window.location.href = stripeUrl;
};

window.resetMachine = function() {
  if (backupItems) {
    document.getElementById('itemInput').value = backupItems;
    backupItems = '';
    document.getElementById('droppedCapsule1').style.display = 'none';
    document.getElementById('droppedCapsule2').style.display = 'none';
    window.syncBalls();
  }
};

window.openShareModal = function() {
  const data = encodeURIComponent(JSON.stringify({ t: window.currentThemeId, i: document.getElementById('itemInput').value }));
  const baseUrl = window.location.href.split('?')[0];
  const shareUrl = `${baseUrl}?box=${data}`;
  document.getElementById('shareUrlInput').value = shareUrl;
  document.getElementById('qrImage').src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(shareUrl)}`;
  document.getElementById('shareModal').style.display = 'flex';
};

window.copyShareLink = function() {
  const input = document.getElementById('shareUrlInput');
  input.select();
  navigator.clipboard.writeText(input.value);
  alert('คัดลอกลิงก์ตู้กาชาเรียบร้อยแล้ว!');
};

// ================= เริ่มต้นระบบ =================
window.renderThemeButtons();
window.applyTheme(window.themes[0]);
window.refreshPresetDropdown();

const params = new URLSearchParams(window.location.search);
const boxData = params.get('box');
if (boxData) {
  try {
    const parsed = JSON.parse(decodeURIComponent(boxData));
    if (parsed.i) document.getElementById('itemInput').value = parsed.i;
    const foundTheme = window.themes.find(t => t.id === parsed.t);
    if (foundTheme) window.applyTheme(foundTheme);
  } catch (e) {}
}
window.syncBalls();
if (window.lucide) window.lucide.createIcons();

if (window.location.href.includes('payment=success')) {
  alert('ขอบคุณที่สนับสนุน MunMun Gacha ระบบกำลังปลดล็อก VIP ให้อัตโนมัติครับ');
  window.history.replaceState({}, document.title, window.location.pathname);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}