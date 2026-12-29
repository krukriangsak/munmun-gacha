(function() {
  // สร้าง HTML โครงสร้างกล่องแจ้งเตือนพาสเทลครั้งเดียว
  const overlay = document.createElement('div');
  overlay.id = 'munCustomDialogOverlay';
  overlay.className = 'mun-dialog-overlay';
  overlay.innerHTML = `
    <div class="mun-dialog-card" id="munDialogCard">
      <div class="mun-dialog-icon type-info" id="munDialogIcon">✨</div>
      <h3 class="mun-dialog-title" id="munDialogTitle">แจ้งเตือนจาก MunMun Gacha</h3>
      <p class="mun-dialog-msg" id="munDialogMsg"></p>
      <div class="mun-dialog-actions" id="munDialogActions">
        <button type="button" class="mun-dialog-btn mun-btn-primary" id="munDialogOkBtn">ตกลง</button>
      </div>
    </div>
  `;

  function mountDialog() {
    if (!document.getElementById('munCustomDialogOverlay') && document.body) {
      document.body.appendChild(overlay);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDialog);
  } else {
    mountDialog();
  }

  const alertQueue = [];
  let isDialogOpen = false;

  // วิเคราะห์ประเภทข้อความอัตโนมัติเพื่อให้ไอคอนและสีตรงอารมณ์
  function classifyMessage(text) {
    const str = String(text || '');
    if (str.includes('VIP') || str.includes('มงกุฎ') || str.includes('ทดลองใช้')) {
      return {
        type: 'type-vip',
        icon: '👑',
        title: 'สิทธิพิเศษสมาชิก VIP',
        btnClass: 'mun-btn-vip'
      };
    }
    if (str.includes('สำเร็จ') || str.includes('เรียบร้อย') || str.includes('ยินดีด้วย') || str.includes('คัดลอก')) {
      return {
        type: 'type-success',
        icon: '🎉',
        title: 'ดำเนินการสำเร็จ!',
        btnClass: 'mun-btn-success'
      };
    }
    if (str.includes('ไม่สำเร็จ') || str.includes('ไม่ถูกต้อง') || str.includes('ไม่พบ') || str.includes('กรุณา') || str.includes('หมดเขต') || str.includes('ผิดพลาด')) {
      return {
        type: 'type-warn',
        icon: '⚠️',
        title: 'แจ้งเตือนข้อมูล',
        btnClass: 'mun-btn-primary'
      };
    }
    return {
      type: 'type-info',
      icon: '💬',
      title: 'MunMun Gacha แจ้งเตือน',
      btnClass: 'mun-btn-primary'
    };
  }

  function showNextAlert() {
    if (isDialogOpen || alertQueue.length === 0) return;
    mountDialog();

    const msg = alertQueue.shift();
    isDialogOpen = true;

    const meta = classifyMessage(msg);
    const iconEl = document.getElementById('munDialogIcon');
    const titleEl = document.getElementById('munDialogTitle');
    const msgEl = document.getElementById('munDialogMsg');
    const actionsEl = document.getElementById('munDialogActions');

    iconEl.className = `mun-dialog-icon ${meta.type}`;
    iconEl.textContent = meta.icon;
    titleEl.textContent = meta.title;
    msgEl.textContent = msg;

    actionsEl.innerHTML = `<button type="button" class="mun-dialog-btn ${meta.btnClass}" id="munDialogOkBtn">ตกลง</button>`;
    overlay.classList.add('show');

    const okBtn = document.getElementById('munDialogOkBtn');
    okBtn.focus();

    const closeHandler = () => {
      overlay.classList.remove('show');
      isDialogOpen = false;
      document.removeEventListener('keydown', keyHandler);
      setTimeout(showNextAlert, 120);
    };

    const keyHandler = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        closeHandler();
      }
    };

    okBtn.onclick = closeHandler;
    overlay.onclick = (e) => {
      if (e.target === overlay) closeHandler();
    };
    document.addEventListener('keydown', keyHandler);
  }

  // แทนที่ window.alert เดิมของเบราว์เซอร์ทั้งหมดทันที
  window.alert = function(message) {
    alertQueue.push(String(message ?? ''));
    showNextAlert();
  };

  // สร้างฟังก์ชันยืนยันแบบสวยงาม (เผื่อเรียกใช้แบบ Promise: await munConfirm('...'))
  window.munConfirm = function(message, title = 'ยืนยันการทำรายการ') {
    return new Promise((resolve) => {
      mountDialog();
      const iconEl = document.getElementById('munDialogIcon');
      const titleEl = document.getElementById('munDialogTitle');
      const msgEl = document.getElementById('munDialogMsg');
      const actionsEl = document.getElementById('munDialogActions');

      iconEl.className = 'mun-dialog-icon type-warn';
      iconEl.textContent = '🤔';
      titleEl.textContent = title;
      msgEl.textContent = String(message ?? '');

      actionsEl.innerHTML = `
        <button type="button" class="mun-dialog-btn mun-btn-cancel" id="munConfirmCancelBtn">ยกเลิก</button>
        <button type="button" class="mun-dialog-btn mun-btn-primary" id="munConfirmYesBtn">ยืนยัน</button>
      `;
      overlay.classList.add('show');

      const finish = (result) => {
        overlay.classList.remove('show');
        resolve(result);
      };

      document.getElementById('munConfirmCancelBtn').onclick = () => finish(false);
      document.getElementById('munConfirmYesBtn').onclick = () => finish(true);
    });
  };
})();