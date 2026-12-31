import { getApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getFirestore, collection, getDocs } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const app = getApp();
const db = getFirestore(app);

// ==========================================
// 1. ระบบสถานะล็อกอินแอดมิน & คูลดาวน์ป้องกันเดารหัส
// ==========================================
const ATTEMPT_KEY = 'mun_admin_fail_count';
const LOCK_UNTIL_KEY = 'mun_admin_lock_until';
let lockCountdownTimer = null;
let adminSessionLocked = true; // บังคับให้เริ่มจากสถานะล็อกเสมอ

function forceShowAdminLoginScreen() {
  const loginBox = document.getElementById('adminLoginBox');
  const dashboard = document.getElementById('adminDashboardContent');
  const passInput = document.getElementById('adminPassInput');

  if (passInput) passInput.value = '';
  if (dashboard) dashboard.style.setProperty('display', 'none', 'important');
  if (loginBox) loginBox.style.setProperty('display', 'block', 'important');
}

function showAdminDashboardScreen() {
  const loginBox = document.getElementById('adminLoginBox');
  const dashboard = document.getElementById('adminDashboardContent');

  if (loginBox) loginBox.style.setProperty('display', 'none', 'important');
  if (dashboard) dashboard.style.setProperty('display', 'block', 'important');
}

function setupAdminSecurity() {
  const loginBox = document.getElementById('adminLoginBox');
  const passInput = document.getElementById('adminPassInput');
  if (!loginBox || !passInput || loginBox.dataset.securityReady === '1') return;
  loginBox.dataset.securityReady = '1';

  const submitBtn = Array.from(loginBox.querySelectorAll('button')).find((b) =>
    (b.getAttribute('onclick') || '').includes('verifyAdminPassword') || /เข้าสู่ระบบ|ยืนยัน/i.test(b.textContent)
  );
  if (!submitBtn) return;

  const warnBanner = document.createElement('div');
  warnBanner.id = 'munAdminCooldownBanner';
  warnBanner.style.cssText = `
    display: none;
    font-family: 'Mali', cursive;
    background: #fee2e2;
    border: 1.5px solid #fca5a5;
    color: #b91c1c;
    font-size: 12.5px;
    font-weight: 700;
    padding: 8px 12px;
    border-radius: 12px;
    margin-top: 10px;
    text-align: center;
  `;
  submitBtn.parentElement.appendChild(warnBanner);

  function updateCooldownUI() {
    const lockUntil = parseInt(localStorage.getItem(LOCK_UNTIL_KEY) || '0', 10);
    const now = Date.now();

    if (lockUntil > now) {
      const remainSec = Math.ceil((lockUntil - now) / 1000);
      passInput.disabled = true;
      submitBtn.disabled = true;
      submitBtn.style.opacity = '0.55';
      submitBtn.style.cursor = 'not-allowed';
      warnBanner.style.display = 'block';
      warnBanner.textContent = `🔒 ใส่รหัสผ่านผิดเกินกำหนด กรุณารออีก ${remainSec} วินาที`;
      return true;
    } else {
      if (lockUntil > 0) {
        localStorage.removeItem(LOCK_UNTIL_KEY);
      }
      passInput.disabled = false;
      submitBtn.disabled = false;
      submitBtn.style.opacity = '';
      submitBtn.style.cursor = 'pointer';
      warnBanner.style.display = 'none';
      if (lockCountdownTimer) {
        clearInterval(lockCountdownTimer);
        lockCountdownTimer = null;
      }
      return false;
    }
  }

  function startCooldownWatcher() {
    if (lockCountdownTimer) clearInterval(lockCountdownTimer);
    if (updateCooldownUI()) {
      lockCountdownTimer = setInterval(updateCooldownUI, 500);
    }
  }

  // ครอบฟังก์ชันเปิดหน้าต่าง Admin Modal: ถ้ากดออกจากระบบไปแล้ว ให้บังคับโชว์ช่องกรอกรหัสผ่านเสมอ
  const origOpenAdminModal = window.openAdminModal;
  window.openAdminModal = function () {
    if (typeof origOpenAdminModal === 'function') {
      origOpenAdminModal();
    }
    if (adminSessionLocked) {
      forceShowAdminLoginScreen();
      startCooldownWatcher();
    }
  };

  // ครอบฟังก์ชันตรวจสอบรหัสผ่านแอดมิน
  const origVerify = window.verifyAdminPassword;
  window.verifyAdminPassword = function () {
    if (updateCooldownUI()) return;

    const dashboard = document.getElementById('adminDashboardContent');
    // ล้างค่า inline display เดิมก่อนให้ฟังก์ชันหลักทำงาน
    if (dashboard) dashboard.style.display = 'none';

    if (typeof origVerify === 'function') {
      origVerify();
    }

    // เช็กว่าฟังก์ชันหลักสั่งเปิด dashboard หรือไม่
    const isUnlocked = dashboard && dashboard.style.display !== 'none';
    if (isUnlocked) {
      adminSessionLocked = false;
      showAdminDashboardScreen();
      localStorage.removeItem(ATTEMPT_KEY);
      localStorage.removeItem(LOCK_UNTIL_KEY);
      warnBanner.style.display = 'none';
    } else {
      adminSessionLocked = true;
      forceShowAdminLoginScreen();
      const fails = parseInt(localStorage.getItem(ATTEMPT_KEY) || '0', 10) + 1;
      localStorage.setItem(ATTEMPT_KEY, String(fails));

      if (fails >= 3) {
        const multiplier = Math.min(6, Math.pow(2, fails - 3));
        const lockSec = 30 * multiplier;
        localStorage.setItem(LOCK_UNTIL_KEY, String(Date.now() + lockSec * 1000));
        startCooldownWatcher();
      } else {
        warnBanner.style.display = 'block';
        warnBanner.textContent = `⚠️ รหัสผ่านไม่ถูกต้อง (เหลือโอกาสอีก ${3 - fails} ครั้งก่อนติดคูลดาวน์)`;
      }
    }
  };

  startCooldownWatcher();
}

// ==========================================
// 2. ปุ่มออกจากระบบแอดมิน (ล็อกสถานะทันที 100%)
// ==========================================
function injectAdminLogoutButton() {
  const adminModal = document.getElementById('adminModal');
  if (!adminModal || document.getElementById('munAdminLogoutBtn')) return;

  const closeBtn = Array.from(adminModal.querySelectorAll('button')).find((b) =>
    b.textContent.includes('ปิดหน้าต่าง')
  );
  if (!closeBtn || !closeBtn.parentElement) return;

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.id = 'munAdminLogoutBtn';
  logoutBtn.textContent = '🚪 ออกจากระบบแอดมิน';
  logoutBtn.style.cssText = `
    font-family: 'Mali', cursive;
    font-size: 12.5px;
    font-weight: 700;
    background: #fee2e2;
    color: #dc2626;
    border: 1.5px solid #fca5a5;
    border-radius: 999px;
    padding: 6px 12px;
    cursor: pointer;
    margin-right: 6px;
  `;

  logoutBtn.onclick = () => {
    // ตั้งค่าสถานะล็อกเป็น true และล้าง Storage ทั้งหมด
    adminSessionLocked = true;
    window.isAdminAuthenticated = false;
    window.isAdminLoggedIn = false;
    sessionStorage.clear();
    localStorage.removeItem('mun_admin_auth');
    localStorage.removeItem('isAdmin');

    // บังคับสลับหน้าจอกลับไปเป็นช่องกรอกรหัสผ่านทันที
    forceShowAdminLoginScreen();

    if (typeof window.closeModal === 'function') {
      window.closeModal('adminModal');
    }
    alert('ออกจากระบบจัดการหลังบ้าน (Admin) เรียบร้อยแล้วครับ');
  };

  closeBtn.parentElement.insertBefore(logoutBtn, closeBtn);
}

// ==========================================
// 3. แท็บตรวจสอบประวัติการชำระเงินทั้งหมดใน Admin Panel
// ==========================================
let cachedPayments = [];

function injectAdminPaymentAuditTab() {
  const dashboard = document.getElementById('adminDashboardContent');
  if (!dashboard || document.getElementById('tabPaymentAuditBtn')) return;

  const tabBar = dashboard.querySelector('.admin-tabs');
  if (!tabBar) return;

  const auditTabBtn = document.createElement('button');
  auditTabBtn.type = 'button';
  auditTabBtn.id = 'tabPaymentAuditBtn';
  auditTabBtn.className = 'admin-tab-btn';
  auditTabBtn.textContent = '💳 ประวัติชำระเงิน';

  const refreshBtn = tabBar.querySelector('button[onclick*="loadAdminData"]');
  if (refreshBtn) {
    tabBar.insertBefore(auditTabBtn, refreshBtn);
  } else {
    tabBar.appendChild(auditTabBtn);
  }

  const auditSection = document.createElement('div');
  auditSection.id = 'adminPaymentAuditSection';
  auditSection.style.display = 'none';
  auditSection.innerHTML = `
    <div style="font-family: 'Mali', cursive; text-align: left;">
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 10px; background: #f0fdf4; border: 1.5px solid #bbf7d0; padding: 10px 14px; border-radius: 14px;">
        <div>
          <span style="font-size: 13px; font-weight: 700; color: #166534;">💰 รายได้รวมที่บันทึกในระบบ: </span>
          <span id="adminTotalRevenueText" style="font-size: 16px; font-weight: 800; color: #15803d;">฿0</span>
          <span id="adminTotalTxCount" style="font-size: 12px; color: #475569; margin-left: 6px;">(0 รายการ)</span>
        </div>
        <input type="text" id="adminPaymentSearchInput" placeholder="🔍 ค้นหาอีเมล หรือ เลขอ้างอิง Ref..." style="
          font-family: 'Mali', cursive;
          font-size: 12.5px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1.5px solid #cbd5e1;
          width: 240px;
          max-width: 100%;
        ">
      </div>

      <div class="admin-table-wrap" style="max-height: 320px; overflow-y: auto; border: 1.5px solid #e2e8f0; border-radius: 14px;">
        <table class="admin-table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #f8fafc; font-size: 12px; color: #475569;">
              <th style="padding: 8px 10px; text-align: left;">วัน-เวลา</th>
              <th style="padding: 8px 10px; text-align: left;">อีเมลผู้ใช้</th>
              <th style="padding: 8px 10px; text-align: left;">ช่องทาง / แพ็กเกจ</th>
              <th style="padding: 8px 10px; text-align: right;">ยอดเงิน</th>
              <th style="padding: 8px 10px; text-align: left;">เลขอ้างอิง (Ref / Session ID)</th>
            </tr>
          </thead>
          <tbody id="adminPaymentAuditBody">
            <tr><td colspan="5" style="text-align: center; padding: 16px; color: #94a3b8;">กำลังโหลดประวัติการชำระเงิน...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
  dashboard.appendChild(auditSection);

  document.getElementById('adminPaymentSearchInput').addEventListener('input', (e) => {
    renderAdminPaymentTable(e.target.value.trim().toLowerCase());
  });

  const origSwitch = window.switchAdminTab;
  window.switchAdminTab = function (tabName) {
    if (typeof origSwitch === 'function') origSwitch(tabName);
    const sec = document.getElementById('adminPaymentAuditSection');
    const btn = document.getElementById('tabPaymentAuditBtn');
    if (tabName === 'payments') {
      if (sec) sec.style.display = 'block';
      if (btn) btn.classList.add('active');
      loadAdminPaymentAudit();
    } else {
      if (sec) sec.style.display = 'none';
      if (btn) btn.classList.remove('active');
    }
  };

  auditTabBtn.onclick = () => window.switchAdminTab('payments');
}

async function loadAdminPaymentAudit() {
  const tbody = document.getElementById('adminPaymentAuditBody');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 16px; color: #64748b;">⏳ กำลังดึงข้อมูลหลักฐานการชำระเงิน...</td></tr>`;

  try {
    const snap = await getDocs(collection(db, 'payment_history'));
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    cachedPayments = list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    const totalRevenue = cachedPayments.reduce((sum, item) => sum + (Number(item.amountTHB) || 0), 0);
    const revEl = document.getElementById('adminTotalRevenueText');
    const cntEl = document.getElementById('adminTotalTxCount');
    if (revEl) revEl.textContent = `฿${totalRevenue.toLocaleString()}`;
    if (cntEl) cntEl.textContent = `(${cachedPayments.length} รายการ)`;

    const kw = (document.getElementById('adminPaymentSearchInput')?.value || '').trim().toLowerCase();
    renderAdminPaymentTable(kw);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 16px; color: #dc2626;">โหลดข้อมูลไม่สำเร็จ: ${err.message}</td></tr>`;
  }
}

function renderAdminPaymentTable(keyword = '') {
  const tbody = document.getElementById('adminPaymentAuditBody');
  if (!tbody) return;

  const filtered = cachedPayments.filter((item) => {
    if (!keyword) return true;
    const text = `${item.email || ''} ${item.referenceId || ''} ${item.method || ''}`.toLowerCase();
    return text.includes(keyword);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 16px; color: #94a3b8;">ไม่พบรายการที่ค้นหา</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const dateStr = item.createdAtMs
        ? new Date(item.createdAtMs).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
        : '-';
      const amt = Number(item.amountTHB) || 0;
      const amtBadge =
        amt > 0
          ? `<span style="background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:999px; font-weight:800;">฿${amt}</span>`
          : `<span style="background:#f1f5f9; color:#475569; padding:2px 8px; border-radius:999px; font-weight:700;">โค้ดฟรี</span>`;

      return `
        <tr style="border-top: 1px solid #f1f5f9; font-size: 12px;">
          <td style="padding: 8px 10px; white-space: nowrap;">${dateStr}</td>
          <td style="padding: 8px 10px; font-weight: 700; color: #1e293b;">${item.email || '-'}</td>
          <td style="padding: 8px 10px;">${item.method || '-'}<br><span style="font-size:11px; color:#64748b;">${item.planLabel || ''}</span></td>
          <td style="padding: 8px 10px; text-align: right;">${amtBadge}</td>
          <td style="padding: 8px 10px; font-family: monospace; font-size: 11px; color: #475569;">
            ${item.referenceId || '-'}
          </td>
        </tr>
      `;
    })
    .join('');
}

const init = () => {
  setupAdminSecurity();
  injectAdminLogoutButton();
  injectAdminPaymentAuditTab();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}