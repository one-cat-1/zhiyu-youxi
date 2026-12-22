/* ============================================================
   完美人生：一号公寓 — 剧情过场动画（Canvas 2D，1280×720 逻辑画布）
   把关键剧情事件从“只有文字”变成有画面、有节奏的过场演出。
   设计：
   - 纯程序化绘制，无外链、无图片依赖，file:// 可用。
   - 不阻塞游戏逻辑：过场覆盖在画面上层（pointer-events: none），
     底层对话/选项照常推进；按 空格 可立即跳过，结束后自动淡出。
   - 每个场景都有独立构图、时间轴与声音提示（GameAudio.cin）。
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：1504 行 · 分区 15 · 小节 2 · 函数 27
   ── 分区 ──────────────────────────────────────────────────────
   场景：G级新手任务 · 看电视 118 · 场景：1034 · 护身符碎裂 201 · 场景：1044 水雾镜 · 八号的短歌 280 · 场景：4F—5F · 不要回头 370 · 场景：1052 · 徐琴的餐桌 461
   场景：六楼 · 以蛹为饵 545 · 通用表情脸（镜神 / 楼长记忆） 621 · 场景：1074 · 镜神的游戏 · 怜悯 655 · 场景：1084 · 瞳屋 · 生日礼物 721
   场景：1091 · 楼长的记忆 803 · 场景：1044 · 最深处卧室 · 合魂（家人） 910 · 场景：试镜成功 1007 · 场景：现实收网 · 双生花 1052 · 三个结局的动画 1097
   危险临场事件：死亡/暴动过场（违反规则的真实代价） 1201
   ── 小节 ──────────────────────────────────────────────────────
   工具 35 · 播放框架 1418
   ── 函数 ──────────────────────────────────────────────────────
   clamp01 36 · seg 37 · ease 38 · easeOut 39 · lerp 40 · rn 41 · hexA 42 · rrect 47 · glow 51 · vGrad 55 · txt 56
   person 59 · eye 82 · paperDoll 102 · drawHeart 112 · drawEyePair 367 · maskFace 623 · init 1419 · onKey 1425
   lastTs0 1431 · play 1432 · tick 1444 · drawFrame 1453 · finish 1485 · skip 1493 · stop 1494
   window.GameCinematics 1496
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/cinematics') : function () {};

  const CW = 1280, CH = 720, TAU = Math.PI * 2;
  const SERIF = '"KaiTi","STKaiti","SimSun","Songti SC",serif';
  const SANS = '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  let canvas = null, ctx = null, layer = null, active = null, raf = 0, lastTs = 0;

  // ---------- 工具 ----------
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function seg(u, a, b) { return clamp01((u - a) / (b - a || 1)); }
  function ease(v) { v = clamp01(v); return v < .5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; }
  function easeOut(v) { v = clamp01(v); return 1 - Math.pow(1 - v, 3); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rn(i, seed) { const s = Math.sin(i * 127.1 + (seed || 1) * 311.7 + 13.37) * 43758.5453; return s - Math.floor(s); }
  function hexA(hex, a) {
    if (!hex || hex[0] !== '#') return hex || 'rgba(0,0,0,0)';
    let h = hex.slice(1); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function glow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); g.addColorStop(0, hexA(col, a == null ? 1 : a)); g.addColorStop(1, hexA(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, Math.max(1, r), 0, TAU); c.fill();
  }
  function vGrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; }
  function txt(c, s, x, y, font, col, align) { c.font = font; c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); }

  // 低多边形/剪影人物：footY 为脚底，h 为全身高度
  function person(c, x, footY, h, col, opts) {
    opts = opts || {};
    c.save(); c.translate(x, footY); c.rotate(opts.rot || 0); c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
    const sw = opts.armSwing || 0, leg = opts.legSwing || 0;
    // 腿
    c.lineWidth = h * .085;
    c.beginPath(); c.moveTo(-h * .055, -h * .44); c.lineTo(-h * .07 + Math.sin(leg) * h * .1, 0); c.stroke();
    c.beginPath(); c.moveTo(h * .055, -h * .44); c.lineTo(h * .07 - Math.sin(leg) * h * .1, 0); c.stroke();
    // 躯干/大衣
    c.beginPath(); c.moveTo(-h * .14, -h * .43); c.lineTo(-h * .17, -h * .8); c.quadraticCurveTo(0, -h * .89, h * .17, -h * .8); c.lineTo(h * .14, -h * .43); c.closePath(); c.fill();
    // 手臂
    c.lineWidth = h * .06;
    c.beginPath(); c.moveTo(-h * .15, -h * .77); c.lineTo(-h * .24, -h * .55 + sw * h * .05); c.lineTo(-h * .22, -h * .43 + sw * h * .06); c.stroke();
    c.beginPath(); c.moveTo(h * .15, -h * .77); c.lineTo(h * .24, -h * .55 - sw * h * .05); c.lineTo(h * .22, -h * .43 - sw * h * .06); c.stroke();
    // 头
    c.beginPath(); c.arc(0, -h * .9, h * .105, 0, TAU); c.fill();
    if (opts.eyes) {
      c.fillStyle = opts.eyes;
      c.beginPath(); c.arc(-h * .04, -h * .905, h * .016, 0, TAU); c.arc(h * .04, -h * .905, h * .016, 0, TAU); c.fill();
      if (opts.eyeGlow) glow(c, 0, -h * .905, h * .26, opts.eyeGlow, .38);
    }
    c.restore();
  }
  function eye(c, x, y, w, h, open, lookX, lookY, iris) {
    c.save();
    if (open <= .04) {
      c.strokeStyle = 'rgba(26,16,20,.88)'; c.lineWidth = Math.max(1.5, w * .055); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + h * .32, x + w, y); c.stroke();
      c.restore(); return;
    }
    c.beginPath(); c.ellipse(x, y, w, h * open, 0, 0, TAU); c.fillStyle = '#e7ded2'; c.fill();
    c.save(); c.beginPath(); c.ellipse(x, y, w, h * open, 0, 0, TAU); c.clip();
    const ix = x + (lookX || 0) * w * .34, iy = y + (lookY || 0) * h * .3;
    c.fillStyle = iris || '#6c3b3b'; c.beginPath(); c.arc(ix, iy, h * open * .9, 0, TAU); c.fill();
    c.fillStyle = '#0b0709'; c.beginPath(); c.arc(ix, iy, h * open * .48, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,246,225,.9)'; c.beginPath(); c.arc(ix - h * .22, iy - h * .24, h * .16, 0, TAU); c.fill();
    c.fillStyle = 'rgba(6,3,8,.42)'; c.fillRect(x - w, y - h * open, w * 2, h * open * .42);
    c.restore();
    c.strokeStyle = 'rgba(22,14,16,.85)'; c.lineWidth = Math.max(1.2, w * .05);
    c.beginPath(); c.ellipse(x, y, w, h * open, 0, Math.PI, TAU); c.stroke();
    c.beginPath(); c.moveTo(x - w * .9, y + h * open * .26); c.quadraticCurveTo(x, y + h * open * 1.06, x + w * .9, y + h * open * .26); c.stroke();
    c.restore();
  }
  function paperDoll(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.fillStyle = 'rgba(226,220,204,.86)';
    c.beginPath(); c.arc(0, -26, 13, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-16, -12); c.lineTo(16, -12); c.lineTo(22, 22); c.lineTo(-22, 22); c.closePath(); c.fill();
    c.fillRect(-34, -8, 20, 8); c.fillRect(14, -8, 20, 8);
    c.fillStyle = 'rgba(206,164,84,.85)'; c.fillRect(-5, -8, 10, 26);
    c.fillStyle = 'rgba(140,40,38,.8)'; c.fillRect(-5, 4, 10, 2); c.fillRect(-5, 10, 10, 2);
    c.restore();
  }
  function drawHeart(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-26, -8, -14, -26, 0, -12); c.bezierCurveTo(14, -26, 26, -8, 0, 12); c.closePath(); c.fill();
    c.restore();
  }
  // ============================================================
  // 场景：G级新手任务 · 看电视
  // ============================================================
  const S_TV44 = {
    title: '44 台 · 阴间小剧场', kicker: 'G级新手任务 · 看电视', sub: '屏幕里的小人一次次逃出黑房子，又一次次被无形的手拖回去',
    dur: 6.2, cue: 'tv',
    draw(c, u, t) {
      c.fillStyle = '#03050a'; c.fillRect(0, 0, CW, CH);
      const flick = .5 + .5 * Math.sin(t * 31) * Math.sin(t * 7.3);
      glow(c, 640, 330, 560, '#15394e', .5);
      // 电视柜
      c.fillStyle = '#0b0e13'; rrect(c, 300, 498, 680, 78, 8); c.fill();
      c.fillStyle = '#151a1e'; rrect(c, 396, 110, 488, 392, 26); c.fill();
      c.strokeStyle = '#2b343a'; c.lineWidth = 7; c.stroke();
      // 天线
      c.strokeStyle = '#39444a'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(560, 110); c.lineTo(500, 58); c.moveTo(690, 110); c.lineTo(760, 52); c.stroke();
      // 屏幕
      c.save(); rrect(c, 434, 150, 412, 308, 16); c.clip();
      c.fillStyle = vGrad(c, 150, 458, [[0, '#0c2130'], [.6, '#07141d'], [1, '#04090d']]); c.fillRect(434, 150, 412, 308);
      // 雪花噪点
      const fr = Math.floor(t * 16);
      for (let i = 0; i < 150; i++) {
        const rx = 434 + rn(i, fr) * 412, ry = 150 + rn(i + 40, fr) * 308, rw = 2 + rn(i + 7, 1) * 11;
        c.fillStyle = 'rgba(205,232,238,' + (.03 + rn(i + 9, fr) * .12) + ')'; c.fillRect(rx, ry, rw, 1.6);
      }
      const bandY = 150 + ((t * 120) % 330); const bgr = c.createLinearGradient(0, bandY - 20, 0, bandY + 20);
      bgr.addColorStop(0, 'rgba(255,255,255,0)'); bgr.addColorStop(.5, 'rgba(255,255,255,.09)'); bgr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = bgr; c.fillRect(434, bandY - 20, 412, 40);
      // 黑房子
      const hx = 716, hy = 356;
      c.fillStyle = '#010203'; c.beginPath(); c.moveTo(hx - 74, hy + 96); c.lineTo(hx - 74, hy); c.lineTo(hx, hy - 64); c.lineTo(hx + 74, hy); c.lineTo(hx + 74, hy + 96); c.closePath(); c.fill();
      c.fillStyle = 'rgba(211,93,87,' + (.3 + .24 * Math.sin(t * 11)) + ')'; c.fillRect(hx - 18, hy + 14, 36, 46);
      c.fillStyle = '#000'; c.fillRect(hx - 3, hy + 6, 6, 54);
      // 小人：三次逃出又被拖回，每轮失去一部分
      const loop = (u * 3) % 1, loopN = Math.min(2, Math.floor(u * 3));
      let fx = lerp(530, 676, ease(clamp01(loop / .55)));
      let fy = 420;
      if (loop > .56) { const k = ease(seg(loop, .56, 1)); fx = lerp(676, 624, k); fy = 420 - Math.sin(k * Math.PI) * 22; }
      c.save(); c.translate(fx, fy);
      c.fillStyle = 'rgba(240,238,226,.94)';
      c.beginPath(); c.arc(0, -47, 12, 0, TAU); c.fill();
      c.fillRect(-8, -36, 16, 24);
      if (loopN < 1) { c.fillRect(-23, -32, 15, 6); c.fillRect(8, -32, 15, 6); c.fillRect(-8, -12, 6, 17); c.fillRect(2, -12, 6, 17); }
      else if (loopN < 2) { c.fillRect(-23, -32, 12, 6); c.fillRect(8, -32, 9, 6); c.fillRect(-3, -12, 6, 17); }
      else { c.fillRect(-19, -32, 8, 6); c.fillRect(-4, -12, 6, 14); }
      c.restore();
      if (loop > .62) {
        const k = ease(seg(loop, .62, 1)); const hx2 = lerp(660, fx, k), hy2 = 330 + k * 42;
        c.fillStyle = 'rgba(1,2,4,.95)'; c.beginPath(); c.ellipse(hx2, hy2, 70 + k * 20, 26, -.2, 0, TAU); c.fill();
        for (let f = 0; f < 4; f++) { c.beginPath(); c.ellipse(hx2 - 42 + f * 28, hy2 + 24 + k * 12, 8, 36 - f * 3, (f - 1.5) * .2, 0, TAU); c.fill(); }
        for (let d = 0; d < 5; d++) { c.fillStyle = 'rgba(190,45,42,' + (.75 - d * .13) + ')'; c.beginPath(); c.arc(lerp(676, 620, k) + (rn(d, loopN) - .5) * 60, 398 + k * 30 + rn(d + 4, loopN) * 36, 2.6, 0, TAU); c.fill(); }
      }
      // 五张痛苦的脸浮出屏幕
      if (u > .5) {
        const fa = clamp01((u - .5) * 3.2);
        const faces = [[500, 214, .9, 0], [590, 260, 1.05, 1], [690, 214, .95, 0], [560, 330, 1.1, 1], [760, 320, 1, 0]];
        faces.forEach((f, i) => {
          const a = fa * (.32 + .34 * Math.abs(Math.sin(t * (2 + i * .7) + i))); if (i === 1) glow(c, f[0], f[1], 60, '#b9d9e0', a * .7);
          c.fillStyle = i === 1 ? 'rgba(236,214,170,' + a + ')' : 'rgba(185,208,206,' + a * .8 + ')';
          c.beginPath(); c.arc(f[0], f[1], 19 * f[2], 0, TAU); c.fill();
          c.fillStyle = 'rgba(18,12,14,' + Math.min(.9, a * 1.8) + ')'; c.beginPath(); c.arc(f[0] - 6 * f[2], f[1] - 3, 2.6, 0, TAU); c.arc(f[0] + 6 * f[2], f[1] - 3, 2.6, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(f[0], f[1] + 8 * f[2], 5 * f[2], 3.1 * f[2], 0, 0, Math.PI); c.fill();
        });
      }
      // 扫描线
      c.fillStyle = 'rgba(0,0,0,.23)'; for (let y = 150; y < 458; y += 4) c.fillRect(434, y, 412, 1.6);
      c.restore();
      // 屏幕溢光
      glow(c, 640, 320, 600, '#3f7f9b', .1 + flick * .07);
      // 惨白的手搭上肩膀
      const reach = ease(seg(u, .42, .86));
      if (reach > 0) {
        c.save(); c.translate(lerp(1220, 1010, reach), lerp(790, 604, reach)); c.rotate(-.48);
        c.fillStyle = 'rgba(212,203,186,.9)'; c.beginPath(); c.ellipse(0, 0, 48, 64, 0, 0, TAU); c.fill();
        for (let f = 0; f < 4; f++) { c.save(); c.translate(-36 + f * 24, -42); c.rotate((f - 1.5) * .14); c.beginPath(); c.ellipse(0, -36, 11, 48, 0, 0, TAU); c.fill(); c.restore(); }
        c.beginPath(); c.ellipse(54, 22, 12, 40, .8, 0, TAU); c.fill(); c.restore();
      }
      // 右下角遥控器上的 44
      c.fillStyle = 'rgba(10,14,18,.9)'; rrect(c, 1010, 552, 70, 52, 8); c.fill(); txt(c, '44', 1045, 588, '700 26px ' + SANS, '#d35d57', 'center');
    }
  };

  // ============================================================
  // 场景：1034 · 护身符碎裂
  // ============================================================
  const S_TALISMAN = {
    title: '1034 · 护身符碎裂', kicker: 'G级隐藏任务 · 寻找晨晨', sub: '它替你挡下了致命的一击。可惜只能用一次。',
    dur: 4.6, cue: 'glass',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0a0810'], [1, '#050307']]); c.fillRect(0, 0, CW, CH);
      const burstT = .36, burst = seg(u, burstT, burstT + .26), after = u > burstT;
      glow(c, 640, 350, 520, '#1e4b44', .35 + (after ? Math.sin(t * 8) * .05 : 0));
      // 地上的符纸与白米
      for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(218,210,190,' + (.25 + rn(i, 3) * .3) + ')'; c.fillRect(rn(i, 1) * CW, 640 + rn(i, 2) * 60, 3, 2); }
      // 纸人从四周逼近，冲击波后吹飞
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU + .35, wave = Math.sin(u * 9 + i) * .04;
        const r0 = 330 - seg(u, 0, burstT) * 70, r1 = 620 + rn(i, 5) * 180;
        const rr = after ? lerp(r0, r1, easeOut(seg(u, burstT, .82))) : r0;
        const x = 640 + Math.cos(a + wave) * rr, y = 360 + Math.sin(a + wave) * rr * .62;
        c.save(); c.globalAlpha = after ? 1 - seg(u, .55, .95) * .7 : .9;
        paperDoll(c, x, y, lerp(.9, 1.15, rn(i, 2)), a + (after ? (u - burstT) * 7 * (i % 2 ? 1 : -1) : .1)); c.restore();
      }
      // 三个孩子的黑影，伸出的手
      const recoil = after ? easeOut(seg(u, burstT, burstT + .28)) : 0;
      [[300, 610, 1.15], [640, 640, 1], [980, 610, 1.15]].forEach((k, i) => {
        const ox = (i - 1) * 330, off = (i - 1) * 220 * recoil;
        c.save(); c.globalAlpha = .92;
        person(c, k[0] + off, k[1] + recoil * 30, 150 * k[2], '#08070c', { eyes: after ? '#c9b6a0' : '#f4f0e8' });
        c.restore();
      });
      // 中央玉坠
      const shake = after && u < burstT + .1 ? Math.sin(t * 95) * 5 * (1 - seg(u, burstT, burstT + .1)) : Math.sin(t * 2.2) * 1.5;
      c.save(); c.translate(640 + shake, 330);
      // 红绳
      c.strokeStyle = '#7d2b2c'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-120, -200); c.quadraticCurveTo(-30, -290, 70, -205); c.stroke();
      c.save(); c.rotate(Math.PI / 4);
      const jade = c.createLinearGradient(-60, -60, 60, 60); jade.addColorStop(0, '#c9e6d6'); jade.addColorStop(.5, '#77b3a1'); jade.addColorStop(1, '#3d7a6d');
      c.fillStyle = jade; rrect(c, -62, -62, 124, 124, 20); c.fill();
      c.strokeStyle = 'rgba(235,255,245,.8)'; c.lineWidth = 4; c.stroke();
      c.restore();
      txt(c, '安', 0, 18, '700 50px ' + SERIF, '#123b33', 'center');
      // 裂纹
      const cr = seg(u, .08, burstT);
      if (cr > 0) {
        c.strokeStyle = 'rgba(240,255,250,' + (.5 + cr * .45) + ')'; c.lineWidth = 3; c.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const a = k * 1.047 + .4, len = ease(cr) * (64 + (k % 2) * 34);
          c.beginPath(); c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
          c.lineTo(Math.cos(a + .25) * len * .5, Math.sin(a + .25) * len * .5);
          c.lineTo(Math.cos(a - .1) * len, Math.sin(a - .1) * len); c.stroke();
        }
      }
      c.restore();
      // 碎裂：白光爆发
      if (after) {
        const fl = 1 - Math.abs(seg(u, burstT, burstT + .16) * 2 - 1);
        glow(c, 640, 340, 950, '#d7fff3', fl * .95);
        c.fillStyle = 'rgba(235,255,250,' + fl * .6 + ')'; c.fillRect(0, 0, CW, CH);
        const sw = easeOut(seg(u, burstT, burstT + .5));
        for (let k = 0; k < 3; k++) {
          const r = 90 + sw * (620 + k * 70); c.strokeStyle = 'rgba(160,240,225,' + (.55 - k * .13) * (1 - sw) + ')'; c.lineWidth = 8 - k * 2;
          c.beginPath(); c.ellipse(640, 340, r, r * .62, 0, 0, TAU); c.stroke();
        }
        // 玉片飞散
        for (let i = 0; i < 22; i++) {
          const k = easeOut(seg(u, burstT, .95)), a = i / 22 * TAU + rn(i, 4) * .5, dist = 40 + k * (300 + rn(i, 6) * 320);
          const x = 640 + Math.cos(a) * dist, y = 340 + Math.sin(a) * dist * .66 + k * k * 140;
          c.save(); c.translate(x, y); c.rotate(k * (6 + rn(i, 7) * 8)); c.globalAlpha = 1 - seg(u, .72, .98) * .7;
          c.fillStyle = i % 3 === 0 ? '#d6f0e2' : (i % 3 === 1 ? '#7fbba9' : '#427e72');
          c.beginPath(); c.moveTo(-7, -5); c.lineTo(8, -2); c.lineTo(3, 8); c.lineTo(-5, 4); c.closePath(); c.fill(); c.restore();
        }
        if (u > .72) {
          const a = seg(u, .72, .88); c.save(); c.globalAlpha = a;
          txt(c, '孟诗的护身符 · 已碎裂', 640, 594, 'normal 30px ' + SERIF, 'rgba(214,244,236,.92)', 'center'); c.restore();
        }
      }
    }
  };

  // ============================================================
  // 场景：1044 水雾镜 · 八号的短歌
  // ============================================================
  const S_SONG = {
    title: '1044 · 水雾镜 · 八号的短歌', kicker: '四楼 044', sub: '七道残缺的人影被黑线缝在一起，心口浮出一张干净的女孩的脸',
    dur: 5.8, cue: 'mirror',
    draw(c, u, t) {
      c.fillStyle = '#06090e'; c.fillRect(0, 0, CW, CH);
      glow(c, 640, 330, 620, '#243b4d', .5);
      // 镜框
      c.fillStyle = '#2c2621'; rrect(c, 400, 62, 480, 600, 26); c.fill();
      c.strokeStyle = '#6b5a45'; c.lineWidth = 10; c.stroke();
      c.save(); rrect(c, 430, 92, 420, 540, 14); c.clip();
      c.fillStyle = vGrad(c, 92, 632, [[0, '#13212d'], [.55, '#0b141d'], [1, '#060b11']]); c.fillRect(430, 92, 420, 540);
      // 水汽：先浓后散
      const fog = 1 - ease(seg(u, .04, .42));
      if (fog > .01) {
        const fg = c.createLinearGradient(0, 92, 0, 632); fg.addColorStop(0, 'rgba(196,218,225,' + (.62 * fog) + ')'); fg.addColorStop(.55, 'rgba(170,196,206,' + (.36 * fog) + ')'); fg.addColorStop(1, 'rgba(140,170,184,' + (.5 * fog) + ')');
        c.fillStyle = fg; c.fillRect(430, 92, 420, 540);
        // 擦痕
        const wipe = ease(seg(u, .02, .3));
        c.strokeStyle = 'rgba(8,14,20,' + (.28 * wipe) + ')'; c.lineWidth = 42; c.lineCap = 'round';
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(480, 200 + k * 150); c.quadraticCurveTo(600, 150 + k * 160, 530 + wipe * 300, 240 + k * 150); c.stroke(); }
      }
      // 七道残缺人影被黑线拉向中央
      const merge = ease(seg(u, .16, .62));
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
        const tx = 640 + side * (44 + (i % 3) * 15), ty = 470 - row * 22;
        const sx = 640 + side * (150 + (i % 3) * 22), sy = 400 + (row - 1.5) * 60;
        const x = lerp(sx, tx, merge), y = lerp(sy, ty, merge);
        const col = ['#5c6c7d', '#4e5e70', '#665a70', '#3d4c5c'][i % 4];
        c.save(); c.globalAlpha = .88;
        person(c, x, y + 70 - row * 8, lerp(150, 118, merge), col, { rot: side * lerp(.02, -.12, merge), eyes: '#b8d6de' });
        c.restore();
        // 黑线
        c.strokeStyle = 'rgba(4,4,7,' + (.5 + merge * .4) + ')'; c.lineWidth = 2 + merge;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(640, 250 + i * 12, 640, 360); c.stroke();
      }
      // 怪物团块
      if (merge > .3) {
        const ma = seg(merge, .3, 1);
        c.fillStyle = 'rgba(5,5,9,' + (.72 * ma) + ')';
        c.beginPath(); c.ellipse(640, 420, 96 + ma * 34, 128, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(582, 380, 46, 56, .5, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(700, 380, 46, 56, -.5, 0, TAU); c.fill();
        for (let k = 0; k < 9; k++) { // 黑线触须
          const a = k / 9 * TAU + Math.sin(t * 1.4 + k) * .2; c.strokeStyle = 'rgba(6,6,10,.85)'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(640 + Math.cos(a) * 70, 420 + Math.sin(a) * 86); c.quadraticCurveTo(640 + Math.cos(a + .4) * 130, 420 + Math.sin(a + .4) * 150, 640 + Math.cos(a + .1) * (150 + ma * 26), 420 + Math.sin(a + .1) * (170 + ma * 20)); c.stroke();
        }
      }
      // 女孩的脸在怪物心口浮出
      const fa = ease(seg(u, .46, .74));
      if (fa > 0) {
        glow(c, 640, 356, 150, '#cfe4e8', .3 * fa);
        c.save(); c.globalAlpha = fa;
        c.fillStyle = '#dfe7e4'; c.beginPath(); c.ellipse(640, 356, 42, 54, 0, 0, TAU); c.fill();
        c.fillStyle = '#10161b'; c.beginPath(); c.arc(624, 352, 6, 0, TAU); c.arc(656, 352, 6, 0, TAU); c.fill();
        c.strokeStyle = '#10161b'; c.lineWidth = 2.4; c.beginPath(); c.arc(640, 376, 9, .15, Math.PI - .15); c.stroke();
        // 黑线贯穿
        c.strokeStyle = 'rgba(6,6,10,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(640, 290); c.lineTo(640, 430); c.stroke();
        c.restore();
      }
      // 飘浮的音符与歌词
      if (u > .28) {
        const notes = ['森林', '黑房子', '新衣裳', '翅膀'];
        notes.forEach((s, i) => {
          const k = seg(u, .28 + i * .1, .62 + i * .1); if (k <= 0) return;
          const x = 520 + i * 82 + Math.sin(t * 1.6 + i) * 14, y = 560 - k * 150 + Math.sin(t * 2 + i) * 6;
          c.save(); c.globalAlpha = k * (1 - seg(u, .86, 1)) * .95;
          txt(c, s, x, y, 'normal 22px ' + SERIF, '#e6dcc4', 'center');
          txt(c, '♪', x + 34, y - 22, '20px ' + SANS, 'rgba(127,208,192,.75)', 'center');
          c.restore();
        });
      }
      // 水珠滑落
      for (let i = 0; i < 9; i++) {
        const k = (t * (.18 + rn(i, 2) * .12) + rn(i, 4)) % 1; const x = 452 + rn(i, 6) * 376;
        c.fillStyle = 'rgba(190,225,235,' + (.4 * (1 - k)) + ')'; c.beginPath(); c.ellipse(x, 100 + k * 520, 2.2, 7, 0, 0, TAU); c.fill();
      }
      c.restore();
      // 镜面反光
      c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.moveTo(470, 92); c.lineTo(560, 92); c.lineTo(520, 632); c.lineTo(430, 632); c.closePath(); c.fill();
      // 雾气后的眼睛
      c.globalAlpha = .22 + .08 * Math.sin(t * 2); drawEyePair(c, 640, 220, 34, .55); c.globalAlpha = 1;
      if (u > .8) { const a = seg(u, .8, .95); c.save(); c.globalAlpha = a; txt(c, '那个孩子马上就要出现了。帮帮她。', 640, 596, 'normal 24px ' + SERIF, 'rgba(222,236,238,.9)', 'center'); c.restore(); }
    }
  };
  function drawEyePair(c, cx, cy, r, open) { eye(c, cx - r * 1.1, cy, r * .8, r * .5, open, 0, 0, '#26404a'); eye(c, cx + r * 1.1, cy, r * .8, r * .5, open, 0, 0, '#26404a'); }

  // ============================================================
  // 场景：4F—5F · 不要回头
  // ============================================================
  const S_NOLOOK = {
    title: '4F—5F · 不要回头', kicker: 'G级隐藏任务 · 不要回头', sub: '“韩非……” 十根苍白的手指像鱼钩一样扣进你的肩膀',
    dur: 5.8, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#07090e'], [.6, '#0b0d13'], [1, '#040508']]); c.fillRect(0, 0, CW, CH);
      // 楼梯间：逐级台阶（越往上越小）
      for (let i = 0; i < 10; i++) {
        const y = 700 - i * 44, w = 560 - i * 34, x = 640 - w / 2 + Math.sin(i * .5) * 6;
        c.fillStyle = i % 2 ? '#161a21' : '#11151b'; c.fillRect(x - 70, y - 16, w + 140, 16);
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x - 70, y - 1, w + 140, 4);
        c.fillStyle = 'rgba(223,181,115,.05)'; c.fillRect(x - 70, y - 16, w + 140, 1.5);
      }
      // 楼梯墙与声控灯：依次在身后亮起
      const onCount = Math.floor(seg(u, .02, .38) * 4.99);
      for (let i = 0; i < 5; i++) {
        const lx = 300 - i * 34, ly = 250 - i * 38, lit = i <= onCount;
        if (lit) { glow(c, lx, ly, 150, '#ffd79a', .34 + .05 * Math.sin(t * 3 + i)); c.fillStyle = '#ffe6ba'; c.beginPath(); c.arc(lx, ly, 9, 0, TAU); c.fill(); }
        else { c.fillStyle = '#23262c'; c.beginPath(); c.arc(lx, ly, 7, 0, TAU); c.fill(); }
        c.strokeStyle = '#2c3138'; c.lineWidth = 3; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly - 26); c.stroke();
      }
      // 声控灯字幕
      if (u > .1 && u < .42) { c.save(); c.globalAlpha = .7 * (1 - seg(u, .36, .42)); txt(c, '声控灯在身后一盏一盏亮起', 300, 620, 'normal 24px ' + SERIF, '#e8d8b8', 'center'); c.restore(); }
      // 主角背影（站在楼梯上，不回头）
      const stepK = ease(seg(u, 0, .3));
      person(c, 660, 705 - stepK * 26, 330, '#16283b', { legSwing: 0 });
      c.strokeStyle = 'rgba(12,18,26,.9)'; c.lineWidth = 5; c.beginPath(); c.moveTo(640, 640); c.lineTo(640, 470); c.stroke(); // 大衣中线
      // 身后的“人形”：与主角等高、无脸、刀从面门贯穿
      const rise = ease(seg(u, .12, .46));
      if (rise > 0) {
        const bx = 600, by = 700 - stepK * 26 + 60 * (1 - rise), h = 340, topY = by - h * 1.1;
        c.save(); c.globalAlpha = .94;
        // 高大人形
        c.fillStyle = '#05060a';
        c.beginPath(); c.moveTo(bx - 80, by); c.lineTo(bx - 66, topY + 100); c.quadraticCurveTo(bx, topY + 66, bx + 66, topY + 100); c.lineTo(bx + 80, by); c.closePath(); c.fill();
        c.beginPath(); c.arc(bx, topY + 58, 42, 0, TAU); c.fill();
        // 空白面孔
        c.fillStyle = 'rgba(212,206,190,.88)'; c.beginPath(); c.ellipse(bx, topY + 60, 30, 38, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(8,8,10,.9)'; c.beginPath(); c.ellipse(bx, topY + 66, 8, 20, 0, 0, TAU); c.fill();
        // 刀
        c.strokeStyle = '#c9d2d6'; c.lineWidth = 5; c.beginPath(); c.moveTo(bx, topY + 42); c.lineTo(bx + 62, topY + 148); c.stroke();
        c.strokeStyle = '#eef3f2'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx + 5, topY + 48); c.lineTo(bx + 60, topY + 142); c.stroke();
        c.restore();
      }
      // 苍白的手指扣上主角肩膀
      const claw = ease(seg(u, .36, .56));
      if (claw > 0) {
        c.save(); c.globalAlpha = claw;
        for (let f = 0; f < 5; f++) {
          const fx = lerp(470 - f * 12, 584 + f * 14, claw), fy = lerp(700, 494 - Math.abs(f - 2) * 14, claw) + Math.sin(f * 1.7) * 6;
          c.save(); c.translate(fx, fy); c.rotate(lerp(-1.1, -.32 + f * .12, claw));
          c.fillStyle = '#d6d0c0'; c.beginPath(); c.ellipse(0, 60, 9, 78, 0, 0, TAU); c.fill();
          c.fillStyle = 'rgba(120,20,22,.55)'; c.beginPath(); c.ellipse(0, 118, 7, 12, 0, 0, TAU); c.fill();
          c.restore();
        }
        c.restore();
      }
      // 肩膀滴落的黏稠液体
      if (u > .5) for (let d = 0; d < 4; d++) { const k = (t * .5 + d * .27) % 1; c.fillStyle = 'rgba(6,6,9,' + (.6 * (1 - k)) + ')'; c.beginPath(); c.ellipse(628 + d * 14, 500 + k * 150, 3.4, 10, 0, 0, TAU); c.fill(); }
      // 1051 的门在右侧打开
      if (u > .52) {
        const open = ease(seg(u, .52, .68));
        c.save(); c.translate(1040, 470); c.fillStyle = '#0b0c10'; rrect(c, 0, -250, 150, 300, 4); c.fill();
        c.fillStyle = 'rgba(50,8,12,' + (.6 + .2 * Math.sin(t * 4)) + ')'; rrect(c, 150 - open * 120, -238, open * 120, 280, 3); c.fill();
        const ex = 150 - open * 120 + open * 60, ey = -120;
        if (open > .3) { glow(c, ex - 30, ey, 58, '#ff4a40', .55); c.fillStyle = '#ff5a50'; c.beginPath(); c.arc(ex - 44, ey, 7, 0, TAU); c.arc(ex - 14, ey, 7, 0, TAU); c.fill(); }
        c.restore();
        // 触须从门内伸出，缠住身后的鬼
        if (open > .35) for (let k = 0; k < 6; k++) {
          const w = ease(seg(u, .6 + k * .02, .82)), a = k * .7 + Math.sin(t * 2 + k) * .3;
          c.strokeStyle = 'rgba(8,6,10,.92)'; c.lineWidth = 5 - k * .35; c.lineCap = 'round';
          c.beginPath(); c.moveTo(1010, 420 + k * 12); c.quadraticCurveTo(900 + Math.sin(a) * 30, 360 + k * 20, lerp(1010, 650 + k * 8, w), lerp(430, 330 + k * 16, w) + Math.sin(a) * 24); c.stroke();
        }
      }
      // 门猛地合上
      if (u > .84) {
        const sh = Math.max(0, 1 - seg(u, .84, .9)); c.save(); c.translate(Math.sin(t * 85) * 10 * sh, Math.cos(t * 77) * 7 * sh);
        c.fillStyle = 'rgba(0,0,0,' + Math.min(.5, (u - .84) * 4) + ')'; c.fillRect(-40, -40, CW + 80, CH + 80); c.restore();
        const a = ease(seg(u, .86, .96)); c.save(); c.globalAlpha = a;
        glow(c, 980, 330, 320, '#ff6a57', .22);
        person(c, 990, 660, 380, '#5c1520', { eyes: '#ff6a5a', eyeGlow: '#ff3b32' });
        // 餐刀
        c.strokeStyle = '#dfe6e6'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(940, 470); c.lineTo(890, 380); c.stroke();
        txt(c, '“宝宝，该吃饭了。”', 640, 592, 'normal 30px ' + SERIF, 'rgba(248,214,196,.95)', 'center');
        c.restore();
      }
    }
  };

  // ============================================================
  // 场景：1052 · 徐琴的餐桌
  // ============================================================
  const S_DINNER = {
    title: '1052 · 徐琴的餐桌', kicker: '五楼 · 请吃饭的漂亮姐姐？', sub: '“宝宝，吃吧。看看姐姐的手艺。”',
    dur: 4.8, cue: 'stab',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#10070b'], [.62, '#1c090d'], [1, '#090405']]); c.fillRect(0, 0, CW, CH);
      glow(c, 640, 360, 560, '#5c1b22', .4);
      // 背后窗与红纱
      c.fillStyle = 'rgba(70,18,26,.55)'; c.fillRect(880, 80, 260, 300); c.strokeStyle = 'rgba(120,40,48,.6)'; c.lineWidth = 6; c.strokeRect(880, 80, 260, 300);
      c.beginPath(); c.moveTo(1010, 80); c.lineTo(1010, 380); c.moveTo(880, 230); c.lineTo(1140, 230); c.stroke();
      // 徐琴：长黑发、红裙、红瞳
      const tilt = Math.sin(t * 1.1) * .025;
      c.save(); c.translate(640, 0); c.rotate(tilt);
      glow(c, 0, 250, 250, '#7d1a22', .35);
      // 头发
      c.fillStyle = '#070407';
      c.beginPath(); c.moveTo(-96, 160); c.quadraticCurveTo(-130, 330, -104, 470); c.lineTo(104, 470); c.quadraticCurveTo(130, 330, 96, 160); c.quadraticCurveTo(0, 40, -96, 160); c.closePath(); c.fill();
      // 红裙肩
      c.fillStyle = '#6d1420'; c.beginPath(); c.moveTo(-140, 520); c.quadraticCurveTo(-120, 400, -44, 372); c.lineTo(44, 372); c.quadraticCurveTo(120, 400, 140, 520); c.closePath(); c.fill();
      // 脖颈与脸
      c.fillStyle = '#d9c3b2'; c.fillRect(-17, 330, 34, 62);
      c.fillStyle = '#e7d4c3'; c.beginPath(); c.ellipse(0, 262, 64, 84, 0, 0, TAU); c.fill();
      // 刘海
      c.fillStyle = '#070407'; c.beginPath(); c.moveTo(-66, 248); c.quadraticCurveTo(-50, 160, 0, 168); c.quadraticCurveTo(56, 170, 66, 250); c.quadraticCurveTo(28, 212, 6, 238); c.quadraticCurveTo(-20, 206, -66, 248); c.closePath(); c.fill();
      // 红唇与红瞳
      const blink = Math.sin(t * 1.3) > .93 ? .1 : 1;
      for (const sx of [-25, 25]) { glow(c, sx, 264, 26, '#ff3b36', .45); eye(c, sx, 264, 16, 9, blink, 0, 0, '#b3181f'); }
      c.fillStyle = '#b81f2b'; c.beginPath(); c.moveTo(-16, 306); c.quadraticCurveTo(0, 312 + Math.sin(t * 2) * 1.5, 16, 306); c.quadraticCurveTo(0, 324, -16, 306); c.fill();
      // 脖子上的血珠
      c.fillStyle = '#a21f27'; c.beginPath(); c.arc(22, 330, 4, 0, TAU); c.fill();
      c.restore();
      // 餐桌与暗红桌布
      c.fillStyle = '#2a0d12'; c.beginPath(); c.moveTo(120, 560); c.lineTo(1160, 560); c.lineTo(1280, 720); c.lineTo(0, 720); c.closePath(); c.fill();
      c.fillStyle = 'rgba(140,38,44,.35)'; c.beginPath(); c.moveTo(160, 580); c.lineTo(1120, 580); c.lineTo(1220, 720); c.lineTo(60, 720); c.closePath(); c.fill();
      // 蜡烛
      [[360, 470], [920, 470]].forEach((p, i) => {
        c.fillStyle = '#d8cfbf'; c.fillRect(p[0] - 9, p[1] - 86, 18, 86);
        c.fillStyle = 'rgba(120,26,30,.55)'; c.fillRect(p[0] - 9, p[1] - 40, 18, 40);
        const fl = Math.sin(t * 12 + i * 2) * 3;
        glow(c, p[0], p[1] - 108, 130 + Math.sin(t * 9 + i) * 12, '#ffb355', .42);
        c.fillStyle = '#ffe4a8'; c.beginPath(); c.moveTo(p[0] - 7, p[1] - 88); c.quadraticCurveTo(p[0] + fl, p[1] - 124, p[0] + 7, p[1] - 88); c.closePath(); c.fill();
      });
      // 餐盘与猪心
      const pulse = 1 + .07 * Math.sin(t * 7);
      c.fillStyle = '#c8bca8'; c.beginPath(); c.ellipse(640, 628, 128, 34, 0, 0, TAU); c.fill();
      c.fillStyle = '#a99c88'; c.beginPath(); c.ellipse(640, 624, 96, 24, 0, 0, TAU); c.fill();
      const cut = seg(u, .52, .7);
      c.save(); c.translate(640 + cut * 22, 600); c.scale(pulse, pulse);
      if (cut < .4) drawHeart(c, 0, 0, 1.55, '#8f1f25');
      else { c.save(); c.translate(-cut * 16, 0); drawHeart(c, 0, 0, 1.55, '#8f1f25'); c.restore(); c.save(); c.translate(cut * 26, 2); c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(10, 2, 18, 14, 30, 6); c.lineTo(12, 26); c.lineTo(-8, 20); c.closePath(); c.fillStyle = '#9c252b'; c.fill(); c.restore(); }
      c.restore();
      // 热气
      for (let k = 0; k < 4; k++) {
        c.strokeStyle = 'rgba(230,214,196,' + (.14 + .06 * Math.sin(t * 2 + k)) + ')'; c.lineWidth = 3; c.lineCap = 'round';
        const sx = 590 + k * 34; c.beginPath(); c.moveTo(sx, 588);
        c.bezierCurveTo(sx + Math.sin(t * 1.8 + k) * 16, 540, sx - Math.sin(t * 1.5 + k) * 14, 500, sx + Math.sin(t * 1.2 + k) * 10, 456); c.stroke();
      }
      // 其他盘子与人偶
      c.fillStyle = '#bfb4a0'; c.beginPath(); c.ellipse(300, 640, 74, 19, 0, 0, TAU); c.fill();
      c.fillStyle = '#6f2a28'; c.beginPath(); c.ellipse(300, 634, 40, 11, 0, 0, TAU); c.fill();
      c.fillStyle = '#8e3e3c'; c.beginPath(); c.arc(960, 630, 14, 0, TAU); c.fill(); c.beginPath(); c.ellipse(960, 650, 18, 24, 0, 0, TAU); c.fill();
      // 刀：从上方落下
      if (u > .34) {
        const down = ease(seg(u, .34, .52)); const after = seg(u, .52, .8);
        c.save(); c.translate(lerp(900, 700, down), lerp(60, 560, down)); c.rotate(lerp(-.75, -.25, down));
        c.fillStyle = '#2c2c30'; c.fillRect(-8, 0, 16, 74);
        c.fillStyle = '#dfe5e6'; c.beginPath(); c.moveTo(-10, 74); c.lineTo(10, 74); c.lineTo(24, 250); c.lineTo(-4, 272); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(-2, 80); c.lineTo(4, 80); c.lineTo(10, 250); c.lineTo(2, 252); c.closePath(); c.fill();
        c.restore();
        if (u > .52) {
          const fl = 1 - seg(u, .52, .62);
          if (fl > 0) { c.fillStyle = 'rgba(255,240,220,' + (fl * .28) + ')'; c.fillRect(0, 0, CW, CH); }
          for (let d = 0; d < 12; d++) { const k = easeOut(seg(u, .52, .92)); const a = -Math.PI * (.15 + rn(d, 2) * .7); const x = 640 + Math.cos(a) * (30 + k * (120 + rn(d, 3) * 160)), y = 590 + Math.sin(a) * (20 + k * 110) + k * k * 130; c.fillStyle = 'rgba(170,28,34,' + (.85 * (1 - k)) + ')'; c.beginPath(); c.arc(x, y, 4 + rn(d, 5) * 5, 0, TAU); c.fill(); }
        }
      }
      // 徐琴的嘴角上扬
      if (u > .6) { const a = ease(seg(u, .6, .82)); c.save(); c.globalAlpha = a; txt(c, '“好吃吗？”', 640, 592, 'normal 30px ' + SERIF, 'rgba(247,222,205,.95)', 'center'); c.restore(); }
      // 暗角
      c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, CW, 48); c.fillRect(0, CH - 60, CW, 60);
    }
  };

  // ============================================================
  // 场景：六楼 · 以蛹为饵
  // ============================================================
  const S_BAIT6 = {
    title: '六楼 · 以蛹为饵', kicker: 'G级主线 · 探索六楼', sub: '徐琴的双刀和 1051 的黑手，早就等在楼梯口了',
    dur: 4.8, cue: 'stab',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0a0d12'], [.55, '#141318'], [1, '#07080b']]); c.fillRect(0, 0, CW, CH);
      // 走廊透视
      const vp = { x: 700, y: 332 };
      c.fillStyle = '#0d1016'; c.beginPath(); c.moveTo(0, 0); c.lineTo(vp.x - 190, vp.y - 120); c.lineTo(vp.x - 190, vp.y + 120); c.lineTo(0, 720); c.closePath(); c.fill();
      c.fillStyle = '#12151b'; c.beginPath(); c.moveTo(CW, 0); c.lineTo(vp.x + 190, vp.y - 120); c.lineTo(vp.x + 190, vp.y + 120); c.lineTo(CW, 720); c.closePath(); c.fill();
      c.fillStyle = '#0a0c10'; c.beginPath(); c.moveTo(vp.x - 190, vp.y - 120); c.lineTo(vp.x + 190, vp.y - 120); c.lineTo(vp.x + 190, vp.y + 120); c.lineTo(vp.x - 190, vp.y + 120); c.closePath(); c.fill();
      c.fillStyle = '#14171d'; c.beginPath(); c.moveTo(0, 720); c.lineTo(vp.x - 190, vp.y + 120); c.lineTo(vp.x + 190, vp.y + 120); c.lineTo(CW, 720); c.closePath(); c.fill();
      // 走廊地板线
      c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 2;
      for (let i = 0; i < 7; i++) { const k = i / 6; c.beginPath(); c.moveTo(lerp(0, vp.x - 190, k) + 10, lerp(720, vp.y + 120, k)); c.lineTo(lerp(CW, vp.x + 190, k) - 10, lerp(720, vp.y + 120, k)); c.stroke(); }
      c.beginPath(); c.moveTo(640, 720); c.lineTo(vp.x, vp.y + 120); c.stroke();
      // 门牌 1064 / 1062
      c.fillStyle = 'rgba(223,181,115,.35)'; rrect(c, 250, 300, 84, 28, 3); c.fill(); txt(c, '1064', 292, 320, '700 17px ' + SANS, '#1a1410', 'center');
      c.fillStyle = 'rgba(190,196,200,.28)'; rrect(c, 900, 300, 84, 28, 3); c.fill(); txt(c, '1062', 942, 320, '700 17px ' + SANS, '#14181b', 'center');
      // 蜡烛微光
      glow(c, 380, 420, 240, '#ffb060', .22 + (Math.sin(t * 6) > .9 ? -.08 : 0));
      // 人蛹抛出的抛物线
      const k = seg(u, .08, .58);
      if (k > 0) {
        const px = lerp(300, 980, k), py = lerp(420, 470, k) - Math.sin(k * Math.PI) * 210;
        for (let d = 0; d < 10; d++) { const kk = clamp01(k - d * .022); if (kk <= 0) continue; const tx = lerp(300, 980, kk), ty = lerp(420, 470, kk) - Math.sin(kk * Math.PI) * 210; glow(c, tx, ty, 26 - d * 2, '#c9302f', (.22 - d * .018)); }
        c.save(); c.translate(px, py); c.rotate(k * 12);
        c.fillStyle = '#5e3230'; c.beginPath(); c.ellipse(0, 0, 15, 11, 0, 0, TAU); c.fill();
        c.fillStyle = '#b24545'; for (let s = 0; s < 5; s++) { c.beginPath(); c.arc(-8 + s * 4, Math.sin(s * 2.1) * 5, 1.8, 0, TAU); c.fill(); }
        c.strokeStyle = '#2d1a18'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, -4); c.lineTo(20, -12); c.stroke();
        c.restore(); glow(c, px, py, 84, '#ff4b44', .34);
      }
      // 瘦疤男与虫楼：追逐人蛹
      const run = ease(seg(u, .12, .62));
      if (u > .06 && u < .84) {
        const fade = 1 - seg(u, .72, .84);
        c.save(); c.globalAlpha = fade;
        // 瘦疤男
        person(c, lerp(-80, 560, run), 640, 320, '#15151a', { legSwing: t * 18, armSwing: Math.sin(t * 18), eyes: '#d8cfb8' });
        // 近两米高的虫楼
        c.fillStyle = '#0d1116'; rrect(c, lerp(-220, 330, run), 310, 118, 330, 36); c.fill();
        c.beginPath(); c.ellipse(lerp(-160, 390, run), 270, 44, 52, 0, 0, TAU); c.fill();
        c.fillStyle = '#b9c2b6'; c.beginPath(); c.arc(lerp(-160, 390, run) - 14, 262, 5, 0, TAU); c.arc(lerp(-160, 390, run) + 12, 262, 5, 0, TAU); c.fill();
        c.restore();
      }
      // 双刀寒光从右侧斩下
      if (u > .58 && u < .9) {
        const s = easeOut(seg(u, .58, .72)); const fade = 1 - seg(u, .8, .9);
        c.save(); c.globalAlpha = fade;
        for (let b = 0; b < 2; b++) {
          c.save(); c.translate(1210, 520 + b * 46); c.rotate(-.28 - b * .35 + (1 - s) * .9);
          c.strokeStyle = '#e7f0f0'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-300 * s, 0); c.stroke();
          c.strokeStyle = 'rgba(160,220,230,.4)'; c.lineWidth = 22; c.beginPath(); c.moveTo(0, 0); c.lineTo(-300 * s, 0); c.stroke(); c.restore();
        }
        // 溅血
        for (let d = 0; d < 10; d++) { const kk = seg(u, .64, .86); c.fillStyle = 'rgba(165,28,34,' + (.8 * (1 - kk)) + ')'; c.beginPath(); c.arc(560 + rn(d, 2) * 380 + kk * (rn(d, 3) - .5) * 160, 520 - kk * (80 + rn(d, 4) * 140), 4 + rn(d, 5) * 5, 0, TAU); c.fill(); }
        c.restore();
      }
      // 1051 的黑手从左侧门内伸出
      if (u > .62) {
        const h = ease(seg(u, .62, .86));
        for (let k = 0; k < 5; k++) {
          c.strokeStyle = 'rgba(6,5,9,.94)'; c.lineWidth = 8 - k * .8; c.lineCap = 'round';
          c.beginPath(); c.moveTo(0, 300 + k * 28); c.quadraticCurveTo(lerp(120, 300, h), 280 + k * 30, lerp(60, 420 + k * 20, h), 360 + k * 26 + Math.sin(t * 3 + k) * 16); c.stroke();
        }
        glow(c, 60, 380, 180, '#7d161c', .22);
      }
      // 徐琴侧影举刀
      const xu = ease(seg(u, .66, .84));
      if (xu > 0) { c.save(); c.globalAlpha = xu; glow(c, 1110, 360, 220, '#ff6a5a', .16); person(c, 1110, 690, 380, '#5c1520', { eyes: '#ff6a5a', eyeGlow: '#ff3b32' }); c.restore(); }
      if (u > .8) { c.save(); c.globalAlpha = ease(seg(u, .8, .94)); txt(c, '“还行，没给姐姐丢人。”', 640, 592, 'normal 30px ' + SERIF, 'rgba(247,226,208,.95)', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 通用表情脸（镜神 / 楼长记忆）
  // ============================================================
  function maskFace(c, x, y, s, emotion, alpha, t) {
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(s, s);
    // 脸轮廓
    c.fillStyle = 'rgba(214,224,228,.16)'; c.strokeStyle = 'rgba(206,226,236,.72)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 0, 86, 112, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#e9e4d6'; c.lineWidth = 6; c.lineCap = 'round';
    const browY = -34, eyeY = -16, mouthY = 48;
    function brow(sx, tilt, lift) { c.beginPath(); c.moveTo(sx * 48, browY + lift + tilt); c.quadraticCurveTo(sx * 28, browY - 4 + lift, sx * 12, browY + lift - tilt * .3); c.stroke(); }
    function eyeArc(sx, open, curve) { c.beginPath(); if (open) { c.ellipse(sx * 28, eyeY, 10, 15 * open, 0, 0, TAU); c.fillStyle = '#f4f1e6'; c.fill(); c.fillStyle = '#0b0d12'; c.beginPath(); c.arc(sx * 28, eyeY + 2, 5.5, 0, TAU); c.fill(); c.strokeStyle = '#e9e4d6'; } else { c.moveTo(sx * 28 - 14, eyeY); c.quadraticCurveTo(sx * 28, eyeY + curve, sx * 28 + 14, eyeY - curve * .2); c.stroke(); } }
    if (emotion === 'cry') {
      c.strokeStyle = '#e9e4d6'; brow(-1, 10, -4); brow(1, 10, -4); eyeArc(-1, .72, 0); eyeArc(1, .72, 0);
      c.strokeStyle = '#9fd6e6'; c.lineWidth = 3; c.beginPath(); c.moveTo(-29, -6); c.lineTo(-34, 30 + (t * 18 % 18)); c.moveTo(29, -6); c.lineTo(34, 30 + (t * 18 % 18)); c.stroke();
      c.strokeStyle = '#e9e4d6'; c.lineWidth = 6; c.beginPath(); c.moveTo(-26, mouthY); c.quadraticCurveTo(0, mouthY - 16, 26, mouthY); c.stroke();
    } else if (emotion === 'laugh') {
      c.strokeStyle = '#e9e4d6'; brow(-1, -3, 0); brow(1, -3, 0); eyeArc(-1, 0, 11); eyeArc(1, 0, 11);
      c.beginPath(); c.moveTo(-34, mouthY - 12); c.quadraticCurveTo(0, mouthY + 28, 34, mouthY - 12); c.stroke();
    } else if (emotion === 'anger') {
      c.strokeStyle = '#e9e4d6'; c.lineWidth = 7; brow(-1, -18, -2); brow(1, -18, -2);
      c.beginPath(); c.ellipse(-28, eyeY + 2, 15, 10, 0, 0, TAU); c.ellipse(28, eyeY + 2, 15, 10, 0, 0, TAU); c.fillStyle = '#e9e4d6'; c.fill(); c.fillStyle = '#0b0d12'; c.beginPath(); c.arc(-28, eyeY + 2, 5, 0, TAU); c.arc(28, eyeY + 2, 5, 0, TAU); c.fill();
      c.strokeStyle = '#e9e4d6'; c.lineWidth = 6; c.beginPath(); c.moveTo(-26, mouthY + 10); c.quadraticCurveTo(0, mouthY - 8, 26, mouthY + 10); c.stroke();
    } else if (emotion === 'fear') {
      c.strokeStyle = '#e9e4d6'; brow(-1, 16, 12); brow(1, 16, 12); eyeArc(-1, 1.35, 0); eyeArc(1, 1.35, 0);
      c.beginPath(); c.ellipse(0, mouthY + 6, 16, 22, 0, 0, TAU); c.stroke();
    } else { // mercy 怜悯
      c.strokeStyle = '#f0eadb'; brow(-1, 13, 8); brow(1, 13, 8);
      c.lineWidth = 5; eyeArc(-1, .85, 0); eyeArc(1, .85, 0);
      c.strokeStyle = '#e9e4d6'; c.lineWidth = 5; c.beginPath(); c.moveTo(-18, mouthY + 2); c.quadraticCurveTo(0, mouthY - 6, 18, mouthY + 2); c.stroke();
    }
    c.restore();
  }

  // ============================================================
  // 场景：1074 · 镜神的游戏 · 怜悯
  // ============================================================
  const S_MIRRORGOD = {
    title: '1074 · 镜神的游戏 · 怜悯', kicker: 'G级隐藏任务 · 镜神的游戏', sub: '它学会了哭、笑、怒、惧，却怎么都学不会“悯”',
    dur: 5.6, cue: 'mirror',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#070b12'], [.6, '#0c1220'], [1, '#05070c']]); c.fillRect(0, 0, CW, CH);
      glow(c, 640, 320, 520, '#29435c', .5);
      // 地板反光
      c.fillStyle = 'rgba(140,180,210,.05)'; c.beginPath(); c.moveTo(0, 640); c.lineTo(CW, 640); c.lineTo(CW, CH); c.lineTo(0, CH); c.closePath(); c.fill();
      // 立式镜框
      glow(c, 640, 330, 380, '#6080a0', .16 + .04 * Math.sin(t * 2));
      c.fillStyle = '#3a2d20'; rrect(c, 430, 48, 420, 592, 48); c.fill();
      c.strokeStyle = '#8d7248'; c.lineWidth = 8; c.stroke();
      c.fillStyle = '#241c15'; rrect(c, 446, 64, 388, 560, 38); c.fill();
      // 镜座
      c.fillStyle = '#3a2d20'; c.beginPath(); c.moveTo(560, 640); c.lineTo(720, 640); c.lineTo(750, 682); c.lineTo(530, 682); c.closePath(); c.fill();
      // 镜面
      c.save(); rrect(c, 462, 80, 356, 528, 30); c.clip();
      c.fillStyle = vGrad(c, 80, 608, [[0, '#20384c'], [.55, '#122233'], [1, '#08121c']]); c.fillRect(462, 80, 356, 528);
      // 镜中反光斜带
      c.fillStyle = 'rgba(200,230,245,.06)'; c.beginPath(); c.moveTo(500, 80); c.lineTo(610, 80); c.lineTo(520, 608); c.lineTo(440, 608); c.closePath(); c.fill();
      // 表情序列
      const seq = [['cry', .04, .2], ['laugh', .2, .36], ['anger', .36, .52], ['fear', .52, .66]];
      let cur = 'mercy', morph = 1;
      for (const s of seq) { if (u >= s[1] && u < s[2]) { cur = s[0]; morph = 1; } else if (u < s[1] && s[1] - u < .05) { cur = s[0]; morph = (s[1] - u) / .05; } }
      if (u < .04) { cur = 'cry'; morph = u / .04; }
      if (u >= .66) { const m = seg(u, .66, .78); morph = m; }
      // 先画上一个表情再叠加新表情
      let prev = 'cry';
      if (u >= .2 && u < .26) prev = 'cry'; else if (u >= .36 && u < .42) prev = 'laugh'; else if (u >= .52 && u < .58) prev = 'anger'; else if (u >= .66) prev = 'fear';
      if (morph < 1) maskFace(c, 640, 300, 1.3, prev, (1 - morph) * .9, t);
      maskFace(c, 640, 300, 1.3, cur, Math.max(.2, morph) * (u > .66 ? .95 : 1), t);
      // 怜悯的泪
      if (u > .66) {
        const k = seg(u, .68, .96);
        const tx = 640 + 28 * 1.3, ty = 300 - 6 * 1.3 + k * 250;
        glow(c, tx, ty, 36, '#bfefff', .8);
        c.fillStyle = 'rgba(205,240,255,.95)'; c.beginPath(); c.moveTo(tx, ty - 12); c.quadraticCurveTo(tx + 9, ty + 4, tx, ty + 10); c.quadraticCurveTo(tx - 9, ty + 4, tx, ty - 12); c.fill();
        // 泪落处涟漪
        if (k > .7) { const r = (k - .7) / .3; c.strokeStyle = 'rgba(190,235,255,' + (.6 * (1 - r)) + ')'; c.lineWidth = 2; for (let q = 0; q < 3; q++) { c.beginPath(); c.ellipse(640, 552, 20 + r * 120 + q * 25, 6 + r * 24, 0, 0, TAU); c.stroke(); } }
      }
      // 从镜面里压出的灰手：在泪落之后退缩
      const hands = u < .7 ? ease(seg(u, .24, .5)) : 1 - ease(seg(u, .7, .92));
      if (hands > 0) {
        for (let h = 0; h < 4; h++) {
          const sx = h % 2 ? 1 : -1, hx = 640 + sx * (140 - hands * 40), hy = 200 + h * 96;
          c.save(); c.globalAlpha = hands * .7; c.translate(hx, hy); c.rotate(sx * .35);
          c.fillStyle = 'rgba(150,156,168,.85)'; c.beginPath(); c.ellipse(0, 0, 26, 34, 0, 0, TAU); c.fill();
          for (let f = 0; f < 4; f++) { c.beginPath(); c.ellipse(-18 + f * 12, -34, 6, 26, (f - 1.5) * .15, 0, TAU); c.fill(); }
          c.restore();
        }
      }
      // 镜中陌生人：最后阶段变成玩家自己的轮廓
      if (u > .82) { const a = ease(seg(u, .82, .96)); glow(c, 640, 360, 260, '#ffe3b0', .3 * a); c.save(); c.globalAlpha = a; txt(c, '它第一次露出了困惑。', 640, 566, 'normal 22px ' + SERIF, 'rgba(240,230,212,.92)', 'center'); c.restore(); }
      c.restore();
      // 镜框高光
      c.strokeStyle = 'rgba(255,235,200,' + (.15 + .2 * Math.max(0, Math.sin(t * 2))) + ')'; c.lineWidth = 2; rrect(c, 462, 80, 356, 528, 30); c.stroke();
      // 主角背影左下
      c.save(); c.globalAlpha = .9; person(c, 300, 730, 380, '#0c141e'); c.restore();
      // 灰手从镜中伸向主角的影子
      if (u > .3 && u < .74) { const a = Math.sin(seg(u, .3, .74) * Math.PI); c.strokeStyle = 'rgba(10,10,14,' + (.7 * a) + ')'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(480, 330 + k * 40); c.quadraticCurveTo(380, 340 + k * 46 + Math.sin(t * 2 + k) * 12, 300 + k * 12, 400 + k * 40); c.stroke(); } }
    }
  };

  // ============================================================
  // 场景：1084 · 瞳屋 · 生日礼物
  // ============================================================
  const S_EYES = {
    title: '1084 · 瞳屋 · 生日礼物', kicker: 'G级隐藏任务 · 瞳屋', sub: '满墙的眼睛一只接一只闭上，像被安抚的孩子',
    dur: 5.6, cue: 'reunion',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#150a12'], [.6, '#26101b'], [1, '#0c070c']]); c.fillRect(0, 0, CW, CH);
      // 墙纸竖纹
      c.strokeStyle = 'rgba(255,180,200,.04)'; c.lineWidth = 22; for (let x = 30; x < CW; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, CH); c.stroke(); }
      // 暖光从鱼缸向外扩散
      const warm = ease(seg(u, .1, .82));
      glow(c, 430, 560, 180 + warm * 620, '#ffd08c', .28 + warm * .16);
      // 满墙的眼睛
      const cols = 7, rows = 4, total = cols * rows;
      for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
        const i = r * cols + col, x = 110 + col * 176 + (r % 2 ? 34 : 0), y = 100 + r * 108;
        // 避开中间女孩与鱼缸
        if (Math.abs(x - 640) < 110 && y > 420) continue;
        const closeAt = .16 + (i / total) * .56;
        const open = u < closeAt ? 1 - .12 * Math.sin(t * 1.6 + i) : Math.max(0, 1 - ease(seg(u, closeAt, closeAt + .075)));
        const look = open > .1 ? Math.sin(t * .8 + i * .7) * .5 : 0;
        // 眼窝阴影
        c.fillStyle = 'rgba(10,4,8,.4)'; c.beginPath(); c.ellipse(x, y, 58, 34, 0, 0, TAU); c.fill();
        eye(c, x, y, 48, 25, open, look, .25, i % 4 === 0 ? '#8d3c3c' : '#5d3030');
        // 前期流下的血泪
        if (u < closeAt && i % 3 === 0 && u > .04) { const k = seg(u, .04, closeAt); c.strokeStyle = 'rgba(150,30,36,' + (.62 * (1 - k)) + ')'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 14, y + 18); c.lineTo(x - 16, y + 20 + k * 72); c.stroke(); }
        // 闭合后的泪痕
        if (u >= closeAt + .06 && i % 3 === 0) { c.strokeStyle = 'rgba(150,30,36,.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 14, y + 14); c.lineTo(x - 15, y + 60); c.stroke(); }
      }
      // 鱼缸：两条金鱼
      const gx = 430, gy = 566;
      c.save(); c.translate(gx, gy);
      glow(c, 0, 0, 190, '#7fd0c0', .34 + warm * .2);
      c.fillStyle = 'rgba(150,215,225,.16)'; c.strokeStyle = 'rgba(200,240,245,.85)'; c.lineWidth = 5;
      c.beginPath(); c.arc(0, -8, 88, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = 'rgba(190,235,240,.3)'; c.fillRect(-88, -8, 176, 20);
      c.fillStyle = '#4b8f96'; c.beginPath(); c.ellipse(0, 78, 92, 14, 0, 0, TAU); c.fill();
      // 金鱼1
      c.save(); c.translate(-22 + Math.sin(t * 1.7) * 30, -20 + Math.sin(t * 2.3) * 10); c.fillStyle = '#ff9d3c'; c.beginPath(); c.ellipse(0, 0, 19, 10, .2, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-16, 0); c.lineTo(-34, -10 + Math.sin(t * 9) * 4); c.lineTo(-34, 10 + Math.sin(t * 9) * 4); c.closePath(); c.fill(); c.fillStyle = '#1a0f0a'; c.beginPath(); c.arc(11, -2, 2.4, 0, TAU); c.fill(); c.restore();
      // 金鱼2
      c.save(); c.translate(20 + Math.sin(t * 1.25 + 2) * 30, 6 + Math.cos(t * 1.9) * 11); c.fillStyle = '#ffb65a'; c.beginPath(); c.ellipse(0, 0, 16, 9, -.15, 0, TAU); c.fill(); c.beginPath(); c.moveTo(14, 0); c.lineTo(32, -8 + Math.sin(t * 8 + 1) * 4); c.lineTo(32, 8 + Math.sin(t * 8 + 1) * 4); c.closePath(); c.fill(); c.fillStyle = '#1a0f0a'; c.beginPath(); c.arc(-9, -2, 2.2, 0, TAU); c.fill(); c.restore();
      // 鱼缸高光
      c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, -8, 66, -2.4, -1.4); c.stroke();
      c.restore();
      // 应月的剪影
      c.save(); c.translate(660, 0);
      const calm = ease(seg(u, .72, .96));
      glow(c, 0, 470, 190, calm > .2 ? '#ffd6a8' : '#7f2a44', .2 + calm * .2);
      // 红裙
      c.fillStyle = '#6f1626'; c.beginPath(); c.moveTo(-74, 700); c.quadraticCurveTo(-40, 584, 0, 566); c.quadraticCurveTo(40, 584, 74, 700); c.closePath(); c.fill();
      // 头发
      c.fillStyle = '#0b0609'; c.beginPath(); c.arc(0, 500, 62, Math.PI, 0); c.lineTo(62, 570); c.quadraticCurveTo(0, 526, -62, 570); c.closePath(); c.fill();
      // 脸
      c.fillStyle = '#e2d3c6'; c.beginPath(); c.ellipse(0, 520, 44, 54, 0, 0, TAU); c.fill();
      if (calm < .82) {
        // 空洞黑眼
        c.fillStyle = '#070507'; c.beginPath(); c.ellipse(-17, 516, 10, 15, 0, 0, TAU); c.ellipse(17, 516, 10, 15, 0, 0, TAU); c.fill();
        if (calm > .05) { c.fillStyle = 'rgba(7,5,7,' + (1 - calm) + ')'; }
        c.strokeStyle = 'rgba(20,10,14,.7)'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 544, 9, .15, Math.PI - .15); c.stroke();
      }
      if (calm > .55) {
        c.globalAlpha = (calm - .55) / .45;
        // 安心的闭眼
        c.strokeStyle = '#2a1a20'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-28, 518); c.quadraticCurveTo(-17, 526, -6, 518); c.moveTo(6, 518); c.quadraticCurveTo(17, 526, 28, 518); c.stroke();
        c.fillStyle = 'rgba(225,120,130,.4)'; c.beginPath(); c.ellipse(-28, 536, 10, 5, 0, 0, TAU); c.ellipse(28, 536, 10, 5, 0, 0, TAU); c.fill();
        c.strokeStyle = '#8f3d4c'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 536, 9, .2, Math.PI - .2); c.stroke();
        c.globalAlpha = 1;
      }
      // 把鱼缸轻轻推向她
      if (u > .45) c.fillStyle = '#d8c8bc';
      c.restore();
      // 连接鱼缸与应月的暖光丝带
      if (u > .25) {
        c.save(); c.globalAlpha = .3 * warm;
        c.strokeStyle = '#ffd9a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(510, 560); c.quadraticCurveTo(580, 500 - warm * 20, 640, 556); c.stroke(); c.restore();
      }
      if (u > .78) { c.save(); c.globalAlpha = ease(seg(u, .78, .94)); txt(c, '“我的生日礼物……”', 640, 594, 'normal 28px ' + SERIF, 'rgba(250,230,208,.95)', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 场景：1091 · 楼长的记忆
  // ============================================================
  const S_WARDEN = {
    title: '1091 · 楼长的记忆', kicker: 'F级管理者任务 · 楼长', sub: '杀光这个房间里的鬼，救下所有的人——最后的鬼，是你自己',
    dur: 7.6, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0d0708'], [.55, '#190b0c'], [1, '#070405']]); c.fillRect(0, 0, CW, CH);
      // 飘浮血丝
      for (let i = 0; i < 14; i++) {
        const x = 80 + i * 86, sway = Math.sin(t * .8 + i) * 30;
        c.strokeStyle = 'rgba(150,28,34,' + (.08 + rn(i, 2) * .12) + ')'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + sway, 220, x + sway * .5, 620 + rn(i, 3) * 80); c.stroke();
      }
      // 左侧计数刻痕：45 → 逐渐增多
      const shown = Math.floor(45 * clamp01(u * 1.15));
      c.save(); c.translate(0, 0);
      for (let i = 0; i < shown; i++) {
        const col = Math.floor(i / 9), row = i % 9;
        c.strokeStyle = 'rgba(211,93,87,' + (.32 + .3 * (i % 5 === 0 ? 1 : 0)) + ')'; c.lineWidth = 2; c.lineCap = 'round';
        const bx = 40 + col * 30, by = 120 + row * 26;
        c.beginPath(); c.moveTo(bx, by + 14); c.lineTo(bx + 18, by); c.stroke();
      }
      c.restore();
      txt(c, '韩非 · 记住自己', 70, 470, 'normal 24px ' + SERIF, 'rgba(232,176,160,.8)');
      // 四幕记忆
      const p = u * 4; const idx = Math.min(3, Math.floor(p)); const local = p - idx; const fadeA = Math.min(1, local * 5) * Math.min(1, (1 - local) * 5 + (idx === 3 ? 1 : 0));
      c.save(); c.globalAlpha = idx === 3 ? 1 : fadeA;
      c.translate(640, 350);
      if (idx === 0) {
        // 第一幕：火盆扣头
        glow(c, 0, 80, 300, '#ff7a32', .4 + .08 * Math.sin(t * 10));
        c.fillStyle = '#1a0d0a'; c.beginPath(); c.ellipse(0, 160, 150, 42, 0, 0, TAU); c.fill();
        c.fillStyle = '#3a2016'; c.beginPath(); c.ellipse(0, 140, 130, 30, 0, 0, TAU); c.fill();
        for (let f = 0; f < 11; f++) {
          const fx = -90 + f * 18, h = 70 + rn(f, Math.floor(t * 12)) * 110, sway = Math.sin(t * 9 + f) * 8;
          c.fillStyle = f % 3 === 0 ? 'rgba(255,224,150,.85)' : (f % 3 === 1 ? 'rgba(255,130,50,.8)' : 'rgba(220,60,35,.7)');
          c.beginPath(); c.moveTo(fx - 14, 132); c.quadraticCurveTo(fx + sway, 132 - h * .6, fx + sway * 1.4, 132 - h); c.quadraticCurveTo(fx + 6 + sway, 132 - h * .45, fx + 16, 132); c.closePath(); c.fill();
        }
        for (let e = 0; e < 16; e++) { const k = (t * .5 + rn(e, 3)) % 1; c.fillStyle = 'rgba(255,170,80,' + (.8 * (1 - k)) + ')'; c.beginPath(); c.arc((rn(e, 4) - .5) * 220, 110 - k * 250, 2.5, 0, TAU); c.fill(); }
        // 门框上的头颅
        c.fillStyle = 'rgba(6,3,5,.82)'; c.beginPath(); c.ellipse(250, -180, 46, 58, 0, 0, TAU); c.fill();
        c.strokeStyle = '#4b2b24'; c.lineWidth = 8; c.beginPath(); c.moveTo(230, -236); c.lineTo(270, -236); c.stroke();
      } else if (idx === 1) {
        // 第二幕：围裙、钥匙、菜刀
        glow(c, 0, 0, 320, '#ffb266', .2 + .04 * Math.sin(t * 4));
        // 围裙
        c.fillStyle = '#4b3b34'; c.beginPath(); c.moveTo(-120, -160); c.lineTo(-60, -190); c.lineTo(-40, -60); c.lineTo(-86, 180); c.lineTo(150, 160); c.lineTo(120, -70); c.lineTo(60, -190); c.lineTo(120, -160); c.lineTo(80, 0); c.lineTo(-80, 0); c.closePath(); c.fill();
        c.fillStyle = '#5c4a40'; c.fillRect(-40, 0, 160, 160);
        // 摆动钥匙
        const ang = Math.sin(t * 2.2) * .35;
        c.save(); c.translate(34, 10); c.rotate(ang);
        c.strokeStyle = '#d9c07a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke();
        c.fillStyle = '#d9c07a'; c.fillRect(-4, 12, 8, 56); c.fillRect(4, 50, 16, 7); c.fillRect(4, 62, 11, 7); c.restore();
        // 菜刀
        c.save(); c.translate(-10, -36); c.rotate(-.3 + Math.sin(t * 3) * .06);
        c.fillStyle = '#2b2b2e'; c.fillRect(-8, 0, 16, 80); c.fillStyle = '#dfe4e4'; c.beginPath(); c.moveTo(-12, 80); c.lineTo(12, 80); c.lineTo(44, 196); c.lineTo(-8, 210); c.closePath(); c.fill(); c.restore();
        // 溅上的血
        for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(150,26,30,.55)'; c.beginPath(); c.arc((rn(i, 2) - .5) * 320, (rn(i, 3) - .5) * 260, 3 + rn(i, 4) * 8, 0, TAU); c.fill(); }
      } else if (idx === 2) {
        // 第三幕：床下的孩子
        glow(c, 0, 60, 280, '#7a3a48', .24);
        c.fillStyle = '#2c1f20'; c.fillRect(-230, -10, 460, 26); c.fillRect(-240, 16, 20, 180); c.fillRect(220, 16, 20, 180);
        c.fillStyle = '#4d3a3a'; c.fillRect(-218, -66, 436, 56); c.fillStyle = '#6a5650'; c.beginPath(); c.ellipse(-110, -86, 80, 30, 0, 0, TAU); c.fill();
        // 床底的黑暗
        c.fillStyle = 'rgba(3,2,4,.96)'; c.fillRect(-210, 18, 420, 96);
        const tr = Math.sin(t * 34) * 2.2;
        c.save(); c.translate(tr, 0);
        eye(c, -40, 68, 22, 12, 1, .4, 0, '#7d2228'); eye(c, 22, 68, 22, 12, 1, .4, 0, '#7d2228');
        c.restore();
        // 玩具堆里的假孩子
        c.fillStyle = '#1a1418'; c.beginPath(); c.arc(160, -100, 36, 0, TAU); c.ellipse(160, -30, 52, 60, 0, 0, TAU); c.fill();
        c.fillStyle = '#b9b2a2'; c.beginPath(); c.arc(146, -104, 4, 0, TAU); c.arc(174, -104, 4, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(200,190,180,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(160, -88, 14, .2, Math.PI - .2); c.stroke();
      } else {
        // 第四幕：最后的鬼，是你自己
        glow(c, 0, 40, 320, '#c7433f', .22 + .06 * Math.sin(t * 3));
        // 镜子
        c.fillStyle = '#2f241d'; rrect(c, 60, -210, 230, 380, 26); c.fill();
        c.fillStyle = '#172532'; rrect(c, 76, -194, 198, 348, 18); c.fill();
        // 镜中：无脸、胸口嵌黑盒的身影
        c.save(); c.globalAlpha = .9;
        person(c, 175, 130, 300, '#0b0f15');
        c.fillStyle = '#0b0f15'; c.beginPath(); c.ellipse(175, -152, 88, 60, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(180,200,210,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(175, -24, 24, 0, TAU); c.stroke();
        c.fillStyle = '#05070a'; c.fillRect(162, -34, 26, 22);
        c.restore();
        // 主角举起刀，刀尖转向自己
        c.save(); c.translate(-140, 0);
        person(c, 0, 190, 400, '#1b2836');
        c.save(); c.translate(40, -80); c.rotate(lerp(-.9, 2.5, ease(local)));
        c.fillStyle = '#2a2a2e'; c.fillRect(-7, 0, 14, 70); c.fillStyle = '#e3e8e8'; c.beginPath(); c.moveTo(-11, 70); c.lineTo(11, 70); c.lineTo(20, 236); c.lineTo(-6, 250); c.closePath(); c.fill(); c.restore();
        c.restore();
        // 刀尖转向的一瞬
        if (local > .7) { const f = Math.sin(seg(local, .7, 1) * Math.PI); c.fillStyle = 'rgba(255,230,210,' + (f * .22) + ')'; c.fillRect(-640, -350, 1280, 720); }
      }
      c.restore();
      // 血丝被一根根斩断
      if (u > .7) for (let i = 0; i < 6; i++) {
        const k = seg(u, .7 + i * .04, .8 + i * .04); if (k <= 0) continue;
        c.strokeStyle = 'rgba(200,52,50,' + (.6 * (1 - k)) + ')'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(120 + i * 190, lerp(0, 260, k)); c.lineTo(100 + i * 190 + k * 46, lerp(120, 520, k)); c.stroke();
      }
      if (u > .86) { c.save(); c.globalAlpha = ease(seg(u, .86, .98)); txt(c, '“你还记得自己叫什么吗？”  “韩非。”', 640, 594, 'normal 28px ' + SERIF, 'rgba(243,224,202,.95)', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 场景：1044 · 最深处卧室 · 合魂（家人）
  // ============================================================
  const S_REUNION = {
    title: '1044 · 最深处卧室 · 家人', kicker: 'F级血色任务 · 人体拼图', sub: '“这是我的家人。我唯一的家人。”',
    dur: 7.8, cue: 'reunion',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#07060c'], [.55, '#120a12'], [1, '#08050a']]); c.fillRect(0, 0, CW, CH);
      const colors = ['#dfb573', '#7fd0c0', '#e6a0b8', '#d35d57', '#a58be0', '#ffd27d', '#d8d0be'];
      const names = ['魏有福', '阿美', '崔天赐', '崔彩依', '肖晴', '张灵梵', '谷烨'];
      const merge = ease(seg(u, .02, .3));
      const breakUp = ease(seg(u, .62, .82));
      // 七人重生后的暖光
      if (u > .58) { glow(c, 640, 300, 380 + breakUp * 380, '#ffcf8f', (u - .58) * .8); }
      // 七块拼图 / 七位家人
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU - Math.PI / 2 + t * (u < .3 ? .5 : .05);
        const orbit = u < .3 ? lerp(300, 30, merge) : (u < .62 ? 40 + Math.sin(t * 2 + i) * 10 : 40 + breakUp * 120);
        // 合并前是旋转的碎片；合并后成为站在地上的七个人
        if (u < .62) {
          const x = 640 + Math.cos(a) * orbit, y = 330 + Math.sin(a) * orbit * .55 + (1 - merge) * 40;
          c.save(); c.translate(x, y); c.rotate(t * 2 + i); glow(c, 0, 0, 38, colors[i], .5);
          c.fillStyle = colors[i]; c.beginPath(); c.moveTo(0, -16); c.lineTo(13, 0); c.lineTo(0, 16); c.lineTo(-13, 0); c.closePath(); c.fill(); c.restore();
        }
        if (u > .58) {
          const k = ease(seg(u, .58 + i * .02, .8 + i * .02));
          const px = 250 + i * 130, ph = [300, 275, 240, 260, 290, 270, 305][i];
          c.save(); c.globalAlpha = k;
          glow(c, px, 560, 120, colors[i], .14);
          person(c, px, 640 - (1 - k) * 40, ph, ['#3b4d63', '#7a3a4b', '#4c5a3e', '#5d3a63', '#6a5340', '#3e5660', '#5a4d70'][i], { eyes: '#f0e2c4' });
          // 名字
          c.globalAlpha = k * ease(seg(u, .68 + i * .02, .84 + i * .02));
          txt(c, names[i], px, 640 - (1 - k) * 40 - ph - 16, 'normal 24px ' + SERIF, 'rgba(248,226,190,.95)', 'center');
          c.restore();
        }
      }
      // 中央怪物：由七人合成的黑色肉团
      const mA = (u < .62 ? 1 : 1 - breakUp);
      if (mA > .01 && u > .14) {
        const grow = ease(seg(u, .14, .34));
        c.save(); c.globalAlpha = mA;
        c.fillStyle = 'rgba(6,4,9,.94)';
        c.beginPath(); c.ellipse(640, 380, 120 + grow * 60, 150 + grow * 40, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(540, 350 + Math.sin(t * 1.4) * 6, 70, 84, .5, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(742, 356 + Math.cos(t * 1.2) * 6, 70, 84, -.5, 0, TAU); c.fill();
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * TAU + Math.sin(t * 1.1 + k) * .18; c.strokeStyle = 'rgba(7,5,10,.9)'; c.lineWidth = 4;
          c.beginPath(); c.moveTo(640 + Math.cos(a) * 80, 380 + Math.sin(a) * 100); c.quadraticCurveTo(640 + Math.cos(a + .5) * 150, 380 + Math.sin(a + .5) * 200, 640 + Math.cos(a + .15) * (210 + grow * 60), 380 + Math.sin(a + .15) * (220 + grow * 30)); c.stroke();
        }
        // 怪物心口干净的女孩
        glow(c, 640, 340, 120, '#ffe6d0', .24);
        c.fillStyle = '#e2e8e6'; c.beginPath(); c.ellipse(640, 340, 34, 44, 0, 0, TAU); c.fill();
        c.fillStyle = '#131820'; c.beginPath(); c.arc(627, 336, 5, 0, TAU); c.arc(653, 336, 5, 0, TAU); c.fill();
        c.restore();
      }
      // 小八：先被黑线吊在半空，随后赤脚走向怪物并拥抱
      const walk = ease(seg(u, .32, .52)); const hug = ease(seg(u, .46, .58));
      let gx, gy;
      if (u < .32) { gx = 640; gy = 326 + Math.sin(t * 1.6) * 8; }
      else { gx = lerp(640, 640, walk); gy = lerp(326, 420, walk); }
      if (u < .62) {
        glow(c, gx, gy, 90, '#ffe9d0', .28);
        c.save(); c.globalAlpha = 1 - breakUp * .4;
        // 红裙小女孩
        c.fillStyle = '#d9e0de'; c.beginPath(); c.arc(gx, gy - 30, 20, 0, TAU); c.fill();
        c.fillStyle = '#5e1a26'; c.beginPath(); c.moveTo(gx - 8, gy - 14); c.lineTo(gx + 8, gy - 14); c.lineTo(gx + 24 + hug * 10, gy + 48); c.lineTo(gx - 24 - hug * 10, gy + 48); c.closePath(); c.fill();
        // 张开的手臂
        c.strokeStyle = '#e2d3c6'; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gx - 8, gy - 8); c.lineTo(gx - 18 - hug * 46, gy - 12 + hug * 14); c.moveTo(gx + 8, gy - 8); c.lineTo(gx + 18 + hug * 46, gy - 12 + hug * 14); c.stroke();
        c.fillStyle = '#1a1218'; c.beginPath(); c.arc(gx - 7, gy - 31, 2.4, 0, TAU); c.arc(gx + 7, gy - 31, 2.4, 0, TAU); c.fill();
        c.restore();
      }
      // 拥抱的暖光爆开
      if (u > .5 && u < .72) {
        const k = seg(u, .5, .7); const fl = Math.sin(k * Math.PI);
        glow(c, 640, 400, 460, '#fff0d0', fl * .6);
        for (let r = 0; r < 3; r++) { c.strokeStyle = 'rgba(255,225,170,' + (.55 - r * .14) * fl + ')'; c.lineWidth = 6 - r * 1.5; c.beginPath(); c.ellipse(640, 400, 80 + k * (300 + r * 100), 60 + k * (220 + r * 70), 0, 0, TAU); c.stroke(); }
      }
      // 黑线寸寸断裂
      if (u > .58 && u < .9) {
        for (let k = 0; k < 10; k++) {
          const kk = seg(u, .58 + k * .012, .7 + k * .012); if (kk <= 0 || kk >= 1) continue;
          const a = k / 10 * TAU + .3; const r1 = 90 + kk * 240, r2 = 130 + kk * 300;
          c.strokeStyle = 'rgba(255,240,210,' + (.8 * (1 - kk)) + ')'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(640 + Math.cos(a) * (r1 + 30), 390 + Math.sin(a) * (r1 + 20)); c.lineTo(640 + Math.cos(a) * r2, 390 + Math.sin(a) * r2 * .7); c.stroke();
        }
      }
      // 飘升的暖色光点
      if (u > .6) for (let e = 0; e < 26; e++) {
        const k = (t * .22 + rn(e, 4)) % 1, x = 160 + rn(e, 2) * 960 + Math.sin(t * 1.3 + e) * 24, y = 660 - k * 560;
        c.fillStyle = 'rgba(255,214,160,' + (.7 * (1 - k)) + ')'; c.beginPath(); c.arc(x, y, 1.6 + rn(e, 3) * 2.6, 0, TAU); c.fill();
      }
      // 结尾字幕
      if (u > .82) { c.save(); c.globalAlpha = ease(seg(u, .82, .95)); c.fillStyle = 'rgba(4,3,6,.5)'; c.fillRect(0, 528, CW, 100); txt(c, '“谢谢。”', 640, 598, 'normal 44px ' + SERIF, '#f8e6c8', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 场景：试镜成功
  // ============================================================
  const S_AUDITION = {
    title: '北街15号院 · 试镜', kicker: '《恶之花》片场 · 第二受害人魏有福', sub: '别演鬼。鬼人人都怕——我要你演一个人。',
    dur: 4.2, cue: 'stab',
    draw(c, u, t) {
      c.fillStyle = '#07090d'; c.fillRect(0, 0, CW, CH);
      glow(c, 640, 300, 520, '#2b3442', .5 + .05 * Math.sin(t * 2));
      // 顶部灯架
      c.fillStyle = '#11151b'; c.fillRect(0, 0, CW, 60);
      for (let i = 0; i < 5; i++) { c.fillStyle = '#1c222a'; c.fillRect(180 + i * 220, 40, 60, 34); }
      // 聚光灯光锥
      const sway = Math.sin(t * 1.2) * 40;
      const beam = c.createLinearGradient(640, 60, 640 + sway, 640); beam.addColorStop(0, 'rgba(255,236,200,.30)'); beam.addColorStop(1, 'rgba(255,236,200,.02)');
      c.fillStyle = beam; c.beginPath(); c.moveTo(430, 60); c.lineTo(850, 60); c.lineTo(850 + sway, 640); c.lineTo(430 + sway, 640); c.closePath(); c.fill();
      // 光圈地面
      c.fillStyle = 'rgba(255,232,190,.12)'; c.beginPath(); c.ellipse(640 + sway * .4, 640, 260, 40, 0, 0, TAU); c.fill();
      // 主角在灯光下表演：手指慢慢收紧、瞳孔收缩
      const tense = ease(seg(u, .12, .5));
      c.save(); c.translate(640 + sway * .3, 0);
      glow(c, 0, 380, 240, '#ffe0b0', .18);
      person(c, 0, 650, 400, '#1f3247', { eyes: '#f2e9d8', armSwing: tense * 2.4 });
      // 手中的公文包
      c.fillStyle = '#221a15'; rrect(c, 60, 490 - tense * 10, 70, 54, 6); c.fill(); c.strokeStyle = '#6a543c'; c.lineWidth = 3; c.stroke();
      // 手里的剧本
      c.fillStyle = '#e8dfca'; c.save(); c.translate(-110, 468); c.rotate(-.3); c.fillRect(0, 0, 44, 60); c.restore();
      // 额头汗珠
      c.fillStyle = 'rgba(190,225,235,.75)'; c.beginPath(); c.arc(-14, 270 + ((t * 26) % 22), 2.6, 0, TAU); c.fill();
      c.restore();
      // 摄影机
      c.fillStyle = '#0b0d11'; rrect(c, 950, 250, 120, 82, 8); c.fill(); c.beginPath(); c.arc(920, 292, 46, 0, TAU); c.fill();
      c.fillStyle = '#1a2028'; c.beginPath(); c.arc(920, 292, 28, 0, TAU); c.fill(); c.fillStyle = 'rgba(160,220,235,.45)'; c.beginPath(); c.arc(920, 292, 12, 0, TAU); c.fill();
      c.fillRect(1000, 332, 16, 220); c.beginPath(); c.moveTo(980, 552); c.lineTo(1040, 552); c.moveTo(1010, 552); c.lineTo(950, 640); c.lineTo(1070, 640); c.closePath(); c.fill();
      // 场记板
      c.save(); c.translate(190, 290); c.rotate(Math.sin(t * 5) * .06 * (u < .16 ? 1 : .2));
      c.fillStyle = '#101216'; c.fillRect(0, 0, 150, 92); c.fillStyle = '#d7d1c2'; c.fillRect(10, 12, 130, 12);
      c.fillStyle = '#e2d9c6'; c.fillRect(0, -26, 150, 26); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#101216' : '#e2d9c6'; c.beginPath(); c.moveTo(i * 30, -26); c.lineTo(i * 30 + 15, -26); c.lineTo(i * 30 + 30, 0); c.lineTo(i * 30 + 15, 0); c.closePath(); c.fill(); }
      c.restore(); txt(c, 'ACTION', 265, 352, '700 22px ' + SANS, '#e9e0ce', 'center');
      // 导演席剪影
      person(c, 200, 650, 310, '#080b10', { eyes: '#c8b58c' });
      if (u > .72) { c.save(); c.globalAlpha = ease(seg(u, .72, .88)); c.fillStyle = 'rgba(4,6,10,.55)'; c.fillRect(0, 528, CW, 100); txt(c, '“好。就你了。魏有福，你演。”', 640, 596, 'normal 34px ' + SERIF, '#f3e3c8', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 场景：现实收网 · 双生花
  // ============================================================
  const S_RAID = {
    title: '现实 · 收网 · 双生花', kicker: '幸福路派出所 · 厉雪', sub: '孟长寿、孟长喜、孟长安被控制；“伊甸之屋”重见天日。蝴蝶仍未落网。',
    dur: 4.8, cue: 'stab',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#081120'], [.6, '#0d1b2e'], [1, '#050a12']]); c.fillRect(0, 0, CW, CH);
      // 夜城剪影
      for (let i = 0; i < 14; i++) { const h = 110 + rn(i, 3) * 200, x = i * 100 - 20, w = 88; c.fillStyle = '#0b1420'; c.fillRect(x, CH - h - 80, w, h + 80); for (let k = 0; k < 8; k++) { if (rn(i * 5 + k, 4) > .55) { c.fillStyle = 'rgba(240,200,130,' + (.18 + rn(i + k, 6) * .25) + ')'; c.fillRect(x + 14 + (k % 3) * 24, CH - h - 60 + Math.floor(k / 3) * 34, 10, 16); } } }
      // 警灯闪烁
      const ph = Math.sin(t * 7);
      glow(c, 260, 330, 520, ph > 0 ? '#3f7fe0' : '#e04545', .25 * Math.abs(ph) + .1);
      glow(c, 1020, 330, 520, ph > 0 ? '#e04545' : '#3f7fe0', .25 * Math.abs(ph) + .1);
      // 三名被控制的人
      const walk = ease(seg(u, .08, .55));
      [[420, 1.05, '长寿'], [640, 1, '长喜'], [860, 1.04, '长安']].forEach((p, i) => {
        c.save(); c.translate(0, 0); c.globalAlpha = .94;
        // 手铐
        person(c, p[0] - walk * 40, 640, 310 * p[1], '#0a111b', { legSwing: t * 10, armSwing: -.6, eyes: '#b9c4c8' });
        c.strokeStyle = 'rgba(160,190,210,.55)'; c.lineWidth = 4; c.beginPath(); c.arc(p[0] - walk * 40 - 50, 512, 15, 0, TAU); c.arc(p[0] - walk * 40 + 50, 512, 15, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(150,175,195,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0] - walk * 40 - 40, 512); c.lineTo(p[0] - walk * 40 - 10, 512); c.stroke();
        c.restore();
      });
      // 蝴蝶：还没有落网
      const bx = 980 - u * 180 + Math.sin(t * 2) * 30, by = 170 - u * 70 + Math.sin(t * 3) * 16;
      c.save(); c.translate(bx, by); c.scale(.9 + Math.sin(t * 14) * .08, 1);
      c.fillStyle = 'rgba(226,70,66,.82)'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-52, -58, -86, -14, -10, 12); c.bezierCurveTo(-54, 46, -16, 72, 0, 16); c.bezierCurveTo(16, 72, 54, 46, 10, 12); c.bezierCurveTo(86, -14, 52, -58, 0, 0); c.fill();
      c.restore(); glow(c, bx, by, 80, '#e24642', .25);
      // 海报《双生花》
      const pa = ease(seg(u, .3, .55));
      if (pa > 0) {
        c.save(); c.globalAlpha = pa; c.translate(980, 470 - (1 - pa) * 30);
        c.fillStyle = '#0c0d12'; rrect(c, -128, -170, 256, 330, 6); c.fill(); c.strokeStyle = 'rgba(223,181,115,.6)'; c.lineWidth = 3; c.stroke();
        const sp = c.createRadialGradient(0, -40, 0, 0, -40, 170); sp.addColorStop(0, 'rgba(223,181,115,.35)'); sp.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sp; c.fillRect(-128, -170, 256, 190);
        // 背靠背的两人剪影
        person(c, -36, 34, 150, '#8f2f36', { eyes: '#f1d8b0' }); person(c, 36, 34, 150, '#283b52', { eyes: '#f1d8b0' });
        txt(c, '双生花', 0, 118, 'normal 40px ' + SERIF, '#f0dfc0', 'center');
        txt(c, '一人 · 两世', 0, 146, 'normal 16px ' + SANS, 'rgba(220,200,170,.7)', 'center');
        c.restore();
      }
      if (u > .78) { c.save(); c.globalAlpha = ease(seg(u, .78, .92)); txt(c, '“你是第一个让我觉得，演员也能救人的人。”', 640, 592, 'normal 26px ' + SERIF, 'rgba(230,236,240,.95)', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 三个结局的动画
  // ============================================================
  const S_ENDING_FRONT = {
    title: '结局 01 · 醒来的演员', kicker: 'ENDING 01 · 正面', sub: '你找到了离开的路。可 1044 的七个人，还在等一个再没回来的人。',
    dur: 5.6, cue: 'mirror',
    draw(c, u, t) {
      // 清晨的门与光
      c.fillStyle = vGrad(c, 0, CH, [[0, '#1c2b40'], [.55, '#7f8fa0'], [1, '#e8c79c']]); c.fillRect(0, 0, CW, CH);
      glow(c, 640, 360, 520, '#ffe6b8', .55 + .05 * Math.sin(t * 2));
      // 门
      c.fillStyle = '#fff2d0'; c.beginPath(); c.moveTo(500, 640); c.lineTo(500, 200); c.quadraticCurveTo(640, 70, 780, 200); c.lineTo(780, 640); c.closePath(); c.fill();
      // 走远的背影
      const k = ease(seg(u, .08, .62));
      person(c, lerp(640, 640, k), lerp(690, 610, k), lerp(330, 230, k), '#1e2c3c', { legSwing: t * 4 });
      // 街道两侧
      c.fillStyle = '#101823'; c.beginPath(); c.moveTo(0, 0); c.lineTo(430, 0); c.lineTo(500, 200); c.lineTo(500, 640); c.lineTo(0, 720); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(CW, 0); c.lineTo(850, 0); c.lineTo(780, 200); c.lineTo(780, 640); c.lineTo(CW, 720); c.closePath(); c.fill();
      // 镜头拉远：门后 1044 的七道剪影与电视
      if (u > .6) {
        const a = ease(seg(u, .6, .8)); c.fillStyle = 'rgba(4,5,9,' + (a * .82) + ')'; c.fillRect(0, 0, CW, CH);
        c.save(); c.globalAlpha = a;
        glow(c, 640, 520, 220, '#6fc4dd', .3 + .04 * Math.sin(t * 6));
        c.fillStyle = '#0d1a22'; rrect(c, 560, 470, 160, 110, 8); c.fill(); c.fillStyle = '#58a9c4'; c.fillRect(572, 482, 136, 82);
        for (let i = 0; i < 7; i++) person(c, 420 + i * 74, 640, 150 + (i % 3) * 14, '#070b11', { eyes: 'rgba(140,200,215,.55)' });
        txt(c, '……可你忘了一件事。', 640, 420, 'normal 30px ' + SERIF, 'rgba(232,220,202,.92)', 'center');
        c.restore();
      }
    }
  };
  const S_ENDING_BACK = {
    title: '结局 02 · 第四十六次', kicker: 'ENDING 02 · 反面', sub: '你打开了反面的盖子。毁灭不是通关。',
    dur: 5.4, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0d0608'], [.6, '#1c0a0d'], [1, '#050304']]); c.fillRect(0, 0, CW, CH);
      const col = ease(seg(u, .04, .8));
      // 剥落的墙皮/楼板碎片向上方塌陷
      for (let i = 0; i < 46; i++) {
        const x = rn(i, 2) * CW, y = rn(i, 3) * CH, k = clamp01(col * (1 + rn(i, 4) * .4) - rn(i, 5) * .3);
        const yy = y - k * k * 360 + Math.sin(t * 2 + i) * 10;
        c.save(); c.translate(x, yy); c.rotate(k * (rn(i, 6) - .5) * 8); c.globalAlpha = (1 - k * .55);
        c.fillStyle = i % 4 === 0 ? '#6b2a2c' : (i % 4 === 1 ? '#3d3430' : (i % 4 === 2 ? '#221c1d' : '#7a5f45'));
        c.fillRect(-9 - rn(i, 7) * 12, -5, 18 + rn(i, 8) * 24, 10 + rn(i, 9) * 8); c.restore();
      }
      // 等身镜与没有脸的身影
      const ma = ease(seg(u, .25, .6));
      c.save(); c.globalAlpha = ma;
      c.fillStyle = '#2a221c'; rrect(c, 470, 90, 340, 540, 30); c.fill(); c.strokeStyle = '#7c684e'; c.lineWidth = 8; c.stroke();
      c.fillStyle = '#0f1a26'; rrect(c, 488, 108, 304, 504, 20); c.fill();
      glow(c, 640, 360, 250, '#53708a', .22);
      // 无脸人形与胸口黑盒
      c.save(); c.globalAlpha = .92;
      person(c, 640, 610, 380, '#0a0e15');
      c.fillStyle = '#0a0e15'; c.beginPath(); c.ellipse(640, 250, 48, 62, 0, 0, TAU); c.fill();
      glow(c, 640, 388, 70, '#d35d57', .35 + .08 * Math.sin(t * 4));
      c.fillStyle = '#04060a'; rrect(c, 612, 362, 56, 50, 4); c.fill(); c.strokeStyle = 'rgba(211,93,87,.65)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = '#cfd7da'; c.lineWidth = 5; c.lineCap = 'round';
      const raise = ease(seg(u, .72, .95)); c.beginPath(); c.moveTo(680, 420); c.lineTo(lerp(720, 690, raise), lerp(470, 290, raise)); c.stroke();
      c.restore(); c.restore();
      // 循环的第四十五/四十六次计数
      if (u > .7) { c.save(); c.globalAlpha = ease(seg(u, .7, .88)); txt(c, '第 ' + (45 + Math.min(1, Math.round(seg(u, .78, .86)))) + ' 次', 640, 592, 'normal 32px ' + SERIF, 'rgba(226,150,140,.9)', 'center'); c.restore(); }
    }
  };
  const S_ENDING_BOTH = {
    title: 'TRUE ENDING · 这个世界的家人', kicker: 'TRUE ENDING · 两面皆开', sub: '“韩非，回来吃饭了。”  “来了。”',
    dur: 6.6, cue: 'reunion',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#120c10'], [.55, '#2a1814'], [1, '#0b0708']]); c.fillRect(0, 0, CW, CH);
      glow(c, 640, 430, 520, '#ffbf78', .34 + .04 * Math.sin(t * 1.7));
      // 客厅暖灯与电视
      c.fillStyle = '#3c2a20'; rrect(c, 80, 430, 190, 130, 8); c.fill(); c.fillStyle = '#ffd79a'; c.fillRect(94, 444, 162, 102);
      const tvF = .65 + .2 * Math.sin(t * 5.2) + .08 * Math.sin(t * 11.7); c.fillStyle = 'rgba(70,50,35,' + (tvF * .3) + ')'; c.fillRect(94, 444, 162, 102);
      c.fillStyle = '#1a1310'; c.fillRect(70, 560, 210, 26);
      // 圆桌与升腾的热气
      c.fillStyle = '#4a2f22'; c.beginPath(); c.ellipse(640, 470, 250, 70, 0, 0, TAU); c.fill();
      c.fillStyle = '#5d3c2a'; c.beginPath(); c.ellipse(640, 454, 240, 62, 0, 0, TAU); c.fill();
      c.fillStyle = '#3a241a'; c.fillRect(612, 470, 56, 180);
      for (let i = 0; i < 6; i++) {
        const x = 500 + i * 56, y = 442;
        c.fillStyle = '#d8cfc0'; c.beginPath(); c.ellipse(x, y, 24, 9, 0, 0, TAU); c.fill();
        c.fillStyle = '#a1532e'; c.beginPath(); c.ellipse(x, y - 2, 14, 5, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(240,228,208,.18)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y - 8); c.bezierCurveTo(x + Math.sin(t * 1.6 + i) * 12, y - 40, x - Math.sin(t * 1.3 + i) * 10, y - 70, x + Math.sin(t + i) * 8, y - 100); c.stroke();
      }
      // 九个座位：八个家人 + 韩非
      const names = ['魏有福', '阿美', '崔天赐', '崔彩依', '肖晴', '张灵梵', '谷烨', '小八', '韩非'];
      for (let i = 0; i < 9; i++) {
        const rowBack = i < 5; const n = rowBack ? 5 : 4; const idx = rowBack ? i : i - 5;
        const x = rowBack ? 420 + idx * 110 : 475 + idx * 110; const footY = rowBack ? 440 : 540; const h = rowBack ? 220 : 270;
        c.save(); c.globalAlpha = .96;
        person(c, x, footY, h + Math.sin(t * 1.5 + i) * 3, rowBack ? ['#4d3a3b', '#5d3c49', '#3f4b58', '#56474f', '#434633'][i] : ['#53465a', '#3c5660', '#6d3b3b', '#2a3d55'][i], { eyes: '#f2dfbc' });
        c.globalAlpha = .85; c.font = 'normal 20px ' + SERIF; c.fillStyle = i === 8 ? '#ffe2ae' : 'rgba(236,220,196,.8)'; c.textAlign = 'center';
        c.fillText(names[i], x, footY + 26); c.restore();
      }
      // 暖色光点/纸屑
      for (let e = 0; e < 34; e++) {
        const k = (t * .16 + rn(e, 5)) % 1, x = rn(e, 2) * CW + Math.sin(t * 1.1 + e) * 26, y = 680 - k * 620;
        c.fillStyle = 'rgba(255,214,160,' + (.6 * (1 - k)) + ')'; c.beginPath(); c.arc(x, y, 1.4 + rn(e, 3) * 2.4, 0, TAU); c.fill();
      }
      // 黑盒轻轻合上放在桌角
      c.save(); c.translate(880, 430); c.rotate(-.12); c.fillStyle = '#0b0a0d'; rrect(c, -30, -20, 60, 40, 5); c.fill(); c.strokeStyle = 'rgba(223,181,115,.65)'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(0, -20); c.lineTo(0, 20); c.stroke(); c.restore();
      if (u > .78) { c.save(); c.globalAlpha = ease(seg(u, .78, .94)); c.fillStyle = 'rgba(6,4,6,.5)'; c.fillRect(0, 544, CW, 84); txt(c, '“我现在，也算是有家人了吗？”', 640, 598, 'normal 32px ' + SERIF, '#f8e3c3', 'center'); c.restore(); }
    }
  };

  // ============================================================
  // 危险临场事件：死亡/暴动过场（违反规则的真实代价）
  // ============================================================
  const S_TVRIOT = {
    title: '44 台 · 诡异暴动', kicker: '规则破坏 · 你离开了沙发', sub: '“韩非……说好了要一起看完的。”',
    dur: 5.2, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0b0508'], [.55, '#170a0d'], [1, '#060305']]); c.fillRect(0, 0, CW, CH);
      const rush = ease(seg(u, .42, .82)); // 爬出并扑过来
      const shake = Math.sin(t * 80) * (1.5 + rush * 7);
      c.save(); c.translate(shake, Math.sin(t * 67) * (1 + rush * 4));
      glow(c, 640, 320, 560, '#7f151d', .28 + rush * .34);
      // 电视柜与机身
      c.fillStyle = '#161016'; rrect(c, 350, 498 - rush * 30, 580, 86, 10); c.fill();
      const tvS = 1 + rush * .32;
      c.save(); c.translate(640, 300); c.scale(tvS, tvS); c.translate(-640, -300);
      c.fillStyle = '#100e13'; rrect(c, 420, 128, 440, 372, 24); c.fill(); c.strokeStyle = '#392a2d'; c.lineWidth = 8; c.stroke();
      // 屏幕（血红雪花 + 扭曲的脸）
      c.save(); rrect(c, 452, 160, 376, 300, 14); c.clip();
      const flick = .55 + .45 * Math.sin(t * 23);
      c.fillStyle = vGrad(c, 160, 460, [[0, '#4c0f16'], [.5, '#1c060c'], [1, '#060206']]); c.fillRect(452, 160, 376, 300);
      const fr = Math.floor(t * 24);
      for (let i = 0; i < 130; i++) { const rx = 452 + rn(i, fr) * 376, ry = 160 + rn(i + 31, fr) * 300; c.fillStyle = 'rgba(255,' + Math.floor(120 + rn(i, 3) * 100) + ',' + Math.floor(90 + rn(i + 9, fr) * 80) + ',' + (.04 + rn(i + 5, fr) * .16) + ')'; c.fillRect(rx, ry, 2 + rn(i + 2, 1) * 16, 2); }
      c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 160; y < 460; y += 4) c.fillRect(452, y, 376, 1.6);
      // 雪花里的黑手群
      for (let k = 0; k < 5; k++) { const a = k * .7 + Math.sin(t * 3 + k) * .2; c.fillStyle = 'rgba(6,3,6,' + (.45 + .25 * Math.sin(t * 5 + k)) + ')'; c.beginPath(); c.ellipse(640 + Math.cos(a) * 110, 310 + Math.sin(a) * 100, 30, 46, a, 0, TAU); c.fill(); }
      c.restore(); c.restore();
      // 从屏幕里爬出来的怨灵：上半身先挤出玻璃，再整个扑向镜头
      const out = ease(seg(u, .06, .46));
      if (out > 0) {
        const gx = 640 + Math.sin(t * 13) * 6 * out, gy = lerp(330, 410, out) + rush * 70;
        const gs = lerp(.5, 1.05, out) + rush * 1.15;
        c.save(); c.translate(gx, gy); c.scale(gs, gs);
        // 触须/黑线
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + Math.sin(t * 5 + k) * .22; c.strokeStyle = 'rgba(4,2,5,.9)'; c.lineWidth = 5 - (k % 3); c.beginPath(); c.moveTo(Math.cos(a) * 34, Math.sin(a) * 46); c.quadraticCurveTo(Math.cos(a + .5) * (110 + rush * 70), Math.sin(a + .5) * (120 + rush * 60), Math.cos(a + .1) * (170 + rush * 180 + Math.sin(t * 7 + k) * 26), Math.sin(a + .1) * (180 + rush * 190 + Math.cos(t * 6 + k) * 24)); c.stroke(); }
        // 身体黑袍
        c.fillStyle = '#050307'; c.beginPath(); c.moveTo(-56, 20); c.quadraticCurveTo(-92, 150, -108, 260); c.lineTo(108, 260); c.quadraticCurveTo(92, 150, 56, 20); c.closePath(); c.fill();
        // 拉长的双臂
        c.strokeStyle = '#050307'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(-52, 46); c.quadraticCurveTo(-150 - rush * 60, 80 + Math.sin(t * 8) * 20, -190 - rush * 90, 190 + rush * 60); c.moveTo(52, 46); c.quadraticCurveTo(150 + rush * 60, 80 + Math.sin(t * 8 + 2) * 20, 190 + rush * 90, 190 + rush * 60); c.stroke();
        // 苍白的长手指
        c.fillStyle = '#d9d0c2'; const reach = ease(seg(u, .5, .8));
        for (const side of [-1, 1]) for (let f = 0; f < 4; f++) { c.save(); c.translate(side * (190 + rush * 90 + reach * 110), 190 + rush * 60 + reach * 120); c.rotate(side * (.35 + f * .16) + Math.sin(t * 11 + f) * .1); c.beginPath(); c.ellipse(0, 40 + reach * 40, 11, 74 + reach * 30, 0, 0, TAU); c.fill(); c.restore(); }
        // 空白面孔（没有五官，只有一张倒置的惨白脸和从面门贯穿的刀）
        c.fillStyle = '#e2dbcd'; c.beginPath(); c.ellipse(0, -32, 42, 54, Math.sin(t * 6) * .08, 0, TAU); c.fill();
        c.fillStyle = 'rgba(10,6,8,.85)'; c.beginPath(); c.ellipse(0, -24, 7, 22, .2, 0, TAU); c.fill();
        c.save(); c.translate(0, -68); c.rotate(-.55 + Math.sin(t * 5) * .05); c.fillStyle = '#2a1717'; c.fillRect(-7, -66, 14, 52); c.fillStyle = '#d5dcda'; c.beginPath(); c.moveTo(-8, -14); c.lineTo(8, -14); c.lineTo(18, 86); c.lineTo(-2, 104); c.closePath(); c.fill(); c.restore();
        // 滴落的黑红液体
        for (let d = 0; d < 6; d++) { const k = (t * 1.4 + d * .21) % 1; c.fillStyle = 'rgba(140,24,30,' + (.7 * (1 - k)) + ')'; c.beginPath(); c.arc(-30 + d * 12, 20 + k * 190, 3.2, 0, TAU); c.fill(); }
        c.restore();
      }
      // 逃跑的你（剪影）：在画面下方挣扎着后退
      const flee = ease(seg(u, .32, .74));
      if (u < .86) {
        c.save(); c.globalAlpha = 1 - seg(u, .72, .86) * .5;
        person(c, lerp(640, 640 + Math.sin(t * 12) * 120, flee * .4), 700, 250, '#1b2a3c', { legSwing: t * 16, armSwing: Math.sin(t * 16) });
        c.restore();
      }
      // 抓住的一瞬：巨手合拢、红色斩击与血花
      if (u > .66) {
        const k = seg(u, .66, .88);
        for (let s = 0; s < 4; s++) { c.strokeStyle = 'rgba(255,' + Math.floor(60 + s * 16) + ',60,' + (.85 * (1 - seg(u, .8, .98))) + ')'; c.lineWidth = 8 - s; c.lineCap = 'round'; c.beginPath(); const a0 = s * 1.1 + .4; c.moveTo(640 + Math.cos(a0) * 360 * k, 370 + Math.sin(a0) * 230 * k); c.lineTo(640 - Math.cos(a0) * 300 * k, 370 - Math.sin(a0) * 200 * k); c.stroke(); }
        for (let b = 0; b < 26; b++) { const a = rn(b, 7) * TAU, d = k * (80 + rn(b, 9) * 380); c.fillStyle = 'rgba(150,22,30,' + (.85 * (1 - k)) + ')'; c.beginPath(); c.arc(640 + Math.cos(a) * d, 400 + Math.sin(a) * d * .6 + k * k * 80, 3 + rn(b, 4) * 6, 0, TAU); c.fill(); }
        c.fillStyle = 'rgba(120,10,16,' + (.35 * k) + ')'; c.fillRect(0, 0, CW, CH);
      }
      c.restore();
      if (u > .8) {
        const a = ease(seg(u, .8, .95)); c.save(); c.globalAlpha = a;
        c.fillStyle = 'rgba(4,2,4,' + (a * .72) + ')'; c.fillRect(0, 0, CW, CH);
        txt(c, '你离开了 44 台的沙发。', 640, 300, 'normal 40px ' + SERIF, '#f3d8c8', 'center');
        txt(c, '它就替你坐了回去。', 640, 360, 'normal 30px ' + SERIF, 'rgba(238,170,150,.9)', 'center');
        txt(c, '你死了 · 在 1044 的旧床上再次醒来', 640, 470, 'normal 22px ' + SANS, 'rgba(255,200,180,.72)', 'center');
        c.restore();
      }
    }
  };
  const S_DOORDEATH = {
    title: '不要开门', kicker: '躲藏 · 房门之外', sub: '“它在门外——别出声，别开门。”',
    dur: 5.4, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#0b090d'], [.55, '#151018'], [1, '#060408']]); c.fillRect(0, 0, CW, CH);
      const open = ease(seg(u, .30, .52));
      const lunge = ease(seg(u, .52, .8));
      const shake = Math.sin(t * 70) * (u > .5 ? 4 + lunge * 8 : (u > .24 ? 1.8 : .7));
      c.save(); c.translate(shake, Math.sin(t * 53) * (u > .5 ? 4 : 1));
      // 房间墙面与踢脚线
      c.fillStyle = '#141018'; c.fillRect(0, 0, CW, CH);
      for (let x = 20; x < CW; x += 86) { c.fillStyle = 'rgba(255,230,200,.025)'; c.fillRect(x, 0, 26, CH); }
      c.fillStyle = '#09070b'; c.fillRect(0, 604, CW, 40); c.fillStyle = '#1e1820'; c.fillRect(0, 596, CW, 10);
      // 门框
      c.fillStyle = '#241c1c'; c.fillRect(456, 76, 368, 540);
      // 门内走廊的光（门打开后明亮、阴冷）
      const doorX0 = 480, doorX1 = 800, doorTop = 98, doorBot = 610;
      c.fillStyle = '#07060a'; c.fillRect(doorX0, doorTop, doorX1 - doorX0, doorBot - doorTop);
      if (open > 0) { glow(c, 640, 350, 380, '#8fb4c9', .42 * open); c.fillStyle = 'rgba(150,185,205,' + (.36 * open) + ')'; c.fillRect(doorX0, doorTop, doorX1 - doorX0, doorBot - doorTop); }
      // 门后走廊里站着的它：门一开，无面鬼就在那里
      if (open > .12) {
        const ga = clamp01((open - .12) * 2.2);
        c.save(); c.globalAlpha = ga;
        glow(c, 640, 310, 300, '#bfe0f0', .26);
        const gs = .92 + lunge * .75;
        c.save(); c.translate(640, 330 - lunge * 40); c.scale(gs, gs);
        // 高大黑衣
        c.fillStyle = '#05050a'; c.beginPath(); c.moveTo(-74, 150); c.lineTo(-58, -62); c.quadraticCurveTo(0, -98, 58, -62); c.lineTo(74, 150); c.closePath(); c.fill();
        // 异常细长的手臂垂到膝盖
        c.strokeStyle = '#06060c'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(-52, -42); c.quadraticCurveTo(-96, 60, -84 + Math.sin(t * 4) * 6, 156); c.moveTo(52, -42); c.quadraticCurveTo(96, 60, 84 - Math.sin(t * 4) * 6, 156); c.stroke();
        // 苍白的脸——没有五官
        c.fillStyle = '#ded7c8'; c.beginPath(); c.ellipse(0, -96, 34, 44, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(16,10,12,.86)'; c.beginPath(); c.ellipse(0, -92, 6, 18, .1, 0, TAU); c.fill();
        // 从面门贯穿而出的尖刀
        c.save(); c.translate(0, -126); c.rotate(-.6 + Math.sin(t * 6) * .04); c.fillStyle = '#271416'; c.fillRect(-6, -52, 12, 44); c.fillStyle = '#dfe6e4'; c.beginPath(); c.moveTo(-7, -8); c.lineTo(7, -8); c.lineTo(15, 74); c.lineTo(-2, 90); c.closePath(); c.fill(); c.restore();
        // 苍白的长手指
        for (const side of [-1, 1]) for (let f = 0; f < 4; f++) { c.save(); c.translate(side * (84 + lunge * 110), 160 + lunge * 70); c.rotate(side * (.2 + f * .14) + Math.sin(t * 9 + f) * .1); c.fillStyle = '#d1c9bb'; c.beginPath(); c.ellipse(0, 34 + lunge * 20, 8, 56 + lunge * 26, 0, 0, TAU); c.fill(); c.restore(); }
        c.restore(); c.restore();
      }
      // 门板（绕左侧门轴打开）
      c.save(); c.translate(doorX0, doorTop); const w = doorX1 - doorX0, h = doorBot - doorTop;
      c.transform(1 - open * .88, 0, 0, 1, 0, 0); // 透视压缩：门向内/外打开
      const dg = c.createLinearGradient(0, 0, w, h); dg.addColorStop(0, '#3a2a24'); dg.addColorStop(.5, '#2b1e1a'); dg.addColorStop(1, '#1d1412');
      c.fillStyle = dg; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a4434'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 4; c.strokeRect(44, 44, w - 88, 170); c.strokeRect(44, 250, w - 88, 190);
      c.fillStyle = '#8a7a5e'; c.beginPath(); c.arc(w - 56, h * .54, 13, 0, TAU); c.fill();
      // 猫眼
      c.fillStyle = '#0a0809'; c.beginPath(); c.arc(w / 2, 122, 12, 0, TAU); c.fill(); c.strokeStyle = '#7a6448'; c.lineWidth = 4; c.stroke();
      if (open < .2) { c.fillStyle = 'rgba(210,215,205,' + (.25 + .2 * Math.sin(t * 5)) + ')'; c.beginPath(); c.arc(w / 2 + 2, 122, 4.5, 0, TAU); c.fill(); }
      c.restore();
      // 门缝下的阴影与渗入的冷光
      c.fillStyle = 'rgba(150,190,210,' + (.16 + .22 * Math.sin(t * 3) + open * .3) + ')'; c.fillRect(492, 606, 296, 5 + open * 26);
      // 门把被从门外拧动
      if (open < .25) {
        const jig = Math.sin(t * 26) * .16 * (u > .1 ? 1 : 0);
        c.save(); c.translate(doorX1 - 62, 98 + 316); c.rotate(jig); c.fillStyle = '#b8a172'; rrect(c, -8, -6, 76, 12, 5); c.fill(); c.restore();
        if (u > .08) { const a = .42 + .2 * Math.sin(t * 18); txt(c, '咚　咚　咚', 640, 560, 'normal 30px ' + SERIF, 'rgba(230,200,185,' + a + ')', 'center'); }
      }
      // 你（背影剪影）站在门内，被门外的它一把抓住
      if (u > .42) {
        const grabT = ease(seg(u, .56, .86));
        c.save(); c.globalAlpha = .96 - seg(u, .88, 1) * .5;
        const px = lerp(640, 640, grabT), py = lerp(706, 676, grabT);
        person(c, px, py, 300, '#1c2c40', { armSwing: grabT * 2.5 });
        c.restore();
        if (grabT > .25) {
          // 巨手从两侧合拢 + 拖向门内
          for (const side of [-1, 1]) { c.save(); c.translate(640 + side * lerp(220, 54, grabT), 480 - grabT * 40); c.rotate(side * .2); c.fillStyle = '#cfc7b9'; c.beginPath(); c.ellipse(0, 0, 34, 62, 0, 0, TAU); c.fill(); for (let f = 0; f < 4; f++) { c.beginPath(); c.ellipse(side * (f - 1.5) * 15, 54, 8, 42, side * (f - 1.5) * .12, 0, TAU); c.fill(); } c.restore(); }
          // 红色斩击与飞溅
          for (let s = 0; s < 3; s++) { const a0 = s * 1.05 + .5; c.strokeStyle = 'rgba(255,70,64,' + (.85 * (1 - seg(u, .82, .96))) + ')'; c.lineWidth = 9 - s * 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(640 + Math.cos(a0) * 250 * grabT, 430 + Math.sin(a0) * 150 * grabT); c.lineTo(640 - Math.cos(a0) * 210 * grabT, 430 - Math.sin(a0) * 120 * grabT); c.stroke(); }
          for (let b = 0; b < 22; b++) { const a = rn(b, 3) * TAU, d = grabT * (60 + rn(b, 5) * 260); c.fillStyle = 'rgba(150,20,28,' + (.85 * (1 - grabT * .7)) + ')'; c.beginPath(); c.arc(640 + Math.cos(a) * d, 450 + Math.sin(a) * d * .6 + grabT * 70, 3 + rn(b, 8) * 5, 0, TAU); c.fill(); }
        }
      }
      // 红色暗角逐渐吞没画面
      if (u > .7) { const k = seg(u, .7, .97); c.fillStyle = 'rgba(90,8,14,' + (k * .55) + ')'; c.fillRect(0, 0, CW, CH); c.fillStyle = 'rgba(5,3,6,' + (k * .45) + ')'; c.fillRect(0, 0, CW, CH); }
      c.restore();
      if (u > .82) { const a = ease(seg(u, .82, .96)); c.save(); c.globalAlpha = a; txt(c, '门外站着的，一直是它。', 640, 294, 'normal 40px ' + SERIF, '#f4dccd', 'center'); txt(c, '你打开了门。', 640, 352, 'normal 28px ' + SERIF, 'rgba(240,170,150,.92)', 'center'); txt(c, '你死了 · 在 1044 的旧床上再次醒来', 640, 468, 'normal 22px ' + SANS, 'rgba(255,200,180,.72)', 'center'); c.restore(); }
    }
  };
  const S_NOTLOOK = {
    title: '不要回头', kicker: '4F—5F · 你回头了', sub: '“韩非……” 那个声音一直贴在你的后颈上。',
    dur: 4.9, cue: 'heart',
    draw(c, u, t) {
      c.fillStyle = vGrad(c, 0, CH, [[0, '#07090e'], [.6, '#0d1016'], [1, '#030405']]); c.fillRect(0, 0, CW, CH);
      const turn = ease(seg(u, .12, .46)), hide = ease(seg(u, .52, .78));
      const shake = Math.sin(t * 75) * (u > .45 ? 5 : 1);
      c.save(); c.translate(shake, 0);
      // 楼梯间：向深处收窄的阶梯
      for (let i = 0; i < 11; i++) { const y = 712 - i * 46, w = 600 - i * 38; c.fillStyle = i % 2 ? '#151920' : '#10141a'; c.fillRect(640 - w / 2, y - 18, w, 18); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(640 - w / 2, y - 2, w, 4); }
      const lamp = .82 + .18 * Math.sin(t * 21);
      glow(c, 640, 160, 250, '#ffd79a', .22 * lamp);
      c.fillStyle = '#ffe6ba'; c.beginPath(); c.arc(640, 118, 10, 0, TAU); c.fill();
      // 身后贴着的无面鬼：随着你回头，它在视野里越来越大
      const gs = .95 + turn * .55 + hide * .45;
      c.save(); c.translate(landX(), 360); c.scale(gs, gs); // landX defined below
      c.restore();
      // 主角剪影（背对镜头站在楼梯上）
      const px = 640, py = lerp(706, 686, turn);
      person(c, px, py, 330, '#172b40', { legSwing: 0 });
      // 回头：头/肩向一侧扭转（用叠加的侧脸轮廓和逐渐转向的亮面表现）
      if (turn > 0) {
        c.save(); c.globalAlpha = turn * .95;
        c.fillStyle = '#cfc0a8'; c.beginPath(); c.ellipse(px + turn * 24, py - 330, 24 + turn * 8, 30, turn * .5, 0, TAU); c.fill();
        c.fillStyle = '#0b0c10'; c.beginPath(); c.ellipse(px + turn * 34, py - 330, 6, 8, 0, 0, TAU); c.fill();
        c.restore();
      }
      // 无面鬼从主角身后探出：空白面孔、贯穿面门的刀、扣住肩膀的长指
      const gx = lerp(640, 640, hide) - 20 * hide, gy = py;
      const gk = ease(seg(u, .2, .8));
      c.save(); c.globalAlpha = .96;
      c.translate(gx, gy); c.scale(.9 + gk * .5, .9 + gk * .5);
      c.fillStyle = '#05060a'; c.beginPath(); c.moveTo(-84, 30); c.lineTo(-64, -210); c.quadraticCurveTo(0, -252, 64, -210); c.lineTo(84, 30); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, -280, 44, 0, TAU); c.fill();
      // 空白面孔
      c.fillStyle = '#e1d9cb'; c.beginPath(); c.ellipse(0, -278, 31, 40, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(10,8,12,.85)'; c.beginPath(); c.ellipse(0, -268, 6, 20, .12, 0, TAU); c.fill();
      // 贯穿面门的尖刀
      c.save(); c.translate(0, -316); c.rotate(-.6 + Math.sin(t * 8) * .05); c.fillStyle = '#271517'; c.fillRect(-6, -46, 12, 40); c.fillStyle = '#dfe6e4'; c.beginPath(); c.moveTo(-7, -6); c.lineTo(7, -6); c.lineTo(14, 82); c.lineTo(-3, 96); c.closePath(); c.fill(); c.restore();
      c.restore();
      // 极长的苍白手指从两侧扣住主角的脖子与肩膀
      const grab = ease(seg(u, .42, .68));
      if (grab > 0) for (let f = 0; f < 5; f++) { c.save(); c.translate(px + (f - 2) * 14 * grab, py - 250 - Math.abs(f - 2) * 12); c.rotate((f - 2) * .1); c.fillStyle = '#d1c9bb'; c.beginPath(); c.ellipse(0, 0, 9, lerp(20, 74, grab), 0, 0, TAU); c.fill(); c.restore(); }
      // 刀落下与红屏
      if (u > .58) {
        const k = seg(u, .58, .84);
        for (let s = 0; s < 3; s++) { c.strokeStyle = 'rgba(255,64,60,' + (.9 * (1 - seg(u, .8, .97))) + ')'; c.lineWidth = 10 - s * 2; c.lineCap = 'round'; const a0 = .4 + s * .9; c.beginPath(); c.moveTo(px + Math.cos(a0) * 300 * k, 430 + Math.sin(a0) * 190 * k); c.lineTo(px - Math.cos(a0) * 260 * k, 430 - Math.sin(a0) * 160 * k); c.stroke(); }
        for (let b = 0; b < 22; b++) { const a = rn(b, 3) * TAU, d = k * (50 + rn(b, 5) * 280); c.fillStyle = 'rgba(150,20,28,' + (.85 * (1 - k * .8)) + ')'; c.beginPath(); c.arc(px + Math.cos(a) * d, 450 + Math.sin(a) * d * .6 + k * k * 60, 3 + rn(b, 8) * 5.5, 0, TAU); c.fill(); }
        c.fillStyle = 'rgba(92,8,14,' + (k * .5) + ')'; c.fillRect(0, 0, CW, CH);
      }
      c.restore();
      if (u > .82) { const a = ease(seg(u, .82, .96)); c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(4,3,6,' + (a * .6) + ')'; c.fillRect(0, 0, CW, CH); txt(c, '你回头了。', 640, 300, 'normal 46px ' + SERIF, '#f4dccd', 'center'); txt(c, '它一直在等你这一个动作。', 640, 360, 'normal 28px ' + SERIF, 'rgba(240,170,150,.92)', 'center'); txt(c, '你死了 · 在 1044 的旧床上再次醒来', 640, 470, 'normal 22px ' + SANS, 'rgba(255,200,180,.72)', 'center'); c.restore(); }
      function landX() { return 640 + Math.sin(t * 31) * 4 * hide - 10; }
    }
  };

  const SCENES = {
    tv44: S_TV44, talisman: S_TALISMAN, song: S_SONG, nolook: S_NOLOOK, dinner: S_DINNER,
    bait6: S_BAIT6, mirrorGod: S_MIRRORGOD, eyesClose: S_EYES, wardenMemory: S_WARDEN, reunion: S_REUNION,
    audition: S_AUDITION, raid: S_RAID,
    ending_front: S_ENDING_FRONT, ending_back: S_ENDING_BACK, ending_both: S_ENDING_BOTH,
    tvRiot: S_TVRIOT, doorDeath: S_DOORDEATH, notLook: S_NOTLOOK
  };

  // ---------- 播放框架 ----------
  function init(canvasEl) {
    canvas = canvasEl; if (!canvas) return false;
    canvas.width = CW; canvas.height = CH; ctx = canvas.getContext('2d'); layer = canvas.parentElement || canvas;
    try { window.addEventListener('keydown', onKey, true); } catch (e) { __wdbg(e); }
    return true;
  }
  function onKey(e) {
    if (!active) return;
    if (e.code === 'Space' || e.code === 'KeyK') {
      e.preventDefault(); e.stopImmediatePropagation(); if (typeof e.stopPropagation === 'function') e.stopPropagation(); skip();
    }
  }
  function lastTs0() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function play(id, opts) {
    const sc = SCENES[id]; if (!sc || !ctx) return false;
    opts = opts || {};
    if (active) finish(true);
    active = { id, sc, t: 0, dur: sc.dur, onDone: opts.onDone || null, prevTs: lastTs0(), fired: false };
    if (layer) { layer.classList.remove('hidden'); layer.classList.add('show'); }
    if (window.GameAudio && window.GameAudio.cin) { try { window.GameAudio.cin(sc.cue); } catch (e) { __wdbg(e); } }
    drawFrame(0);
    try { cancelAnimationFrame(raf); } catch (e) { __wdbg(e); }
    raf = requestAnimationFrame(tick);
    return true;
  }
  function tick(now) {
    if (!active) return;
    const ts = (typeof now === 'number') ? now : lastTs0();
    const dt = Math.min(0.06, Math.max(0.001, (ts - active.prevTs) / 1000)); active.prevTs = ts;
    active.t += dt;
    if (active.t >= active.dur + .45) { finish(); return; }
    drawFrame(active.t);
    raf = requestAnimationFrame(tick);
  }
  function drawFrame(t) {
    if (!ctx || !active) return;
    const c = ctx, sc = active.sc, u = clamp01(t / sc.dur);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, CW, CH);
    c.save(); sc.draw(c, u, t, active); c.restore();
    // 电影暗角与颗粒
    const vg = c.createRadialGradient(CW / 2, CH / 2, CH * .3, CW / 2, CH / 2, CH * .74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = vg; c.fillRect(0, 0, CW, CH);
    // 颗粒
    const fr = Math.floor(t * 24);
    c.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 46; i++) c.fillRect(rn(i, fr) * CW, rn(i + 60, fr) * CH, 1.6, 1.6);
    // 淡入淡出
    const fadeIn = 1 - clamp01(t / .3), fadeOut = clamp01((t - sc.dur) / .42);
    if (fadeIn > 0) { c.fillStyle = 'rgba(2,3,6,' + fadeIn + ')'; c.fillRect(0, 0, CW, CH); }
    if (fadeOut > 0) { c.fillStyle = 'rgba(2,3,6,' + fadeOut + ')'; c.fillRect(0, 0, CW, CH); }
    // 字幕条
    const barK = ease(clamp01(t / .35));
    c.fillStyle = 'rgba(2,3,6,.92)'; c.fillRect(0, 0, CW, 40 * barK); c.fillRect(0, CH - 92 * barK, CW, 92 * barK);
    c.strokeStyle = 'rgba(223,181,115,' + (.35 * barK) + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 40 * barK); c.lineTo(CW, 40 * barK); c.moveTo(0, CH - 92 * barK); c.lineTo(CW, CH - 92 * barK); c.stroke();
    if (barK > .5) {
      c.globalAlpha = clamp01((barK - .5) * 2);
      txt(c, sc.kicker, 42, CH - 62, 'normal 14px ' + SANS, 'rgba(127,208,192,.85)');
      txt(c, sc.title, 42, CH - 22, 'normal 30px ' + SERIF, '#f0e2c8');
      txt(c, sc.sub, 42, CH - 100, 'normal 17px ' + SERIF, 'rgba(232,224,208,.9)');
      c.globalAlpha = 1;
    }
    // 跳过提示与进度
    txt(c, '剧情演出  ·  空格 跳过', CW - 36, 27, 'normal 13px ' + SANS, 'rgba(220,228,230,.62)', 'right');
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, CH - 3, CW, 3);
    c.fillStyle = 'rgba(223,181,115,.85)'; c.fillRect(0, CH - 3, CW * Math.min(1, t / sc.dur), 3);
  }
  function finish(silent) {
    if (!active) return;
    const cb = active.onDone, id = active.id; active.fired = true; active = null;
    try { cancelAnimationFrame(raf); } catch (e) { __wdbg(e); }
    if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, CW, CH); }
    if (layer) { layer.classList.remove('show'); layer.classList.add('hidden'); }
    if (!silent && typeof cb === 'function') { try { cb(id); } catch (e) { __wdbg(e); } }
  }
  function skip() { finish(); }
  function stop() { finish(true); }

  window.GameCinematics = {
    init, play, skip, stop,
    isPlaying() { return !!active; },
    current() { return active ? { id: active.id, title: active.sc.title, t: active.t, dur: active.dur, progress: clamp01(active.t / active.dur) } : null; },
    list() { return Object.keys(SCENES).map(id => ({ id, title: SCENES[id].title, kicker: SCENES[id].kicker, dur: SCENES[id].dur })); },
    has(id) { return !!SCENES[id]; }
  };
})();
