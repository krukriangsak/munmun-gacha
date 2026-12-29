// 1. วาดแถบป้ายชื่อสีขาวขอบมนตรงกลางลูกบอล (ดูเหมือนสลากในลูกบอลกาชาปองจริง)
const tagW = r * 1.48;
const tagH = r * 0.56;
ctx.beginPath();
ctx.roundRect(-tagW / 2, -tagH / 2 - r * 0.16, tagW, tagH, 6);
ctx.fillStyle = '#ffffff';
ctx.fill();
ctx.lineWidth = 1.2;
ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
ctx.stroke();

// 2. พิมพ์ข้อความรายการลงในแถบป้ายสีขาว
ctx.fillStyle = '#2d3436';
ctx.font = `bold ${r > 24 ? 10 : 8.5}px Mali, sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
const shortLabel = ball.labelText.length > 9 ? ball.labelText.substring(0, 8) + '..' : ball.labelText;
ctx.fillText(shortLabel, 0, -r * 0.16);

// 3. พิมพ์รหัสหมายเลขลูกบอลด้านล่าง (#01, #02) แทนอีโมจิ
ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
ctx.font = `bold ${r > 24 ? 9.5 : 8}px sans-serif`;
const ballNum = String(ball.ballIndex + 1).padStart(2, '0');
ctx.fillText(`#${ballNum}`, 0, r * 0.48);