/* ============================================================
   完美人生：一号公寓 — 静态场景缓存
   表世界老城区 + 里世界幸福小区一号公寓（1F—10F 纵向箱庭）
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：733 行 · 分区 0 · 小节 3 · 函数 26
   ── 小节 ──────────────────────────────────────────────────────
   通用小部件 22 · 房间参数与主题 119 · 表世界 · 老城区 608
   ── 函数 ──────────────────────────────────────────────────────
   drawTVSet 23 · drawSofa 32 · drawBed 40 · drawDiningTable 48 · drawCandleStatic 61 · drawKnife 66
   drawTalisman 73 · drawPaperDoll 81 · drawDollBig 91 · drawPlush 102 · drawPatchIcon 113 · roomBase 143
   drawHall 175 · drawStairShaft 219 · drawApartmentStatic 247 · drawFloorRooms 290 · drawCabinet 596
   drawEyeBase 602 · drawRealworldStatic 609 · drawRuinedShop 664 · drawMoto 682 · drawFilmSet 689 · drawPoster 714
   drawFilmLight 721 · window.__APT_ROOMS__ 730 · window.__STATIC_ART__ 731
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData, C = window.GameRenderCore;
  const { W, H, TAU, SERIF, SANS, mk, hash, rng, rr, fillRR, strokeRR, rgba, mix, txt, line, ellipse, glow, drawApartment, drawShop, drawTree, drawBench, drawTank, drawAC, drawLampStatic, drawPuddle } = C;
  const APT_W = D.APT_W, APT_H = D.APT_H, RW_W = D.RW_W, RW_H = D.RW_H, topOf = D.floorTop;

  // -------------------- 通用小部件 --------------------
  function drawTVSet(c, x, y, w, h) {
    fillRR(c, x - 4, y + h - 2, w + 8, 8, 2, '#15191f', '#07090c', 1.5);
    fillRR(c, x, y, w, h, 4, '#4a4640', '#141210', 2);
    fillRR(c, x + 6, y + 6, w - 34, h - 12, 3, '#0b1821', 'rgba(160,200,215,.35)', 1.5);
    c.fillStyle = 'rgba(120,170,190,.14)'; c.beginPath(); c.moveTo(x + 10, y + h - 10); c.lineTo(x + w * 0.45, y + 10); c.lineTo(x + w * 0.62, y + 10); c.lineTo(x + w * 0.34, y + h - 10); c.closePath(); c.fill();
    ellipse(c, x + w - 14, y + 15, 4, 4, '#27221f', '#0a0908', 1.2);
    ellipse(c, x + w - 14, y + 27, 4, 4, '#27221f', '#0a0908', 1.2);
    line(c, x + 14, y + h - 7, x + 6, y + h + 6, '#0c0d10', 1.5); line(c, x + w - 16, y + h - 7, x + w - 8, y + h + 6, '#0c0d10', 1.5);
  }
  function drawSofa(c, x, y, w, h, col, col2) {
    fillRR(c, x + 4, y + 5, w, h, 6, 'rgba(0,0,0,.35)');
    fillRR(c, x, y, w, h, 6, col, '#100d0d', 1.8);
    fillRR(c, x + 8, y + 10, w - 16, h * 0.42, 5, col2 || mix(col, '#ffffff', 0.12), 'rgba(0,0,0,.25)', 1.2);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + w / 2 - 1, y + 10, 2, h * 0.42);
    fillRR(c, x, y + 6, 10, h - 12, 4, mix(col, '#000000', 0.2), '#100d0d', 1.2);
    fillRR(c, x + w - 10, y + 6, 10, h - 12, 4, mix(col, '#000000', 0.2), '#100d0d', 1.2);
  }
  function drawBed(c, x, y, w, h, sheet, pillow) {
    fillRR(c, x + 4, y + 5, w, h, 5, 'rgba(0,0,0,.32)');
    fillRR(c, x, y, w, h, 5, '#392c26', '#100c0a', 1.8);
    fillRR(c, x + 5, y + 5, w - 10, h - 10, 4, sheet || '#813737', 'rgba(0,0,0,.25)', 1.2);
    fillRR(c, x + 12, y + 10, w * 0.34, h - 20, 4, pillow || '#d6c9b5', 'rgba(90,75,60,.4)', 1);
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + w * 0.42 + i * 14, y + 6); c.lineTo(x + w * 0.42 + i * 14, y + h - 6); c.stroke(); }
  }
  function drawDiningTable(c, x, y, w, h, cloth, seed) {
    const rd = rng(seed || 1);
    fillRR(c, x + 4, y + 6, w, h, 6, 'rgba(0,0,0,.35)');
    fillRR(c, x, y, w, h, 6, '#523a2b', '#1a110d', 1.8);
    if (cloth) fillRR(c, x + 5, y + 5, w - 10, h - 10, 4, cloth, 'rgba(0,0,0,.25)', 1.2);
    // 盘碗
    for (let i = 0; i < 3; i++) {
      ellipse(c, x + 26 + i * (w - 52) / 2, y + h * 0.36, 12, 7, '#c8c1b1', 'rgba(40,35,30,.5)', 1.2);
      ellipse(c, x + 26 + i * (w - 52) / 2, y + h * 0.36 - 1, 7, 3.8, i === 1 ? '#8d5c42' : '#b08d5e');
    }
    if (rd() > 0.35) { ellipse(c, x + w * 0.5, y + h * 0.72, 13, 8, '#d5cbb7', 'rgba(40,35,30,.5)', 1.2); ellipse(c, x + w * 0.5, y + h * 0.72 - 1, 8, 4.5, '#7d332f'); }
    if (rd() > 0.4) { fillRR(c, x + w - 26, y + h * 0.62, 8, 16, 2, 'rgba(180,205,200,.35)', '#667776', 1); }
  }
  function drawCandleStatic(c, x, y, col) {
    fillRR(c, x - 2, y - 10 + 10, 5, 13, 1.5, col || '#d7c3a0', 'rgba(50,35,25,.6)', 1);
    line(c, x + 0.5, y, x + 0.5, y - 4, '#33241c', 1.2);
    ellipse(c, x + 0.5, y - 6, 2.2, 4, 'rgba(246,170,86,.8)');
  }
  function drawKnife(c, x, y, len, ang, col) {
    c.save(); c.translate(x, y); c.rotate(ang);
    fillRR(c, 0, -2.5, len * 0.42, 5, 1.5, '#2a1e19', '#0b0807', 1);
    c.fillStyle = col || '#b9c1be'; c.beginPath(); c.moveTo(len * 0.42, -3.5); c.lineTo(len, -1); c.lineTo(len + 3, 0); c.lineTo(len, 3.5); c.lineTo(len * 0.42, 3); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(30,38,42,.6)'; c.lineWidth = 1; c.stroke();
    c.restore();
  }
  function drawTalisman(c, x, y, w, h, rot, seed) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    fillRR(c, -w / 2, -h / 2, w, h, 1, '#c6aa65', 'rgba(70,45,20,.5)', 1);
    c.strokeStyle = 'rgba(150,38,34,.72)'; c.lineWidth = 1.2;
    const rd = rng(seed || 1);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-w * 0.22, -h * 0.28 + i * h * 0.24); c.lineTo(w * 0.2 * (rd() > 0.5 ? 1 : -1), -h * 0.28 + i * h * 0.24 + h * 0.12); c.stroke(); }
    c.restore();
  }
  function drawPaperDoll(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = col || '#d7d0bd';
    c.beginPath(); c.arc(0, -12, 6, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-8, -6); c.lineTo(8, -6); c.lineTo(12, 10); c.lineTo(-12, 10); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(70,50,45,.45)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -12, 6, 0, TAU); c.stroke();
    ellipse(c, -2.2, -13, 0.9, 1.2, 'rgba(40,30,30,.75)'); ellipse(c, 2.2, -13, 0.9, 1.2, 'rgba(40,30,30,.75)');
    c.strokeStyle = '#a6433f'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -9.5, 2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.restore();
  }
  function drawDollBig(c, x, y, s, dress, hair) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2, 16, 15, 5, 0, 0, TAU); c.fill();
    c.fillStyle = dress || '#d98ba0'; c.beginPath(); c.moveTo(-9, 8); c.lineTo(9, 8); c.lineTo(14, 24); c.lineTo(-14, 24); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(50,25,30,.4)'; c.lineWidth = 1.2; c.stroke();
    ellipse(c, 0, 0, 9.5, 10, '#d7c3ae', 'rgba(50,35,35,.55)', 1.2);
    c.fillStyle = hair || '#2b2022'; c.beginPath(); c.arc(0, -1, 10, Math.PI, TAU); c.lineTo(11, 9); c.lineTo(6, 1); c.lineTo(-6, 1); c.lineTo(-11, 9); c.closePath(); c.fill();
    ellipse(c, -3, 1, 1.4, 2, '#2a2022'); ellipse(c, 3, 1, 1.4, 2, '#2a2022');
    c.strokeStyle = '#a23f45'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 4, 2.5, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
    c.restore();
  }
  function drawPlush(c, x, y, s, col, seed) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate((hash(seed || 1, 3) - 0.5) * 0.7);
    const k = col || ['#b58a77', '#8f7e98', '#c9a76e', '#b37676', '#d0c2ab'][Math.floor(hash(seed || 1, 9) * 5)];
    ellipse(c, 0, 4, 16, 13, k, 'rgba(20,15,18,.5)', 1.4);
    ellipse(c, -11, -8, 6, 6, k, 'rgba(20,15,18,.4)', 1); ellipse(c, 11, -8, 6, 6, k, 'rgba(20,15,18,.4)', 1);
    ellipse(c, 0, -7, 11, 9, k, 'rgba(20,15,18,.45)', 1.2);
    ellipse(c, -4, -8, 1.8, 2.1, '#19171a'); ellipse(c, 4, -8, 1.8, 2.1, '#19171a');
    if (hash(seed || 1, 4) > 0.68) { ellipse(c, -4, -8, 2.6, 2.2, 'rgba(255,250,240,.9)'); ellipse(c, 4, -8, 2.6, 2.2, 'rgba(255,250,240,.9)'); ellipse(c, -4, -8, 1, 1, '#241b20'); ellipse(c, 4, -8, 1, 1, '#241b20'); }
    ellipse(c, 0, -5, 1.4, 1.1, '#5b3a3a');
    c.restore();
  }
  function drawPatchIcon(c, x, y, s) {
    fillRR(c, x - s * 0.5, y - s * 0.5, s, s, 2, '#d7af70', '#4b3117', 1.4);
    fillRR(c, x - s * 0.5, y - s * 0.5, s * 0.35, s * 0.35, 2, '#2a1a11');
    fillRR(c, x + s * 0.15, y + s * 0.15, s * 0.35, s * 0.35, 2, '#2a1a11');
  }

  // -------------------- 房间参数与主题 --------------------
  const ROOM_COLORS = {
    '1044': { floor: '#2b2522', tile: '#322b27', wallA: '#2d2a31', wallB: '#1c1b21' },
    '1041': { floor: '#202329', tile: '#272b32', wallA: '#252830', wallB: '#171a20' },
    '1031': { floor: '#33271f', tile: '#3d2e24', wallA: '#3a2c25', wallB: '#221813' },
    '1034': { floor: '#1d1b22', tile: '#24222b', wallA: '#29262e', wallB: '#141217' },
    '1052': { floor: '#331d25', tile: '#40212c', wallA: '#3b2029', wallB: '#200f16' },
    '1051': { floor: '#0c0b10', tile: '#110f16', wallA: '#15131b', wallB: '#08070b' },
    '1064': { floor: '#202026', tile: '#28272e', wallA: '#292830', wallB: '#15141a' },
    '1062': { floor: '#1e282b', tile: '#263235', wallA: '#273337', wallB: '#121a1d' },
    '1074': { floor: '#20202b', tile: '#282836', wallA: '#2a2938', wallB: '#151420' },
    '1072': { floor: '#1e2828', tile: '#253232', wallA: '#273232', wallB: '#131b1c' },
    '1084': { floor: '#342631', tile: '#3d2c39', wallA: '#3c2d3a', wallB: '#211822' },
    '1082': { floor: '#262930', tile: '#2d3139', wallA: '#2c3038', wallB: '#181b21' },
    '1091': { floor: '#362c25', tile: '#40332a', wallA: '#40332b', wallB: '#251b16' },
    '1094': { floor: '#1c1b23', tile: '#23222c', wallA: '#25232f', wallB: '#111017' },
    '1101': { floor: '#3a2d22', tile: '#443427', wallA: '#433329', wallB: '#281b15' },
    '1103': { floor: '#25282f', tile: '#2c3038', wallA: '#2d313a', wallB: '#171a21' },
    '1021': { floor: '#272520', tile: '#2f2c26', wallA: '#302d27', wallB: '#1b1916' },
    '1024': { floor: '#202329', tile: '#272b31', wallA: '#282c33', wallB: '#16191f' },
    '1L': { floor: '#242a31', tile: '#2c333b', wallA: '#303841', wallB: '#171c23' },
    '1R': { floor: '#1d2229', tile: '#242a32', wallA: '#28303a', wallB: '#13171e' }
  };

  function roomBase(c, x, y, w, h, key, opt) {
    const col = ROOM_COLORS[key] || ROOM_COLORS['1044'];
    c.save(); c.fillStyle = col.floor; c.fillRect(x, y, w, h);
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    // 地板纹理
    const rd = rng(parseInt(key.replace(/\D/g, ''), 10) * 17 + 11);
    if (opt && opt.tiles) {
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1;
      for (let xx = x; xx < x + w; xx += 46) { c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); c.stroke(); }
      for (let yy = y; yy < y + h; yy += 46) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 8; i++) c.fillRect(x + rd() * w, y + rd() * h, 46, 46);
    } else {
      c.strokeStyle = 'rgba(0,0,0,.17)'; c.lineWidth = 1;
      for (let yy = y + 16; yy < y + h; yy += 22) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
      for (let i = 0; i < 10; i++) { const px = x + rd() * w, py = y + rd() * h; c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(px, py, 60 + rd() * 50, 20); }
    }
    // 污渍、血渍
    const stainCols = opt && opt.stains ? opt.stains : ['#51443b', '#4c3b37', '#5b3a39'];
    for (let i = 0; i < (opt && opt.stainsN !== undefined ? opt.stainsN : 3); i++) {
      drawPuddle(c, x + 36 + rd() * (w - 72), y + 34 + rd() * (h - 68), 18 + rd() * 26, 7 + rd() * 9, stainCols[Math.floor(rd() * stainCols.length)]);
    }
    c.restore();
    // 顶墙面带 & 侧墙阴影
    c.fillStyle = col.wallA; c.fillRect(x, y, w, 16);
    c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, y + 16, w, 2);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x, y, 7, h); c.fillRect(x + w - 7, y, 7, h); c.fillRect(x, y + h - 7, w, 7);
    // 吊灯座
    line(c, x + w / 2, y + 16, x + w / 2, y + 34, 'rgba(12,13,17,.9)', 2);
    fillRR(c, x + w / 2 - 15, y + 34, 30, 6, 3, '#555c63', '#0d1014', 1.2);
    ellipse(c, x + w / 2, y + 42, 8, 5, opt && opt.bulb ? opt.bulb : '#e6d2a3', 'rgba(40,30,20,.4)', 1);
  }

  function drawHall(c, f, t) {
    // 走廊地面 & 壁纸
    const hall = c.createLinearGradient(0, t + 420, 0, t + 520);
    hall.addColorStop(0, '#23252f'); hall.addColorStop(1, '#171922');
    c.fillStyle = hall; c.fillRect(80, t + 420, 1040, 100);
    c.fillStyle = '#2d303b'; c.fillRect(80, t + 420, 1040, 8);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(80, t + 514, 1040, 6);
    // 走廊墙裙
    c.fillStyle = 'rgba(140,158,165,.06)'; c.fillRect(80, t + 484, 1040, 30);
    // 地砖
    c.save(); c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1;
    for (let xx = 120; xx < 1120; xx += 80) { c.beginPath(); c.moveTo(xx, t + 428); c.lineTo(xx, t + 512); c.stroke(); }
    c.restore();
    // 门洞/门框
    [[300, 360], [870, 930]].forEach(([a, b]) => {
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(a - 5, t + 392, b - a + 10, 28);
      c.fillStyle = '#343944'; c.fillRect(a - 5, t + 392, 6, 28); c.fillRect(b - 1, t + 392, 6, 28);
    });
    // 其它两户封死的门（1032/1033 等）
    const rd = rng(f * 37 + 5);
    [150, 480, 700, 1020].forEach((dx, i) => {
      if (dx === 700) return;
      const plate = '10' + (f) + '2';
      c.fillStyle = '#1a1d26'; c.fillRect(dx - 22, t + 420, 44, 9);
      c.strokeStyle = 'rgba(210,190,150,.32)'; c.lineWidth = 1; c.strokeRect(dx - 22, t + 420, 44, 9);
      txt(c, plate, dx, t + 424.5, { size: 7.5, color: 'rgba(228,210,175,.58)' });
    });
    // 走廊上的旧物/血迹
    for (let i = 0; i < 3; i++) drawPuddle(c, 160 + rd() * 840, t + 468 + (rd() - 0.5) * 26, 20 + rd() * 30, 6 + rd() * 6, ['#4c2024', '#3a3438', '#5d2829'][Math.floor(rd() * 3)]);
    // 声控灯
    const lx = 610;
    fillRR(c, lx - 20, t + 434, 40, 9, 4, '#555b62', '#0b0e12', 1.2);
    ellipse(c, lx, t + 445, 8, 5, '#e9d4a4', 'rgba(40,30,20,.4)', 1);
    c.save(); c.strokeStyle = 'rgba(220,205,170,.09)'; c.lineWidth = 1; c.beginPath(); c.moveTo(lx - 6, t + 450); c.lineTo(lx - 46, t + 512); c.moveTo(lx + 6, t + 450); c.lineTo(lx + 46, t + 512); c.stroke(); c.restore();
    // 楼层号牌（走廊左端）
    if (f > 1) {
      fillRR(c, 96, t + 438, 42, 22, 2, 'rgba(11,15,21,.9)', 'rgba(214,186,135,.35)', 1);
      txt(c, f + 'F', 117, t + 449.5, { size: 13, weight: 600, color: '#d6bd90', font: SERIF });
    }
    // 走廊墙上剥落、划痕
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) { const px = 130 + rd() * 930, py = t + 428 + rd() * 74; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 10 + rd() * 18, py + (rd() - 0.5) * 9); c.stroke(); }
  }

  function drawStairShaft(c) {
    // 楼梯井底
    c.fillStyle = '#0e131b'; c.fillRect(1120, 40, 112, 5900);
    c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(1120, 40, 8, 5900);
    // 台阶
    for (let y = 40; y < 5920; y += 16) {
      const k = Math.floor((y - 40) / 16) % 4;
      c.fillStyle = k === 0 ? 'rgba(120,140,155,.08)' : 'rgba(0,0,0,.18)';
      c.fillRect(1132, y, 88, 2);
      c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(1132, y, 2, 16);
    }
    // 扶手
    c.strokeStyle = '#39444f'; c.lineWidth = 4; c.beginPath(); c.moveTo(1128, 40); c.lineTo(1128, 5920); c.moveTo(1226, 40); c.lineTo(1226, 5920); c.stroke();
    c.strokeStyle = 'rgba(205,218,225,.17)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(1126, 40); c.lineTo(1126, 5920); c.stroke();
    // 楼梯井外侧墙
    c.fillStyle = '#151a22'; c.fillRect(1232, 0, 48, APT_H);
    c.fillStyle = '#252c36'; c.fillRect(1232, 0, 5, APT_H);
    // 每层平台标识
    for (let f = 10; f >= 1; f--) {
      const t = topOf(f);
      c.fillStyle = 'rgba(72,84,96,.26)'; c.fillRect(1120, t + 420, 112, 100);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(1120, t + 514, 112, 6);
      txt(c, f + 'F', 1176, t + 437, { size: 14, weight: 600, color: 'rgba(225,209,172,.72)', font: SERIF, spacing: 1 });
      txt(c, '↑', 1198, t + 502, { size: 14, color: 'rgba(140,200,190,.55)' });
      txt(c, '↓', 1154, t + 502, { size: 14, color: 'rgba(140,200,190,.55)' });
    }
  }

  function drawApartmentStatic(c) {
    c.fillStyle = '#040609'; c.fillRect(0, 0, APT_W, APT_H);
    // 顶部&底部
    c.fillStyle = '#0d1219'; c.fillRect(0, 0, APT_W, 40); c.fillRect(0, 5940, APT_W, 80);
    c.fillStyle = '#252c37'; c.fillRect(0, 34, APT_W, 6); c.fillRect(0, 5940, APT_W, 8);
    // 左右外墙
    c.fillStyle = '#131821'; c.fillRect(0, 0, 80, APT_H); c.fillRect(0, 0, 80, 40);
    c.fillStyle = '#252e3a'; c.fillRect(74, 0, 6, APT_H);
    c.fillStyle = '#090c11'; c.fillRect(1232, 0, 48, APT_H);
    drawStairShaft(c);

    for (let f = 10; f >= 1; f--) {
      const t = topOf(f);
      // 走廊
      drawHall(c, f, t);
      // 楼板
      c.fillStyle = '#11151c'; c.fillRect(80, t + 520, 1040, 80);
      c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(80, t + 520, 1040, 3);
      c.fillStyle = '#1b222c'; c.fillRect(80, t + 592, 1040, 8);
      // 中间管井墙 & 楼层号
      const cg = c.createLinearGradient(590, 0, 690, 0); cg.addColorStop(0, '#1a2029'); cg.addColorStop(0.5, '#232b36'); cg.addColorStop(1, '#151b23');
      c.fillStyle = cg; c.fillRect(590, t + 20, 100, 400);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(590, t + 20, 5, 400); c.fillRect(685, t + 20, 5, 400);
      // 管道
      c.fillStyle = '#2f3a44'; c.fillRect(600, t + 40, 10, 380); c.fillRect(670, t + 40, 8, 380);
      c.fillStyle = 'rgba(210,230,235,.1)'; c.fillRect(602, t + 40, 2, 380); c.fillRect(672, t + 40, 2, 380);
      for (let yy = t + 90; yy < t + 420; yy += 86) { fillRR(c, 597, yy, 16, 9, 2, '#42515d', '#0d1318', 1); fillRR(c, 667, yy, 14, 8, 2, '#42515d', '#0d1318', 1); }
      // 楼层号圆牌
      ellipse(c, 640, t + 176, 34, 34, 'rgba(10,14,20,.9)', 'rgba(214,184,126,.45)', 2);
      txt(c, String(f), 640, t + 174, { size: 30, weight: 600, color: 'rgba(230,205,160,.8)', font: SERIF });
      txt(c, 'F', 640, t + 197, { size: 10, color: 'rgba(170,200,198,.5)', spacing: 1 });
      // 竖向楼名
      c.save(); c.translate(640, t + 322); c.rotate(-Math.PI / 2);
      txt(c, '幸福小区 · 一号公寓', 0, 0, { size: 11, color: 'rgba(196,210,214,.18)', spacing: 5 }); c.restore();

      drawFloorRooms(c, f, t);
    }

    // 公寓楼总招牌（顶部）
    fillRR(c, 380, 2, 520, 34, 2, '#0b1118', 'rgba(218,184,125,.55)', 1.5);
    txt(c, '幸 福 小 区 · 一 号 公 寓', 640, 19, { size: 19, weight: 600, color: '#dcc092', font: SERIF, spacing: 3 });
  }

  function drawFloorRooms(c, f, t) {
    const y = t + 40, h = 350, lx = 80, rx = 690, rw = 410;
    // 房号小牌
    const plates = { 10: ['1101', '1103'], 9: ['1091', '1094'], 8: ['1084', '1082'], 7: ['1074', '1072'], 6: ['1064', '1062'], 5: ['1052', '1051'], 4: ['1044', '1041'], 3: ['1031', '1034'], 2: ['1021', '1024'], 1: ['1F 门厅', '配电房'] };
    const pk = f === 1 ? '1L' : plates[f][0], pk2 = f === 1 ? '1R' : plates[f][1];

    if (f === 10) {
      // 1101 楼长旧居
      roomBase(c, lx, y, 510, h, pk, { bulb: '#f3d393', stainsN: 1, stains: ['#4b3d32'] });
      drawCabinet(c, 90, 40, 130, 56, '#4a3a2d'); // 书柜
      // 墙上手绘地图
      fillRR(c, 165, 48, 300, 74, 2, '#d7c6a5', '#6c5536', 2.5);
      c.save(); c.beginPath(); c.rect(168, 51, 294, 68); c.clip();
      c.strokeStyle = 'rgba(68,52,38,.62)'; c.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(176 + i * 31, 56 + (i * 13) % 22); c.lineTo(190 + i * 31, 70 + (i * 17) % 24); c.lineTo(186 + i * 31, 92 + (i * 7) % 18); c.lineTo(202 + i * 31, 112 - (i * 5) % 14); c.stroke(); }
      c.strokeStyle = '#a23836'; c.lineWidth = 1.6;
      [[192, 80, 15, 11], [282, 68, 18, 13], [336, 96, 13, 10], [398, 64, 16, 11]].forEach(b => { c.beginPath(); c.ellipse(b[0], b[1], b[2], b[3], 0.2, 0, TAU); c.stroke(); });
      txt(c, '益民私立学院', 212, 110, { size: 7.5, color: '#77312f', weight: 600 });
      txt(c, '？', 438, 102, { size: 22, weight: 700, color: '#a23836', font: SERIF });
      c.restore();
      // 书桌
      fillRR(c, 450, 40, 140, 56, 3, '#433327', '#140e0a', 1.8); fillRR(c, 456, 44, 128, 16, 2, '#6a513c', '#1d140f', 1.2);
      fillRR(c, 478, 62, 34, 24, 1, '#d9cfb8', 'rgba(60,45,30,.4)', 1); txt(c, '工作证', 495, 74, { size: 7.5, color: '#4e3c2d' }); fillRR(c, 524, 62, 38, 26, 1, '#8d4c3f', 'rgba(30,15,10,.5)', 1); txt(c, '课后作业', 543, 75, { size: 6.5, color: 'rgba(245,225,200,.8)' });
      // 会客区
      ellipse(c, 300, 275, 130, 66, 'rgba(84,56,40,.6)', 'rgba(207,172,118,.25)', 2);
      drawSofa(c, 150, 200, 150, 62, '#5c3d31', '#725044');
      drawSofa(c, 390, 210, 130, 58, '#594034', '#6d4f42');
      fillRR(c, 310, 236, 74, 38, 6, '#422f24', '#160e0a', 1.5); drawTVSet(c, 322, 240, 50, 28);
      // 暖灯 & 家庭旧照
      c.fillStyle = '#d7bd8a'; c.beginPath(); c.moveTo(115, 170); c.lineTo(145, 170); c.lineTo(156, 198); c.lineTo(104, 198); c.closePath(); c.fill(); line(c, 130, 224, 130, 200, '#5f5343', 3);
      fillRR(c, 480, 150, 50, 38, 2, '#d2c5ab', '#5e452c', 2); txt(c, '全家福', 505, 169, { size: 9, color: 'rgba(70,50,35,.6)', spacing: 1 });
      // 1103 空房
      roomBase(c, rx, y, rw, h, pk2, { stainsN: 1, stains: ['#403e44'] });
      drawBed(c, 760, 150, 200, 110, '#5f6670', '#b9b8ae');
      fillRR(c, 720, 40, 140, 55, 2, '#2d343c', '#0f1318', 1.5); fillRR(c, 725, 65, 130, 26, 1, '#3e4852', 'rgba(0,0,0,.4)', 1);
      for (let i = 0; i < 7; i++) drawPlush(c, 760 + hash(i, f) * 250, 290 + hash(i, 2) * 40, 0.75, '#646977', i + 50);
      return;
    }
    if (f === 9) {
      // 1091 楼长的记忆
      roomBase(c, lx, y, 510, h, pk, { bulb: '#f0c886', stainsN: 4, stains: ['#5a2629', '#422329'] });
      drawCabinet(c, 180, 640, 140, 60, '#49372d');
      drawCabinet(c, 420, 640, 130, 60, '#3f3029');
      // 遗照相框 + 火盆
      fillRR(c, 190, 662, 120, 28, 2, '#3d2d25', '#130d0a', 1.5); drawTVSet(c, 202, 668, 42, 20); txt(c, '1998', 255, 680, { size: 8, color: 'rgba(225,205,175,.5)' });
      fillRR(c, 440, 652, 90, 30, 2, '#5b3e33', '#1a100c', 1.5);
      // 门口火盆与黑白遗照
      ellipse(c, 338, 950, 26, 14, '#35201d', '#0c0707', 2); ellipse(c, 338, 948, 18, 9, '#5f2825');
      fillRR(c, 360, 780, 56, 70, 2, '#171419', 'rgba(220,200,170,.4)', 2); fillRR(c, 366, 786, 44, 58, 1, '#8f8a83'); ellipse(c, 388, 807, 12, 15, '#b7b1a7'); c.fillStyle = '#15161a'; c.beginPath(); c.arc(388, 800, 13, Math.PI, TAU); c.fill();
      fillRR(c, 376, 846, 24, 5, 1, '#111013'); // 黑纱
      // 地面玩具
      for (let i = 0; i < 8; i++) drawPlush(c, 110 + hash(i, 91) * 130, 890 + hash(i, 92) * 60, 0.55, '#81726c', i + 91);
      for (let i = 0; i < 4; i++) drawPaperDoll(c, 130 + i * 20, 770 + (i % 2) * 12, 0.55, '#cfc6af');
      // 墙上的字
      txt(c, '卧室 · 卫生间 · 冰箱', 480, 730, { size: 12, color: 'rgba(204,149,133,.4)', font: SERIF, spacing: 2 });
      // 1094 木偶房
      roomBase(c, rx, y, rw, h, pk2, { stainsN: 5, stains: ['#41232c', '#31252e'] });
      // 破损旋转木马道具
      ellipse(c, 1010, 900, 44, 20, '#3d2630', '#120c11', 1.5); fillRR(c, 1004, 820, 9, 76, 3, '#bf9f65', '#392916', 1);
      ellipse(c, 1008, 828, 22, 9, '#7d323d', '#2a1218', 1.2); ellipse(c, 1008, 882, 26, 10, '#c6a36d', 'rgba(40,30,20,.4)', 1);
      for (let i = 0; i < 5; i++) { c.save(); c.translate(730 + hash(i, 5) * 70, 930 + hash(i, 7) * 40); c.rotate(hash(i, 9) * 2); fillRR(c, 0, 0, 26, 15, 1, 'rgba(201,180,142,.35)', 'rgba(60,45,30,.4)', 1); c.restore(); }
      return;
    }
    if (f === 8) {
      // 1084 瞳屋
      roomBase(c, lx, y, 510, h, pk, { bulb: '#e6b4c7', stainsN: 3, stains: ['#53333e', '#452c37'] });
      // 左侧粉色公主区
      c.save(); c.fillStyle = 'rgba(122,64,89,.24)'; c.fillRect(80, 1240, 270, 350); c.restore();
      drawBed(c, 90, 1240, 150, 60, '#b85f7e', '#ebd6dd');
      for (let i = 0; i < 5; i++) drawPlush(c, 116 + i * 25, 1255 + (i % 2) * 6, 0.5, i % 2 ? '#d59ab0' : '#d8c2b6', i + 300);
      // 墙上儿童画
      fillRR(c, 98, 1320, 70, 52, 1, '#e1d5bd', 'rgba(70,50,40,.5)', 1.5); txt(c, '我的家', 133, 1334, { size: 10, color: 'rgba(150,80,80,.8)', font: SERIF }); c.fillStyle = 'rgba(170,90,100,.5)'; c.fillRect(106, 1344, 54, 3); c.fillRect(110, 1352, 38, 3); c.fillStyle = '#b85059'; c.beginPath(); c.arc(132, 1362, 5, 0, TAU); c.fill();
      drawDollBig(c, 220, 1380, 0.9, '#d1859e', '#3a252b');
      // 钢琴/书桌区（静态做成深色书桌+钢琴轮廓）
      fillRR(c, 430, 1240, 140, 55, 2, '#3b2d32', '#110b0e', 1.6); c.fillStyle = '#d8d2c6'; c.fillRect(436, 1247, 128, 12); c.fillStyle = '#18171b'; for (let i = 0; i < 18; i++) { c.fillRect(438 + i * 7, 1247, 4, 8); if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(440 + i * 7, 1255, 3, 5); }
      fillRR(c, 470, 1268, 58, 22, 1, '#d4c8b2', 'rgba(60,45,40,.5)', 1); line(c, 478, 1275, 512, 1275, 'rgba(70,50,45,.6)', 1.5); line(c, 478, 1281, 504, 1281, 'rgba(70,50,45,.5)', 1.2);
      // 梳妆台/日记
      fillRR(c, 432, 1320, 120, 34, 2, '#4a3740', '#140d11', 1.4); fillRR(c, 446, 1325, 34, 24, 1, '#e0d1bd', 'rgba(60,45,40,.4)', 1); fillRR(c, 490, 1326, 44, 22, 1, '#bea0ad', 'rgba(60,45,40,.4)', 1); drawDollBig(c, 548, 1358, 0.55, '#dba5b5', '#4a3038');
      // 公主床/娃娃堆（中下）
      ellipse(c, 300, 1482, 68, 38, '#52313f', 'rgba(232,172,195,.28)', 2);
      for (let i = 0; i < 12; i++) drawPlush(c, 245 + (i % 6) * 20 + (i > 5 ? 9 : 0), 1458 + Math.floor(i / 6) * 22 + (i % 3) * 3, 0.66, ['#d18fa6', '#c7a98d', '#a48aa4', '#d9c7b7', '#b47c87'][i % 5], i + 600);
      // 大毛绒狗（藏应月）
      ellipse(c, 300, 1490, 34, 18, '#b5a18d', 'rgba(40,25,25,.5)', 1.5); ellipse(c, 276, 1478, 13, 11, '#b5a18d', 'rgba(40,25,25,.5)', 1.2); ellipse(c, 324, 1478, 13, 11, '#b5a18d', 'rgba(40,25,25,.5)', 1.2);
      ellipse(c, 300, 1487, 2.2, 2.8, '#1c1719'); ellipse(c, 306, 1487, 2.2, 2.8, '#1c1719');
      // 鱼缸架（空缸）
      fillRR(c, 490, 1420, 60, 46, 3, '#333840', '#0a0e12', 1.6); fillRR(c, 496, 1425, 48, 28, 2, 'rgba(120,180,190,.2)', 'rgba(200,235,235,.4)', 1.4); ellipse(c, 520, 1433, 7, 3, 'rgba(160,220,225,.25)');
      // 墙上的眼睛（静态）
      for (let i = 0; i < 9; i++) {
        const ex = 180 + hash(i, 81) * 340, ey = 1300 + hash(i, 82) * 210;
        if (ex > 410 && ex < 580 && ey < 1350) continue;
        drawEyeBase(c, ex, ey, 8 + hash(i, 83) * 6, 4 + hash(i, 84) * 2);
      }
      // 1082 空房
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#8c9aa8', stainsN: 2, stains: ['#3b4048', '#4c4348'] });
      drawCabinet(c, 720, 1240, 140, 55, '#343942');
      fillRR(c, 830, 1360, 150, 34, 2, '#323841', '#0f1217', 1.5); drawDollBig(c, 860, 1340, 0.7, '#747b88', '#3d3d46'); drawPlush(c, 930, 1352, 0.6, '#7f7c8b', 55);
      fillRR(c, 760, 1440, 70, 86, 2, '#282e36', '#0c0f14', 1.4); fillRR(c, 770, 1450, 50, 66, 1, '#586270', 'rgba(0,0,0,.4)', 1);
      fillRR(c, 910, 1290, 70, 52, 2, '#d0c5b0', '#5d4d3b', 1.6); for (let i = 0; i < 4; i++) { ellipse(c, 926 + (i % 3) * 18, 1304 + Math.floor(i / 3) * 16, 6, 7, '#a89f8e'); c.fillStyle = 'rgba(60,50,45,.4)'; c.fillRect(922 + (i % 3) * 18, 1318 + Math.floor(i / 3) * 16, 8, 2); }
      return;
    }
    if (f === 7) {
      // 1074 镜屋
      roomBase(c, lx, y, 510, h, pk, { bulb: '#b8c4d4', stainsN: 4, stains: ['#413640', '#36384a'] });
      drawCabinet(c, 84, 1840, 160, 55, '#3a3443');
      // 柜上人偶
      for (let i = 0; i < 4; i++) { fillRR(c, 98 + i * 30, 1862, 18, 28, 4, ['#8b5f66', '#6e7188', '#9d8564', '#81596c'][i], '#1a1318', 1.2); ellipse(c, 107 + i * 30, 1856, 8, 8, '#c8b6a0', '#2d2528', 1); }
      // 等身镜底座 & 镜面
      ellipse(c, 360, 1924, 64, 14, 'rgba(0,0,0,.5)');
      fillRR(c, 318, 1880, 84, 36, 4, '#4b3e35', '#160f0b', 1.8);
      // 镜框
      fillRR(c, 318, 1796 + 40, 84, 92, 5, '#7e6c52', '#20180f', 2.5);
      const mg = c.createLinearGradient(324, 1836, 396, 1928); mg.addColorStop(0, '#485565'); mg.addColorStop(0.45, '#1e2835'); mg.addColorStop(1, '#0b111a');
      fillRR(c, 326, 1846, 68, 74, 3, mg, 'rgba(190,215,225,.35)', 1.5);
      c.save(); c.strokeStyle = 'rgba(190,215,225,.16)'; c.lineWidth = 2; c.beginPath(); c.moveTo(334, 1912); c.lineTo(376, 1852); c.moveTo(350, 1914); c.lineTo(392, 1856); c.stroke(); c.restore();
      // 血字（静态）
      txt(c, '擅动者死', 360, 1975, { size: 18, weight: 600, color: 'rgba(180,48,45,.6)', font: SERIF, spacing: 3 });
      // 镜屋地毯
      ellipse(c, 360, 2080, 130, 42, 'rgba(68,42,56,.45)', 'rgba(170,130,150,.15)', 1.5);
      // 1072 空房
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#9ab6b1', stainsN: 5, stains: ['#4f2a2e', '#3e3334'] });
      drawCabinet(c, 720, 1840, 130, 55, '#313b3b');
      // 墙上的剥落涂鸦
      fillRR(c, 900, 1870, 150, 90, 2, 'rgba(218,210,188,.1)', 'rgba(218,210,188,.2)', 1.2);
      c.save(); c.strokeStyle = 'rgba(132,58,55,.55)'; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(925, 1940); c.lineTo(950, 1900); c.lineTo(965, 1922); c.lineTo(990, 1888); c.lineTo(1015, 1915); c.stroke();
      ellipse(c, 942, 1908, 7, 8, null, 'rgba(132,58,55,.55)', 2); ellipse(c, 1000, 1898, 8, 9, null, 'rgba(132,58,55,.55)', 2); c.beginPath(); c.moveTo(978, 1910); c.lineTo(1000, 1936); c.stroke();
      c.restore();
      return;
    }
    if (f === 6) {
      // 1064 外来者巢穴
      roomBase(c, lx, y, 510, h, pk, { bulb: '#c59a7e', stainsN: 7, stains: ['#4f2327', '#3b2730', '#382e33'] });
      drawSofa(c, 140, 2440, 190, 65, '#43333a', '#553b42');
      // 垃圾袋 & 破花盆铃铛
      const rd = rng(6001);
      for (let i = 0; i < 6; i++) { ellipse(c, 380 + rd() * 190, 2470 + rd() * 150, 16 + rd() * 8, 14 + rd() * 6, i % 2 ? '#1c2028' : '#25252d', '#0b0c10', 1.5); ellipse(c, 378 + rd() * 30, 2464, 5, 4, 'rgba(150,170,180,.15)'); }
      // 枯花盆红绳铜铃
      fillRR(c, 498, 2510, 64, 30, 5, '#3e2f2c', '#140d0c', 1.6); ellipse(c, 530, 2508, 32, 9, '#1a1514', '#0d0a09', 1.2);
      c.strokeStyle = '#6d322f'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.52; c.beginPath(); c.moveTo(530, 2504); c.quadraticCurveTo(530 + Math.cos(a) * 26, 2474, 530 + Math.cos(a) * 38, 2496 + Math.sin(a) * 10); c.stroke(); }
      ellipse(c, 546, 2494, 6, 8, '#b08a4e', '#39270f', 1.4); ellipse(c, 513, 2486, 5, 7, '#a37e45', '#39270f', 1.2);
      // 床垫/木板
      fillRR(c, 92, 2540, 120, 180, 4, '#322a2e', '#0f0c10', 1.5); fillRR(c, 98, 2546, 108, 168, 3, 'rgba(103,82,86,.35)', 'rgba(0,0,0,.2)', 1); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(31,25,28,.55)'; c.fillRect(98 + i * 27, 2546, 2, 168); }
      // 虫楼藏身的暗门
      fillRR(c, 505, 2680, 78, 96, 2, '#090b0f', '#343b43', 1.8); fillRR(c, 514, 2688, 60, 82, 1, '#10161d');
      fillRR(c, 582, 2734, 5, 15, 2, '#9d8b69');
      // 1062 药与蛹
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#8fb4b2', stainsN: 6, stains: ['#3f5b5d', '#4c252b'] });
      fillRR(c, 760, 2440, 180, 60, 2, '#3c4c51', '#0e1518', 1.8); fillRR(c, 766, 2446, 168, 22, 1, '#5c7479', 'rgba(0,0,0,.3)', 1);
      // 输液架
      line(c, 980, 2550, 980, 2470, '#8b9a9d', 3); line(c, 964, 2472, 996, 2472, '#8b9a9d', 2.5); ellipse(c, 980, 2552, 10, 4, '#1a2428', '#70878a', 1.2);
      fillRR(c, 972, 2475, 14, 24, 4, 'rgba(150,50,55,.55)', 'rgba(235,190,190,.4)', 1.2);
      for (let i = 0; i < 5; i++) { fillRR(c, 778 + i * 28, 2436 + (i % 2) * 4, 9, 22, 2, ['#b04a4d', '#8fb9b1', '#d6bd8f', '#723c46', '#cbc0a5'][i], 'rgba(10,20,20,.5)', 1); fillRR(c, 780 + i * 28, 2434, 5, 5, 1, '#6c7b7b'); }
      // 药柜/杂物架
      fillRR(c, 900, 2690, 120, 60, 2, '#3c4a4e', '#0e1518', 1.8); c.fillStyle = '#252f33'; c.fillRect(904, 2716, 112, 3); c.fillRect(904, 2740, 112, 3); for (let i = 0; i < 6; i++) { fillRR(c, 910 + i * 17, 2700, 11, 16, 2, ['#5e7e7b', '#a7665e', '#d3bb88'][i % 3], 'rgba(0,0,0,.4)', 1); fillRR(c, 910 + i * 17, 2725, 11, 14, 2, ['#829b88', '#a2555c', '#c8b487'][(i + 1) % 3], 'rgba(0,0,0,.4)', 1); }
      // 地上的血袋 & 半透明蛹
      for (let i = 0; i < 3; i++) { ellipse(c, 708 + i * 22, 2610 + (i % 2) * 15, 12, 8, 'rgba(132,35,45,.65)', 'rgba(230,170,170,.35)', 1); }
      ellipse(c, 840, 2630, 26, 16, '#403238', 'rgba(170,130,140,.3)', 1.5); ellipse(c, 840, 2628, 14, 9, 'rgba(16,14,18,.85)');
      return;
    }
    if (f === 5) {
      // 1052 徐琴的房间
      roomBase(c, lx, y, 510, h, pk, { bulb: '#efae9b', stainsN: 8, stains: ['#5e2229', '#4a1e26', '#3a1a20'] });
      // 灶台
      fillRR(c, 84, 3300, 90, 70, 3, '#35262b', '#100b0e', 1.8); fillRR(c, 88, 3304, 82, 28, 2, '#544049', '#1d1318', 1.2);
      for (let i = 0; i < 2; i++) { ellipse(c, 106 + i * 42, 3319, 13, 9, '#1c1619', '#0b090a', 1.5); ellipse(c, 106 + i * 42, 3318, 8, 5, i ? '#6e2d32' : '#a16645'); }
      c.strokeStyle = '#7c8287'; c.lineWidth = 3; c.beginPath(); c.moveTo(112, 3274); c.lineTo(112, 3296); c.stroke(); ellipse(c, 112, 3294, 15, 6, 'rgba(20,20,22,.8)', '#5f676b', 1.5);
      // 挂刀墙
      for (let i = 0; i < 7; i++) { const kx = 228 + i * 44, ky = 3046 + (i % 2) * 8; c.strokeStyle = '#6f787d'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(kx, 3040); c.lineTo(kx, ky + 12); c.stroke(); drawKnife(c, kx - 2, ky + 12, 26, Math.PI / 2 + (i - 3) * 0.08, i % 3 === 0 ? '#b5866a' : '#bcc4c1'); }
      // 冰箱/储物柜
      fillRR(c, 480, 3040, 90, 50, 3, '#362d35', '#100b0e', 1.8); fillRR(c, 486, 3046, 78, 38, 2, '#55444f', 'rgba(220,180,190,.15)', 1.2); line(c, 525, 3048, 525, 3082, '#1c141a', 2); ellipse(c, 518, 3064, 2, 5, '#c2b49c'); ellipse(c, 532, 3064, 2, 5, '#c2b49c');
      // 餐桌（红桌布）
      drawDiningTable(c, 240, 3220, 180, 80, '#6a262e', 5052);
      for (let i = 0; i < 4; i++) { const ax = 246 + (i % 2) * 164, ay = 3230 + Math.floor(i / 2) * 84; ellipse(c, ax, ay, 10, 10, '#4b3036', '#130b0e', 1.2); }
      drawCandleStatic(c, 278, 3250, '#e4d0aa'); drawCandleStatic(c, 382, 3250, '#e4d0aa');
      // 银盖餐盘
      ellipse(c, 330, 3260, 28, 16, '#8a8f8d', '#282c2d', 1.5); ellipse(c, 330, 3254, 20, 9, 'rgba(220,225,220,.2)'); ellipse(c, 330, 3247, 4, 3, '#c7b07a', '#3d2f17', 1);
      // 人偶、照片、头发
      for (let i = 0; i < 4; i++) { drawDollBig(c, 128 + i * 46, 3110 + (i % 2) * 10, 0.55, ['#7a2d36', '#4a2530', '#8a4650', '#3e2733'][i], '#1f1419'); c.strokeStyle = 'rgba(36,25,28,.75)'; c.lineWidth = 1.2; for (let j = 0; j < 6; j++) { c.beginPath(); c.moveTo(128 + i * 46 + (j - 2.5) * 3, 3122 + (i % 2) * 10); c.quadraticCurveTo(128 + i * 46 + (j - 2.5) * 5, 3144, 126 + i * 46 + (j - 2.5) * 3, 3160); c.stroke(); } }
      // 地上的托盘 & 血迹
      ellipse(c, 130, 3220, 30, 16, '#4d3539', '#150c0f', 1.5); ellipse(c, 130, 3220, 22, 10, '#76605d');
      // 1051 吃人的房间
      roomBase(c, rx, y, rw, h, pk2, { bulb: null, stainsN: 2, stains: ['#141018', '#191018'], bulbDark: true });
      // 暗色触须与空盘
      c.fillStyle = '#060609'; c.fillRect(690, 3040, 410, 350);
      c.save(); c.strokeStyle = 'rgba(3,3,6,.95)'; c.lineWidth = 16; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const ex = 720 + i * 42; c.beginPath(); c.moveTo(ex, 3090); c.quadraticCurveTo(ex + (i % 2 ? 40 : -40), 3210, ex + (i - 4) * 8, 3385); c.stroke(); }
      c.restore();
      for (let i = 0; i < 5; i++) { ellipse(c, 830 + i * 38, 3330 + (i % 2) * 14, 15, 7, '#202128', '#08090c', 1.2); ellipse(c, 830 + i * 38, 3329, 10, 4, '#3b3e45'); }
      return;
    }
    if (f === 4) {
      // 1044
      const rd = rng(1044);
      roomBase(c, lx, y, 510, h, pk, { bulb: '#e8c788', stainsN: 6, stains: ['#3b2d2c', '#402927', '#34323a'] });
      // 卫生间 nook 地砖
      c.save(); c.fillStyle = 'rgba(68,92,98,.26)'; c.fillRect(482, 3640, 108, 130); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; for (let xx = 482; xx < 590; xx += 24) { c.beginPath(); c.moveTo(xx, 3640); c.lineTo(xx, 3770); c.stroke(); } for (let yy = 3640; yy < 3770; yy += 24) { c.beginPath(); c.moveTo(482, yy); c.lineTo(590, yy); c.stroke(); } c.restore();
      c.fillStyle = '#45424b'; c.fillRect(470, 3640, 12, 130);
      // 卫生间镜子
      fillRR(c, 520, 3650, 56, 44, 2, '#3a4853', '#151c22', 2); fillRR(c, 525, 3655, 46, 34, 1, 'rgba(150,190,200,.25)', 'rgba(200,230,235,.25)', 1);
      // 洗手池
      fillRR(c, 498, 3700, 34, 22, 3, '#b8bfbe', '#2d3336', 1.2); ellipse(c, 515, 3707, 9, 5, '#5e6e72');
      // 电视柜+电视
      drawTVSet(c, 136, 3644, 118, 42);
      // 沙发
      drawSofa(c, 285, 3650, 120, 70, '#3e3b48', '#55505e');
      // 厨房台面
      fillRR(c, 84, 3910, 120, 72, 2, '#38332f', '#0f0b09', 1.8); fillRR(c, 88, 3914, 112, 26, 2, '#59514a', 'rgba(0,0,0,.25)', 1);
      ellipse(c, 112, 3927, 13, 8, '#1c1918', '#0b0909', 1.4); ellipse(c, 160, 3927, 13, 8, '#1c1918', '#0b0909', 1.4); fillRR(c, 96, 3950, 70, 22, 2, '#443c36', '#0f0d0c', 1); drawKnife(c, 110, 3956, 28, 0.05, '#bfc5c0');
      // 红色被褥床
      drawBed(c, 350, 3850, 120, 80, '#86383a', '#d7c7b6');
      // 床头小柜/电子钟
      fillRR(c, 340, 3935, 18, 18, 2, '#3f332d', '#120c0a', 1.2); fillRR(c, 344, 3939, 10, 5, 1, '#131b21'); txt(c, '00:00', 349, 3941.5, { size: 4, color: '#8fd8cc' });
      // 深卧室的门
      fillRR(c, 418, 3640, 50, 16, 1, '#312721', '#0d0907', 1.6); fillRR(c, 422, 3642, 42, 12, 1, '#5b4434', 'rgba(0,0,0,.4)', 1.2); ellipse(c, 456, 3649, 2, 2, '#c5a66f');
      c.strokeStyle = 'rgba(24,16,14,.65)'; c.lineWidth = 1.2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(434 + i * 5, 3650); c.lineTo(438 + i * 5, 3676 + (i % 2) * 5); c.stroke(); }
      // 墙上的水渍、污痕与“最好的演员”纸条
      fillRR(c, 260, 3650, 16, 22, 1, '#a69677', 'rgba(50,40,30,.4)', 1); c.fillStyle = 'rgba(50,40,30,.45)'; for (let i = 0; i < 3; i++) c.fillRect(263, 3655 + i * 5, 10, 1);
      // 头盔小桌
      fillRR(c, 270, 3934, 34, 24, 3, '#35302d', '#0e0b09', 1.4); ellipse(c, 287, 3937, 13, 8, '#6e757a', '#15191c', 1.5); ellipse(c, 287, 3934, 8, 5, 'rgba(200,215,220,.25)');
      // 黑盒小桌
      fillRR(c, 500, 3880, 42, 28, 3, '#3f322b', '#110c09', 1.4); fillRR(c, 509, 3876, 24, 20, 2, '#0b0c10', 'rgba(220,180,110,.45)', 1.4); ellipse(c, 521, 3886, 3, 3, '#d6ad6c');
      // 1041
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#8e9bac', stainsN: 5, stains: ['#3d3c43', '#47383d'] });
      fillRR(c, 760, 3700, 90, 60, 3, '#363b44', '#101319', 1.5); line(c, 770, 3710, 840, 3750, 'rgba(200,205,190,.25)', 3); line(c, 840, 3710, 770, 3750, 'rgba(200,205,190,.25)', 3);
      fillRR(c, 900, 3640, 150, 55, 2, '#2c3039', '#0e1116', 1.5); drawBed(c, 890, 3780, 160, 120, '#4b4d59', '#a7a6a0'); drawBed(c, 880, 3768, 180, 140, 'rgba(60,70,84,.35)', 'rgba(0,0,0,0)');
      // 墙上的儿童画
      fillRR(c, 700, 3870, 120, 82, 2, '#c7b79d', 'rgba(60,45,35,.5)', 1.4);
      c.save(); c.strokeStyle = 'rgba(34,29,27,.8)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const bx = 718 + i * 25; c.beginPath(); c.moveTo(bx, 3938); c.lineTo(bx, 3914); c.stroke(); ellipse(c, bx, 3908, 10, 14, 'rgba(30,28,26,.65)'); } for (let i = 0; i < 5; i++) { ellipse(c, 712 + i * 22, 3942, 3, 5, 'rgba(30,28,26,.55)'); line(c, 712 + i * 22, 3938, 712 + i * 22, 3928, 'rgba(30,28,26,.55)', 1.5); } c.restore(); txt(c, '新家', 760, 3882, { size: 11, color: 'rgba(55,43,34,.8)', font: SERIF });
      return;
    }
    if (f === 3) {
      // 1031 孟诗家
      roomBase(c, lx, y, 510, h, pk, { bulb: '#f0c482', stainsN: 3, stains: ['#4a3a2e', '#4e3430'] });
      // 厨房台面
      fillRR(c, 84, 4240, 110, 56, 2, '#453a2f', '#130e0b', 1.8); fillRR(c, 88, 4244, 102, 22, 2, '#70604d', 'rgba(0,0,0,.25)', 1); ellipse(c, 118, 4255, 13, 8, '#201c19', '#0a0908', 1.3); fillRR(c, 144, 4247, 28, 15, 4, '#859092', '#272e30', 1.2);
      // 电闸/保险丝盒
      fillRR(c, 112, 4312, 38, 28, 2, '#5c5c5a', '#1b1b1a', 1.6); fillRR(c, 117, 4317, 28, 18, 1, '#252a2c'); ellipse(c, 126, 4324, 2.5, 2.5, '#b34a44'); ellipse(c, 136, 4324, 2.5, 2.5, '#3e4546'); c.strokeStyle = 'rgba(200,180,130,.4)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(112, 4335); c.lineTo(104, 4342); c.lineTo(101, 4333); c.stroke();
      // 上锁卧室/冰柜
      fillRR(c, 470, 4240, 100, 60, 3, '#3e3330', '#130d0c', 2); fillRR(c, 476, 4246, 88, 48, 2, '#51413b', 'rgba(220,190,150,.15)', 1.4);
      fillRR(c, 492, 4258, 56, 32, 3, '#1b222a', 'rgba(180,200,210,.24)', 1.2); c.fillStyle = 'rgba(40,38,40,.9)'; c.fillRect(498, 4264, 44, 20); ellipse(c, 532, 4270, 5, 6, '#7a7e81');
      fillRR(c, 493, 4274, 9, 11, 2, '#a58a5b', '#2f230f', 1.2); // 挂锁
      // 餐桌
      drawDiningTable(c, 250, 4430, 120, 60, '#5b463c', 3131);
      drawCandleStatic(c, 274, 4454, '#c94a45'); drawCandleStatic(c, 342, 4454, '#c94a45');
      // 墙上照片
      fillRR(c, 270, 4250, 48, 36, 2, '#c7b596', '#4c3926', 2); c.fillStyle = 'rgba(85,75,65,.5)'; for (let i = 0; i < 3; i++) ellipse(c, 282 + i * 12, 4262, 4, 6, 'rgba(85,75,65,.45)'); c.fillRect(275, 4270, 38, 3);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(493, 4320, 56, 3); txt(c, '冰柜', 520, 4314, { size: 9, color: 'rgba(220,205,185,.35)' });
      // 1034 哭的房间
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#8d7b71', stainsN: 6, stains: ['#3b1f26', '#2f2a30', '#362a2f'] });
      // 满地符纸 & 白米
      const rd = rng(1034);
      for (let i = 0; i < 22; i++) drawTalisman(c, 710 + rd() * 370, 4260 + rd() * 300, 12, 34, (rd() - 0.5) * 1.6, i + 7);
      c.fillStyle = 'rgba(215,206,186,.35)'; for (let i = 0; i < 50; i++) c.fillRect(720 + rd() * 360, 4280 + rd() * 290, 2.5, 1.5);
      // 贴符的封窗（顶墙）
      fillRR(c, 690, 4240, 100, 56, 2, '#2d2a31', '#0f0c10', 1.5); fillRR(c, 696, 4246, 88, 44, 1, '#191b22', 'rgba(180,185,190,.18)', 1.2); line(c, 740, 4246, 740, 4290, '#3d3c3c', 4); line(c, 696, 4268, 784, 4268, '#3d3c3c', 4); drawTalisman(c, 712, 4258, 12, 32, 0.1, 34); drawTalisman(c, 762, 4272, 12, 32, -0.12, 35);
      // 灵坛
      fillRR(c, 900, 4240, 140, 56, 2, '#3b1f22', '#140a0b', 1.8); c.fillStyle = '#5d252b'; c.fillRect(904, 4244, 132, 22);
      fillRR(c, 956, 4250, 28, 26, 2, '#252128', 'rgba(225,200,160,.35)', 1.2); txt(c, '哭', 970, 4264, { size: 13, color: 'rgba(230,205,180,.7)', font: SERIF });
      drawCandleStatic(c, 928, 4286, '#d04c46'); drawCandleStatic(c, 1012, 4286, '#d04c46');
      ellipse(c, 944, 4278, 11, 5, '#b9ae97'); ellipse(c, 998, 4278, 11, 5, '#b9ae97');
      // 碎纸人
      for (let i = 0; i < 5; i++) drawPaperDoll(c, 800 + i * 44 + (i % 2) * 8, 4460 + (i % 3) * 26, 0.8, i % 2 ? '#d4cab4' : '#bab19c');
      // 手印
      for (let i = 0; i < 8; i++) { const hx = 730 + rd() * 330, hy = 4330 + rd() * 170; c.fillStyle = 'rgba(180,182,188,.22)'; ellipse(c, hx, hy, 4, 5, 'rgba(180,182,188,.22)'); for (let k = 0; k < 4; k++) ellipse(c, hx - 5 + k * 3.2, hy - 7, 1.4, 3, 'rgba(180,182,188,.2)'); }
      return;
    }
    if (f === 2) {
      // 1021 储物间
      roomBase(c, lx, y, 510, h, pk, { bulb: '#d8c08c', stainsN: 3, stains: ['#4c4238', '#3f3933'] });
      // 纸箱堆
      for (let i = 0; i < 5; i++) { const bx = 250 + (i % 3) * 46 + (i > 2 ? -22 : 0), by = 5010 - (i > 2 ? 34 : 0); fillRR(c, bx + 3, by + 4, 44, 42, 2, 'rgba(0,0,0,.32)'); fillRR(c, bx, by, 44, 42, 2, i % 2 ? '#7c6245' : '#876b4d', '#2f2116', 1.4); c.fillStyle = 'rgba(50,35,22,.3)'; c.fillRect(bx, by + 19, 44, 5); c.fillStyle = 'rgba(40,28,18,.5)'; c.fillRect(bx + 17, by + 4, 9, 10); }
      fillRR(c, 280, 5150, 120, 26, 2, '#715a40', '#2b1e13', 1.2); // 矮箱
      // 铁架
      c.fillStyle = '#303942'; c.fillRect(90, 5000, 100, 6); c.fillRect(90, 5060, 100, 6); c.fillRect(90, 5120, 100, 6); c.fillRect(94, 5000, 5, 160); c.fillRect(180, 5000, 5, 160);
      for (let i = 0; i < 4; i++) { fillRR(c, 104 + i * 20, 4974, 15, 24, 2, ['#9a7f59', '#5a7b79', '#93706a', '#c5b28e'][i], 'rgba(30,20,15,.5)', 1); fillRR(c, 104 + i * 20, 5042, 15, 18, 2, ['#756d61', '#a78c68', '#6e8392', '#887060'][i], 'rgba(30,20,15,.5)', 1); }
      fillRR(c, 430, 5000, 100, 170, 2, '#5b4a39', '#1f160f', 1.5); fillRR(c, 438, 5008, 84, 154, 1, 'rgba(112,91,68,.35)', 'rgba(0,0,0,.25)', 1);
      // 1024 空房
      roomBase(c, rx, y, rw, h, pk2, { bulb: '#8d9ba7', stainsN: 4, stains: ['#43454c', '#3c4048'] });
      drawCabinet(c, 720, 4840, 140, 56, '#303640');
      for (let i = 0; i < 5; i++) { const bx = 760 + hash(i, 24) * 200, by = 4950 + hash(i, 25) * 110; ellipse(c, bx, by, 16 + hash(i, 26) * 15, 5 + hash(i, 27) * 5, 'rgba(78,74,70,.4)'); }
      drawBench(c, 880, 5070, 120, 22);
      c.strokeStyle = 'rgba(190,200,205,.12)'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(700 + i * 50, 4860); c.lineTo(740 + i * 50, 4920); c.moveTo(740 + i * 50, 4860); c.lineTo(700 + i * 50, 4920); c.stroke(); }
      return;
    }
    // 1F
    roomBase(c, lx, y, 510, h, pk, { bulb: '#d7bd8e', tiles: true, stainsN: 3, stains: ['#45433f', '#3d3b3a'] });
    // 铁门（顶墙边）
    c.save(); c.fillStyle = '#1c232b'; c.fillRect(120, 5440, 420, 128); c.strokeStyle = '#586571'; c.lineWidth = 4;
    for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(138 + i * 34, 5458); c.lineTo(138 + i * 34, 5558); c.stroke(); }
    c.beginPath(); c.moveTo(120, 5470); c.lineTo(540, 5470); c.moveTo(120, 5550); c.lineTo(540, 5550); c.stroke();
    c.strokeStyle = '#615a4b'; c.lineWidth = 5; c.beginPath(); c.moveTo(300, 5490); c.quadraticCurveTo(320, 5558, 380, 5510); c.quadraticCurveTo(410, 5492, 402, 5540); c.stroke(); fillRR(c, 366, 5522, 22, 24, 4, '#6e644f', '#1a1510', 1.5); ellipse(c, 377, 5534, 4, 5, '#111');
    txt(c, '幸福小区 · 一号公寓', 330, 5460, { size: 13, weight: 600, color: '#d7bd8f', font: SERIF, spacing: 3 }); c.restore();
    // 信箱
    for (let i = 0; i < 8; i++) { const bx = 548 - (i % 4) * 30 - 0; const mx = 540 - (i % 4) * 30, my = 5464 + Math.floor(i / 4) * 28; if (i < 4) { } }
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const mx = 548 + k * 1; }
    // 将 mailbox 放到房间右侧墙面（门洞上方过道处）：用 x=80+? 实际画在 550..582 太窄，改画在左房下侧墙上方 100..330,y=5600 排成一排
    for (let i = 0; i < 8; i++) { const mx = 100 + i * 31, my = 5588; if (mx > 300 && mx < 360) continue; fillRR(c, mx, my, 26, 20, 1.5, '#3e4b57', '#0d1319', 1.2); c.fillStyle = '#101923'; c.fillRect(mx + 4, my + 5, 18, 3); txt(c, '10' + (41 + i), mx + 13, my + 15, { size: 5.5, color: 'rgba(215,198,165,.55)' }); }
    drawBench(c, 110, 5680, 140, 24);
    // 右房 配电
    roomBase(c, rx, y, rw, h, pk2, { bulb: '#8ea7aa', tiles: true, stainsN: 4, stains: ['#3c454b', '#383e45'] });
    fillRR(c, 860, 5440, 180, 82, 2, '#303b42', '#0d1318', 1.8);
    for (let i = 0; i < 5; i++) { const bx = 870 + i * 33; fillRR(c, bx, 5450, 25, 55, 2, '#424f57', 'rgba(170,200,205,.2)', 1.1); ellipse(c, bx + 12, 5463, 6, 6, '#141c21', 'rgba(160,190,190,.4)', 1); line(c, bx + 12, 5463, bx + 16, 5458, '#b8c4bd', 1.5); c.fillStyle = i % 2 ? '#b1544e' : '#5f9b93'; c.fillRect(bx + 5, 5478 + i * 3, 15, 4); c.fillStyle = '#171e22'; c.fillRect(bx + 6, 5490, 13, 3); }
    c.strokeStyle = '#8e4a47'; c.lineWidth = 2; c.beginPath(); c.moveTo(880, 5526); c.quadraticCurveTo(920, 5552, 1000, 5514); c.stroke(); ellipse(c, 1048, 5496, 9, 9, '#6d2d2d', '#200c0d', 1.5);
    // 杂物
    fillRR(c, 720, 5620, 60, 80, 3, '#2c353e', '#0b1015', 1.4); fillRR(c, 814, 5650, 82, 50, 3, '#313942', '#0b1015', 1.4);
  }
  function drawCabinet(c, x, y, w, h, col) {
    fillRR(c, x + 3, y + 4, w, h, 2, 'rgba(0,0,0,.3)');
    fillRR(c, x, y, w, h, 2, col || '#3a2f28', '#110c0a', 1.6);
    fillRR(c, x + 4, y + 4, w - 8, h - 8, 1, 'rgba(255,255,255,.045)', 'rgba(0,0,0,.25)', 1);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + w / 2 - 1, y + 4, 2, h - 8);
  }
  function drawEyeBase(c, x, y, rx, ry) {
    ellipse(c, x, y, rx, ry, '#090b0f', 'rgba(130,80,80,.45)', 1.3);
    ellipse(c, x, y, rx * 0.55, ry * 0.72, 'rgba(110,52,58,.75)'); ellipse(c, x, y, rx * 0.24, ry * 0.4, '#050506');
    ellipse(c, x - rx * 0.22, y - ry * 0.22, 1.8, 1.8, 'rgba(235,225,210,.6)');
  }

  // -------------------- 表世界 · 老城区 --------------------
  function drawRealworldStatic(c) {
    c.fillStyle = '#121a23'; c.fillRect(0, 0, RW_W, H);
    // 远景天空带
    const sky = c.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, '#243544'); sky.addColorStop(0.55, '#394653'); sky.addColorStop(1, '#1a222d');
    c.fillStyle = sky; c.fillRect(0, 0, RW_W, 390);
    // 远处楼群剪影
    for (let i = 0; i < 26; i++) { const bw = 40 + hash(i, 1) * 60, bh = 40 + hash(i, 2) * 110, bx = i * 100 + hash(i, 3) * 24; c.fillStyle = mix('#14202b', '#1e2c39', hash(i, 4)); c.fillRect(bx, 350 - bh, bw, bh + 40); for (let k = 0; k < 10; k++) if (hash(i * 3 + 1, k + 4) > 0.6) { c.fillStyle = 'rgba(226,188,126,.2)'; c.fillRect(bx + 6 + (k % 4) * (bw - 16) / 4, 350 - bh + 10 + Math.floor(k / 4) * 22, 6, 10); } }
    // 人行道 & 马路
    c.fillStyle = '#2a343e'; c.fillRect(0, 345, RW_W, 95);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 350, RW_W, 8); c.fillRect(0, 430, RW_W, 12);
    c.save(); c.strokeStyle = 'rgba(190,210,218,.07)'; c.lineWidth = 1; for (let x = 0; x < RW_W; x += 58) { c.beginPath(); c.moveTo(x, 358); c.lineTo(x, 430); c.stroke(); } for (let y = 382; y < 430; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(RW_W, y); c.stroke(); } c.restore();
    c.fillStyle = '#19212b'; c.fillRect(0, 440, RW_W, 280);
    c.fillStyle = 'rgba(225,213,190,.3)'; c.fillRect(0, 455, RW_W, 2);
    // 车道线
    for (let x = 20; x < RW_W; x += 110) { if (x > 640 && x < 940) continue; c.fillStyle = 'rgba(211,195,143,.36)'; c.fillRect(x, 586, 52, 5); }
    // 路面标线“北街”
    c.save(); c.translate(690, 620); c.rotate(0); txt(c, '北 街', 0, 0, { size: 46, weight: 700, color: 'rgba(220,210,190,.07)', spacing: 18 }); c.restore();
    // 斑马线
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(220,224,214,.13)'; c.fillRect(708, 472 + i * 26, 64, 13); }
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(220,224,214,.11)'; c.fillRect(1500, 472 + i * 26, 60, 13); }
    // 出租车/水面反光
    drawPuddle(c, 340, 532, 78, 18, '#e0a66a'); drawPuddle(c, 1050, 610, 92, 20, '#7bb9c8'); drawPuddle(c, 1500, 540, 70, 16, '#d47e72'); drawPuddle(c, 2090, 570, 86, 19, '#cfb27a'); drawPuddle(c, 2470, 640, 64, 15, '#8d9fb5');
    // 建筑
    drawApartment(c, { x: 50, y: 80, w: 250, h: 270, label: '出租屋', entranceX: 170, seed: 101, roofA: '#273442', roofB: '#151e29', accent: '#d2ad76' });
    drawRuinedShop(c, 340, 100, 250, 250);
    drawShop(c, { x: 640, y: 90, w: 300, h: 260, name: '幸福路派出所', sub: '有困难 · 找警察', entranceX: 790, color: '#7faad6', color2: '#dbeaff', kind: 'store', seed: 203 });
    // 派出所徽章
    ellipse(c, 668, 138, 9, 9, '#c9d8e5', '#293d50', 1.5); ellipse(c, 668, 138, 4, 4, '#c55c55');
    drawShop(c, { x: 990, y: 80, w: 330, h: 270, name: '深空科技体验馆', sub: '完美人生 · 第六次内测', entranceX: 1165, color: '#8fd2e2', color2: '#e8f8ff', kind: 'video', seed: 207 });
    drawFilmSet(c, 1370, 70, 350, 280);
    drawApartment(c, { x: 1770, y: 80, w: 320, h: 270, label: '北街21号院', entranceX: 1910, seed: 303, roofA: '#2c333d', roofB: '#181d25', accent: '#d7b17b' });
    drawApartment(c, { x: 2160, y: 90, w: 350, h: 260, label: '幸福福利院（旧址）', entranceX: 2335, seed: 404, roofA: '#252e3a', roofB: '#141a23', accent: '#a9b2b7' });
    // 树（种在楼与楼之间，靠后）
    [[315, 345, 0.72, 0], [965, 347, 0.72, 1], [1345, 345, 0.78, 0], [1740, 347, 0.72, 1], [2135, 348, 0.7, 0]].forEach((t, i) => drawTree(c, t[0], t[1], t[2], t[3], i + 2));
    // 福利院旁的老树和围栏
    drawTree(c, 2535, 352, 0.9, 1, 77); drawTree(c, 2185, 358, 0.62, 0, 78);
    for (let x = 2360; x < 2580; x += 22) { line(c, x, 430, x, 394, '#3b4853', 3); } line(c, 2350, 396, 2580, 396, '#4c5b66', 3);
    // 派出所警用摩托
    drawMoto(c, 885, 402, '#7f9db8'); drawMoto(c, 970, 415, '#8a4b4b');
    // 电影片场灯架/设备
    for (let i = 0; i < 3; i++) drawFilmLight(c, 1410 + i * 130, 365, i % 2 ? '#f0d191' : '#f1a27d');
    // 街道家具
    drawBench(c, 1200, 352, 120, 22); drawBench(c, 2080, 350, 130, 22); drawBench(c, 510, 352, 110, 22);
    // 行道树/路灯（路缘）
    const lamps = [[75, 430, '#f3ba74'], [630, 432, '#f2c27c'], [1360, 432, '#f0bb7e'], [1760, 432, '#f0bb7e'], [2140, 432, '#efb77a'], [2560, 432, '#eeb277']];
    lamps.forEach(l => drawLampStatic(c, l[0], l[1], l[2]));
    // 垃圾桶/路牌/报刊亭等
    fillRR(c, 302, 386, 28, 34, 3, '#2e3f42', '#0c1316', 1.4); fillRR(c, 300, 382, 32, 7, 2, '#465c5d', '#0c1316', 1.2);
    fillRR(c, 1325, 356, 36, 46, 2, '#2a3b46', '#0b1218', 1.5); fillRR(c, 1330, 362, 26, 20, 1, '#5a7e8e', 'rgba(200,230,235,.35)', 1);
    // 路牌
    line(c, 1450, 445, 1450, 395, '#6e7e88', 3); fillRR(c, 1430, 384, 80, 18, 2, '#2f4859', 'rgba(200,225,235,.35)', 1); txt(c, '北 街', 1470, 393.5, { size: 10, color: '#dce8e8', spacing: 2 });
    // 右侧尽头暗角
    const eg = c.createLinearGradient(RW_W - 140, 0, RW_W, 0); eg.addColorStop(0, 'rgba(4,7,12,0)'); eg.addColorStop(1, 'rgba(4,7,12,.55)'); c.fillStyle = eg; c.fillRect(RW_W - 140, 0, 140, H);
  }
  function drawRuinedShop(c, x, y, w, h) {
    fillRR(c, x + 8, y + 10, w, h, 4, 'rgba(0,0,0,.45)');
    fillRR(c, x, y, w, h, 4, '#1e1b1d', '#080708', 2.2);
    // 焦黑屋顶
    c.save(); c.beginPath(); rr(c, x + 6, y + 6, w - 12, h - 94, 3); c.clip();
    c.fillStyle = '#282224'; c.fillRect(x, y, w, h - 88);
    for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? 'rgba(0,0,0,.45)' : 'rgba(150,110,80,.15)'; c.lineWidth = 3 + (i % 3); c.beginPath(); c.moveTo(x + 10 + i * 28, y + 30 + (i % 3) * 20); c.lineTo(x + 38 + i * 26, y + h - 110); c.stroke(); }
    for (let i = 0; i < 16; i++) ellipse(c, x + 14 + hash(i, 71) * (w - 28), y + 16 + hash(i, 72) * (h - 120), 9 + hash(i, 73) * 18, 6 + hash(i, 74) * 10, 'rgba(8,7,8,.55)');
    c.restore();
    // 立面
    c.fillStyle = '#171416'; c.fillRect(x + 4, y + h - 92, w - 8, 88);
    for (let i = 0; i < 4; i++) { const wx = x + 22 + i * 54; c.fillStyle = '#09090b'; c.fillRect(wx, y + h - 74, 32, 38); c.strokeStyle = 'rgba(160,120,85,.25)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(wx, y + h - 68); c.lineTo(wx + 30, y + h - 42); c.moveTo(wx + 30, y + h - 70); c.lineTo(wx + 4, y + h - 38); c.stroke(); if (i === 1) { fillRR(c, wx, y + h - 88, 32, 12, 1, '#d2b377', '#2a2014', 1); txt(c, '来生', wx + 16, y + h - 82, { size: 9, color: '#2c2012', weight: 600 }); } }
    fillRR(c, x + 30, y + h - 92, 190, 30, 2, '#0c0c0f', 'rgba(195,120,90,.35)', 1.4);
    txt(c, '来 生 旧 货 店', x + 125, y + h - 76, { size: 21, weight: 600, color: 'rgba(206,160,118,.65)', font: SERIF, spacing: 2 });
    // 警戒线
    c.save(); c.strokeStyle = 'rgba(219,195,75,.55)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 8, y + h - 12); c.quadraticCurveTo(x + w / 2, y + h + 8, x + w + 10, y + h - 16); c.stroke(); c.restore();
    fillRR(c, x + 100, y + h + 4, 50, 24, 2, '#b99c4e', '#2d2513', 1); txt(c, '危险', x + 125, y + h + 16, { size: 10, color: '#241b0d', weight: 600, spacing: 2 });
  }
  function drawMoto(c, x, y, col) {
    c.save(); c.translate(x, y);
    ellipse(c, 2, 6, 24, 6, 'rgba(0,0,0,.3)');
    ellipse(c, -15, 2, 8, 8, '#151a1f', '#566572', 2); ellipse(c, 17, 2, 8, 8, '#151a1f', '#566572', 2);
    fillRR(c, -11, -10, 26, 12, 4, col, '#16202a', 1.5); fillRR(c, -2, -18, 12, 10, 3, '#202b35', '#5d7285', 1.2); line(c, -12, -12, -19, -23, '#7e8d99', 2.5); ellipse(c, -20, -24, 5, 3, '#283643');
    ellipse(c, 14, -15, 4, 4, '#f2d492', '#40301a', 1); c.restore();
  }
  function drawFilmSet(c, x, y, w, h) {
    fillRR(c, x + 8, y + 10, w, h, 4, 'rgba(0,0,0,.45)');
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#2b2029'); g.addColorStop(0.6, '#201a24'); g.addColorStop(1, '#141218');
    fillRR(c, x, y, w, h, 4, g, '#08070c', 2.2);
    // 屋顶
    c.fillStyle = '#1b1720'; c.fillRect(x + 6, y + 6, w - 12, h - 108);
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 10 + i * 85, y + 8, 3, h - 112); }
    // 顶牌
    fillRR(c, x + 28, y + 18, w - 56, 40, 3, '#100c13', 'rgba(226,170,190,.55)', 1.8);
    txt(c, '北街 15 号院 · 恶之花', x + w / 2, y + 38, { size: 22, weight: 600, color: '#edcbd4', font: SERIF, spacing: 2 });
    // 红色帷幕 / 布景
    fillRR(c, x + 18, y + 72, w - 36, h - 194, 3, '#2b1821', 'rgba(0,0,0,.4)', 1.5);
    for (let i = 0; i < 2; i++) drawPoster(c, x + 32 + i * 90, y + 86, 74, 102, i === 0 ? '恶之花' : '人体拼图', i === 0 ? '#8e3b46' : '#594455', i === 0 ? '真实悬案改编' : '别给凶手假结局');
    // 场记板/剧组海报
    fillRR(c, x + 220, y + 86, 100, 126, 2, '#1e1a21', 'rgba(190,170,140,.25)', 1.5);
    c.save(); c.fillStyle = '#cfc4b3'; c.beginPath(); c.moveTo(x + 232, y + 98); c.lineTo(x + 308, y + 98); c.lineTo(x + 300, y + 112); c.lineTo(x + 224, y + 112); c.closePath(); c.fill(); c.fillStyle = '#1a181b'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + 238 + i * 15, y + 98); c.lineTo(x + 242 + i * 15, y + 98); c.lineTo(x + 236 + i * 15, y + 112); c.lineTo(x + 232 + i * 15, y + 112); c.closePath(); c.fill(); } c.restore();
    txt(c, 'CUT', x + 270, y + 132, { size: 22, weight: 700, color: 'rgba(224,149,144,.8)', spacing: 3 });
    txt(c, '第 1 场 · 第 2 镜', x + 270, y + 154, { size: 10, color: 'rgba(225,212,190,.55)', spacing: 1 });
    fillRR(c, x + 232, y + 166, 76, 30, 2, '#6b2b32', 'rgba(255,200,190,.25)', 1); txt(c, '拍摄中', x + 270, y + 181, { size: 12, color: '#f2d7c6', spacing: 2 });
    // 立面/入口
    c.fillStyle = '#16131a'; c.fillRect(x + 4, y + h - 104, w - 8, 100);
    fillRR(c, x + w / 2 - 38, y + h - 96, 76, 96, 3, '#0b090e', 'rgba(205,140,150,.35)', 1.5); fillRR(c, x + w / 2 - 31, y + h - 89, 62, 89, 2, '#3a1e29', 'rgba(0,0,0,.4)', 1);
    txt(c, '15', x + w / 2, y + h - 54, { size: 28, weight: 600, color: 'rgba(230,190,160,.55)', font: SERIF });
    [x + 40, x + w - 40].forEach((px, i) => { drawPoster(c, px - 26, y + h - 92, 52, 74, i ? '双生' : '真相', i ? '#4a3d55' : '#5e2a32', i ? '一人分饰两角' : '我们只要真相'); });
  }
  function drawPoster(c, x, y, w, h, title, col, sub) {
    fillRR(c, x + 2, y + 3, w, h, 2, 'rgba(0,0,0,.35)');
    fillRR(c, x, y, w, h, 2, col, 'rgba(235,220,200,.25)', 1.4);
    txt(c, title, x + w / 2, y + h * 0.36, { size: 16, weight: 600, color: '#f0e2d0', font: SERIF, spacing: 1 });
    txt(c, sub || '', x + w / 2, y + h * 0.68, { size: 8.5, color: 'rgba(242,226,210,.7)', spacing: 0.5 });
    fillRR(c, x + 8, y + h - 14, w - 16, 4, 1, 'rgba(240,220,190,.25)');
  }
  function drawFilmLight(c, x, y, col) {
    line(c, x, y + 6, x - 14, y + 34, '#263540', 3); line(c, x, y + 6, x + 14, y + 34, '#263540', 3); line(c, x, y + 6, x, y + 38, '#263540', 3);
    fillRR(c, x - 20, y - 14, 40, 24, 4, '#28353f', '#091016', 1.5); ellipse(c, x, y - 2, 13, 10, col, 'rgba(255,250,230,.4)', 1.5);
  }

  C.registerInterior('apartment', drawApartmentStatic);
  C.registerInterior('realworld', drawRealworldStatic);

  // 运行时需要的静态辅助坐标
  window.__APT_ROOMS__ = { y: 40, h: 350, lx: 80, rx: 690, rw: 410 };
  window.__STATIC_ART__ = { drawEyeBase, drawPatchIcon };
})();
