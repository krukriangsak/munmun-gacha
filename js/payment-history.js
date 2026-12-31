import { getApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getFirestore, collection, query, where, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const app = getApp();
const db = getFirestore(app);
let unsubscribeHistory = null;
let currentListeningUid = null;

function injectPaymentHistoryBox() {
  const vipModal = document.getElementById('vipModal');
  if (!vipModal || document.getElementById('munPaymentHistorySection')) return;

  const modalCard = vipModal.querySelector('.modal-card');
  if (!modalCard) return;

  const section = document.createElement('div');
  section.id = 'munPaymentHistorySection';
  section.style.cssText = `
    font-family: 'Mali', cursive;
    background: #f8fafc;
    border: 1.5px solid #cbd5e1;
    border-radius: 16px;
    padding: 12px;
    margin: 12px 0 10px;
    text-align: left;
  `;

  section.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
      <span style="font-size: 13px; font-weight: 700; color: #1e293b;">🧾 ประวัติการชำระเงิน / หลักฐานรับสิทธิ์ VIP</span>
      <button type="button" id="munAskAdminBillingBtn" style="
        font-family: 'Mali', cursive;
        font-size: 11px;
        font-weight: 700;
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
        border-radius: 999px;
        padding: 3px 9px;
        cursor: pointer;
      ">💬 แจ้งปัญหาการชำระเงิน</button>
    </div>
    <div id="munPaymentHistoryList" style="max-height: 150px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;">
      <div style="font-size: 12px; color: #64748b; text-align: center; padding: 10px;">
        เข้าสู่ระบบ Google เพื่อดูประวัติการชำระเงินของคุณ
      </div>
    </div>
  `;

  // วางไว้ก่อนปุ่ม "ไว้คราวหลัง"
  const closeBtn = Array.from(modalCard.querySelectorAll('button')).find((b) =>
    b.textContent.includes('ไว้คราวหลัง')
  );
  if (closeBtn) {
    modalCard.insertBefore(section, closeBtn);
  } else {
    modalCard.appendChild(section);
  }

  document.getElementById('munAskAdminBillingBtn').onclick = () => {
    if (typeof window.closeModal === 'function') window.closeModal('vipModal');
    if (typeof window.openSupportChatModal === 'function') window.openSupportChatModal();
  };
}

function renderHistoryItems(items) {
  const listEl = document.getElementById('munPaymentHistoryList');
  if (!listEl) return;

  if (!window.currentUser) {
    listEl.innerHTML = `<div style="font-size: 12px; color: #64748b; text-align: center; padding: 10px;">กรุณาเข้าสู่ระบบ Google เพื่อดูประวัติการชำระเงิน</div>`;
    return;
  }

  if (!items || items.length === 0) {
    listEl.innerHTML = `<div style="font-size: 12px; color: #94a3b8; text-align: center; padding: 10px;">ยังไม่มีประวัติการชำระเงินหรือการใช้โค้ดในบัญชีนี้</div>`;
    return;
  }

  // เรียงจากใหม่ไปเก่า
  const sorted = [...items].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  listEl.innerHTML = sorted
    .map((item) => {
      const dateStr = item.createdAtMs
        ? new Date(item.createdAtMs).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
        : '-';
      const amountLabel = item.amountTHB > 0 ? `฿${item.amountTHB}` : 'ฟรี (โค้ด)';
      const shortRef = (item.referenceId || '-').slice(0, 22);
      const proofText = `หลักฐาน VIP MunMun Gacha | บัญชี: ${item.email || window.currentUser.email} | แพ็กเกจ: ${item.planLabel} | ยอด: ${amountLabel} | วันที่: ${dateStr} | Ref: ${item.referenceId}`;

      return `
        <div style="
          background: #ffffff;
          border: 1.5px solid #e2e8f0;
          border-radius: 12px;
          padding: 8px 10px;
          font-size: 11.5px;
        ">
          <div style="display: flex; justify-content: space-between; align-items: center; font-weight: 700; color: #15803d;">
            <span>✅ ${item.planLabel || 'VIP ถาวร'}</span>
            <span>${amountLabel}</span>
          </div>
          <div style="color: #475569; margin-top: 2px;">ช่องทาง: ${item.method || '-'} • ${dateStr}</div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px; gap: 6px;">
            <span style="font-size: 10.5px; color: #94a3b8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Ref: ${shortRef}...</span>
            <button type="button" class="mun-copy-proof-btn" data-proof="${encodeURIComponent(proofText)}" style="
              font-family: 'Mali', cursive;
              font-size: 10.5px;
              font-weight: 700;
              background: #f1f5f9;
              color: #334155;
              border: 1px solid #cbd5e1;
              border-radius: 8px;
              padding: 2px 7px;
              cursor: pointer;
              flex-shrink: 0;
            ">📋 คัดลอกหลักฐาน</button>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('.mun-copy-proof-btn').forEach((btn) => {
    btn.onclick = () => {
      const text = decodeURIComponent(btn.dataset.proof);
      navigator.clipboard.writeText(text);
      alert('คัดลอกหลักฐานการชำระเงินเรียบร้อยแล้ว! สามารถนำไปวางส่งให้แอดมินในแชทได้ทันทีครับ');
    };
  });
}

function watchUserPaymentHistory() {
  const uid = window.currentUser ? window.currentUser.uid : null;
  if (uid === currentListeningUid) return;
  currentListeningUid = uid;

  if (unsubscribeHistory) {
    unsubscribeHistory();
    unsubscribeHistory = null;
  }

  if (!uid) {
    renderHistoryItems([]);
    return;
  }

  const q = query(collection(db, 'payment_history'), where('uid', '==', uid));
  unsubscribeHistory = onSnapshot(
    q,
    (snap) => {
      const records = [];
      snap.forEach((d) => records.push({ id: d.id, ...d.data() }));
      renderHistoryItems(records);
    },
    (err) => {
      console.error('Payment History Error:', err);
    }
  );
}

const init = () => {
  injectPaymentHistoryBox();
  setInterval(watchUserPaymentHistory, 1200);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}