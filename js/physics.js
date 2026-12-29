(function() {
  const { Engine, World, Bodies, Body } = Matter;
  const engine = Engine.create();
  const world = engine.world;
  const canvas = document.getElementById('physicsCanvas');
  const ctx = canvas.getContext('2d');
  const center = 157;
  const globeRadius = 152;
  let capsuleBodies = [];

  const wallSegments = 36;
  for (let i = 0; i < wallSegments; i++) {
    const angle = (i / wallSegments) * Math.PI * 2;
    const wx = center + Math.cos(angle) * (globeRadius + 14);
    const wy = center + Math.sin(angle) * (globeRadius + 14);
    const wall = Bodies.rectangle(wx, wy, 36, 30, {
      isStatic: true,
      angle: angle + Math.PI / 2,
      restitution: 0.85,
      friction: 0.05
    });
    World.add(world, wall);
  }

  function drawGlobeWatermark() {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.055)';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.055)';
    ctx.lineWidth = 1.3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const wm = window.currentWatermark || 'dots';
    if (wm === 'thai') {
      for (let y = 32; y < canvas.height; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }
      ctx.font = 'bold 28px Mali, sans-serif';
      ctx.fillText('ก', 85, 90); ctx.fillText('ข', 225, 95); ctx.fillText('ค', 95, 220); ctx.fillText('ฮ', 220, 215);
    } else if (wm === 'math') {
      for (let x = 22; x < canvas.width; x += 22) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 22; y < canvas.height; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('π', 85, 85); ctx.fillText('∑', 225, 90); ctx.fillText('√x', 90, 225); ctx.fillText('∞', 220, 220);
    } else if (wm === 'sci') {
      ctx.beginPath(); ctx.arc(center, center, 105, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(center, center, 115, 42, Math.PI / 4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(center, center, 115, 42, -Math.PI / 4, 0, Math.PI * 2); ctx.stroke();
      ctx.font = 'bold 18px monospace';
      ctx.fillText('</>', center, 52); ctx.fillText('0101', center, 262);
    } else if (wm === 'social') {
      ctx.beginPath(); ctx.arc(center, center, 112, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(center, center, 56, 112, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(center, center, 112, 48, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (wm === 'pe') {
      ctx.beginPath();
      ctx.moveTo(20, center); ctx.lineTo(95, center); ctx.lineTo(118, center - 48); ctx.lineTo(145, center + 58);
      ctx.lineTo(172, center - 35); ctx.lineTo(192, center); ctx.lineTo(294, center);
      ctx.lineWidth = 2.8; ctx.stroke();
    } else if (wm === 'art') {
      for (let r = 35; r <= 140; r += 35) {
        ctx.beginPath(); ctx.arc(center, center, r, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (wm === 'lang') {
      ctx.font = 'bold 20px Mali, sans-serif';
      ctx.fillText('Hello', 85, 85); ctx.fillText('Hola', 225, 95); ctx.fillText('你好', 90, 220); ctx.fillText('Bonjour', 215, 220);
    } else {
      for (let x = 30; x < canvas.width; x += 36) {
        for (let y = 30; y < canvas.height; y += 36) {
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function renderPhysicsLoop() {
    Engine.update(engine, 1000 / 60);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawGlobeWatermark();

    capsuleBodies.forEach((ball) => {
      const { x, y } = ball.position;
      const r = ball.circleRadius;
      const angle = ball.angle;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.beginPath();
      ctx.arc(2, 4, r, 0, Math.PI * 2);
      ctx.fillStyle = ball.isJackpot ? 'rgba(245, 158, 11, 0.35)' : 'rgba(0, 0, 0, 0.1)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI, false);
      ctx.fillStyle = ball.isJackpot ? '#f59e0b' : (ball.hasImage ? '#ec4899' : ball.customColor);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI, Math.PI * 2, false);
      ctx.fillStyle = ball.isJackpot ? '#fef3c7' : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)'; ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.lineWidth = ball.isJackpot ? 3 : 1.8;
      ctx.strokeStyle = ball.isJackpot ? '#fbbf24' : 'rgba(255, 255, 255, 0.95)';
      ctx.stroke();

      const tagW = r * 1.48;
      const tagH = r * 0.56;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(-tagW / 2, -tagH / 2 - r * 0.16, tagW, tagH, 6);
      } else {
        ctx.rect(-tagW / 2, -tagH / 2 - r * 0.16, tagW, tagH);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = ball.isJackpot ? '#f59e0b' : 'rgba(0, 0, 0, 0.12)';
      ctx.stroke();

      ctx.fillStyle = ball.isJackpot ? '#b45309' : '#2d3436';
      ctx.font = `bold ${r > 24 ? 10 : 8.5}px Mali, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shortLabel = ball.labelText.length > 9 ? ball.labelText.substring(0, 8) + '..' : ball.labelText;
      ctx.fillText(shortLabel, 0, -r * 0.16);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.font = `bold ${r > 24 ? 9.5 : 8}px sans-serif`;
      const ballNum = String(ball.ballIndex + 1).padStart(2, '0');
      const tagBottom = ball.isJackpot ? `★GOLD` : (ball.hasImage ? `IMG #${ballNum}` : `#${ballNum}`);
      ctx.fillText(tagBottom, 0, r * 0.48);

      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.48, r * 0.25, r * 0.11, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fill();

      ctx.restore();
    });

    requestAnimationFrame(renderPhysicsLoop);
  }
  renderPhysicsLoop();

  window.syncBalls = function() {
    if (!window.getItems) return;
    const items = window.getItems();
    document.getElementById('ballCountText').innerText = `ลูกบอลในตู้: ${items.length} ลูก (กด Spacebar เพื่อหมุนได้)`;

    capsuleBodies.forEach(b => World.remove(world, b));
    capsuleBodies = [];

    const maxDisplay = Math.min(items.length, 24);
    const ballRadius = maxDisplay <= 6 ? 32 : maxDisplay <= 12 ? 26 : 21;

    for (let i = 0; i < maxDisplay; i++) {
      const spawnX = center + (Math.random() - 0.5) * 110;
      const spawnY = center - 40 + (Math.random() - 0.5) * 80;
      const ball = Bodies.circle(spawnX, spawnY, ballRadius, {
        restitution: 0.75,
        friction: 0.04,
        density: 0.002
      });
      ball.customColor = window.ballColors[i % window.ballColors.length];
      ball.labelText = items[i].text;
      ball.hasImage = Boolean(items[i].imageUrl);
      ball.isJackpot = items[i].isJackpot;
      ball.ballIndex = i;
      capsuleBodies.push(ball);
      World.add(world, ball);
    }
  };

  window.shakeBallsPhysics = function() {
    capsuleBodies.forEach((ball) => {
      const forceX = (Math.random() - 0.5) * 0.095;
      const forceY = -0.065 - Math.random() * 0.085;
      Body.applyForce(ball, ball.position, { x: forceX, y: forceY });
      Body.setAngularVelocity(ball, (Math.random() - 0.5) * 0.45);
    });
  };
})();