import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, arrayUnion, arrayRemove, increment, serverTimestamp, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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
window.vipExpiresAt = null;
window.hasUsedTrial = false;
let unsubscribeUserSnap = null;
let unsubscribeUserChat = null;
let unsubscribeUserThreadMeta = null;
let unsubscribeAdminThreads = null;
let unsubscribeAdminChatMsgs = null;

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
    if (unsubscribeUserSnap) { unsubscribeUserSnap(); unsubscribeUserSnap = null; }
    if (window.currentUser) {
      await updateDoc(doc(db, "users", window.currentUser.uid), { isOnline: false }).catch(() => {});
    }
    await signOut(auth);
    window.currentUser = null;
    window.isVIP = false;
    window.isTrialVIP = false;
    window.vipExpiresAt = null;
    window.hasUsedTrial = false;
    if (typeof window.syncAuthProfileUI === 'function') window.syncAuthProfileUI();
    if (typeof window.updateVipUI === 'function') window.updateVipUI();
    window.loadLocalPresets();
  } catch (err) {
    console.error("Logout Error:", err);
  }
};

// 3. ตรวจสอบสถานะการล็อกอินและดักฟังสิทธิ์ VIP แบบ Real-time จาก Firestore
onAuthStateChanged(auth, async (user) => {
  window.currentUser = user;
  const syncStatus = document.getElementById('syncStatus');

  if (unsubscribeUserSnap) { unsubscribeUserSnap(); unsubscribeUserSnap = null; }

  if (user) {
    if (syncStatus) {
      syncStatus.innerHTML = `<i data-lucide="cloud-check" class="icon-xs" style="color:#16a34a;"></i> ซิงก์คลาวด์: <b>${user.email}</b>`;
    }
    try {
      const userRef = doc(db, "users", user.uid);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        await updateDoc(userRef, {
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          lastActive: serverTimestamp(),
          isOnline: true
        });
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || '',
          isVIP: false,
          vipType: 'free',
          vipExpiresAt: null,
          hasUsedTrial: false,
          createdAt: serverTimestamp(),
          lastActive: serverTimestamp(),
          isOnline: true
        });
      }

      let isInitialLoad = true;
      unsubscribeUserSnap = onSnapshot(userRef, async (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const prevVip = window.isVIP;

        window.isVIP = data.isVIP === true;
        window.vipExpiresAt = data.vipExpiresAt || null;
        window.hasUsedTrial = data.hasUsedTrial === true;

        if (!window.isVIP && window.vipExpiresAt && Date.now() >= window.vipExpiresAt) {
          window.vipExpiresAt = null;
          await updateDoc(userRef, { vipExpiresAt: null, vipType: 'free' }).catch(() => {});
        }

        if (typeof window.updateVipUI === 'function') window.updateVipUI();

        if (!isInitialLoad && !prevVip && window.isVIP) {
          if (typeof window.closeModal === 'function') window.closeModal('vipModal');
          if (typeof confetti === 'function') confetti({ particleCount: 140, spread: 85 });
          alert('🎉 ระบบได้รับยอดชำระเงินเรียบร้อย! ปลดล็อกสิทธิ์ VIP ถาวรให้บัญชีของคุณแล้วครับ');
        }
        isInitialLoad = false;
      });

      await window.loadCloudPresets();
    } catch (e) {
      console.error("Firestore User Error:", e);
    }
  } else {
    window.isVIP = false;
    window.vipExpiresAt = null;
    window.hasUsedTrial = false;
    if (syncStatus) {
      syncStatus.innerHTML = `<i data-lucide="lock" class="icon-xs"></i> โหมดผู้เยี่ยมชม (บันทึกในเครื่องนี้)`;
    }
    window.loadLocalPresets();
  }

  // ดักฟังจุดแดงแจ้งเตือนเมื่อแอดมินตอบแชท
  watchUserUnreadSupportBadge();

  if (typeof window.syncAuthProfileUI === 'function') window.syncAuthProfileUI();
  if (typeof window.updateVipUI === 'function') window.updateVipUI();
  if (window.lucide) window.lucide.createIcons();
});

function watchUserUnreadSupportBadge() {
  if (unsubscribeUserThreadMeta) { unsubscribeUserThreadMeta(); unsubscribeUserThreadMeta = null; }
  const threadId = typeof window.getMyChatThreadId === 'function' ? window.getMyChatThreadId() : null;
  if (!threadId) return;

  unsubscribeUserThreadMeta = onSnapshot(doc(db, "support_chats", threadId), (snap) => {
    const hasUnread = snap.exists() && snap.data().unreadByUser === true;
    const dot1 = document.getElementById('navUnreadDot');
    const dot2 = document.getElementById('dropdownChatUnreadDot');
    if (dot1) dot1.style.display = hasUnread ? 'block' : 'none';
    if (dot2) dot2.style.display = hasUnread ? 'inline-block' : 'none';
  }, () => {});
}

window.syncTrialToCloud = async function(expiresAtMs) {
  if (!window.currentUser) return false;
  window.vipExpiresAt = expiresAtMs;
  window.hasUsedTrial = true;
  try {
    await updateDoc(doc(db, "users", window.currentUser.uid), {
      vipType: 'trial',
      vipExpiresAt: expiresAtMs,
      hasUsedTrial: true
    });
    return true;
  } catch (e) {
    console.error(e);
    return false;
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
  if (typeof window.unlockCommunityListMode === 'function') window.unlockCommunityListMode();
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

// 5. ระบบ Community Hub (คลังกิจกรรมสาธารณะ)
window.fetchCommunityPosts = async function() {
  const grid = document.getElementById('communityFeedGrid');
  if (grid) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:30px; color:#64748b;">กำลังโหลดคลังกิจกรรม...</div>`;
  }
  try {
    const snap = await getDocs(collection(db, "community_posts"));
    const items = [];
    snap.forEach(d => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0
      });
    });
    window.communityPosts = items;
    if (typeof window.renderCommunityFeed === 'function') window.renderCommunityFeed();
  } catch (e) {
    console.error("Community Fetch Error:", e);
    if (grid) grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:#dc2626;">โหลดข้อมูลไม่สำเร็จ: ${e.message}</div>`;
  }
};

window.createCommunityPostInFirestore = async function({ title, desc, subject, permission, items }) {
  if (!window.currentUser) return false;
  try {
    await addDoc(collection(db, "community_posts"), {
      title,
      desc,
      subject,
      permission,
      items,
      authorUid: window.currentUser.uid,
      authorName: window.currentUser.displayName || window.currentUser.email.split('@')[0],
      authorEmail: window.currentUser.email,
      likesCount: 0,
      likedBy: [],
      playsCount: 0,
      createdAt: serverTimestamp()
    });
    return true;
  } catch (e) {
    alert('แชร์กิจกรรมไม่สำเร็จ: ' + e.message);
    return false;
  }
};

window.toggleLikeCommunityPost = async function(postId) {
  if (!window.currentUser) return;
  const uid = window.currentUser.uid;
  const postIndex = window.communityPosts.findIndex(p => p.id === postId);
  if (postIndex === -1) return;

  const post = window.communityPosts[postIndex];
  const likedBy = Array.isArray(post.likedBy) ? [...post.likedBy] : [];
  const alreadyLiked = likedBy.includes(uid);

  if (alreadyLiked) {
    post.likedBy = likedBy.filter(id => id !== uid);
    post.likesCount = Math.max(0, (post.likesCount || 1) - 1);
  } else {
    post.likedBy = [...likedBy, uid];
    post.likesCount = (post.likesCount || 0) + 1;
  }
  if (typeof window.renderCommunityFeed === 'function') window.renderCommunityFeed();

  try {
    const postRef = doc(db, "community_posts", postId);
    if (alreadyLiked) {
      await updateDoc(postRef, { likedBy: arrayRemove(uid), likesCount: increment(-1) });
    } else {
      await updateDoc(postRef, { likedBy: arrayUnion(uid), likesCount: increment(1) });
    }
  } catch (e) {
    console.error("Like Error:", e);
  }
};

window.incrementCommunityPlayCount = async function(postId) {
  try {
    await updateDoc(doc(db, "community_posts", postId), { playsCount: increment(1) });
  } catch (e) {}
};

// 6. ระบบแชทติดต่อแอดมิน (Real-time Support Chat)
window.listenToUserSupportChat = function(threadId) {
  if (unsubscribeUserChat) { unsubscribeUserChat(); unsubscribeUserChat = null; }

  // ล้างสถานะยังไม่อ่านของฝั่งผู้ใช้
  updateDoc(doc(db, "support_chats", threadId), { unreadByUser: false }).catch(() => {});

  const q = query(collection(db, "support_chats", threadId, "messages"), orderBy("createdAt", "asc"));
  unsubscribeUserChat = onSnapshot(q, (snap) => {
    const msgs = [];
    snap.forEach(d => {
      const data = d.data();
      msgs.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now()
      });
    });
    if (typeof window.renderUserChatMessages === 'function') {
      window.renderUserChatMessages(msgs);
    }
  }, (err) => {
    console.error("Chat Listen Error:", err);
  });
};

window.postSupportMessageToFirestore = async function(threadId, senderRole, text) {
  try {
    const threadRef = doc(db, "support_chats", threadId);
    const userName = window.currentUser
      ? (window.currentUser.displayName || window.currentUser.email.split('@')[0])
      : `ผู้เยี่ยมชม (${threadId.slice(-4)})`;
    const userEmail = window.currentUser ? window.currentUser.email : 'ไม่ได้ล็อกอิน';

    const metaUpdate = {
      lastMessage: text,
      updatedAt: serverTimestamp()
    };

    if (senderRole === 'user') {
      metaUpdate.userName = userName;
      metaUpdate.userEmail = userEmail;
      metaUpdate.unreadByAdmin = true;
      metaUpdate.unreadByUser = false;
    } else {
      metaUpdate.unreadByUser = true;
      metaUpdate.unreadByAdmin = false;
    }

    await setDoc(threadRef, metaUpdate, { merge: true });
    await addDoc(collection(db, "support_chats", threadId, "messages"), {
      sender: senderRole,
      text,
      createdAt: serverTimestamp()
    });
  } catch (e) {
    alert('ส่งข้อความไม่สำเร็จ: ' + e.message);
  }
};

window.startAdminChatListener = function() {
  if (unsubscribeAdminThreads) { unsubscribeAdminThreads(); unsubscribeAdminThreads = null; }
  const q = query(collection(db, "support_chats"), orderBy("updatedAt", "desc"));
  unsubscribeAdminThreads = onSnapshot(q, (snap) => {
    const threads = [];
    snap.forEach(d => threads.push({ id: d.id, ...d.data() }));
    if (typeof window.renderAdminChatThreads === 'function') {
      window.renderAdminChatThreads(threads);
    }
  });
};

window.listenToAdminThreadMessages = async function(threadId) {
  if (unsubscribeAdminChatMsgs) { unsubscribeAdminChatMsgs(); unsubscribeAdminChatMsgs = null; }

  const threadRef = doc(db, "support_chats", threadId);
  await updateDoc(threadRef, { unreadByAdmin: false }).catch(() => {});
  const tSnap = await getDoc(threadRef);
  const threadInfo = tSnap.exists() ? { id: tSnap.id, ...tSnap.data() } : { id: threadId };

  const q = query(collection(db, "support_chats", threadId, "messages"), orderBy("createdAt", "asc"));
  unsubscribeAdminChatMsgs = onSnapshot(q, (snap) => {
    const msgs = [];
    snap.forEach(d => {
      const data = d.data();
      msgs.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now()
      });
    });
    if (typeof window.renderAdminChatMessages === 'function') {
      window.renderAdminChatMessages(threadInfo, msgs);
    }
  });
};

// 7. ระบบกรอกโค้ด VIP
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
    if (cData.codeExpiresAt && Date.now() > cData.codeExpiresAt) {
      return alert('โค้ดนี้หมดเขตการใช้งานแล้วครับ');
    }
    if ((cData.usedCount || 0) >= (cData.maxUses || 1)) {
      return alert('โค้ดนี้ถูกใช้งานครบตามจำนวนสิทธิ์ที่กำหนดแล้วครับ');
    }

    const grantType = cData.grantType || 'lifetime';
    const grantDays = parseInt(cData.grantDays, 10) || 3;
    const userRef = doc(db, "users", window.currentUser.uid);

    await updateDoc(codeRef, {
      usedCount: (cData.usedCount || 0) + 1,
      lastUsedBy: window.currentUser.email,
      lastUsedAt: serverTimestamp()
    });

    if (grantType === 'lifetime') {
      await setDoc(userRef, {
        uid: window.currentUser.uid,
        email: window.currentUser.email,
        isVIP: true,
        vipType: 'lifetime',
        vipExpiresAt: null,
        vipActivatedByCode: code
      }, { merge: true });

      window.isVIP = true;
      window.vipExpiresAt = null;

      await addDoc(collection(db, "payment_history"), {
        uid: window.currentUser.uid,
        email: window.currentUser.email || '',
        method: `โค้ดโปรโมชัน (${code})`,
        amountTHB: 0,
        planLabel: 'VIP ถาวร (ตลอดชีพ)',
        referenceId: `CODE-${code}-${Date.now().toString().slice(-5)}`,
        status: 'paid',
        createdAtMs: Date.now(),
        createdAtIso: new Date().toISOString()
      });

      alert(`ยินดีด้วย! เปิดใช้งานสิทธิ์ VIP ถาวร (ตลอดชีพ) ด้วยโค้ด "${code}" สำเร็จแล้วครับ`);
    } else {
      const baseTime = (window.vipExpiresAt && window.vipExpiresAt > Date.now()) ? window.vipExpiresAt : Date.now();
      const newExpiresAt = baseTime + (grantDays * 24 * 60 * 60 * 1000);

      await setDoc(userRef, {
        uid: window.currentUser.uid,
        email: window.currentUser.email,
        isVIP: false,
        vipType: 'temp',
        vipExpiresAt: newExpiresAt,
        vipActivatedByCode: code
      }, { merge: true });

      window.isVIP = false;
      window.vipExpiresAt = newExpiresAt;

      await addDoc(collection(db, "payment_history"), {
        uid: window.currentUser.uid,
        email: window.currentUser.email || '',
        method: `โค้ดโปรโมชัน (${code})`,
        amountTHB: 0,
        planLabel: `VIP ชั่วคราว (${grantDays} วัน)`,
        referenceId: `CODE-${code}-${Date.now().toString().slice(-5)}`,
        status: 'paid',
        createdAtMs: Date.now(),
        createdAtIso: new Date().toISOString()
      });

      alert(`ยินดีด้วย! เปิดใช้งานสิทธิ์ VIP ชั่วคราว (${grantDays} วัน) ด้วยโค้ด "${code}" สำเร็จแล้วครับ`);
    }

    input.value = '';
    if (typeof window.updateVipUI === 'function') window.updateVipUI();
    window.closeModal('vipModal');
    if (typeof confetti === 'function') confetti({ particleCount: 120, spread: 80 });
  } catch (e) {
    console.error("Redeem Code Error:", e);
    alert('ไม่สามารถตรวจสอบโค้ดได้: ' + e.message);
  }
};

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

// 8. ระบบจัดการหลังบ้าน (Admin Panel)
window.loadAdminData = async function() {
  if (typeof window.startAdminChatListener === 'function') {
    window.startAdminChatListener();
  }

  const usersBody = document.getElementById('adminUsersTableBody');
  const presetsBody = document.getElementById('adminPresetsTableBody');
  const codesBody = document.getElementById('adminCodesTableBody');
  const commBody = document.getElementById('adminCommunityTableBody');

  if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">กำลังโหลดรายชื่อผู้ใช้...</td></tr>`;
  if (presetsBody) presetsBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">กำลังโหลดชุดรายการ...</td></tr>`;
  if (codesBody) codesBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">กำลังโหลดโค้ด VIP...</td></tr>`;
  if (commBody) commBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">กำลังโหลดคลังสาธารณะ...</td></tr>`;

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
        const labelType = u.vipType === 'trial' ? 'VIP ทดลอง' : 'VIP ชั่วคราว';
        roleBadge = `<span style="color:#2563eb; font-weight:bold;">⏳ ${labelType}</span><br><span style="font-size:11px; color:#3b82f6;">เหลือ ${leftStr} (หมด ${expDateStr})</span>`;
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

    const commSnap = await getDocs(collection(db, "community_posts"));
    const totalCommEl = document.getElementById('totalCommPostsCount');
    if (totalCommEl) totalCommEl.innerText = commSnap.size;
    let commRows = '';
    commSnap.forEach(cDoc => {
      const cp = cDoc.data();
      commRows += `
        <tr>
          <td><b>${cp.title || '-'}</b><br><span style="font-size:11px; color:#64748b;">โดย ${cp.authorName || cp.authorEmail || '-'}</span></td>
          <td>${cp.permission === 'locked' ? '🔒 ห้ามแก้ไข' : '✏️ แก้ไขได้'}</td>
          <td>♥ ${cp.likesCount || 0} | 🎮 ${cp.playsCount || 0}</td>
          <td>
            <button class="small-btn" style="background:#fee2e2; color:#dc2626;" onclick="deleteCommunityPostAdmin('${cDoc.id}')">ลบโพสต์</button>
          </td>
        </tr>
      `;
    });
    if (commBody) commBody.innerHTML = commRows || `<tr><td colspan="4" style="text-align:center;">ยังไม่มีกิจกรรมสาธารณะ</td></tr>`;
  } catch (e) {
    console.error("Admin Load Error:", e);
    if (usersBody) usersBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#dc2626;">โหลดข้อมูลไม่สำเร็จ: ${e.message}</td></tr>`;
  }
};

window.deleteCommunityPostAdmin = async function(postId) {
  if (!confirm('ต้องการลบชุดกิจกรรมนี้ออกจากคลังสาธารณะใช่หรือไม่?')) return;
  try {
    await deleteDoc(doc(db, "community_posts", postId));
    await window.loadAdminData();
  } catch (e) {
    alert('ลบไม่สำเร็จ: ' + e.message);
  }
};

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

    await setDoc(doc(db, "users", uid), updateData, { merge: true });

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

  const grantType = typeInp.value;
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