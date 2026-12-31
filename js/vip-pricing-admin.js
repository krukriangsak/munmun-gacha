import { getApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getFirestore, doc, onSnapshot, setDoc } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const app = getApp();
const db = getFirestore(app);
const pricingRef = doc(db, 'settings', 'vip_pricing');

let currentPricing = {
  isPromo: true,
  originalPrice: 99,
  salePrice: 49,
  promoBadge: '🔥 โปรเปิดตัว ลด 50% จ่ายครั้งเดียวใช้ตลอดชีพ!',
};

window.munVipPricing = currentPricing;

// 1. ฟังการเปลี่ยนแปลงราคาแบบ Real-time จาก Firestore
onSnapshot(pricingRef, (snap) => {
  if (snap.exists()) {
    currentPricing = { ...currentPricing, ...snap.data() };
    window.munVipPricing = currentPricing;
  }
  applyPricingToUpgradeModal();
  syncAdminPricingForm();
}, (err) => {
  console.error('Pricing Snapshot Error:', err);
});

// 2. เชื่อมต่อปุ่มชำระเงิน VIP ให้ยิงไปสร้าง Checkout Session ตามราคาที่ตั้งไว้
window.checkoutVIP = async function () {
  if (!window.currentUser) {
    alert('กรุณากด "เข้าสู่ระบบ Google" ด้านบนก่อนอัปเกรด VIP นะครับ เพื่อให้ระบบผูกสิทธิ์ VIP กับบัญชีของคุณตลอดชีพ');
    if (typeof window.handleLoginClick === 'function') window.handleLoginClick();
    return;
  }

  const modal = document.getElementById('vipModal');
  const checkoutBtn = modal
    ? Array.from(modal.querySelectorAll('button')).find((b) =>
        (b.getAttribute('onclick') || '').includes('checkoutVIP')
      )
    : null;

  const originalHtml = checkoutBtn ? checkoutBtn.innerHTML : '';
  if (checkoutBtn) {
    checkoutBtn.disabled = true;
    checkoutBtn.innerHTML = '⏳ กำลังเปิดหน้าชำระเงิน Stripe...';
  }

  try {
    const res = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: window.currentUser.uid,
        email: window.currentUser.email || '',
        returnUrl: window.location.origin + window.location.pathname,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'ไม่สามารถสร้างลิงก์ชำระเงินได้');
    }
    window.location.href = data.url;
  } catch (err) {
    console.error('Checkout Error:', err);
    alert('เปิดหน้าชำระเงินไม่สำเร็จ: ' + err.message);
    if (checkoutBtn) {
      checkoutBtn.disabled = false;
      checkoutBtn.innerHTML = originalHtml;
    }
  }
};

// 3. อัปเดตป้ายราคาและปุ่มชำระเงินในหน้าต่างอัปเกรด VIP (#vipModal)
function applyPricingToUpgradeModal() {
  const modal = document.getElementById('vipModal');
  if (!modal) return;

  const checkoutBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
    (b.getAttribute('onclick') || '').includes('checkoutVIP') ||
    /อัปเกรดถาวร|ชำระเงินอัปเกรด/i.test(b.textContent)
  );
  if (!checkoutBtn) return;

  let banner = document.getElementById('munDynamicPriceBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'munDynamicPriceBanner';
    banner.style.cssText = `
      font-family: 'Mali', cursive;
      background: linear-gradient(135deg, #fffbeb, #fef3c7);
      border: 2.5px dashed #f59e0b;
      border-radius: 18px;
      padding: 12px 14px;
      margin: 12px 0;
      text-align: center;
      box-shadow: 0 6px 16px rgba(245, 158, 11, 0.12);
    `;
    checkoutBtn.parentElement.insertBefore(banner, checkoutBtn);
  }

  const sale = Number(currentPricing.salePrice) || 49;
  const orig = Number(currentPricing.originalPrice) || 99;
  const showDiscount = currentPricing.isPromo && orig > sale;
  const discountPct = showDiscount ? Math.round(((orig - sale) / orig) * 100) : 0;

  banner.innerHTML = `
    ${
      currentPricing.isPromo && currentPricing.promoBadge
        ? `<div style="
            display: inline-block;
            background: linear-gradient(135deg, #ef4444, #f97316);
            color: #fff;
            font-size: 11.5px;
            font-weight: 700;
            padding: 3px 11px;
            border-radius: 999px;
            margin-bottom: 6px;
            box-shadow: 0 2px 6px rgba(239, 68, 68, 0.3);
          ">${currentPricing.promoBadge}</div>`
        : ''
    }
    <div style="display: flex; align-items: baseline; justify-content: center; gap: 8px;">
      ${
        showDiscount
          ? `<span style="font-size: 16px; color: #94a3b8; text-decoration: line-through; font-weight: 700;">฿${orig}</span>`
          : ''
      }
      <span style="font-size: 30px; font-weight: 800; color: #d97706; line-height: 1.1;">฿${sale}</span>
      <span style="font-size: 13px; font-weight: 700; color: #78350f;">/ ตลอดชีพ</span>
      ${
        showDiscount
          ? `<span style="background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 8px;">ประหยัด ${discountPct}%</span>`
          : ''
      }
    </div>
  `;

  checkoutBtn.innerHTML = `<i data-lucide="credit-card" class="icon-sm"></i> อัปเกรดถาวร ${sale} บาท (ตลอดชีพ)`;
  if (window.lucide) window.lucide.createIcons();
}

// 4. แทรกแท็บ "🏷️ ตั้งค่าราคา VIP" เข้าไปในหน้า Admin Panel (#adminDashboardContent)
function injectAdminPricingTab() {
  const dashboard = document.getElementById('adminDashboardContent');
  if (!dashboard || document.getElementById('tabPricingBtn')) return;

  const tabBar = dashboard.querySelector('.admin-tabs');
  if (!tabBar) return;

  // สร้างปุ่มแท็บใหม่แทรกก่อนปุ่ม "รีเฟรช"
  const pricingTabBtn = document.createElement('button');
  pricingTabBtn.type = 'button';
  pricingTabBtn.id = 'tabPricingBtn';
  pricingTabBtn.className = 'admin-tab-btn';
  pricingTabBtn.textContent = '🏷️ ตั้งค่าราคา VIP';

  const refreshBtn = tabBar.querySelector('button[onclick*="loadAdminData"]');
  if (refreshBtn) {
    tabBar.insertBefore(pricingTabBtn, refreshBtn);
  } else {
    tabBar.appendChild(pricingTabBtn);
  }

  // สร้าง Section เนื้อหาตั้งค่าราคา
  const pricingSection = document.createElement('div');
  pricingSection.id = 'adminPricingSection';
  pricingSection.style.display = 'none';
  pricingSection.innerHTML = `
    <div style="
      font-family: 'Mali', cursive;
      background: #f8fafc;
      border: 2px solid #e2e8f0;
      border-radius: 18px;
      padding: 16px;
      text-align: left;
    ">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 14px;">
        <h4 style="margin: 0; font-size: 15.5px; color: #1e293b;">🏷️ ตั้งค่าราคา & โปรโมชัน VIP (ดึงเข้า Stripe อัตโนมัติ)</h4>
        <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 700; color: #d97706; cursor: pointer; background: #fef3c7; padding: 5px 12px; border-radius: 999px;">
          <input type="checkbox" id="adminPricingPromoToggle" checked>
          เปิดโหมดป้ายลดราคา (ขีดฆ่าราคาเต็ม)
        </label>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 12px;">
        <div>
          <label style="display: block; font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">ราคาเต็มสำหรับขีดฆ่า (บาท)</label>
          <input type="number" id="adminOrigPriceInput" min="20" max="9999" value="99" style="width: 100%; padding: 8px 12px; border-radius: 12px; border: 2px solid #cbd5e1; font-family: 'Mali', cursive; font-size: 15px; font-weight: 700;">
        </div>
        <div>
          <label style="display: block; font-size: 12px; font-weight: 700; color: #15803d; margin-bottom: 4px;">ราคาขายจริงที่เรียกเก็บ Stripe (บาท) *</label>
          <input type="number" id="adminSalePriceInput" min="20" max="9999" value="49" style="width: 100%; padding: 8px 12px; border-radius: 12px; border: 2px solid #22c55e; font-family: 'Mali', cursive; font-size: 15px; font-weight: 800; color: #15803d;">
        </div>
      </div>

      <div style="margin-bottom: 14px;">
        <label style="display: block; font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">ข้อความป้ายแบนเนอร์โปรโมชัน</label>
        <input type="text" id="adminPromoBadgeInput" placeholder="เช่น 🔥 โปรเปิดตัว ลด 50% จ่ายครั้งเดียวใช้ตลอดชีพ!" style="width: 100%; padding: 8px 12px; border-radius: 12px; border: 2px solid #cbd5e1; font-family: 'Mali', cursive; font-size: 13px;">
        <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px;">
          <button type="button" class="mun-quick-price" data-orig="99" data-sale="49" data-promo="true" data-badge="🔥 โปรเปิดตัว ลด 50% จ่ายครั้งเดียวใช้ตลอดชีพ!">โปร 49฿ (ลดจาก 99฿)</button>
          <button type="button" class="mun-quick-price" data-orig="99" data-sale="59" data-promo="true" data-badge="🎉 โปรเปิดเทอม ประหยัด 40% ตลอดชีพ!">โปร 59฿ (ลดจาก 99฿)</button>
          <button type="button" class="mun-quick-price" data-orig="99" data-sale="99" data-promo="false" data-badge="">ราคาปกติ 99฿</button>
        </div>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
        <span style="font-size: 11.5px; color: #64748b;">* ขั้นต่ำ 20 บาทตามข้อกำหนดของ Stripe ประเทศไทย</span>
        <button type="button" id="adminSavePricingBtn" style="
          font-family: 'Mali', cursive;
          background: linear-gradient(135deg, #22c55e, #16a34a);
          color: #fff;
          border: none;
          border-radius: 14px;
          padding: 9px 18px;
          font-size: 13.5px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 4px 0 #15803d;
        ">💾 บันทึกราคาและอัปเดตทันที</button>
      </div>
    </div>
  `;
  dashboard.appendChild(pricingSection);

  // ปุ่มทางลัดตั้งราคา
  pricingSection.querySelectorAll('.mun-quick-price').forEach((btn) => {
    btn.style.cssText = `
      font-family: 'Mali', cursive; font-size: 11.5px; padding: 4px 10px;
      border-radius: 999px; border: 1.5px solid #cbd5e1; background: #fff;
      cursor: pointer; color: #334155; font-weight: 600;
    `;
    btn.onclick = () => {
      document.getElementById('adminOrigPriceInput').value = btn.dataset.orig;
      document.getElementById('adminSalePriceInput').value = btn.dataset.sale;
      document.getElementById('adminPricingPromoToggle').checked = btn.dataset.promo === 'true';
      document.getElementById('adminPromoBadgeInput').value = btn.dataset.badge;
    };
  });

  // ครอบฟังก์ชัน switchAdminTab เดิมให้รองรับแท็บ pricing ด้วย
  const origSwitchAdminTab = window.switchAdminTab;
  window.switchAdminTab = function (tabName) {
    if (typeof origSwitchAdminTab === 'function') {
      origSwitchAdminTab(tabName);
    }
    const pSec = document.getElementById('adminPricingSection');
    const pBtn = document.getElementById('tabPricingBtn');
    if (tabName === 'pricing') {
      if (pSec) pSec.style.display = 'block';
      if (pBtn) pBtn.classList.add('active');
      syncAdminPricingForm();
    } else {
      if (pSec) pSec.style.display = 'none';
      if (pBtn) pBtn.classList.remove('active');
    }
  };

  pricingTabBtn.onclick = () => window.switchAdminTab('pricing');

  // ปุ่มบันทึกราคาลง Firestore
  document.getElementById('adminSavePricingBtn').onclick = async () => {
    const orig = Math.max(20, parseInt(document.getElementById('adminOrigPriceInput').value, 10) || 99);
    const sale = Math.max(20, parseInt(document.getElementById('adminSalePriceInput').value, 10) || 49);
    const isPromo = document.getElementById('adminPricingPromoToggle').checked;
    const promoBadge = document.getElementById('adminPromoBadgeInput').value.trim();

    const saveBtn = document.getElementById('adminSavePricingBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ กำลังบันทึก...';

    try {
      await setDoc(pricingRef, {
        originalPrice: orig,
        salePrice: sale,
        isPromo,
        promoBadge,
        updatedAt: new Date().toISOString(),
      });
      alert(`บันทึกราคา VIP ใหม่ (${sale} บาท) เรียบร้อยแล้ว! ระบบหน้าเว็บและ Stripe อัปเดตทันทีครับ`);
    } catch (err) {
      alert('บันทึกไม่สำเร็จ: ' + err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 บันทึกราคาและอัปเดตทันที';
    }
  };

  syncAdminPricingForm();
}

function syncAdminPricingForm() {
  const origEl = document.getElementById('adminOrigPriceInput');
  if (!origEl) return;
  origEl.value = currentPricing.originalPrice ?? 99;
  document.getElementById('adminSalePriceInput').value = currentPricing.salePrice ?? 49;
  document.getElementById('adminPricingPromoToggle').checked = Boolean(currentPricing.isPromo);
  document.getElementById('adminPromoBadgeInput').value = currentPricing.promoBadge || '';
}

const init = () => {
  applyPricingToUpgradeModal();
  injectAdminPricingTab();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
// 5. ตรวจสอบและอัปเกรดสิทธิ์ VIP อัตโนมัติทันทีเมื่อชำระเงินเสร็จและเด้งกลับหน้าเว็บ
(async function checkStripeReturn() {
  const params = new URLSearchParams(window.location.search);
  const paymentStatus = params.get('payment');
  const sessionId = params.get('session_id');

  if (paymentStatus === 'success' && sessionId) {
    try {
      const res = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json();

      // ล้างพารามิเตอร์ออกจาก URL
      window.history.replaceState({}, document.title, window.location.pathname);

      if (data.verified) {
        alert('🎉 ชำระเงินสำเร็จ! อัปเกรดบัญชีเป็นสมาชิก VIP ถาวรเรียบร้อยแล้วครับ');
        setTimeout(() => window.location.reload(), 1200);
      }
    } catch (err) {
      console.error('Auto Verify Error:', err);
    }
  }
})();