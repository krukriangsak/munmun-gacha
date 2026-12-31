(function () {
  let customInterval = null;
  let remainingSeconds = 30;
  let isRunning = false;
  let audioCtx = null;

  // เล่นเสียงติ๊ดเบาๆ ช่วง 5 วิสุดท้าย และเสียงกระดิ่งเมื่อหมดเวลา
  function playTimerBeep(isEnd = false) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (isEnd) {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        osc.frequency.setValueAtTime(1174.66, audioCtx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.65);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.65);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.12);
      }
    } catch (e) {}
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = String(Math.floor(s / 60)).padStart(2, '0');
    const secs = String(s % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function getDisplayEl() {
    return (
      document.getElementById('timerDisplay') ||
      document.getElementById('countdownDisplay') ||
      document.querySelector('.timer-display, .countdown-text')
    );
  }

  function stopCustomTimer() {
    if (customInterval) {
      clearInterval(customInterval);
      customInterval = null;
    }
    isRunning = false;
  }

  function updateDisplay(sec, isFinished = false) {
    const el = getDisplayEl();
    if (!el) return;
    el.textContent = formatTime(sec);
    if (isFinished) {
      el.style.color = '#e11d48';
      el.style.fontWeight = '800';
    } else if (sec <= 5 && isRunning) {
      el.style.color = '#f59e0b';
    } else {
      el.style.color = '';
    }
  }

  function startCustomCountdown(totalSeconds) {
    stopCustomTimer();
    remainingSeconds = Math.max(1, Math.min(3599, parseInt(totalSeconds, 10) || 30));
    localStorage.setItem('munmun_custom_timer_sec', String(remainingSeconds));
    isRunning = true;
    updateDisplay(remainingSeconds, false);

    customInterval = setInterval(() => {
      remainingSeconds -= 1;
      if (remainingSeconds > 0) {
        updateDisplay(remainingSeconds, false);
        if (remainingSeconds <= 5) playTimerBeep(false);
      } else {
        stopCustomTimer();
        updateDisplay(0, true);
        playTimerBeep(true);
      }
    }, 1000);
  }

  // สร้างหน้าต่างตั้งเวลาแบบพาสเทล (เลือก นาที : วินาที หรือกดปุ่มลัด)
  function openTimerSetterModal() {
    let modal = document.getElementById('munCustomTimerModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'munCustomTimerModal';
      modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55);
        backdrop-filter: blur(4px); display: none; align-items: center;
        justify-content: center; z-index: 100000; padding: 16px;
        font-family: 'Mali', cursive;
      `;
      modal.innerHTML = `
        <div style="
          width: 340px; max-width: 94vw; background: #fff;
          border: 3.5px solid var(--border-color, #ffb3d1);
          border-radius: 26px; padding: 20px 18px; text-align: center;
          box-shadow: 0 18px 40px rgba(0,0,0,0.22), 0 5px 0 var(--border-color, #ffb3d1);
        ">
          <div style="font-size: 28px; margin-bottom: 4px;">⏱️</div>
          <h4 style="margin: 0 0 12px; font-size: 17px; color: #1e293b;">ตั้งเวลาถอยหลังเอง</h4>

          <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 14px;">
            <div>
              <input id="munTimerMinInput" type="number" min="0" max="59" value="0" style="
                width: 74px; padding: 8px; font-size: 22px; font-weight: 700;
                text-align: center; border-radius: 14px; border: 2px solid #cbd5e1;
                font-family: 'Mali', cursive; color: #0f172a;
              ">
              <div style="font-size: 11px; color: #64748b; margin-top: 3px;">นาที</div>
            </div>
            <span style="font-size: 24px; font-weight: 700; color: #64748b; margin-bottom: 16px;">:</span>
            <div>
              <input id="munTimerSecInput" type="number" min="0" max="59" value="30" style="
                width: 74px; padding: 8px; font-size: 22px; font-weight: 700;
                text-align: center; border-radius: 14px; border: 2px solid #cbd5e1;
                font-family: 'Mali', cursive; color: #0f172a;
              ">
              <div style="font-size: 11px; color: #64748b; margin-top: 3px;">วินาที</div>
            </div>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-bottom: 16px;">
            <button type="button" class="mun-preset-time" data-sec="10">10 วิ</button>
            <button type="button" class="mun-preset-time" data-sec="15">15 วิ</button>
            <button type="button" class="mun-preset-time" data-sec="45">45 วิ</button>
            <button type="button" class="mun-preset-time" data-sec="120">2 นาที</button>
            <button type="button" class="mun-preset-time" data-sec="180">3 นาที</button>
            <button type="button" class="mun-preset-time" data-sec="300">5 นาที</button>
          </div>

          <div style="display: flex; gap: 8px;">
            <button type="button" id="munTimerCancelBtn" style="
              flex: 1; padding: 9px; border-radius: 14px; border: 2px solid #e2e8f0;
              background: #f8fafc; color: #64748b; font-weight: 700; cursor: pointer;
              font-family: 'Mali', cursive;
            ">ยกเลิก</button>
            <button type="button" id="munTimerStartBtn" style="
              flex: 1.4; padding: 9px; border-radius: 14px; border: none;
              background: linear-gradient(135deg, var(--accent-color, #ff7eb3), var(--accent-dark, #ff5299));
              color: #fff; font-weight: 700; cursor: pointer; font-family: 'Mali', cursive;
              box-shadow: 0 3px 0 var(--accent-dark, #e11d48);
            ">▶ เริ่มจับเวลา</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.querySelectorAll('.mun-preset-time').forEach((btn) => {
        btn.style.cssText = `
          padding: 4px 10px; border-radius: 999px; border: 1.5px solid #e2e8f0;
          background: #f8fafc; color: #334155; font-size: 12px; font-weight: 600;
          cursor: pointer; font-family: 'Mali', cursive;
        `;
        btn.onclick = () => {
          const total = parseInt(btn.dataset.sec, 10);
          document.getElementById('munTimerMinInput').value = Math.floor(total / 60);
          document.getElementById('munTimerSecInput').value = total % 60;
        };
      });

      document.getElementById('munTimerCancelBtn').onclick = () => {
        modal.style.display = 'none';
      };

      modal.onclick = (e) => {
        if (e.target === modal) modal.style.display = 'none';
      };

      document.getElementById('munTimerStartBtn').onclick = () => {
        const mins = Math.max(0, parseInt(document.getElementById('munTimerMinInput').value, 10) || 0);
        const secs = Math.max(0, parseInt(document.getElementById('munTimerSecInput').value, 10) || 0);
        const total = mins * 60 + secs;
        modal.style.display = 'none';
        if (total > 0) {
          // หยุด timer เดิมของระบบ (ถ้ามี) แล้วเริ่มตัวที่ตั้งเอง
          if (typeof window.stopTimer === 'function') window.stopTimer();
          startCustomCountdown(total);
        }
      };
    }

    const saved = parseInt(localStorage.getItem('munmun_custom_timer_sec') || '30', 10);
    document.getElementById('munTimerMinInput').value = Math.floor(saved / 60);
    document.getElementById('munTimerSecInput').value = saved % 60;
    modal.style.display = 'flex';
  }

  // แทรกปุ่ม "⚙️ ตั้งเอง" และทำให้คลิกที่ตัวเลขเวลา 00:30 เพื่อแก้ไขได้ทันที
  function injectCustomTimerControls() {
    const displayEl = getDisplayEl();
    if (!displayEl) return;

    const bar = displayEl.parentElement;
    if (!bar || bar.dataset.customTimerReady === '1') return;
    bar.dataset.customTimerReady = '1';

    // ทำให้ตัวเลข 00:30 คลิกเพื่อตั้งเวลาได้ด้วย
    displayEl.style.cursor = 'pointer';
    displayEl.title = 'คลิกเพื่อตั้งเวลาเอง';
    displayEl.addEventListener('click', openTimerSetterModal);

    // ถ้ากดปุ่มเดิมของระบบ (30 วิ / 1 นาที / หยุด / ตกลง) ให้หยุดตัวนับแบบกำหนดเองด้วย
    bar.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopCustomTimer();
        displayEl.style.color = '';
      });
    });

    const closeModalBtn = document.getElementById('closeResultBtn') || document.querySelector('#resultModal .primary-btn');
    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', stopCustomTimer);
    }

    // สร้างปุ่ม "⚙️ ตั้งเอง" แทรกก่อนปุ่ม "หยุด"
    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.id = 'customTimerTriggerBtn';
    customBtn.textContent = '⚙️ ตั้งเอง';
    customBtn.style.cssText = `
      font-family: 'Mali', cursive;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1.5px solid var(--accent-color, #ff7eb3);
      background: #fff0f6;
      color: var(--accent-dark, #e11d48);
      cursor: pointer;
      white-space: nowrap;
    `;
    customBtn.onclick = openTimerSetterModal;

    const buttons = Array.from(bar.querySelectorAll('button'));
    const stopBtn = buttons.find((b) => b.textContent.includes('หยุด'));
    if (stopBtn) {
      bar.insertBefore(customBtn, stopBtn);
    } else {
      bar.appendChild(customBtn);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectCustomTimerControls);
  } else {
    injectCustomTimerControls();
  }
})();