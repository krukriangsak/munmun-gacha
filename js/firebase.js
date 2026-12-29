import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ⚠️ นำค่า firebaseConfig เดิมจากไฟล์ js/firebase.js ของครูแบงค์มาวางแทนที่ตรงนี้ครับ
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

// 1. เข้าสู่ระบบ Google
window.loginWithGoogle = async function() {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Login Error:", err);
    alert("เข้าสู่ระบบไม่สำเร็จ: " + err.message);
  }
};

// 2. ออกจากระบบจริง (ล้าง Session ทั้ง Firebase และ LocalStorage)
window.logoutGoogle = async function() {
  try {
    await signOut(auth);
    window.currentUser = null;
    window.isVIP = false;
    window.isTrialVIP = false;
    localStorage.removeItem('munmun_vip_cached');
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
        await updateDoc(userRef, {
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          lastActive: serverTimestamp(),
          isOnline: true
        });
      } else {
        window.isVIP = false;
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          isVIP: false,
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
    if (syncStatus) {
      syncStatus.innerHTML = `<i data-lucide="lock" class="icon-xs"></i> โหมดผู้เยี่ยมชม (บันทึกในเครื่องนี้)`;
    }
    window.loadLocalPresets();
  }

  if (typeof window.syncAuthProfileUI === 'function') window.syncAuthProfileUI();
  if (typeof window.updateVipUI === 'function') window.updateVipUI();
  if (window.lucide) window.lucide.createIcons();
});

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

// 5. ระบบกรอกโค้ด VIP (Redeem Code) สำหรับผู้ใช้งาน
window.redeemVipCode = async function() {
  const input = document.getElementById('vipCodeInput');
  if (!input) return;
  const code = input.value.trim().toUpperCase();
  if (!code) return alert('กรุณากรอกโค้ด VIP ก่อนกดยืนยันครับ');

  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนใช้โค้ด VIP นะครับ เพื่อให้ระบบบันทึกสิทธิ์ VIP ให้บัญชีของคุณ');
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
    if (cData.usedCount >= (cData.maxUses || 1)) {
      return alert('โค้ดนี้ถูกใช้งานครบตามจำนวนสิทธิ์ที่กำหนดแล้วครับ');
    }

    await updateDoc(codeRef, {
      usedCount: (cData.usedCount || 0) + 1,
      lastUsedBy: window.currentUser.email,
      lastUsedAt: serverTimestamp()
    });

    await updateDoc(doc(db, "users", window.currentUser.uid), {
      isVIP: true,
      vipActivatedByCode: code
    });

    window.isVIP = true;
    input.value = '';
    if (typeof window.updateVipUI === 'function') window.updateVipUI();
    window.closeModal('vipModal');
    if (typeof confetti === 'function') confetti({ particleCount: 120, spread: 80 });
    alert(`ยินดีด้วย! เปิดใช้งานสิทธิ์ VIP ถาวรด้วยโค้ด "${code}" สำเร็จแล้วครับ`);
  } catch (e) {
    alert('ไม่สามารถตรวจสอบโค้ดได้: ' + e.message);
  }
};

// 6. ระบบจัดการหลังบ้าน (Admin Panel: ผู้ใช้งาน, ชุดรายการ, สร้าง/แจกโค้ด VIP)
window.loadAdminData = async function() {
  const usersBody = document.getElementById('adminUsersTableBody');
  const presetsBody = document.getElementById('adminPresetsTableBody');
  const codesBody = document.getElementById('adminCodesTableBody');

  if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">กำลังโหลดรายชื่อผู้ใช้...</td></tr>`;
  if (presetsBody) presetsBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">กำลังโหลดชุดรายการ...</td></tr>`;
  if (codesBody) codesBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">กำลังโหลดโค้ด VIP...</td></tr>`;

  try {
    // 6.1 โหลดผู้ใช้งานทั้งหมด
    const usersSnap = await getDocs(collection(db, "users"));
    document.getElementById('totalUsersCount').innerText = usersSnap.size;
    let userRows = '';
    let presetRows = '';
    let totalPresets = 0;

    for (const uDoc of usersSnap.docs) {
      const u = uDoc.data();
      const uid = uDoc.id;
      const lastDate = u.lastActive?.toDate ? u.lastActive.toDate().toLocaleString('th-TH') : '-';
      const isVipUser = u.isVIP === true;

      userRows += `
        <tr>
          <td><span class="status-dot ${u.isOnline ? 'dot-online' : 'dot-offline'}"></span>${u.isOnline ? 'ออนไลน์' : 'ออฟไลน์'}</td>
          <td><b>${u.displayName || '-'}</b><br><span style="font-size:11px; color:#64748b;">${u.email || uid}</span></td>
          <td>${isVipUser ? '<span style="color:#16a34a; font-weight:bold;">👑 VIP ถาวร</span>' : '<span style="color:#64748b;">ผู้ใช้ทั่วไป</span>'}</td>
          <td style="font-size:11.5px;">${lastDate}</td>
          <td>
            <button class="small-btn" style="background:${isVipUser ? '#fee2e2' : '#dcfce7'}; color:${isVipUser ? '#dc2626' : '#15803d'};" onclick="toggleUserVipAdmin('${uid}', ${!isVipUser})">
              ${isVipUser ? 'ปลด VIP' : 'ให้สิทธิ์ VIP'}
            </button>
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

    // 6.2 โหลดโค้ด VIP ทั้งหมด
    const codesSnap = await getDocs(collection(db, "promo_codes"));
    const totalCodesEl = document.getElementById('totalCodesCount');
    if (totalCodesEl) totalCodesEl.innerText = codesSnap.size;
    let codeRows = '';
    codesSnap.forEach(cDoc => {
      const c = cDoc.data();
      const maxU = c.maxUses || 1;
      const usedU = c.usedCount || 0;
      const isFull = usedU >= maxU;
      codeRows += `
        <tr>
          <td><b style="color:#2563eb; font-size:13.5px;">${cDoc.id}</b></td>
          <td>${usedU} / ${maxU} ครั้ง ${isFull ? '<span style="color:#dc2626;">(เต็มแล้ว)</span>' : '<span style="color:#16a34a;">(พร้อมใช้)</span>'}</td>
          <td style="font-size:11.5px;">${c.lastUsedBy || '-'}</td>
          <td style="display:flex; gap:4px;">
            <button class="small-btn" onclick="navigator.clipboard.writeText('${cDoc.id}'); alert('คัดลอกโค้ด ${cDoc.id} แล้ว!')">คัดลอก</button>
            <button class="small-btn" style="background:#fee2e2; color:#dc2626;" onclick="deletePromoCodeAdmin('${cDoc.id}')">ลบ</button>
          </td>
        </tr>
      `;
    });
    if (codesBody) codesBody.innerHTML = codeRows || `<tr><td colspan="4" style="text-align:center;">ยังไม่มีโค้ด VIP ในระบบ</td></tr>`;
  } catch (e) {
    console.error("Admin Load Error:", e);
    if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#dc2626;">โหลดข้อมูลไม่สำเร็จ: ${e.message}</td></tr>`;
  }
};

window.toggleUserVipAdmin = async function(uid, newStatus) {
  try {
    await updateDoc(doc(db, "users", uid), { isVIP: newStatus });
    if (window.currentUser && window.currentUser.uid === uid) {
      window.isVIP = newStatus;
      if (typeof window.updateVipUI === 'function') window.updateVipUI();
    }
    await window.loadAdminData();
  } catch (e) {
    alert('อัปเดตสิทธิ์ไม่สำเร็จ: ' + e.message);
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

window.createPromoCodeAdmin = async function() {
  const codeInp = document.getElementById('newPromoCodeInput');
  const maxInp = document.getElementById('newPromoMaxUsesInput');
  let code = (codeInp.value || '').trim().toUpperCase();
  if (!code) {
    code = 'MUNMUN-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  }
  const maxUses = parseInt(maxInp.value, 10) || 1;

  try {
    await setDoc(doc(db, "promo_codes", code), {
      code,
      maxUses,
      usedCount: 0,
      createdAt: serverTimestamp()
    });
    codeInp.value = '';
    await window.loadAdminData();
    alert(`สร้างโค้ด VIP "${code}" (ใช้ได้ ${maxUses} ครั้ง) เรียบร้อยแล้วครับ!`);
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