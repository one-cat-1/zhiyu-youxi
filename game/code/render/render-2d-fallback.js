/* ============================================================
   完美人生：一号公寓 — 动态场景、实体、光照、标题与地图
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：924 行 · 分区 7 · 小节 0 · 函数 24
   ── 分区 ──────────────────────────────────────────────────────
   动态世界 45 · 闸门是否已开：规则在 core/world.js（与本文件的 2D 绘制共用），含护身符临时开门 state.gateForce 47 · 实体 267
   回响显形：规则在 core/world.js（与 game.js 的 3D 世界共用）；2D 回退无等级/招魂加成 269 · 光照与屏幕效果 604 · 标题画面 721
   地图界面（公寓楼层 + 表世界街道示意图） 830
   ── 函数 ──────────────────────────────────────────────────────
   addLight 28 · buildTextures 31 · gateOpen 48 · drawGate 52 · drawApartmentDynamic 79 · drawMiniTalisman 245
   drawRealworldDynamic 250 · echoRevealed 270 · ghostStart 293 · drawNPC 302 · drawPlayer 465 · drawFaceless 503
   drawEcho 534 · drawPatchMarker 543 · drawApartmentFamily 554 · drawEntities 569 · applyLighting 606
   drawScreenFx 656 · drawPrompt 686 · drawWorld 703 · drawTitle 723 · drawMap 832 · init 920
   window.GameRender 922
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData, C = window.GameRenderCore;
  const { W, H, TAU, SERIF, SANS, caches, mk, hash, clamp, rr, fillRR, strokeRR, rgba, mix, txt, line, ellipse, glow, drawPuddle } = C;
  const A = window.__STATIC_ART__ || {};
  const topOf = D.floorTop;

  let grainPattern = null, mistPattern = null;
  const lightCanvas = mk(W, H), lctx = lightCanvas.getContext('2d');
  let frameLights = [];

  function addLight(x, y, r, color, cut, glowA, phase) {
    frameLights.push({ x, y, r, color, cut: cut === undefined ? 1 : cut, glow: glowA === undefined ? 0.16 : glowA, phase: phase || 0 });
  }
  function buildTextures() {
    const g = mk(160, 160), gc = g.getContext('2d');
    for (let i = 0; i < 3200; i++) { const x = Math.floor(hash(i, 1) * 160), y = Math.floor(hash(i, 2) * 160); gc.fillStyle = hash(i, 3) > 0.5 ? `rgba(255,255,255,${0.03 + hash(i, 4) * 0.07})` : `rgba(0,0,0,${0.05 + hash(i, 5) * 0.1})`; gc.fillRect(x, y, 1, 1); }
    grainPattern = g;
    const m = mk(512, 280), mc = m.getContext('2d');
    for (let i = 0; i < 20; i++) {
      const x = hash(i, 11) * 512, y = hash(i, 12) * 280, r = 40 + hash(i, 13) * 110;
      const gr = mc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(180,208,224,.15)'); gr.addColorStop(0.55, 'rgba(140,180,205,.055)'); gr.addColorStop(1, 'rgba(140,180,205,0)');
      mc.save(); mc.translate(x, y); mc.scale(1.9, 0.62); mc.translate(-x, -y); mc.fillStyle = gr; mc.beginPath(); mc.arc(x, y, r, 0, TAU); mc.fill(); mc.restore();
    }
    mistPattern = m;
  }

  // ============================================================
  // 动态世界
  // ============================================================
  // 闸门是否已开：规则在 core/world.js（与本文件的 2D 绘制共用），含护身符临时开门 state.gateForce
  function gateOpen(g, state) {
    return window.GameWorld ? window.GameWorld.gateOpen(g, state) : !!(g.openFlag && state.flags[g.openFlag]);
  }

  function drawGate(c, g, state, time) {
    if (gateOpen(g, state)) return;
    const cx = 1176, y0 = g.y, y1 = g.y + g.h;
    c.save();
    if (g.kind === 'outsiders') {
      for (let i = 0; i < 5; i++) { const bx = 1126 + i * 21, by = y0 + 18 + (i % 2) * 18; ellipse(c, bx, by + 18, 18, 20, i % 2 ? '#1c222b' : '#25252d', '#07090c', 1.6); ellipse(c, bx - 5, by + 10, 8, 5, 'rgba(160,180,190,.12)'); }
      fillRR(c, 1118, y0 + 8, 116, 7, 2, '#49423a', '#100d0b', 1.2); fillRR(c, 1124, y0 + 46, 104, 6, 2, '#3d3833', '#100d0b', 1.2);
      txt(c, '别上来', cx, y0 + 34, { size: 13, weight: 700, color: 'rgba(190,65,58,.72)', font: SERIF, spacing: 2 });
    } else if (g.kind === 'mirror') {
      c.fillStyle = 'rgba(7,9,14,.88)'; c.fillRect(1120, y0, 112, g.h);
      c.strokeStyle = 'rgba(110,130,155,.4)'; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(1124 + i * 22, y0); c.quadraticCurveTo(1124 + i * 22 + Math.sin(time * 1.4 + i) * 12, y0 + g.h / 2, 1124 + i * 24, y1); c.stroke(); }
      for (let i = 0; i < 3; i++) { const hx = 1140 + i * 28, hy = y0 + 26 + Math.sin(time * 1.7 + i * 2) * 5; line(c, hx, y1, hx, hy + 8, 'rgba(166,176,178,.55)', 3); ellipse(c, hx, hy, 5, 7, 'rgba(190,195,192,.65)', 'rgba(30,35,40,.6)', 1); }
      txt(c, '擅动者死', cx, y0 + 50, { size: 11, weight: 600, color: 'rgba(190,70,66,.6)', font: SERIF, spacing: 2 });
    } else if (g.kind === 'grief') {
      c.strokeStyle = `rgba(110,24,29,${0.72 + 0.1 * Math.sin(time * 2)})`; c.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.moveTo(1120, y0); c.quadraticCurveTo(cx + Math.cos(a) * 38, y0 + g.h / 2 + Math.sin(a) * 20, 1232, y1); c.stroke(); }
      c.fillStyle = 'rgba(5,5,8,.7)'; c.fillRect(1126, y0 + 12, 100, g.h - 24);
      for (let i = 0; i < 4; i++) { ellipse(c, 1150 + i * 18, y0 + 26 + (i % 2) * 10, 5, 3, 'rgba(200,195,185,.35)'); }
    } else {
      c.strokeStyle = `rgba(158,44,48,${0.65 + 0.15 * Math.sin(time * 1.8)})`; c.lineWidth = 2.5;
      for (let i = 0; i < 9; i++) { const xx = 1124 + i * 13; c.beginPath(); c.moveTo(xx, y0); c.quadraticCurveTo(xx + Math.sin(time + i) * 7, y0 + g.h * 0.5, xx + 3, y1); c.stroke(); ellipse(c, xx + 3, y1, 2.5, 4, 'rgba(170,50,54,.7)'); }
    }
    c.restore();
    addLight(cx, y0 + g.h / 2, 125, g.kind === 'mirror' ? '#95b1d1' : '#b1403e', 0.30, 0.07, y0 * 0.01);
  }

  function drawApartmentDynamic(c, state, time, cam) {
    c.save(); c.fillStyle = '#956848';
    for (const s of window.GameNight.spots) if (s.name === '衣柜') c.fillRect(s.x - 33, s.y - 16, 66, 32);
    for (const key of Object.keys(state.night.doors)) {
      const [f, x] = key.split(':').map(Number);
      c.fillRect(x - 30, D.floorTop(f) + 390, 60, 20);
    }
    c.restore();
    const lo = Math.max(1, D.floorAtY(cam.y - 650)), hi = Math.min(10, D.floorAtY(cam.y + H + 650));
    for (let f = hi; f >= lo; f--) {
      const t = topOf(f), y = t + 40;
      // 走廊声控灯
      const hallFlick = (Math.sin(time * 1.4 + f * 2.1) > 0.965) ? 0.10 : 0.40;
      addLight(610, t + 460, 235, '#ecd2a2', hallFlick, 0.06, f * 1.3);
      addLight(1176, t + 474, 145, '#a8bdc9', 0.26, 0.04, f * 2.1);
      if (f === 10) {
        addLight(130, 190, 260, '#f2cb8a', 0.62, 0.095, 1); addLight(300, 300, 230, '#eac28c', 0.40, 0.06, 2);
        addLight(900, 200, 200, '#88a8c3', 0.24, 0.04, 3);
        // 暖灯轻微呼吸
        glow(c, 130, 200, 22, '#f6d089', 0.16 + 0.04 * Math.sin(time * 2.2));
      } else if (f === 9) {
        addLight(340, 860, 270, state.flags.warden_done ? '#e6c592' : '#b04a48', state.flags.warden_done ? 0.42 : 0.34, 0.065, 2);
        addLight(880, 800, 240, '#8f70aa', 0.30, 0.06, 4);
        addLight(338, 944, 110, '#e36a5e', 0.30 + 0.08 * Math.sin(time * 3), 0.07, 3);
        // 木偶胸口心脏微光
        glow(c, 880, 778, 30, '#9b3d55', 0.15 + 0.07 * Math.sin(time * 2.3));
        if (!state.flags.warden_done) {
          c.save(); c.strokeStyle = 'rgba(116,34,40,.32)'; c.lineWidth = 2;
          for (let i = 0; i < 7; i++) { const a = i * 1.3; c.beginPath(); c.moveTo(90 + i * 5, 650 + (i % 3) * 14); c.quadraticCurveTo(250 + Math.sin(a) * 80, 760 + Math.cos(a) * 50, 340 + Math.cos(a) * 130, 860 + Math.sin(a) * 70); c.stroke(); }
          c.restore();
        }
      } else if (f === 8) {
        addLight(300, 1420, 290, '#e8aec5', state.flags.yingyue_done ? 0.62 : 0.40, 0.075, 1.1);
        addLight(520, 1440, 140, '#99dce0', state.flags.yingyue_done ? 0.45 : 0.18, 0.085, 2.2);
        addLight(160, 1310, 150, '#d9a6b8', 0.26, 0.045, 3);
        addLight(900, 1380, 190, '#9aa8b7', 0.22, 0.035, 4);
        // 满屋眼睛
        if (!state.flags.yingyue_done) {
          const eyes = [[112, 1284], [194, 1284], [246, 1298], [500, 1284], [548, 1300], [414, 1344], [408, 1435], [585, 1390], [108, 1410], [170, 1400], [350, 1360], [554, 1492], [460, 1520], [150, 1550], [392, 1548], [380, 1335], [560, 1350], [118, 1510]];
          eyes.forEach((e, i) => {
            const blink = Math.sin(time * 1.8 + i * 1.7) > 0.88;
            const strength = state.flags.ying_clues ? 0.9 : 0.55;
            if (!blink) {
              const dx = Math.sin(time * 0.7 + i) * 1.2;
              ellipse(c, e[0], e[1], 8, 4.6, 'rgba(240,226,222,.86)'); ellipse(c, e[0] + dx, e[1], 4.2, 4, i % 3 === 0 ? '#7a2f42' : '#41434e'); ellipse(c, e[0] + dx, e[1], 2, 2.6, '#0b0c10'); ellipse(c, e[0] - 2.5, e[1] - 1.5, 1.4, 1.4, 'rgba(255,255,255,.7)');
              if (state.flags.ying_clues) { line(c, e[0] - 2, e[1] + 5, e[0] - 2, e[1] + 12, 'rgba(140,24,34,.55)', 1.4); }
            } else line(c, e[0] - 7, e[1], e[0] + 7, e[1], 'rgba(100,70,85,.6)', 1.6);
          });
          glow(c, 300, 1420, 190, '#7d3045', 0.06 * strength + 0.02 * Math.sin(time * 2));
        }
        // 鱼缸中的两条金鱼
        if (state.flags.yingyue_done) {
          c.save(); c.fillStyle = 'rgba(90,160,175,.36)'; c.fillRect(498, 1428, 44, 24); c.strokeStyle = 'rgba(210,240,240,.45)'; c.lineWidth = 1; c.strokeRect(498, 1428, 44, 24);
          for (let k = 0; k < 2; k++) { const fx = 512 + k * 14 + Math.sin(time * 1.5 + k * 2.1) * 8, fy = 1440 + Math.cos(time * 1.2 + k * 1.7) * 5; ellipse(c, fx, fy, 5, 2.7, k ? '#e7a15e' : '#efb566', 'rgba(90,45,15,.5)', 0.8); c.beginPath(); c.moveTo(fx - 4, fy); c.lineTo(fx - 8, fy - 3); c.lineTo(fx - 8, fy + 3); c.closePath(); c.fillStyle = k ? '#e7a15e' : '#efb566'; c.fill(); }
          c.restore(); glow(c, 520, 1440, 36, '#8fd9df', 0.18 + 0.05 * Math.sin(time * 3));
        }
      } else if (f === 7) {
        addLight(360, 1940, 235, '#b9cbe0', state.flags.mirror_done ? 0.46 : 0.38, 0.07, 1.4);
        addLight(900, 2040, 220, '#8d7a7b', 0.26, 0.045, 2.5);
        // 镜中影子
        c.save();
        if (state.flags.mirror_done) {
          const sh = 0.75 + 0.2 * Math.sin(time * 1.2);
          ellipse(c, 360, 1882, 14, 18, `rgba(15,18,26,${0.55 * sh})`);
          ellipse(c, 360, 1856, 10, 12, `rgba(130,146,164,${0.45 * sh})`);
          ellipse(c, 354, 1854, 2, 2.4, 'rgba(220,235,245,.55)'); ellipse(c, 366, 1854, 2, 2.4, 'rgba(220,235,245,.55)');
          c.strokeStyle = `rgba(190,208,224,${0.25 * sh})`; c.lineWidth = 1; c.beginPath(); c.arc(360, 1859, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
        } else {
          const sw = Math.sin(time * 1.6) * 7;
          fillRR(c, 333 + sw, 1850, 7, 66, 3, 'rgba(150,175,200,.06)'); fillRR(c, 377 - sw, 1850, 3, 66, 1.5, 'rgba(150,175,200,.06)');
          ellipse(c, 360, 1896, 20, 14, `rgba(8,10,16,${0.5 + 0.2 * Math.sin(time * 2)})`);
        }
        c.restore();
      } else if (f === 6) {
        addLight(340, 2630, 235, '#cda887', 0.30, 0.05, 1.2); addLight(890, 2630, 235, '#8bb6b4', 0.30, 0.05, 2.6);
        if (!state.flags.six_1064_cleared) {
          // 虫楼藏在暗门里
          c.save(); c.translate(545, 2718); const sw = Math.sin(time * 1.1) * 3;
          ellipse(c, 0, 0, 30, 38, 'rgba(5,7,10,.92)'); ellipse(c, sw, -42, 17, 20, 'rgba(19,24,29,.95)'); ellipse(c, sw - 6, -45, 2.5, 3, 'rgba(180,214,196,.55)'); ellipse(c, sw + 6, -45, 2.5, 3, 'rgba(180,214,196,.55)');
          line(c, -18, -26, -26, 16, 'rgba(8,11,15,.9)', 7); line(c, 18, -26, 28, 10, 'rgba(8,11,15,.9)', 7);
          c.restore();
        }
        if (!state.flags.six_1062_cleared) {
          const bx = 975 + Math.sin(time * 0.8) * 2;
          ellipse(c, bx, 2718, 19, 28, 'rgba(8,12,16,.9)'); ellipse(c, bx, 2686, 11, 12, 'rgba(82,96,98,.85)');
          line(c, bx - 8, 2696, bx - 22, 2720, '#a4b2b0', 2.2); ellipse(c, bx - 24, 2722, 2, 4, '#d9e8e8');
        }
      } else if (f === 5) {
        addLight(340, 3250, 250, '#ef9885', 0.58, 0.09, 1.1); addLight(140, 3310, 150, '#f09a5a', 0.46, 0.085, 2.2); addLight(900, 3230, 190, '#b3353e', 0.24, 0.075, 3.4);
        if (state.flags.no_look_done) addLight(460, 3290, 110, '#ed7b7b', 0.35, 0.07, 2.7);
        // 1052 烛火 & 热气
        [274, 342].forEach((fx, i) => { const fl = 0.72 + 0.26 * Math.sin(time * 8 + i * 2); ellipse(c, fx, 4431 - 400 + 0 * 0, 2.2, 4.5 * fl, 'rgba(250,172,82,.8)'); });
        // 上面坐标错位修正：5F 的蜡烛在 (274,3240)、(342,3240)
        [274, 342].forEach((fx, i) => { const fl = 0.72 + 0.26 * Math.sin(time * 8 + i * 2 + 1.3); ellipse(c, fx, 3238, 2.2, 4.5 * fl, 'rgba(250,172,82,.75)'); });
        for (let i = 0; i < 4; i++) { const t2 = (time * 0.25 + i / 4) % 1; ellipse(c, 330 + Math.sin(i * 2.4 + time) * 12, 3226 - t2 * 44, 7 + t2 * 12, 5 + t2 * 8, `rgba(240,220,205,${(1 - t2) * 0.09})`); }
        // 1051 黑暗与红眼
        c.save(); const br = 1 + 0.05 * Math.sin(time * 2.1);
        ellipse(c, 890, 3230, 92 * br, 56 * br, 'rgba(2,2,5,.86)'); ellipse(c, 840, 3290, 55, 32, 'rgba(2,2,5,.82)'); ellipse(c, 950, 3210, 50, 40, 'rgba(2,2,5,.82)');
        const open = 0.7 + 0.3 * Math.sin(time * 2.6);
        if (!state.flags.no_look_done) {
          ellipse(c, 870, 3216, 10, 4.6 * open, 'rgba(210,58,52,.9)'); ellipse(c, 912, 3214, 10, 4.6 * open, 'rgba(210,58,52,.9)');
          ellipse(c, 872, 3216, 3.5, 3.5, '#1a0608'); ellipse(c, 914, 3214, 3.5, 3.5, '#1a0608');
          c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 890, 3215, 58, '#ff443c', 0.16 + 0.08 * Math.sin(time * 3)); c.restore();
        } else {
          line(c, 860, 3214, 880, 3220, 'rgba(180,52,48,.55)', 2.2); line(c, 880, 3220, 890, 3214, 'rgba(180,52,48,.55)', 2.2); line(c, 900, 3214, 910, 3220, 'rgba(180,52,48,.55)', 2.2); line(c, 910, 3220, 930, 3212, 'rgba(180,52,48,.55)', 2.2);
        }
        c.restore();
      } else if (f === 4) {
        addLight(195, 3680, 180, '#8fc7df', 0.56 + 0.06 * Math.sin(time * 5), 0.12, 0.7);
        addLight(300, 3760, 270, '#edc48b', 0.42, 0.07, 1.3);
        addLight(535, 3715, 140, '#8fc2d3', 0.36, 0.065, 2.1);
        addLight(440, 3672, 135, state.flags.family_restored ? '#f2c485' : '#8f3039', state.flags.family_restored ? 0.62 : 0.36, 0.085, 3);
        addLight(900, 3800, 220, '#909eaf', 0.25, 0.04, 4);
        // 1044 电视屏幕
        c.save(); const flick = 0.66 + 0.18 * Math.sin(time * 6.2) + 0.08 * Math.sin(time * 17);
        const sx = 142, sy = 3652, sw = 83, sh = 28;
        fillRR(c, sx, sy, sw, sh, 2, `rgba(70,122,150,${flick})`, 'rgba(180,220,235,.35)', 1);
        for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(10,22,32,${0.08 + 0.1 * hash(i, 3)})`; c.fillRect(sx, sy + ((time * 70 + i * 4) % sh), sw, 1.2); }
        if (!state.flags.tv_done) {
          // 动画里的小人，一次次被拖回黑房子
          const px = sx + 12 + ((time * 18) % (sw - 30)), py = sy + sh - 9;
          c.fillStyle = 'rgba(210,224,225,.65)'; c.fillRect(px, py - 8, 4, 8); ellipse(c, px + 2, py - 10, 2.4, 2.4, 'rgba(210,224,225,.65)');
          c.fillStyle = 'rgba(4,6,9,.8)'; c.fillRect(sx + 2, sy + 4, 24, sh - 8);
        } else {
          // 记忆里的暖色：电视里一家人在吃饭
          c.fillStyle = 'rgba(245,200,130,.35)'; c.fillRect(sx + 14, sy + 14, sw - 30, 9); c.fillStyle = 'rgba(24,20,20,.35)'; for (let i = 0; i < 4; i++) { c.fillRect(sx + 14 + i * 14, sy + 11, 4, 6); }
        }
        c.restore();
        // 最深卧室门缝
        if (state.flags.tv_done && !state.flags.family_restored) {
          c.save(); c.fillStyle = `rgba(180,45,45,${0.25 + 0.12 * Math.sin(time * 2.4)})`; c.fillRect(423, 3652, 40, 2.5);
          for (let i = 0; i < 3; i++) { const ex = 430 + i * 12; ellipse(c, ex, 3660 + Math.sin(time * 1.8 + i) * 1, 2, 1.6, 'rgba(235,225,205,.75)'); }
          c.restore();
        }
        // 搬空的餐桌/水渍反光（动态小尘埃）
        for (let i = 0; i < 10; i++) { const dx = 110 + hash(i, 44) * 450 + Math.sin(time * 0.5 + i) * 12, dy = 3760 + hash(i, 45) * 210 + Math.cos(time * 0.4 + i) * 8; ellipse(c, dx, dy, 1.1, 1.1, 'rgba(235,220,190,.12)'); }
      } else if (f === 3) {
        addLight(310, 4400, 250, '#efbf7e', 0.52, 0.085, 1.2); addLight(960, 4300, 200, '#9a474a', 0.28, 0.055, 2.6);
        addLight(130, 4320, 110, '#ef9e62', 0.36, 0.06, 3.3);
        if (state.flags.meng_truth) addLight(520, 4290, 120, '#72aebb', 0.28, 0.06, 4.2);
        // 孟诗家烛火
        [274, 342].forEach((fx, i) => { const fl = 0.72 + 0.25 * Math.sin(time * 8.4 + i * 2.1); ellipse(c, fx, 4442, 2.2, 4.6 * fl, 'rgba(250,160,82,.8)'); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, fx, 4438, 18, '#ffad66', 0.26 * fl); c.restore(); });
        // 1034 灵坛烛火
        [928, 1012].forEach((fx, i) => { const fl = 0.72 + 0.25 * Math.sin(time * 7 + i * 2.3 + 1); ellipse(c, fx, 4278, 2.2, 4.5 * fl, 'rgba(242,126,92,.75)'); });
        if (!state.flags.chenchen_saved) {
          c.save(); const rr1 = 0.62 + 0.12 * Math.sin(time * 2.2); ellipse(c, 970, 4320, 58, 32, `rgba(4,4,8,${rr1})`); ellipse(c, 944, 4380, 64, 42, `rgba(4,4,8,${rr1 * 0.7})`);
          c.fillStyle = 'rgba(8,8,12,.55)'; for (let i = 0; i < 4; i++) { const a = time * 0.4 + i * 1.57; c.beginPath(); c.ellipse(970 + Math.cos(a) * 65, 4380 + Math.sin(a) * 38, 28, 10, a, 0, TAU); c.fill(); }
          c.restore();
          // 飘动的符纸
          for (let i = 0; i < 5; i++) { const fx = 720 + i * 64, fy = 4490 + Math.sin(time * 1.3 + i) * 3; drawMiniTalisman(c, fx, fy, time * 2 + i); }
        }
        // 冰柜冷霜
        if (state.flags.meng_truth) { c.save(); c.strokeStyle = 'rgba(160,210,220,.22)'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(480 + i * 22, 4248 + i * 9); c.lineTo(490 + i * 22, 4252 + i * 9); c.stroke(); } c.restore(); }
      } else if (f === 2) {
        addLight(300, 5000, 245, '#d7bf8d', 0.42, 0.065, 1.5); addLight(900, 5020, 230, '#8d9ba6', 0.30, 0.045, 2.7);
        for (let i = 0; i < 6; i++) { const dx = 730 + hash(i, 22) * 260 + Math.sin(time * 0.6 + i) * 10, dy = 4920 + hash(i, 23) * 190 + Math.cos(time * 0.45 + i) * 8; ellipse(c, dx, dy, 1.2, 1.2, 'rgba(220,215,200,.14)'); }
      } else if (f === 1) {
        addLight(330, 5520, 260, '#d7bf8f', 0.40, 0.06, 1.4); addLight(940, 5500, 210, '#8fa8ab', 0.30, 0.05, 2.3); addLight(1048, 5496, 80, '#d2544b', 0.34 + 0.08 * Math.sin(time * 3), 0.07, 3.1);
        // 铁门锁链偶尔晃动的微光
        c.save(); c.strokeStyle = 'rgba(215,190,140,.14)'; c.lineWidth = 1; c.beginPath(); c.arc(377, 5534, 7, 0, TAU); c.stroke(); c.restore();
      }
    }
    // 动态闸门
    D.APT_GATES.forEach(g => drawGate(c, g, state, time));
  }

  function drawMiniTalisman(c, x, y, rot) {
    c.save(); c.translate(x, y); c.rotate(rot * 0.15); fillRR(c, -6, -15, 12, 30, 1, 'rgba(198,170,101,.85)', 'rgba(70,45,20,.5)', 1); c.strokeStyle = 'rgba(150,38,34,.65)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2, -10); c.lineTo(3, -4); c.lineTo(-2, 1); c.lineTo(3, 8); c.stroke(); c.restore();
  }

  const RW_LAMPS = [[75, 430, '#f3ba74'], [630, 432, '#f2c27c'], [1360, 432, '#f0bb7e'], [1760, 432, '#f0bb7e'], [2140, 432, '#efb77a'], [2560, 432, '#eeb277']];
  function drawRealworldDynamic(c, state, time) {
    RW_LAMPS.forEach((l, i) => addLight(l[0] + 19, l[1] - 59, 250, l[2], 0.72, 0.11, i * 2.3));
    addLight(170, 330, 170, '#f0bd7e', 0.52, 0.08, 0.4); addLight(465, 352, 160, '#e39166', 0.42, 0.07, 1.2);
    addLight(790, 330, 230, '#89b5e0', 0.56, 0.075, 2.1); addLight(1165, 325, 240, '#9bd7e6', 0.58, 0.08, 3.2);
    addLight(1545, 330, 230, '#e8929e', 0.56, 0.075, 4.3); addLight(1910, 330, 180, '#ecc28c', 0.46, 0.065, 5.2);
    addLight(2335, 330, 200, '#a3b3c5', 0.36, 0.045, 6.1);
    // 片场灯与灯牌闪烁
    for (let i = 0; i < 3; i++) { const p = 0.8 + 0.15 * Math.sin(time * 2.2 + i * 1.7); glow(c, 1410 + i * 130, 363, 44, i % 2 ? '#ffe3a6' : '#ffb28d', 0.16 * p); }
    const pink = 0.68 + 0.2 * Math.sin(time * 2.4);
    glow(c, 1545, 123, 80, '#e78798', 0.11 * pink);
    // 门口水洼反光轻微闪烁
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 1020, 540, 80, '#e1a766', 0.06 + 0.025 * Math.sin(time * 1.6)); glow(c, 1560, 548, 72, '#dd877d', 0.055 + 0.02 * Math.sin(time * 2)); c.restore();
    // 空中浮尘/细雨
    for (let i = 0; i < 24; i++) { const dx = (hash(i, 31) * (W + 100) + time * (8 + hash(i, 33) * 10)) % (W + 100) - 50, dy = 360 + hash(i, 32) * 310 + Math.sin(time * 0.6 + i) * 9; ellipse(c, dx, dy, 1.2, 1.2, 'rgba(240,225,190,.16)'); }
  }

  // ============================================================
  // 实体
  // ============================================================
  // 回响显形：规则在 core/world.js（与 game.js 的 3D 世界共用）；2D 回退无等级/招魂加成
  function echoRevealed(state, e) {
    if (!window.GameWorld) return false;
    return window.GameWorld.echoRevealed(state, e, { rangeMul: 1, revealAll: false, lightOn: !!(state.flashlight && state.battery > 0) });
  }

  const NPC_DEFS = {
    apartment: [
      { type: 'meng', x: 400, y: 4355, active: () => true },
      { type: 'chenchen', x: 222, y: 4508, active: s => !!s.flags.chenchen_saved },
      { type: 'ku', x: 958, y: 4332, active: s => !s.flags.chenchen_saved },
      { type: 'xuqin', x: 452, y: 3290, active: s => !!s.flags.no_look_done },
      { type: 'yingyue', x: 300, y: 1466, active: s => !!s.flags.doll_clue },
      { type: 'puppet', x: 880, y: 806, active: () => true }
    ],
    realworld: [
      { type: 'lixue', x: 790, y: 435, active: () => true },
      { type: 'huangying', x: 1165, y: 435, active: () => true },
      { type: 'jiangyi', x: 1545, y: 435, active: () => true },
      { type: 'wei', x: 1910, y: 435, active: () => true },
      { type: 'changshou', x: 2065, y: 468, active: () => true }
    ]
  };

  function ghostStart(c, x, y, time, phase, aura, scale) {
    const bob = Math.sin(time * 2 + phase) * 1.7;
    c.save(); c.translate(x, y);
    ellipse(c, 2, 4, 17 * scale, 6 * scale, 'rgba(0,0,0,.42)');
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -32 * scale, 56 * scale, aura, 0.10); c.restore();
    c.translate(0, bob); c.scale(scale, scale);
    return bob;
  }

  function drawNPC(c, type, x, y, time, state) {
    if (type === 'meng') {
      ghostStart(c, x, y, time, 1.1, '#f0bf7e', 1.0);
      // 深紫开衫、围裙、银发髻
      c.fillStyle = '#3f313e'; c.beginPath(); c.moveTo(-15, -36); c.quadraticCurveTo(-20, -14, -15, 2); c.lineTo(15, 2); c.quadraticCurveTo(20, -14, 15, -36); c.closePath(); c.fill(); c.strokeStyle = 'rgba(15,10,18,.7)'; c.lineWidth = 1.4; c.stroke();
      fillRR(c, -10, -34, 20, 29, 6, '#887069', '#2e211e', 1.2); fillRR(c, -13, -30, 26, 18, 4, '#9f9182', 'rgba(40,30,25,.4)', 1);
      c.strokeStyle = '#cdb9a3'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-13, -29); c.quadraticCurveTo(-17, -18, -4, -13); c.moveTo(13, -29); c.quadraticCurveTo(17, -18, 4, -13); c.stroke();
      ellipse(c, 0, -47, 10.5, 11, '#d3bfa9', '#3b2b24', 1.4);
      c.fillStyle = '#d6d0c5'; c.beginPath(); c.arc(0, -50, 11, Math.PI, TAU); c.lineTo(11, -45); c.lineTo(5, -46); c.lineTo(-5, -46); c.lineTo(-11, -45); c.closePath(); c.fill();
      ellipse(c, 0, -60, 7, 6, '#c5c0b7', 'rgba(40,35,35,.5)', 1.2);
      c.strokeStyle = '#4b3932'; c.lineWidth = 1.4; c.beginPath(); c.arc(-4, -48, 2.2, 0.1 * Math.PI, 0.86 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, -48, 2.2, 0.1 * Math.PI, 0.86 * Math.PI); c.stroke();
      c.beginPath(); c.arc(0, -43.5, 2.8, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      c.restore();
    } else if (type === 'chenchen') {
      ghostStart(c, x, y, time, 2.4, '#e8bd88', 0.8);
      fillRR(c, -9, -22, 18, 20, 5, '#6f9aae', '#1b2c34', 1.4); fillRR(c, -4, -20, 8, 16, 2, '#d6bc8e', 'rgba(60,45,30,.4)', 1);
      c.strokeStyle = '#6f9aae'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, -19); c.lineTo(-12, -8); c.moveTo(8, -19); c.lineTo(12, -8); c.stroke();
      ellipse(c, 0, -32, 10, 10.5, '#d7c0a7', '#382820', 1.4); c.fillStyle = '#232027'; c.beginPath(); c.arc(0, -34, 10.3, Math.PI, TAU); c.lineTo(9, -29); c.lineTo(-9, -29); c.closePath(); c.fill();
      ellipse(c, -3.4, -31, 1.4, 1.8, '#262023'); ellipse(c, 3.4, -31, 1.4, 1.8, '#262023'); line(c, -2, -26.5, 2, -26.5, 'rgba(90,55,50,.6)', 1.1);
      // 纸鹤
      c.fillStyle = '#eee2c8'; c.beginPath(); c.moveTo(10, -10); c.lineTo(18, -17); c.lineTo(21, -8); c.lineTo(13, -6); c.closePath(); c.fill(); c.strokeStyle = 'rgba(70,55,40,.5)'; c.lineWidth = 1; c.stroke();
      c.restore();
    } else if (type === 'ku') {
      // 1044? 三楼 1034 的矮小黑影
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.7) * 2;
      ellipse(c, 0, 4, 19, 8, 'rgba(0,0,0,.55)');
      c.fillStyle = 'rgba(3,3,7,.97)'; c.beginPath(); c.ellipse(0, -20 + bob, 15, 24, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, -43 + bob, 12, 12, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(4,4,8,.8)'; c.beginPath(); c.ellipse(-17, -15 + bob, 6, 15, 0.4, 0, TAU); c.fill(); c.beginPath(); c.ellipse(17, -15 + bob, 6, 15, -0.4, 0, TAU); c.fill();
      const blink = Math.sin(time * 1.2 + 2) > 0.9;
      if (!blink) { ellipse(c, -4.5, -44 + bob, 3.6, 2.6, 'rgba(238,238,230,.88)'); ellipse(c, 4.5, -44 + bob, 3.6, 2.6, 'rgba(238,238,230,.88)'); ellipse(c, -4.5, -44 + bob, 1.4, 1.6, '#090b10'); ellipse(c, 4.5, -44 + bob, 1.4, 1.6, '#090b10'); }
      else { line(c, -8, -44 + bob, -2, -44 + bob, 'rgba(230,230,225,.7)', 1.2); line(c, 2, -44 + bob, 8, -44 + bob, 'rgba(230,230,225,.7)', 1.2); }
      c.restore();
    } else if (type === 'xuqin') {
      ghostStart(c, x, y, time, 0.7, '#ff5d5d', 1.04);
      // 红色长衣
      c.fillStyle = '#992d3d'; c.strokeStyle = '#2d0b13'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-11, -42); c.lineTo(11, -42); c.quadraticCurveTo(20, -18, 18, 4); c.quadraticCurveTo(0, 10, -18, 4); c.quadraticCurveTo(-20, -18, -11, -42); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,150,160,.16)'; c.beginPath(); c.moveTo(-4, -40); c.lineTo(4, -40); c.quadraticCurveTo(9, -16, 7, 3); c.lineTo(-3, 5); c.closePath(); c.fill();
      c.strokeStyle = '#b13b4b'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -36); c.quadraticCurveTo(-24, -22, -18, -10); c.moveTo(12, -36); c.quadraticCurveTo(23, -24, 21, -14); c.stroke();
      // 餐刀
      c.save(); c.translate(-19, -11); c.rotate(-0.2); fillRR(c, -3, -2, 8, 5, 1.5, '#251614', '#0a0707', 1); c.fillStyle = '#d5dcd7'; c.beginPath(); c.moveTo(5, -3); c.lineTo(28, -1); c.lineTo(31, 0.5); c.lineTo(28, 3); c.lineTo(5, 3.4); c.closePath(); c.fill(); c.strokeStyle = '#7e8a88'; c.lineWidth = 1; c.stroke(); c.fillStyle = 'rgba(150,30,40,.8)'; c.beginPath(); c.moveTo(12, 0); c.lineTo(29, 0.5); c.lineTo(24, 2.6); c.lineTo(11, 2.6); c.closePath(); c.fill(); c.restore();
      ellipse(c, -18, -9, 4, 3, '#e2c9bb'); ellipse(c, 21, -13, 4, 3, '#e2c9bb');
      // 头发与脸
      c.fillStyle = '#100d13'; c.beginPath(); c.ellipse(0, -45, 15, 24, 0, 0, TAU); c.fill(); // 长发垂下
      ellipse(c, 0, -51, 10.5, 11.5, '#e3d1c6', '#332327', 1.5);
      c.fillStyle = '#120d14'; c.beginPath(); c.arc(0, -53, 10.8, Math.PI * 1.02, TAU); c.lineTo(10, -44); c.lineTo(5, -48); c.lineTo(-5, -48); c.lineTo(-10, -44); c.closePath(); c.fill();
      // 红眼红唇
      ellipse(c, -4, -50, 2.2, 1.5, '#b3212e'); ellipse(c, 4, -50, 2.2, 1.5, '#b3212e'); ellipse(c, -4, -50, 0.9, 1.1, '#ffd9cf'); ellipse(c, 4, -50, 0.9, 1.1, '#ffd9cf');
      c.fillStyle = '#b82e3d'; c.beginPath(); c.moveTo(-4.5, -43.5); c.quadraticCurveTo(0, -41, 4.5, -43.5); c.quadraticCurveTo(0, -39, -4.5, -43.5); c.closePath(); c.fill();
      if (state.flags.xq_friend) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -52, 30, '#ff6b78', 0.10); c.restore(); }
      c.restore();
    } else if (type === 'yingyue') {
      const calm = !!state.flags.yingyue_done;
      ghostStart(c, x, y, time, 3.3, calm ? '#f3b7cb' : '#7b3a4c', 0.86);
      // 红裙、黑发、苍白
      c.fillStyle = calm ? '#b8485d' : '#7f2f3e'; c.strokeStyle = '#2c1018'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-8, -34); c.lineTo(8, -34); c.quadraticCurveTo(18, -15, 16, 0); c.quadraticCurveTo(0, 6, -16, 0); c.quadraticCurveTo(-18, -15, -8, -34); c.closePath(); c.fill(); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, -30); c.lineTo(i * 7, -2 + Math.abs(i) * 3); c.strokeStyle = 'rgba(255,170,185,.2)'; c.lineWidth = 1.2; c.stroke(); }
      c.fillStyle = '#19151d'; c.beginPath(); c.ellipse(0, -40, 14, 24, 0, 0, TAU); c.fill();
      ellipse(c, 0, -46, 10.5, 11, calm ? '#d9c6c0' : '#cbb8b6', '#38242b', 1.4);
      c.fillStyle = '#19151d'; c.beginPath(); c.arc(0, -48, 10.8, Math.PI * 1.02, TAU); c.lineTo(10, -40); c.lineTo(5, -44); c.lineTo(-5, -44); c.lineTo(-10, -40); c.closePath(); c.fill();
      if (calm) {
        c.strokeStyle = '#3a2a33'; c.lineWidth = 1.5; c.beginPath(); c.arc(-4, -45, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, -45, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
        c.strokeStyle = 'rgba(125,55,70,.7)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -41, 2.5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
        // 金鱼缸
        c.fillStyle = 'rgba(160,220,230,.22)'; c.beginPath(); c.arc(15, -11, 10, 0, Math.PI); c.closePath(); c.fill(); c.strokeStyle = 'rgba(215,240,240,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(15, -11, 10, 0, Math.PI); c.stroke();
        ellipse(c, 12, -6, 4, 2, '#eba05c'); ellipse(c, 19, -5, 3.4, 2, '#f0b36d');
      } else {
        ellipse(c, -4, -45, 3.2, 4.2, '#09090d'); ellipse(c, 4, -45, 3.2, 4.2, '#09090d');
        line(c, -4, -41, -4, -34, 'rgba(70,20,30,.7)', 1.3); line(c, 4, -41, 4, -34, 'rgba(70,20,30,.7)', 1.3);
        // 布偶兔
        ellipse(c, 14, -12, 8, 9, '#c9a6ae', 'rgba(50,30,35,.5)', 1.1); ellipse(c, 12, -24, 3, 9, '#c9a6ae', 'rgba(50,30,35,.5)', 1); ellipse(c, 18, -24, 3, 9, '#c9a6ae', 'rgba(50,30,35,.5)', 1);
      }
      c.restore();
    } else if (type === 'puppet') {
      c.save(); c.translate(x, y); const sway = Math.sin(time * 0.8) * 1.5; c.translate(sway, 0);
      ellipse(c, 0, 6, 32, 11, 'rgba(0,0,0,.55)');
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -42, 64, '#8e6ab0', 0.12); c.restore();
      // 木腿 & 关节
      c.strokeStyle = '#594537'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, -10); c.lineTo(-15, 4); c.moveTo(14, -10); c.lineTo(15, 4); c.stroke();
      ellipse(c, -14, -30, 12, 12, '#755c47', '#2d1e15', 1.8); ellipse(c, 14, -30, 12, 12, '#755c47', '#2d1e15', 1.8);
      // 木躯干
      fillRR(c, -28, -86, 56, 58, 10, '#80634b', '#2b1c12', 2.4); c.strokeStyle = 'rgba(40,25,15,.45)'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-24, -76 + i * 13); c.lineTo(24, -76 + i * 13); c.stroke(); }
      // 胸腔：堆着的心
      fillRR(c, -17, -76, 34, 28, 6, '#28151b', 'rgba(200,150,150,.25)', 1.5);
      [[-8, -66, 9], [8, -65, 10], [0, -58, 9], [-3, -49, 7]].forEach((h, i) => { ellipse(c, h[0], h[1] + Math.sin(time * 1.6 + i) * 1.2, h[2], h[2] * 0.8, i % 2 ? '#7e2e48' : '#68263d', '#290b15', 1.3); ellipse(c, h[0] - 3, h[1] - 2, h[2] * 0.26, h[2] * 0.2, 'rgba(230,150,170,.22)'); });
      // 长臂
      c.strokeStyle = '#6a5240'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(-27, -74); c.quadraticCurveTo(-49, -50, -42, -20); c.moveTo(27, -74); c.quadraticCurveTo(49, -50, 43, -18); c.stroke();
      ellipse(c, -42, -18, 8, 10, '#8a6d53', '#2c1d13', 1.5); ellipse(c, 43, -16, 8, 10, '#8a6d53', '#2c1d13', 1.5);
      // 头与面具
      ellipse(c, 0, -108, 24, 30, '#6e5543', '#281a11', 2.2);
      fillRR(c, -19, -124, 38, 24, 10, '#d8ceb8', '#3b2e25', 2);
      c.strokeStyle = '#9f3540'; c.lineWidth = 2; c.beginPath(); c.moveTo(-12, -118); c.lineTo(-4, -113); c.lineTo(-12, -106); c.moveTo(12, -118); c.lineTo(4, -113); c.lineTo(12, -106); c.stroke();
      ellipse(c, -7, -114, 3.4, 2.4, '#1b1418'); ellipse(c, 7, -114, 3.4, 2.4, '#1b1418'); c.strokeStyle = '#3e333b'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -108, 6, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
      c.strokeStyle = '#b2976f'; c.lineWidth = 2; c.beginPath(); c.moveTo(-19, -112); c.lineTo(-26, -121); c.moveTo(19, -112); c.lineTo(26, -121); c.stroke();
      c.restore();
    } else if (type === 'lixue') {
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.6) * 1;
      ellipse(c, 2, 4, 18, 6, 'rgba(0,0,0,.45)');
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -32, 46, '#8fb7d6', 0.09); c.restore();
      c.strokeStyle = '#131a22'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -18); c.lineTo(-7, -1); c.moveTo(6, -18); c.lineTo(8, -1); c.stroke();
      fillRR(c, -14, -45 + bob, 28, 30, 7, '#222b36', '#090d12', 1.7); c.fillStyle = '#394654'; c.beginPath(); c.moveTo(-13, -43 + bob); c.lineTo(0, -34 + bob); c.lineTo(13, -43 + bob); c.lineTo(13, -37 + bob); c.lineTo(0, -27 + bob); c.lineTo(-13, -37 + bob); c.closePath(); c.fill();
      line(c, 0, -36 + bob, 0, -18 + bob, '#8797a5', 1.4); ellipse(c, -8, -37 + bob, 2.4, 2.4, '#cdb47e');
      c.strokeStyle = '#222b36'; c.lineWidth = 7; c.beginPath(); c.moveTo(-13, -39 + bob); c.lineTo(-18, -24 + bob); c.moveTo(13, -39 + bob); c.lineTo(17, -26 + bob); c.lineTo(12, -19 + bob); c.stroke();
      ellipse(c, 0, -55 + bob, 10.5, 11, '#d9c1aa', '#33241f', 1.5);
      c.fillStyle = '#15171e'; c.beginPath(); c.arc(0, -57 + bob, 11, Math.PI * 1.04, TAU + 0.04); c.lineTo(9, -49 + bob); c.lineTo(4, -52 + bob); c.lineTo(-4, -52 + bob); c.lineTo(-10, -48 + bob); c.closePath(); c.fill();
      c.fillStyle = '#15171e'; c.beginPath(); c.moveTo(-9, -49 + bob); c.quadraticCurveTo(-24, -45 + bob, -21, -28 + bob); c.quadraticCurveTo(-16, -40 + bob, -8, -43 + bob); c.closePath(); c.fill(); // 马尾
      ellipse(c, -3.5, -54 + bob, 1.4, 1.8, '#1d1718'); ellipse(c, 3.5, -54 + bob, 1.4, 1.8, '#1d1718'); line(c, -2.5, -49 + bob, 2.5, -49 + bob, 'rgba(110,55,55,.65)', 1.1);
      c.restore();
    } else if (type === 'huangying') {
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.5 + 1) * 1;
      ellipse(c, 2, 4, 18, 6, 'rgba(0,0,0,.4)');
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -32, 48, '#f2d08d', 0.09); c.restore();
      c.strokeStyle = '#d5d8d8'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -18); c.lineTo(-6, -1); c.moveTo(6, -18); c.lineTo(6, -1); c.stroke();
      // 白西装
      fillRR(c, -16, -48 + bob, 32, 34, 7, '#dfe1dc', '#49524f', 1.6); c.fillStyle = '#7eabc2'; c.beginPath(); c.moveTo(-5, -48 + bob); c.lineTo(5, -48 + bob); c.lineTo(0, -32 + bob); c.closePath(); c.fill();
      c.strokeStyle = '#66726f'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-4, -47 + bob); c.lineTo(-8, -34 + bob); c.moveTo(4, -47 + bob); c.lineTo(8, -34 + bob); c.stroke();
      ellipse(c, 0, -30 + bob, 1.5, 1.5, '#6d7875'); ellipse(c, 0, -23 + bob, 1.5, 1.5, '#6d7875');
      c.strokeStyle = '#dfe1dc'; c.lineWidth = 7; c.beginPath(); c.moveTo(-15, -43 + bob); c.lineTo(-21, -28 + bob); c.moveTo(15, -43 + bob); c.lineTo(21, -31 + bob); c.lineTo(17, -22 + bob); c.stroke();
      ellipse(c, 0, -59 + bob, 10.5, 11.5, '#d9c0a6', '#3c2d25', 1.5);
      c.fillStyle = '#26222a'; c.beginPath(); c.arc(0, -61 + bob, 11.2, Math.PI * 1.04, TAU + 0.02); c.lineTo(10, -54 + bob); c.lineTo(4, -56 + bob); c.lineTo(-4, -56 + bob); c.lineTo(-10, -54 + bob); c.closePath(); c.fill();
      c.strokeStyle = '#31231f'; c.lineWidth = 1.6; c.beginPath(); c.arc(-4, -57 + bob, 2.4, 0.12 * Math.PI, 0.86 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, -57 + bob, 2.4, 0.12 * Math.PI, 0.86 * Math.PI); c.stroke();
      c.fillStyle = '#fff4e4'; c.beginPath(); c.arc(0, -53 + bob, 3.6, 0.05 * Math.PI, 0.95 * Math.PI); c.closePath(); c.fill(); c.strokeStyle = 'rgba(80,45,40,.6)'; c.lineWidth = 1; c.beginPath(); c.arc(0, -53 + bob, 3.6, 0.05 * Math.PI, 0.95 * Math.PI); c.stroke();
      c.restore();
    } else if (type === 'jiangyi') {
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.7 + 2) * 1;
      ellipse(c, 2, 4, 18, 6, 'rgba(0,0,0,.4)'); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -30, 46, '#e3a377', 0.08); c.restore();
      c.strokeStyle = '#232c34'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -17); c.lineTo(-7, -1); c.moveTo(6, -17); c.lineTo(7, -1); c.stroke();
      fillRR(c, -15, -45 + bob, 30, 32, 6, '#4e4338', '#15100d', 1.6); fillRR(c, -10, -43 + bob, 20, 27, 4, '#5c5f58', 'rgba(20,20,15,.4)', 1);
      c.strokeStyle = '#4e4338'; c.lineWidth = 7; c.beginPath(); c.moveTo(-14, -40 + bob); c.lineTo(-20, -27 + bob); c.moveTo(14, -40 + bob); c.lineTo(22, -30 + bob); c.stroke();
      // 卷起的剧本
      c.save(); c.translate(23, -29 + bob); c.rotate(0.35); fillRR(c, -4, -14, 8, 30, 2, '#d7c7a8', '#3d3022', 1.2); c.restore();
      ellipse(c, 0, -55 + bob, 10.5, 11.2, '#cbb29a', '#3a2a22', 1.5);
      c.fillStyle = '#3a3030'; c.beginPath(); c.arc(0, -57 + bob, 11, Math.PI, TAU); c.lineTo(10, -53 + bob); c.lineTo(-10, -53 + bob); c.closePath(); c.fill();
      fillRR(c, -13, -60 + bob, 26, 5, 2, '#27262d', '#0b0d11', 1.2);
      ellipse(c, -3.5, -54 + bob, 1.4, 1.7, '#20191a'); ellipse(c, 3.5, -54 + bob, 1.4, 1.7, '#20191a'); c.strokeStyle = 'rgba(82,64,58,.8)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, -48.5 + bob); c.lineTo(4, -48.5 + bob); c.stroke();
      c.restore();
    } else if (type === 'wei') {
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.6 + 3) * 0.8;
      ellipse(c, 2, 4, 16, 6, 'rgba(0,0,0,.4)'); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -32, 44, '#e9c18c', 0.09); c.restore();
      c.strokeStyle = '#33383d'; c.lineWidth = 7; c.beginPath(); c.moveTo(-5, -17); c.lineTo(-5, -1); c.moveTo(5, -17); c.lineTo(5, -1); c.stroke();
      c.fillStyle = '#4b4c4b'; c.beginPath(); c.moveTo(-14, -42 + bob); c.quadraticCurveTo(-19, -18, -14, 0); c.lineTo(14, 0); c.quadraticCurveTo(19, -18, 14, -42 + bob); c.closePath(); c.fill(); c.strokeStyle = '#17181a'; c.lineWidth = 1.5; c.stroke();
      fillRR(c, -9, -38 + bob, 18, 28, 4, '#6d6557', 'rgba(20,20,18,.5)', 1);
      c.strokeStyle = '#4b4c4b'; c.lineWidth = 6; c.beginPath(); c.moveTo(-13, -36 + bob); c.lineTo(-17, -22 + bob); c.lineTo(-5, -15 + bob); c.moveTo(13, -36 + bob); c.lineTo(17, -22 + bob); c.lineTo(5, -15 + bob); c.stroke();
      // 手里的相框
      fillRR(c, -11, -18 + bob, 22, 18, 1, '#ccb48c', '#3d2c1c', 1.5); fillRR(c, -7, -14 + bob, 14, 10, 1, '#8e8b84');
      ellipse(c, 0, -52 + bob, 9.5, 11, '#c5b29e', '#352b27', 1.5);
      c.fillStyle = '#8e8a83'; c.beginPath(); c.arc(0, -55 + bob, 10, Math.PI, TAU); c.lineTo(11, -51 + bob); c.lineTo(-11, -51 + bob); c.closePath(); c.fill(); fillRR(c, -12, -54 + bob, 24, 4, 2, '#686660');
      ellipse(c, -3.3, -51 + bob, 1.3, 1.5, '#24201f'); ellipse(c, 3.3, -51 + bob, 1.3, 1.5, '#24201f'); line(c, -3, -45.5 + bob, 3, -45.5 + bob, 'rgba(85,70,65,.7)', 1.2);
      c.restore();
    } else if (type === 'changshou') {
      c.save(); c.translate(x, y); const bob = Math.sin(time * 1.5 + 4) * 1;
      ellipse(c, 2, 4, 17, 6, 'rgba(0,0,0,.4)');
      c.strokeStyle = '#232b2d'; c.lineWidth = 7; c.beginPath(); c.moveTo(-5, -17); c.lineTo(-5, -1); c.moveTo(5, -17); c.lineTo(5, -1); c.stroke();
      fillRR(c, -15, -43 + bob, 30, 30, 7, '#334346', '#0e1516', 1.6); c.fillStyle = '#6b6655'; c.fillRect(-3, -43 + bob, 6, 29);
      c.strokeStyle = '#334346'; c.lineWidth = 6; c.beginPath(); c.moveTo(-14, -38 + bob); c.lineTo(-18, -24 + bob); c.moveTo(14, -38 + bob); c.lineTo(18, -24 + bob); c.stroke();
      ellipse(c, 0, -52 + bob, 10.5, 11.2, '#c7b099', '#362b26', 1.5);
      c.fillStyle = '#d1cfc8'; c.beginPath(); c.arc(0, -54 + bob, 11, Math.PI * 1.04, TAU + 0.04); c.lineTo(10, -46 + bob); c.lineTo(3, -50 + bob); c.lineTo(-3, -50 + bob); c.lineTo(-10, -46 + bob); c.closePath(); c.fill();
      ellipse(c, -3.4, -51 + bob, 1.4, 1.6, '#262021'); ellipse(c, 3.4, -51 + bob, 1.4, 1.6, '#262021'); line(c, -2, -45 + bob, 2, -45 + bob, 'rgba(85,70,65,.7)', 1.2);
      c.restore();
    }
  }

  function drawPlayer(c, p, state, time) {
    const crouch = state.crouch, moving = p.moving;
    const bob = moving ? Math.abs(Math.sin(p.anim * 10)) * 2.0 : Math.sin(time * 2) * 0.5;
    c.save(); c.translate(p.x, p.y);
    ellipse(c, 0, 3, 17, 7, 'rgba(0,0,0,.5)');
    c.save(); c.scale(1, crouch ? 0.8 : 1);
    const sw = moving ? Math.sin(p.anim * 13) * 5.5 : 0;
    c.strokeStyle = '#121a24'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -12); c.lineTo(-5 + sw, -1); c.moveTo(5, -12); c.lineTo(5 - sw, -1); c.stroke();
    c.strokeStyle = '#364652'; c.lineWidth = 3; c.beginPath(); c.moveTo(-5 + sw, -2); c.lineTo(-2 + sw, -2); c.moveTo(5 - sw, -2); c.lineTo(2 - sw, -2); c.stroke();
    // 深蓝夹克
    const cg = c.createLinearGradient(0, -46, 0, -8); cg.addColorStop(0, '#34475a'); cg.addColorStop(1, '#1b2a3b');
    fillRR(c, -13, -41 - bob * 0.2, 26, 32, 8, cg, '#081018', 1.5);
    c.strokeStyle = 'rgba(6,12,20,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -38); c.lineTo(0, -12); c.stroke();
    ellipse(c, -3.2, -29, 1.4, 1.4, '#d1b178'); ellipse(c, -3.2, -22, 1.4, 1.4, '#d1b178');
    // 灰色连帽/围巾
    fillRR(c, -14, -45 - bob * 0.2, 28, 7, 3.5, '#89929a', '#303940', 1.2);
    c.fillStyle = '#6f7a84'; c.beginPath(); c.moveTo(-11, -42); c.lineTo(-20, -36); c.lineTo(-18, -31); c.lineTo(-9, -39); c.closePath(); c.fill();
    const hy = -53 - bob * 0.2;
    ellipse(c, 0, hy, 11, 11, '#d9b99c', '#2b1e1a', 1.6);
    // 乱糟糟的黑发
    c.fillStyle = '#18202a'; c.beginPath(); c.arc(0, hy - 1, 11.6, Math.PI * 1.0, Math.PI * 2.0); c.quadraticCurveTo(8, hy - 11, 3, hy - 4); c.quadraticCurveTo(-3, hy - 9, -8, hy - 3); c.quadraticCurveTo(-11, hy - 6, -11.4, hy - 1); c.fill();
    c.beginPath(); c.moveTo(-6, hy - 9); c.lineTo(-10, hy - 15); c.lineTo(-3, hy - 11); c.lineTo(2, hy - 15); c.lineTo(4, hy - 10); c.closePath(); c.fill();
    const fx = p.dirX || 0, fy = p.dirY === undefined ? 1 : p.dirY;
    if (fy > -0.45) {
      ellipse(c, fx * 3.2 - 3 + fx * 1.4, hy + 1.5, 1.4, 1.8, '#1c1717'); ellipse(c, fx * 3.2 + 3 + fx * 1.4, hy + 1.5, 1.4, 1.8, '#1c1717');
      if (fy > 0.5) { c.strokeStyle = 'rgba(70,40,36,.55)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(fx * 3.2 - 2, hy + 5); c.lineTo(fx * 3.2 + 2, hy + 5); c.stroke(); }
    }
    const ang = Math.atan2(fy, fx), ax = Math.cos(ang) * 10, ay = Math.sin(ang) * 6;
    c.strokeStyle = '#2d485d'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx > 0 ? 8 : -8, -34); c.lineTo(fx > 0 ? 10 + ax : -10 + ax, -26 + ay); c.stroke();
    if (state.flashlight && state.battery > 0) {
      c.save(); c.translate(fx > 0 ? 10 + ax : -10 + ax, -26 + ay); c.rotate(ang);
      fillRR(c, 0, -3, 15, 6, 2, '#c9b071', '#221a10', 1.2); c.fillStyle = '#fff1c4'; c.fillRect(14, -3.4, 3, 6.8);
      glow(c, 18, 0, 16, '#ffe3a6', 0.55); c.restore();
    }
    c.restore(); c.restore();
  }

  // 无面鬼（楼梯间追逐者）
  function drawFaceless(c, w, time) {
    const chase = w.state === 'chase', alert = chase || (w.alertT || 0) > 0;
    const bob = Math.sin(time * 1.9 + w.x * 0.02) * 2.6;
    c.save(); c.translate(w.x, w.y);
    ellipse(c, 0, 4, 22, 8, 'rgba(0,0,0,.6)');
    // 身后的暗影触须
    c.strokeStyle = 'rgba(4,6,10,.85)'; c.lineWidth = 4;
    for (let i = 0; i < 6; i++) { const a = -1.5 + i * 0.6, len = 30 + Math.sin(time * 2 + i) * 10; c.beginPath(); c.moveTo(Math.cos(a) * 12, -28); c.quadraticCurveTo(Math.cos(a) * (len + 14), -26 + Math.sin(time + i) * 7, Math.cos(a) * (len + 2), -2 + Math.sin(a) * 8); c.stroke(); }
    const bg = c.createLinearGradient(0, -78, 0, 0); bg.addColorStop(0, chase ? '#24222c' : '#1b2633'); bg.addColorStop(1, '#030508');
    // 与韩非相似的深蓝外套，却没有脸
    c.fillStyle = bg; c.strokeStyle = chase ? 'rgba(226,70,62,.65)' : 'rgba(120,150,165,.28)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-14, -60); c.quadraticCurveTo(-22, -34, -16, -6); c.lineTo(-20, 3); c.lineTo(-9, -2); c.lineTo(-3, 4); c.lineTo(3, -2); c.lineTo(9, 4); c.lineTo(20, 3); c.quadraticCurveTo(22, -34, 14, -60); c.closePath(); c.fill(); c.stroke();
    // 拉长的苍白手臂
    c.strokeStyle = chase ? '#c9c2b6' : '#9da8a5'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-13, -52); c.quadraticCurveTo(-31, -30, -26 + Math.sin(time * 2) * 3, -6); c.moveTo(13, -52); c.quadraticCurveTo(31, -32, 27 - Math.sin(time * 2) * 3, -8); c.stroke();
    c.strokeStyle = 'rgba(115,130,135,.5)'; c.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-26 + Math.sin(time * 2) * 3, -6); c.lineTo(-28 + i * 4, 2); c.moveTo(27 - Math.sin(time * 2) * 3, -8); c.lineTo(29 + i * 4, 0); c.stroke(); }
    // 无五官的脸
    const hy = -68 + bob;
    ellipse(c, 0, hy, 12, 15, chase ? '#e0d0c2' : '#b9c0b8', '#1a1f24', 2);
    c.save(); c.strokeStyle = 'rgba(20,22,26,.28)'; c.lineWidth = 1.4; c.beginPath(); c.arc(-4, hy - 2, 3, 0.2 * Math.PI, 0.9 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, hy - 2, 3, 0.2 * Math.PI, 0.9 * Math.PI); c.stroke(); c.restore();
    // 插在脸上的尖刀
    c.save(); c.translate(0, hy + 1); c.rotate(-0.55);
    fillRR(c, -3, -21, 6, 15, 2, '#301b1a', '#0d0707', 1.2);
    c.fillStyle = '#cdd5d2'; c.beginPath(); c.moveTo(-5, -6); c.lineTo(-4, 18); c.lineTo(0, 26); c.lineTo(4, 18); c.lineTo(5, -6); c.closePath(); c.fill(); c.strokeStyle = '#6f7c7c'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(125,25,32,.8)'; c.beginPath(); c.moveTo(-2, 11); c.lineTo(0, 25); c.lineTo(2.5, 11); c.closePath(); c.fill();
    c.restore();
    if (chase) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, hy, 36, '#ff5a4c', 0.26); c.restore(); }
    if (alert) txt(c, '!', 0, hy - 34 + bob, { size: 28, weight: 700, color: chase ? '#ff6659' : '#ffd58f', stroke: 'rgba(0,0,0,.75)', strokeW: 4 });
    c.restore();
  }

  function drawEcho(c, e, time) {
    const bob = Math.sin(time * 2.1 + e.x * 0.03) * 5;
    c.save(); c.translate(e.x, e.y + bob);
    glow(c, 0, 0, 42, '#7fd0c0', 0.34 + 0.08 * Math.sin(time * 3 + e.x));
    c.save(); c.rotate(Math.PI / 4 + Math.sin(time * 1.3) * 0.08); fillRR(c, -8, -8, 16, 16, 2, '#9fe7da', 'rgba(220,255,248,.9)', 1.3); c.restore();
    txt(c, '回', 0, 1, { size: 9, color: '#0e3434', font: SERIF, weight: 600 });
    for (let i = 0; i < 3; i++) { const t = (time * 0.5 + i / 3) % 1; ellipse(c, Math.sin(time * 2 + i * 3) * (8 + t * 10), 10 + t * 20, 1.8 * (1 - t) + 0.5, 1.8 * (1 - t) + 0.5, `rgba(127,208,192,${(1 - t) * 0.45})`); }
    c.restore();
  }
  function drawPatchMarker(c, x, y, time) {
    const bob = Math.sin(time * 2.7 + x) * 3;
    c.save(); c.translate(x, y + bob);
    glow(c, 0, 0, 34, '#e9bf7c', 0.3 + 0.09 * Math.sin(time * 3.4));
    c.save(); c.rotate(Math.sin(time * 1.5) * 0.14);
    fillRR(c, -10, -10, 20, 20, 3, '#d8ae6d', '#523519', 1.6);
    fillRR(c, -10, -10, 8, 8, 3, '#2a1b11'); fillRR(c, 2, 2, 8, 8, 3, '#2a1b11');
    ellipse(c, 0, 0, 3, 3, '#f3d8a4', '#5b3e1f', 1);
    c.restore(); c.restore();
  }

  function drawApartmentFamily(c, state, time) {
    if (!state.flags.family_restored) return;
    // 1044 被找回的家人与依偎在中间的小八（半透明暖色人影，位于客厅一侧）
    const list = [[104, 3810, '#b98b70'], [130, 3800, '#9c7e92'], [156, 3814, '#c4a476'], [182, 3802, '#8c9cae'], [208, 3810, '#b27977'], [234, 3800, '#a89676'], [260, 3812, '#8ba0a4'], [216, 3832, '#d4a1b5']];
    list.forEach((p, i) => {
      const bob = Math.sin(time * 1.4 + i) * 1.3; c.save(); c.translate(p[0], p[1] + bob); c.globalAlpha = i === 7 ? 0.92 : 0.72;
      const sc = i === 7 ? 0.62 : 0.82;
      ellipse(c, 0, 2, 12 * sc, 4.5 * sc, 'rgba(0,0,0,.32)');
      c.fillStyle = p[2]; c.beginPath(); c.moveTo(-11 * sc, -30 * sc); c.lineTo(11 * sc, -30 * sc); c.quadraticCurveTo(14 * sc, -10 * sc, 12 * sc, 0); c.lineTo(-12 * sc, 0); c.quadraticCurveTo(-14 * sc, -10 * sc, -11 * sc, -30 * sc); c.closePath(); c.fill();
      ellipse(c, 0, -39 * sc, 8.5 * sc, 9 * sc, i === 7 ? '#d9c2b8' : '#cbb8a5'); c.fillStyle = i === 7 ? '#261c22' : '#282229'; c.beginPath(); c.arc(0, -41 * sc, 8.8 * sc, Math.PI, TAU); c.lineTo(8.8 * sc, -35 * sc); c.lineTo(-8.8 * sc, -35 * sc); c.closePath(); c.fill();
      c.restore();
    });
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 185, 3790, 115, '#f0b77e', 0.08); c.restore();
  }

  function drawEntities(c, mapId, state, runtime, time) {
    const list = [];
    (NPC_DEFS[mapId] || []).forEach(n => {
      if (!n.active(state)) return;
      list.push({ y: n.y, kind: 'npc', n });
      addLight(n.x, n.y - 32, 82, n.type === 'xuqin' ? '#ff6b6b' : n.type === 'ku' ? '#7b8c9e' : n.type === 'puppet' ? '#9471b3' : n.type === 'lixue' ? '#9bbad6' : n.type === 'huangying' ? '#f0ca89' : '#e8bd89', 0.36, 0.085, n.x * 0.01);
    });
    list.push({ y: state.player.y + 0.1, kind: 'player' });
    (runtime.watchers || []).forEach(w => {
      list.push({ y: w.y, kind: 'watcher', w });
      const chase = w.state === 'chase';
      addLight(w.x, w.y - 42, chase ? 170 : 82, chase ? '#ff5a4c' : '#c3c7bb', chase ? 0.45 : 0.22, chase ? 0.17 : 0.055, w.x * 0.01);
    });
    D.ECHOES.forEach(e => {
      if (e.map === mapId && echoRevealed(state, e)) { list.push({ y: e.y, kind: 'echo', e }); addLight(e.x, e.y, 90, '#7fd0c0', 0.68, 0.18, e.x * 0.02); }
    });
    if (mapId === 'apartment') {
      const marks = [];
      if (!state.flags.patch_p1) marks.push([350, 5070]);
      if (state.flags.chenchen_saved && !state.flags.patch_p2) marks.push([880, 4462]);
      if (state.flags.six_1062_cleared && !state.flags.six_explored) marks.push([735, 2716]);
      marks.forEach((m, i) => { list.push({ y: m[1], kind: 'patchmark', x: m[0], y: m[1], i }); addLight(m[0], m[1], 82, '#edc27d', 0.60, 0.17, i * 2); });
    }
    list.sort((a, b) => a.y - b.y);
    list.forEach(it => {
      if (it.kind === 'npc') drawNPC(c, it.n.type, it.n.x, it.n.y, time, state);
      else if (it.kind === 'player') drawPlayer(c, state.player, state, time);
      else if (it.kind === 'watcher') drawFaceless(c, it.w, time);
      else if (it.kind === 'echo') drawEcho(c, it.e, time);
      else if (it.kind === 'patchmark') drawPatchMarker(c, it.x, it.y, time);
    });
    if (mapId === 'apartment') drawApartmentFamily(c, state, time);
  }

  // ============================================================
  // 光照与屏幕效果
  // ============================================================
  function applyLighting(ctx, map, state, runtime, cam, time) {
    const darkness = map.darkness;
    const px = state.player.x - cam.x, py = state.player.y - cam.y;
    lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.globalAlpha = 1; lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(3,5,10,${darkness})`; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of frameLights) {
      const sx = l.x - cam.x, sy = l.y - cam.y;
      if (sx + l.r < -40 || sx - l.r > W + 40 || sy + l.r < -40 || sy - l.r > H + 40) continue;
      const flick = 0.9 + 0.1 * Math.sin(time * 2.3 + l.phase);
      const a = clamp(l.cut * flick, 0, 1);
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, l.r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,255,255,${a * 0.62})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(sx, sy, l.r, 0, TAU); lctx.fill();
    }
    // 脚边微光
    {
      const g = lctx.createRadialGradient(px, py - 12, 0, px, py - 12, 104);
      g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(px, py - 12, 104, 0, TAU); lctx.fill();
    }
    const lightOn = state.flashlight && state.battery > 0;
    const ang = Math.atan2(state.player.dirY, state.player.dirX || 0.001);
    const len = 400, spread = 0.52;
    if (lightOn) {
      const fl = 0.97 + 0.03 * Math.sin(time * 21);
      lctx.save(); lctx.beginPath(); lctx.moveTo(px + Math.cos(ang) * 14, py - 8 + Math.sin(ang) * 14);
      lctx.arc(px, py - 8, len, ang - spread, ang + spread); lctx.closePath(); lctx.clip();
      const g = lctx.createRadialGradient(px, py - 8, 10, px, py - 8, len);
      g.addColorStop(0, 'rgba(255,255,255,.99)'); g.addColorStop(0.32, `rgba(255,255,255,${0.92 * fl})`); g.addColorStop(0.68, `rgba(255,255,255,${0.58 * fl})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g; lctx.fillRect(px - len, py - 8 - len, len * 2, len * 2); lctx.restore();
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
      g.addColorStop(0, 'rgba(255,224,166,.12)'); g.addColorStop(0.55, 'rgba(255,216,155,.05)'); g.addColorStop(1, 'rgba(255,216,155,0)');
      ctx.fillStyle = g; ctx.fillRect(px - len, py - 8 - len, len * 2, len * 2); ctx.restore();
    }
    ctx.restore();
  }

  function drawScreenFx(ctx, mapId, state, time) {
    if (mistPattern) {
      const layers = mapId === 'apartment' ? 2 : 1;
      for (let i = 0; i < layers; i++) {
        const ox = -((time * (7 + i * 5) + i * 380) % (W + 400));
        ctx.save(); ctx.globalAlpha = mapId === 'apartment' ? 0.035 - i * 0.012 : 0.025;
        for (let k = 0; k < 2; k++) ctx.drawImage(mistPattern, ox + k * W, 180 + i * 150, W, 360);
        ctx.restore();
      }
    }
    // 公寓内的浮尘
    if (mapId === 'apartment') {
      for (let i = 0; i < 18; i++) { const fx = (hash(i, 1) * W + Math.sin(time * 0.3 + i) * 30 + W) % W, fy = 120 + hash(i, 2) * 500 + Math.cos(time * 0.25 + i * 2) * 24; ellipse(ctx, fx, fy, 1.2, 1.2, 'rgba(225,215,190,.10)'); }
    }
    if (state.sanity < 34) {
      const k = (34 - state.sanity) / 34;
      const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8);
      rg.addColorStop(0, 'rgba(80,8,12,0)'); rg.addColorStop(1, `rgba(115,12,16,${0.20 + k * 0.32 + 0.05 * Math.sin(time * 4.2)})`);
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.82);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(0,0,0,.24)'); vg.addColorStop(1, 'rgba(0,0,0,.68)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (grainPattern) {
      const ox = Math.floor((time * 39) % 160), oy = Math.floor((time * 57) % 160);
      ctx.save(); ctx.globalAlpha = 0.05; ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(grainPattern, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore();
    }
  }

  function drawPrompt(ctx, prompt, cam, time) {
    const x = prompt.x - cam.x, y = prompt.y - cam.y;
    if (x < -80 || x > W + 80 || y < -40 || y > H + 80) return;
    ctx.save(); ctx.font = `500 14px ${SANS}`;
    const tw = ctx.measureText(prompt.label).width, bw = tw + 60;
    const px = clamp(x, bw / 2 + 14, W - bw / 2 - 14);
    const py = clamp(y - 64 + Math.sin(time * 3) * 2.2, 92, H - 140);
    const bx = px - bw / 2;
    ctx.save(); ctx.translate(x, y - 24); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(223,181,115,.92)'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    ctx.strokeStyle = 'rgba(223,181,115,.32)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(px, py + 15); ctx.stroke();
    fillRR(ctx, bx, py - 15, bw, 30, 4, 'rgba(6,11,17,.93)', 'rgba(223,181,115,.58)', 1.2);
    fillRR(ctx, bx + 8, py - 10, 25, 20, 3, '#e6c58d', '#f7e6c0', 1);
    txt(ctx, 'E', bx + 20.5, py + 0.5, { size: 13, weight: 700, color: '#1a1510' });
    txt(ctx, prompt.label, bx + 41, py + 0.5, { size: 14, weight: 500, color: '#f1e7d4', align: 'left' });
    ctx.restore();
  }

  function drawWorld(ctx, state, runtime, time) {
    frameLights = [];
    const mapId = state.map, map = D.MAPS[mapId], cam = runtime.cam;
    ctx.save();
    ctx.fillStyle = '#03060a'; ctx.fillRect(0, 0, W, H);
    if (mapId === 'apartment') ctx.drawImage(caches.apartment, 0, -cam.y);
    else ctx.drawImage(caches.realworld, cam.x, 0, W, H, 0, 0, W, H);
    ctx.save(); ctx.translate(-cam.x, -cam.y);
    if (mapId === 'apartment') drawApartmentDynamic(ctx, state, time, cam); else drawRealworldDynamic(ctx, state, time);
    drawEntities(ctx, mapId, state, runtime, time);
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
    sky.addColorStop(0, '#03070e'); sky.addColorStop(0.45, '#0c1723'); sky.addColorStop(0.75, '#19212b'); sky.addColorStop(1, '#070a10');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    glow(ctx, 1000, 132, 300, '#7fa6b0', 0.11);
    ellipse(ctx, 1008, 128, 46, 46, '#cbd2c5'); ellipse(ctx, 1023, 120, 42, 42, 'rgba(7,13,22,.96)');
    glow(ctx, 992, 128, 70, '#cfd9cc', 0.08);
    for (let i = 0; i < 5; i++) { const cx = 740 + i * 118 + Math.sin(time * 0.035 + i) * 34, cy = 86 + (i % 3) * 30; ellipse(ctx, cx, cy, 150 + i * 14, 10 + (i % 2) * 5, 'rgba(13,25,36,.52)'); ellipse(ctx, cx - 40, cy - 8, 90, 8, 'rgba(28,43,56,.3)'); }
    // 远景楼群
    for (let i = 0; i < 28; i++) {
      const bw = 36 + hash(i, 1) * 50, bx = 530 + i * 29 + hash(i, 2) * 14, bh = 60 + hash(i, 3) * 160, by = 590 - bh;
      ctx.fillStyle = mix('#0b141d', '#101a24', hash(i, 4)); ctx.fillRect(bx, by, bw, bh + 60);
      for (let k = 0; k < 10; k++) if (hash(i * 5 + 1, k + 9) > 0.68) { ctx.fillStyle = `rgba(226,178,112,${0.12 + 0.18 * hash(i, k + 20)})`; ctx.fillRect(bx + 7 + (k % 3) * (bw - 14) / 3, by + 12 + Math.floor(k / 3) * 22, 5, 8); }
    }
    // 一号公寓主体
    const bx = 764, by = 86, bw = 458, bh = 548;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx + 14, by + 14, bw, bh);
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh); bg.addColorStop(0, '#222d3a'); bg.addColorStop(0.55, '#16212d'); bg.addColorStop(1, '#0d151f');
    ctx.fillStyle = bg; ctx.fillRect(bx, by, bw, bh);
    // 屋顶水箱与楼牌
    ctx.fillStyle = '#273443'; ctx.fillRect(bx - 12, by - 18, bw + 24, 44); ctx.fillStyle = 'rgba(196,216,226,.12)'; ctx.fillRect(bx - 12, by - 18, bw + 24, 3);
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.fillRect(bx - 12, by + 22, bw + 24, 5);
    fillRR(ctx, 792, by - 52, 78, 38, 4, '#334455', '#0a1119', 2); ellipse(ctx, 831, by - 52, 39, 9, '#405364', '#0b121a', 1.5);
    fillRR(ctx, bx + bw / 2 - 128, by - 8, 256, 36, 3, 'rgba(7,12,19,.95)', 'rgba(223,181,115,.58)', 1.6);
    txt(ctx, '幸福小区 · 一号公寓', bx + bw / 2, by + 11, { size: 21, weight: 600, color: '#e6c58e', font: SERIF, spacing: 2 });
    // 立面砖纹
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 30, bw, bh - 30); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 1;
    for (let yy = by + 44; yy < by + bh; yy += 16) { ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx + bw, yy); ctx.stroke(); }
    for (let row = 0; row < 34; row++) for (let xx = bx + (row % 2) * 20; xx < bx + bw; xx += 40) { ctx.beginPath(); ctx.moveTo(xx, by + 30 + row * 16); ctx.lineTo(xx, by + 46 + row * 16); ctx.stroke(); }
    ctx.restore();
    // 窗格
    const cols = 7, rows = 10, startX = bx + 28, startY = by + 48, stepX = 59, stepY = 45, ww = 33, wh = 23;
    for (let r = 0; r < rows; r++) for (let ci = 0; ci < cols; ci++) {
      const wx = startX + ci * stepX, wy = startY + r * stepY, floorNum = 10 - r, room = ci + 1;
      // 4F 左侧两格：1044 客厅剖面
      if (r === 6 && ci <= 1) {
        if (ci === 0) {
          const cw = stepX * 2 - 10, chh = 58;
          fillRR(ctx, wx - 4, wy - 5, cw + 12, chh + 10, 2, '#080c12', 'rgba(225,185,120,.55)', 2.2);
          const tx = wx + 8, ty = wy + chh * 0.5;
          // 电视蓝光与客厅
          ctx.fillStyle = '#0b1822'; ctx.fillRect(wx, wy, cw, chh);
          const tg = ctx.createRadialGradient(tx + 4, ty, 2, tx + 8, ty, 68); tg.addColorStop(0, 'rgba(150,210,230,.92)'); tg.addColorStop(0.35, 'rgba(72,118,142,.55)'); tg.addColorStop(1, 'rgba(8,16,26,0)'); ctx.fillStyle = tg; ctx.fillRect(wx, wy, cw, chh);
          fillRR(ctx, tx - 8, ty - 11, 14, 22, 2, '#263948', '#0b1219', 1.2); ctx.fillStyle = 'rgba(165,220,238,.85)'; ctx.fillRect(tx - 5, ty - 8, 8, 15);
          // 韩非与七个身影
          ellipse(ctx, wx + 28, wy + 38, 10, 19, '#0a0f17'); ellipse(ctx, wx + 30, wy + 22, 7, 8, '#b89f8c');
          for (let k = 0; k < 7; k++) { const sx = wx + 46 + k * 9.2, sh = 22 + (k % 3) * 4; ellipse(ctx, sx, wy + 46 - sh / 2, 5, sh / 2, `rgba(188,198,200,${0.24 + 0.1 * Math.sin(time * 2 + k)})`); ellipse(ctx, sx, wy + 45 - sh, 3.2, 3.6, `rgba(210,215,210,${0.32 + 0.1 * Math.sin(time * 2 + k)})`); }
          ellipse(ctx, wx + 41, wy + 43, 3.6, 6.5, 'rgba(221,152,174,.78)'); ellipse(ctx, wx + 41, wy + 36, 2.6, 2.8, 'rgba(231,198,195,.82)');
          // 门牌
          fillRR(ctx, wx + 2, wy - 16, 30, 12, 1.5, 'rgba(8,12,18,.95)', 'rgba(223,181,115,.5)', 1); txt(ctx, '1044', wx + 17, wy - 10, { size: 7.5, color: '#e3c68f', weight: 600 });
        }
        continue;
      }
      let lit = hash(ci * 7 + floorNum * 3 + 2, r * 11 + 5) > 0.46;
      let color = hash(ci * 2 + 9, r + 4) > 0.86 ? '#9dd5ce' : hash(ci + 5, r * 3 + 1) > 0.64 ? '#f2bd79' : '#e4b071';
      let special = '';
      if (floorNum === 8 && ci === 5) { special = 'eye'; lit = true; }
      if (floorNum === 9 && ci === 2) { special = 'red'; lit = true; color = '#d85b57'; }
      if (floorNum === 10 && ci === 3) { color = '#f5d499'; lit = true; }
      if (floorNum === 5 && ci === 4) { special = 'red'; color = '#d85b57'; }
      if (floorNum === 7 && ci === 1) { special = 'mirror'; lit = true; color = '#9bb8d2'; }
      const flick = 0.76 + 0.18 * Math.sin(time * (0.7 + hash(ci, r) * 1.8) + ci * 1.3 + r * 2.1);
      if (hash(ci * 3 + 1, r * 7 + 2) > 0.9 && Math.sin(time * 5 + ci + r) > 0.84) lit = false;
      ctx.fillStyle = '#070d15'; ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = '#314250'; ctx.fillRect(wx - 3, wy + wh + 3, ww + 6, 3);
      if (lit) {
        ctx.save(); ctx.globalAlpha = flick; ctx.fillStyle = color; ctx.fillRect(wx, wy, ww, wh);
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh); wg.addColorStop(0, 'rgba(255,255,255,.32)'); wg.addColorStop(0.5, 'rgba(255,255,255,0)'); wg.addColorStop(1, 'rgba(0,0,0,.4)'); ctx.fillStyle = wg; ctx.fillRect(wx, wy, ww, wh);
        if (special === 'eye') {
          ellipse(ctx, wx + ww / 2, wy + wh / 2, 11, 6, '#d8d2c8'); ellipse(ctx, wx + ww / 2 + Math.sin(time) * 2, wy + wh / 2, 5, 5, '#433344'); ellipse(ctx, wx + ww / 2 + Math.sin(time) * 2, wy + wh / 2, 2.4, 2.8, '#0d0f14');
        } else if (special === 'red') {
          ctx.fillStyle = 'rgba(20,8,12,.72)'; ctx.beginPath(); ctx.moveTo(wx + 4, wy + 3); ctx.lineTo(wx + ww - 5, wy + wh - 4); ctx.lineTo(wx + 6, wy + wh - 3); ctx.closePath(); ctx.fill(); ellipse(ctx, wx + ww * 0.66, wy + wh * 0.42, 2, 2, 'rgba(255,220,190,.8)'); ellipse(ctx, wx + ww * 0.78, wy + wh * 0.42, 2, 2, 'rgba(255,220,190,.8)');
        } else if (special === 'mirror') {
          ctx.fillStyle = 'rgba(12,18,28,.6)'; ctx.fillRect(wx + 5, wy + 4, ww - 10, wh - 8); ellipse(ctx, wx + ww / 2, wy + wh / 2, 5, 8, 'rgba(210,224,235,.38)');
        } else {
          if (hash(wx, wy) > 0.56) { ctx.fillStyle = 'rgba(14,18,24,.42)'; ctx.fillRect(hash(wx, wy + 3) > 0.5 ? wx : wx + ww * 0.62, wy, ww * 0.36, wh); }
          if (hash(wx + 9, wy + 5) > 0.84) { ctx.fillStyle = 'rgba(12,14,18,.65)'; ctx.beginPath(); ctx.ellipse(wx + ww * 0.42, wy + wh * 0.68, 4.2, 7, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(wx + ww * 0.42, wy + wh * 0.34, 3.8, 0, TAU); ctx.fill(); }
        }
        ctx.restore();
      } else { ctx.fillStyle = '#0b121c'; ctx.fillRect(wx, wy, ww, wh); ctx.fillStyle = 'rgba(130,170,190,.06)'; ctx.fillRect(wx, wy, ww, 5); }
      ctx.fillStyle = 'rgba(7,12,18,.85)'; ctx.fillRect(wx + ww / 2 - 1.1, wy, 2.2, wh); ctx.fillRect(wx, wy + wh * 0.45 - 1, ww, 2);
      if (r % 2 === 1) { ctx.fillStyle = 'rgba(26,36,48,.9)'; ctx.fillRect(wx - 6, wy + wh + 7, ww + 12, 3); ctx.strokeStyle = 'rgba(18,26,36,.8)'; ctx.lineWidth = 1; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(wx - 4 + k * 9, wy + wh + 7); ctx.lineTo(wx - 4 + k * 9, wy + wh + 1); ctx.stroke(); } }
    }
    // 单元门与暖光
    const dx = bx + bw / 2 - 38, dy = by + bh - 72, dw = 100, dh = 66;
    ctx.fillStyle = '#070b11'; ctx.fillRect(dx - 10, dy - 10, dw + 20, dh + 10);
    const dg = ctx.createLinearGradient(dx, dy, dx, dy + dh); dg.addColorStop(0, '#eac487'); dg.addColorStop(0.6, '#a36f4a'); dg.addColorStop(1, '#5d3928'); ctx.fillStyle = dg; ctx.fillRect(dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(30,18,14,.7)'; ctx.fillRect(dx + dw / 2 - 1.5, dy, 3, dh); ctx.fillStyle = '#0f0c0c'; ctx.fillRect(dx + 8, dy + 8, dw / 2 - 14, dh - 8); ctx.fillRect(dx + dw / 2 + 6, dy + 8, dw / 2 - 14, dh - 8);
    fillRR(ctx, dx - 6, dy - 30, dw + 12, 18, 2, '#130f11', 'rgba(218,112,96,.6)', 1.2); txt(ctx, '▼  1044', dx + dw / 2, dy - 20.5, { size: 11, weight: 600, color: '#e5786d', spacing: 1.5 });
    [dx - 28, dx + dw + 28].forEach((lx, i) => { const p = 0.85 + 0.15 * Math.sin(time * 2.3 + i * 2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, lx, dy + 18, 56, '#e46758', 0.24 * p); ctx.restore(); ellipse(ctx, lx, dy + 18, 10, 13, mix('#7e2928', '#d8584e', p), '#f0b96f', 1.5); });
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const spill = ctx.createRadialGradient(dx + dw / 2, dy + dh + 12, 4, dx + dw / 2, dy + dh + 12, 150); spill.addColorStop(0, 'rgba(242,184,112,.26)'); spill.addColorStop(1, 'rgba(200,130,80,0)'); ctx.fillStyle = spill; ctx.beginPath(); ctx.ellipse(dx + dw / 2, dy + dh + 18, 160, 48, 0, 0, TAU); ctx.fill(); ctx.restore();
    // 地面
    ctx.fillStyle = '#090d13'; ctx.fillRect(0, 634, W, H - 634); ctx.fillStyle = '#111820'; ctx.fillRect(0, 650, W, 10);
    drawPuddle(ctx, 900, 683, 92, 16, '#e8b375'); drawPuddle(ctx, 1158, 694, 64, 12, '#b85049'); drawPuddle(ctx, 680, 690, 54, 11, '#657f90');
    // 细雨
    ctx.save(); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    for (let i = 0; i < 130; i++) { const sp = 480 + hash(i, 5) * 310, x = (hash(i, 1) * (W + 180) + time * 85) % (W + 180) - 90, y = (hash(i, 2) * (H + 90) + time * sp) % (H + 90) - 45, len = 14 + hash(i, 3) * 18; ctx.strokeStyle = `rgba(175,210,225,${0.06 + hash(i, 4) * 0.11})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.3, y + len); ctx.stroke(); }
    ctx.restore();
    if (mistPattern) for (let i = 0; i < 4; i++) { const ox = -((time * (7 + i * 5) + i * 370) % (W + 500)); ctx.save(); ctx.globalAlpha = 0.11 - i * 0.02; for (let k = 0; k < 3; k++) ctx.drawImage(mistPattern, ox + k * W, 430 + i * 62, W, 360); ctx.restore(); }
    const vg = ctx.createRadialGradient(W * 0.64, H * 0.46, 150, W * 0.64, H * 0.46, W * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.7, 'rgba(0,0,0,.2)'); vg.addColorStop(1, 'rgba(0,0,0,.72)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (grainPattern) { const ox = Math.floor((time * 43) % 160), oy = Math.floor((time * 59) % 160); ctx.save(); ctx.globalAlpha = 0.06; ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grainPattern, 'repeat'); ctx.fillRect(0, 0, W + 160, H + 160); ctx.restore(); }
    ctx.restore();
  }

  // ============================================================
  // 地图界面（公寓楼层 + 表世界街道示意图）
  // ============================================================
  function drawMap(cv, state) {
    const c = cv.getContext('2d'), mw = cv.width, mh = cv.height;
    c.clearRect(0, 0, mw, mh); c.fillStyle = '#060b11'; c.fillRect(0, 0, mw, mh);
    // 左：公寓十层
    const lx = 26, lw = 430, top = 46, rowH = 44;
    txt(c, '里世界 · 幸福小区一号公寓', lx, 22, { size: 15, weight: 600, color: '#eadcc4', font: SERIF, align: 'left', spacing: 2 });
    txt(c, '手绘楼层图', lx + lw, 22, { size: 10, color: 'rgba(170,195,198,.5)', align: 'right', spacing: 1 });
    const flags = state.flags, curFloor = state.map === 'apartment' ? D.floorAtY(state.player.y) : 0;
    for (let f = 10; f >= 1; f--) {
      const y = top + (10 - f) * (rowH + 4), meta = D.FLOOR_META[f];
      const active = f === curFloor;
      fillRR(c, lx, y, lw, rowH, 3, active ? 'rgba(128,60,60,.38)' : 'rgba(16,25,35,.82)', active ? 'rgba(231,170,120,.75)' : 'rgba(130,160,170,.2)', active ? 1.6 : 1);
      c.fillStyle = active ? '#e7b977' : 'rgba(180,205,210,.55)'; c.font = `600 14px ${SERIF}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(f + 'F', lx + 12, y + rowH / 2);
      c.fillStyle = 'rgba(220,228,224,.78)'; c.font = `500 11px ${SANS}`; c.fillText(meta.left.split(' · ')[1] || meta.left, lx + 46, y + rowH * 0.34);
      c.fillStyle = 'rgba(185,205,208,.62)'; c.fillText(meta.right.split(' · ')[1] || meta.right, lx + 236, y + rowH * 0.34);
      c.fillStyle = 'rgba(165,185,190,.35)'; c.font = `9px ${SANS}`; c.fillText(meta.left.split(' · ')[0] + ' / ' + meta.right.split(' · ')[0], lx + 46, y + rowH * 0.68);
      // 标记
      const marks = [];
      if (f === 2 && !flags.patch_p1) marks.push(['拼图', '#e3b672']);
      if (f === 3 && flags.chenchen_saved && !flags.patch_p2) marks.push(['拼图', '#e3b672']);
      if (f === 6 && !flags.six_explored) marks.push([flags.six_1062_cleared ? '拼图' : '外来者', flags.six_1062_cleared ? '#e3b672' : '#d46b65']);
      if (f === 8 && !flags.yingyue_done) marks.push([flags.ying_clues ? '交厉雪' : '瞳屋', '#dca7bf']);
      if (f === 9 && flags.warden_done && !flags.family_restored) marks.push(['拼图', '#e3b672']);
      if (f === 10 && !flags.map_unlocked && flags.warden_done) marks.push(['旧居', '#e3c184']);
      marks.forEach((m, i) => { const mx = lx + lw - 14 - i * 54; fillRR(c, mx - 42, y + rowH / 2 - 9, 42, 18, 2, 'rgba(0,0,0,.3)', rgba(m[1], .45), 1); txt(c, m[0], mx - 21, y + rowH / 2 + 0.5, { size: 8.5, color: m[1], spacing: 0.5 }); });
      if (active) { ellipse(c, lx + lw - 8, y + rowH / 2, 4.5, 4.5, '#fff0cd', '#7a4d25', 1.5); }
    }
    // 楼层闸门提示
    txt(c, '楼梯：6F 需徐琴友谊 · 8F 需镜神试炼 · 9F 需 5 块拼图 · 10F 需楼长试炼', lx, 522, { size: 9, color: 'rgba(185,200,200,.45)', align: 'left' });
    // 右：表世界
    const rx = 482, rw = 372, rtop = 46;
    txt(c, '表世界 · 新沪老城区', rx, 22, { size: 15, weight: 600, color: '#eadcc4', font: SERIF, align: 'left', spacing: 2 });
    const mapX = rx, mapY = rtop, mapW = rw, mapH = 144, sx = mapW / 6000, sy = mapH / 3000;
    fillRR(c, mapX, mapY, mapW, mapH, 3, 'rgba(18,28,40,.9)', 'rgba(150,175,185,.28)', 1);
    c.save(); c.beginPath(); c.rect(mapX, mapY, mapW, mapH); c.clip();
    // 五片区色块与名称（与 3D 城区共用坐标）
    (D.DISTRICTS || []).forEach(d => {
      const dx = mapX + d.x * sx, dy = mapY + d.y * sy, dw = d.w * sx, dh = d.h * sy;
      c.fillStyle = d.color + '3d'; c.fillRect(dx, dy, dw, dh);
      c.strokeStyle = d.color + '88'; c.lineWidth = 1; c.strokeRect(dx + .5, dy + .5, dw - 1, dh - 1);
      c.fillStyle = 'rgba(238,228,208,.8)'; c.font = `600 8.5px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(d.name.replace('片区', '').replace(' · ', '·'), dx + dw / 2, dy + 10);
    });
    // 道路网
    for (const r of D.REAL_ROADS || []) {
      c.fillStyle = 'rgba(203,215,213,.36)';
      c.fillRect(mapX + r.x0 * sx, mapY + r.y0 * sy, Math.max(1, (r.x1 - r.x0) * sx), Math.max(1.4, (r.y1 - r.y0) * sy));
    }
    // 建筑轮廓
    c.fillStyle = 'rgba(245,218,176,.58)';
    for (const b of D.REAL_BUILDINGS || []) c.fillRect(mapX + b.x0 * sx, mapY + b.y0 * sy, Math.max(1.2, (b.x1 - b.x0) * sx), Math.max(1, (b.y1 - b.y0) * sy));
    // 北街老地标（仍沿用原坐标）
    [['出租屋', 170, 430], ['派出所', 790, 430], ['科技馆', 1165, 430], ['片场', 1545, 430], ['21号院', 1910, 430], ['福利院', 2330, 430]].forEach(p => {
      const px = mapX + p[1] * sx, py = mapY + p[2] * sy; ellipse(c, px, py, 2.2, 2.2, 'rgba(255,228,178,.85)');
    });
    if (state.map === 'realworld') {
      const px = mapX + Math.max(0, Math.min(6000, state.player.x)) * sx, py = mapY + Math.max(0, Math.min(3000, state.player.y)) * sy;
      ellipse(c, px, py, 4.8, 4.8, '#fff3d4', '#5c3d1d', 1.6);
    }
    c.restore();
    txt(c, '五片区：老城核心 · 住宅邻里 · 商业服务 · 公共文化 · 产业城郊', rx, mapY + mapH + 16, { size: 9, color: 'rgba(185,202,204,.62)', align: 'left' });
    txt(c, '步行与驾驶共用同一 6000×3000 3D 路网；白色圆点为当前位置', rx, mapY + mapH + 29, { size: 8.6, color: 'rgba(170,192,196,.46)', align: 'left' });
    // 调查进度
    txt(c, '现实调查 · 三段真相', rx, 238, { size: 12, color: '#7fd0c0', align: 'left', spacing: 2 });
    const rows = [
      ['孟诗的冰柜 → 厉雪', flags.case_meng, flags.case_meng ? '已查明' : (flags.meng_truth ? '待报告' : '未发现')],
      ['八号的短歌 → 厉雪', flags.case_forest, flags.case_forest ? '已查明' : (flags.eight_song ? '待报告' : '未发现')],
      ['应月的发偶 → 厉雪', flags.case_yingyue, flags.case_yingyue ? '已查明' : (flags.ying_clues ? '待报告' : '未发现')],
      ['收网 · 双生花', flags.real_truth, flags.real_truth ? '已收网' : (flags.case_meng && flags.case_forest && flags.case_yingyue ? '待收网' : '未完成')]
    ];
    rows.forEach((r, i) => { const y = 262 + i * 25; ellipse(c, rx + 6, y, 3.5, 3.5, r[1] ? '#7fd0c0' : 'rgba(170,190,195,.3)'); txt(c, r[0], rx + 18, y, { size: 11.5, color: r[1] ? '#dcecea' : 'rgba(200,214,216,.65)', align: 'left' }); txt(c, r[2], rx + rw - 6, y, { size: 10, color: r[1] ? '#7fd0c0' : 'rgba(225,185,130,.65)', align: 'right' }); });
    // 进度统计
    const ny = 365;
    txt(c, '这一夜', rx, ny, { size: 12, color: '#7fd0c0', align: 'left', spacing: 2 });
    const pn = D.PATCHES.filter(p => flags[p.flag]).length;
    const stats = [['等级', String(1 + ['tv_done', 'chenchen_saved', 'xq_friend', 'mirror_done', 'warden_done', 'family_restored'].filter(k => flags[k]).length)], ['拼图', pn + ' / 7'], ['香火', String(state.currency)], ['回响', state.echoes.length + ' / ' + D.ECHOES.length]];
    stats.forEach((s, i) => { const sx = rx + (i % 2) * 186, sy = ny + 22 + Math.floor(i / 2) * 38; fillRR(c, sx, sy, 174, 30, 3, 'rgba(255,255,255,.03)', 'rgba(255,255,255,.08)', 1); txt(c, s[0], sx + 12, sy + 15, { size: 10.5, color: 'rgba(185,205,208,.6)', align: 'left' }); txt(c, s[1], sx + 162, sy + 15, { size: 14, weight: 600, color: '#efd6a5', align: 'right', font: SERIF }); });
    if (flags.map_unlocked) {
      fillRR(c, rx, 470, rw, 50, 3, 'rgba(120,38,38,.22)', 'rgba(220,120,110,.4)', 1);
      txt(c, '手绘地图附注：益民私立学院（公共文化片区，红圈）   ？出口？', rx + 12, 486, { size: 10.5, color: '#e8b6a6', align: 'left', spacing: 0.5 });
      txt(c, '“每提升一级管理者，就能打开一层黑盒。”', rx + 12, 504, { size: 10, color: 'rgba(232,205,190,.6)', align: 'left' });
    } else {
      txt(c, '手绘地图上的红圈与“出口？”，还藏在十楼 1101。', rx, 488, { size: 10, color: 'rgba(185,200,202,.45)', align: 'left' });
    }
    txt(c, 'SECTOR 04 · 幸福小区一号公寓 · 夜 00:00—04:00', mw - 20, mh - 12, { size: 8.5, color: 'rgba(170,190,195,.4)', align: 'right', spacing: 1.2 });
    c.strokeStyle = 'rgba(223,181,115,.25)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, mw - 1, mh - 1);
  }

  function init() { C.buildAll(); buildTextures(); }

  window.GameRender = { init, drawWorld, drawTitle, drawMap };
})();
