import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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
provider.setCustomParameters({ prompt: 'select_account' });

window.currentUser = null;
window.vipExpiresAt = null; // เก็บ Timestamp (ms) ของสิทธิ์ชั่วคราว/ทดลองใช้

// 1. เข้าสู่ระบบ Google
window.loginWithGoogle = async function() {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Login Error:", err);
    alert("เข้าสู่ระบบไม่สำเร็จ: " + err.message);
  }
};

// 2. ออกจากระบบจริง
window.logoutGoogle = async function() {
  try {
    if (window.currentUser) {
      await updateDoc(doc(db, "users", window.currentUser.uid), { isOnline: false }).catch(() => {});
    }
    await signOut(auth);
    window.currentUser = null;
    window.isVIP = false;
    window.isTrialVIP = false;
    window.vipExpiresAt = null;
    if (typeof window.syncAuthProfileUI === 'function') window.syncAuthProfileUI();
    if (typeof window.updateVipUI === 'function') window.updateVipUI();
    window.loadLocalPresets();
  } catch (err) {
    console.error("Logout Error:", err);
  }
};

// 3. ตรวจสอบสถานะการล็อกอินและสิทธิ์ VIP จาก Firestore
onAuthStateChanged(auth, async (user) => {
  window.currentUser = user;
  const syncStatus = document.getElementById('syncStatus');

  if (user) {
    if (syncStatus) {
      syncStatus.innerHTML = `<i data-lucide="cloud-check" class="icon-xs" style="color:#16a34a;"></i> ซิงก์คลาวด์: <b>${user.email}</b>`;
    }
    try {
      const userRef = doc(db, "users", user.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        window.isVIP = data.isVIP === true;
        window.vipExpiresAt = data.vipExpiresAt || null;

        // ตรวจสอบว่าสิทธิ์ชั่วคราวหมดอายุหรือยัง
        if (!window.isVIP && window.vipExpiresAt && Date.now() >= window.vipExpiresAt) {
          window.vipExpiresAt = null;
          await updateDoc(userRef, { vipExpiresAt: null, vipType: 'free' });
        }

        await updateDoc(userRef, {
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          lastActive: serverTimestamp(),
          isOnline: true
        });
      } else {
        window.isVIP = false;
        window.vipExpiresAt = null;
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          isVIP: false,
          vipType: 'free',
          vipExpiresAt: null,
          createdAt: serverTimestamp(),
          lastActive: serverTimestamp(),
          isOnline: true
        });
      }
      await window.loadCloudPresets();
    } catch (e) {
      console.error("Firestore User Error:", e);
    }
  } else {
    window.isVIP = false;
    window.vipExpiresAt = null;
    if (syncStatus) {
      syncStatus.innerHTML = `<i data-lucide="lock" class="icon-xs"></i> โหมดผู้เยี่ยมชม (บันทึกในเครื่องนี้)`;
    }
    window.loadLocalPresets();
  }

  if (typeof window.syncAuthProfileUI === 'function') window.syncAuthProfileUI();
  if (typeof window.updateVipUI === 'function') window.updateVipUI();
  if (window.lucide) window.lucide.createIcons();
});

// บันทึกสิทธิ์ทดลองใช้ฟรี 3 วันลงคลาวด์ด้วย (หากล็อกอินอยู่)
window.syncTrialToCloud = async function(expiresAtMs) {
  window.vipExpiresAt = expiresAtMs;
  if (window.currentUser) {
    try {
      await updateDoc(doc(db, "users", window.currentUser.uid), {
        vipType: 'trial',
        vipExpiresAt: expiresAtMs
      });
    } catch (e) {}
  }
};

// 4. ระบบบันทึก/โหลดชุดรายการ (Cloud & Local)
window.loadLocalPresets = function() {
  const select = document.getElementById('presetSelect');
  if (!select) return;
  const saved = JSON.parse(localStorage.getItem('munmun_local_presets') || '{}');
  select.innerHTML = `<option value="">-- เลือกชุดรายการที่บันทึก --</option>`;
  Object.keys(saved).forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });
};

window.loadCloudPresets = async function() {
  if (!window.currentUser) return window.loadLocalPresets();
  const select = document.getElementById('presetSelect');
  if (!select) return;
  select.innerHTML = `<option value="">-- เลือกชุดรายการที่บันทึก --</option>`;
  try {
    const qSnap = await getDocs(collection(db, "users", window.currentUser.uid, "presets"));
    qSnap.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.data().name || d.id;
      opt.dataset.items = d.data().items || '';
      select.appendChild(opt);
    });
  } catch (e) {
    console.error(e);
  }
};

window.openSavePresetModal = function() {
  const content = document.getElementById('itemInput').value.trim();
  if (!content) return alert('กรุณากรอกรายการในตู้ก่อนบันทึกครับ');
  document.getElementById('presetNameInput').value = '';
  window.openModal('savePresetModal');
};

window.confirmSavePreset = async function() {
  const name = document.getElementById('presetNameInput').value.trim();
  const items = document.getElementById('itemInput').value.trim();
  if (!name) return alert('กรุณาตั้งชื่อชุดรายการครับ');

  if (window.currentUser) {
    try {
      const presetId = 'preset_' + Date.now();
      await setDoc(doc(db, "users", window.currentUser.uid, "presets", presetId), {
        name,
        items,
        ownerEmail: window.currentUser.email,
        updatedAt: serverTimestamp()
      });
      await window.loadCloudPresets();
      alert('บันทึกชุดรายการขึ้น Cloud เรียบร้อยแล้วครับ!');
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการบันทึก: ' + e.message);
    }
  } else {
    const saved = JSON.parse(localStorage.getItem('munmun_local_presets') || '{}');
    saved[name] = items;
    localStorage.setItem('munmun_local_presets', JSON.stringify(saved));
    window.loadLocalPresets();
    alert('บันทึกชุดรายการลงในเครื่องเรียบร้อยแล้วครับ!');
  }
  window.closeModal('savePresetModal');
};

window.loadPreset = function() {
  const select = document.getElementById('presetSelect');
  const val = select.value;
  if (!val) return;
  if (window.currentUser) {
    const selectedOpt = select.options[select.selectedIndex];
    if (selectedOpt && selectedOpt.dataset.items !== undefined) {
      document.getElementById('itemInput').value = selectedOpt.dataset.items;
      window.syncBalls();
    }
  } else {
    const saved = JSON.parse(localStorage.getItem('munmun_local_presets') || '{}');
    if (saved[val] !== undefined) {
      document.getElementById('itemInput').value = saved[val];
      window.syncBalls();
    }
  }
};

window.deletePreset = async function() {
  const select = document.getElementById('presetSelect');
  const val = select.value;
  if (!val) return alert('กรุณาเลือกชุดรายการที่ต้องการลบก่อนครับ');
  if (!confirm('ต้องการลบชุดรายการนี้ใช่หรือไม่?')) return;

  if (window.currentUser) {
    await deleteDoc(doc(db, "users", window.currentUser.uid, "presets", val));
    await window.loadCloudPresets();
  } else {
    const saved = JSON.parse(localStorage.getItem('munmun_local_presets') || '{}');
    delete saved[val];
    localStorage.setItem('munmun_local_presets', JSON.stringify(saved));
    window.loadLocalPresets();
  }
};

// 5. ระบบกรอกโค้ด VIP (รองรับทั้งแบบถาวร, แบบจำกัดวัน, จำกัดจำนวนคน, และวันหมดอายุของโค้ด)
window.redeemVipCode = async function() {
  const input = document.getElementById('vipCodeInput');
  if (!input) return;
  const code = input.value.trim().toUpperCase();
  if (!code) return alert('กรุณากรอกโค้ด VIP ก่อนกดยืนยันครับ');

  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนใช้โค้ด VIP นะครับ เพื่อให้ระบบบันทึกสิทธิ์ให้บัญชีของคุณ');
    if (typeof window.handleLoginClick === 'function') window.handleLoginClick();
    return;
  }

  try {
    const codeRef = doc(db, "promo_codes", code);
    const codeSnap = await getDoc(codeRef);
    if (!codeSnap.exists()) {
      return alert('ไม่พบโค้ดนี้ในระบบ หรือพิมพ์โค้ดไม่ถูกต้องครับ');
    }

    const cData = codeSnap.data();

    // เช็กวันหมดอายุของตัวโค้ด
    if (cData.codeExpiresAt && Date.now() > cData.codeExpiresAt) {
      return alert('โค้ดนี้หมดเขตการใช้งานแล้วครับ');
    }

    // เช็กจำนวนสิทธิ์การใช้โค้ด
    if ((cData.usedCount || 0) >= (cData.maxUses || 1)) {
      return alert('โค้ดนี้ถูกใช้งานครบตามจำนวนสิทธิ์ที่กำหนดแล้วครับ');
    }

    const grantType = cData.grantType || 'lifetime'; // 'lifetime' หรือ 'days'
    const grantDays = parseInt(cData.grantDays, 10) || 3;

    await updateDoc(codeRef, {
      usedCount: (cData.usedCount || 0) + 1,
      lastUsedBy: window.currentUser.email,
      lastUsedAt: serverTimestamp()
    });

    if (grantType === 'lifetime') {
      await updateDoc(doc(db, "users", window.currentUser.uid), {
        isVIP: true,
        vipType: 'lifetime',
        vipExpiresAt: null,
        vipActivatedByCode: code
      });
      window.isVIP = true;
      window.vipExpiresAt = null;
      alert(`ยินดีด้วย! เปิดใช้งานสิทธิ์ VIP ถาวร (ตลอดชีพ) ด้วยโค้ด "${code}" สำเร็จแล้วครับ`);
    } else {
      const baseTime = (window.vipExpiresAt && window.vipExpiresAt > Date.now()) ? window.vipExpiresAt : Date.now();
      const newExpiresAt = baseTime + (grantDays * 24 * 60 * 60 * 1000);
      await updateDoc(doc(db, "users", window.currentUser.uid), {
        isVIP: false,
        vipType: 'temp',
        vipExpiresAt: newExpiresAt,
        vipActivatedByCode: code
      });
      window.isVIP = false;
      window.vipExpiresAt = newExpiresAt;
      alert(`ยินดีด้วย! เปิดใช้งานสิทธิ์ VIP ชั่วคราว (${grantDays} วัน) ด้วยโค้ด "${code}" สำเร็จแล้วครับ`);
    }

    input.value = '';
    if (typeof window.updateVipUI === 'function') window.updateVipUI();
    window.closeModal('vipModal');
    if (typeof confetti === 'function') confetti({ particleCount: 120, spread: 80 });
  } catch (e) {
    alert('ไม่สามารถตรวจสอบโค้ดได้: ' + e.message);
  }
};

// ฟังก์ชันช่วยแปลงเวลาที่เหลือเป็นข้อความนับถอยหลัง
window.formatRemainingTime = function(targetMs) {
  if (!targetMs) return '';
  const diff = targetMs - Date.now();
  if (diff <= 0) return 'หมดอายุแล้ว';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days} วัน ${hours} ชม.`;
  if (hours > 0) return `${hours} ชม. ${mins} นาที`;
  return `${mins} นาที`;
};

// 6. ระบบจัดการหลังบ้าน (Admin Panel: แก้ไขสิทธิ์, ลบผู้ใช้, สร้างโค้ดแบบเลือกประเภท/วัน/จำนวน/หมดอายุ)
window.loadAdminData = async function() {
  const usersBody = document.getElementById('adminUsersTableBody');
  const presetsBody = document.getElementById('adminPresetsTableBody');
  const codesBody = document.getElementById('adminCodesTableBody');

  if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">กำลังโหลดรายชื่อผู้ใช้...</td></tr>`;
  if (presetsBody) presetsBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">กำลังโหลดชุดรายการ...</td></tr>`;
  if (codesBody) codesBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">กำลังโหลดโค้ด VIP...</td></tr>`;

  try {
    const usersSnap = await getDocs(collection(db, "users"));
    document.getElementById('totalUsersCount').innerText = usersSnap.size;
    let userRows = '';
    let presetRows = '';
    let totalPresets = 0;

    for (const uDoc of usersSnap.docs) {
      const u = uDoc.data();
      const uid = uDoc.id;
      const lastDate = u.lastActive?.toDate ? u.lastActive.toDate().toLocaleString('th-TH') : '-';
      const isVipPermanent = u.isVIP === true;
      const hasTempVip = !isVipPermanent && u.vipExpiresAt && u.vipExpiresAt > Date.now();

      let roleBadge = `<span style="color:#64748b;">ผู้ใช้ทั่วไป</span>`;
      if (isVipPermanent) {
        roleBadge = `<span style="color:#16a34a; font-weight:bold;">👑 VIP ถาวร</span>`;
      } else if (hasTempVip) {
        const expDateStr = new Date(u.vipExpiresAt).toLocaleDateString('th-TH');
        const leftStr = window.formatRemainingTime(u.vipExpiresAt);
        roleBadge = `<span style="color:#2563eb; font-weight:bold;">⏳ VIP ชั่วคราว</span><br><span style="font-size:11px; color:#3b82f6;">เหลือ ${leftStr} (หมด ${expDateStr})</span>`;
      }

      const safeName = (u.displayName || u.email || uid).replace(/'/g, "\\'");

      userRows += `
        <tr>
          <td><span class="status-dot ${u.isOnline ? 'dot-online' : 'dot-offline'}"></span>${u.isOnline ? 'ออนไลน์' : 'ออฟไลน์'}</td>
          <td><b>${u.displayName || '-'}</b><br><span style="font-size:11px; color:#64748b;">${u.email || uid}</span></td>
          <td>${roleBadge}</td>
          <td style="font-size:11.5px;">${lastDate}</td>
          <td>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              <button class="small-btn" style="background:#dbeafe; color:#1d4ed8; border-color:#93c5fd;" onclick="openEditUserVipModal('${uid}', '${safeName}', ${isVipPermanent})">
                ✏️ แก้ไขสิทธิ์
              </button>
              <button class="small-btn" style="background:#fee2e2; color:#dc2626; border-color:#fca5a5;" onclick="deleteUserAdmin('${uid}', '${safeName}')">
                🗑️ ลบผู้ใช้
              </button>
            </div>
          </td>
        </tr>
      `;

      // โหลดชุดรายการย่อยของผู้ใช้แต่ละคน
      const pSnap = await getDocs(collection(db, "users", uid, "presets"));
      pSnap.forEach(pDoc => {
        totalPresets++;
        const p = pDoc.data();
        const countLines = (p.items || '').split('\n').filter(x => x.trim()).length;
        presetRows += `
          <tr>
            <td>${u.email || uid}</td>
            <td><b>${p.name || pDoc.id}</b></td>
            <td>${countLines} รายการ</td>
            <td>
              <button class="small-btn" style="background:#fee2e2; color:#dc2626;" onclick="deletePresetAdmin('${uid}', '${pDoc.id}')">ลบ</button>
            </td>
          </tr>
        `;
      });
    }

    if (usersBody) usersBody.innerHTML = userRows || `<tr><td colspan="5" style="text-align:center;">ยังไม่มีข้อมูลผู้ใช้งาน</td></tr>`;
    if (presetsBody) presetsBody.innerHTML = presetRows || `<tr><td colspan="4" style="text-align:center;">ยังไม่มีชุดรายการในระบบ</td></tr>`;
    document.getElementById('totalPresetsCount').innerText = totalPresets;

    // โหลดโค้ด VIP ทั้งหมด
    const codesSnap = await getDocs(collection(db, "promo_codes"));
    const totalCodesEl = document.getElementById('totalCodesCount');
    if (totalCodesEl) totalCodesEl.innerText = codesSnap.size;
    let codeRows = '';
    codesSnap.forEach(cDoc => {
      const c = cDoc.data();
      const maxU = c.maxUses || 1;
      const usedU = c.usedCount || 0;
      const isFull = usedU >= maxU;
      const isCodeExpired = c.codeExpiresAt && Date.now() > c.codeExpiresAt;

      const typeLabel = (c.grantType === 'days')
        ? `<span style="color:#2563eb; font-weight:bold;">⏳ VIP ชั่วคราว (${c.grantDays || 3} วัน)</span>`
        : `<span style="color:#16a34a; font-weight:bold;">👑 VIP ถาวร</span>`;

      const expLabel = c.codeExpiresAt
        ? new Date(c.codeExpiresAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) + (isCodeExpired ? ' <span style="color:#dc2626;">(หมดเขต)</span>' : '')
        : 'ไม่มีวันหมดอายุ';

      codeRows += `
        <tr>
          <td><b style="color:#1e40af; font-size:13.5px;">${cDoc.id}</b></td>
          <td>${typeLabel}</td>
          <td>${usedU} / ${maxU} คน ${isFull ? '<span style="color:#dc2626;">(เต็ม)</span>' : '<span style="color:#16a34a;">(ว่าง)</span>'}</td>
          <td style="font-size:11.5px;">${expLabel}</td>
          <td style="display:flex; gap:4px;">
            <button class="small-btn" onclick="navigator.clipboard.writeText('${cDoc.id}'); alert('คัดลอกโค้ด ${cDoc.id} แล้ว!')">คัดลอก</button>
            <button class="small-btn" style="background:#fee2e2; color:#dc2626;" onclick="deletePromoCodeAdmin('${cDoc.id}')">ลบ</button>
          </td>
        </tr>
      `;
    });
    if (codesBody) codesBody.innerHTML = codeRows || `<tr><td colspan="5" style="text-align:center;">ยังไม่มีโค้ด VIP ในระบบ</td></tr>`;
  } catch (e) {
    console.error("Admin Load Error:", e);
    if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#dc2626;">โหลดข้อมูลไม่สำเร็จ: ${e.message}</td></tr>`;
  }
};

// เปิดหน้าต่างแก้ไขสิทธิ์ผู้ใช้งานรายบุคคล
window.openEditUserVipModal = function(uid, displayName, isVipPermanent) {
  document.getElementById('editTargetUid').value = uid;
  document.getElementById('editTargetUserName').innerText = displayName;
  const typeSelect = document.getElementById('editUserVipType');
  typeSelect.value = isVipPermanent ? 'lifetime' : 'days';
  window.toggleEditVipDaysBox();
  window.openModal('editUserVipModal');
};

window.toggleEditVipDaysBox = function() {
  const val = document.getElementById('editUserVipType').value;
  document.getElementById('editUserDaysWrap').style.display = (val === 'days') ? 'flex' : 'none';
};

window.saveUserVipEdit = async function() {
  const uid = document.getElementById('editTargetUid').value;
  const type = document.getElementById('editUserVipType').value;
  const days = parseInt(document.getElementById('editUserVipDays').value, 10) || 3;

  try {
    let updateData = {};
    if (type === 'lifetime') {
      updateData = { isVIP: true, vipType: 'lifetime', vipExpiresAt: null };
    } else if (type === 'days') {
      const expMs = Date.now() + (days * 24 * 60 * 60 * 1000);
      updateData = { isVIP: false, vipType: 'temp', vipExpiresAt: expMs };
    } else {
      updateData = { isVIP: false, vipType: 'free', vipExpiresAt: null };
    }

    await updateDoc(doc(db, "users", uid), updateData);

    // ถ้าแก้ไขบัญชีตัวเองที่กำลังล็อกอินอยู่ ให้อัปเดตหน้าจอทันที
    if (window.currentUser && window.currentUser.uid === uid) {
      window.isVIP = updateData.isVIP;
      window.vipExpiresAt = updateData.vipExpiresAt;
      if (typeof window.updateVipUI === 'function') window.updateVipUI();
    }

    window.closeModal('editUserVipModal');
    await window.loadAdminData();
    alert('บันทึกการแก้ไขสิทธิ์ผู้ใช้งานเรียบร้อยแล้วครับ!');
  } catch (e) {
    alert('เกิดข้อผิดพลาด: ' + e.message);
  }
};

// ลบผู้ใช้งานและชุดรายการของผู้ใช้คนนั้นออกจากระบบ
window.deleteUserAdmin = async function(uid, displayName) {
  if (!confirm(`⚠️ ยืนยันการลบผู้ใช้งาน "${displayName}" ออกจากระบบใช่หรือไม่?\n(ข้อมูลบัญชีและชุดรายการที่บันทึกไว้จะถูกลบทั้งหมด)`)) return;
  try {
    const pSnap = await getDocs(collection(db, "users", uid, "presets"));
    for (const pDoc of pSnap.docs) {
      await deleteDoc(doc(db, "users", uid, "presets", pDoc.id));
    }
    await deleteDoc(doc(db, "users", uid));
    await window.loadAdminData();
    alert(`ลบผู้ใช้งาน "${displayName}" เรียบร้อยแล้วครับ`);
  } catch (e) {
    alert('ลบผู้ใช้งานไม่สำเร็จ: ' + e.message);
  }
};

window.deletePresetAdmin = async function(uid, presetId) {
  if (!confirm('ต้องการลบชุดรายการนี้ใช่หรือไม่?')) return;
  try {
    await deleteDoc(doc(db, "users", uid, "presets", presetId));
    await window.loadAdminData();
  } catch (e) {
    alert('ลบไม่สำเร็จ: ' + e.message);
  }
};

// สร้างโค้ด VIP แบบกำหนดประเภท (ถาวร / กี่วัน), จำกัดกี่คน, วันหมดอายุของโค้ด
window.createPromoCodeAdmin = async function() {
  const codeInp = document.getElementById('newPromoCodeInput');
  const typeInp = document.getElementById('newPromoTypeSelect');
  const daysInp = document.getElementById('newPromoDaysInput');
  const maxInp = document.getElementById('newPromoMaxUsesInput');
  const expInp = document.getElementById('newPromoExpireDateInput');

  let code = (codeInp.value || '').trim().toUpperCase();
  if (!code) {
    code = 'MUNMUN-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  }

  const grantType = typeInp.value; // 'lifetime' หรือ 'days'
  const grantDays = parseInt(daysInp.value, 10) || 3;
  const maxUses = parseInt(maxInp.value, 10) || 1;
  const codeExpiresAt = expInp.value ? new Date(expInp.value).getTime() : null;

  try {
    await setDoc(doc(db, "promo_codes", code), {
      code,
      grantType,
      grantDays: grantType === 'days' ? grantDays : null,
      maxUses,
      usedCount: 0,
      codeExpiresAt,
      createdAt: serverTimestamp()
    });
    codeInp.value = '';
    expInp.value = '';
    await window.loadAdminData();
    const desc = grantType === 'lifetime' ? 'VIP ถาวร' : `VIP ชั่วคราว ${grantDays} วัน`;
    alert(`สร้างโค้ด "${code}" (${desc} | จำกัด ${maxUses} คน) เรียบร้อยแล้วครับ!`);
  } catch (e) {
    alert('สร้างโค้ดไม่สำเร็จ: ' + e.message);
  }
};

window.deletePromoCodeAdmin = async function(code) {
  if (!confirm(`ต้องการลบโค้ด "${code}" ใช่หรือไม่?`)) return;
  try {
    await deleteDoc(doc(db, "promo_codes", code));
    await window.loadAdminData();
  } catch (e) {
    alert('ลบโค้ดไม่สำเร็จ: ' + e.message);
  }
};