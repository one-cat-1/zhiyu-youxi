/* ============================================================
   完美人生：里世界 — 动态世界、实体、光照、标题与地图
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, C = window.GameRenderCore;
  const { W, H, WW, WH, TAU, SERIF, SANS, caches, dynWin, mk, hash, clamp, rr, fillRR, rgba, mix, txt, line, ellipse, glow, drawPuddle } = C;

  let grainPattern = null, mistPattern = null;
  const lightCanvas = mk(W, H), lctx = lightCanvas.getContext('2d');
  let frameLights = [];
  const view = { camX: 0, camY: 0 };

  // ============================================================
  // 纹理与灯光工具
  // ============================================================
  function buildTextures() {
    const g = mk(160, 160), gc = g.getContext('2d');
    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(hash(i, 1) * 160), y = Math.floor(hash(i, 2) * 160);
      gc.fillStyle = hash(i, 3) > 0.5 ? `rgba(255,255,255,${0.03 + hash(i, 4) * 0.07})` : `rgba(0,0,0,${0.05 + hash(i, 5) * 0.1})`;
      gc.fillRect(x, y, 1, 1);
    }
    grainPattern = g;
    const m = mk(512, 280), mc = m.getContext('2d');
    for (let i = 0; i < 22; i++) {
      const x = hash(i, 11) * 512, y = hash(i, 12) * 280, r = 40 + hash(i, 13) * 110;
      const gr = mc.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(186,214,224,.15)'); gr.addColorStop(0.55, 'rgba(150,190,210,.055)'); gr.addColorStop(1, 'rgba(150,190,210,0)');
      mc.save(); mc.translate(x, y); mc.scale(1.9, 0.62); mc.translate(-x, -y);
      mc.fillStyle = gr; mc.beginPath(); mc.arc(x, y, r, 0, TAU); mc.fill(); mc.restore();
    }
    mistPattern = m;
  }

  function addLight(x, y, r, color, cut, glowA, phase) {
    frameLights.push({ x, y, r, color, cut: cut === undefined ? 1 : cut, glow: glowA === undefined ? 0.16 : glowA, phase: phase || 0 });
  }

  const LAMPS = [
    [460, 2210, '#f2c078'], [940, 2270, '#f2c078'], [690, 2625, '#f2c078'], [1210, 2400, '#f2c078'],
    [1760, 2180, '#eeb16c'], [2140, 2180, '#eeb16c'], [2560, 2180, '#eeb16c'], [1760, 2480, '#eeb16c'], [2600, 2390, '#eeb16c'],
    [690, 1160, '#c1d9d6'], [870, 1160, '#c1d9d6'], [330, 900, '#c1d9d6'], [1100, 790, '#c1d9d6'],
    [2160, 1130, '#f0b0bd'], [2460, 1080, '#f0b0bd'], [2000, 540, '#f0b0bd'], [2580, 480, '#f0b0bd'],
    [3235, 2150, '#e36a5d'], [3235, 2420, '#e36a5d'], [3780, 2495, '#e36a5d'], [3990, 2380, '#e36a5d']
  ];
  const PHONES = [
    [955, 2440, '#f2c27c'], [2700, 2288, '#f2c27c'], [1190, 1140, '#9bd9d0'], [2520, 1180, '#e8a4bd'], [4010, 2685, '#ee796e']
  ];

  function addOverworldStaticLights(time) {
    LAMPS.forEach((l, i) => addLight(l[0] + 19, l[1] - 59, 170, l[2], 0.92, 0.18, i * 1.7));
    PHONES.forEach((p, i) => addLight(p[0], p[1] - 44, 118, p[2], 0.78, 0.14, i * 2.1));
    addLight(1950, 2028, 285, '#f1b36a', 0.93, 0.20, 0.3);
    addLight(2350, 2028, 260, '#7ed2bd', 0.82, 0.16, 1.4);
    addLight(1950, 2400, 245, '#e59abb', 0.82, 0.15, 2.2);
    addLight(2350, 2400, 225, '#82a6d2', 0.66, 0.12, 3.0);
    addLight(860, 2140, 235, '#f0be79', 0.9, 0.19, 0.5);
    addLight(300, 2140, 150, '#e1b175', 0.55, 0.09, 0.9);
    addLight(1165, 2140, 150, '#e1b175', 0.55, 0.09, 1.6);
    addLight(305, 2570, 140, '#e1b175', 0.5, 0.09, 2.0);
    addLight(1160, 2570, 140, '#e1b175', 0.5, 0.09, 2.6);
    addLight(310, 2624, 150, '#e8b673', 0.55, 0.11, 0.7);
    addLight(802, 2098, 82, '#e87562', 0.62, 0.14, 1.1);
    addLight(918, 2098, 82, '#e87562', 0.62, 0.14, 2.3);
    addLight(760, 676, 230, '#d8e0c6', 0.86, 0.16, 0.4);
    addLight(760, 540, 300, '#a8cfd3', 0.34, 0.05, 0.8);
    addLight(3660, 2432, 245, '#e0645d', 0.86, 0.18, 0.6 + Math.sin(time * 2.1) * 0.1);
    addLight(3660, 2012, 310, '#d75c57', 0.52, 0.10, 1.3);
  }

  // ============================================================
  // 动态场景
  // ============================================================
  function drawDynamicWindows(c, mapId, time) {
    for (const w of dynWin[mapId]) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.2 + w.phase);
      if (w.type === 'win') {
        let a = w.factory ? 0.5 + 0.3 * Math.sin(time * 5 + w.phase) : 0.76 + 0.15 * pulse;
        if (!w.factory && hash(w.x, w.y) > 0.9 && Math.sin(time * 7 + w.phase) > 0.86) a *= 0.25;
        c.save(); c.globalAlpha = Math.max(0.12, a); c.fillStyle = w.color; c.fillRect(w.x, w.y, w.w, w.h);
        const gg = c.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
        gg.addColorStop(0, 'rgba(255,255,255,.3)'); gg.addColorStop(0.5, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(0,0,0,.38)');
        c.fillStyle = gg; c.fillRect(w.x, w.y, w.w, w.h);
        const hh = hash(w.x + 7, w.y + 2);
        if (hh > 0.45) { c.fillStyle = 'rgba(14,18,24,.4)'; const cw = w.w * (0.22 + hh * 0.2); c.fillRect(hh > 0.72 ? w.x : w.x + w.w - cw, w.y, cw, w.h); }
        c.fillStyle = 'rgba(12,18,24,.62)'; c.fillRect(w.x + w.w / 2 - 1, w.y, 2, w.h);
        if (hh > 0.86 && !w.factory) { c.fillStyle = 'rgba(10,12,15,.62)'; c.beginPath(); c.ellipse(w.x + w.w * 0.32, w.y + w.h * 0.68, w.w * 0.13, w.h * 0.24, 0, 0, TAU); c.fill(); }
        c.restore();
      } else if (w.type === 'showcase') {
        const a = 0.17 + 0.05 * pulse;
        const g = c.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
        g.addColorStop(0, rgba(w.color, a + 0.07)); g.addColorStop(1, rgba(w.color, a * 0.35));
        c.fillStyle = g; c.fillRect(w.x, w.y, w.w, w.h);
      } else if (w.type === 'door') {
        c.save(); c.globalAlpha = 0.28 + 0.12 * pulse; c.fillStyle = w.color; c.fillRect(w.x, w.y, w.w, w.h); c.restore();
      } else if (w.type === 'lantern') {
        const p = 0.78 + 0.2 * Math.sin(time * 2.6 + w.phase);
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, w.x, w.y, 34, w.color, 0.22 * p); c.restore();
        ellipse(c, w.x, w.y, 7.5, 9.5, mix('#7d2626', '#d6544e', p), '#eeb76c', 1.2);
        line(c, w.x, w.y + 8, w.x, w.y + 18, '#c28a4a', 2);
      }
    }
  }

  function drawHomeMailboxDynamic(c, state, time) {
    const sx = 648, sy = 2153, sw = 42, sh = 33;
    if (state.flags.relic_card) {
      fillRR(c, sx, sy, sw, sh, 2, '#0e1721', '#584735', 1.3);
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(sx + 5, sy + 6, sw - 10, 8);
      txt(c, '4', sx + 21, sy + 23, { size: 11, color: 'rgba(208,178,128,.4)', font: SERIF });
      return;
    }
    if (state.flashlight && state.battery > 0) {
      const pulse = 0.86 + 0.14 * Math.sin(time * 3.2);
      c.save(); c.globalAlpha = pulse;
      fillRR(c, sx, sy, sw, sh, 2, '#d8b578', '#6e522f', 1.5);
      const gg = c.createLinearGradient(sx, sy, sx, sy + sh); gg.addColorStop(0, 'rgba(255,246,210,.6)'); gg.addColorStop(1, 'rgba(138,92,38,.35)');
      fillRR(c, sx + 2, sy + 2, sw - 4, sh - 4, 1, gg);
      c.fillStyle = 'rgba(65,40,18,.8)'; c.fillRect(sx + 6, sy + 7, sw - 12, 4);
      txt(c, '4', sx + 21, sy + 19, { size: 14, weight: 700, color: '#3d2914', font: SERIF });
      ellipse(c, sx + 21, sy + 27, 2.2, 2.2, '#6d4a22'); c.restore();
      glow(c, 669, 2172, 54, '#f4cc86', 0.26);
      addLight(669, 2170, 120, '#f4cc86', 0.86, 0.2, 0.5);
    } else {
      c.save(); c.strokeStyle = 'rgba(218,196,160,.3)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(669, 2196, 4.5, 0, TAU); c.stroke();
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(669 + Math.cos(a) * 7, 2196 + Math.sin(a) * 7); c.lineTo(669 + Math.cos(a) * 10, 2196 + Math.sin(a) * 10); c.stroke(); }
      c.restore();
    }
  }

  function drawSwings(c, time) {
    [596, 630].forEach((px, i) => {
      const ang = Math.sin(time * 1.15 + i * 1.9) * 0.22, len = 55;
      const ex = px + Math.sin(ang) * len, ey = 2362 + Math.cos(ang) * len;
      c.save(); c.strokeStyle = 'rgba(184,192,185,.55)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(px - 4, 2362); c.lineTo(ex - 5, ey); c.moveTo(px + 4, 2362); c.lineTo(ex + 5, ey); c.stroke();
      fillRR(c, ex - 13, ey - 3, 26, 7, 2, i ? '#4c6c73' : '#994641', '#130c0c', 1.2);
      c.restore();
    });
  }

  function drawFerrisWheel(c, time) {
    c.save(); c.globalAlpha = 0.36; c.strokeStyle = '#9aa4b8'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(2008, 390, 106, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(154,164,184,.55)'; c.beginPath(); c.arc(2008, 390, 95, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(125,140,160,.55)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(2008, 390); c.lineTo(1950, 562); c.moveTo(2008, 390); c.lineTo(2066, 562); c.moveTo(1964, 492); c.lineTo(2052, 492); c.stroke();
    const rot = time * 0.06;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + rot, px = 2008 + Math.cos(a) * 100, py = 390 + Math.sin(a) * 100;
      c.strokeStyle = 'rgba(170,175,195,.4)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(2008, 390); c.lineTo(px, py); c.stroke();
      fillRR(c, px - 6, py - 5, 12, 11, 2, i % 2 ? 'rgba(195,132,150,.85)' : 'rgba(132,165,180,.85)', 'rgba(20,20,30,.6)', 1);
    }
    ellipse(c, 2008, 390, 9, 9, 'rgba(210,190,160,.45)', 'rgba(30,30,40,.5)', 1.5);
    c.restore();
    addLight(2008, 390, 170, '#b39bcf', 0.25, 0.055, 1.8);
  }

  function drawCarousel(c, state, time) {
    const stopped = !!state.flags.relic_musicbox, cx = 2300, cy = 646, rot = stopped ? 0.6 : time * 0.48;
    ellipse(c, cx, cy + 12, 192, 88, 'rgba(0,0,0,.5)');
    ellipse(c, cx, cy, 186, 84, '#131923', '#080b11', 2.5);
    ellipse(c, cx, cy - 3, 172, 74, '#5d262e', '#2a1015', 2);
    ellipse(c, cx, cy - 3, 154, 63, '#8c3740', '#c6a56d', 2.2);
    ellipse(c, cx, cy - 3, 140, 55, '#6e2a34');
    ellipse(c, cx, cy - 3, 120, 44, '#c8a56c'); ellipse(c, cx, cy - 3, 110, 38, '#4c1f29');
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, px = cx + Math.cos(a) * 166, py = cy - 3 + Math.sin(a) * 70;
      const on = !stopped || i % 4 === 0;
      ellipse(c, px, py, 3, 2.2, on ? (i % 2 ? '#e6be7e' : '#e27884') : '#4a2a30');
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 2, nx = cx + Math.cos(a) * 158, ny = cy - 3 + Math.sin(a) * 61;
      ellipse(c, nx, ny, 10.5, 8, 'rgba(14,16,22,.88)', rgba(i === 6 ? '#f0c87f' : '#b6996d', 0.65), 1.2);
      txt(c, String(i + 1), nx, ny + 0.5, { size: 10, weight: 600, color: i === 6 ? '#ffe5ac' : 'rgba(228,210,176,.72)', font: SERIF });
    }
    const riders = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + rot; riders.push({ a, hx: cx + Math.cos(a) * 126, hy: cy - 3 + Math.sin(a) * 48, i, front: Math.sin(a) > 0 }); }
    function drawHorse(r) {
      const hx = r.hx, hy = r.hy, i = r.i, front = r.front;
      const bob = stopped ? 0 : Math.sin(time * 3.4 + i * 1.4) * 3;
      const canopyY = cy - 100 + Math.sin(r.a) * 44;
      const bodyC = ['#d7bf9b', '#b7636c', '#86a6a8', '#d9b273'][i % 4];
      c.save();
      line(c, hx, canopyY, hx, hy - 14 + bob, 'rgba(229,200,140,.7)', 3);
      line(c, hx + 1.5, canopyY, hx + 1.5, hy - 14 + bob, 'rgba(57,36,24,.5)', 1);
      const by = hy - 14 + bob;
      ellipse(c, hx, by, 25, 11, bodyC, '#2a1815', 1.5);
      ellipse(c, hx + front * 5, by + 1, 15, 6, 'rgba(255,240,210,.16)');
      c.save(); c.translate(hx, by); c.rotate(front ? -0.35 : 0.35);
      ellipse(c, 15, -12, 8, 15, bodyC, '#2a1815', 1.4);
      ellipse(c, 21, -24, 10, 6.5, bodyC, '#2a1815', 1.4);
      ellipse(c, 27, -23, 4, 3.5, '#9c6e52'); ellipse(c, 24, -26, 1.3, 1.3, '#fff0c2');
      c.restore();
      c.strokeStyle = bodyC; c.lineWidth = 4; c.lineCap = 'round';
      for (let k = 0; k < 4; k++) { const lx = hx - 15 + k * 10; c.beginPath(); c.moveTo(lx, by + 5); c.lineTo(lx + front * 4 + (stopped ? 0 : Math.sin(time * 4 + k + i) * 4), by + 19); c.stroke(); }
      fillRR(c, hx - 10, by - 6, 20, 8, 3, '#8e2f3d', '#d9b274', 1.2);
      c.restore();
    }
    riders.filter(r => !r.front).forEach(drawHorse);
    const capY = cy - 104, capRX = 182, capRY = 68;
    c.save();
    ellipse(c, cx, capY + 5, capRX, capRY, 'rgba(0,0,0,.38)');
    const cols = ['#8e3b42', '#d2bb93'];
    for (let i = 0; i < 12; i++) {
      const a1 = i / 12 * TAU, a2 = (i + 1) / 12 * TAU, am = (a1 + a2) / 2;
      c.beginPath(); c.moveTo(cx, capY - 14); c.lineTo(cx + Math.cos(a1) * capRX, capY + Math.sin(a1) * capRY);
      c.quadraticCurveTo(cx + Math.cos(am) * (capRX + 6), capY + Math.sin(am) * (capRY + 3), cx + Math.cos(a2) * capRX, capY + Math.sin(a2) * capRY);
      c.closePath(); c.fillStyle = stopped ? (i % 2 ? '#4d3939' : '#6f6258') : cols[i % 2];
      c.globalAlpha = stopped ? 0.82 : 0.94; c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(25,15,18,.4)'; c.lineWidth = 1.2; c.stroke();
    }
    ellipse(c, cx, capY - 2, capRX, capRY, null, 'rgba(236,203,141,.7)', 2.5);
    c.strokeStyle = 'rgba(216,170,102,.85)'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, capY, capRX - 3, capRY - 3, 0, 0.12 * Math.PI, 0.88 * Math.PI); c.stroke();
    ellipse(c, cx, capY - 24, 17, 11, '#6f3d2e', '#2c1615', 1.6);
    fillRR(c, cx - 14, capY - 31, 28, 7, 2, '#f0c77f', '#604626', 1.2);
    line(c, cx, capY - 50, cx, capY - 30, '#d6b170', 3); ellipse(c, cx, capY - 48, 5, 5, '#e4b56a', '#5e4325', 1.2);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU, px = cx + Math.cos(a) * (capRX - 8), py = capY + Math.sin(a) * (capRY - 6) + 5;
      const on = !stopped ? (Math.sin(time * 4 + i) > 0.02) : (i % 5 === 0);
      if (on) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, px, py, 13, i % 3 === 0 ? '#ffe2a6' : '#f08b9c', 0.55); c.restore(); ellipse(c, px, py, 2.8, 2.8, i % 3 === 0 ? '#ffe8b4' : '#f5a5b2'); }
    }
    c.restore();
    riders.filter(r => r.front).forEach(drawHorse);
    const led = stopped ? 0.2 : 0.55 + 0.35 * Math.sin(time * 5);
    glow(c, 2536, 678, 9, stopped ? '#e5867f' : '#7fd0c0', 0.25 + led * 0.3);
    if (!stopped) {
      addLight(cx, cy - 60, 300, '#f4b7ad', 0.75, 0.13, 0.7);
      addLight(cx - 125, cy - 90, 130, '#ffd69a', 0.55, 0.11, 2.1);
      addLight(cx + 125, cy - 90, 130, '#ffd69a', 0.55, 0.11, 4.2);
      addLight(cx, cy - 80, 110, '#ffe0a8', 0.45, 0.11, 1.1);
    } else {
      addLight(cx, cy - 60, 220, '#d6ab8f', 0.44, 0.07, 0.4);
    }
  }

  function drawFlag(c, time) {
    line(c, 380, 890, 380, 810, '#91a2a8', 3); ellipse(c, 380, 811, 4, 4, '#d6b570', '#3c2e1c', 1);
    c.save(); c.fillStyle = '#a93036';
    c.beginPath(); c.moveTo(381, 815);
    const top = [], bot = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6, wv = Math.sin(time * 3.2 + t * 5.2) * 4 * t; top.push([381 + t * 58, 816 + wv + t * 6]); bot.push([381 + t * 58, 842 + wv + t * 6]); }
    top.forEach(p => c.lineTo(p[0], p[1])); for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,214,125,.35)'; for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4.5; c.beginPath(); c.arc(381 + t * 58, 826 + Math.sin(time * 3.2 + t * 5.2) * 4 * t + t * 6, 3, 0, TAU); c.fill(); }
    c.restore();
  }

  function drawFactorySmoke(c, time) {
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.12 + i / 7) % 1, x = 3892 - t * 130 + Math.sin(t * 7 + i) * 12, y = 1772 - t * 190, r = 10 + t * 32;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(176,122,122,${(1 - t) * 0.20})`); g.addColorStop(0.6, `rgba(90,64,70,${(1 - t) * 0.10})`); g.addColorStop(1, 'rgba(40,30,35,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
  }

  function drawChalkName(c, time) {
    c.save(); fillRR(c, 483, 171, 314, 61, 4, 'rgba(15,36,32,.93)');
    c.strokeStyle = 'rgba(147,226,208,.25)'; c.lineWidth = 1.2; c.strokeRect(488.5, 176.5, 303, 50);
    c.shadowColor = '#8de1d0'; c.shadowBlur = 16;
    txt(c, '陈 小 北', 640, 197, { size: 43, weight: 600, color: 'rgba(167,237,219,.95)', font: SERIF, spacing: 7 });
    c.shadowBlur = 0; line(c, 558, 220, 722, 220, 'rgba(160,230,214,.55)', 2);
    glow(c, 640, 198, 70, '#8de1d0', 0.15 + 0.05 * Math.sin(time * 2));
    c.restore();
  }

  function drawDynamicWorld(c, mapId, state, time, dt) {
    drawDynamicWindows(c, mapId, time);
    if (mapId === 'overworld') {
      addOverworldStaticLights(time);
      drawHomeMailboxDynamic(c, state, time);
      drawSwings(c, time);
      drawFerrisWheel(c, time);
      drawCarousel(c, state, time);
      drawFlag(c, time);
      drawFactorySmoke(c, time);
    } else if (mapId === 'store') {
      addLight(640, 250, 470, '#ffd6a0', 0.95, 0.19, 0.2);
      addLight(360, 330, 270, '#ffd29a', 0.55, 0.09, 1.2);
      addLight(900, 360, 280, '#ffd29a', 0.52, 0.09, 2.4);
      addLight(598, 185, 145, '#ff9c54', 0.82, 0.23, 1.1 + Math.sin(time * 1.7) * 0.2);
      addLight(250, 600, 155, '#8fdde3', 0.72, 0.15, 2.2);
      addLight(645, 666, 105, '#8ed8cc', 0.55, 0.07, 0.8);
      for (let i = 0; i < 7; i++) {
        const t = (time * 0.22 + i / 7) % 1, px = 598 + Math.sin(i * 2.1 + time * 0.8) * 16 * (0.4 + t), py = 166 - t * 68, pr = 5 + t * 13;
        c.save(); c.globalAlpha = (1 - t) * 0.14; c.fillStyle = '#ffe8c8'; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill(); c.restore();
      }
    } else if (mapId === 'clinic') {
      addLight(640, 280, 440, '#b9e1d4', 0.62, 0.13, 0.3);
      addLight(320, 270, 250, '#a9d6cc', 0.48, 0.09, 0.9);
      const flick = Math.sin(time * 1.3) > 0.96 ? 0.16 : 0.72;
      addLight(680, 165, 150, '#8fead9', flick, 0.16, 1.5);
      addLight(960, 178, 175, '#f3c27a', 0.82, 0.21, 2.1);
      addLight(640, 658, 100, '#8ed8cc', 0.5, 0.07, 0.8);
      c.save(); c.strokeStyle = 'rgba(164,200,190,.14)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const px = 424 + i * 12; c.beginPath(); c.moveTo(px, 448); c.quadraticCurveTo(px + Math.sin(time * 0.9 + i) * 8, 520, px - 4, 598); c.stroke(); }
      c.restore();
      const ledOn = Math.sin(time * 3) > 0;
      ellipse(c, 750, 121, 2.6, 2.6, ledOn ? '#a4f2e2' : '#355f58');
    } else if (mapId === 'pet') {
      addLight(550, 250, 440, '#f0c5aa', 0.76, 0.15, 0.2);
      addLight(245, 190, 160, '#d9a5ac', 0.45, 0.09, 0.6);
      addLight(245, 310, 160, '#d9a5ac', 0.4, 0.09, 1.4);
      addLight(855, 190, 160, '#d9a5ac', 0.45, 0.09, 2.2);
      addLight(855, 310, 160, '#d9a5ac', 0.4, 0.09, 3.0);
      addLight(895, 520, 170, '#f0c58d', 0.6, 0.11, 1.1);
      addLight(550, 606, 100, '#8ed8cc', 0.5, 0.07, 0.8);
      addLight(550, 335, 140, '#f0b98c', 0.4, 0.14, 1.8);
      const cages = [[160, 150, 170, 80, 0], [160, 270, 170, 80, 1], [770, 150, 170, 80, 2]];
      cages.forEach((g, i) => {
        const x = g[0], y = g[1], cw = g[2], ch = g[3], cx = x + cw * 0.62 + 12, cy = y + ch - 36;
        const blink = Math.sin(time * 1.7 + i * 2.4) > 0.93 ? 0.1 : 1;
        if (blink > 0.2) {
          c.save(); c.globalCompositeOperation = 'lighter'; glow(c, cx, cy, 16, i === 1 ? '#9bd9cc' : '#f2c178', 0.32); c.restore();
          ellipse(c, cx - 4, cy, 1.9, 2.3, i === 1 ? '#a4efdd' : '#f8d58f'); ellipse(c, cx + 4, cy, 1.9, 2.3, i === 1 ? '#a4efdd' : '#f8d58f');
        }
      });
      for (let i = 0; i < 3; i++) { const fx = 310 + i * 28, fy = 92 + Math.abs(Math.sin(time * 1.2 + i)) * 7; line(c, fx, 74, fx, fy, 'rgba(210,185,170,.28)', 1.5); ellipse(c, fx, fy + 4, 7, 4, 'rgba(203,148,153,.55)'); }
    } else if (mapId === 'schoolroom') {
      addLight(640, 360, 470, '#a9c9cf', 0.23, 0.04, 0.2);
      addLight(180, 410, 215, '#b4dfe4', 0.5, 0.09, 0.6);
      addLight(1100, 410, 215, '#b4dfe4', 0.5, 0.09, 1.4);
      addLight(640, 668, 95, '#8ed8cc', 0.5, 0.07, 0.8);
      if (state.flags.relic_plate) { drawChalkName(c, time); addLight(640, 190, 270, '#8ce1d0', 0.68 + 0.06 * Math.sin(time * 1.8), 0.2, 1.2); }
      for (let i = 0; i < 24; i++) {
        const fx = 180 + hash(i, 1) * 920, fy = 250 + hash(i, 2) * 370 + Math.sin(time * 0.5 + i) * 10;
        if (fx > 570 && fx < 710) continue;
        ellipse(c, fx + Math.sin(time * 0.4 + i * 2) * 12, fy, 1.3, 1.3, 'rgba(205,230,230,.10)');
      }
      const gg = c.createLinearGradient(140, 260, 560, 590); gg.addColorStop(0, 'rgba(170,215,225,.06)'); gg.addColorStop(1, 'rgba(170,215,225,0)');
      c.save(); c.fillStyle = gg; c.beginPath(); c.moveTo(136, 250); c.lineTo(170, 250); c.lineTo(560, 610); c.lineTo(420, 640); c.closePath(); c.fill(); c.restore();
    } else if (mapId === 'factoryIn') {
      for (let i = 0; i < 3; i++) {
        const pulse = 0.55 + 0.35 * Math.sin(time * 2.6 + i * 2.1), px = [150, 1340, 750][i], py = [130, 130, 120][i];
        addLight(px, py, 185, '#f04b45', pulse, 0.16, i * 1.7);
      }
      addLight(1210, 165, 260, '#f0bd78', 0.86, 0.2, 1.3);
      addLight(460, 470, 470, '#a89898', 0.34, 0.045, 0.5);
      addLight(1060, 470, 440, '#a89898', 0.32, 0.045, 2.3);
      addLight(760, 360, 420, '#a34042', 0.34, 0.06, 0.4);
      addLight(750, 662, 260, '#db5b52', 0.42, 0.09, 1.2);
      addLight(750, 700, 340, '#b09a9e', 0.34, 0.045, 0.9);
      addLight(750, 806, 100, '#8ed8cc', 0.5, 0.07, 0.8);
      const cloths = [[560, 104, 155, '#7c2c34'], [606, 110, 236, '#52242d'], [930, 104, 184, '#813239'], [1170, 104, 124, '#472128'], [1260, 104, 196, '#6c2931'], [430, 104, 90, '#5e252d']];
      cloths.forEach((cl, i) => {
        const cx = cl[0], cy = cl[1], len = cl[2], col = cl[3], sw = 18 + Math.sin(time * 0.9 + i * 1.7) * 6;
        c.save(); c.fillStyle = rgba(col, 0.7);
        c.beginPath(); c.moveTo(cx - 9, cy); c.lineTo(cx + 7, cy);
        c.quadraticCurveTo(cx + 15 + sw, cy + len * 0.55, cx + 5 + sw, cy + len);
        c.lineTo(cx - 5 + sw, cy + len - 14); c.lineTo(cx - 10 + sw, cy + len);
        c.quadraticCurveTo(cx - 15 + sw, cy + len * 0.5, cx - 9, cy); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,190,160,.10)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - 2, cy + 4); c.quadraticCurveTo(cx + sw * 0.5, cy + len * 0.5, cx + sw, cy + len - 12); c.stroke();
        c.restore();
      });
      for (let i = 0; i < 5; i++) { const t = (time * 0.18 + i / 5) % 1; ellipse(c, 720 + t * 70, 236 - t * 70, 10 + t * 24, 8 + t * 15, `rgba(215,200,200,${(1 - t) * 0.035})`); }
    }
  }

  // ============================================================
  // 实体
  // ============================================================
  const NPCS = {
    overworld: [
      { id: 'niannian', type: 'girl', x: 590, y: 2445, aura: '#8fd8d0' },
      { id: 'zhou', type: 'guard', x: 430, y: 2630, aura: '#9ec5cf' },
      { id: 'lin', type: 'mother', x: 2050, y: 800, aura: '#e0a6b9' }
    ],
    store: [{ id: 'afu', type: 'clerk', x: 655, y: 148, aura: '#f2c27c' }],
    clinic: [{ id: 'nurse', type: 'nurse', x: 500, y: 225, aura: '#9bdccb' }],
    schoolroom: [{ id: 'xiaobei', type: 'boy', x: 640, y: 500, aura: '#9ecbe0' }]
  };

  function ghostStart(c, x, y, time, phase, aura, scale) {
    const bob = Math.sin(time * 2 + phase) * 1.8;
    c.save(); c.translate(x, y);
    ellipse(c, 2, 4, 17 * scale, 6 * scale, 'rgba(0,0,0,.42)');
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -28 * scale, 46 * scale, aura, 0.10); c.restore();
    c.translate(0, bob); c.scale(scale, scale);
    return bob;
  }

  function drawNpc(c, type, x, y, time, phase) {
    if (type === 'girl') {
      ghostStart(c, x, y, time, phase, '#8fd8d0', 0.96); c.globalAlpha = 0.96;
      line(c, -4, -14, -5, -2, 'rgba(214,222,220,.75)', 3.5); line(c, 4, -14, 5, -2, 'rgba(214,222,220,.75)', 3.5);
      c.fillStyle = '#d5d9d3'; c.strokeStyle = 'rgba(80,120,125,.65)'; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(-8, -35); c.lineTo(8, -35); c.quadraticCurveTo(17, -18, 15, -8); c.quadraticCurveTo(0, -3, -15, -8); c.quadraticCurveTo(-17, -18, -8, -35); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(93,142,147,.22)'; c.beginPath(); c.moveTo(-3, -34); c.lineTo(4, -34); c.quadraticCurveTo(9, -18, 6, -7); c.lineTo(-2, -6); c.closePath(); c.fill();
      c.strokeStyle = '#cfd6d2'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-9, -31); c.quadraticCurveTo(-17, -22, -12 + Math.sin(time * 1.7) * 2, -12); c.moveTo(9, -31); c.quadraticCurveTo(15, -23, 11 - Math.sin(time * 1.7) * 1.5, -14); c.stroke();
      ellipse(c, 0, -45, 10, 10.5, '#d7d4cb', 'rgba(50,75,80,.65)', 1.4);
      c.fillStyle = '#111a22'; c.beginPath(); c.arc(0, -46, 10.6, Math.PI, TAU); c.lineTo(11, -30); c.quadraticCurveTo(7, -35, 5, -44); c.lineTo(-5, -44); c.quadraticCurveTo(-7, -35, -11, -30); c.closePath(); c.fill();
      ellipse(c, -3.5, -44, 1.5, 2, '#2a3b42'); ellipse(c, 3.5, -44, 1.5, 2, '#2a3b42');
      c.save(); c.translate(17, -11); c.rotate(-0.12); fillRR(c, -6, -6, 15, 10, 1, '#e6d6ae', 'rgba(80,60,40,.6)', 1); c.fillStyle = 'rgba(100,75,50,.55)'; c.fillRect(-1, -3, 7, 1.2); c.fillRect(-1, 0, 4, 1.2); c.restore();
      c.restore();
    } else if (type === 'guard') {
      ghostStart(c, x, y, time, phase, '#9ec5cf', 1.02);
      line(c, -6, -12, -6, -2, '#18242e', 6); line(c, 6, -12, 6, -2, '#18242e', 6);
      fillRR(c, -15, -40, 30, 32, 7, '#2b4455', '#0c151d', 1.5);
      c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(-14, -38, 28, 3);
      c.fillStyle = '#151e28'; c.fillRect(-15, -20, 30, 4); c.fillStyle = '#c4a66d'; c.fillRect(-3, -21, 6, 6);
      ellipse(c, -8, -33, 2, 2, '#d0b278'); fillRR(c, -14, -43, 8, 6, 1, '#c5a666', '#3d301c', 1);
      c.strokeStyle = '#2b4455'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-13, -35); c.quadraticCurveTo(-22, -24, -8, -19); c.moveTo(13, -35); c.quadraticCurveTo(22, -24, 8, -19); c.stroke();
      ellipse(c, 0, -50, 10, 11, '#c7b6a1', '#2c2a2b', 1.5);
      c.fillStyle = '#1b3142'; c.beginPath(); c.arc(0, -53, 11, Math.PI, TAU); c.lineTo(12, -50); c.lineTo(-12, -50); c.closePath(); c.fill();
      fillRR(c, -13, -51, 26, 4, 2, '#0d1b26', '#3c4c58', 1); fillRR(c, -4, -61, 8, 5, 1, '#c3a36a', '#3a2c1b', 1);
      ellipse(c, -3.5, -49, 1.3, 1.6, '#2a2524'); ellipse(c, 3.5, -49, 1.3, 1.6, '#2a2524');
      c.strokeStyle = 'rgba(90,85,80,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -44.5); c.quadraticCurveTo(0, -42.2, 5, -44.5); c.stroke();
      c.restore();
    } else if (type === 'mother') {
      ghostStart(c, x, y, time, phase, '#e0a6b9', 1.03);
      c.fillStyle = '#5b2c3d'; c.strokeStyle = '#231018'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-9, -36); c.lineTo(9, -36); c.quadraticCurveTo(17, -16, 16, -3); c.quadraticCurveTo(0, 3, -16, -3); c.quadraticCurveTo(-17, -16, -9, -36); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(230,165,185,.2)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-3, -34); c.quadraticCurveTo(-7, -16, -8, -3); c.moveTo(4, -34); c.quadraticCurveTo(8, -18, 8, -3); c.stroke();
      c.strokeStyle = '#6c3549'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, -33); c.quadraticCurveTo(-16, -22, -5, -15); c.moveTo(10, -33); c.quadraticCurveTo(16, -22, 5, -15); c.stroke();
      ellipse(c, -4, -15, 3.5, 2.8, '#cfc0b7'); ellipse(c, 4, -15, 3.5, 2.8, '#cfc0b7');
      ellipse(c, 0, -47, 9.5, 10.5, '#d3c4ba', '#2d2025', 1.4);
      c.fillStyle = '#1b121a'; c.beginPath(); c.arc(0, -48, 10, Math.PI, TAU); c.lineTo(10, -38); c.lineTo(5, -43); c.lineTo(-5, -43); c.lineTo(-10, -38); c.closePath(); c.fill();
      ellipse(c, 0, -59, 6, 5, '#21141d', '#0c070b', 1.2);
      ellipse(c, -3.5, -46, 1.3, 1.8, '#2a1c24'); ellipse(c, 3.5, -46, 1.3, 1.8, '#2a1c24');
      line(c, -3.5, -44, -4, -38, 'rgba(185,215,225,.45)', 1.2);
      c.restore();
    } else if (type === 'nurse') {
      ghostStart(c, x, y, time, phase, '#9bdccb', 1.0);
      line(c, -5, -12, -5, -2, '#d8ded8', 4); line(c, 5, -12, 5, -2, '#d8ded8', 4);
      fillRR(c, -12, -37, 24, 29, 6, '#d5dfda', '#3b5554', 1.5);
      c.strokeStyle = 'rgba(60,95,92,.45)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -36); c.lineTo(0, -10); c.stroke();
      c.fillStyle = '#7dc9b8'; c.fillRect(-2.5, -28, 5, 2); c.fillRect(-1, -29.5, 2, 5);
      c.strokeStyle = '#d5dfda'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, -32); c.quadraticCurveTo(-16, -22, -7, -16); c.moveTo(11, -32); c.quadraticCurveTo(16, -22, 7, -16); c.stroke();
      c.save(); c.translate(0, -16); c.rotate(-0.1); fillRR(c, -11, 0, 24, 17, 1, '#7c6448', '#2c2014', 1.2); fillRR(c, -8, 3, 18, 11, 1, '#e0d8c2'); c.fillStyle = 'rgba(90,80,65,.5)'; c.fillRect(-5, 6, 12, 1.3); c.fillRect(-5, 9, 8, 1.3); c.restore();
      ellipse(c, 0, -46, 9.5, 10.5, '#d1c5ba', '#2c2421', 1.4);
      c.fillStyle = '#181b21'; c.beginPath(); c.arc(0, -47, 9.7, Math.PI, TAU); c.lineTo(9, -40); c.lineTo(4, -43); c.lineTo(-4, -43); c.lineTo(-9, -40); c.closePath(); c.fill();
      fillRR(c, -9, -60, 18, 8, 2, '#dbe4df', '#557572', 1.2); c.fillStyle = '#6fb7a7'; c.fillRect(-1, -58, 2, 4); c.fillRect(-2, -57, 4, 2);
      ellipse(c, -3.4, -45, 1.3, 1.7, '#2a2425'); ellipse(c, 3.4, -45, 1.3, 1.7, '#2a2425');
      fillRR(c, -6, -41, 12, 5, 2, 'rgba(192,224,213,.9)', 'rgba(50,90,85,.6)', 1);
      c.restore();
    } else if (type === 'boy') {
      ghostStart(c, x, y, time, phase, '#9ecbe0', 0.95);
      c.lineCap = 'round'; c.strokeStyle = '#cfd2cb'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-4.5, -4); c.lineTo(-4.5, -1); c.moveTo(4.5, -4); c.lineTo(4.5, -1); c.stroke();
      fillRR(c, -8, -17, 7, 14, 2, '#23364d', '#0c131d', 1.2); fillRR(c, 1, -17, 7, 14, 2, '#23364d', '#0c131d', 1.2);
      fillRR(c, -12, -36, 24, 23, 5, '#cdd7dc', '#314b5c', 1.5);
      c.fillStyle = '#8b3338'; c.beginPath(); c.moveTo(-8, -36); c.lineTo(8, -36); c.lineTo(0, -25); c.closePath(); c.fill();
      c.fillStyle = 'rgba(50,80,100,.5)'; c.fillRect(-1, -29, 2, 13); for (let i = 0; i < 2; i++) ellipse(c, 0, -22 + i * 6, 1.2, 1.2, '#879fab');
      line(c, -9, -35, -7, -16, '#6e5843', 2.5); line(c, 9, -35, 7, -16, '#6e5843', 2.5);
      c.strokeStyle = '#cdd7dc'; c.lineWidth = 4; c.beginPath(); c.moveTo(-11, -32); c.lineTo(-13 + Math.sin(time * 2) * 1, -15); c.moveTo(11, -32); c.lineTo(13 - Math.sin(time * 2) * 1, -15); c.stroke();
      ellipse(c, 0, -46, 9.5, 10.5, '#d1c4b6', '#2b2420', 1.4);
      c.fillStyle = '#151c25'; c.beginPath(); c.arc(0, -47, 9.7, Math.PI * 1.05, TAU + 0.05); c.lineTo(9, -42); c.lineTo(4, -44); c.lineTo(-4, -44); c.lineTo(-9, -42); c.closePath(); c.fill();
      ellipse(c, -3.4, -45, 1.3, 1.6, '#282b33'); ellipse(c, 3.4, -45, 1.3, 1.6, '#282b33');
      line(c, -2, -39.7, 2, -39.7, 'rgba(85,60,55,.65)', 1.1);
      c.restore();
    } else if (type === 'clerk') {
      c.save(); c.translate(x, y); c.translate(0, Math.sin(time * 1.8) * 1.2);
      ellipse(c, 2, 3, 16, 5, 'rgba(0,0,0,.4)');
      fillRR(c, -15, -36, 30, 34, 8, '#efe0bf', '#3c2e22', 1.5);
      fillRR(c, -11, -32, 22, 29, 5, '#7d5a3b', '#2c1d12', 1.3);
      c.fillStyle = 'rgba(255,225,180,.25)'; c.fillRect(-8, -27, 16, 4);
      txt(c, '福', 0, -14, { size: 12, color: 'rgba(245,222,178,.75)', font: SERIF });
      c.strokeStyle = '#e6d2ad'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-13, -31); c.quadraticCurveTo(-23, -20, -16, -12); c.moveTo(13, -31); c.quadraticCurveTo(23, -20, 16, -12); c.stroke();
      ellipse(c, -16, -11, 4, 3, '#d5b697'); ellipse(c, 16, -11, 4, 3, '#d5b697');
      ellipse(c, 0, -47, 11.5, 12, '#d6b590', '#3b2a1e', 1.5);
      c.fillStyle = '#1d1a1c'; c.beginPath(); c.arc(0, -49, 11.6, Math.PI * 1.02, TAU); c.lineTo(11, -43); c.lineTo(-11, -43); c.closePath(); c.fill();
      c.strokeStyle = '#3b2b20'; c.lineWidth = 1.4; c.beginPath(); c.arc(-4, -46, 2, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, -46, 2, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
      c.beginPath(); c.arc(0, -40.5, 3, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      c.fillStyle = 'rgba(166,80,74,.85)'; c.beginPath(); c.moveTo(-12, -36); c.lineTo(0, -33); c.lineTo(12, -36); c.lineTo(9, -42); c.lineTo(-9, -42); c.closePath(); c.fill();
      c.restore();
    }
  }

  function drawNianGao(c, x, y, time, charm) {
    c.save(); c.translate(x, y);
    ellipse(c, 2, 5, 24, 8, 'rgba(0,0,0,.38)');
    const tail = Math.sin(time * 1.9) * 0.5;
    c.strokeStyle = '#b77c4c'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(13, -15); c.quadraticCurveTo(34, -20 + tail * 8, 30 + tail * 12, -3); c.stroke();
    ellipse(c, 0, -18, 17, 15, '#c68b55', '#3a2318', 1.6); ellipse(c, -5, -22, 11, 9, 'rgba(255,225,175,.18)');
    c.fillStyle = 'rgba(110,65,35,.55)'; for (let i = 0; i < 3; i++) c.fillRect(-6 + i * 7, -31, 4, 2.5);
    ellipse(c, -10, -7, 6, 4, '#d8a36e', '#3a2318', 1.2); ellipse(c, 10, -7, 6, 4, '#d8a36e', '#3a2318', 1.2);
    ellipse(c, 0, -34, 13, 11.5, '#cf9359', '#3a2318', 1.6);
    c.fillStyle = '#b67a48'; c.beginPath(); c.moveTo(-11, -41); c.lineTo(-8, -53); c.lineTo(-1, -43); c.closePath(); c.fill(); c.beginPath(); c.moveTo(11, -41); c.lineTo(8, -53); c.lineTo(1, -43); c.closePath(); c.fill();
    c.fillStyle = '#d99994'; c.beginPath(); c.moveTo(-8, -44); c.lineTo(-7, -49); c.lineTo(-4, -45); c.closePath(); c.fill(); c.beginPath(); c.moveTo(8, -44); c.lineTo(7, -49); c.lineTo(4, -45); c.closePath(); c.fill();
    const blink = Math.sin(time * 1.3) > 0.96;
    if (blink) { line(c, -6, -34, -2, -34, '#3a2318', 1.6); line(c, 2, -34, 6, -34, '#3a2318', 1.6); }
    else {
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, -4, -35, 7, '#9fe2b0', 0.35); glow(c, 4, -35, 7, '#9fe2b0', 0.35); c.restore();
      ellipse(c, -4, -35, 2, 2.6, '#c2e9b8'); ellipse(c, 4, -35, 2, 2.6, '#c2e9b8'); ellipse(c, -4, -35, 0.8, 1.8, '#22301f'); ellipse(c, 4, -35, 0.8, 1.8, '#22301f');
    }
    ellipse(c, 0, -29.5, 2.2, 1.6, '#a15d57'); line(c, 0, -28, 0, -27, '#3a2318', 1);
    c.strokeStyle = '#3a2318'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2, -26.5); c.quadraticCurveTo(-4.5, -24.5, -5.5, -26); c.moveTo(2, -26.5); c.quadraticCurveTo(4.5, -24.5, 5.5, -26); c.stroke();
    c.strokeStyle = 'rgba(240,220,190,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-7, -29); c.lineTo(-19, -31); c.moveTo(-7, -27); c.lineTo(-18, -25); c.moveTo(7, -29); c.lineTo(19, -31); c.moveTo(7, -27); c.lineTo(18, -25); c.stroke();
    c.strokeStyle = '#9d3d44'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, -26, 12.5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    ellipse(c, 0, -14.5, 4.2, 4.2, charm ? '#f0d18c' : '#b89868', '#3a2318', 1.1);
    if (charm) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -14.5, 12, '#f3d18f', 0.38); c.restore(); }
    c.restore();
  }

  function drawPlayer(c, p, state, time) {
    const crouch = state.crouch, moving = p.moving;
    const bob = moving ? Math.abs(Math.sin(p.anim * 10)) * 2.0 : Math.sin(time * 2) * 0.5;
    c.save(); c.translate(p.x, p.y);
    ellipse(c, 0, 3, 17, 7, 'rgba(0,0,0,.5)');
    c.save(); c.scale(1, crouch ? 0.82 : 1);
    const sw = moving ? Math.sin(p.anim * 13) * 5.5 : 0;
    c.strokeStyle = '#121a24'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-5, -12); c.lineTo(-5 + sw, -1); c.moveTo(5, -12); c.lineTo(5 - sw, -1); c.stroke();
    c.strokeStyle = '#2f4152'; c.lineWidth = 3; c.beginPath(); c.moveTo(-5 + sw, -2); c.lineTo(-2 + sw, -2); c.moveTo(5 - sw, -2); c.lineTo(2 - sw, -2); c.stroke();
    const cg = c.createLinearGradient(0, -46, 0, -8); cg.addColorStop(0, '#38556b'); cg.addColorStop(1, '#1d3244');
    fillRR(c, -13, -41 - bob * 0.2, 26, 32, 8, cg, '#081018', 1.5);
    c.strokeStyle = 'rgba(6,12,20,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -38); c.lineTo(0, -12); c.stroke();
    ellipse(c, -3.2, -29, 1.4, 1.4, '#d1b178'); ellipse(c, -3.2, -22, 1.4, 1.4, '#d1b178');
    fillRR(c, -15, -45 - bob * 0.2, 30, 7.5, 3.5, '#c74b48', '#3b1414', 1.3);
    c.fillStyle = '#b7413f'; c.beginPath(); c.moveTo(-13, -42); c.lineTo(-26 - Math.sin(time * 5 + p.anim) * 3, -36); c.lineTo(-23, -30); c.lineTo(-11, -39); c.closePath(); c.fill();
    const hy = -53 - bob * 0.2;
    ellipse(c, 0, hy, 11, 11, '#d9b99c', '#2b1e1a', 1.6);
    c.fillStyle = '#18202a'; c.beginPath(); c.arc(0, hy - 1, 11.4, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(6, hy - 6, 0, hy - 3); c.quadraticCurveTo(-6, hy - 6, -11.3, hy - 1); c.fill();
    const fx = p.dirX || 0, fy = p.dirY === undefined ? 1 : p.dirY;
    if (fy > -0.45) {
      ellipse(c, fx * 3.2 - 3 + fx * 1.4, hy + 1.5, 1.4, 1.8, '#1c1717'); ellipse(c, fx * 3.2 + 3 + fx * 1.4, hy + 1.5, 1.4, 1.8, '#1c1717');
      if (fy > 0.5) { c.strokeStyle = 'rgba(70,40,36,.6)'; c.lineWidth = 1.1; c.beginPath(); c.arc(fx * 3.2, hy + 4.4, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    }
    const ang = Math.atan2(fy, fx), ax = Math.cos(ang) * 10, ay = Math.sin(ang) * 6;
    c.strokeStyle = '#2d485d'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(fx > 0 ? 8 : -8, -34); c.lineTo(fx > 0 ? 10 + ax : -10 + ax, -26 + ay); c.stroke();
    if (state.flashlight && state.battery > 0) {
      c.save(); c.translate(fx > 0 ? 10 + ax : -10 + ax, -26 + ay); c.rotate(ang);
      fillRR(c, 0, -3, 15, 6, 2, '#c9b071', '#221a10', 1.2); c.fillStyle = '#fff1c4'; c.fillRect(14, -3.4, 3, 6.8);
      glow(c, 18, 0, 16, '#ffe3a6', 0.55); c.restore();
    }
    c.restore(); c.restore();
  }

  function drawWatcher(c, w, time) {
    const chase = w.state === 'chase', alert = chase || (w.alertT || 0) > 0;
    const bob = Math.sin(time * 1.8 + w.x * 0.02) * 3;
    c.save(); c.translate(w.x, w.y);
    ellipse(c, 0, 4, 22, 8, 'rgba(0,0,0,.58)');
    c.strokeStyle = 'rgba(5,8,12,.82)'; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = -1.45 + i * 0.72, len = 28 + Math.sin(time * 2 + i) * 9;
      c.beginPath(); c.moveTo(Math.cos(a) * 12, -30); c.quadraticCurveTo(Math.cos(a) * (len + 12), -26 + Math.sin(time + i) * 6, Math.cos(a) * (len + 4), -4 + Math.sin(a) * 6); c.stroke();
    }
    const bg = c.createLinearGradient(0, -80, 0, 0); bg.addColorStop(0, chase ? '#1a131b' : '#0e141d'); bg.addColorStop(1, '#020406');
    c.fillStyle = bg; c.strokeStyle = chase ? 'rgba(225,72,62,.6)' : 'rgba(110,140,150,.25)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-13, -60); c.quadraticCurveTo(-20, -35, -15, -8); c.lineTo(-19, 2); c.lineTo(-9, -3); c.lineTo(-4, 4); c.lineTo(2, -3); c.lineTo(9, 4); c.lineTo(15, -3); c.lineTo(19, 2); c.quadraticCurveTo(20, -35, 13, -60); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#080c12'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-12, -52); c.quadraticCurveTo(-28, -30, -24 + Math.sin(time * 2) * 3, -10); c.moveTo(12, -52); c.quadraticCurveTo(27, -32, 26 - Math.sin(time * 2) * 3, -12); c.stroke();
    c.strokeStyle = 'rgba(120,145,150,.42)'; c.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-24 + Math.sin(time * 2) * 3, -10); c.lineTo(-25 + i * 4, -3); c.moveTo(26 - Math.sin(time * 2) * 3, -12); c.lineTo(27 + i * 4, -5); c.stroke(); }
    c.fillStyle = chase ? '#a5252a' : '#5a1c20'; c.beginPath(); c.moveTo(0, -55); c.lineTo(4, -49); c.lineTo(1, -30); c.lineTo(-3, -49); c.closePath(); c.fill();
    const hy = -68 + bob;
    ellipse(c, 0, hy, 12, 15, chase ? '#d8c3b3' : '#b8c1ba', '#1a1f24', 2);
    ellipse(c, 0, hy + 1, 8, 10, 'rgba(30,30,32,.35)');
    const ec = chase ? '#ff5a4c' : '#d6c384';
    ellipse(c, -4, hy - 1, 2.3, chase ? 3 : 1.9, '#fff2d2'); ellipse(c, 4, hy - 1, 2.3, chase ? 3 : 1.9, '#fff2d2');
    ellipse(c, -4, hy - 1, 1.2, 1.5, ec); ellipse(c, 4, hy - 1, 1.2, 1.5, ec);
    c.strokeStyle = chase ? 'rgba(80,15,15,.95)' : 'rgba(30,35,40,.7)'; c.lineWidth = chase ? 2.2 : 1.3;
    c.beginPath(); if (chase) c.arc(0, hy + 6, 5.5, 0.1 * Math.PI, 0.9 * Math.PI); else { c.moveTo(-3, hy + 8); c.lineTo(3, hy + 8); } c.stroke();
    if (chase) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, -4, hy - 1, 11, '#ff5a4c', 0.5); glow(c, 4, hy - 1, 11, '#ff5a4c', 0.5); c.restore(); }
    if (alert) txt(c, '!', 0, hy - 33 + bob, { size: 28, weight: 700, color: chase ? '#ff6659' : '#ffd58f', stroke: 'rgba(0,0,0,.75)', strokeW: 4 });
    c.restore();
  }

  function drawEcho(c, e, time) {
    const bob = Math.sin(time * 2.1 + e.x * 0.03) * 6;
    c.save(); c.translate(e.x, e.y + bob);
    glow(c, 0, 0, 42, '#7fd0c0', 0.35 + 0.08 * Math.sin(time * 3 + e.x));
    c.save(); c.rotate(Math.PI / 4 + Math.sin(time * 1.3) * 0.08); fillRR(c, -8, -8, 16, 16, 2, '#9fe7da', 'rgba(220,255,248,.9)', 1.3); c.restore();
    txt(c, '回', 0, 1, { size: 9, color: '#0e3434', font: SERIF, weight: 600 });
    for (let i = 0; i < 3; i++) { const t = (time * 0.5 + i / 3) % 1; ellipse(c, Math.sin(time * 2 + i * 3) * (8 + t * 10), 10 + t * 22, 1.8 * (1 - t) + 0.5, 1.8 * (1 - t) + 0.5, `rgba(127,208,192,${(1 - t) * 0.5})`); }
    c.restore();
  }

  function drawBell(c, b, time) {
    const bob = Math.sin(time * 3 + b.x) * 2.5;
    c.save(); c.translate(b.x, b.y + bob);
    glow(c, 0, 0, 32, '#f3ce89', 0.28 + 0.08 * Math.sin(time * 4));
    c.save(); c.rotate(Math.sin(time * 2.4 + b.x) * 0.16);
    c.fillStyle = '#dab06e'; c.strokeStyle = '#4a3117'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-9, 5); c.quadraticCurveTo(-8, -9, 0, -11); c.quadraticCurveTo(8, -9, 9, 5); c.lineTo(12, 9); c.lineTo(-12, 9); c.closePath(); c.fill(); c.stroke();
    ellipse(c, 0, 12, 3.2, 3.2, '#8c6233', '#3b2515', 1.1); fillRR(c, -4, -14, 8, 4, 2, '#f0d396', '#4a3117', 1); line(c, 0, -17, 0, -13, '#d3a760', 2);
    c.restore(); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = time * 0.8 + i * 2.1, sx = b.x + Math.cos(a) * 24, sy = b.y + bob + Math.sin(a * 1.7) * 17;
      line(c, sx - 4, sy, sx + 4, sy, 'rgba(255,230,170,.55)', 1.2); line(c, sx, sy - 4, sx, sy + 4, 'rgba(255,230,170,.55)', 1.2);
    }
    c.restore();
  }

  function drawBatteryPickup(c, x, y, time) {
    const bob = Math.sin(time * 2.5 + x) * 2;
    c.save(); c.translate(x, y + bob);
    glow(c, 0, 0, 26, '#f0c27a', 0.26); c.rotate(-0.25);
    fillRR(c, -9, -14, 18, 28, 3, '#50626a', '#1b2429', 1.5);
    fillRR(c, -6, -10, 12, 18, 2, '#dfb573', '#4c341b', 1.1);
    c.fillStyle = '#2a2017'; c.fillRect(-1.5, -6, 3, 11); c.fillRect(-6, -1.5, 12, 3);
    fillRR(c, -4, -18, 8, 5, 1, '#b9c0bc', '#303a3f', 1.1);
    c.restore();
  }

  function drawTruthSparkle(c, time) {
    const x = 1210, y = 166 + Math.sin(time * 2) * 3;
    glow(c, x, y, 36, '#f2cb86', 0.3 + 0.08 * Math.sin(time * 3));
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = time * 0.9 + i * 1.7, sx = x + Math.cos(a) * 20, sy = y + Math.sin(a * 1.3) * 12;
      line(c, sx - 4, sy, sx + 4, sy, 'rgba(255,236,185,.65)', 1.2); line(c, sx, sy - 4, sx, sy + 4, 'rgba(255,236,185,.65)', 1.2);
    }
    c.restore();
  }

  function echoRevealed(state, echo) {
    if (state.map !== echo.map || state.echoes.includes(echo.id)) return false;
    if (!(state.flashlight && state.battery > 0)) return false;
    const dx = echo.x - state.player.x, dy = echo.y - state.player.y, dist = Math.hypot(dx, dy);
    if (dist < 140) return true;
    if (dist > 335) return false;
    const len = Math.hypot(state.player.dirX, state.player.dirY) || 1;
    return (dx * state.player.dirX + dy * state.player.dirY) / (dist * len) > 0.55;
  }

  function drawEntities(c, mapId, state, runtime, time) {
    const list = [];
    (NPCS[mapId] || []).forEach(n => {
      list.push({ y: n.y, kind: 'npc', n });
      addLight(n.x, n.y - 28, 88, n.aura, 0.42, 0.11, n.x * 0.01);
    });
    list.push({ y: state.player.y + 0.1, kind: 'player' });
    (runtime.watchers || []).forEach(w => {
      list.push({ y: w.y, kind: 'watcher', w });
      const chase = w.state === 'chase';
      addLight(w.x, w.y - 42, chase ? 175 : 88, chase ? '#ff5a4c' : '#d1bd82', chase ? 0.48 : 0.24, chase ? 0.18 : 0.065, w.x * 0.01);
    });
    D.ECHOES.forEach(e => {
      if (e.map === mapId && !state.echoes.includes(e.id) && echoRevealed(state, e)) {
        list.push({ y: e.y, kind: 'echo', e });
        addLight(e.x, e.y, 96, '#7fd0c0', 0.72, 0.2, e.x * 0.02);
      }
    });
    D.BELLS.forEach(b => {
      if (b.map === mapId && !state.bells.includes(b.id)) {
        list.push({ y: b.y, kind: 'bell', b });
        addLight(b.x, b.y, 82, '#f1c782', 0.62, 0.18, b.x * 0.01);
      }
    });
    if (mapId === 'pet') {
      if (!state.picked.pet_battery) { list.push({ y: 588, kind: 'pickup' }); addLight(895, 588, 88, '#f0c27a', 0.5, 0.15, 2.3); }
      list.push({ y: 342, kind: 'cat' });
      addLight(550, 330, 84, '#f0b98c', 0.35, 0.1, 1.1);
    }
    list.sort((a, b) => a.y - b.y);
    list.forEach(it => {
      if (it.kind === 'npc') drawNpc(c, it.n.type, it.n.x, it.n.y, time, it.n.x * 0.02);
      else if (it.kind === 'player') drawPlayer(c, state.player, state, time);
      else if (it.kind === 'watcher') drawWatcher(c, it.w, time);
      else if (it.kind === 'echo') drawEcho(c, it.e, time);
      else if (it.kind === 'bell') drawBell(c, it.b, time);
      else if (it.kind === 'pickup') drawBatteryPickup(c, 895, 588, time);
      else if (it.kind === 'cat') drawNianGao(c, 550, 340, time, state.flags.catCharm);
    });
    if (mapId === 'factoryIn' && !state.flags.truth) {
      drawTruthSparkle(c, time);
      addLight(1210, 166, 115, '#f1c27a', 0.6, 0.17, 1.3);
    }
  }

  // ============================================================
  // 光照与屏幕效果
  // ============================================================
  function applyLighting(ctx, map, state, runtime, cam, time) {
    const darkness = map.darkness;
    const px = state.player.x - cam.x, py = state.player.y - cam.y;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over'; lctx.globalAlpha = 1;
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(3,6,12,${darkness})`; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of frameLights) {
      const sx = l.x - cam.x, sy = l.y - cam.y;
      if (sx + l.r < -40 || sx - l.r > W + 40 || sy + l.r < -40 || sy - l.r > H + 40) continue;
      const flick = 0.9 + 0.1 * Math.sin(time * 2.2 + l.phase);
      const a = clamp(l.cut * flick, 0, 1);
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, l.r);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,255,255,${a * 0.62})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(sx, sy, l.r, 0, TAU); lctx.fill();
    }
    {
      const g = lctx.createRadialGradient(px, py - 12, 0, px, py - 12, 108);
      g.addColorStop(0, 'rgba(255,255,255,.56)'); g.addColorStop(0.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(px, py - 12, 108, 0, TAU); lctx.fill();
    }
    const lightOn = state.flashlight && state.battery > 0;
    const ang = Math.atan2(state.player.dirY, state.player.dirX || 0.001);
    const len = 430, spread = 0.5;
    if (lightOn) {
      const fl = 0.97 + 0.03 * Math.sin(time * 21);
      lctx.save(); lctx.beginPath(); lctx.moveTo(px + Math.cos(ang) * 14, py - 8 + Math.sin(ang) * 14);
      lctx.arc(px, py - 8, len, ang - spread, ang + spread); lctx.closePath(); lctx.clip();
      const g = lctx.createRadialGradient(px, py - 8, 10, px, py - 8, len);
      g.addColorStop(0, 'rgba(255,255,255,.99)'); g.addColorStop(0.32, `rgba(255,255,255,${0.93 * fl})`); g.addColorStop(0.68, `rgba(255,255,255,${0.58 * fl})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.fillRect(px - len, py - 8 - len, len * 2, len * 2);
      lctx.restore();
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const l of frameLights) {
      const sx = l.x - cam.x, sy = l.y - cam.y;
      if (sx + l.r < -40 || sx - l.r > W + 40 || sy + l.r < -40 || sy - l.r > H + 40) continue;
      const p = 0.88 + 0.12 * Math.sin(time * 2 + l.phase);
      glow(ctx, sx, sy, l.r * 0.8, l.color, l.glow * p);
    }
    if (lightOn) {
      ctx.save(); ctx.beginPath(); ctx.moveTo(px + Math.cos(ang) * 14, py - 8 + Math.sin(ang) * 14);
      ctx.arc(px, py - 8, len, ang - spread, ang + spread); ctx.closePath(); ctx.clip();
      const g = ctx.createRadialGradient(px, py - 8, 10, px, py - 8, len);
      g.addColorStop(0, 'rgba(255,226,170,.13)'); g.addColorStop(0.55, 'rgba(255,220,160,.055)'); g.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = g; ctx.fillRect(px - len, py - 8 - len, len * 2, len * 2); ctx.restore();
    }
    ctx.restore();
  }

  function drawScreenFx(ctx, mapId, state, time) {
    if (mistPattern) {
      const isWorld = mapId === 'overworld', layers = isWorld ? 3 : 1;
      for (let i = 0; i < layers; i++) {
        const speed = 9 + i * 7, tileW = 1280, tileH = 400 + i * 40;
        const ox = -((time * speed + i * 380) % (tileW + 400));
        ctx.save(); ctx.globalAlpha = isWorld ? (0.085 - i * 0.015) : 0.035;
        for (let k = 0; k < 3; k++) ctx.drawImage(mistPattern, ox + k * tileW, 150 + i * 90, tileW, tileH);
        ctx.restore();
      }
    }
    if (mapId === 'overworld') {
      ctx.save(); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (let i = 0; i < 105; i++) {
        const sp = 440 + hash(i, 5) * 260;
        const x = (hash(i, 1) * (W + 120) + time * 70) % (W + 120) - 60;
        const y = (hash(i, 2) * (H + 80) + time * sp) % (H + 80) - 40;
        const len = 11 + hash(i, 3) * 13;
        ctx.strokeStyle = `rgba(170,205,220,${0.055 + hash(i, 4) * 0.075})`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.28, y + len); ctx.stroke();
      }
      ctx.restore();
    }
    if (state.sanity < 36) {
      const k = (36 - state.sanity) / 36;
      const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
      rg.addColorStop(0, 'rgba(90,10,14,0)'); rg.addColorStop(1, `rgba(115,14,18,${0.22 + k * 0.34 + 0.05 * Math.sin(time * 4.2)})`);
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(0,0,0,.22)'); vg.addColorStop(1, 'rgba(0,0,0,.68)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (grainPattern) {
      const ox = Math.floor((time * 39) % 160), oy = Math.floor((time * 57) % 160);
      ctx.save(); ctx.globalAlpha = 0.055; ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(grainPattern, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
    }
  }

  function drawPrompt(ctx, prompt, cam, time) {
    const x = prompt.x - cam.x, y = prompt.y - cam.y;
    if (x < -60 || x > W + 60 || y < -40 || y > H + 80) return;
    ctx.save(); ctx.font = `500 14px ${SANS}`;
    const tw = ctx.measureText(prompt.label).width, bw = tw + 60;
    const px = clamp(x, bw / 2 + 14, W - bw / 2 - 14);
    const py = clamp(y - 66 + Math.sin(time * 3) * 2.2, 64, H - 136);
    const bx = px - bw / 2;
    ctx.save(); ctx.translate(x, y - 24); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(223,181,115,.92)'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    ctx.strokeStyle = 'rgba(223,181,115,.32)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(px, py + 15); ctx.stroke();
    fillRR(ctx, bx, py - 15, bw, 30, 4, 'rgba(6,11,17,.93)', 'rgba(223,181,115,.58)', 1.2);
    fillRR(ctx, bx + 8, py - 10, 25, 20, 3, '#e6c58d', '#f7e6c0', 1);
    txt(ctx, 'E', bx + 20.5, py + 0.5, { size: 13, weight: 700, color: '#1a1510' });
    txt(ctx, prompt.label, bx + 41, py + 0.5, { size: 14, weight: 500, color: '#f1e7d4', align: 'left' });
    ctx.restore();
  }

  function drawWorld(ctx, state, runtime, time, dt) {
    frameLights = [];
    const mapId = state.map, map = D.MAPS[mapId], cam = runtime.cam;
    view.camX = cam.x; view.camY = cam.y;
    ctx.save();
    ctx.fillStyle = '#03060a'; ctx.fillRect(0, 0, W, H);
    if (mapId === 'overworld') ctx.drawImage(caches.overworld, cam.x, cam.y, W, H, 0, 0, W, H);
    else ctx.drawImage(caches[mapId], -cam.x, -cam.y);
    ctx.save(); ctx.translate(-cam.x, -cam.y);
    drawDynamicWorld(ctx, mapId, state, time, dt);
    drawEntities(ctx, mapId, state, runtime, time, dt);
    ctx.restore();
    applyLighting(ctx, map, state, runtime, cam, time);
    drawScreenFx(ctx, mapId, state, time);
    if (runtime.prompt) drawPrompt(ctx, runtime.prompt, cam, time);
    ctx.restore();
  }

  // ============================================================
  // 标题画面
  // ============================================================
  function drawTitle(ctx, time) {
    ctx.save();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#03070d'); sky.addColorStop(0.42, '#0a1520'); sky.addColorStop(0.7, '#1a2029'); sky.addColorStop(1, '#080a10');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    glow(ctx, 1000, 150, 300, '#7fa6b0', 0.12);
    ellipse(ctx, 1006, 146, 48, 48, '#cbd2c5'); ellipse(ctx, 1022, 138, 43, 43, 'rgba(7,13,22,.96)');
    glow(ctx, 990, 146, 70, '#cfd9cc', 0.085);
    for (let i = 0; i < 5; i++) {
      const cx = 760 + i * 115 + Math.sin(time * 0.035 + i) * 34, cy = 105 + (i % 3) * 33;
      ellipse(ctx, cx, cy, 150 + i * 14, 10 + (i % 2) * 5, 'rgba(13,25,36,.52)');
      ellipse(ctx, cx - 40, cy - 8, 90, 8, 'rgba(28,43,56,.32)');
    }
    for (let i = 0; i < 30; i++) {
      const bw = 34 + hash(i, 1) * 48, bx = 540 + i * 27 + hash(i, 2) * 14, bh = 70 + hash(i, 3) * 185, by = 520 - bh;
      ctx.fillStyle = mix('#0b141d', '#101a24', hash(i, 4)); ctx.fillRect(bx, by, bw, bh + 70);
      ctx.fillStyle = 'rgba(190,205,210,.05)'; ctx.fillRect(bx, by, bw, 2.5);
      for (let k = 0; k < 8; k++) {
        if (hash(i * 5 + 1, k + 9) > 0.63) {
          const wx = bx + 7 + (k % 3) * (bw - 14) / 3, wy = by + 14 + Math.floor(k / 3) * 25;
          const a = 0.16 + 0.22 * hash(i, k + 20);
          ctx.fillStyle = `rgba(226,178,112,${a})`; ctx.fillRect(wx, wy, 5, 8);
        }
      }
      if (hash(i, 7) > 0.7) { ctx.strokeStyle = 'rgba(90,110,120,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx + bw * 0.7, by); ctx.lineTo(bx + bw * 0.7, by - 28); ctx.stroke(); }
    }
    const hz = ctx.createLinearGradient(0, 380, 0, 620);
    hz.addColorStop(0, 'rgba(64,34,35,0)'); hz.addColorStop(0.55, 'rgba(87,41,39,.30)'); hz.addColorStop(1, 'rgba(10,12,18,0)');
    ctx.fillStyle = hz; ctx.fillRect(500, 380, 780, 250);
    // 左侧远楼剪影
    [[0, 0, 470, 310, 720], [430, 0, 130, 380, 720], [560, 0, 130, 300, 720], [610, 0, 84, 360, 720]].forEach(b => {
      ctx.fillStyle = '#070d15'; ctx.fillRect(b[0], b[3], b[2], b[4] - b[3]);
      for (let k = 0; k < 14; k++) {
        if (hash(b[0] + 3, k) > 0.72) { ctx.fillStyle = 'rgba(213,170,106,.18)'; ctx.fillRect(b[0] + 16 + (k % 4) * 22, b[3] + 24 + Math.floor(k / 4) * 46, 9, 15); }
      }
    });
    // 4号楼
    const bx = 740, by = 168, bw = 470, bh = 452;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx + 14, by + 14, bw, bh);
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, '#1e2a38'); bg.addColorStop(0.55, '#16212e'); bg.addColorStop(1, '#0e1620');
    ctx.fillStyle = bg; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#263342'; ctx.fillRect(bx - 12, by - 14, bw + 24, 44);
    ctx.fillStyle = 'rgba(196,216,226,.12)'; ctx.fillRect(bx - 12, by - 14, bw + 24, 3);
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.fillRect(bx - 12, by + 26, bw + 24, 5);
    fillRR(ctx, 816, by - 46, 72, 36, 4, '#344556', '#0a1119', 2); ellipse(ctx, 852, by - 46, 36, 9, '#405364', '#0b121a', 1.5);
    ctx.strokeStyle = '#121b24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(828, by - 10); ctx.lineTo(824, by + 8); ctx.moveTo(878, by - 10); ctx.lineTo(882, by + 8); ctx.stroke();
    fillRR(ctx, 926, by - 8, 106, 34, 3, 'rgba(7,12,19,.94)', 'rgba(223,181,115,.55)', 1.5);
    txt(ctx, '4号楼', 979, by + 10, { size: 23, weight: 600, color: '#e6c58e', font: SERIF, spacing: 2 });
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 32, bw, bh - 32); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 1;
    for (let yy = by + 44; yy < by + bh; yy += 16) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx + bw, yy); ctx.stroke(); }
    for (let row = 0; row < 26; row++) { for (let xx = bx + (row % 2) * 20; xx < bx + bw; xx += 40) { ctx.beginPath(); ctx.moveTo(xx, by + 32 + row * 16); ctx.lineTo(xx, by + 48 + row * 16); ctx.stroke(); } }
    ctx.restore();
    [bx + 10, bx + bw - 12].forEach(px => { ctx.fillStyle = '#0b121a'; ctx.fillRect(px, by + 32, 4, bh - 32); ctx.fillStyle = 'rgba(185,205,215,.12)'; ctx.fillRect(px, by + 32, 1, bh - 32); });
    const winCols = [bx + 26, bx + 86, bx + 146, bx + 206, bx + 266, bx + 326, bx + 386, bx + 438];
    const winRows = [by + 62, by + 106, by + 150, by + 194, by + 238, by + 282, by + 326, by + 370];
    winCols.forEach((wx, ci) => winRows.forEach((wy, ri) => {
      const ww = 32, wh = 25, hh = hash(ci * 7 + 2, ri * 11 + 5);
      const special = (ci === 4 && ri === 3) || (ci === 1 && ri === 5) || (ci === 6 && ri === 2);
      let lit = hh > 0.43 || special;
      let color = hh > 0.86 ? '#9dd5ce' : hh > 0.64 ? '#f2bd79' : '#e4b071';
      if (special) color = ci === 4 ? '#f1c684' : ci === 1 ? '#8ed8d0' : '#e3a07c';
      const flick = 0.78 + 0.18 * Math.sin(time * (0.7 + hh * 1.8) + ci * 1.3 + ri * 2.1);
      if (hh > 0.9 && Math.sin(time * 5 + ci + ri) > 0.82) lit = false;
      ctx.fillStyle = '#070d15'; ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = '#314250'; ctx.fillRect(wx - 3, wy + wh + 3, ww + 6, 3);
      if (lit) {
        ctx.save(); ctx.globalAlpha = flick; ctx.fillStyle = color; ctx.fillRect(wx, wy, ww, wh);
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh); wg.addColorStop(0, 'rgba(255,255,255,.35)'); wg.addColorStop(0.5, 'rgba(255,255,255,0)'); wg.addColorStop(1, 'rgba(0,0,0,.4)');
        ctx.fillStyle = wg; ctx.fillRect(wx, wy, ww, wh);
        if (hh > 0.55) { ctx.fillStyle = 'rgba(14,18,24,.42)'; ctx.fillRect(hh > 0.75 ? wx : wx + ww * 0.62, wy, ww * 0.36, wh); }
        if (special) { ctx.fillStyle = 'rgba(12,14,18,.68)'; ctx.beginPath(); ctx.ellipse(wx + ww * 0.5, wy + wh * 0.68, 4.8, 8, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(wx + ww * 0.5, wy + wh * 0.34, 4.4, 0, TAU); ctx.fill(); }
        ctx.restore();
      } else { ctx.fillStyle = '#0b121c'; ctx.fillRect(wx, wy, ww, wh); ctx.fillStyle = 'rgba(130,170,190,.06)'; ctx.fillRect(wx, wy, ww, 5); }
      ctx.fillStyle = 'rgba(7,12,18,.85)'; ctx.fillRect(wx + ww / 2 - 1.2, wy, 2.4, wh); ctx.fillRect(wx, wy + wh * 0.45 - 1, ww, 2);
      if (ri % 2 === 1) {
        ctx.strokeStyle = 'rgba(12,18,25,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx - 9, wy + wh + 13); ctx.lineTo(wx + ww + 9, wy + wh + 13); ctx.stroke();
        ctx.lineWidth = 1; for (let k = 0; k < 6; k++) { const rx = wx - 8 + k * 10; ctx.beginPath(); ctx.moveTo(rx, wy + wh + 13); ctx.lineTo(rx, wy + wh + 2); ctx.stroke(); }
        ctx.fillStyle = 'rgba(30,42,54,.9)'; ctx.fillRect(wx - 10, wy + wh + 14, ww + 20, 4);
      }
      if (hash(ci * 13, ri * 5) > 0.76) {
        fillRR(ctx, wx + ww + 9, wy + 10, 22, 16, 2, '#2a3946', '#0a1118', 1.2);
        ellipse(ctx, wx + ww + 17, wy + 18, 5, 5, '#19242f', '#415565', 1);
      }
    }));
    ctx.strokeStyle = 'rgba(5,9,14,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - 10, by + 60); ctx.quadraticCurveTo(bx + bw / 2, by + 105, bx + bw + 14, by + 54); ctx.stroke();
    // 单元门
    const dx = bx + bw / 2 - 38, dy = by + bh - 86, dw = 114, dh = 86;
    ctx.fillStyle = '#080c12'; ctx.fillRect(dx - 12, dy - 14, dw + 24, dh + 14);
    const dg = ctx.createLinearGradient(dx, dy, dx, dy + dh); dg.addColorStop(0, '#f0cb8d'); dg.addColorStop(0.5, '#b98252'); dg.addColorStop(1, '#6f432e');
    ctx.fillStyle = dg; ctx.fillRect(dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(28,18,15,.72)'; ctx.fillRect(dx + dw / 2 - 1.5, dy, 3, dh);
    ctx.fillStyle = 'rgba(15,10,9,.65)'; ctx.fillRect(dx + 10, dy + 10, dw / 2 - 16, dh - 10); ctx.fillRect(dx + dw / 2 + 8, dy + 10, dw / 2 - 16, dh - 10);
    ctx.fillStyle = '#d7b377'; ctx.fillRect(dx + dw / 2 - 10, dy + 46, 3, 12); ctx.fillRect(dx + dw / 2 + 8, dy + 46, 3, 12);
    fillRR(ctx, dx - 6, dy - 34, dw + 12, 18, 2, '#130f11', 'rgba(218,112,96,.6)', 1.2);
    txt(ctx, '▼  -1', dx + dw / 2, dy - 24.5, { size: 12, weight: 600, color: '#e5786d', spacing: 2 });
    [dx - 38, dx + dw + 38].forEach((lx, i) => {
      ctx.strokeStyle = '#281914'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, dy - 22); ctx.lineTo(lx, dy + 6); ctx.stroke();
      const p = 0.85 + 0.15 * Math.sin(time * 2.3 + i * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, lx, dy + 20, 62, '#e46758', 0.26 * p); ctx.restore();
      ellipse(ctx, lx, dy + 20, 12, 15, mix('#7e2928', '#d8584e', p), '#f0b96f', 1.6);
      fillRR(ctx, lx - 7, dy + 2, 14, 4, 1.5, '#d9a35d'); line(ctx, lx, dy + 35, lx, dy + 52, '#c99750', 2.5);
    });
    ctx.fillStyle = '#1e242c'; ctx.fillRect(dx - 22, dy + dh, dw + 44, 10); ctx.fillStyle = '#2b3037'; ctx.fillRect(dx - 36, dy + dh + 10, dw + 72, 10);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const spill = ctx.createRadialGradient(dx + dw / 2, dy + dh + 22, 4, dx + dw / 2, dy + dh + 22, 180);
    spill.addColorStop(0, 'rgba(242,184,112,.3)'); spill.addColorStop(0.5, 'rgba(200,130,80,.1)'); spill.addColorStop(1, 'rgba(200,130,80,0)');
    ctx.fillStyle = spill; ctx.beginPath(); ctx.ellipse(dx + dw / 2, dy + dh + 28, 190, 62, 0, 0, TAU); ctx.fill(); ctx.restore();
    // 地面
    ctx.fillStyle = '#0a0e14'; ctx.fillRect(0, 604, W, H - 604);
    ctx.fillStyle = '#11171e'; ctx.fillRect(0, 630, W, 12);
    ctx.strokeStyle = 'rgba(180,200,210,.05)'; ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(i * 90 + 20, 644); ctx.lineTo(i * 90 - 40, H); ctx.stroke(); }
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, 650 + i * 22); ctx.lineTo(W, 650 + i * 22); ctx.stroke(); }
    drawPuddle(ctx, 904, 672, 88, 16, '#e8b375'); drawPuddle(ctx, 1162, 690, 64, 12, '#b85049'); drawPuddle(ctx, 690, 680, 56, 11, '#657f90');
    // 小女孩与红气球
    const gx = 1152, gy = 640, sway = Math.sin(time * 1.2) * 3;
    ctx.save(); ctx.translate(gx, gy);
    ellipse(ctx, 2, 2, 20, 6, 'rgba(0,0,0,.55)');
    ctx.strokeStyle = '#c0c8c5'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(-5, -2); ctx.moveTo(4, -14); ctx.lineTo(5, -2); ctx.stroke();
    ctx.fillStyle = '#c5ceca'; ctx.strokeStyle = 'rgba(55,85,90,.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-8, -37); ctx.lineTo(8, -37); ctx.quadraticCurveTo(16, -20, 15, -9); ctx.quadraticCurveTo(0, -4, -15, -9); ctx.quadraticCurveTo(-16, -20, -8, -37); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c8d0cc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(8, -32); ctx.quadraticCurveTo(20, -36, 25 + sway * 0.4, -48); ctx.stroke();
    ellipse(ctx, 0, -48, 10, 10.5, '#c9c8bd', 'rgba(45,65,72,.7)', 1.4);
    ctx.fillStyle = '#121c25'; ctx.beginPath(); ctx.arc(0, -49, 10.8, Math.PI, TAU); ctx.lineTo(12, -32); ctx.quadraticCurveTo(7, -38, 5, -47); ctx.lineTo(-5, -47); ctx.quadraticCurveTo(-7, -38, -12, -32); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(214,205,190,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(25, -48); ctx.quadraticCurveTo(52 + sway, -92, 55 + sway, -138); ctx.stroke();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 55 + sway, -156, 68, '#e0524e', 0.24); ctx.restore();
    ellipse(ctx, 55 + sway, -156, 17, 21, '#a13437', 'rgba(255,190,170,.28)', 1.5);
    ellipse(ctx, 49 + sway, -162, 5, 7, 'rgba(255,214,190,.24)');
    ctx.beginPath(); ctx.moveTo(51 + sway, -135); ctx.lineTo(55 + sway, -132); ctx.lineTo(59 + sway, -135); ctx.closePath(); ctx.fillStyle = '#8e2d31'; ctx.fill();
    ctx.restore();
    // 细雨
    ctx.save(); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    for (let i = 0; i < 140; i++) {
      const sp = 480 + hash(i, 5) * 310, x = (hash(i, 1) * (W + 180) + time * 85) % (W + 180) - 90, y = (hash(i, 2) * (H + 90) + time * sp) % (H + 90) - 45, len = 14 + hash(i, 3) * 18;
      ctx.strokeStyle = `rgba(175,210,225,${0.06 + hash(i, 4) * 0.12})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.3, y + len); ctx.stroke();
    }
    ctx.restore();
    if (mistPattern) {
      for (let i = 0; i < 4; i++) {
        const ox = -((time * (7 + i * 5) + i * 370) % (W + 500));
        ctx.save(); ctx.globalAlpha = 0.12 - i * 0.02;
        for (let k = 0; k < 3; k++) ctx.drawImage(mistPattern, ox + k * W, 420 + i * 65, W, 370);
        ctx.restore();
      }
    }
    const vg = ctx.createRadialGradient(W * 0.62, H * 0.46, 160, W * 0.62, H * 0.46, W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.7, 'rgba(0,0,0,.22)'); vg.addColorStop(1, 'rgba(0,0,0,.7)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (grainPattern) {
      const ox = Math.floor((time * 43) % 160), oy = Math.floor((time * 59) % 160);
      ctx.save(); ctx.globalAlpha = 0.06; ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(grainPattern, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
    }
    ctx.restore();
  }

  // ============================================================
  // 地图界面
  // ============================================================
  function drawMap(cv, state) {
    const c = cv.getContext('2d'), mw = cv.width, mh = cv.height;
    c.clearRect(0, 0, mw, mh);
    c.fillStyle = '#060b11'; c.fillRect(0, 0, mw, mh);
    const scale = Math.min(794 / WW, 468 / WH), mW = WW * scale, mH = WH * scale, ox = (mw - mW) / 2, oy = (mh - mH) / 2;
    const P = (x, y) => [ox + x * scale, oy + y * scale];
    c.save();
    c.beginPath(); c.rect(ox, oy, mW, mH); c.clip();
    if (caches.overworld) c.drawImage(caches.overworld, 0, 0, WW, WH, ox, oy, mW, mH);
    c.fillStyle = 'rgba(4,13,18,.5)'; c.fillRect(ox, oy, mW, mH);
    c.strokeStyle = 'rgba(135,190,180,.07)'; c.lineWidth = 1;
    for (let x = ox; x <= ox + mW; x += 44) { c.beginPath(); c.moveTo(x, oy); c.lineTo(x, oy + mH); c.stroke(); }
    for (let y = oy; y <= oy + mH; y += 44) { c.beginPath(); c.moveTo(ox, y); c.lineTo(ox + mW, y); c.stroke(); }
    D.ZONES.forEach(z => {
      const zp = P(z.bounds.x, z.bounds.y), zw = z.bounds.w * scale, zh = z.bounds.h * scale;
      c.strokeStyle = rgba(z.accent, 0.45); c.lineWidth = 1.2; c.setLineDash([6, 5]); c.strokeRect(zp[0], zp[1], zw, zh); c.setLineDash([]);
      const lx = zp[0] + zw / 2, ly = zp[1] + 28;
      c.save(); c.font = `600 ${z.id === 'street' || z.id === 'factory' ? 13 : 16}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tw = c.measureText(z.name).width + 18;
      fillRR(c, lx - tw / 2, ly - 13, tw, 25, 2, 'rgba(5,11,17,.9)', rgba(z.accent, 0.5), 1);
      c.fillStyle = '#eadfc9'; c.fillText(z.name, lx, ly + 1); c.restore();
    });
    const relicPos = { card: [669, 2155], patch: [2350, 2166], plate: [760, 735], musicbox: [2550, 662] };
    D.RELICS.forEach((r, i) => {
      if (state.flags[r.flag]) return;
      const rp = P(relicPos[r.id][0], relicPos[r.id][1]);
      const p = 0.65 + 0.35 * Math.sin(performance.now() / 350 + i * 1.7);
      c.save(); c.translate(rp[0], rp[1]); c.rotate(Math.PI / 4);
      c.fillStyle = `rgba(240,199,127,${0.5 + p * 0.5})`; c.fillRect(-5, -5, 10, 10);
      c.strokeStyle = 'rgba(255,232,186,.85)'; c.lineWidth = 1.2; c.strokeRect(-8, -8, 16, 16); c.restore();
    });
    D.ECHOES.forEach(e => {
      if (e.map === 'overworld' && state.echoes.includes(e.id)) { const ep = P(e.x, e.y); ellipse(c, ep[0], ep[1], 2.3, 2.3, 'rgba(127,208,192,.85)'); }
    });
    [[955, 2440], [2700, 2288], [1190, 1140], [2520, 1180], [4010, 2685]].forEach(p => { const pp = P(p[0], p[1]); c.fillStyle = 'rgba(223,181,115,.7)'; c.fillRect(pp[0] - 2.5, pp[1] - 2.5, 5, 5); });
    let ppx = state.player.x, ppy = state.player.y;
    if (state.map !== 'overworld' && D.MAPS[state.map].returns) { ppx = D.MAPS[state.map].returns.x; ppy = D.MAPS[state.map].returns.y - 40; }
    const pl = P(ppx, ppy), pulse = 8 + 3 * Math.sin(performance.now() / 240);
    c.strokeStyle = 'rgba(255,238,203,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(pl[0], pl[1], pulse + 4, 0, TAU); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, pl[0], pl[1], 26, '#ffd28a', 0.5); c.restore();
    ellipse(c, pl[0], pl[1], 5.5, 5.5, '#fff3d4', '#5c3d1d', 1.8);
    if (state.map !== 'overworld') {
      const inside = D.MAPS[state.map], bp = P(inside.returns.x, inside.returns.y);
      const tx = Math.min(bp[0] + 10, ox + mW - 158);
      fillRR(c, tx, bp[1] - 30, 150, 23, 2, 'rgba(7,14,20,.92)', 'rgba(127,208,192,.5)', 1);
      txt(c, '你在：' + inside.name, tx + 75, bp[1] - 18, { size: 11, color: '#a6e2d6', spacing: 1 });
    }
    c.restore();
    c.strokeStyle = 'rgba(223,181,115,.35)'; c.lineWidth = 1.2; c.strokeRect(ox + 0.5, oy + 0.5, mW - 1, mH - 1);
    c.strokeStyle = 'rgba(223,181,115,.3)';
    [[ox, oy, 1, 1], [ox + mW, oy, -1, 1], [ox, oy + mH, 1, -1], [ox + mW, oy + mH, -1, -1]].forEach(k => { c.beginPath(); c.moveTo(k[0] + 14 * k[2], k[1]); c.lineTo(k[0], k[1]); c.lineTo(k[0], k[1] + 14 * k[3]); c.stroke(); });
    c.save(); c.translate(ox + mW - 26, oy + 28); c.fillStyle = 'rgba(223,181,115,.65)';
    c.beginPath(); c.moveTo(0, -14); c.lineTo(5, 7); c.lineTo(0, 3); c.lineTo(-5, 7); c.closePath(); c.fill();
    txt(c, 'N', 0, -24, { size: 11, color: 'rgba(235,215,180,.7)' }); c.restore();
    txt(c, '里世界 · 夜间治疗地图', ox + 8, oy + 15, { size: 12, weight: 600, color: 'rgba(235,220,190,.8)', spacing: 3, align: 'left' });
    txt(c, 'SECTOR 04 / 00:00–04:44', ox + mW - 44, oy + mH - 10, { size: 9, color: 'rgba(185,205,210,.45)', spacing: 1.5, align: 'right' });
  }

  function init() {
    C.buildAll();
    buildTextures();
  }

  window.GameRender = { init, drawWorld, drawTitle, drawMap };
})();
