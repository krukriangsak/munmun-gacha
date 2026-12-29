const canvas = document.getElementById('physicsCanvas');
const ctx = canvas.getContext('2d');
const R = 157;
const CX = 157, CY = 157;

window.balls = [];
window.isAgitating = false;
window.agitateTimer = 0;

class GachaBall {
  constructor(entryObj, index) {
    this.entry = entryObj;
    this.label = typeof entryObj === 'string' ? entryObj : entryObj.label;
    this.weight = typeof entryObj === 'object' ? (entryObj.weight || 1) : 1;
    this.radius = this.weight > 1 ? 26 : 24;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * (R - 45);
    this.x = CX + Math.cos(angle) * dist;
    this.y = CY + Math.sin(angle) * dist;
    this.vx = (Math.random() - 0.5) * 3;
    this.vy = (Math.random() - 0.5) * 3;
    this.color = window.ballColors[index % window.ballColors.length];
    this.angle = (Math.random() - 0.5) * 0.5;
    this.vAngle = 0;
  }

  update() {
    if (window.isAgitating) {
      this.vy -= 0.85 + Math.random() * 0.9;
      this.vx += (Math.random() - 0.5) * 3.8;
      this.vAngle += (Math.random() - 0.5) * 0.15;
    } else {
      this.vy += 0.38;
      this.vx *= 0.985;
      this.vy *= 0.985;
      this.vAngle *= 0.92;
    }

    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.vAngle;

    const dx = this.x - CX;
    const dy = this.y - CY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = R - this.radius - 3;

    if (dist > maxDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      this.x = CX + nx * maxDist;
      this.y = CY + ny * maxDist;

      const dot = this.vx * nx + this.vy * ny;
      const bounce = window.isAgitating ? 0.82 : 0.42;
      this.vx = (this.vx - (1 + bounce) * dot * nx);
      this.vy = (this.vy - (1 + bounce) * dot * ny);
      this.vAngle = this.vx * 0.02;
    }
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    const isMystery = window.vipShowtime && window.vipShowtime.mysteryMode;

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = isMystery ? '#334155' : this.color;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, Math.PI, Math.PI * 2);
    ctx.fillStyle = isMystery ? '#fef08a' : 'rgba(255, 255, 255, 0.92)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-this.radius + 1, 0);
    ctx.lineTo(this.radius - 1, 0);
    ctx.lineWidth = 2;
    ctx.strokeStyle = isMystery ? '#f59e0b' : 'rgba(0,0,0,0.12)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = isMystery ? '#fbbf24' : 'rgba(255,255,255,0.85)';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-7, -10, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fill();

    ctx.fillStyle = isMystery ? '#ffffff' : '#2d3436';
    ctx.font = isMystery ? 'bold 16px "Mali", cursive' : 'bold 10px "Mali", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isMystery) {
      ctx.fillText('?', 0, 7);
    } else {
      let shortText = this.label.replace(/^\[IMG:.*?\]\s*/i, '🖼️ ');
      if (shortText.length > 7) shortText = shortText.substring(0, 6) + '..';
      ctx.fillText(shortText, 0, 7);
    }

    ctx.restore();
  }
}

function resolveCollisions() {
  for (let i = 0; i < window.balls.length; i++) {
    for (let j = i + 1; j < window.balls.length; j++) {
      const b1 = window.balls[i];
      const b2 = window.balls[j];
      const dx = b2.x - b1.x;
      const dy = b2.y - b1.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = b1.radius + b2.radius;

      if (dist < minDist && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.5;

        b1.x -= nx * overlap;
        b1.y -= ny * overlap;
        b2.x += nx * overlap;
        b2.y += ny * overlap;

        const dvx = b2.vx - b1.vx;
        const dvy = b2.vy - b1.vy;
        const dot = dvx * nx + dvy * ny;

        if (dot < 0) {
          const impulse = dot * 0.65;
          b1.vx += impulse * nx;
          b1.vy += impulse * ny;
          b2.vx -= impulse * nx;
          b2.vy -= impulse * ny;
        }
      }
    }
  }
}

function drawGlobeWatermark() {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.055)';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.055)';
  ctx.lineWidth = 2;
  ctx.font = 'bold 22px "Mali", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const wm = window.currentWatermark || 'dots';

  if (wm === 'math') {
    for (let x = 40; x < 280; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x, 284); ctx.stroke();
    }
    for (let y = 40; y < 280; y += 40) {
      ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(284, y); ctx.stroke();
    }
    ctx.fillText('π', 90, 95);
    ctx.fillText('∑', 225, 110);
    ctx.fillText('△', 157, 160);
  } else if (wm === 'thai') {
    ctx.fillText('ก', 95, 100);
    ctx.fillText('ข', 220, 105);
    ctx.fillText('ฮ', 157, 165);
  } else if (wm === 'sci') {
    ctx.fillText('</>', 95, 100);
    ctx.fillText('⚛', 220, 105);
    ctx.fillText('01', 157, 165);
  } else if (wm === 'social') {
    ctx.beginPath(); ctx.arc(157, 157, 75, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(157, 157, 35, 75, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(82, 157); ctx.lineTo(232, 157); ctx.stroke();
  } else if (wm === 'pe') {
    ctx.beginPath();
    ctx.moveTo(60, 157); ctx.lineTo(115, 157); ctx.lineTo(130, 120);
    ctx.lineTo(150, 195); ctx.lineTo(170, 135); ctx.lineTo(185, 157); ctx.lineTo(254, 157);
    ctx.stroke();
  } else if (wm === 'art') {
    ctx.fillText('♫', 95, 100);
    ctx.fillText('✿', 220, 105);
    ctx.fillText('✎', 157, 165);
  } else if (wm === 'career') {
    ctx.fillText('⚙', 95, 100);
    ctx.fillText('✂', 220, 105);
    ctx.fillText('✿', 157, 165);
  } else if (wm === 'lang') {
    ctx.fillText('A', 95, 100);
    ctx.fillText('あ', 220, 105);
    ctx.fillText('文', 157, 165);
  } else {
    for (let x = 55; x < 270; x += 42) {
      for (let y = 55; y < 270; y += 42) {
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function animatePhysics() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGlobeWatermark();

  if (window.isAgitating) {
    window.agitateTimer--;
    if (window.agitateTimer <= 0) {
      window.isAgitating = false;
    }
  }

  for (let i = 0; i < window.balls.length; i++) {
    window.balls[i].update();
  }
  for (let step = 0; step < 3; step++) {
    resolveCollisions();
  }
  for (let i = 0; i < window.balls.length; i++) {
    window.balls[i].draw();
  }

  requestAnimationFrame(animatePhysics);
}

window.syncBalls = function() {
  const entries = window.parseWeightedEntries
    ? window.parseWeightedEntries()
    : document.getElementById('itemInput').value.split('\n').map(s => s.trim()).filter(s => s !== '').map(s => ({ label: s, weight: 1 }));

  document.getElementById('ballCount').innerText = `ลูกบอลในตู้: ${entries.length} ลูก (กด Spacebar เพื่อหมุนได้)`;

  if (window.updateBattleRoyaleStatus) {
    window.updateBattleRoyaleStatus();
  }

  const displayList = entries.slice(0, 36);
  if (displayList.length === 0) {
    window.balls = [];
    return;
  }

  const newBalls = [];
  for (let i = 0; i < displayList.length; i++) {
    if (window.balls[i]) {
      window.balls[i].entry = displayList[i];
      window.balls[i].label = displayList[i].label;
      window.balls[i].weight = displayList[i].weight || 1;
      window.balls[i].radius = window.balls[i].weight > 1 ? 26 : 24;
      newBalls.push(window.balls[i]);
    } else {
      newBalls.push(new GachaBall(displayList[i], i));
    }
  }
  window.balls = newBalls;
};

window.shakeGlobeNow = function() {
  if (window.balls.length === 0) return;
  window.isAgitating = true;
  window.agitateTimer = 35;
  if (window.playBeep) window.playBeep(480, 0.08, 'triangle');
};

animatePhysics();