import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, getDocs, collection, deleteDoc, onSnapshot, updateDoc, increment, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyANpNgIYSxAAvMbwrqBOjrkws_ZcOkYZjs",
  authDomain: "munmun-gacha.firebaseapp.com",
  projectId: "munmun-gacha",
  storageBucket: "munmun-gacha.firebasestorage.app",
  messagingSenderId: "889609374105",
  appId: "1:889609374105:web:d2ad92efc1ca59889a6b08",
  measurementId: "G-5MVNMMG9CT"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

window.currentUser = null;
window.isPermanentVip = false;
window.trialExpiresAt = 0;
window.hasClaimedFreeTrial = false;
window.isUserVip = false;
window.cloudPresets = {};
let heartbeatInterval = null;

window.globalConfig = {
  defaultTrialDays: 7,
  footerText: '2026 MunMun Gacha | สร้างสรรค์และพัฒนาโดย KruKriangsak.'
};

onSnapshot(doc(db, 'system', 'settings'), (snap) => {
  if (snap.exists()) {
    const d = snap.data();
    if (d.defaultTrialDays !== undefined) window.globalConfig.defaultTrialDays = Number(d.defaultTrialDays);
    if (d.footerText) window.globalConfig.footerText = d.footerText;
  }
  document.getElementById('footerCopyrightText').innerText = window.globalConfig.footerText;
  document.getElementById('welcomeTrialDaysText').innerText = window.globalConfig.defaultTrialDays;
  document.getElementById('btnTrialDays').innerText = window.globalConfig.defaultTrialDays;
  document.getElementById('settingDefaultTrialDays').value = window.globalConfig.defaultTrialDays;
  document.getElementById('settingFooterText').value = window.globalConfig.footerText;
});

window.evaluateVipStatus = function() {
  const now = Date.now();
  const hasValidTrial = window.trialExpiresAt && window.trialExpiresAt > now;
  window.isUserVip = window.isPermanentVip || hasValidTrial;

  const vipBtn = document.getElementById('vipBtn');
  const stripePayBtn = document.getElementById('stripePayBtn');
  const modalTrialBtn = document.getElementById('modalFreeTrialBtn');
  const vipSubDesc = document.getElementById('vipModalSubDesc');
  const vipNote = document.getElementById('vipModalNote');

  if (window.isPermanentVip) {
    vipBtn.innerHTML = `<i data-lucide="crown" class="icon-sm"></i> สมาชิก VIP ถาวร`;
    vipBtn.className = 'pill-btn vip-active';
    stripePayBtn.disabled = true;
    stripePayBtn.style.background = '#94a3b8';
    stripePayBtn.style.boxShadow = 'none';
    stripePayBtn.innerHTML = `<i data-lucide="check-circle-2" class="icon-md"></i> คุณเป็นสมาชิก VIP ถาวรแล้ว`;
    modalTrialBtn.style.display = 'none';
    vipSubDesc.innerText = 'บัญชีของคุณได้รับสิทธิ์ VIP ถาวรเรียบร้อยแล้ว';
    vipNote.innerText = '*คุณปลดล็อกฟีเจอร์ทั้งหมดครบถ้วนแล้ว ไม่จำเป็นต้องชำระเงินซ้ำ';
  } else if (hasValidTrial) {
    const daysLeft = Math.ceil((window.trialExpiresAt - now) / (1000 * 60 * 60 * 24));
    vipBtn.innerHTML = `<i data-lucide="clock" class="icon-sm"></i> ทดลอง VIP (${daysLeft} วัน)`;
    vipBtn.className = 'pill-btn vip-trial';
    stripePayBtn.disabled = false;
    stripePayBtn.style.background = 'linear-gradient(45deg, #ffd700, #ffa500)';
    stripePayBtn.style.boxShadow = '0 4px 0 #cc8400';
    stripePayBtn.innerHTML = `<i data-lucide="credit-card" class="icon-md"></i> อัปเกรดเป็น VIP ถาวร (99 บาท)`;
    modalTrialBtn.style.display = 'none';
    vipSubDesc.innerText = `กำลังใช้งานสิทธิ์ทดลองฟรี (เหลือเวลาอีก ${daysLeft} วัน)`;
    vipNote.innerText = '*อัปเกรดเป็น VIP ถาวรได้ทุกเมื่อเพื่อใช้งานตลอดชีพ';
  } else {
    vipBtn.innerHTML = `<i data-lucide="crown" class="icon-sm"></i> อัปเกรด VIP`;
    vipBtn.className = 'pill-btn vip-badge';
    stripePayBtn.disabled = false;
    stripePayBtn.style.background = 'linear-gradient(45deg, #ffd700, #ffa500)';
    stripePayBtn.style.boxShadow = '0 4px 0 #cc8400';
    stripePayBtn.innerHTML = `<i data-lucide="credit-card" class="icon-md"></i> อัปเกรด VIP (99 บาท / ตลอดชีพ)`;
    vipSubDesc.innerText = 'ปลดล็อกเครื่องมือสุ่มระดับมืออาชีพครบชุด';
    vipNote.innerText = '*ชำระครั้งเดียว ปลดล็อกอัตโนมัติทันทีตลอดชีพ';

    if (window.currentUser && !window.hasClaimedFreeTrial && window.globalConfig.defaultTrialDays > 0) {
      modalTrialBtn.style.display = 'inline-flex';
    } else {
      modalTrialBtn.style.display = 'none';
    }
  }
  if (window.lucide) window.lucide.createIcons();
};

window.claimFreeTrial = async function() {
  if (!window.currentUser) {
    alert('กรุณาเข้าสู่ระบบ Google ก่อนรับสิทธิ์ทดลองใช้ฟรีครับ');
    window.closeModal('welcomeTrialModal');
    window.closeModal('vipModal');
    window.loginWithGoogle();
    return;
  }
  if (window.hasClaimedFreeTrial || window.isPermanentVip) {
    alert('บัญชีนี้เคยรับสิทธิ์ทดลองใช้ฟรีไปแล้วครับ');
    window.closeModal('welcomeTrialModal');
    return;
  }
  const days = window.globalConfig.defaultTrialDays || 7;
  const expireTime = Date.now() + (days * 24 * 60 * 60 * 1000);
  await setDoc(doc(db, 'users', window.currentUser.uid), {
    trialExpiresAt: expireTime,
    hasClaimedFreeTrial: true
  }, { merge: true });

  window.closeModal('welcomeTrialModal');
  window.closeModal('vipModal');
  alert(`ยินดีด้วย! คุณได้รับสิทธิ์ทดลองใช้ VIP ฟรี ${days} วันเรียบร้อยแล้วครับ`);
};

window.redeemUserCode = async function() {
  if (!window.currentUser) {
    alert('กรุณากดปุ่ม "เข้าสู่ระบบ Google" ก่อนกรอกโค้ดรับสิทธิ์ครับ');
    window.closeModal('redeemModal');
    window.loginWithGoogle();
    return;
  }
  const codeStr = document.getElementById('redeemCodeInput').value.trim().toUpperCase();
  if (!codeStr) { alert('กรุณากรอกรหัสโค้ดครับ'); return; }
  try {
    const codeRef = doc(db, 'promo_codes', codeStr);
    const codeSnap = await getDoc(codeRef);
    if (!codeSnap.exists()) { alert('ไม่พบโค้ดนี้ในระบบ หรือโค้ดหมดอายุแล้วครับ'); return; }
    const cData = codeSnap.data();
    const usedBy = cData.usedBy || [];
    if (usedBy.includes(window.currentUser.uid)) { alert('บัญชีของคุณเคยใช้โค้ดนี้ไปแล้วครับ'); return; }
    if ((cData.usedCount || 0) >= (cData.maxUses || 1)) { alert('โค้ดนี้ถูกใช้งานครบตามจำนวนสิทธิ์ที่กำหนดแล้วครับ'); return; }

    const userRef = doc(db, 'users', window.currentUser.uid);
    if (cData.type === 'permanent') {
      await setDoc(userRef, { isVip: true }, { merge: true });
      alert('สำเร็จ! โค้ดนี้ปลดล็อกสิทธิ์ VIP ถาวรให้บัญชีของคุณเรียบร้อยแล้วครับ');
    } else {
      const days = Number(cData.days || 7);
      const baseTime = Math.max(Date.now(), window.trialExpiresAt || 0);
      const newExpire = baseTime + (days * 24 * 60 * 60 * 1000);
      await setDoc(userRef, { trialExpiresAt: newExpire }, { merge: true });
      alert(`สำเร็จ! คุณได้รับสิทธิ์ VIP เพิ่มอีก ${days} วันเรียบร้อยแล้วครับ`);
    }

    await updateDoc(codeRef, {
      usedCount: increment(1),
      usedBy: arrayUnion(window.currentUser.uid)
    });
    window.closeModal('redeemModal');
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการใช้โค้ด: ' + err.message);
  }
};

window.loginWithGoogle = async function() {
  try { await signInWithPopup(auth, provider); }
  catch (error) { alert('ไม่สามารถเข้าสู่ระบบได้: ' + error.message); }
};

window.logoutUser = async function() {
  clearInterval(heartbeatInterval);
  await signOut(auth);
};

onAuthStateChanged(auth, async (user) => {
  window.currentUser = user;
  clearInterval(heartbeatInterval);

  if (user) {
    document.getElementById('loginBtn').style.display = 'none';
    document.getElementById('userChip').style.display = 'flex';
    document.getElementById('userAvatar').src = user.photoURL || '';
    document.getElementById('userName').innerText = user.displayName.split(' ')[0];
    document.getElementById('syncStatus').innerHTML = `<i data-lucide="cloud-check" class="icon-xs" style="color:#16a34a;"></i> ซิงก์ข้อมูลบนคลาวด์แล้ว (${user.email})`;

    const userRef = doc(db, 'users', user.uid);
    const updatePresence = () => setDoc(userRef, {
      email: user.email,
      displayName: user.displayName || 'ผู้ใช้งาน',
      lastActive: Date.now()
    }, { merge: true });
    updatePresence();
    heartbeatInterval = setInterval(updatePresence, 120000);

    onSnapshot(userRef, async (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (!data.createdAt) {
          await setDoc(userRef, { createdAt: Date.now() }, { merge: true });
        }
        window.isPermanentVip = data.isVip === true;
        window.trialExpiresAt = Number(data.trialExpiresAt || 0);
        window.hasClaimedFreeTrial = data.hasClaimedFreeTrial === true;
        window.cloudPresets = data.presets || {};
        window.evaluateVipStatus();
        window.refreshPresetDropdown();

        if (!window.isPermanentVip && !window.hasClaimedFreeTrial && window.globalConfig.defaultTrialDays > 0 && !sessionStorage.getItem('welcomed_' + user.uid)) {
          sessionStorage.setItem('welcomed_' + user.uid, 'true');
          document.getElementById('welcomeTrialModal').style.display = 'flex';
        }
      } else {
        await setDoc(userRef, {
          email: user.email,
          displayName: user.displayName || 'ผู้ใช้งาน',
          createdAt: Date.now(),
          lastActive: Date.now(),
          isVip: false,
          trialExpiresAt: 0,
          hasClaimedFreeTrial: false,
          presets: {}
        });
      }
    });
  } else {
    document.getElementById('loginBtn').style.display = 'inline-flex';
    document.getElementById('userChip').style.display = 'none';
    document.getElementById('syncStatus').innerHTML = `<i data-lucide="hard-drive" class="icon-xs"></i> โหมดผู้เยี่ยมชม (บันทึกในเครื่องนี้)`;
    window.isPermanentVip = false;
    window.trialExpiresAt = 0;
    window.hasClaimedFreeTrial = false;
    window.evaluateVipStatus();
    window.refreshPresetDropdown();
  }
  if (window.lucide) window.lucide.createIcons();
});

window.saveNewPreset = async function() {
  const name = prompt('ตั้งชื่อชุดรายการนี้ (เช่น สุ่มร้านอาหาร / สุ่มรางวัล):');
  if (!name || !name.trim()) return;
  const newEntry = {
    theme: window.currentThemeId,
    text: document.getElementById('itemInput').value,
    images: window.localImageStore
  };

  if (window.currentUser) {
    window.cloudPresets[name.trim()] = newEntry;
    await setDoc(doc(db, 'users', window.currentUser.uid), { presets: window.cloudPresets }, { merge: true });
  } else {
    const presets = JSON.parse(localStorage.getItem('munmun_presets') || '{}');
    presets[name.trim()] = newEntry;
    localStorage.setItem('munmun_presets', JSON.stringify(presets));
  }
  window.refreshPresetDropdown();
  document.getElementById('presetSelect').value = name.trim();
  alert('บันทึกชุดรายการ "' + name.trim() + '" เรียบร้อยแล้ว!');
};

window.deletePreset = async function() {
  const name = document.getElementById('presetSelect').value;
  if (name === 'default') return;
  if (!confirm('ต้องการลบชุดรายการ "' + name + '" ใช่ไหมครับ?')) return;

  if (window.currentUser) {
    delete window.cloudPresets[name];
    await setDoc(doc(db, 'users', window.currentUser.uid), { presets: window.cloudPresets }, { merge: true });
  } else {
    const presets = JSON.parse(localStorage.getItem('munmun_presets') || '{}');
    delete presets[name];
    localStorage.setItem('munmun_presets', JSON.stringify(presets));
  }
  window.refreshPresetDropdown();
};

// ================= ระบบหลังบ้านแอดมิน =================
function formatThaiDate(ts) {
  if (!ts) return 'ไม่ระบุ';
  return new Date(ts).toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: '2-digit' });
}

function formatDaysAgo(ts) {
  if (!ts) return 'ไม่ทราบ';
  const diffMs = Date.now() - ts;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 5) return '<span class="status-dot dot-online"></span>ออนไลน์อยู่';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 24) return `<span class="status-dot dot-offline"></span>ออฟไลน์ ${diffHours} ชม.`;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return `<span class="status-dot dot-offline"></span>ออฟไลน์ ${diffDays} วัน`;
}

window.loadAllUsersForAdmin = async function() {
  const tbody = document.getElementById('adminUsersTableBody');
  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">กำลังโหลดรายชื่อสมาชิก...</td></tr>';
  try {
    const snap = await getDocs(collection(db, 'users'));
    document.getElementById('totalUsersCount').innerText = snap.size;
    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">ยังไม่มีผู้ใช้งานในระบบ</td></tr>';
      return;
    }
    tbody.innerHTML = '';
    snap.forEach((docSnap) => {
      const u = docSnap.data();
      const uid = docSnap.id;
      const created = u.createdAt || Date.now();
      const ageDays = Math.max(1, Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24)));

      let statusHtml = '<span style="color:#64748b;">ผู้ใช้ทั่วไป</span>';
      if (u.isVip) {
        statusHtml = '<span style="color:#16a34a; font-weight:bold;">VIP ถาวร</span>';
      } else if (u.trialExpiresAt && u.trialExpiresAt > Date.now()) {
        const left = Math.ceil((u.trialExpiresAt - Date.now()) / (1000 * 60 * 60 * 24));
        statusHtml = `<span style="color:#4f46e5; font-weight:bold;">ทดลอง (${left} วัน)</span>`;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><b>${u.displayName || 'ผู้ใช้งาน'}</b><br><span style="font-size:11px; color:#64748b;">${u.email || uid}</span></td>
        <td>${formatDaysAgo(u.lastActive)}</td>
        <td>${formatThaiDate(created)}<br><span style="font-size:11px; color:#64748b;">(ใช้มา ${ageDays} วัน)</span></td>
        <td>${statusHtml}</td>
        <td>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            <button class="small-btn" style="background:#16a34a; color:white; padding:4px 8px;" onclick="adminUpdateUser('${uid}', 'vip')">ให้ VIP</button>
            <button class="small-btn" style="background:#4f46e5; color:white; padding:4px 8px;" onclick="adminUpdateUser('${uid}', 'trial7')">+7 วัน</button>
            <button class="small-btn" style="background:#ef4444; color:white; padding:4px 8px;" onclick="adminUpdateUser('${uid}', 'revoke')">ถอดสิทธิ์</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" style="color:red;">โหลดข้อมูลไม่สำเร็จ: ${err.message}</td></tr>`;
  }
};

window.adminUpdateUser = async function(uid, action) {
  const userRef = doc(db, 'users', uid);
  if (action === 'vip') {
    await setDoc(userRef, { isVip: true }, { merge: true });
  } else if (action === 'trial7') {
    const next7 = Date.now() + (7 * 24 * 60 * 60 * 1000);
    await setDoc(userRef, { trialExpiresAt: next7 }, { merge: true });
  } else if (action === 'revoke') {
    await setDoc(userRef, { isVip: false, trialExpiresAt: 0 }, { merge: true });
  }
  window.loadAllUsersForAdmin();
};

window.createPromoCode = async function() {
  const code = document.getElementById('newCodeName').value.trim().toUpperCase();
  const type = document.getElementById('newCodeType').value;
  const days = Number(document.getElementById('newCodeDays').value || 7);
  const maxUses = Number(document.getElementById('newCodeMaxUses').value || 1);

  if (!code) { alert('กรุณาตั้งชื่อโค้ดครับ'); return; }
  await setDoc(doc(db, 'promo_codes', code), {
    type,
    days: type === 'trial' ? days : 0,
    maxUses,
    usedCount: 0,
    usedBy: [],
    createdAt: Date.now()
  });
  document.getElementById('newCodeName').value = '';
  window.loadPromoCodesForAdmin();
  alert(`สร้างโค้ด "${code}" เรียบร้อยแล้ว!`);
};

window.loadPromoCodesForAdmin = async function() {
  const tbody = document.getElementById('adminCodesTableBody');
  const snap = await getDocs(collection(db, 'promo_codes'));
  if (snap.empty) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">ยังไม่มีโค้ดในระบบ</td></tr>';
    return;
  }
  tbody.innerHTML = '';
  snap.forEach((docSnap) => {
    const c = docSnap.data();
    const codeId = docSnap.id;
    const typeLabel = c.type === 'permanent' ? 'VIP ถาวร' : `ทดลองใช้ ${c.days} วัน`;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><b>${codeId}</b></td>
      <td>${typeLabel}</td>
      <td>ใช้แล้ว ${c.usedCount || 0} / ${c.maxUses} ครั้ง</td>
      <td><button class="small-btn" style="background:#ef4444; color:white; padding:4px 8px;" onclick="deletePromoCode('${codeId}')">ลบโค้ด</button></td>
    `;
    tbody.appendChild(tr);
  });
};

window.deletePromoCode = async function(codeId) {
  if (!confirm(`ต้องการลบโค้ด "${codeId}" ใช่ไหมครับ?`)) return;
  await deleteDoc(doc(db, 'promo_codes', codeId));
  window.loadPromoCodesForAdmin();
};

window.saveGlobalSettings = async function() {
  const defaultTrialDays = Number(document.getElementById('settingDefaultTrialDays').value || 0);
  const footerText = document.getElementById('settingFooterText').value.trim();
  await setDoc(doc(db, 'system', 'settings'), {
    defaultTrialDays,
    footerText
  }, { merge: true });
  alert('บันทึกการตั้งค่าระบบและข้อความลิขสิทธิ์เรียบร้อยแล้ว!');
};