/* ============================================================
   完美人生：里世界 — 室内静态缓存、动态场景、光照、实体与标题画面
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, C = window.GameRenderCore;
  const { W, H, WW, WH, TAU, SERIF, SANS, caches, dynWin, mk, hash, rng, clamp, rr, fillRR, strokeRR, rgba, mix, txt, line, ellipse, glow, drawPath, drawPuddle, pushWin, drawTree, drawFence, drawPhoneStatic } = C;

  let grainPattern = null, mistPattern = null;
  const lightCanvas = mk(W, H), lctx = lightCanvas.getContext('2d');
  let frameLights = [];
  const view = { camX: 0, camY: 0 };

  // ============================================================
  // 一、室内静态绘制
  // ============================================================
  function drawShelf(c, x, y, w, h, colors, seed) {
    const rd = rng(seed * 71 + 5);
    fillRR(c, x + 3, y + 5, w, h, 2, 'rgba(0,0,0,.4)');
    fillRR(c, x, y, w, h, 2, '#232d36', '#0a1016', 1.6);
    c.fillStyle = '#182029'; c.fillRect(x + 4, y + 22, w - 8, 4); c.fillRect(x + 4, y + h - 22, w - 8, 4);
    for (let row = 0; row < 2; row++) {
      const by = y + 6 + row * (h / 2);
      for (let px = x + 8; px < x + w - 8; px += 13) {
        const iw = 7 + Math.floor(rd() * 4), ih = 10 + Math.floor(rd() * 13);
        c.fillStyle = colors[Math.floor(rd() * colors.length)];
        c.globalAlpha = 0.8; c.fillRect(px, by + 17 - ih, iw, ih);
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(px, by + 17 - ih, iw, 2);
        c.globalAlpha = 1;
      }
    }
    c.fillStyle = 'rgba(218,200,160,.5)'; c.fillRect(x + 2, y + h - 13, w - 4, 3);
  }

  function drawStoreStatic(c) {
    c.fillStyle = '#05080c'; c.fillRect(0, 0, W, H);
    // 地板
    c.save(); c.beginPath(); c.rect(122, 74, 1036, 616); c.clip();
    for (let y = 74, row = 0; y < 690; y += 48, row++) {
      for (let x = 122, col = 0; x < 1158; x += 52, col++) {
        c.fillStyle = (row + col) % 2 ? '#2b2e32' : '#272a2e'; c.fillRect(x, y, 52, 48);
        c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, 52, 48);
      }
    }
    drawPuddle(c, 1055, 585, 48, 14, '#c1a070'); drawPuddle(c, 350, 525, 54, 15, '#7ba8a1'); drawPuddle(c, 690, 420, 44, 11, '#d0a36d');
    // 柜台前地垫
    c.fillStyle = '#1b2c2d'; c.fillRect(588, 622, 104, 68); c.strokeStyle = 'rgba(127,208,192,.25)'; c.lineWidth = 2; c.strokeRect(594, 628, 92, 56);
    c.restore();
    // 墙
    c.fillStyle = '#111921'; c.fillRect(0, 0, W, 74); c.fillRect(0, 0, 122, H); c.fillRect(1158, 0, 122, H);
    c.fillStyle = '#1a252e'; c.fillRect(0, 42, W, 32);
    c.fillStyle = '#334552'; c.fillRect(0, 72, W, 3);
    // 顶墙门店招牌
    fillRR(c, 350, 12, 560, 48, 3, '#091015', 'rgba(230,173,97,.55)', 1.8);
    txt(c, '暖灯便利店', 640, 32, { size: 29, weight: 600, color: '#efbf78', font: SERIF, spacing: 5, shadow: 'rgba(230,173,97,.7)', blur: 12 });
    txt(c, '24H · 关东煮 · 热牛奶 · 一直亮着', 640, 51, { size: 10, color: 'rgba(238,204,150,.65)', spacing: 2 });
    fillRR(c, 1010, 14, 92, 42, 3, '#0c151b', 'rgba(127,208,192,.5)', 1.5);
    txt(c, '24H', 1056, 36, { size: 25, weight: 700, color: '#8edccd', spacing: 2, shadow: '#8edccd', blur: 14 });
    txt(c, '夜里也营业', 1056, 63, { size: 9, color: 'rgba(150,215,205,.55)', spacing: 2 });
    // 侧墙小海报
    fillRR(c, 20, 180, 82, 104, 2, 'rgba(214,196,160,.08)', 'rgba(214,196,160,.22)', 1);
    txt(c, '热', 61, 206, { size: 26, color: 'rgba(239,191,120,.6)', font: SERIF }); txt(c, '牛', 61, 236, { size: 26, color: 'rgba(239,191,120,.6)', font: SERIF }); txt(c, '奶', 61, 266, { size: 26, color: 'rgba(239,191,120,.6)', font: SERIF });
    fillRR(c, 1174, 220, 86, 112, 2, 'rgba(190,205,210,.07)', 'rgba(190,205,210,.18)', 1);
    txt(c, '本店', 1217, 248, { size: 15, color: 'rgba(220,215,200,.62)', spacing: 2 });
    txt(c, '全年', 1217, 274, { size: 15, color: 'rgba(220,215,200,.62)', spacing: 2 });
    txt(c, '无休', 1217, 300, { size: 15, color: 'rgba(220,215,200,.62)', spacing: 2 });
    // 货架
    drawShelf(c, 160, 150, 170, 80, ['#b6874e', '#6b9b93', '#a34b45', '#d3bc8a', '#55748e'], 1);
    drawShelf(c, 160, 270, 170, 80, ['#a14c43', '#d7b16e', '#5f8d87', '#ded2b7', '#746481'], 2);
    drawShelf(c, 160, 390, 170, 70, ['#d5c197', '#7d9c8e', '#ae6e4e', '#9c5a62'], 3);
    drawShelf(c, 930, 150, 170, 80, ['#d9bd83', '#8c6f58', '#a64d45', '#5d8a94', '#d0c1a1'], 4);
    drawShelf(c, 930, 270, 170, 80, ['#728f9e', '#d8b276', '#4f8581', '#deb7b0', '#a66255'], 5);
    drawShelf(c, 930, 390, 170, 70, ['#d2c2a0', '#ba7356', '#7d9a88', '#665b7e'], 6);
    txt(c, '饮品', 245, 143, { size: 11, color: 'rgba(224,210,180,.55)', spacing: 4 });
    txt(c, '泡面 · 关东煮', 1015, 143, { size: 11, color: 'rgba(224,210,180,.55)', spacing: 2 });
    // 冰柜
    fillRR(c, 190, 560, 120, 70, 3, 'rgba(0,0,0,.4)');
    fillRR(c, 190, 560, 120, 70, 3, '#d2d7d2', '#2a3338', 2);
    fillRR(c, 198, 567, 104, 38, 2, '#7cb5b9', 'rgba(255,255,255,.45)', 1.5);
    for (let i = 0; i < 8; i++) { c.fillStyle = ['#e4d5b2', '#c16b63', '#7fae9f', '#ddb461'][i % 4]; c.fillRect(205 + i * 11, 578 + (i % 2) * 7, 7, 14); }
    txt(c, '冰镇 · 回忆', 250, 618, { size: 10, color: '#38484d', spacing: 1.5, weight: 600 });
    // 陈列柜
    fillRR(c, 790, 520, 110, 70, 3, 'rgba(0,0,0,.38)');
    fillRR(c, 790, 520, 110, 70, 3, '#33424d', '#0b1117', 1.6);
    fillRR(c, 797, 527, 96, 36, 2, 'rgba(223,187,135,.24)', 'rgba(223,187,135,.4)', 1.2);
    for (let i = 0; i < 5; i++) { ellipse(c, 812 + i * 18, 548, 8, 6, ['#d4b17c', '#a66d57', '#d7c8a3', '#79947f'][i % 4]); }
    txt(c, '今日热食', 845, 578, { size: 10, color: '#cfc3a8', spacing: 2 });
    // 收银台
    fillRR(c, 533, 154, 250, 86, 3, 'rgba(0,0,0,.45)');
    fillRR(c, 530, 150, 250, 88, 3, '#3a2d28', '#0d0b0a', 2);
    c.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 1; i < 6; i++) { c.fillRect(534 + i * 41, 180, 2, 54); }
    fillRR(c, 530, 150, 250, 26, 3, '#5c5249', '#1c1713', 1.5);
    c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(533, 153, 244, 4);
    txt(c, '暖 灯 便 利', 655, 212, { size: 15, color: 'rgba(223,181,115,.42)', font: SERIF, spacing: 6 });
    // 关东煮
    fillRR(c, 548, 162, 98, 50, 5, '#1e2830', '#0a0e12', 1.6);
    fillRR(c, 552, 165, 90, 32, 3, '#5a3a22', 'rgba(236,176,96,.45)', 1.2);
    c.strokeStyle = 'rgba(20,14,10,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(580, 165); c.lineTo(580, 197); c.moveTo(610, 165); c.lineTo(610, 197); c.moveTo(552, 181); c.lineTo(642, 181); c.stroke();
    for (let i = 0; i < 6; i++) { ellipse(c, 562 + i * 15, 174 + (i % 2) * 8, 6, 4.5, ['#e0c18e', '#b56b50', '#d9cba3'][i % 3]); }
    txt(c, '关东煮', 597, 206, { size: 8.5, color: 'rgba(239,200,140,.75)', spacing: 2 });
    // 收银机
    fillRR(c, 688, 158, 74, 36, 3, '#18222b', '#090d12', 1.5);
    fillRR(c, 696, 163, 42, 17, 1.5, '#16302f', 'rgba(127,208,192,.45)', 1);
    txt(c, '￥ 0.00', 717, 172, { size: 9.5, color: '#8edccd' });
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { c.fillStyle = '#49555f'; c.fillRect(700 + k * 11, 183 + r * 6, 8, 4); }
    ellipse(c, 766, 180, 5, 5, '#b34d48', '#381716', 1);
    // 顶部灯管（装饰）
    fillRR(c, 420, 82, 180, 6, 3, '#f0d7a4', 'rgba(240,215,164,.7)', 1);
    fillRR(c, 680, 82, 180, 6, 3, '#f0d7a4', 'rgba(240,215,164,.7)', 1);
    // 出口地垫
    txt(c, '出 口', 640, 661, { size: 13, color: 'rgba(142,220,205,.8)', spacing: 5 });
    c.strokeStyle = 'rgba(142,220,205,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(626, 676); c.lineTo(640, 686); c.lineTo(654, 676); c.stroke();
  }

  function drawClinicStatic(c) {
    c.fillStyle = '#05090c'; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(122, 74, 1036, 616); c.clip();
    for (let y = 74, row = 0; y < 690; y += 48, row++) for (let x = 122, col = 0; x < 1158; x += 52, col++) {
      c.fillStyle = (row + col) % 2 ? '#253636' : '#213131'; c.fillRect(x, y, 52, 48);
      c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, 52, 48);
    }
    drawPuddle(c, 560, 380, 65, 17, '#5b8880'); drawPuddle(c, 980, 560, 46, 13, '#62837f'); drawPuddle(c, 300, 600, 52, 14, '#4e7a76');
    c.restore();
    // 墙
    c.fillStyle = '#101a1c'; c.fillRect(0, 0, W, 74); c.fillRect(0, 0, 122, H); c.fillRect(1158, 0, 122, H);
    c.fillStyle = '#1a2a29'; c.fillRect(0, 42, W, 32); c.fillStyle = '#3b5855'; c.fillRect(0, 72, W, 3);
    // 招牌
    fillRR(c, 380, 12, 470, 48, 3, '#081012', 'rgba(123,201,181,.55)', 1.8);
    c.fillStyle = '#7bc9b5'; c.fillRect(404, 25, 7, 22); c.fillRect(396.5, 32.5, 22, 7);
    txt(c, '仁 和 诊 所', 640, 33, { size: 27, weight: 600, color: '#a9dfd1', font: SERIF, spacing: 4, shadow: 'rgba(123,201,181,.6)', blur: 10 });
    txt(c, '夜间发热门诊 · 请先登记', 640, 52, { size: 10, color: 'rgba(169,223,209,.65)', spacing: 2 });
    // 墙上宣传画与告示
    fillRR(c, 20, 120, 86, 118, 2, 'rgba(180,215,205,.07)', 'rgba(180,215,205,.22)', 1);
    txt(c, '发热', 63, 150, { size: 20, color: 'rgba(180,220,210,.6)', font: SERIF }); txt(c, '请登记', 63, 178, { size: 15, color: 'rgba(180,220,210,.55)', spacing: 1 });
    c.fillStyle = 'rgba(190,225,215,.3)'; c.fillRect(35, 200, 56, 2); c.fillRect(35, 210, 42, 2);
    fillRR(c, 30, 360, 72, 120, 2, 'rgba(208,190,158,.07)', 'rgba(208,190,158,.22)', 1);
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(218,204,176,.28)'; c.fillRect(42, 386 + i * 18, 48 - (i % 2) * 12, 2.5); }
    txt(c, '处方笺', 63, 376, { size: 13, color: 'rgba(228,209,167,.6)', font: SERIF, spacing: 2 });
    // 挂钟
    ellipse(c, 1128, 44, 20, 20, '#0b1416', '#9ab8ad', 2); ellipse(c, 1128, 44, 16, 16, null, 'rgba(190,220,210,.2)', 1);
    c.strokeStyle = '#d5e0d8'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(1128, 44); c.lineTo(1128, 33); c.stroke(); c.beginPath(); c.moveTo(1128, 44); c.lineTo(1137, 49); c.stroke();
    ellipse(c, 1128, 44, 2, 2, '#c95f58');
    // 接待台
    fillRR(c, 183, 155, 270, 85, 3, 'rgba(0,0,0,.45)');
    fillRR(c, 180, 150, 270, 85, 3, '#2b3b3c', '#0b1213', 2);
    fillRR(c, 180, 150, 270, 24, 3, '#54635f', '#182120', 1.4);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(183, 153, 264, 3);
    txt(c, '挂 号 · 收 费', 315, 196, { size: 17, color: 'rgba(188,222,210,.55)', font: SERIF, spacing: 4 });
    txt(c, '请出示您的遗憾', 315, 217, { size: 9.5, color: 'rgba(190,220,210,.4)', spacing: 2 });
    fillRR(c, 200, 160, 50, 10, 2, '#1a2a2b', 'rgba(127,201,181,.4)', 1);
    txt(c, '值班：阿玲', 225, 165, { size: 6.5, color: '#8ed7c7' });
    // 候诊椅
    for (let i = 0; i < 4; i++) {
      fillRR(c, 186 + i * 52, 424, 42, 48, 4, '#2e4d50', '#0d1819', 1.6);
      fillRR(c, 190 + i * 52, 427, 34, 18, 3, '#3c6062', 'rgba(180,220,215,.18)', 1);
      c.fillStyle = '#6d7d7d'; c.fillRect(190 + i * 52, 470, 6, 8); c.fillRect(218 + i * 52, 470, 6, 8);
    }
    txt(c, '请保持安静', 290, 514, { size: 11, color: 'rgba(188,214,208,.45)', spacing: 4 });
    // 输液架
    line(c, 488, 480, 488, 410, '#7c8f91', 3); line(c, 470, 414, 506, 414, '#7c8f91', 2.5);
    fillRR(c, 478, 416, 12, 22, 4, 'rgba(168,220,214,.4)', 'rgba(210,235,232,.5)', 1); ellipse(c, 488, 482, 11, 4, '#1a2628', '#758a8a', 1.5);
    // 药柜
    fillRR(c, 573, 87, 220, 72, 3, 'rgba(0,0,0,.45)');
    fillRR(c, 570, 84, 220, 72, 3, '#34453f', '#0a1110', 2);
    for (let i = 0; i < 3; i++) {
      fillRR(c, 577 + i * 69, 91, 60, 58, 2, '#40564e', 'rgba(160,200,185,.22)', 1.2);
      fillRR(c, 598 + i * 69, 108, 18, 12, 2, '#182421', 'rgba(160,200,185,.4)', 1);
      txt(c, ['贴', '药', '温'][i], 607 + i * 69, 137, { size: 11, color: 'rgba(192,226,212,.6)', font: SERIF });
      line(c, 602 + i * 69, 114, 612 + i * 69, 114, '#8fb7aa', 1.3);
    }
    fillRR(c, 738, 108, 24, 26, 2, '#0a1212', 'rgba(127,201,181,.6)', 1.3);
    txt(c, '⌘', 750, 121, { size: 14, color: '#8fdccb' });
    txt(c, '药柜 · 3 号', 680, 146, { size: 9.5, color: 'rgba(190,220,210,.45)', spacing: 2.5 });
    // 医生办公桌
    fillRR(c, 863, 164, 220, 80, 3, 'rgba(0,0,0,.42)');
    fillRR(c, 860, 160, 220, 80, 3, '#3b3029', '#0d0b09', 2);
    fillRR(c, 860, 160, 220, 26, 3, '#6a5746', '#1c1611', 1.5);
    txt(c, '医生办公桌', 970, 231, { size: 10, color: 'rgba(223,199,158,.32)', spacing: 3 });
    // 桌面纸张（处方笺）
    c.save(); c.translate(888, 174); c.rotate(-0.07); fillRR(c, 0, 0, 46, 30, 1, '#e5dec8', 'rgba(80,70,55,.5)', 1); c.fillStyle = 'rgba(80,70,55,.45)'; for (let i = 0; i < 4; i++) c.fillRect(5, 6 + i * 5, 32 - (i % 2) * 8, 1.5); ellipse(c, 38, 25, 3, 3, '#a54b44'); c.restore();
    c.save(); c.translate(946, 178); c.rotate(0.06); fillRR(c, 0, 0, 42, 28, 1, '#a9b9ad', 'rgba(30,40,35,.45)', 1); txt(c, '病历', 21, 13, { size: 9, color: '#2a3b35', spacing: 2 }); c.restore();
    // 台灯
    line(c, 1044, 172, 1032, 145, '#7e8e8c', 3); line(c, 1032, 145, 1018, 153, '#7e8e8c', 3);
    ellipse(c, 1016, 156, 13, 6, '#d7bd88', '#4e3d25', 1.4); ellipse(c, 1046, 174, 14, 5, '#1b1b1b', '#677876', 1.2);
    // 检查床与帘子
    fillRR(c, 423, 454, 118, 126, 3, 'rgba(0,0,0,.38)');
    fillRR(c, 420, 450, 120, 130, 4, '#3c5350', '#0b1413', 1.8);
    fillRR(c, 428, 458, 104, 36, 8, '#d5dbcf', 'rgba(40,60,55,.45)', 1.4);
    fillRR(c, 428, 498, 104, 74, 3, '#638b82', 'rgba(15,30,28,.5)', 1.4);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(434, 504, 92, 4); c.fillRect(434, 548, 92, 4);
    c.strokeStyle = 'rgba(190,222,213,.28)'; c.lineWidth = 5; c.beginPath(); c.moveTo(415, 440); c.lineTo(415, 594); c.stroke();
    c.strokeStyle = 'rgba(148,190,181,.28)'; c.lineWidth = 7; c.beginPath(); c.moveTo(432, 445); c.quadraticCurveTo(446, 520, 432, 598); c.stroke();
    ellipse(c, 540, 540, 14, 8, '#1e2c2b', '#516968', 1.2); line(c, 548, 534, 562, 510, '#7b8e8d', 2.5);
    // 推车
    fillRR(c, 960, 362, 150, 50, 2, 'rgba(0,0,0,.35)');
    fillRR(c, 960, 360, 150, 50, 3, '#485d5f', '#0c1415', 1.6);
    for (let i = 0; i < 8; i++) { const bx = 972 + i * 16, bh = 14 + (i * 5) % 9; fillRR(c, bx, 380 - bh, 10, bh, 2, ['#a9c2b9', '#c8b28e', '#819f9b', '#b99583'][i % 4], 'rgba(20,35,33,.4)', 1); fillRR(c, bx + 2, 380 - bh - 3, 6, 4, 1, '#5e6866'); }
    // 出口地垫
    c.fillStyle = '#162a28'; c.fillRect(588, 644, 104, 46); c.strokeStyle = 'rgba(127,208,192,.25)'; c.lineWidth = 1.5; c.strokeRect(594, 650, 92, 34);
    txt(c, '出 口', 640, 668, { size: 13, color: 'rgba(142,220,205,.75)', spacing: 5 });
  }

  function drawPetStatic(c) {
    const w = 1100, h = 660;
    c.fillStyle = '#05080b'; c.fillRect(0, 0, w, h);
    c.save(); c.beginPath(); c.rect(112, 72, 876, 552); c.clip();
    for (let y = 72, row = 0; y < 624; y += 38, row++) {
      for (let x = 112; x < 988; x += 140) {
        const off = (row % 2) * 70;
        c.fillStyle = (row % 3 === 0) ? '#2b2422' : (row % 3 === 1) ? '#2e2724' : '#292320';
        c.fillRect(x + off - 70, y, 140, 38);
        c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1; c.strokeRect(x + off - 70 + .5, y + .5, 140, 38);
      }
    }
    // 地毯
    ellipse(c, 550, 342, 95, 54, '#3c2f37', 'rgba(220,165,190,.25)', 2);
    ellipse(c, 550, 342, 80, 43, null, 'rgba(220,165,190,.18)', 1.3);
    // 爪印
    for (let i = 0; i < 7; i++) {
      const px = 552 + Math.sin(i * 0.8) * 20, py = 602 - i * 36;
      c.fillStyle = 'rgba(225,180,160,.13)'; ellipse(c, px - 5 - (i % 2), py, 4.5, 5.5, 'rgba(225,180,160,.13)'); ellipse(c, px + 6, py - 3, 4.5, 5.5, 'rgba(225,180,160,.13)');
      ellipse(c, px + 1, py + 4, 6, 4.5, 'rgba(225,180,160,.13)');
    }
    c.restore();
    // 墙
    c.fillStyle = '#13171d'; c.fillRect(0, 0, w, 72); c.fillRect(0, 0, 112, h); c.fillRect(988, 0, 112, h);
    c.fillStyle = '#1f2029'; c.fillRect(0, 40, w, 32); c.fillStyle = '#4b3a46'; c.fillRect(0, 70, w, 3);
    fillRR(c, 372, 12, 356, 48, 3, '#0a0e14', 'rgba(222,149,182,.55)', 1.8);
    txt(c, '乖乖宠物店', 550, 32, { size: 28, weight: 600, color: '#e9aec7', font: SERIF, spacing: 5, shadow: 'rgba(222,149,182,.65)', blur: 11 });
    txt(c, '寄养 · 领养 · 等待', 550, 51, { size: 10, color: 'rgba(238,192,213,.66)', spacing: 3 });
    // 墙上小装饰
    txt(c, '今天也要乖乖吃饭', 190, 116, { size: 11, color: 'rgba(222,188,200,.35)', spacing: 2 });
    txt(c, '我们会等你回来', 900, 116, { size: 11, color: 'rgba(222,188,200,.35)', spacing: 2 });
    // 笼子
    const cages = [[160, 150, 170, 80, '01', '橘猫'], [160, 270, 170, 80, '02', '待领养'], [770, 150, 170, 80, '03', '三花'], [770, 270, 170, 80, '04', '空']];
    cages.forEach((g, gi) => {
      const [x, y, cw, ch, no, label] = g;
      fillRR(c, x + 3, y + 5, cw, ch, 3, 'rgba(0,0,0,.42)');
      fillRR(c, x, y, cw, ch, 3, '#1c252d', '#0a0f14', 2);
      c.fillStyle = '#2b2624'; c.fillRect(x + 4, y + ch - 16, cw - 8, 13);
      // 猫窝/垫子
      ellipse(c, x + cw * 0.62, y + ch - 22, 26, 10, 'rgba(170,130,110,.35)');
      // 猫的剪影
      const cx = x + cw * 0.62, cy = y + ch - 28;
      const fur = ['#70513e', '#4e4745', '#83735e', '#2e2b2b'][gi];
      ellipse(c, cx, cy, 19, 12, fur); ellipse(c, cx + 12, cy - 8, 9, 8, fur);
      c.beginPath(); c.moveTo(cx + 5, cy - 14); c.lineTo(cx + 8, cy - 22); c.lineTo(cx + 12, cy - 15); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(cx + 14, cy - 14); c.lineTo(cx + 19, cy - 21); c.lineTo(cx + 20, cy - 12); c.closePath(); c.fill();
      c.strokeStyle = fur; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - 16, cy + 4); c.quadraticCurveTo(cx - 30, cy + 8, cx - 22, cy + 16); c.stroke();
      // 栏杆
      c.save(); c.beginPath(); c.rect(x + 2, y + 2, cw - 4, ch - 4); c.clip();
      c.strokeStyle = 'rgba(168,186,194,.36)'; c.lineWidth = 1.5;
      for (let bx = x + 10; bx < x + cw; bx += 13) { c.beginPath(); c.moveTo(bx, y + 2); c.lineTo(bx, y + ch - 2); c.stroke(); }
      c.fillStyle = 'rgba(170,190,200,.4)'; c.fillRect(x + 2, y + 16, cw - 4, 3); c.fillRect(x + 2, y + ch - 22, cw - 4, 3);
      c.fillStyle = '#c7a75f'; c.fillRect(x + cw - 34, y + 26, 9, 14); ellipse(c, x + cw - 29.5, y + 42, 5, 5, '#c7a75f');
      c.restore();
      // 铭牌
      fillRR(c, x + 8, y - 10, 54, 19, 2, 'rgba(8,12,17,.94)', 'rgba(222,160,188,.35)', 1);
      txt(c, no + ' · ' + label, x + 35, y, { size: 9.5, color: '#dfb5c7', spacing: 1 });
    });
    // 食盆与玩具
    [[210, 560], [310, 380], [870, 405]].forEach(p => { ellipse(c, p[0], p[1], 15, 8, '#4c555a', '#11171b', 1.5); ellipse(c, p[0], p[1] - 1, 10, 5, '#7b5e43'); });
    ellipse(c, 420, 580, 10, 10, '#b25258', 'rgba(30,10,12,.6)', 1.5); c.strokeStyle = 'rgba(230,200,190,.25)'; c.lineWidth = 1.5; c.beginPath(); c.arc(420, 580, 6, 0.3, 2.2); c.stroke();
    // 右侧货架
    fillRR(c, 830, 470, 130, 90, 3, 'rgba(0,0,0,.4)');
    fillRR(c, 830, 470, 130, 90, 3, '#362c2c', '#0d0b0c', 1.8);
    c.fillStyle = '#4a3a36'; c.fillRect(835, 504, 120, 3); c.fillRect(835, 530, 120, 3);
    for (let i = 0; i < 4; i++) { fillRR(c, 842 + i * 28, 476, 20, 26, 3, ['#b7895c', '#8d6e62', '#c5a078', '#8a6f89'][i], 'rgba(20,12,10,.5)', 1); txt(c, i % 2 ? '猫' : '粮', 852 + i * 28, 489, { size: 9, color: 'rgba(30,22,18,.7)' }); }
    for (let i = 0; i < 3; i++) { ellipse(c, 852 + i * 32, 518, 10, 7, ['#b75b74', '#d8b275', '#789d9c'][i]); }
    txt(c, '猫粮 · 玩具', 895, 550, { size: 9, color: 'rgba(220,200,185,.4)', spacing: 2 });
    // 出口地垫
    fillRR(c, 505, 589, 90, 33, 2, '#2a2029', 'rgba(222,160,188,.25)', 1.2);
    txt(c, '出 口', 550, 606, { size: 12, color: 'rgba(234,182,205,.75)', spacing: 4 });
  }

  function drawDesk(c, x, y, seed, broken) {
    const rd = rng(seed * 17 + 3);
    const wood = broken ? '#5a4535' : '#6a5139', dark = '#2b2018';
    c.save();
    ellipse(c, x + 12, y + 12, 27, 13, 'rgba(0,0,0,.28)');
    // 椅子
    fillRR(c, x - 13, y + 5, 26, 15, 4, '#3c3330', '#15100d', 1.4);
    fillRR(c, x - 15, y + 13, 30, 5, 2, '#4e3d31', '#15100d', 1);
    c.translate(x, y); if (broken) c.rotate(-0.08);
    // 桌腿
    c.fillStyle = '#2d3034'; c.fillRect(-17, 4, 4, 14); c.fillRect(13, 4, 4, 14);
    // 桌面
    fillRR(c, -23, -8, 46, 21, 3, wood, dark, 1.5);
    fillRR(c, -20, -10, 40, 15, 2, '#765c42', 'rgba(255,230,190,.08)', 1);
    c.fillStyle = 'rgba(30,20,12,.22)'; c.fillRect(-20, -2, 40, 1.5);
    // 名牌与书本
    fillRR(c, -10, -4, 18, 5, 1, '#d3c7aa', 'rgba(50,40,30,.4)', 0.8);
    if (rd() > 0.35) fillRR(c, 2 + rd() * 5, -8, 13, 4, 1, ['#8e4743', '#547b78', '#b18d55'][Math.floor(rd() * 3)], 'rgba(20,15,12,.5)', 0.8);
    if (rd() > 0.6) fillRR(c, -19, 1, 10, 5, 1, 'rgba(210,200,175,.35)');
    c.restore();
  }

  function drawSchoolroomStatic(c) {
    c.fillStyle = '#05080a'; c.fillRect(0, 0, W, H);
    // 木地板
    c.save(); c.beginPath(); c.rect(102, 72, 1076, 628); c.clip();
    for (let y = 72, row = 0; y < 700; y += 34, row++) {
      for (let x = 102; x < 1178; x += 170) {
        const off = (row % 2) * 85;
        c.fillStyle = row % 3 === 0 ? '#2a241f' : row % 3 === 1 ? '#26211d' : '#231e1a'; c.fillRect(x + off - 85, y, 170, 34);
        c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.strokeRect(x + off - 85 + .5, y + .5, 170, 34);
      }
    }
    // 讲台区域
    c.fillStyle = '#1c1917'; c.fillRect(280, 262, 720, 74); c.fillStyle = 'rgba(214,190,150,.12)'; c.fillRect(280, 334, 720, 3);
    // 中间过道地毯
    c.fillStyle = 'rgba(82,34,34,.5)'; c.fillRect(598, 336, 84, 320);
    c.strokeStyle = 'rgba(213,170,115,.18)'; c.lineWidth = 2; c.strokeRect(604, 342, 72, 308);
    // 粉笔灰
    for (let i = 0; i < 30; i++) { ellipse(c, 560 + hash(i, 3) * 170, 290 + hash(i, 7) * 70, 2 + hash(i, 9) * 3, 1.5, 'rgba(210,225,215,.08)'); }
    c.restore();
    // 墙
    c.fillStyle = '#131618'; c.fillRect(0, 0, W, 72); c.fillRect(0, 0, 102, H); c.fillRect(1178, 0, 102, H);
    c.fillStyle = '#1f2223'; c.fillRect(0, 40, W, 32); c.fillStyle = '#353b3a'; c.fillRect(0, 70, W, 3);
    // 红横幅
    fillRR(c, 440, 78, 400, 26, 1, '#6d282a', 'rgba(221,160,120,.25)', 1);
    txt(c, '好 好 学 习　天 天 向 上', 640, 92, { size: 15, weight: 600, color: '#e7d2ae', spacing: 2.5 });
    // 黑板
    fillRR(c, 386, 108, 508, 154, 3, 'rgba(0,0,0,.4)');
    fillRR(c, 388, 110, 504, 146, 3, '#3c2d22', '#130d09', 2.2);
    fillRR(c, 399, 121, 482, 124, 2, '#142925', 'rgba(120,170,155,.18)', 1.5);
    // 板擦痕
    c.save(); c.beginPath(); c.rect(401, 123, 478, 120); c.clip();
    for (let i = 0; i < 9; i++) {
      const gx = 420 + i * 52, gy = 150 + (i * 31) % 76;
      const g = c.createLinearGradient(gx, gy - 20, gx + 36, gy + 20); g.addColorStop(0, 'rgba(195,215,205,.12)'); g.addColorStop(0.5, 'rgba(195,215,205,.03)'); g.addColorStop(1, 'rgba(195,215,205,0)');
      c.fillStyle = g; c.fillRect(gx, gy - 22, 58, 40);
    }
    c.restore();
    txt(c, '应到 41 人　　实到 41 人', 640, 145, { size: 19, color: 'rgba(212,223,211,.6)', font: SERIF, spacing: 2 });
    line(c, 500, 160, 780, 160, 'rgba(205,218,205,.28)', 1.5);
    txt(c, '还　差　一　个　。', 640, 190, { size: 22, color: 'rgba(212,223,211,.35)', font: SERIF, spacing: 5 });
    // 粉笔槽
    fillRR(c, 392, 252, 496, 10, 2, '#5a4534', '#1d140e', 1.5);
    fillRR(c, 430, 248, 20, 6, 1.5, '#d7d6c7', 'rgba(30,30,25,.5)', 1); fillRR(c, 520, 249, 11, 5, 1, '#c8c5b6'); fillRR(c, 690, 248, 18, 6, 1.5, '#a9b6b2');
    // 教室前广播喇叭
    fillRR(c, 330, 98, 34, 20, 3, '#2b3032', '#0b1011', 1.4); ellipse(c, 363, 108, 7, 9, '#414b4d', '#101617', 1.3);
    // 左侧储物柜
    fillRR(c, 163, 153, 140, 70, 2, 'rgba(0,0,0,.4)');
    fillRR(c, 160, 150, 140, 72, 3, '#303b3b', '#0c1111', 2);
    for (let i = 0; i < 2; i++) { fillRR(c, 166 + i * 65, 156, 58, 60, 2, '#3c4948', 'rgba(170,200,190,.18)', 1.2); c.fillStyle = 'rgba(205,195,165,.28)'; c.fillRect(176 + i * 65, 163, 38, 4); c.fillRect(176 + i * 65, 173, 28, 3); ellipse(c, 216 + i * 65, 186, 2.5, 2.5, '#c1aa76'); }
    // 教师办公桌
    fillRR(c, 903, 162, 180, 72, 3, 'rgba(0,0,0,.45)');
    fillRR(c, 900, 158, 180, 72, 3, '#41332a', '#0e0b09', 2);
    fillRR(c, 900, 158, 180, 24, 3, '#6d5945', '#1e1712', 1.5);
    fillRR(c, 912, 166, 40, 28, 2, '#d6cfb8', 'rgba(60,50,40,.5)', 1); txt(c, '点名册', 932, 176, { size: 8, color: '#473b2d', spacing: 1 }); c.fillStyle = 'rgba(60,50,40,.4)'; c.fillRect(917, 184, 28, 1.2); c.fillRect(917, 188, 20, 1.2);
    fillRR(c, 970, 166, 54, 26, 1, '#8e3d3b', 'rgba(30,10,10,.5)', 1); txt(c, '语文 · 四年级', 997, 179, { size: 8, color: 'rgba(245,225,200,.7)' });
    line(c, 1042, 182, 1050, 164, '#c9b38b', 2); line(c, 1044, 180, 1052, 164, '#b34d45', 2);
    txt(c, '四年二班 · 班主任', 990, 217, { size: 10, color: 'rgba(225,204,170,.34)', spacing: 2 });
    // 课桌 40 张 + 第 41 张
    const colsL = [270, 350, 430, 510], colsR = [790, 870, 950, 1030], rows = [398, 454, 510, 566, 622];
    let idx = 0;
    rows.forEach((ry, ri) => {
      colsL.concat(colsR).forEach((cx, ci) => {
        idx++;
        drawDesk(c, cx, ry, idx * 13 + ri * 5, false);
        // 个别桌面物品
        if (idx === 7 || idx === 23 || idx === 36) { fillRR(c, cx - 12, ry - 16, 14, 7, 1, '#b48d55', 'rgba(50,35,20,.5)', 0.8); }
        if (idx === 18) { ellipse(c, cx + 11, ry - 13, 5, 5, '#a84d48', 'rgba(40,15,12,.5)', 1); }
      });
    });
    // 第 41 张课桌
    drawDesk(c, 640, 330, 4107, true);
    fillRR(c, 623, 319, 30, 9, 1, '#d2c5a6', 'rgba(60,45,35,.5)', 1);
    txt(c, '？', 638, 323.5, { size: 7.5, color: 'rgba(70,55,45,.65)' });
    // 两侧窗
    [[86, 250, 34, 300], [1160, 250, 34, 300]].forEach(w => {
      fillRR(c, w[0], w[1], w[2], w[3], 2, '#304a55', '#0a1118', 2);
      fillRR(c, w[0] + 5, w[1] + 6, w[2] - 10, w[3] - 12, 1, 'rgba(125,180,200,.22)', 'rgba(180,220,230,.3)', 1.2);
      c.fillStyle = 'rgba(8,14,20,.65)'; c.fillRect(w[0] + 2, w[1] + w[3] / 2 - 2, w[2] - 4, 4);
    });
    // 出口
    fillRR(c, 596, 666, 88, 31, 2, '#2a2320', 'rgba(217,180,120,.22)', 1.2);
    txt(c, '出 口', 640, 682, { size: 12, color: 'rgba(222,196,150,.7)', spacing: 4 });
  }

  function drawMachine(c, x, y, w, h, no, color) {
    c.save();
    fillRR(c, x + 4, y + 6, w, h, 3, 'rgba(0,0,0,.45)');
    c.fillStyle = '#862f32'; for (let i = 0; i < w - 28; i += 20) { c.beginPath(); c.moveTo(x + 8 + i, y + h - 8); c.lineTo(x + 16 + i, y + h - 8); c.lineTo(x + 24 + i, y + h - 2); c.lineTo(x + 16 + i, y + h - 2); c.closePath(); c.fill(); }
    fillRR(c, x, y, w, h, 3, '#272c33', '#090b10', 2);
    const g = c.createLinearGradient(x, y, x, y + 26); g.addColorStop(0, '#4a5560'); g.addColorStop(1, '#2c343d');
    fillRR(c, x + 3, y + 3, w - 6, 24, 2, g, 'rgba(0,0,0,.4)', 1.2);
    txt(c, 'No.' + no, x + 28, y + 34, { size: 10, color: 'rgba(225,190,170,.42)', spacing: 2 });
    for (let i = 0; i < 3; i++) {
      const mx = x + 22 + i * 102;
      // 缝纫机头
      ellipse(c, mx + 56, y + 41, 10, 16, '#171c22', 'rgba(170,185,195,.25)', 1.5);
      fillRR(c, mx + 18, y + 20, 38, 27, 4, '#20272e', '#07090d', 1.6);
      fillRR(c, mx + 32, y + 18, 15, 36, 4, '#2c353e', '#07090d', 1.4);
      c.fillStyle = '#d0b47b'; c.fillRect(mx + 18, y + 30, 36, 2.5);
      // 线轴
      const sc = [color || '#b84345', '#d4a65d', '#8f3c43'][i % 3];
      fillRR(c, mx + 22, y + 6, 12, 15, 3, sc, 'rgba(20,10,12,.6)', 1); ellipse(c, mx + 28, y + 6, 6, 3, '#d9b585');
      line(c, mx + 28, y + 8, mx + 36, y + 30, rgba(sc, 0.8), 1.5);
      // 针
      line(c, mx + 34, y + 46, mx + 34, y + 60, 'rgba(210,220,220,.55)', 1.5);
      // 布料
      c.fillStyle = i % 2 ? 'rgba(146,44,48,.55)' : 'rgba(196,170,150,.22)';
      c.beginPath(); c.moveTo(mx + 10, y + 62); c.lineTo(mx + 62, y + 56); c.lineTo(mx + 74, y + 72); c.lineTo(mx + 16, y + 74); c.closePath(); c.fill();
    }
    c.restore();
  }

  function drawFactoryInStatic(c) {
    const w = 1500, h = 850;
    c.fillStyle = '#040406'; c.fillRect(0, 0, w, h);
    c.save(); c.beginPath(); c.rect(82, 72, 1336, 758); c.clip();
    c.fillStyle = '#19171b'; c.fillRect(82, 72, 1336, 758);
    // 水泥地缝
    c.strokeStyle = 'rgba(180,170,180,.055)'; c.lineWidth = 1.5;
    for (let x = 82; x < 1420; x += 112) { c.beginPath(); c.moveTo(x, 72); c.lineTo(x, 830); c.stroke(); }
    for (let y = 72; y < 830; y += 96) { c.beginPath(); c.moveTo(82, y); c.lineTo(1418, y); c.stroke(); }
    // 油渍、暗红污迹
    [[260, 385, 80, 24, '#5b1c21'], [900, 410, 100, 26, '#511c21'], [1260, 580, 76, 22, '#5a1e25'], [430, 690, 86, 24, '#3b171c'], [1130, 700, 62, 18, '#4d1c22'], [780, 520, 60, 18, '#3e262a']].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], p[4]));
    [[560, 190, 70, 18, '#76818a'], [990, 430, 62, 16, '#64818b']].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], p[4]));
    // 地面划线与安全通道
    c.save(); c.strokeStyle = 'rgba(190,153,72,.25)'; c.lineWidth = 4; c.setLineDash([26, 18]);
    c.beginPath(); c.moveTo(500, 710); c.lineTo(1000, 710); c.stroke(); c.setLineDash([]);
    c.restore();
    // 粉笔/油漆字
    txt(c, '请 勿 回 头', 760, 392, { size: 18, color: 'rgba(181,100,92,.22)', font: SERIF, spacing: 10 });
    c.restore();
    // 墙
    c.fillStyle = '#100d10'; c.fillRect(0, 0, w, 72); c.fillRect(0, 0, 82, h); c.fillRect(1418, 0, 82, h);
    c.fillStyle = '#23181c'; c.fillRect(0, 36, w, 36);
    // 砖块
    c.save(); c.beginPath(); c.rect(0, 36, w, 36); c.clip(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.3;
    for (let row = 0; row < 4; row++) { for (let x = (row % 2) * 24 - 10; x < w; x += 48) { c.beginPath(); c.moveTo(x, 36 + row * 9); c.lineTo(x, 45 + row * 9); c.stroke(); } c.beginPath(); c.moveTo(0, 44 + row * 9); c.lineTo(w, 44 + row * 9); c.stroke(); }
    c.restore();
    c.fillStyle = '#3e2a2d'; c.fillRect(0, 71, w, 3);
    // 顶部管道
    c.fillStyle = '#341e22'; c.fillRect(82, 82, 1336, 13); c.fillStyle = 'rgba(230,150,130,.15)'; c.fillRect(82, 84, 1336, 2.5);
    for (let x = 180; x < 1400; x += 180) { fillRR(c, x, 78, 15, 22, 2, '#44282b', '#100a0b', 1.3); }
    // 车间招牌
    fillRR(c, 576, 100, 348, 44, 3, '#0a0b0f', 'rgba(203,92,86,.62)', 1.8);
    txt(c, '第 七 车 间', 750, 122, { size: 27, weight: 600, color: '#e3c8b6', font: SERIF, spacing: 5, shadow: 'rgba(203,92,86,.6)', blur: 10 });
    txt(c, '缝 补 · 回 收 · 重 制', 750, 474, { size: 14, color: 'rgba(196,164,155,.18)', font: SERIF, spacing: 8 });
    // 安全标语
    fillRR(c, 180, 98, 320, 34, 2, 'rgba(62,33,31,.8)', 'rgba(200,112,96,.32)', 1.2);
    txt(c, '高高兴兴上班　平平安安回家', 340, 115, { size: 14, color: 'rgba(239,212,186,.72)', spacing: 2 });
    fillRR(c, 1010, 98, 300, 34, 2, 'rgba(28,42,44,.8)', 'rgba(120,180,170,.28)', 1.2);
    txt(c, '请勿将手伸进机器　或回忆', 1160, 115, { size: 14, color: 'rgba(190,220,210,.65)', spacing: 2 });
    // 机器
    drawMachine(c, 150, 230, 330, 70, '01', '#b23f43'); drawMachine(c, 150, 470, 330, 70, '02', '#b23f43');
    drawMachine(c, 1020, 260, 330, 70, '03', '#b23f43'); drawMachine(c, 1020, 470, 330, 70, '04', '#b23f43');
    // 中央布料箱
    fillRR(c, 653, 306, 170, 76, 3, 'rgba(0,0,0,.4)');
    fillRR(c, 650, 300, 170, 76, 3, '#3b2b25', '#100c0a', 2);
    c.fillStyle = '#584033'; c.fillRect(654, 322, 162, 4); c.fillRect(654, 348, 162, 4);
    c.fillStyle = '#7e2f35'; c.beginPath(); c.moveTo(662, 304); c.quadraticCurveTo(730, 280, 800, 306); c.lineTo(800, 330); c.quadraticCurveTo(720, 350, 662, 328); c.closePath(); c.fill();
    c.fillStyle = 'rgba(210,140,120,.25)'; c.beginPath(); c.moveTo(670, 310); c.quadraticCurveTo(720, 296, 790, 312); c.lineTo(790, 320); c.quadraticCurveTo(720, 306, 670, 320); c.closePath(); c.fill();
    txt(c, '待 回 收', 735, 361, { size: 11, color: 'rgba(226,185,160,.42)', spacing: 4 });
    // 顶部中央大线轴机
    fillRR(c, 704, 154, 100, 60, 3, 'rgba(0,0,0,.4)');
    fillRR(c, 700, 150, 100, 60, 3, '#2e262d', '#0c090c', 1.8);
    for (let i = 0; i < 3; i++) { fillRR(c, 712 + i * 28, 160, 18, 30, 4, i === 1 ? '#b54547' : '#8f333b', '#250d10', 1.4); ellipse(c, 721 + i * 28, 161, 9, 4, '#d2a26f'); ellipse(c, 721 + i * 28, 190, 9, 4, '#24161a'); }
    c.strokeStyle = '#b34749'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(730, 186); c.quadraticCurveTo(720, 218, 686, 232); c.moveTo(758, 186); c.quadraticCurveTo(790, 220, 832, 236); c.stroke();
    // 两侧线轴架
    for (let i = 0; i < 6; i++) { fillRR(c, 104 + i * 20, 150 + (i % 2) * 18, 12, 34, 4, ['#9d3940', '#b65a52', '#8b3037', '#d2a163'][i % 4], '#250e10', 1.2); ellipse(c, 110 + i * 20, 150 + (i % 2) * 18, 6, 3, '#d9b888'); }
    // 办公室桌
    fillRR(c, 1093, 114, 250, 70, 3, 'rgba(0,0,0,.45)');
    fillRR(c, 1090, 110, 250, 70, 3, '#44332b', '#0f0b09', 2);
    fillRR(c, 1090, 110, 250, 24, 3, '#705a47', '#1e1610', 1.6);
    fillRR(c, 1112, 119, 64, 34, 2, '#d2c7ad', 'rgba(60,45,35,.5)', 1); txt(c, 'MS-404', 1144, 130, { size: 8.5, color: '#544233', spacing: 1 }); c.fillStyle = 'rgba(60,45,35,.4)'; c.fillRect(1118, 138, 50, 1.5); c.fillRect(1118, 143, 36, 1.5);
    line(c, 1264, 132, 1268, 104, '#8b7d6d', 3); ellipse(c, 1262, 136, 15, 6, '#b74840', '#32500e', 0); ellipse(c, 1262, 136, 15, 6, '#6d342f', '#1f1210', 1.2);
    txt(c, '第七车间办公室', 1215, 169, { size: 9.5, color: 'rgba(225,198,160,.34)', spacing: 2.5 });
    // 红色应急灯座
    [[150, 130], [1340, 130], [750, 120]].forEach(p => { fillRR(c, p[0] - 14, p[1] - 10, 28, 18, 3, '#3b2024', '#100809', 1.5); ellipse(c, p[0], p[1] - 1, 8, 6, '#d54c47', 'rgba(255,180,160,.4)', 1); });
    // 角落圆桶与木托盘
    [[120, 600], [1320, 660], [1360, 610]].forEach((p, i) => { ellipse(c, p[0] + 3, p[1] + 22, 22, 7, 'rgba(0,0,0,.35)'); fillRR(c, p[0] - 20, p[1] - 18, 40, 42, 5, '#34282b', '#100b0c', 1.5); ellipse(c, p[0], p[1] - 18, 20, 7, '#4e3d3e', '#1a1213', 1.2); c.fillStyle = i === 1 ? 'rgba(160,55,55,.4)' : 'rgba(160,140,120,.18)'; c.fillRect(p[0] - 20, p[1] + 2, 40, 3); });
    // 出口地垫
    fillRR(c, 701, 797, 98, 36, 2, '#181b20', 'rgba(127,208,192,.25)', 1.2);
    txt(c, '出 口', 750, 815, { size: 12, color: 'rgba(142,220,205,.72)', spacing: 4 });
  }

  // 注册室内静态绘制函数
  C.registerInterior('store', drawStoreStatic);
  C.registerInterior('clinic', drawClinicStatic);
  C.registerInterior('pet', drawPetStatic);
  C.registerInterior('schoolroom', drawSchoolroomStatic);
  C.registerInterior('factoryIn', drawFactoryInStatic);

  // __DYNAMIC_PART__
})();
