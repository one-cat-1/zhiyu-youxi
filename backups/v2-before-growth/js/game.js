/* ============================================================
   完美人生：一号公寓 — 游戏主逻辑与界面
   依据《我的治愈系游戏》第 1—100 章重构的同人互动作品
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, R = window.GameRender, A = window.GameAudio;
  const SAVE_KEY = 'wmrs_save_v2', META_KEY = 'wmrs_meta_v2';
  const W = 1280, H = 720;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const stage = $('stage'), hud = $('hud'), titleScreen = $('titleScreen'), introScreen = $('introScreen');
  const modalLayer = $('modalLayer'), modalCard = $('modalCard'), dialogBox = $('dialogBox'), dialogText = $('dialogText'), dialogSpeaker = $('dialogSpeaker');
  const zoneBanner = $('zoneBanner'), caughtOverlay = $('caughtOverlay'), toastsEl = $('toasts'), fadeEl = $('fade'), chaseAlert = $('chaseAlert');
  const scene3d = $('scene3d'), fpCrosshair = $('fpCrosshair'), fpPrompt = $('fpPrompt'), fpPromptText = $('fpPromptText'), fpMouseHint = $('fpMouseHint');
  const SERIF = '"KaiTi","STKaiti","SimSun",serif';
  let use3D = false, pointerLocked = false, dragLook = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function round(n) { return Math.round(n); }

  // ============================================================
  // 状态
  // ============================================================
  function newState() {
    return {
      v: 2, map: 'realworld',
      player: { x: 235, y: 560, dirX: 0, dirY: -1, yaw: 0, pitch: 0, anim: 0, moving: false },
      sanity: 100, battery: 100, batteryMax: 100, flashlight: true, crouch: false,
      currency: 2, inventory: Object.assign({}, D.STARTING_INVENTORY),
      flags: {}, echoes: [], attrs: { charm: -10 },
      lastApt: { x: D.APT_SPAWN.x, y: D.APT_SPAWN.y },
      playTime: 0, worldMinutes: 20 * 60 + 40,
      stats: { steps: 0, caught: 0, collapses: 0, echoesFound: 0, trialDeaths: 0 }
    };
  }

  function normalizeState(raw) {
    if (!raw || raw.v !== 2) return null;
    const base = newState();
    const s = Object.assign(base, raw);
    s.player = Object.assign({}, base.player, raw.player || {});
    s.inventory = Object.assign({}, base.inventory, raw.inventory || {});
    s.flags = Object.assign({}, raw.flags || {});
    s.attrs = Object.assign({}, base.attrs, raw.attrs || {});
    s.lastApt = Object.assign({}, base.lastApt, raw.lastApt || {});
    s.stats = Object.assign({}, base.stats, raw.stats || {});
    s.echoes = Array.isArray(raw.echoes) ? [...new Set(raw.echoes.filter(id => D.ECHOES.some(e => e.id === id)))] : [];
    if (!D.MAPS[s.map]) s.map = 'realworld';
    s.sanity = Number.isFinite(Number(s.sanity)) ? clamp(Number(s.sanity), 0, 100) : 100;
    s.batteryMax = Number(s.batteryMax) || 100;
    s.battery = Number.isFinite(Number(s.battery)) ? clamp(Number(s.battery), 0, s.batteryMax) : 100;
    s.currency = Math.max(0, Math.floor(Number(s.currency) || 0));
    Object.keys(s.inventory).forEach(k => { const n = Number(s.inventory[k]); s.inventory[k] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; });
    s.attrs.charm = clamp(Number.isFinite(Number(s.attrs.charm)) ? Number(s.attrs.charm) : -10, -20, 99);
    s.player.x = Number(s.player.x); s.player.y = Number(s.player.y);
    if (!Number.isFinite(s.player.x) || !Number.isFinite(s.player.y)) { s.player.x = 235; s.player.y = 560; }
    if (s.map === 'realworld') {
      if (collidesAt(s.player.x, s.player.y, 13, 'realworld')) { s.player.x = 235; s.player.y = 560; }
    } else if (collidesAt(s.player.x, s.player.y, 13, 'apartment')) {
      s.player.x = D.APT_SPAWN.x; s.player.y = D.APT_SPAWN.y;
    }
    s.player.moving = false; s.player.anim = 0;
    s.player.yaw = Number.isFinite(Number(s.player.yaw)) ? Number(s.player.yaw) : 0;
    s.player.pitch = Number.isFinite(Number(s.player.pitch)) ? clamp(Number(s.player.pitch), -1.15, 1.15) : 0;
    // 第一人称：朝向始终由镜头水平转角 yaw 推导（yaw=0 面向北 / 公寓房间深处）
    s.player.dirX = -Math.sin(s.player.yaw); s.player.dirY = -Math.cos(s.player.yaw);
    if (!Number.isFinite(Number(s.attrs.charm))) s.attrs.charm = -10;
    return s;
  }

  let state = newState();
let runtime = { cam: { x: 0, y: 0 }, watchers: [], prompt: null, nearest: null, chase: false, invulnT: 0, collapseCd: 0, heartbeatT: 0, stepT: 0, hudT: 0, gateHintT: 0, lastFloor: 0, wasLightOn: false, wantResumeLock: false };
  let ui = { screen: 'title', modal: null, dialog: null, ending: null, keys: {}, mirror: null, trial: null, bannerT: null, overlayT: null, journalTab: 'tasks' };
  let meta = { endings: [] };

  function calcLevel() { return 1 + ['tv_done', 'chenchen_saved', 'xq_friend', 'mirror_done', 'warden_done', 'family_restored'].filter(k => state.flags[k]).length; }
  function calcBody() { return D.PROFILE.body + ['tv_done', 'chenchen_saved', 'xq_friend', 'mirror_done', 'warden_done', 'family_restored'].filter(k => state.flags[k]).length; }
  function patchesCount() { return D.PATCHES.filter(p => state.flags[p.flag]).length; }
  function patchById(id) { return D.PATCHES.find(p => p.id === id); }
  function lightOn() { return !!(state.flashlight && state.battery > 0); }
  function flagValue(d) { return !!state.flags[d.flag]; }

  // ============================================================
  // 存档 / 元数据
  // ============================================================
  function loadMeta() {
    try {
      const m = JSON.parse(localStorage.getItem(META_KEY) || 'null');
      if (m && Array.isArray(m.endings)) meta.endings = [...new Set(m.endings.filter(id => D.ENDINGS[id]))];
    } catch (e) { meta.endings = []; }
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ } }
  function hasSave() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!(d && d.state && d.state.v === 2); } catch (e) { return false; } }
  function saveGame(show) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, savedAt: Date.now(), state }));
      if (show) showToast('进度已保存', 'teal', '一号公寓 · 浏览器本地存档');
    } catch (e) { if (show) showToast('无法写入本地存档', 'red', '浏览器可能禁用了本地存储'); }
  }
  function loadGame() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!d || !d.state) return false;
      const s = normalizeState(d.state);
      if (!s) return false;
      state = s; return true;
    } catch (e) { return false; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  // ============================================================
  // 通用界面
  // ============================================================
  function showToast(text, kind, sub) {
    if (!toastsEl) return;
    while (toastsEl.children.length >= 5) toastsEl.removeChild(toastsEl.firstChild);
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'teal');
    el.innerHTML = esc(text) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    toastsEl.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 4200);
  }
  function showBanner(name, sub, kicker) {
    if (!zoneBanner) return;
    const zk = zoneBanner.querySelector('.zb-kicker'), zn = zoneBanner.querySelector('.zb-name'), zs = zoneBanner.querySelector('.zb-sub');
    if (zk) zk.textContent = kicker || '里世界';
    if (zn) zn.textContent = name || '';
    if (zs) zs.textContent = sub || '';
    zoneBanner.classList.remove('show'); void zoneBanner.offsetWidth; zoneBanner.classList.add('show');
    clearTimeout(ui.bannerT);
    ui.bannerT = setTimeout(() => zoneBanner.classList.remove('show'), 3600);
  }
  function showCaughtOverlay(title, sub) {
    if (!caughtOverlay) return;
    $('caughtTitle').textContent = title; $('caughtSub').textContent = sub;
    caughtOverlay.classList.add('show');
    clearTimeout(ui.overlayT);
    ui.overlayT = setTimeout(() => caughtOverlay.classList.remove('show'), 2500);
  }
  function flashFade() { fadeEl.classList.add('instant'); void fadeEl.offsetWidth; fadeEl.classList.remove('instant'); }
  // 第一人称楼梯在每层边界会经“转弯平台”切换到上一层：用一个极短的黑闪遮住物理过渡，读起来像走过转角
  function stairBlink() {
    fadeEl.classList.add('stair', 'active');
    clearTimeout(runtime.stairFadeT);
    runtime.stairFadeT = setTimeout(() => { fadeEl.classList.remove('active'); setTimeout(() => fadeEl.classList.remove('stair'), 150); }, 75);
  }
  function formatTime(sec) { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
  function formatClock(minutes) { const total = ((Math.floor(minutes) % (24 * 60)) + 24 * 60) % (24 * 60); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }

  function locationInfo() {
    if (state.map === 'apartment') {
      const f = D.floorAtY(state.player.y), m = D.FLOOR_META[f];
      return { name: m.name, sub: m.sub, zone: 'inside', floor: f };
    }
    return { name: '表世界 · 新沪老城区', sub: '白天的真相，夜里的诡计', zone: 'home', floor: 0 };
  }
  function updateTitleMeta() {
    const count = meta.endings.length;
    $('endingCount').textContent = `${count} / 3`;
    const dots = $('endingDots');
    if (dots) dots.innerHTML = D.ENDING_META.map(e => `<i class="${meta.endings.includes(e.id) ? 'on' : ''}"></i>`).join('');
    const cont = $('continueBtn');
    if (cont) { cont.classList.toggle('disabled', !hasSave()); cont.setAttribute('aria-disabled', hasSave() ? 'false' : 'true'); }
  }

  // ============================================================
  // 画布与主循环
  // ============================================================
  let dpr = 1, lastFrame = performance.now(), animTime = 0, dtForRender = 0.016;
  function resizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  window.addEventListener('resize', resizeCanvas);
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now; animTime += dt;
    update(dt, now); draw(animTime);
    requestAnimationFrame(loop);
  }
  function draw(time) {
    const is2DTitle = (ui.screen === 'title' || ui.screen === 'intro') || !use3D;
    if (is2DTitle) {
      if (scene3d) scene3d.classList.add('hidden');
      if (!canvas.classList.contains('hidden')) { /* 2D 标题始终用原“一号公寓”插画与动效 */ }
      canvas.classList.remove('hidden');
      const sx = canvas.width / W, sy = canvas.height / H;
      ctx.setTransform(sx, 0, 0, sy, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (ui.screen === 'title' || ui.screen === 'intro') R.drawTitle(ctx, time);
      else R.drawWorld(ctx, state, runtime, time, dtForRender);
      ctx.restore();
    } else {
      canvas.classList.add('hidden');
      scene3d.classList.remove('hidden');
      if (window.Game3D) window.Game3D.render(state, runtime, time, dtForRender);
    }
    updatePointerHud();
  }

  // ============================================================
  // 第一人称鼠标环视 / 指针锁定 / 准星与提示
  // ============================================================
  function requestPointerLock() {
    if (!use3D || ui.screen !== 'playing' || ui.modal || ui.dialog || pointerLocked) return;
    try {
      const pr = scene3d.requestPointerLock && scene3d.requestPointerLock();
      if (pr && typeof pr.then === 'function') pr.then(() => { /* 等待 pointerlockchange 确认后清除恢复标记 */ }, () => { runtime.wantResumeLock = false; });
      else setTimeout(() => { if (!pointerLocked) runtime.wantResumeLock = false; }, 700);
    } catch (e) { runtime.wantResumeLock = false; /* 浏览器拒绝锁定时仍可按住左键拖动环视 */ }
  }
  function releasePointerLock() {
    if (pointerLocked && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
  }
  // 对话/选择/手记等界面关闭后，如果进入界面前鼠标处于锁定状态，就自动把锁定接回来，
  // 不再让玩家每段对话后都重新点击一次画面。
  function maybeResumePointerLock() {
    if (!runtime.wantResumeLock) return;
    if (!use3D || pointerLocked || ui.screen !== 'playing' || ui.modal || ui.dialog) return;
    requestPointerLock();
  }
  function updatePointerHud() {
    const playing = use3D && ui.screen === 'playing' && !ui.modal;
    if (fpCrosshair) fpCrosshair.classList.toggle('hidden', !playing);
    if (fpPrompt) {
      const show = playing && runtime.nearest && runtime.nearest.promptLabel;
      fpPrompt.classList.toggle('hidden', !show);
      if (show && fpPromptText) fpPromptText.textContent = runtime.nearest.promptLabel || runtime.nearest.label || '';
    }
    // 首次引导大卡片只在玩家还没成功锁定过鼠标时出现；之后对话/界面释放过鼠标，也不会反复弹“点击画面”
    if (fpMouseHint) fpMouseHint.classList.toggle('hidden', !(playing && !pointerLocked && !runtime.lockHintDone));
  }
  function applyMouseLook(dx, dy, kx, ky) {
    if (ui.screen !== 'playing' || ui.modal || !use3D) return;
    const p = state.player;
    p.yaw = (Number(p.yaw) || 0) - (Number(dx) || 0) * (kx || .0022);
    p.pitch = clamp((Number(p.pitch) || 0) - (Number(dy) || 0) * (ky || .0020), -1.15, 1.15);
    p.dirX = -Math.sin(p.yaw); p.dirY = -Math.cos(p.yaw);
  }
  document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === scene3d; if (pointerLocked) { dragLook = null; runtime.wantResumeLock = false; runtime.lockHintDone = true; } updatePointerHud(); });
  document.addEventListener('pointerlockerror', () => { pointerLocked = false; runtime.wantResumeLock = false; updatePointerHud(); });
  document.addEventListener('mousedown', e => {
    if (!use3D || pointerLocked || ui.screen !== 'playing' || ui.modal) return;
    if (e.target === scene3d) dragLook = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener('mouseup', () => { dragLook = null; });
  document.addEventListener('mousemove', e => {
    if (!use3D || ui.screen !== 'playing' || ui.modal) return;
    if (pointerLocked) { applyMouseLook(e.movementX || 0, e.movementY || 0, 0.0022, 0.0020); return; }
    // 指针锁定不可用时的回退：在 3D 画面上按住左键拖动，也能环视
    if (dragLook) {
      const dx = e.clientX - dragLook.x, dy = e.clientY - dragLook.y;
      if (Math.abs(dx) + Math.abs(dy) > 0) { dragLook.x = e.clientX; dragLook.y = e.clientY; applyMouseLook(dx, dy, 0.0036, 0.0030); }
    }
  });
  function update(dt, now) {
    dtForRender = dt;
    const time = now / 1000;
    if (ui.modal) { if (ui.modal.type === 'mirror') updateMirror(dt); return; }
    if (ui.screen === 'dialog') { updateDialog(dt); return; }
    if (ui.screen !== 'playing') return;
    updatePlaying(dt, time);
  }
  function clearKeys() { ui.keys = {}; }

  // ============================================================
  // 移动、碰撞与镜头
  // ============================================================
  function gateOpen(g) {
    if (g.openFlag) return !!state.flags[g.openFlag];
    if (g.needPatches) return patchesCount() >= g.needPatches;
    return false;
  }
  function collidesAt(x, y, r, mapId) {
    const m = D.MAPS[mapId]; if (!m) return true;
    const b = m.bounds;
    if (x - r < b.x || x + r > b.x + b.w || y - r < b.y || y + r > b.y + b.h) return true;
    const cs = m.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.type === 'circle') { const dx = x - c.x, dy = y - c.y, rr = r + c.r; if (dx * dx + dy * dy < rr * rr) return true; }
      else if (x + r > c.x && x - r < c.x + c.w && y + r > c.y && y - r < c.y + c.h) return true;
    }
    if (m.gates) for (const g of m.gates) { if (!gateOpen(g) && x + r > g.x && x - r < g.x + g.w && y + r > g.y && y - r < g.y + g.h) return true; }
    return false;
  }
  function pointBlocked(x, y, mapId) {
    const m = D.MAPS[mapId]; if (!m) return true;
    for (const c of m.colliders) {
      if (c.type === 'circle') { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy < c.r * c.r) return true; }
      else if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return true;
    }
    if (m.gates) for (const g of m.gates) { if (!gateOpen(g) && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return true; }
    return false;
  }
  function hasLOS(x1, y1, x2, y2, mapId) {
    const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy); if (dist < 1) return true;
    const steps = Math.ceil(dist / 16);
    for (let i = 2; i < steps; i++) { const t = i / steps; if (pointBlocked(x1 + dx * t, y1 + dy * t, mapId)) return false; }
    return true;
  }
  function updateCamera(dt, immediate) {
    const m = D.MAPS[state.map], p = state.player;
    let tx, ty;
    if (state.map === 'apartment') { tx = clamp(p.x - W / 2, 0, m.w - W); ty = clamp(p.y - H / 2, -120, m.h - H); }
    else { tx = clamp(p.x - W / 2, 0, Math.max(0, m.w - W)); ty = clamp(p.y - H / 2, 0, Math.max(0, m.h - H)); }
    if (immediate) { runtime.cam.x = tx; runtime.cam.y = ty; }
    else { const k = 1 - Math.exp(-7 * dt); runtime.cam.x += (tx - runtime.cam.x) * k; runtime.cam.y += (ty - runtime.cam.y) * k; }
  }
  function inputAxis() {
    const k = ui.keys;
    return {
      dx: (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0),
      dy: (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0)
    };
  }
  function isSprinting() { return !!(ui.keys.ShiftLeft || ui.keys.ShiftRight) && !state.crouch; }

  // ============================================================
  // 无面鬼（楼梯间追逐）
  // ============================================================
  function watcherActive(def) {
    if (def.requiresFlag && !state.flags[def.requiresFlag]) return false;
    if (def.disableFlag && state.flags[def.disableFlag]) return false;
    return true;
  }
  function createWatchers(mapId) {
    return (D.WATCHERS[mapId] || []).filter(watcherActive).map(d => {
      const sp = d.path[d.startIdx || 0];
      return { id: d.id, kind: d.kind, path: d.path.map(p => p.slice()), target: ((d.startIdx || 0) + 1) % d.path.length, speed: d.speed, radius: d.radius, x: sp[0], y: sp[1], state: 'patrol', alertT: 0, anim: 0 };
    });
  }
  function syncWatchers() {
    if (state.map !== 'apartment') { if (runtime.watchers.length) { runtime.watchers = []; setChaseState(false); } return; }
    const defs = D.WATCHERS.apartment.filter(watcherActive);
    const keep = [];
    for (const d of defs) {
      const ex = runtime.watchers.find(w => w.id === d.id);
      if (ex) keep.push(ex);
      else { const sp = d.path[d.startIdx || 0]; keep.push({ id: d.id, kind: d.kind, path: d.path.map(p => p.slice()), target: ((d.startIdx || 0) + 1) % d.path.length, speed: d.speed, radius: d.radius, x: sp[0], y: sp[1], state: 'patrol', alertT: 0, anim: 0 }); }
    }
    if (keep.length !== runtime.watchers.length || keep.some((w, i) => w !== runtime.watchers[i])) runtime.watchers = keep;
    if (!defs.length && runtime.chase) setChaseState(false);
  }
  function resetWatchers(mapId) { runtime.watchers = createWatchers(mapId); }
  function setChaseState(chasing) {
    if (runtime.chase === chasing) return;
    runtime.chase = chasing;
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !chasing);
    A.setTension(chasing);
  }
  function updateWatchers(dt, time) {
    if (state.map !== 'apartment') return;
    let anyChase = false; const p = state.player;
    for (const w of runtime.watchers) {
      const dx = p.x - w.x, dy = p.y - w.y, dist = Math.hypot(dx, dy);
      const los = hasLOS(w.x, w.y, p.x, p.y, 'apartment');
      const seen = dist < 1 ? true : los;
      let eff = w.radius;
      if (p.crouch) eff *= state.flags.skill_hide ? 0.40 : 0.62;
      if (!lightOn()) eff *= 0.75;
      if (runtime.invulnT > 0) eff = 0;
      let speed = w.speed * 0.52;
      if (w.state === 'chase') {
        speed = w.speed * 1.38;
        if (!seen || dist > eff * 1.9) { w.state = 'patrol'; w.alertT = 1.2; }
      } else if (dist < eff && seen) {
        w.state = 'chase'; A.stinger(); showToast('身后传来了湿漉漉的脚步声', 'red', '它跟着你。关掉手电、蹲下潜行，离开它的视线。');
      }
      w.alertT = Math.max(0, (w.alertT || 0) - dt);
      let vx = 0, vy = 0;
      if (w.state === 'chase') {
        if (dist > 1) { vx = dx / dist * speed; vy = dy / dist * speed; }
      } else {
        const tp = w.path[w.target]; const tdx = tp[0] - w.x, tdy = tp[1] - w.y, td = Math.hypot(tdx, tdy);
        if (td < 10) { w.target = (w.target + 1) % w.path.length; }
        else { vx = tdx / td * speed; vy = tdy / td * speed; }
      }
      const nx = w.x + vx * dt, ny = w.y + vy * dt;
      if (!collidesAt(nx, w.y, 11, 'apartment')) w.x = nx;
      if (!collidesAt(w.x, ny, 11, 'apartment')) w.y = ny;
      if (w.state === 'chase') {
        anyChase = true;
        state.sanity = Math.max(0, state.sanity - dt * 3.0);
        runtime.heartbeatT -= dt;
        if (runtime.heartbeatT <= 0) { A.heartbeat(1); runtime.heartbeatT = 0.5; }
        if (dist < 27 && runtime.invulnT <= 0) { triggerCaught(); return; }
      }
      w.anim += dt;
    }
    setChaseState(anyChase);
  }
  function triggerCaught() {
    if (runtime.invulnT > 0) return;
    state.stats.caught++;
    A.caught();
    state.sanity = clamp(state.sanity - 16, 0, 100);
    if (state.sanity <= 0) state.sanity = 24;
    showCaughtOverlay('它在楼道里追上了你', '你在1044的旧床上惊醒。戒指冻得发疼——下次，关掉手电、蹲下，绕开它。');
    respawnToHome();
  }
  function triggerCollapse() {
    state.stats.collapses++;
    state.sanity = 50;
    A.collapse();
    showCaughtOverlay('你忘了自己是怎么回到这里的', '精神阈值耗尽。你在1044的旧床上醒来，手心全是掐痕。');
    if (state.map === 'apartment') respawnToHome();
    else { state.sanity = 55; updateHUD(true); saveGame(false); }
  }
  function respawnToHome() {
    state.map = 'apartment'; state.player.x = D.APT_SPAWN.x; state.player.y = D.APT_SPAWN.y; state.player.moving = false; state.player.yaw = 0; state.player.pitch = 0; state.player.dirX = 0; state.player.dirY = -1;
    runtime.invulnT = 3.6; runtime.chase = false; runtime.stairFloor = null; if (chaseAlert) chaseAlert.classList.add('hidden'); A.setTension(false);
    resetWatchers('apartment'); updateCamera(0, true); updateHUD(true); saveGame(false);
  }

  // ============================================================
  // 实时探索
  // ============================================================
  function updatePlaying(dt, time) {
    const p = state.player;
    if (runtime.invulnT > 0) runtime.invulnT -= dt;
    if (runtime.collapseCd > 0) runtime.collapseCd -= dt;
    if (runtime.gateHintT > 0) runtime.gateHintT -= dt;
    state.playTime += dt;
    if (state.map === 'apartment') { state.worldMinutes += dt * 1.15; if (state.worldMinutes > 4 * 60 + 5) state.worldMinutes = 4 * 60 + 5; }
    else { state.worldMinutes += dt * 0.18; if (state.worldMinutes > 23 * 60 + 55) state.worldMinutes = 20 * 60 + 40; }
    // 第一人称移动：W/S 沿视线前进后退，A/D 相对镜头横移；转向由鼠标（或 look API）完成
    const kk = ui.keys;
    const fwd = (kk.KeyW || kk.ArrowUp ? 1 : 0) - (kk.KeyS || kk.ArrowDown ? 1 : 0);
    const strafe = (kk.KeyD || kk.ArrowRight ? 1 : 0) - (kk.KeyA || kk.ArrowLeft ? 1 : 0);
    const moving = fwd !== 0 || strafe !== 0;
    p.moving = moving;
    if (moving) {
      let speed = state.map === 'realworld' ? 132 : 165;
      if (state.crouch) speed *= 0.52; else if (isSprinting()) speed *= 1.48;
      const yaw = Number(p.yaw) || 0;
      const fx = -Math.sin(yaw), fy = -Math.cos(yaw), rx = Math.cos(yaw), ry = -Math.sin(yaw);
      let mx = fwd * fx + strafe * rx, my = fwd * fy + strafe * ry;
      const len = Math.hypot(mx, my) || 1; mx /= len; my /= len;
      const dx = mx * speed * dt, dy = my * speed * dt;
      if (!collidesAt(p.x + dx, p.y, 13, state.map)) p.x += dx;
      if (!collidesAt(p.x, p.y + dy, 13, state.map)) p.y += dy;
      p.dirX = fx; p.dirY = fy;
      p.anim += dt * (state.crouch ? 0.5 : isSprinting() ? 1.25 : 0.85);
      runtime.stepT -= dt;
      if (runtime.stepT <= 0) { runtime.stepT = state.crouch ? 0.68 : isSprinting() ? 0.27 : 0.4; A.step(state.crouch); state.stats.steps++; }
    } else runtime.stepT = 0;
    // 楼梯井层界：短黑闪遮住“转角平台”的前后切换
    if (state.map === 'apartment' && p.x >= 1118) {
      const nf = D.floorAtY(p.y);
      if (runtime.stairFloor && runtime.stairFloor !== nf) stairBlink();
      runtime.stairFloor = nf;
    } else runtime.stairFloor = null;
    updateCamera(dt, false);
    syncWatchers();
    updateWatchers(dt, time);
    if (ui.screen !== 'playing' || ui.modal || ui.dialog) return;
    // 手电与烛光
    const wasOn = runtime.wasLightOn;
    if (lightOn()) {
      state.battery = Math.max(0, state.battery - dt * 0.32);
      if (state.battery <= 0) { state.flashlight = false; A.ui('off'); showToast('手电熄灭了', 'red', '按 1 用红烛接续火光，或去徐琴那里换红烛。'); }
    }
    runtime.wasLightOn = lightOn();
    if (runtime.chase) { /* 精神消耗在 updateWatchers 中处理 */ }
    if (state.sanity <= 0) { triggerCollapse(); return; }
    // 房间/对象
    runtime.nearest = nearestInteractable();
    runtime.prompt = runtime.nearest ? { x: runtime.nearest.x, y: runtime.nearest.y, label: runtime.nearest.promptLabel || runtime.nearest.label } : null;
    // 隐藏任务「不要回头」自动触发：四楼与五楼之间的楼梯井
    if (state.map === 'apartment' && state.flags.meng_truth && !state.flags.no_look_done && runtime.invulnT <= 0) {
      const d = Math.hypot(p.x - 1176, p.y - 3720);
      if (d < 62) { startNoLookEvent(); return; }
    }
    // 闸门受阻提示
    if (runtime.gateHintT <= 0 && state.map === 'apartment') {
      for (const g of D.APT_GATES) {
        if (gateOpen(g)) continue;
        const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
        if (Math.hypot(p.x - cx, p.y - cy) < 96) {
          runtime.gateHintT = 4.2; showToast(g.hint, 'amber', '楼梯井被挡住了'); A.ui('deny'); break;
        }
      }
    }
    // 楼层变化提示
    if (state.map === 'apartment') {
      const f = D.floorAtY(p.y);
      if (runtime.lastFloor && runtime.lastFloor !== f && (f === 3 || f === 4 || f === 5 || f === 8)) { /* 轻提示保持安静 */ }
      runtime.lastFloor = f;
    }
    runtime.hudT -= dt;
    if (runtime.hudT <= 0) { runtime.hudT = 0.1; updateHUD(); }
  }

  // ============================================================
  // 可交互物
  // ============================================================
  function echoRevealed(e) {
    if (state.map !== e.map || state.echoes.includes(e.id)) return false;
    if (!lightOn()) return false;
    const dx = e.x - state.player.x, dy = e.y - state.player.y, dist = Math.hypot(dx, dy);
    if (dist < 135) return true;
    if (dist > 330) return false;
    const len = Math.hypot(state.player.dirX, state.player.dirY) || 1;
    return (dx * state.player.dirX + dy * state.player.dirY) / (dist * len) > 0.55;
  }
  function isActive(it) {
    const f = state.flags;
    switch (it.id) {
      case 'fuse_1031': return !f.fuse_done;
      case 'ku_1034': return !!f.talisman_given && !f.chenchen_saved;
      case 'altar_1034': return !!f.chenchen_saved && !f.patch_p2;
      case 'blackbox_final': return !!f.family_restored;
      case 'xuqin': return !!f.no_look_done;
      case 'xuqin_kitchen': return !!f.xq_friend;
      case 'den_1064': return !!f.xq_friend && !f.six_1064_cleared;
      case 'needle_1062': return !!f.six_1064_cleared && !f.six_1062_cleared;
      case 'loot_1061': return !!f.six_1062_cleared && !f.six_explored;
      case 'ying_bed': return !f.ying_clues && !f.ying_bed_done;
      case 'ying_diary': return !f.ying_clues && !f.ying_diary_done;
      case 'ying_doll': return !f.ying_clues && !f.ying_doll_done;
      case 'trial_1091': return !f.warden_done;
      case 'wall_map': return !!f.warden_done && !f.map_unlocked;
      case 'desk_1101': return !!f.map_unlocked && !f.loot_1101;
      case 'patch_1021': return !f.patch_p1;
      default: return true;
    }
  }
  function getLabel(it) {
    const f = state.flags;
    switch (it.id) {
      case 'helmet_1044': return f.tv_done ? '退出游戏，回到表世界' : '查看游戏头盔（退出键目前是灰色的）';
      case 'headset_home': return f.visited_apt ? (f.family_restored && f.real_truth && !f.final_choice_done ? '戴上头盔，回1044打开黑盒' : '戴上头盔，回到一号公寓') : '戴上头盔，进入《完美人生》';
      case 'tv_1044': return f.tv_done ? '再看一眼44台' : '打开老式电视（44台）';
      case 'mirror_1044': return f.eight_song ? '再看一眼水雾镜' : '查看卫生间的水雾镜';
      case 'deep_1044': return f.family_restored ? '看向最深处卧室（家人们在里面）' : '查看最深处卧室的门';
      case 'bed_1044': return '在旧床上休息（存档）';
      case 'icebox_1031': return f.meng_truth ? '查看冰柜与烂书' : '查看上锁的卧室';
      case 'ying_gift': return (f.ying_clues && f.goldfish && !f.yingyue_done) ? '把生日礼物交给应月' : f.yingyue_done ? '看看应月和金鱼' : '查看空鱼缸';
      case 'xuqin': return f.xq_friend ? '和徐琴聊聊' : '和徐琴说话';
      case 'muppet_1094': return f.warden_done ? '看看戴面具的木偶' : '靠近戴面具的木偶';
      case 'lixue': return hasPendingReport() ? '和厉雪交谈（有新的发现）' : '和厉雪交谈';
      case 'huangying': return f.chat_444 ? '和黄赢聊聊444聊天室' : '和黄赢交谈';
      case 'jiangyi': return f.film_job ? '和姜义导演聊聊电影' : '和姜义导演交谈（试镜）';
      case 'wei_grandpa': return f.know_wei_wish ? '和魏有福的父亲聊聊' : '和魏有福的父亲交谈';
      case 'headset_home': return it.label;
      case 'mirror_1074': return f.mirror_done ? '再看一眼1074的镜子' : '触碰1074的等身镜';
      case 'eat_room_1051': return '靠近1051的黑暗';
      default: return it.label;
    }
  }
  function isInteractableActiveById(id) {
    if (!id) return false;
    for (const map of ['apartment', 'realworld']) {
      const it = (D.INTERACTABLES[map] || []).find(i => i.id === id);
      if (it) return !!isActive(it);
    }
    return false;
  }
  function nearestInteractable() {
    const p = state.player; const cands = [];
    for (const it of D.INTERACTABLES[state.map] || []) {
      if (!isActive(it)) continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d <= it.r) cands.push({ obj: Object.assign({}, it, { promptLabel: getLabel(it) }), d });
    }
    if (lightOn()) {
      for (const e of D.ECHOES) {
        if (!echoRevealed(e)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= 62) cands.push({ obj: { id: 'echo_' + e.id, kind: 'echo', echo: e, x: e.x, y: e.y, r: 62, promptLabel: '拾取回响 · ' + e.title }, d });
      }
    }
    if (!cands.length) return null;
    // 第一人称：多个目标同时在范围内时，优先视线正前方的那一个；否则退回最近的一个。
    const fx = Number(p.dirX) || 0, fy = Number(p.dirY) || -1;
    let best = null, bs = Infinity;
    for (const c of cands) {
      const dx = c.obj.x - p.x, dy = c.obj.y - p.y, len = Math.hypot(dx, dy) || 1;
      const dot = (dx * fx + dy * fy) / len;
      const score = c.d - (dot > 0.15 ? 42 : 0);
      if (score < bs) { bs = score; best = c.obj; }
    }
    return best;
  }
  function interact() {
    if (ui.screen !== 'playing' || ui.modal || ui.dialog) return;
    const it = runtime.nearest || nearestInteractable();
    if (!it) return;
    runtime.prompt = null;
    handleInteract(it);
  }
  function pickEcho(echo) {
    if (state.echoes.includes(echo.id)) return;
    state.echoes.push(echo.id); state.currency += 1; state.stats.echoesFound = state.echoes.length;
    A.ui('pickup');
    showToast('拾得回响 · ' + echo.title, 'teal', `香火 +1 · 已收录 ${state.echoes.length}/${D.ECHOES.length} · ${echo.zone}`);
    saveGame(false); updateHUD(true);
    startDialog('回响 · ' + echo.title, [echo.text]);
  }

  // ============================================================
  // 数值、物品、提示
  // ============================================================
  function damageSanity(n) {
    state.sanity = clamp(state.sanity - n, 0, 100);
    A.ui('fail');
    showToast(`精神阈值 -${n}`, 'red', `当前 ${round(state.sanity)} / 100`);
    updateHUD(true);
  }
  function healSanity(n) { state.sanity = clamp(state.sanity + n, 0, 100); }
  function markDoc(id, silent) {
    const d = D.DOCS.find(x => x.id === id);
    if (!d) return;
    if (!state.flags[d.flag]) {
      state.flags[d.flag] = true;
      if (!silent) showToast('线索已记入手记', 'teal', d.title);
    }
  }
  function grantPatch(id, silent) {
    const p = patchById(id); if (!p || state.flags[p.flag]) return false;
    state.flags[p.flag] = true;
    if (!silent) {
      A.ui('pickup');
      showToast(`找回${p.name}`, 'gold', `拼图 ${patchesCount()} / 7 · 愿 ${p.victim} 的名字被记住`);
      saveGame(false); updateHUD(true);
    }
    return true;
  }
  function collectPatch(id, lines, onEnd) {
    const p = patchById(id); if (!p || state.flags[p.flag]) return;
    state.flags[p.flag] = true; state.currency += 1;
    A.ui('pickup');
    showToast(`找回${p.name}`, 'gold', `拼图 ${patchesCount()} / 7 · 香火 +1`);
    saveGame(false); updateHUD(true);
    startDialog('人体拼图 · ' + p.victim, lines || [p.desc, `（${p.age} · ${p.loc}）`], onEnd);
  }
  function itemDef(id) { return D.SHOP_ITEMS.find(x => x.id === id); }
  function useItem(id, fromModal) {
    const it = itemDef(id); if (!it) return;
    if ((state.inventory[id] || 0) <= 0) { A.ui('deny'); if (!fromModal) showToast(`没有${it.name}了`, 'red', '可在 1052 徐琴的灶台用香火兑换。'); return; }
    if (!it.usable) { A.ui('deny'); return; }
    const before = { s: state.sanity, b: state.battery };
    state.inventory[id]--;
    if (id === 'candle') { state.battery = Math.min(state.batteryMax, state.battery + 80); state.flashlight = true; A.ui('power'); showToast('点燃了一支红烛', 'gold', `烛光 +${round(state.battery - before.b)}（${round(state.battery)} / ${state.batteryMax}）`); }
    else if (id === 'soup') { state.sanity = Math.min(100, state.sanity + 35); A.ui('pickup'); showToast('喝下了安神汤', 'teal', `精神阈值 +${round(state.sanity - before.s)}`); }
    else if (id === 'special') {
      state.sanity = Math.min(100, state.sanity + 60);
      if (!state.flags.ate_special) { state.attrs.charm = Math.max(-20, state.attrs.charm - 1); state.flags.ate_special = true; }
      A.ui('pickup'); showToast('吃下了徐琴的招牌菜', 'gold', `精神阈值 +${round(state.sanity - before.s)} · 魅力 -1`);
    }
    saveGame(false); updateHUD(true);
  }
  function buyItem(id) {
    const it = itemDef(id); if (!it) return;
    if (state.currency < it.price) { A.ui('fail'); showToast('香火不够', 'red', `还差 ${it.price - state.currency} 点香火。楼道与房间里藏着发着微光的“回响”。`); return; }
    state.currency -= it.price; state.inventory[id] = (state.inventory[id] || 0) + 1;
    A.ui('buy'); showToast('换到了 ' + it.name, 'gold', `香火 -${it.price} · 现有 ${state.inventory[id]} 份`);
    saveGame(false); updateHUD(true);
  }
  function toggleFlashlight() {
    if (state.battery <= 0) { A.ui('deny'); showToast('手电没有电了', 'red', '按 1 用红烛接续火光，或去徐琴那里换红烛。'); return; }
    state.flashlight = !state.flashlight; A.ui(state.flashlight ? 'power' : 'off'); saveGame(false); updateHUD(true);
  }
  function toggleCrouch() { state.crouch = !state.crouch; A.ui('click'); updateHUD(true); }
  function ringState() {
    if (!state.flags.ring) return null;
    const p = state.player;
    if (state.map !== 'apartment') return '温热';
    let minD = 9999;
    for (const w of runtime.watchers) { if (Math.abs(w.y - p.y) < 520) minD = Math.min(minD, Math.hypot(w.x - p.x, w.y - p.y)); }
    if (state.flags.tv_done && !state.flags.family_restored) minD = Math.min(minD, Math.hypot(440 - p.x, 3695 - p.y) * 1.35 + 70);
    if (minD < 155) return '冻痛'; if (minD < 290) return '刺骨'; if (minD < 510) return '发寒';
    return '微凉';
  }

  // ============================================================
  // 目标与 HUD
  // ============================================================
  function pendingReports() {
    const f = state.flags, out = [];
    if (f.meng_truth && !f.case_meng) out.push('meng');
    if (f.eight_song && !f.case_forest) out.push('forest');
    if (f.ying_clues && !f.goldfish) out.push('ying');
    if (f.case_meng && f.case_forest && f.case_yingyue && !f.real_truth) out.push('final');
    return out;
  }
  function hasPendingReport() { return pendingReports().length > 0; }
  function deepObjective() {
    const f = state.flags, n = patchesCount();
    if (!f.tv_done) return f.know_wei_wish ? '在1044客厅，完成新手任务「看电视」' : '退出游戏，去北街21号院问问魏有福的父亲';
    if (!f.meng_truth) {
      if (!f.fuse_done) return '去三楼1031，帮孟诗换好保险丝';
      if (!f.talisman_given) return '再和1031的孟诗聊聊';
      if (!f.chenchen_saved) return '去对面1034，把晨晨找回来';
      return '回1031，听孟诗说出上锁卧室的秘密';
    }
    if (!f.no_look_done) return '往五楼走：四楼与五楼之间的楼梯转角……不要回头';
    if (!f.xq_friend) return '去1052，赴徐琴的饭局';
    if (!f.six_explored) return '探索六楼：清空1064与1062，再搜查1061/1063';
    if (!f.mirror_done) return '去七楼1074，触碰那面等身镜';
    if (!f.yingyue_done) {
      if (!f.ying_clues) return '去八楼1084，查清瞳屋的三条线索';
      if (!f.goldfish) return '退出游戏，把应月的线索告诉厉雪';
      return '带着鱼缸回1084，交给应月';
    }
    if (!f.warden_done) return n < 5 ? `找回散落的拼图（${n}/7）：六楼杂物柜、瞳屋……` : '去九楼1091，接受楼长的试炼';
    if (!f.map_unlocked) return '去十楼1101，看看楼长旧居';
    if (!f.family_restored) return n >= 7 ? '带着七块拼图，回到1044最深处卧室' : `找回剩余的拼图（${n}/7）`;
    if (!f.real_truth) return '退出游戏，回派出所找厉雪收网';
    return '回到1044，打开黑盒，做出最后的选择';
  }
  function realObjective() {
    const f = state.flags;
    if (!f.visited_apt) return f.know_wei_wish ? '回到出租屋，戴上头盔进入《完美人生》' : '去北街21号院，拜访魏有福的父亲（或回出租屋戴上头盔）';
    const r = pendingReports();
    if (r.length) {
      const map = { meng: '去幸福路派出所找厉雪：汇报孟诗的发现', forest: '去幸福路派出所找厉雪：汇报八号的短歌', ying: '去幸福路派出所找厉雪：汇报应月的线索', final: '去幸福路派出所找厉雪：收网 · 双生花' };
      return map[r[0]];
    }
    if (f.family_restored && f.real_truth) return '回到出租屋，戴上头盔，回1044打开黑盒';
    return '回到出租屋，戴上头盔，继续探索一号公寓';
  }
  function getObjective() { return state.map === 'realworld' ? realObjective() : deepObjective(); }

  function updateHUD(force) {
    if ((ui.screen !== 'playing' && ui.screen !== 'dialog') && !force) return;
    const loc = locationInfo();
    const kicker = hud.querySelector('.hud-kicker'); if (kicker) kicker.textContent = state.map === 'apartment' ? '里世界 · 当前楼层' : '表世界 · 新沪老城区';
    $('zoneName').textContent = loc.name; $('zoneSub').textContent = loc.sub; $('clock').textContent = formatClock(state.worldMinutes);
    $('objectiveText').textContent = getObjective();
    const objSmall = hud.querySelector('.hud-objective small'); if (objSmall) objSmall.textContent = '当前目标';
    $('sanityNum').textContent = String(round(state.sanity)); $('batteryNum').textContent = String(round(state.battery));
    $('sanityFill').style.width = clamp(state.sanity, 0, 100) + '%'; $('batteryFill').style.width = clamp(state.battery / state.batteryMax * 100, 0, 100) + '%';
    const pips = D.PATCHES.map(p => state.flags[p.flag] ? '◆' : '◇').join(' ');
    const pi = $('relicPips'); pi.textContent = pips; pi.title = `人体拼图 ${patchesCount()} / 7`;
    $('currencyText').textContent = `香火 ${state.currency}`;
    const ls = $('lightState'); ls.textContent = lightOn() ? '手电 开' : '手电 关'; ls.classList.toggle('on', lightOn());
    $('stealthState').textContent = state.crouch ? (state.flags.skill_hide ? '捉迷藏 · 潜行' : '潜行') : '站立';
    const cs = $('charmState'); const rr = ringState();
    if (rr) { cs.textContent = `戒指 · ${rr}`; cs.classList.remove('hidden'); cs.classList.toggle('cold', rr === '冻痛' || rr === '刺骨'); }
    else if (state.flags.talisman_given && !state.flags.talisman_broken) { cs.textContent = '护身符 · 在身'; cs.classList.remove('hidden', 'cold'); }
    else cs.classList.add('hidden');
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !runtime.chase);
    if (ui.screen === 'playing' || ui.screen === 'dialog') hud.classList.remove('hidden'); else hud.classList.add('hidden');
  }

  // ============================================================
  // 对话系统
  // ============================================================
  function lineOf(d) { const l = d.lines[d.index]; return typeof l === 'string' ? { s: d.speaker, t: l } : { s: l.s || d.speaker, t: l.t || '' }; }
  function renderDialogLine() {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d); dialogSpeaker.textContent = l.s; dialogText.textContent = l.t.slice(0, Math.floor(d.shown));
    const btn = $('dialogNext'); if (btn) btn.style.opacity = d.shown >= l.t.length ? '1' : '0.35';
  }
  function startDialog(speaker, lines, onEnd) {
    if (pointerLocked && use3D && ui.screen === 'playing') runtime.wantResumeLock = true;
    releasePointerLock();
    const ls = (lines || []).map(x => typeof x === 'string' ? { s: speaker, t: x } : x);
    ui.dialog = { speaker, lines: ls.length ? ls : [{ s: speaker, t: '' }], index: 0, shown: 0, onEnd: onEnd || null };
    ui.screen = 'dialog'; clearKeys(); runtime.prompt = null;
    dialogBox.classList.remove('hidden'); renderDialogLine(); A.ui('open');
  }
  function updateDialog(dt) {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d);
    if (d.shown < l.t.length) { d.shown = Math.min(l.t.length, d.shown + dt * 58); renderDialogLine(); }
  }
  function advanceDialog() {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d);
    if (d.shown < l.t.length) { d.shown = l.t.length; renderDialogLine(); return; }
    if (d.index + 1 < d.lines.length) { d.index++; d.shown = 0; A.ui('click'); renderDialogLine(); return; }
    endDialog();
  }
  function endDialog() {
    const d = ui.dialog; if (!d) return;
    dialogBox.classList.add('hidden'); dialogText.textContent = ''; ui.dialog = null;
    if (ui.screen === 'dialog') ui.screen = 'playing';
    A.ui('close'); clearKeys();
    if (d.onEnd) { try { d.onEnd(); } catch (e) { console.error('对话回调出错', e); showToast('剧情回调出错：' + e.message, 'red'); } }
    updateHUD(true);
    // 若对话回调又打开了下一段对话或选择框，这里会自动跳过；等真正回到可操作状态时再接回鼠标锁定
    maybeResumePointerLock();
  }

  // ============================================================
  // 模态框：选择 / 确认 / 暂停 / 手记 / 地图 / 帮助 / 回廊 / 商店 / 结局
  // ============================================================
  function openModal(obj) {
    if (pointerLocked && use3D && ui.screen === 'playing') runtime.wantResumeLock = true;
    releasePointerLock();
    ui.modal = Object.assign({}, obj);
    clearKeys(); runtime.prompt = null; runtime.nearest = null;
    renderModal(); modalLayer.classList.remove('hidden');
    if (!obj.silent) A.ui('open');
  }
  function closeModal(silent) {
    if (!ui.modal) return;
    const m = ui.modal; ui.modal = null;
    if (m.type === 'mirror') ui.mirror = null;
    if (m.type === 'trial') ui.trial = null;
    modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; modalCard.className = 'modal-card'; clearKeys();
    if (!silent) A.ui('close'); runtime.hudT = 0; updateHUD(true);
    // 延迟到当前事件处理结束：选择框关闭后常会紧接着进入下一段对话或另一个模态框，避免闪烁式抢锁
    setTimeout(maybeResumePointerLock, 0);
  }
  function showChoice(spec) {
    openModal({ type: 'choice', spec, silent: !!ui.modal && ui.modal.type === 'choice' });
  }
  function openConfirm(opts) { openModal({ type: 'confirm', title: opts.title, body: opts.body, confirmLabel: opts.confirmLabel || '确定', danger: !!opts.danger, confirmAction: opts.confirmAction || '', onConfirm: opts.onConfirm || null }); }

  function modalHead(kicker, title, sub, closable) {
    return `<div class="modal-head"><div><div class="mh-kicker">${esc(kicker || '')}</div><h2>${esc(title || '')}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${closable === false ? '' : '<button class="modal-x" data-action="close-modal" aria-label="关闭">×</button>'}</div>`;
  }
  function choiceHTML(m) {
    const s = m.spec;
    const opts = s.choices.map((c, i) => `<button class="choice-btn ${c.true ? 'true-choice' : ''}" data-action="choice-pick" data-index="${i}" ${c.disabled ? 'disabled' : ''}><span class="choice-num">${i + 1}</span><span class="choice-body"><strong>${esc(c.label)}</strong>${c.desc ? `<em>${esc(c.desc)}</em>` : ''}</span></button>`).join('');
    return modalHead(s.kicker || '选择', s.title || '', s.sub || '', !s.lockClose) + `<div class="modal-body"><div class="choice-text">${nl2br(s.body || '')}</div><div class="choice-list">${opts}</div></div>${s.foot ? `<div class="modal-foot"><span class="foot-note">${esc(s.foot)}</span></div>` : ''}`;
  }
  function confirmHTML(m) {
    return modalHead('请确认', m.title || '确认', '', true) + `<div class="modal-body"><div class="confirm-body">${nl2br(m.body || '')}</div></div><div class="modal-foot"><span class="foot-note">此操作不会影响结局图鉴</span><div class="foot-actions"><button class="ghost-btn" data-action="close-modal">取消</button><button class="solid-btn ${m.danger ? 'danger' : ''}" data-action="confirm-accept">${esc(m.confirmLabel)}</button></div></div>`;
  }
  function helpHTML() {
    return modalHead('Perfect Life · 一号公寓', '生存须知', '《我的治愈系游戏》前一百章 · 非商业同人互动作品', true) + `<div class="modal-body"><div class="help-grid">
      <div class="help-block"><h4>第一人称 3D 大世界</h4><p>进入游戏后，<b>点击画面锁定鼠标</b>：移动鼠标环视，<b>W/S</b> 沿视线前进/后退，<b>A/D</b> 横移，<b>Shift</b> 奔跑、<b>C</b> 蹲下。看到金色菱形或准星朝向附近目标时按 <b>E</b> 交互。打开对话、手记、地图或选择界面时鼠标会自动释放；关闭后会<b>自动重新锁定鼠标</b>继续环视，不需要每段对话后都点一次画面。若浏览器拒绝锁定鼠标，可再次点击画面，或按住左键在画面上拖动来环视。</p></div>
      <div class="help-block"><h4>双世界</h4><p>白天在「表世界 · 新沪老城区」第一人称走在百余米的现实街区查案、问人、演戏；夜里回到出租屋戴上头盔，进入「里世界 · 幸福小区一号公寓」十层纵向 3D 鬼楼，亲自走上楼梯。两边的线索互相解锁：魏有福的心愿、冰柜里的秘密、八号的短歌、应月的生日礼物，都要跨世界带话。</p></div>
      <div class="help-block"><h4>退出规则</h4><p>里世界里，游戏时长超过三小时并至少完成一件任务后，才能从 1044 的游戏头盔退出；第一次只能先在 1044 完成「看电视」。任务没做完、时间没到，退出键是灰色的。在没有路灯的楼梯间，无面鬼会循声而来。</p></div>
      <div class="help-block"><h4>手电与戒指</h4><p><b>F</b> 开关手电。3D 视角里只有手电锥光能照出「回响」与暗处细节，按 <b>E</b> 拾取；离鬼怪越近，房东的戒指越冷（微凉→发寒→刺骨→冻痛），HUD 第三枚胶囊实时显示。关灯潜行能省烛光，也能缩小无面鬼的察觉距离。</p></div>
      <div class="help-block"><h4>不要回头</h4><p><b>C</b> 蹲下潜行。学会「捉迷藏」后，蹲下更难被无面鬼发现。奔跑会发出更响的脚步声；被追时不要直线逃跑：转身钻进房间、离开视线，它就会回到楼梯间巡逻。被抓会在 1044 旧床惊醒，扣精神阈值。</p></div>
      <div class="help-block"><h4>七块拼图</h4><p>F级血色任务「人体拼图」的七块残躯，散落在 2F、3F、6F、8F、9F。它们既是任务道具，也是七位被害人的姓名。收集进度显示在 HUD 右上的七个菱形里，拼图与文档可在手记（Tab / J）里回看。</p></div>
      <div class="help-block"><h4>人生图谱</h4><p>倾听、陪伴与守住承诺会提升友善度。徐琴的友谊开启六楼与灶台；贺雨槐、孟诗、应月、魏有福……不是所有鬼都需要被消灭。真结局需要完成现实调查，并在终章同时打开黑盒的两面。</p></div>
    </div><div class="help-keys"><span><kbd>鼠标</kbd>第一人称环视（点击画面锁定）</span><span><kbd>WASD</kbd>前进 / 后退 / 横移</span><span><kbd>E</kbd>交互 / 对话</span><span><kbd>F</kbd>手电</span><span><kbd>C</kbd>潜行</span><span><kbd>Shift</kbd>奔跑</span><span><kbd>M</kbd>地图</span><span><kbd>Tab / J</kbd>手记</span><span><kbd>1</kbd>红烛</span><span><kbd>2</kbd>安神汤</span><span><kbd>3</kbd>招牌菜</span><span><kbd>Esc</kbd>暂停</span></div></div>`;
  }
  function galleryHTML() {
    const cards = D.ENDING_META.map(e => { const un = meta.endings.includes(e.id); return `<div class="gallery-card ${un ? 'unlocked' : 'locked'}"><div class="gallery-no">${esc(e.no)}</div><h3>${un ? esc(e.name) : '？？？'}</h3><p>${un ? esc(e.desc) : '尚未抵达的结局。'}</p></div>`; }).join('');
    return modalHead('结局回廊', '你留下了什么？', `已解锁 ${meta.endings.length} / 3`, true) + `<div class="modal-body"><div class="gallery-grid">${cards}</div><div class="save-line" style="margin-top:18px"><span class="save-dot"></span><span>结局图鉴会随本地存档保留。重新开始不会清空它。</span></div></div>`;
  }
  function pauseHTML() {
    const au = A.getState();
    return modalHead('暂停', '一号公寓 · 静谧时刻', state.map === 'apartment' ? `里世界 · ${formatClock(state.worldMinutes)} · 停留 ${formatTime(state.playTime)}` : `表世界 · 已游戏 ${formatTime(state.playTime)}`, true) + `<div class="modal-body"><div class="pause-grid"><div class="pause-menu"><button class="ghost-btn" data-action="resume">继续探索</button><button class="ghost-btn" data-action="open-journal-from-pause">打开手记</button><button class="ghost-btn" data-action="open-map-from-pause">查看地图</button><button class="ghost-btn" data-action="open-help-from-pause">生存须知</button><button class="ghost-btn" data-action="save-now">保存进度</button><button class="ghost-btn" data-action="return-title">保存并回到标题</button><button class="ghost-btn" data-action="restart">重新开始游戏</button></div><div class="settings-box"><h3>声音</h3><div class="setting-row"><span>环境音量</span><input id="volSlider" type="range" min="0" max="100" value="${Math.round((au.volume || 0.6) * 100)}"></div><div class="setting-row"><span>程序化环境音</span><button class="ghost-btn small" data-action="toggle-sound">${au.muted ? '已静音 · 点击恢复' : '已开启 · 点击静音'}</button></div><p class="setting-note">本作使用 WebAudio 程序化生成的楼道回声、雨声、心跳与脚步，不加载任何外部音频文件。建议佩戴耳机。</p><div class="save-line"><span class="save-dot"></span><span>${hasSave() ? '本地存档可用' : '尚未写入存档'}</span></div></div></div></div>`;
  }

  // ---------- 手记 ----------
  function questList() {
    const f = state.flags;
    return [
      { name: '现实 · 魏有福的未了心愿', zone: '表世界 · 北街21号院', desc: '在戴上头盔之前或第一次任务卡住时，去拜访魏有福的父亲。你想演好一个死者，至少要先知道他挂念什么。', clue: '补办婚礼、听阿美说话、抓住凶手。', done: !!f.know_wei_wish },
      { name: 'G级新手任务 · 看电视', zone: '四楼 1044', desc: '关上灯，打开老式电视，调到 44 台。看满三十分钟，不要随意把视线离开屏幕。', clue: f.tv_done ? '已完成。奖励：房东的戒指、房东的钥匙、小号人蛹。' : '用魏有福的口吻安抚屏幕里的脸；门外那位“邻居”，也可以请进来。', done: !!f.tv_done },
      { name: '四楼 044 · 水雾镜', zone: '1044 卫生间', desc: '完成看电视任务后，看看卫生间的水雾镜。七张脸、一个无名女孩，还有一首断断续续的短歌。', clue: f.eight_song ? '已记下《八号的短歌》。把森林、黑房子、新衣服和翅膀告诉厉雪。' : '先完成看电视任务。', done: !!f.eight_song },
      { name: '三楼 · 孟诗的保险丝', zone: '1031 孟诗家', desc: '阿婆请你吃饺子，可客厅的灯坏了。帮她把墙上的保险丝换好。', clue: f.fuse_done ? '灯亮了。可阿婆说，最好还是点着红烛。' : '保险丝盒在 1031 左侧墙上。', done: !!f.fuse_done },
      { name: 'G级普通任务 · 倾听和陪伴', zone: '1031 → 1034', desc: '接过孟诗母亲留下的护身符，去对面 1034 把晨晨带回来。', clue: f.meng_truth ? '孟诗已把冰柜里的秘密告诉你。' : f.chenchen_saved ? '晨晨救回来了。回1031听孟诗说上锁卧室里的事。' : f.talisman_given ? '护身符握在手里。对面 1034 满地符纸，一个矮小黑影在灵坛上。' : '换好保险丝后，再找孟诗聊聊。', done: !!f.meng_truth },
      { name: 'G级隐藏任务 · 不要回头', zone: '4F—5F 楼梯转角', desc: '深夜的楼梯间里，有人用“老朋友”的声音在背后叫你的名字。十五分钟内，不要下楼，不要回头。', clue: f.no_look_done ? '完成度超过100%。隐藏职业「午夜屠夫」资格已开启。' : f.meng_truth ? '去四楼与五楼之间的楼梯井。听到声音后——别回头。' : '先从孟诗那里问出楼里的规矩。', done: !!f.no_look_done },
      { name: '五楼 · 徐琴的饭局', zone: '1052 徐琴的房间', desc: '“请吃饭的漂亮姐姐？”红眼睛、红嘴唇、满桌刀叉。她是疯子，也是楼里少数愿意护着你的人。', clue: f.xq_friend ? '她最近叫徐琴。灶台解锁，六楼的楼梯口不再被外来者堵死。' : '完成「不要回头」后，她会开门请你吃饭。', done: !!f.xq_friend },
      { name: 'G级主线 · 探索六楼', zone: '六楼 1064 / 1062 / 1061 / 1063', desc: '徐琴回来之前，六个外来者把这里当成了猎场。用饵把虫楼和瘦疤男引到楼梯口，再收拾针筒男，最后搜干净两间杂物房。', clue: f.six_explored ? '六楼清空。天堂电影院工作证、被诅咒的合照、血袋与第三块拼图已到手。' : f.six_1062_cleared ? '只剩搜 1061/1063 的杂物柜了。' : f.six_1064_cleared ? '1064 已清空。去1062看看那个拿针筒的人。' : '先去1064敲门，用那枚人蛹把它们引下去。', done: !!f.six_explored },
      { name: 'G级隐藏任务 · 镜神的游戏', zone: '七楼 1074 镜屋', desc: '你哭它也哭，你笑它也笑。照不出人的等身镜要求你按顺序做表情，坚持两轮，再做一个它学不会的表情。', clue: f.mirror_done ? '镜神的祝福：镜子类诅咒物品抗性 +30。七至八楼的台阶通了。' : '看清算式的先后顺序，按部就班地模仿；最后想想什么表情它学不会。', done: !!f.mirror_done },
      { name: 'G级隐藏任务 · 瞳屋', zone: '八楼 1084 眼中屋', desc: '到处都是眼睛的房子。床底的抓痕、画册与日记、头发编成的娃娃——查清应月是谁，再把父母留下的“生日礼物”交给她。', clue: f.yingyue_done ? '应月安静下来。获得「孩子王」与第四、第五块拼图。' : f.ying_clues ? (f.goldfish ? '带上金鱼鱼缸，回到1084交给应月。' : '把应月的线索告诉厉雪，她能查到“生日礼物”是什么。') : '找到三条线索：床底、日记、头发娃娃。', done: !!f.yingyue_done },
      { name: 'F级管理者任务 · 楼长', zone: '九楼 1091', desc: '杀死这个房间里所有的鬼，并救下所有的人。进入上任楼长的记忆，死亡会带走记忆；记住你的名字，记住你为什么来。', clue: f.warden_done ? '你死了 ${state.stats.trialDeaths || 45} 次，又站了起来。F级称号「楼长」、天赋「招魂」，以及九楼最后两块拼图。' : '至少五块拼图才能顶住九楼的怨气。', done: !!f.warden_done },
      { name: '十楼 · 1101 的遗产', zone: '十楼 1101 楼长旧居', desc: '墙上有一幅手绘地图，红笔圈起了益民私立学院和远处一个红问号：出口？', clue: f.map_unlocked ? '游戏地图已解锁。书桌上的遗物还等着你。' : '完成楼长试炼后，十楼的台阶才会放你上去。', done: !!f.map_unlocked },
      { name: 'F级血色任务 · 人体拼图', zone: '各楼层 → 1044 最深处卧室', desc: '三天内集齐散落在七个房间的七块拼图。可最后一晚你才明白：第八位死者不是碎片，而是一个完整的人。', clue: `当前拼图 ${patchesCount()} / 7。` + (f.family_restored ? '七人已经找回自己的名字。系统认定：你们是家人。' : patchesCount() >= 7 ? '七块拼图已齐。回1044最深处卧室。' : '低层三块（2F/3F/6F），八楼两块（瞳屋），九楼两块（楼长试炼）。'), done: !!f.family_restored },
      { name: '现实 · 三段真相与收网', zone: '幸福路派出所 · 厉雪', desc: '孟诗的冰柜、八号的短歌、应月的生日礼物。把游戏里看到的一切告诉厉雪，让现实的法律给出它的结局。', clue: `${f.case_meng ? '✓' : '○'} 孟诗冰柜　${f.case_forest ? '✓' : '○'} 八号短歌　${f.case_yingyue ? '✓' : '○'} 应月线索　${f.real_truth ? '✓' : '○'} 收网《双生花》`, done: !!f.real_truth },
      { name: '终章 · 黑盒的两面', zone: '四楼 1044 客厅', desc: '上任楼长选了反面，失败了。黑盒里还有一只黑盒。每提升一级管理者，就能打开一层。', clue: f.family_restored ? (f.real_truth ? '回到1044，打开黑盒。两面都已备好答案。' : '先回表世界完成厉雪的收网，再回1044打开黑盒。') : '先找回七位家人。', done: !!f.final_choice_done }
    ];
  }
  function journalTasksHTML() {
    const qs = questList();
    const cards = qs.map(q => `<div class="quest-card ${q.done ? 'done' : ''}"><div class="quest-icon">${q.done ? '✓' : '◇'}</div><div class="quest-body"><div class="quest-top"><span class="quest-name">${esc(q.name)}</span><span class="quest-zone">${esc(q.zone)}</span><span class="quest-status">${q.done ? '已完成' : '进行中'}</span></div><div class="quest-desc">${esc(q.desc)}</div><div class="quest-clue">${q.clue}</div></div></div>`).join('');
    return `<h3 class="jc-title">一号公寓 · 住户手记</h3><p class="jc-sub">主线与调查会自动记在这里。没有固定的顺序，但有些门，需要你先在另一层楼敲响。</p><div class="jc-section"><h4>任务 ${qs.filter(q => q.done).length} / ${qs.length}</h4>${cards}</div>`;
  }
  function journalProfileHTML() {
    const f = state.flags, lv = calcLevel();
    const attrs = [['等级', lv], ['权限编号', '00000'], ['职业', '无'], ['体力', calcBody()], ['脑力', D.PROFILE.brain], ['魅力', state.attrs.charm], ['幸运', D.PROFILE.luck], ['恶念', 0], ['精神阈值', round(state.sanity) + ' / 100']];
    const attrHTML = attrs.map(a => `<div class="attr-card"><span>${esc(a[0])}</span><b>${esc(a[1])}</b></div>`).join('');
    const talents = [`回魂（未知等级 · 效果未知）`];
    if (f.skill_hide) talents.push('捉迷藏（专属被动 · 蹲下时更难被无面鬼发现）');
    if (f.midnight_butcher) talents.push('隐藏职业资格 · 午夜屠夫（十级前击杀十名外来者）');
    if (f.skill_mirror_bless) talents.push('镜神的祝福（专属被动 · 镜子类诅咒抗性 +30）');
    if (f.skill_childking) talents.push('孩子王（专属被动 · 容易获得孩子的信任）');
    if (f.warden_title) talents.push('F级管理者称号 · 楼长（常住居民友善度 +10，可携友好住户外出）');
    if (f.skill_zhaohun) talents.push('招魂（可成长 F 级管理者天赋 · 每晚一次，有概率呼唤撞灵体质的玩家）');
    if (f.skill_touch) talents.push('触摸灵魂深处的秘密（F级能力 · 低级二级）');
    const skills = ['中级演技', '初级厨艺'];
    if (f.film_job) skills.push('《恶之花》· 魏有福 / 反派示范');
    if (f.film_upgraded || f.real_truth) skills.push('高级演技 · 《双生花》一人分饰孟长喜与孟长安');
    const nei = [];
    if (f.met_meng || f.fuse_done) nei.push(['孟诗（稍许遗憾）', '老人有一颗善良的心。她觉得自己亏欠这个世界，亏欠了很多人——奉献型人格。']);
    if (f.chenchen_saved) nei.push(['贺雨槐（哭）', '1034 的瘦小黑影。他喜欢捉迷藏，讨厌自己的名字被父亲提起。你答应过陪他玩。']);
    if (f.xq_friend) nei.push(['徐琴（诅咒聚合体）', '原有人格已崩坏，认知错乱，处在危险状态，不断追求极致味道。她把名字借给了你。']);
    if (f.ying_clues || f.yingyue_done) nei.push(['应月（瞳屋）', f.yingyue_done ? '穿红裙、有先天眼疾的小女孩。她抱着金鱼缸，把明美纸人收在枕边，安静地等你兑现承诺。' : '到处都是她的眼睛。她要的不是复仇，是有人记起她的生日。']);
    const fam = f.family_restored ? ['魏有福', '阿美', '崔天赐', '崔彩依', '肖晴', '张灵梵', '谷烨', '小八（八号）'] : [];
    return `<h3 class="jc-title">韩非 · 游戏档案</h3><p class="jc-sub">“编号0000，权限等级00000。初代管理员账号已激活。”——你一直没弄清楚，为什么选中你。</p><div class="attr-grid">${attrHTML}</div>
      <div class="jc-section"><h4>技能</h4><div class="tag-wrap">${skills.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div></div>
      <div class="jc-section"><h4>天赋与被动</h4><div class="tag-wrap">${talents.map(s => `<span class="tag teal">${esc(s)}</span>`).join('')}</div></div>
      <div class="jc-section"><h4>人生图谱 · 邻居</h4>${nei.length ? nei.map(n => `<div class="kin-card"><b>${esc(n[0])}</b><p>${esc(n[1])}</p></div>`).join('') : '<p class="jc-empty">邻居栏还是空的。系统说，和睦的邻里关系是完美人生的第一步。</p>'}</div>
      <div class="jc-section"><h4>人生图谱 · 家人</h4>${fam.length ? `<div class="tag-wrap">${fam.map(n => `<span class="tag family">${esc(n)}</span>`).join('')}</div><p class="kin-note">“原来在这个世界，我也有家人了。”</p>` : '<p class="jc-empty">家人栏：空。你已经很久没有想起这个词了。</p>'}</div>
      <div class="jc-section"><h4>黑盒</h4><div class="kin-card"><b>${f.warden_done ? '盒中盒 · 已打开两层' : '仍在意识的最深处'}</b><p>${f.warden_done ? '上任楼长把黑盒放进你的心口。每提升一级管理者，就能打开一层。走到最后的人，才知道里面藏着什么。' : '只有最不幸的人，才会拥有黑盒。'}</p></div></div>`;
  }
  function journalItemsHTML() {
    const f = state.flags;
    const consum = D.SHOP_ITEMS.map(it => { const n = state.inventory[it.id] || 0; return `<div class="item-card"><div class="item-glyph">${it.glyph}</div><div class="item-info"><div class="item-name">${esc(it.name)}<b>×${n}</b></div><div class="item-desc">${esc(it.desc)}</div></div><button class="item-use" data-action="use-item" data-item="${it.id}" ${n <= 0 ? 'disabled' : ''}>使用</button></div>`; }).join('');
    const keys = [];
    if (f.ring) { keys.push(['◎', '房东的戒指', 'G级血色物品。房东骨灰制成的戒指，靠近鬼怪时会发冷。HUD 中显示“戒指·温度”。']); keys.push(['⚿', '房东的钥匙', 'G级血色物品。没有编号，要一把一把试。据说能打开楼里的每一扇门。']); }
    if (f.talisman_given || f.talisman_broken) keys.push(['玉', '孟诗的护身符', f.talisman_broken ? '已经碎裂。它替你挡下了孩子们的指甲——或许还有那只无面鬼的一只手。' : 'G级普通物品。孟诗母亲留下的斑驳玉坠。握紧它，会感到安心。']);
    if (f.human_pupa) keys.push(['蛹', '小号人蛹', '从六楼邻居旧衣里掉出来的硬壳虫蛹，拇指大，布满血丝。它只对血和诅咒感兴趣。']);
    if (f.cinema_pass) keys.push(['证', '天堂电影院工作证', 'G级普通物品。艺人职业的触发条件之一。持证可自由进入天堂电影院。']);
    if (f.cursed_photo) keys.push(['照', '被诅咒的十七人合照', 'G级血色物品。十七名旧影院员工，多数已毁容。照片介绍里写着：他们全都不得好死。']);
    if (f.goldfish) keys.push(['鱼', '装着金鱼的鱼缸', f.yingyue_done ? '应月把它放在枕头边。两条金鱼都很精神。' : '生日礼物。两条金鱼在小小的玻璃缸里游动。应月会喜欢的。']);
    if (f.teacher_pass) keys.push(['教', '益民私立学院教师工作证', 'G级血色物品。佩戴可自由进入益民私立学院。地图上，它在幸福小区西边，被红笔圈出。']);
    if (f.cursed_homework) keys.push(['册', '被诅咒的课后作业', 'G级血色物品。永远写不完的习题册，会吸收孩子的怨念。长期接触可能丧失自我意识。']);
    if (patchesCount() > 0) keys.push(['拼', `拼图碎片 × ${patchesCount()} / 7`, D.PATCHES.filter(p => f[p.flag]).map(p => `${p.victim}（${p.age}）`).join('、') + '。每一块都带着体温。']);
    const keyHTML = keys.map(k => `<div class="item-card"><div class="item-glyph">${k[0]}</div><div class="item-info"><div class="item-name">${esc(k[1])}</div><div class="item-desc">${esc(k[2])}</div></div></div>`).join('');
    return `<h3 class="jc-title">随身物品</h3><p class="jc-sub">“所有任务奖励，都优先存放入物品栏。”按 1 / 2 / 3 可以快速使用红烛、安神汤、招牌菜。</p><div class="jc-section"><h4>徐琴的灶台 · 消耗品</h4><div class="item-grid">${consum}</div></div><div class="jc-section"><h4>遗物与线索（${keys.length}）</h4>${keys.length ? `<div class="item-grid">${keyHTML}</div>` : '<p class="jc-empty">还没有找到任何东西。1044的客厅里有一台老电视。</p>'}</div>`;
  }
  function journalEchoesHTML() {
    const found = state.echoes.length;
    const cards = D.ECHOES.map((e, i) => {
      const on = state.echoes.includes(e.id);
      return `<div class="echo-card ${on ? 'found' : 'locked'}"><div class="echo-head"><span class="echo-zone">${esc(e.zone)}</span><span class="echo-title">${on ? esc(e.title) : '？？？'}</span><span class="echo-num">${String(i + 1).padStart(2, '0')} / ${D.ECHOES.length}</span></div><div class="echo-text">${on ? esc(e.text) : '打开手电（F），让光落在这处角落。'}</div></div>`;
    }).join('');
    return `<h3 class="jc-title">回响</h3><p class="jc-sub">楼道与房间里残留着死者、住户、旁观者的声音。手电照到它们时，会显出一小团微光。拾取后获得 1 点香火。已收录 ${found} / ${D.ECHOES.length}。</p><div class="echo-list">${cards}</div>`;
  }
  function journalCluesHTML() {
    const docs = D.DOCS.map(d => { const on = !!state.flags[d.flag]; return `<div class="doc-card ${on ? '' : 'locked'}"><div class="doc-title"><span>${on ? '◆' : '◇'}</span>${on ? esc(d.title) : '尚未发现'}<small style="margin-left:auto;color:rgba(180,200,205,.45);font-size:10px">${on ? esc(d.from) : ''}</small></div><div class="doc-text">${on ? esc(d.text) : '继续向里走，或者去问问活人。'}</div></div>`; }).join('');
    const h = state.flags.met_huang ? `<div class="doc-card"><div class="doc-title"><span>◆</span>黄赢的“黑盒”传闻</div><div class="doc-text">${esc('老董事长在第一次内测后病逝。遗嘱里说，世上有一只黑色的箱子，装着人世间的遗憾、怨念、仇恨与恶意。\n三条提示：\n· 它在世界的最深处。\n· 它在脑海的最深处。\n· 它在人心的最深处。\n黄赢当笑话讲给你听。可你听完，后背全是冷汗。')}</div></div>` : '';
    return `<h3 class="jc-title">线索与文书</h3><p class="jc-sub">游戏里看到的、现实里查到的，都属于证据。已解锁 ${D.DOCS.filter(d => state.flags[d.flag]).length + (state.flags.met_huang ? 1 : 0)} 份。</p>${h}${docs}`;
  }
  function journalHTML() {
    const tab = ui.journalTab || 'tasks';
    let body = '';
    if (tab === 'tasks') body = journalTasksHTML(); else if (tab === 'profile') body = journalProfileHTML(); else if (tab === 'items') body = journalItemsHTML(); else if (tab === 'echoes') body = journalEchoesHTML(); else body = journalCluesHTML();
    const tabs = [['tasks', '任务', questList().filter(q => !q.done).length], ['profile', '档案', `Lv.${calcLevel()}`], ['items', '物品', Object.values(state.inventory).reduce((a, b) => a + b, 0)], ['echoes', '回响', `${state.echoes.length}/${D.ECHOES.length}`], ['clues', '线索', D.DOCS.filter(d => state.flags[d.flag]).length]];
    return modalHead('手记 · 韩非', '一号公寓住户记录', `${state.map === 'apartment' ? '里世界' : '表世界'} · ${formatTime(state.playTime)} · 自动存档`, true) + `<div class="journal-layout"><div class="journal-nav">${tabs.map(t => `<button class="journal-tab ${tab === t[0] ? 'active' : ''}" data-action="journal-tab" data-tab="${t[0]}">${t[1]}<small>${t[2]}</small></button>`).join('')}<div class="journal-nav-foot">每个门牌背后，<br>都住着一个回不来的人。<br><br>Tab / J 合上</div></div><div class="journal-content">${body}</div></div>`;
  }
  function mapHTML() {
    return modalHead('手绘地图', state.flags.map_unlocked ? '已探索区域 · 幸福小区一号公寓' : '楼道草图', state.flags.map_unlocked ? '1101 墙上的手绘地图已经记在你脑子里' : '尚未找到 1101 的手绘地图，红圈与问号仍藏在十楼', true) + `<div class="modal-body"><div class="map-frame"><canvas id="mapCanvas" width="880" height="560"></canvas></div><p class="save-line" style="margin-top:10px"><span class="save-dot"></span><span>左侧为里世界十层公寓，右侧为表世界老城区北街。发光圆点是当前所在位置，右侧色块标出未完成事项。</span></p></div>`;
  }
  function shopHTML() {
    const items = D.SHOP_ITEMS.map(it => `<div class="shop-item"><div class="shop-art">${it.glyph}</div><div class="shop-name">${esc(it.name)}</div><div class="shop-desc">${esc(it.desc)}</div><div class="shop-price">香火 ${it.price}</div><button class="ghost-btn" data-action="buy-item" data-item="${it.id}" ${state.currency < it.price ? 'disabled' : ''}>${
      state.currency < it.price ? '香火不够' : '换一份'
    }</button><div class="shop-owned">已有 ${state.inventory[it.id] || 0}</div></div>`).join('');
    return modalHead('五楼 1052 · 徐琴的灶台', '今晚想吃什么？', '“姐姐做的菜，可不许剩。”——徐琴', true) + `<div class="modal-body"><div class="shop-balance"><span>“不要钱。拿你路上捡的香火来换就行。”</span><strong>香火 ${state.currency}</strong></div><div class="shop-grid">${items}</div><p class="save-line" style="margin-top:16px"><span class="save-dot"></span><span>红烛：+80 烛光 / 安神汤：+35 精神阈值 / 招牌菜：+60 精神阈值，但永久 -1 魅力。</span></p></div>`;
  }

  function renderModal() {
    const m = ui.modal; if (!m) return;
    let cls = 'modal-card', html = '';
    switch (m.type) {
      case 'confirm': cls = 'modal-card small'; html = confirmHTML(m); break;
      case 'help': cls = 'modal-card large'; html = helpHTML(); break;
      case 'gallery': cls = 'modal-card large'; html = galleryHTML(); break;
      case 'pause': cls = 'modal-card medium'; html = pauseHTML(); break;
      case 'journal': cls = 'modal-card wide'; html = journalHTML(); break;
      case 'map': cls = 'modal-card map-card'; html = mapHTML(); break;
      case 'shop': cls = 'modal-card large'; html = shopHTML(); break;
      case 'choice': cls = 'modal-card finale-card'; html = choiceHTML(m); break;
      case 'mirror': cls = 'modal-card medium'; html = mirrorHTML(); break;
      case 'trial': cls = 'modal-card medium'; html = trialHTML(); break;
      case 'ending': cls = 'modal-card ending-card'; html = endingHTML(m.ending); break;
      default: html = '';
    }
    modalCard.className = cls; modalCard.innerHTML = html;
    if (m.type === 'map') { const cv = $('mapCanvas'); if (cv) R.drawMap(cv, state); }
    if (m.type === 'mirror') updateMirrorDom();
  }

  function openHelp() { openModal({ type: 'help' }); }
  function openGallery() { openModal({ type: 'gallery' }); }
  function openPause() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'pause' }); }
  function openMap() { if ((ui.screen === 'playing') && !ui.modal) openModal({ type: 'map' }); }
  function openJournal() { if ((ui.screen === 'playing') && !ui.modal) { ui.journalTab = 'tasks'; openModal({ type: 'journal', tab: ui.journalTab }); } }
  function openShop() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'shop' }); }

  // ============================================================
  // 剧情场景：选择式规则怪谈
  // ============================================================
  function openTVScene(note) {
    if (state.flags.tv_done) return;
    showChoice({
      kicker: 'G级新手任务 · 看电视', title: '44 台 · 阴间小剧场', lockClose: true,
      body: '你关掉屋里所有的灯，把电视调到 44 台。\n屏幕里，一个身体残缺的小人一次次从黑色房子里逃出来，又一次次被无形的手拖回去，失去身体的一部分。\n身后传来锈门轴的响声。一只惨白的手搭上你的肩，屏幕里那团血肉上，浮出几张痛苦的脸——其中一张，是魏有福。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '用魏有福的口吻，说出他的愧疚与承诺', desc: '“我不是怕死。我是怕阿美一直等不到我……我答应过她，要补办一场婚礼。”', true: true, onPick: openTVScene2 },
        { label: '大喊：“我不是魏有福！别过来！”', desc: '你试图用声音把它吓退。', onPick: () => { damageSanity(6); openTVScene('你的声音在客厅里反弹回来。屏幕上的脸一齐转向你，屋里的温度又降了几分。'); } },
        { label: '回头看清身后站着什么', desc: '你握紧遥控器。', onPick: () => { damageSanity(8); openTVScene('你刚偏过头，冰冷的手指就扣住了你的后颈。你只好假装只是换了个坐姿。'); } }
      ]
    });
  }
  function openTVScene2() {
    showChoice({
      kicker: '44 台 · 阴间小剧场', title: '相亲相爱一家人', lockClose: true,
      body: '魏有福和阿美的脸慢慢平静下来。可其余五张脸猛地扑上来，撕咬着他们。你听见自己的肩膀在电视里发出同样的骨裂声。\n与此同时，防盗门外的声音停了。猫眼里只能看见一张惨白的脸贴在死角，手里握着尖刀。\n“系统提示：观看时长，还剩二十分钟。”',
      choices: [
        { label: '打开门，把持刀的“邻居”拽进来', desc: '“欢迎加入幸福温暖大家庭。”', true: true, onPick: finishTV },
        { label: '躲进卧室，等三十分钟自己过去', desc: '你缩回被子里，只留一条缝。', onPick: () => { damageSanity(6); openTVScene2('刚退半步，电视柜后的那双腿就伸了出来。你只能重新坐回沙发上。'); } },
        { label: '按下退出键', desc: '系统不会允许的。', onPick: () => { damageSanity(4); openTVScene2('退出键是灰色的。屏幕上显示：你还没有完成任何任务。'); } }
      ]
    });
  }
  function finishTV() {
    closeModal(true);
    const f = state.flags;
    f.tv_done = true; f.ring = true; f.key = true; f.human_pupa = true;
    state.currency += 2; A.ui('good');
    startDialog('系统 / 44台', [
      '“G级新手任务——看电视，已完成。”',
      '“自由技能点 +1。物品「房东的戒指」已放入物品栏，物品栏功能已解锁。”',
      '“编号0000玩家，当前等级：2。”',
      '你松开沙发扶手。电视里的小人已经不动了，屏幕只剩雪花。身后的惨白手臂和电视柜后的腿，像潮水一样退回了最深处卧室。',
      '你把六楼那个持刀邻居拽进客厅，反手关上门。他瞪着你，还没骂出口，黑暗里就伸出无数只手，把他拖进了最深处那扇卧室门。惨叫声很快停了。',
      '你在他落下的旧衣里摸到一枚拇指大的硬壳虫蛹——布满血丝，像在呼吸。',
      '最后，雪花屏幕上浮出一行反着的字。你辨认了很久：“帮帮她。”'
    ], () => {
      A.ui('chime'); showToast('获得：房东的戒指 / 房东的钥匙 / 小号人蛹', 'gold', '去1044卫生间看看水雾镜；按 F 可开关手电，按 1 可用红烛');
      saveGame(false); updateHUD(true);
    });
  }

  function openKuScene(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 寻找晨晨', title: '1034 · 蒙眼布', lockClose: true,
      body: '门在你身后自己合上。屋里到处是符纸、白米和碎纸人，每一张纸人的背面都有名字。\n衣柜、电视后、沙发后、鞋柜、窗帘、被子里……许多惨白、只有眼白的小孩爬了出来，围着你说：“该你当鬼了。”\n一个孩子把蒙眼的布条递到你面前。角落里，一道矮矮的黑影正看着你。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '不接眼罩，盯着角落里那个矮小黑影', desc: '“我不是来当鬼的。我是来找一个叫晨晨的孩子。”', true: true, onPick: () => openKuScene2(false) },
        { label: '接过眼罩，先按他们说的做', desc: '护身符在胸口贴着皮肤，还是温的。', onPick: () => { damageSanity(12); state.flags.talisman_broken = true; openKuScene2(true); } },
        { label: '转身砸门冲出去', desc: '门没有上锁，却纹丝不动。', onPick: () => { damageSanity(8); openKuScene('门把手空转着。你听见背后的小孩在笑，笑声越来越近。你只能转回身，面对那一屋子的眼睛。'); } }
      ]
    });
  }
  function openKuScene2(bruised, note) {
    showChoice({
      kicker: '1034 · 捉迷藏', title: '不如换个玩法', lockClose: true,
      body: (bruised ? '眼罩蒙上的一瞬间，尖指甲就刺向你的眼睛。胸前的护身符发出“喀”的一声脆响，化作阴寒的白光，把面前的孩子震倒——布条掉在地上，你趁势退到墙边。\n' : '你没有接那块布。一个孩子尖叫着扑上来，指甲直取你的眼睛——护身符骤然发烫，爆发出一圈刺骨的寒光。孩子们的哭声一下低了下去。\n') +
        '矮小黑影从灵坛上站起来。它没有手臂，身影也淡得几乎看不见，可满屋的小鬼都在等它一句话。\n你只有一次机会，让它相信：你比它更不好惹。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '装出比鬼更兴奋的笑，反向下注', desc: '“一小时，你们来抓我。抓到了，这条命归你；抓不到——你替我办三件事。”', true: true, onPick: finishKu },
        { label: '蹲下来说：“别哭别哭，我陪你玩。”', desc: '你想对它温柔一点。', onPick: () => { damageSanity(5); openKuScene2(bruised, '你越温柔，那些孩子靠得越近。黑影慢慢抬起手——现在还不是心软的时候。你必须让它相信，你比它更恶。'); } },
        { label: '趁它发呆，直接冲出房间', desc: '你摸到了门边。', onPick: () => { damageSanity(8); openKuScene2(bruised, '门缝里灌进来的只有更深的黑。你被一股力气推回屋子中央，只能重新面对它。'); } }
      ]
    });
  }
  function finishKu() {
    closeModal(true);
    const f = state.flags;
    f.chenchen_saved = true; f.skill_hide = true; f.talisman_broken = true;
    state.sanity = clamp(state.sanity + 8, 0, 100); A.ui('good');
    startDialog('1034 · 散去的纸人', [
      '你蹲下来，看进那两点白得发冷的眼睛：“别哭，别哭。到底发生什么事了？”',
      '黑影怔在原地。它身后那些惨白的小孩像被风吹散的纸人，一个接一个地不见了。',
      '你在翻倒的床铺旁找到了晨晨，还有昏迷的孟诗。晨晨攥着你的衣角，小声说：“它今天没有赢。”',
      '“G级隐藏任务——寻找晨晨，已完成。”',
      '“完成度：超过100%。追加双倍经验，唯一性奖励：专属被动技能「捉迷藏」。”',
      '“孟诗友善度 +30。编号0000玩家，当前等级：3。聊天室功能已解锁。”',
      '你抱起晨晨，扶着孟诗回到1031。关上门、打开灯的那一瞬，你第一次在这栋楼里听见了人的呼吸声。'
    ], () => {
      A.ui('pickup'); showToast('孟诗的护身符已经碎裂', 'red', '它替你挡下了致命的一击。可惜只能用一次。');
      saveGame(false); updateHUD(true);
    });
  }

  function openMengTruthDialog() {
    startDialog('孟诗', [
      '“老三小时候，总爱一个人蹲在院子里看蚂蚁。后来……他开始烧它们，看它们挣扎。”',
      '“他总说，自己脑子里有一只蝴蝶。翅膀一扇，他就控制不住想伤害什么。”',
      '她领你进了那间上锁的卧室，掀开冰柜上蒙着的厚黑布。冷气扑面而来：一摞烂书下面，冻着一张人脸。',
      '“那天晚上，我跟着他到了郊外的废弃别墅。我看见了……三个儿子围着一具尸体，扭打在一起。”',
      '“老三说，是有人诱导他杀人的。他不能说出那个人的名字，只说，老城区很快会有很多人死。”',
      '你想起那个爱用双手捧着咖啡杯的导演、那个总在镜头前微笑的永生制药高管——孟长安。',
      '“孩子，你认识信得过的警察吗？……阿婆不想再替他了。阿婆只是怕。”',
      '你答应她，现实里的事交给你。她抓着你的手，把《公寓楼生存守则》一字一句说给你听。',
      '“五楼住着个叫徐琴的姑娘。别人都说她是疯子……可她把晨晨送回来过。你要是能跟她说上话，也许能多一个朋友。”'
    ], () => {
      state.flags.meng_truth = true; markDoc('rules', true); markDoc('meng', true);
      A.ui('chime'); showToast('获得线索：公寓楼生存守则 / 冰柜里的秘密', 'teal', '去表世界把孟诗的话告诉厉雪；五楼似乎有谁在等你');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 不要回头 ----------
  function startNoLookEvent() {
    if (state.flags.no_look_done) return;
    A.stinger(); A.setTension(true);
    openNoLookStep1('');
  }
  function openNoLookStep1(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '四楼与五楼之间', lockClose: true,
      body: '凌晨三点零四分。\n你刚走到四楼与五楼的楼梯转角，身后的声控灯忽然亮了。\n“韩非……”\n那个声音无比熟悉、无比亲切，像是某个多年不见的老朋友在笑着叫你的名字。黏稠的液体滴在你的后颈上。\n“系统提示：十五分钟内，不论发生什么，不要下楼，不要回头。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '不回头，假装熟络地跟它寒暄', desc: '“居然能在这儿碰见你——最近过得怎么样？”', true: true, onPick: () => openNoLookStep2('你一边跟它闲聊，一边冷静下来：你从来没有过什么朋友。你甚至没有一个可以一起去吃火锅的人。\n它叫出的名字，是从你脑子里偷来的。') },
        { label: '回头看清它到底是谁', desc: '只看一眼。', onPick: () => { damageSanity(12); openNoLookStep1('你刚偏过脸，五指就扣住了你的喉咙。你拼命把视线掰回楼梯——不能回头。它还在你身后，又贴得更近了。'); } },
        { label: '转身往楼下跑', desc: '离开这个楼梯间。', onPick: () => { damageSanity(8); openNoLookStep1('楼下传来铁链落地的声音，黑暗像涨潮一样漫上来，堵死了退路。你只能退回楼梯转角。'); } }
      ]
    });
  }
  function openNoLookStep2(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '1051 的门开着', lockClose: true,
      body: '寒暄没能拖住它。\n十根苍白的手指像鱼钩一样扣进你的肩膀，戒指冷得几乎粘在皮肤上。\n“砰。”1044的门在身后自己合上了。退路断绝。\n面前的楼道里，只有1051的门敞着一道缝。里面比楼道更黑，像一张等着进食的嘴——黑暗深处，两点猩红慢慢睁开。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '退进1051，把身后这只“礼物”送过去', desc: '“姐姐，我给你背了个鬼过来。”', true: true, onPick: () => openNoLookStep3('你背对着身后的东西，朝那片更深的黑暗笑着说：“你饿了吧？今天给你带了个大的。”\n黑暗似乎听懂了，从门内伸出无数条黏稠的触须，缠住了你身后那东西的手臂。') },
        { label: '拍打1052的门，喊徐琴救命', desc: '也许她会开门。', onPick: () => openNoLookStep3('“徐琴！开门！”你用力拍打1052。门没有开，整条楼道的门把手却一个接一个响了起来。\n身后的鬼分神了一瞬。1051的黑暗顺着门缝漫出来，把它往里拖——你只能退进旁边那间开着的屋子。') },
        { label: '转身和它拼刀', desc: '你手里至少还有一把厨房菜刀。', onPick: () => { damageSanity(10); openNoLookStep2('你刚摸到腰间，就被它整个按在墙上。刀掉在地上，它冷冰冰地问：“你还是人吗？”……你只能重新往1051退。'); } }
      ]
    });
  }
  function openNoLookStep3(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '最后三分钟', lockClose: true,
      body: '1051的黑暗活了过来。它像一张嘴，咬住那只鬼的手臂，把它一点点拖进屋子。\n鬼疯狂挣扎，一只血淋淋的手还掐在你的脖子上。它尖叫着：“带我一起走！”\n你的手已经摸到了门把。任务倒计时在视野角落无声地跳动着。\n身后，全楼的门都关紧了。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '假装要拉它，趁它钻出门缝时猛地关门', desc: '它舍了大半个身子要挤出来。你咬紧牙，把门狠狠推回去。', true: true, onPick: finishNoLook },
        { label: '真的伸手拉它一把', desc: '也许可以合谋。', onPick: () => { damageSanity(10); openNoLookStep3('你伸出手。它却借力缠住了你的手臂，要把你一起拖进黑暗里。你拼命挣开，重新扶住门把——不能信它。'); } },
        { label: '松手，向楼下逃', desc: '完成任务的最后机会，你不想再赌了。', onPick: () => { damageSanity(8); openNoLookStep3('你刚退半步，黑暗就缠住了脚踝。1051不要你走——它还饿着。你被拽回门边。'); } }
      ]
    });
  }
  function finishNoLook() {
    closeModal(true);
    const f = state.flags; f.no_look_done = true; f.midnight_butcher = true; state.currency += 2;
    A.setTension(false); A.ui('good');
    startDialog('倒计时结束 / 你第一次回头', [
      '“铛——”1051的门在你身后猛地合上，夹住了那只鬼的手。',
      '系统提示在视野里亮起：“G级隐藏任务——不要回头，已完成。”',
      '“完成度：超过100%。追加双倍经验。唯一性奖励：隐藏职业「午夜屠夫」的开启资格。”',
      '你第一次回头。\n那是一个和你一模一样高矮、同样穿着深蓝外套的人形。它没有脸，一把尖刀从空白的面孔里贯穿出来，垂落在外的指尖像鱼钩。',
      '“咔。”\n另一把刀从它的面门里补了进去。红眼女人不知何时站在了门前，惨白的手指握住刀柄，轻轻一挑。',
      '无面鬼软倒在地。她把它残缺的头颅抱进怀里，拍了拍，声音又轻又甜：“宝宝，该吃饭了。”',
      '她歪过头看你，红唇向上弯了一下：“吓着你了吗？……做得不错。姐姐很满意。”',
      '她随手推开1052的门，烛光漏出来，桌上一盘盘菜正冒着热气。\n“进来吧。先吃饭。”'
    ], () => {
      A.ui('chime'); showToast('徐琴友善度 +20 · 香火 +2', 'gold', '无面鬼已经被解决了。徐琴在1052等你——去赴她的饭局');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 徐琴的饭局 ----------
  function openDinnerScene(note, step) {
    if (step === 2) {
      showChoice({
        kicker: '五楼 1052 · 徐琴', title: '你叫什么名字？', lockClose: true,
        body: '被诅咒的菜让舌根发麻，脑子却奇异地安静下来。\n徐琴坐在对面，双手托腮看你，猩红的眼睛一眨不眨：“姐姐的手艺怎么样？”\n“你叫什么名字？”' + (note ? '\n\n' + note : ''),
        choices: [
          { label: '“韩非。韩国的韩，非常的非。”', desc: '你放下筷子，认真地看着她。', true: true, onPick: finishDinner },
          { label: '“那你呢？你叫什么？”', desc: '你想先知道她的名字。', true: true, onPick: finishDinner },
          { label: '随便编一个假名', desc: '出门在外，总得留个心眼。', onPick: () => { damageSanity(8); openDinnerScene('她笑了，刀背贴上你的下巴：“说谎的时候，眼睛别往左看。姐姐最讨厌别人骗我。”', 2); } }
        ]
      });
      return;
    }
    showChoice({
      kicker: '五楼 1052 · 请吃饭的漂亮姐姐？', title: '餐盘里的“猪心”', lockClose: true,
      body: '桌上铺着暗红的桌布，摆满人偶、被涂花的照片和纠缠的头发。徐琴把那颗还在冒着热气的猪心推到你面前，又把无面鬼的头提进了厨房。\n她坐在对面，咬破自己的小指，把血珠卷进嘴里，眼睛却亮亮地看着你。\n“宝宝，吃吧。看看姐姐的手艺。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '夹起一块吃下去，认真夸她手艺', desc: '你赌这桌菜里，至少没有活人的肉。', onPick: () => {
          if (!state.flags.ate_pig_heart) {
            state.flags.ate_pig_heart = true; state.attrs.charm = Math.max(-20, state.attrs.charm - 1); healSanity(35); A.ui('pickup');
            showToast('你吃下了被诅咒的猪心', 'teal', '随机属性点落在了魅力上：魅力 -1 · 精神阈值 +35');
          }
          openDinnerScene('你把盘子吃得干干净净，连汤都喝了。徐琴托着腮看你，嘴角慢慢翘起来：“好吃吗？”', 2);
        } },
        { label: '夸她手艺好，但礼貌地没有动筷', desc: '实在下不去口。', onPick: () => openDinnerScene('徐琴看着你，把刀轻轻放回桌上，笑容没有变：“不喜欢？”\n你连忙说闻着就很香，只是还不饿。她盯了你几秒，忽然又笑了：“真会说话。”', 2) },
        { label: '问她：“这……是人肉吗？”', desc: '话一出口你就后悔了。', onPick: () => { damageSanity(10); openDinnerScene('“笃”的一声，刀尖钉在你耳边的桌面上，刀身还在嗡嗡发抖。\n“姐姐从不拿人肉招待客人。”徐琴把刀拔出来，脸上的笑容淡了，“再问一遍试试？”', 1); } }
      ]
    });
  }
  function finishDinner() {
    closeModal(true);
    const f = state.flags; f.xq_friend = true; f.explore5_done = true; A.ui('good');
    startDialog('徐琴', [
      '“徐琴。”她舔掉指尖的血珠，“……最近叫这个名字。”她没有再多说，眼里那点柔软很快被血色盖了过去。',
      '你叫了一声“徐琴姐”。她愣了一下，像是很久很久没人这样叫过自己，然后别过头去，给你又盛了一碗汤。',
      '“楼长以前也常来吃饭。后来他上了九楼，就再没下来。”她拨弄着桌角的一只人偶，“备用钥匙被人偷了。一群闻着血腥味的外来者混进六楼，个个身上带着黑线。”',
      '“想上去，就带点礼物。1051那孩子胃口大，最喜欢吃鬼；至于六楼——我这两天没空，你先别去送死。”',
      '“八楼是禁区，九楼别靠近。……除非，你想去送死。”',
      '“徐琴友善度达到标准。恭喜你获得徐琴的友谊。”系统提示音在你们两个之间响了一下。',
      '你抬头看见灶台上摞着红烛和药材，还有一只被擦得发亮的小砂锅。也许路上捡来的香火，在她这里能换到些保命的东西。'
    ], () => {
      showToast('解锁：徐琴的餐桌 · 六楼楼梯口放开了', 'gold', '在1052的灶台可用香火换红烛、安神汤与招牌菜');
      saveGame(false); updateHUD(true);
    });
  }

  function talkXuqinDynamic() {
    const f = state.flags;
    let lines;
    if (!f.six_explored) lines = ['徐琴把一把餐刀插在桌面上：“六楼那几只老鼠还没清干净？带点礼物上去，别硬拼。”', '“他们喜欢有血的蛹。你把那东西晃一晃，他们就会追着你跑。”她眯起眼睛笑了，“往五楼跑快点，别跑错门。”'];
    else if (!f.mirror_done) lines = ['“七楼有一面镜子，照不出人。那是同类的味道。”徐琴用指甲刮着桌面，“听姐姐的，别砸它。它做什么，你就跟着做什么……总会有它学不会的东西。”'];
    else if (!f.yingyue_done) lines = ['“八楼有间全是眼睛的屋子。那孩子可怜，比姐姐还可怜。”她用袖口擦了擦一把小刀，“别怕她。她只是想要回自己的生日礼物。”'];
    else if (!f.warden_done) lines = ['“九楼的楼梯，姐姐也上不去。”徐琴咬破了下唇，又舔掉，“你如果真要去……记住自己是谁。别把名字忘了。”', '“你要是死在上面，我就把你的那份也吃了。”她顿了顿，“……别死。”'];
    else if (!f.family_restored) lines = ['“七个拼图？都是些苦命人。”徐琴把一只空盘转了个方向，“还差几块，就再看看低层。……你看着我做什么？”', '“想请姐姐出去帮你打架？先把你家里那几口人拼完整再说。”'];
    else lines = ['“今天不吃猪心？也行。”徐琴多摆了一副碗筷，又想了想，起身去拿第八副，“你家人真多。……以后他们要是都来吃饭，得换张大桌子。”', '“别急着谢我。”她拎起刀看了看寒光，“九楼和十楼的门已经开了。那面墙上的地图，姐姐看不懂。你去看看。”'];
    startDialog('徐琴', lines);
  }

  function openDenScene(note) {
    showChoice({
      kicker: '六楼 1064 · 外来者巢穴', title: '以蛹为饵', lockClose: true,
      body: '你敲响1064的门，把那枚布满血丝的小号人蛹举到猫眼前晃了晃。\n门里传来粗重的喘息。一个枯瘦的疤脸男人拉开门，视线死死黏在虫蛹上；卫生间深处，还藏着一道近两米高的阴影，声音却阴柔得像女人。\n“兄弟，哪儿来的好东西？”瘦男人舔了舔唇，慢慢把背在身后的手挪到身前。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '转身把虫蛹往五楼方向一抛，拔腿就跑', desc: '徐琴的双刀和1051的黑手，早就等在楼梯口了。', true: true, onPick: finishDen },
        { label: '冲进去先解决瘦疤男', desc: '你只有一个人。', onPick: () => { damageSanity(10); openDenScene('你刚迈进门，虫楼的手就从卫生间里伸了出来。你连滚带爬地退出来，把虫蛹护在怀里——别硬拼，引它们下来。'); } },
        { label: '把虫蛹交给它们，换一条命', desc: '它们会放你走吗？', onPick: () => { damageSanity(6); openDenScene('瘦疤男接过虫蛹，裂开嘴笑了。下一秒，他就举起了刀——你只能掉头逃命。'); } }
      ]
    });
  }
  function finishDen() {
    closeModal(true);
    const f = state.flags; f.six_1064_cleared = true; A.ui('good');
    startDialog('六楼 · 楼梯口', [
      '你转身往五楼跑。身后脚步声越来越近，直到徐琴从1052的门边探出半个身子，双刀在烛光里亮了一下。',
      '“跑什么？”她抬手把刀尖朝楼梯口一点，“姐姐刚好还没买菜。”',
      '瘦疤男被两把餐刀钉在楼道里；虫楼退到1051门口，被从门内伸出的无数只黑手捂住了嘴。五分钟过去，楼道里那阵“咚咚”的脚步才渐渐远去。',
      '你喘着气从地上捡起虫楼掉落的旧衣。内袋里有两样东西：一张天堂电影院工作证，一张被诅咒的十七人合照。',
      '“别在这儿发呆。”徐琴甩了甩刀上的血，“1062那个拿针筒的还没死。他听见动静了。”'
    ], () => {
      f.cinema_pass = true; f.cursed_photo = true; A.ui('pickup');
      showToast('获得：天堂电影院工作证 / 被诅咒的十七人合照', 'gold', '1062 的门缝里，似乎有人在偷看');
      saveGame(false); updateHUD(true);
    });
  }
  function openNeedleScene(note) {
    showChoice({
      kicker: '六楼 1062 · 门缝里的半张脸', title: '演技', lockClose: true,
      body: '1062的门缝里探出半张阴柔的脸，一支细长的针筒正对着你。他显然也听见了楼道的动静，指节绷得发白。\n“谁？”门里的人压低声音问。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '模仿虫楼那副阴柔的嗓音：“是我。开门。”', desc: '你垂下眼，把声音放软——这是你第一次觉得演技真的能救命。', true: true, onPick: finishNeedle },
        { label: '直接踹门进去', desc: '先发制人。', onPick: () => { damageSanity(8); openNeedleScene('门后的人早有防备，一针擦着你的胳膊扎在门框上。你疼得退了半步，只好换一种办法。'); } },
        { label: '下楼找徐琴帮忙', desc: '现在走，他可能会转移。', onPick: () => { damageSanity(4); openNeedleScene('你刚转身，身后就传来一阵冷笑。他以为你在诈他，把门缝合上了一半——你只好重新站到门前。'); } }
      ]
    });
  }
  function finishNeedle() {
    closeModal(true);
    const f = state.flags; f.six_1062_cleared = true; A.ui('good');
    startDialog('六楼 1062', [
      '门开了条缝。你模仿虫楼的声音又说了半句，他迟疑着把门拉开——你一拳砸偏他的下颌。',
      '还没等他倒下，走廊尽头就传来拖鞋踩过血水的声音。徐琴提着空血袋和几瓶药剂走过来，看看地上的人，又看看你：“还行，没给姐姐丢人。”',
      '“药和血袋归我，那些破罐子归你。1061和1063的储物柜也去搜搜吧——好像还有东西没搜干净。”',
      '她弯下腰，从针筒男的口袋里摸出一串钥匙，随手抛给你。'
    ], () => {
      showToast('六楼的两个麻烦都解决了', 'teal', '搜一搜 1061/1063 的杂物柜，拿回第三块拼图');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 1034 / 1021 拼图拾取 ----------
  function handleYingClue(clue) {
    const f = state.flags;
    const map = {
      bed: { flag: 'ying_bed_done', label: '床底的抓痕', lines: ['你趴进公主床底，手电的光落在床板上。密密麻麻的抓痕里，反复刻着同一句话：“它正在看着我！”', '下面还有一行更小的字：“闭上眼也没用。”\n这间屋子的前一个住户，曾被无处不在的眼睛逼到发疯。'] },
      diary: { flag: 'ying_diary_done', label: '画册与日记', lines: ['画册上，一个看不见的小女孩总是被另一个女孩抢走娃娃、抢走爸爸妈妈。字迹歪歪扭扭：“只要我不说话，她就不知道是我。”', '日记里，一个温柔的女人每天记录着“今天又拿了点什么”：头发、耳塞、门锁、拖鞋……', '你意识到：这里住过的不止三口人。还有一个看不见的女孩——应月。'] },
      doll: { flag: 'ying_doll_done', label: '头发人偶', lines: ['娃娃堆最底下，压着一只拇指大的布偶。它是用女孩的头发编的，背后贴着姓名和生日：应月。', '布偶被一根生锈的铁钉钉在地上。你的指尖刚碰到它，就听见许多恶毒的声音——“你为什么还不死？”“这里没人爱你。”', '你拔出铁钉，把发偶收进口袋。身后传来极轻的呼吸声。\n一个穿红裙的小女孩不知何时站在了娃娃堆旁。她的眼睛是两个空洞的黑。'] }
    }[clue];
    if (!map || f[map.flag]) return;
    f[map.flag] = true;
    startDialog('1084 · ' + map.label, map.lines, () => {
      const n = ['ying_bed_done', 'ying_diary_done', 'ying_doll_done'].filter(k => f[k]).length;
      if (n >= 3 && !f.ying_clues) {
        f.ying_clues = true; A.ui('chime'); showToast('瞳屋的三条线索已齐', 'teal', '去表世界找厉雪，问问“应月的生日礼物”');
        saveGame(false); updateHUD(true);
      } else { showToast(`线索 ${n} / 3`, 'teal', '再找找 1084 里剩下的东西'); updateHUD(true); }
    });
  }
  function openYingGiftScene(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 瞳屋', title: '生日礼物', lockClose: true,
      body: '你把鱼缸轻轻放在应月面前。两条金鱼摆着尾巴，在小小的玻璃缸里转了一圈。\n“我的生日礼物呢？”应月蜷在毛绒玩具堆里，声音又细又空，“爸爸妈妈说，会给我留一份生日礼物……”\n她的眼眶里，无数只眼睛正在睁开。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '把鱼缸推近她：“这是你妈妈留给你的眼睛。他们一直看着你。”', desc: '你想起厉雪查到的角膜保存瓶，和那两条被养在鱼缸里的金鱼。', true: true, onPick: finishYing },
        { label: '把明美纸人递给她：“欺负你的人，我替你记着。”', desc: '先给她一点复仇的甜头。', onPick: () => { damageSanity(8); openYingGiftScene('应月盯着纸人看了很久，碎骨却从她身后猛地刺出来，扎进你的手腕。她尖叫着：“不是这个！不是这个！”\n她想要的不是复仇。'); } },
        { label: '什么也不说，伸手去抱她', desc: '你想像抱一个普通孩子那样抱住她。', onPick: () => { damageSanity(8); openYingGiftScene('满屋的眼睛同时睁开，血泪从墙缝、水龙头、娃娃的玻璃珠里流下来。你被一股无形的力量推出几步，只能先稳住自己。'); } }
      ]
    });
  }
  function finishYing() {
    closeModal(true);
    const f = state.flags; f.yingyue_done = true; f.skill_childking = true; A.ui('good');
    grantPatch('p4', true); grantPatch('p5', true);
    startDialog('1084 · 应月', [
      '金鱼摆着尾巴，游到鱼缸靠近她的那一边。应月伸出苍白的小手，贴在玻璃上。',
      '“妈妈的眼睛……”她轻轻地说。满墙的眼睛一只接一只闭上，像被安抚的孩子。黑骨与黑影缩回穿红裙的小小身体里。',
      '你把鱼缸搬到她的公主床旁。应月低头看着手心里皱巴巴的明美纸人，点了点头：“那……等你把欺负我的人带来，我就原谅她。”',
      '“G级隐藏任务——瞳屋，已完成。”',
      '“完成度：超过90%。唯一性奖励：专属被动「孩子王」。应月友善度 +25。”',
      '娃娃堆滚出两件被布条裹着的东西：两块拼图——张灵梵与阿美。你把它们收好，回头看了一眼。\n应月抱着鱼缸，安静地坐在床上，像一个终于等到有人来接她放学的孩子。',
      '你答应她：以后我来做你的家人。'
    ], () => {
      A.ui('pickup'); showToast('获得专属被动：孩子王', 'teal', '应月安静下来了 · 找回拼图 x2（5/7）');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 镜神的游戏（表情记忆）
  // ============================================================
  const MIRROR_FACES = [
    { key: 'cry', name: '哭', glyph: '哭', hint: '眉尖拧起，眼眶泛红' },
    { key: 'laugh', name: '笑', glyph: '笑', hint: '嘴角上扬，眼睛弯起' },
    { key: 'anger', name: '怒', glyph: '怒', hint: '咬紧牙关，目光变硬' },
    { key: 'fear', name: '惧', glyph: '惧', hint: '瞳孔收缩，嘴唇发白' },
    { key: 'mercy', name: '悯', glyph: '悯', hint: '眉头轻蹙，眼底是温柔的难过' }
  ];
  function genMirrorSeq(len) { const arr = []; for (let i = 0; i < len; i++) arr.push(Math.floor(Math.random() * 4)); return arr; }
  function openMirrorGame() {
    ui.mirror = { round: 0, phase: 'show', seq: genMirrorSeq(3), showIdx: -1, showTimer: 0, inputIdx: 0, strikes: 0, msg: '先看它做。看清楚顺序。', lengths: [3, 4] };
    openModal({ type: 'mirror', lockClose: false });
  }
  function mirrorHTML() {
    const mg = ui.mirror; if (!mg) return '';
    const roundText = mg.phase === 'mercy' ? '最后一场 · 它学不会的表情' : `第 ${mg.round + 1} / ${mg.lengths.length} 轮 · 模仿`;
    return modalHead('G级隐藏任务 · 镜神的游戏', '你哭它也哭，你笑它也笑', '1074 等身镜 · 擅动者死', true) +
      `<div class="modal-body"><div class="mirror-wrap"><div class="mirror-stage"><div class="mirror-glass" id="mirrorGlass"><span class="mirror-title">${esc(roundText)}</span><div class="mirror-face-big" id="mirrorBig">？</div><div class="mirror-status" id="mirrorStatus">${esc(mg.msg)}</div></div><div class="mirror-sync"><span>模仿同步</span><div class="mirror-sync-track"><i id="mirrorSyncFill" style="width:${Math.round((mg.round / (mg.lengths.length + 1)) * 100)}%"></i></div><span id="mirrorStrikes">${'●'.repeat(mg.strikes)}${'○'.repeat(Math.max(0, 3 - mg.strikes))}</span></div></div>
      <div class="mirror-rules">${mg.phase === 'mercy' ? '镜中人已经学会了你教给它的全部表情。现在，做出一个它学不会的表情。' : '镜中人会先做一遍表情，然后轮到你。<br>按顺序做出同样的表情，不要做错，也不要太久。'}</div>
      <div class="mirror-faces">${MIRROR_FACES.map((f, i) => `<button class="mirror-face ${mg.phase === 'mercy' ? '' : i === 4 ? 'dim' : ''}" data-action="mirror-face" data-face="${i}" ${mg.phase === 'show' ? 'disabled' : ''}><span class="mf-glyph">${f.glyph}</span><span class="mf-name">${f.name}</span><span class="mf-hint">${f.hint}</span></button>`).join('')}</div>
      <p class="mirror-foot-note">看它做 → 轮到你。两轮不死板地模仿之后，它会等你做一个新的表情。</p></div></div>`;
  }
  function updateMirror(dt) {
    const mg = ui.mirror; if (!mg) return;
    if (mg.phase === 'show') {
      mg.showTimer += dt;
      if (mg.showIdx < 0) {
        if (mg.showTimer >= 0.7) { mg.showTimer = 0; mg.showIdx = 0; updateMirrorDom(); }
      } else if (mg.showTimer >= 0.58) {
        mg.showTimer = 0; mg.showIdx++;
        if (mg.showIdx >= mg.seq.length) {
          mg.phase = 'input'; mg.inputIdx = 0; mg.msg = '轮到你了。按刚才的顺序，一个一个做给它看。';
          renderModal(); return;
        }
        updateMirrorDom();
      }
    }
  }
  function updateMirrorDom() {
    const mg = ui.mirror; if (!mg) return;
    const active = (mg.phase === 'show' && mg.showIdx >= 0 && mg.showIdx < mg.seq.length) ? mg.seq[mg.showIdx] : -1;
    document.querySelectorAll('.mirror-face').forEach(el => { const i = Number(el.dataset.face); el.classList.toggle('lit', i === active); el.classList.toggle('done-face', mg.phase === 'mercy' && i === 4); el.disabled = mg.phase === 'show'; });
    const big = $('mirrorBig'); if (big) { big.textContent = active >= 0 ? MIRROR_FACES[active].glyph : (mg.phase === 'input' ? '？' : mg.phase === 'mercy' ? '…' : '·'); big.className = 'mirror-face-big' + (active >= 0 ? ' lit' : ''); }
    const st = $('mirrorStatus'); if (st) st.textContent = mg.msg;
    const fill = $('mirrorSyncFill'); if (fill) fill.style.width = Math.round(((mg.round + (mg.phase === 'input' ? 0.5 : 0)) / (mg.lengths.length + 1)) * 100) + '%';
    const strikes = $('mirrorStrikes'); if (strikes) strikes.textContent = '●'.repeat(mg.strikes) + '○'.repeat(Math.max(0, 3 - mg.strikes));
  }
  function mirrorPick(i) {
    const mg = ui.mirror; if (!mg || mg.phase === 'show') return;
    if (mg.phase === 'mercy') {
      if (i === 4) { finishMirror(); return; }
      mg.strikes++; damageSanity(4);
      mg.msg = '镜中人完美地模仿了。' + (mg.strikes >= 3 ? '\n它学得越来越像，灰手已经搭上了你的脚踝。冷静——哪一种表情，是只有真正想救人的时候才做得出来的？' : '\n不对。再想想：它学不会的，不是哭、笑、怒或惧。');
      if (mg.strikes >= 3) { mg.strikes = 0; damageSanity(4); }
      renderModal(); return;
    }
    if (i === mg.seq[mg.inputIdx]) {
      mg.inputIdx++; A.ui('click');
      if (mg.inputIdx >= mg.seq.length) {
        mg.round++;
        if (mg.round >= mg.lengths.length) {
          mg.phase = 'mercy'; mg.msg = '它学会了你的全部表情。可它的眼睛里，始终少了一点什么。'; mg.strikes = 0; renderModal();
        } else {
          mg.seq = genMirrorSeq(mg.lengths[mg.round]); mg.phase = 'show'; mg.showIdx = -1; mg.showTimer = 0; mg.inputIdx = 0;
          mg.msg = '你全部跟上了。镜中人更清晰了一点——它又多做了一步。'; renderModal();
        }
      } else updateMirrorDom();
    } else {
      mg.strikes++; mg.inputIdx = 0; damageSanity(4);
      mg.msg = '做错了。镜中的灰手从镜面里伸了出来……再看清楚一点，慢一点。';
      if (mg.strikes >= 3) { mg.strikes = 0; damageSanity(4); mg.phase = 'show'; mg.showIdx = -1; mg.showTimer = 0; mg.msg = '灰手把你按在镜前。它不急——再来一次。先看它做。'; }
      renderModal();
    }
  }
  function finishMirror() {
    ui.mirror = null; closeModal(true);
    const f = state.flags; f.mirror_done = true; f.skill_mirror_bless = true; A.ui('good');
    startDialog('1074 · 镜屋', [
      '你做出“怜悯”的表情。眉头轻轻蹙起，眼底泛起一点潮意——那不是演出来的。',
      '镜中人试着模仿，却怎么都学不像。它的嘴角抽动着，第一次露出了困惑，像一面终于照到光的镜子。',
      '“G级隐藏任务——镜神的游戏，已完成。”',
      '“自由技能点 +1。唯一性奖励：专属被动「镜神的祝福」——镜子类诅咒物品抗性 +30。”',
      '“编号0000玩家，当前等级：5。”',
      '你一边继续做表情麻痹它，一边慢慢退向门口。直到镜鬼被又一个“怜悯”难住，你才猛地拉开门冲出去。',
      '身后传来灰手拍打门板的闷响。等它安静下来，你靠着墙喘气，听见楼梯间里拖沓的脚步声已经走远。\n七楼到八楼的台阶，通了。'
    ], () => {
      A.ui('chime'); showToast('获得：镜神的祝福 · 八楼台阶已放行', 'gold', '镜类抗性 +30：镜子里的东西，从此不那么容易伤到你');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 楼长的记忆（管理者任务 · 试炼）
  // ============================================================
  const TRIAL_STAGES = [
    { title: '第一幕 · 门框上的头颅', body: '你推开 1091 的门。门框上方悬着一颗女孩的头颅，湿发扫过你的额头，正等着在你进门的一瞬咬断你的脖子。\n屋里传出剁骨头的声音，还有小孩在玩具堆里哭。', options: [ { t: '抄起门边的火盆扣在头上，侧身撞进屋里', ok: true }, { t: '用菜刀砍向那颗头颅', ok: false, bad: '刀砍进头颅，它却像活物一样顺着刀柄爬上来，咬住了你的手腕。' }, { t: '退回楼梯，等天亮再进来', ok: false, bad: '身后的楼梯已经被黑暗吞没。你退了一步，就像掉进冰水里。' } ], okNote: '火盆挡住了那张嘴。你撞进客厅，身后的门“砰”地自己关上。' },
    { title: '第二幕 · 厨房里的母亲', body: '厨房里，一个女人背对着你，正在砧板上剁着什么。腐烂的肉末溅到她褪色的围裙上。\n主卧的门锁着，钥匙应该在她身上。而沙发旁，一个穿病号服的男孩被绑在床腿上，昏迷不醒。', options: [ { t: '先摸清冰箱和卫生间里有什么', ok: false, bad: '冰箱里冻着一具无头的童尸，它抓住你的手腕，把你拖了进去。' }, { t: '抢下菜刀，从她围裙口袋里摸出主卧钥匙', ok: true }, { t: '躲进卫生间，反锁门喘口气', ok: false, bad: '水龙头里涌出的黑发缠住你的脚踝，把你拖进了洗手池。' } ], okNote: '你夺下菜刀，从她围裙口袋里摸出一把还带着体温的钥匙。' },
    { title: '第三幕 · 谁是真的弟弟？', body: '你开了主卧的门。病床上的哥哥仍在昏睡，床边散落着病历与出院证明。\n倒退着回到次卧，玩具堆里坐着一个满脸疤痕的孩子，正哭着叫“哥哥”。\n可你低头时，看见床底下还趴着另一个同样毁容的孩子，正死死捂着嘴，浑身发抖。', options: [ { t: '玩具堆里那个，正冲你伸出手', ok: false, bad: '你蹲下去，它忽然笑了：“嘻嘻。”一把藏着的刀刺穿了你的手掌。' }, { t: '床底下那个，一直沉默的孩子', ok: true }, { t: '分不清哪个是真的，干脆都不管', ok: false, bad: '你犹豫的两秒，门后的细长手臂已经勒住了你的脖子。这里不允许出错。' } ], okNote: '你掀开玩具堆，把那个笑着的孩子引到门边；真正的弟弟从床底爬出来，抓住了你的衣角。' },
    { title: '第四幕 · 最后的鬼', body: '黑发缠死了假弟弟，血衣在厨房的火里烧成灰，吊死鬼与桌下的阴魂都被清理干净。\n满屋的血腥味渐渐散去。病床上的哥哥眼皮动了动。\n“杀死这个房间里所有的鬼，并救下所有的人。”\n现在，只剩下最后一个了。\n它在哪里？', options: [ { t: '是厨房里那个还在剁肉的女人', ok: false, bad: '你走回厨房。她只是抱着菜刀，对着墙上的全家福流泪。她不是鬼，她也是被留在这段记忆里的人。' }, { t: '是卫生间镜子里那个没有脸的女人', ok: false, bad: '你砸碎了镜边，里面伸出无数只手。镜子里的女人只是替哥哥害怕另一个自己。' }, { t: '是此刻握着刀、站在屋子中央的你', ok: true } ], okNote: '你终于明白了——在这个家里，在哥哥的记忆里，那个最可怕的“鬼”，是举着刀的陌生人。' }
  ];
  function trialHTML() {
    const tr = ui.trial; if (!tr) return '';
    const st = TRIAL_STAGES[tr.stage]; if (!st) return '';
    return modalHead('F级管理者任务 · 楼长', '1091 · 十六岁的家', `记忆轮回 · 此前的死亡不计入惩罚，但会带走记忆`, false) +
      `<div class="modal-body"><div class="trial-wrap"><div class="trial-top"><div class="trial-death"><span>死亡计数</span><b>${tr.deaths}</b></div><div class="trial-arm"><span>手臂上的刻痕</span><strong>韩非 · 记住自己</strong></div><div class="trial-tag">管理者任务中 · 无法退出</div></div>
      <div class="trial-stage"><div class="trial-title">${esc(st.title)}</div><div class="trial-body">${nl2br(st.body)}</div>${tr.msg ? `<div class="trial-msg">${nl2br(tr.msg)}</div>` : ''}</div>
      <div class="trial-options">${st.options.map((o, i) => `<button class="choice-btn" data-action="trial-option" data-index="${i}"><span class="choice-num">${i + 1}</span><span class="choice-body"><strong>${esc(o.t)}</strong></span></button>`).join('')}</div>
      <p class="mirror-foot-note">死亡会磨掉记忆，也会磨掉人性。刻在身上的姓名与计数，是你唯一能带过轮回的东西。</p></div></div>`;
  }
  function openTrialModal() {
    ui.trial = { stage: 0, deaths: 45, msg: '……你又在血泊里醒来了。手臂上刻着“韩非”，还有四十五道旧痕。\n这一次，一定要记住自己。' };
    openModal({ type: 'trial', lockClose: true });
  }
  function trialPick(i) {
    const tr = ui.trial; if (!tr) return;
    const st = TRIAL_STAGES[tr.stage]; if (!st) return;
    const o = st.options[i]; if (!o) return;
    if (o.ok) {
      A.ui('click'); tr.stage++; tr.msg = st.okNote || '';
      if (tr.stage >= TRIAL_STAGES.length) { finishTrial(); return; }
      renderModal();
    } else {
      tr.deaths++; damageSanity(6);
      tr.msg = '你在血泊里猛地睁开眼——手臂上又添了一道血痕。\n“刚才那一次死了。你忘了一部分自己，但还记得自己叫韩非。”\n\n' + (o.bad || '');
      renderModal();
    }
  }
  function finishTrial() {
    const deaths = ui.trial ? ui.trial.deaths : 45;
    state.stats.trialDeaths = deaths; ui.trial = null; closeModal(true);
    const f = state.flags; f.warden_done = true; f.warden_title = true; f.skill_zhaohun = true;
    grantPatch('p6', true); grantPatch('p7', true);
    A.ui('good');
    startDialog('血丝房间 / 卖头盔的老人', [
      '刀尖转向自己的一刻，整间屋子安静了。束缚着徐琴和木偶的血丝一根根断裂。',
      '病床上的男孩走下来。每走一步，他就老去一岁。走到你面前时，已经成了那个在来生旧货店把头盔卖给她的白发老人。',
      '“你还记得自己叫什么吗？”\n“韩非。”\n“那你记得，自己一共死了多少次吗？”\n“' + deaths + '次。”',
      '“你刚才经历的，是我小时候的记忆。只有最不幸的人才会拥有黑盒。它选择了我，我又选择了你。”',
      '“打开反面的盖子，可以彻底毁掉这个充满灾厄、不幸的世界。打开正面，能找到离开的路，救赎这里。我选了反面，失败了。”',
      '“我想救赎这个世界。但我也觉得，有些东西应该被毁掉。”\n你双手抓住黑盒上下两面，同时掀开。',
      '盒子里没有异变——里面还是黑盒。\n“每提升一级管理者，就能打开一层。走到最后的人，才知道里面藏着什么。”\n老人把黑盒放进你的心口，消失前的最后一句话是：“加快探索吧。在我当年找到的答案出现之前。”',
      '“编号0000玩家，你已越阶完成F级管理者任务——楼长。”\n“获得F级管理者称号「楼长」。获得可成长F级管理者天赋「招魂」。当前等级：6。”',
      '“招魂：有一定概率将拥有撞灵体质的玩家，以某种形式呼唤到身前。每个夜晚只能使用一次。”',
      '徐琴就坐在你身边，餐刀上的血越擦越多。你如实告诉她：我是为了找你，才上的九楼，在那个梦里死了' + deaths + '次。\n她擦刀的手停了一下，没抬头，只轻轻“嗯”了一声。\n“徐琴友善度 +20。你和徐琴的邻里关系，升至友好。”',
      '她告诉你，1094那个戴着面具的木偶是从游乐园逃出来的；最后两块拼图，就藏在九楼的角落。\n而十楼，那扇一直紧闭的门，终于为你打开了。'
    ], () => {
      A.ui('chime'); showToast('获得：F级称号「楼长」 / 天赋「招魂」 / 九楼拼图 x2（7/7）', 'gold', '十楼已开放。去1101看看楼长留下的东西，然后回1044完成拼图');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 终章：人体拼图与黑盒
  // ============================================================
  function openFinaleScene(note) {
    showChoice({
      kicker: 'F级血色任务 · 人体拼图', title: '最后一块拼图', lockClose: true,
      body: '你把七块残躯带回最深处卧室，按记忆里的位置，一块一块拼回魏有福的身上。可刚拼好，黑红的血就从缝隙里渗了出来——里面传来一个小女孩的哭声。\n七具躯体猛地暴起，黑线把它们绞成一团巨大的怪物。怪物的心口，浮出一张干净、无暇的脸。\n八号。\n最后一块拼图，不是碎片，而是一个完整的人。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '一手拽出女孩，一手把拼图填回怪物胸口', desc: '第七块嵌进缺口，怪物的形状终于完整了。', true: true, onPick: openFinaleScene2 },
        { label: '先把七块拼图拼回魏有福', desc: '你想先让那个总挡在别人前面的男人完整起来。', onPick: () => { damageSanity(8); openFinaleScene('血肉不肯融合。黑线从缺口里伸出来，把拼图又吐回了地上。先救那个女孩——她才是关键。'); } },
        { label: '退出去，叫徐琴来帮忙', desc: '这张脸才是症结。', onPick: () => { damageSanity(6); openFinaleScene('你刚退到门口，房门就消失在墙里。七道痛苦的视线一齐落在你身上——这里没有退路。'); } }
      ]
    });
  }
  function openFinaleScene2(note) {
    showChoice({
      kicker: 'F级血色任务 · 人体拼图', title: '唯一的家人', lockClose: true,
      body: '怪物完整了。可它没有平静下来，反而发出比刚才更响的哀鸣，屋里的寒意几乎把你的脚冻在地上。\n小八赤着脚，被黑线拖在半空。她没有看你，只是望着那团由七个人组成的怪物。\n她的眼睛那么干净。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '让女孩自己去拥抱他们', desc: '她轻轻说：“这是我的家人。我唯一的家人。”', true: true, onPick: finishFinale },
        { label: '冲上去把她从黑线里拽回来', desc: '你怕她再被吞进去。', onPick: () => { damageSanity(8); openFinaleScene2('黑线像有生命一样缠住你的手臂。小八回头看了你一眼，摇了摇头。\n她还想回到他们身边去。'); } },
        { label: '举刀去砍那些黑线', desc: '蛮力解不开这些怨恨。', onPick: () => { damageSanity(8); openFinaleScene2('刀砍在黑线上，震得你虎口发麻，黑线却一根也没断。\n你想起上次碰到它时的绝望——得换个办法。'); } }
      ]
    });
  }
  function finishFinale() {
    closeModal(true);
    const f = state.flags; f.family_restored = true; f.skill_touch = true;
    state.sanity = clamp(state.sanity + 30, 0, 100); A.ui('good');
    startDialog('1044 · 最深处卧室', [
      '小八赤脚走过去，张开短短的手臂，抱住了那个比她高大许多的怪物。',
      '怨气像被戳破的气球，一点点瘪了下去。黑线寸寸断裂，怪物裂开——七个人按着死亡的时间，一个接一个从里面爬出来。',
      '魏有福第一个站起来。他的身体好完整，阴冷的气息却比从前更淡了。他看向你，苍白嘴唇抖了很久，说出两个字：“谢谢。”',
      '“F级血色任务——人体拼图，已完成。”\n“三倍经验结算。自由技能点 +1。魏有福等八名受害者友善度 +10。”',
      '“由于你亲自把死者的灵魂拼完整，获得稀有奖励：F级能力「触摸灵魂深处的秘密」。编号0000玩家，当前等级：7。”',
      '“已获得魏有福的认可。你们的关系被定义为——家人。”',
      '人生图谱的「家人」栏里，第一次出现了一串名字：魏有福、阿美、崔天赐、崔彩依、肖晴、张灵梵、谷烨，还有小八。',
      '客厅的电视还开着。今晚的44台没有雪花，也没有阴间动画，只是一段很普通的家庭录像：好多人围着一桌热饭，笑得很吵。',
      '你转过头，擦了擦脸。\n“原来这就是……有家人的感觉。”'
    ], () => {
      A.ui('chime'); showToast('F级任务「人体拼图」完成 · 获得「触摸灵魂深处的秘密」', 'gold', f.real_truth ? '回到1044客厅，打开黑盒，做出最后的选择' : '去表世界找厉雪收网，再回1044打开黑盒');
      saveGame(false); updateHUD(true);
    });
  }
  function openBlackBoxChoice() {
    const ready = !!state.flags.real_truth;
    showChoice({
      kicker: '终章 · 黑盒的两面', title: '你要打开哪一面？', lockClose: true,
      body: '黑盒握在手里，比想象中要轻。\n上任楼长选了反面，失败了。他说，正面、反面的力量可能都想杀你。\n“我没有信心。但这和做选择又有什么关系？”\n\n' + (ready ? '（现实里，厉雪已经收网。三段真相、双生花的结局，都已经有了着落。）' : '（现实调查尚未完成。若能先把三段真相交给厉雪，或许你能同时打开两面。）'),
      choices: [
        { label: '正面 · 找到离开的路，救赎这个世界', desc: '更温和的一条路。你会醒来，但有些东西可能永远留在1044。', onPick: () => chooseEnding('front') },
        { label: '反面 · 彻底毁掉这个充满灾厄的世界', desc: '和上任楼长一样的选择。没有人知道尽头是什么。', onPick: () => chooseEnding('back') },
        ready ? { label: '两面皆开 · 救赎该救的，毁掉该毁的', desc: '“我想救赎这个世界。但我也觉得，有些东西应该被毁掉。”', true: true, onPick: () => chooseEnding('both') } : { label: '两面皆开（尚未满足条件）', desc: '先把现实里的三段真相交给厉雪，完成收网。', disabled: true },
        { label: '收回手，先不打开', desc: '黑盒不会跑。也许还有没做完的事。', onPick: () => closeModal() }
      ]
    });
  }

  // ============================================================
  // 互动分发
  // ============================================================
  function handleInteract(it) {
    const f = state.flags;
    switch (it.kind) {
      case 'object': {
        const d = D.DIALOGUES[it.dialog]; if (!d) break;
        startDialog(d.speaker, d.lines); break;
      }
      case 'echo': pickEcho(it.echo); break;
      case 'npc': interactNpc(it.npc); break;
      case 'patch': {
        const pid = it.patchId, p = patchById(pid), lines = {
          p1: ['你翻开储物间最底下的纸箱。童装的吊牌下面，压着一块已经发凉的指骨，还有半枚童模的纽扣。', '“第一块拼图。”\n你想不起这个孩子的名字，可电视上那张模糊的脸，忽然清晰了一瞬。'],
          p2: ['灵坛已经碎了，白米和香灰下露出一个暗格。里面躺着一块裹着符纸的残躯，和一只睫毛上沾着纸灰的眼睛。', '“第二块拼图。”\n角落的纸人轻轻晃了晃，像是在说谢谢。'],
          p3: ['杂物柜里堆着发臭的血袋和针管。你把它们拨开，摸出一个用黑布包着的小盒子。', '盒子里是一截腕骨。黑布背面绣着一个名字：肖晴。她本该站在讲台上的。']
        }[pid] || [p.desc];
        collectPatch(pid, lines, pid === 'p3' ? () => { f.six_explored = true; f.six_cleared = true; state.currency += 2; A.ui('good'); showToast('G级主线任务「探索六楼」已完成', 'teal', '六楼清空 · 香火 +2'); saveGame(false); updateHUD(true); } : null);
        break;
      }
      case 'fuse': {
        f.fuse_done = true; f.met_meng = true; state.currency += 1; A.ui('power');
        startDialog('1031 · 保险丝盒', ['你拉下总闸，把烧断的保险丝换好。客厅的灯闪了两下，亮了起来。', '“好孩子，先别开灯。”孟诗从厨房探出头，手里端着一盘刚包好的饺子，“……阿婆眼神不好。过来，先吃口热的。”'], () => { showToast('孟诗友善度 +5', 'teal', '再和孟诗说说话，问问对面那扇贴满符纸的门'); saveGame(false); updateHUD(true); });
        break;
      }
      case 'icebox': {
        if (!f.meng_truth) startDialog('上锁的卧室', ['门上挂着一把老式铜锁。孟诗说，那是她孩子的房间，谁也不能进。', '门缝里渗出一点冰冷的白气，像是有台老冰柜在昼夜不停地响。']);
        else startDialog('冰柜与烂书', ['你掀开黑布。冰柜里仍是一摞冻得发硬的烂书，书下露出那张陌生人的脸。', '最上面那本叫《灵魂的蝴蝶》，封面印着一行字：神经灰质的花园里，灵魂像蝴蝶一样振翅。', '“我会让老三伏法的。”你在心里说。']);
        break;
      }
      case 'ku': openKuScene(''); break;
      case 'tv': {
        if (f.tv_done) { startDialog('44台', ['电视还在放。雪花里偶尔掠过一桌人吃饭的影子，碗筷碰在一起，热闹得像真的一样。', '你伸手拍了拍机壳。屏幕闪了一下，那些影子没有消失。']); break; }
        if (!f.know_wei_wish) { startDialog('1044 · 老式电视', ['你在客厅找到一台老式方箱电视，调到 44 台时，雪花里传出一个男人的声音，断断续续地念着：“拆解、化蛹、解脱、美……”', '你忽然意识到：你连魏有福是谁、他想要什么都不知道。这样坐下去，只会被那张脸拖进屏幕里。', '该先醒过来，去现实里的北街21号院问问他的父亲。\n（也可以按 E 查看1044客厅里的头盔，退出游戏。）']); break; }
        openTVScene(''); break;
      }
      case 'bathmirror': {
        if (!f.tv_done) { startDialog('水雾镜', ['卫生间的镜子蒙着厚厚的水雾。你伸手抹了一下，雾气又慢慢合拢。', '水声从身后传来。你决定先完成客厅里那件新手任务。']); break; }
        if (!f.eight_song) {
          startDialog('1044 · 水雾镜', [
            '镜子里的雾气忽然自己散开了。七道残缺的人影被黑线拆开、拉长，又缝成一个巨大的怪物。',
            '怪物的胸口浮出一张陌生女孩的脸——十三四岁，赤裸着肩膀，一根黑线贯穿她的身体。她睁开了眼睛。',
            '她不会说话，只看着电视里的画面，断断续续地哼起一首短歌：\n“爸爸把妈妈的长发，缝成我的新衣裳。\n乖孩子有糖吃，坏孩子要去食堂。\n哥哥姐姐去了远方，弟弟妹妹越来越少。\n爸爸说我缺一双翅膀——”',
            '你看见水汽上浮现一行反字。辨认了很久：“那个孩子马上就要出现了。帮帮她。”',
            '你用力记住歌里的词：森林、黑房子、新衣裳、翅膀。\n也许现实里的警察，能听懂这首歌。'
          ], () => {
            f.eight_song = true; state.currency += 1; markDoc('song', true); A.ui('chime');
            showToast('获得线索：八号的短歌', 'teal', '把森林、黑房子、新衣服和翅膀告诉厉雪 · 香火 +1');
            saveGame(false); updateHUD(true);
          });
        } else { startDialog('水雾镜', ['镜子里的雾气不再写字。', '可你每次经过，总觉得有一双干净的眼睛，在水汽后面安静地看着你。']); }
        break;
      }
      case 'deep': {
        if (f.family_restored) { startDialog('最深处卧室', ['七个人并排坐在床边，小八夹在中间，脚够不到地面。魏有福抬头看见你，朝旁边挪了挪，给你留出一个位置。', '阿美把手里的梳子递给你，崔彩依和崔天赐在抢一只玩具熊，肖晴在讲一个只有大学生才听得懂的笑话。', '“今晚的电视演什么？”魏有福问。', '你坐下来，第一次觉得，44 台的信号似乎也没那么差了。']); break; }
        if (f.warden_done && patchesCount() >= 7) { openFinaleScene(''); break; }
        startDialog('最深处卧室的门', ['门缝里透出针一样的冷气。七道背影并排坐在床边，老式电视的声音从门板里渗出来。', '你下意识摸了摸口袋：拼图 ' + patchesCount() + ' / 7。' + (patchesCount() >= 7 ? '\n七块都齐了，可你总觉得还少一个关键。也许要先弄清楚楼长的事。' : '\n还不到时候。先把七块拼图找齐，再去会一会楼上的东西。')]);
        break;
      }
      case 'bed': {
        const before = state.sanity; state.sanity = Math.min(100, state.sanity + 20); A.ui('chime'); saveGame(false); updateHUD(true);
        showToast('你在旧床上躺了一会儿', 'gold', `精神阈值 +${round(state.sanity - before)} · 进度已保存`);
        break;
      }
      case 'headset': enterApartmentFromReal(); break;
      case 'helmet': {
        if (!f.tv_done) {
          if (!f.know_wei_wish) { startDialog('游戏头盔 / 系统', ['退出键是灰色的。\n“游戏时长超过三小时，并且至少完成一件任务后，才可以退出游戏。”', '你低头看着手里那枚冰凉的头盔，忽然想起：你甚至不知道魏有福是谁，不知道他想要什么。', '先回现实，去北街21号院问问他的父亲吧。\n（你摘下头盔，把连接线一根根拔掉。）'], () => exitToRealworld()); }
          else startDialog('游戏头盔 / 系统', ['退出键是灰色的。\n“游戏时长超过三小时，并且至少完成一件任务后，才可以退出游戏。”', '客厅里的44台还亮着。先去把那个“看电视”的新手任务完成。']);
          break;
        }
        exitToRealworld(); break;
      }
      case 'blackbox': openBlackBoxChoice(); break;
      case 'npcspecial': interactNpc(it.npc); break;
      case 'kitchen': openShop(); break;
      case 'eatroom': {
        if (!f.no_look_done) startDialog('1051 · 吃人的房间', ['1051的门虚掩着。里面比楼道还要黑，像整间屋子的光都被吞干净了。', '黑暗深处，慢慢睁开两只猩红的眼睛。鼻尖同时涌来一股停尸房般的恶臭。', '你的戒指冻得发痛。你本能地退后——现在，最好别进去。']);
        else startDialog('1051 · 吃人的房间', ['黑暗里的两点猩红慢慢眯了起来，像吃饱了的猫。', '它伸出一缕黑雾，把门边一只空盘子卷了回去。“咀嚼”声很轻，听着竟有点心满意足。', '你悄悄把1051的门掩上。至少今晚，它不会再饿了。']);
        break;
      }
      case 'den': openDenScene(''); break;
      case 'needle': {
        if (!f.six_1064_cleared) { startDialog('1062 · 门缝', ['1062的门缝里夹着一支用过的针筒，针尖还挂着血珠。', '窗户后面有道人影一闪而过。你听见1064那边传来粗重的呼吸声——现在过去，你可能会被两面夹击。']); break; }
        openNeedleScene(''); break;
      }
      case 'loot6': {
        if (!f.six_explored) {
          collectPatch('p3', [
            '1061和1063的杂物柜里塞满了血袋、针管和几件撕破的囚服。你把它们一件件拨开，摸出一个用黑布包着的小盒子。',
            '盒子里是一截腕骨，黑布背面绣着一个名字：肖晴。',
            '她二十岁，是女大学生，也是兼职家教。她本该站在讲台上，把粉笔字写得工工整整。',
            '“第三块拼图。”你把盒子收进怀里。六楼的四间房，终于都搜干净了。'
          ], () => {
            f.six_explored = true; f.six_cleared = true; state.currency += 2; A.ui('good');
            showToast('G级主线任务「探索六楼」已完成', 'teal', '六楼清空 · 香火 +2');
            saveGame(false); updateHUD(true);
          });
        }
        break;
      }
      case 'mirror': {
        if (f.mirror_done) { startDialog('1074 · 镜屋', ['镜中人比上次更像你了。它冲你缓慢地笑了一下，像是在问：今天，还要玩吗？', '你答应过它，要回来告诉它什么叫真正的救赎。\n不是现在。但你会回来的。']); break; }
        startDialog('1074 · 镜屋', ['1074的门锁早就被人弄坏了。你推门进去，客厅正中央立着一面等身镜，正对着门口。', '镜子里照不出你的人影，只有一行用血写下的字：擅动者死。', '身后传来沉重的脚步声——那些追你的东西，也上楼了。你的后背碰到了冰凉的镜面。', '系统提示音在耳边响起：“G级隐藏任务——镜神的游戏，已触发。”'], () => openMirrorGame());
        break;
      }
      case 'yingclue': handleYingClue(it.clue); break;
      case 'yinggift': {
        if (!f.ying_clues) { startDialog('1084 · 空鱼缸', ['一个小小的鱼缸架在客厅角落，水已经干了，只剩几粒彩色石子。', '娃娃堆里传出很轻的声音：“我的生日礼物呢……”\n你应该先查清这间屋子的三条线索。']); break; }
        if (!f.goldfish) { startDialog('1084 · 空鱼缸', ['空鱼缸。应月一直念着“生日礼物”。', '也许现实里的厉雪能查到那是什么。先把在这里看到的线索告诉她。']); break; }
        if (f.yingyue_done) { startDialog('1084 · 应月', ['应月抱着鱼缸坐在床沿，两条金鱼在她指间游来游去。', '她抬起头，小声问：“你明天还会来吗？”\n“会。”你说。']); break; }
        openYingGiftScene(''); break;
      }
      case 'trial': {
        if (f.warden_done) { startDialog('1091 · 楼长的记忆', ['1091又变回了普普通通的旧居。遗照上的脸不见了，火盆里的灰也冷透了。', '门后只剩下一条被血丝勒出的浅痕。你知道，前任楼长已经魂飞魄散。']); break; }
        if (patchesCount() < 5) { startDialog('九楼 · 1091', ['九楼的楼道竟然异常普通。没有血，没有臭味，安静得像没人住过。', '你走到1091门前，戒指却忽然冷得发痛。门缝里传来许多声音：剁骨头的声音、小孩的哭声、头发摩擦瓷砖的沙沙声。', '你低头看口袋：拼图只有 ' + patchesCount() + ' / 7。\n至少得找回五块，才有资格推开这扇门。']); break; }
        openConfirm({ title: 'F级管理者任务 · 楼长', body: '1091门后有楼长小时候的记忆，也是每任楼长都要走一遍的轮回。\n\n· 建议领取等级：10—20 级；你只有 ' + calcLevel() + ' 级，属于越阶。\n· 在记忆里死亡没有通常的死亡惩罚，但每次都会失去一部分记忆。\n· 如果忘记自己是谁，就会永远留下。\n· 进入后无法退出，直至通关。\n\n你要推开这扇门吗？', confirmLabel: '推开它', onConfirm: openTrialModal }); break;
      }
      case 'muppet': {
        if (!f.warden_done) { startDialog('1094 · 门缝', ['1094的门缝里，立着一只比人还高的木偶。它脸上的彩绘面具正对着门，胸口敞开着，堆着几颗早已腐烂的心脏。', '你的戒指冷得发烫。它似乎受了很重的伤，可你仍能听见胸腔里传来极轻的“咚、咚”。', '现在，最好不要靠近。']); break; }
        startDialog('1094 · 戴面具的木偶', ['那只木偶靠在墙角，木制的关节上还缠着断裂的血丝。它脸上的面具摘不下来，面具后面没有五官。', '“它十几年前从附近的游乐园逃出来，被楼长收留了。”徐琴的声音从门口传来，“面具才是它的本体。以前楼长就是靠它巡楼的——那阵蹦蹦跳跳的脚步声，就是它。”', '你蹲下来，对木偶说：“等你好了，带我去那个游乐园看看。有人告诉我，迷宫最深处有一扇门。”', '木偶没有回答。它胸口的心脏轻轻跳了一下。']);
        break;
      }
      case 'wallmap': {
        startDialog('1101 · 墙上的手绘地图', ['1101干净得不像话。没有灰尘、霉味，也没有血。墙上挂着一幅手绘地图，用红笔圈起了周边好几栋建筑。', '最远的一角，画着一个歪歪扭扭的红问号：出口？\n地图西侧，一所学校被红笔反复圈了三遍——益民私立学院。', '你逐条把路线背下来。手指抚过墙面时，系统提示音响起：“已记录：已探索区域——幸福小区一号公寓。地图功能已解锁。”', '“每个提升一级管理者，就能打开一层。”\n你摸了摸心口。那里住着一只黑盒，还有下一只。'], () => {
          f.map_unlocked = true; A.ui('chime'); showToast('地图已解锁：幸福小区一号公寓', 'teal', '书桌上好像还放着前任楼长的遗物');
          saveGame(false); updateHUD(true);
        });
        break;
      }
      case 'desk1101': {
        startDialog('1101 · 书桌', ['书桌上摆着一张教师工作证，和一本封皮发黑的习题册。', '“益民私立学院 · 教师工作证”——G级血色物品。佩戴可自由进入学院。地图上，它被红笔圈了三遍。', '那本习题册叫《被诅咒的课后作业》。每一页都写着新的题目，旧题被墨水涂掉，墨迹里隐约透出孩子的脸。', '你把它们收进怀里。系统提示：“这两件遗物已经跟随你。前任楼长把记忆撕成碎片，藏在了红圈标注的每一栋建筑里。”'], () => {
          f.loot_1101 = true; f.teacher_pass = true; f.cursed_homework = true; A.ui('pickup');
          showToast('获得：益民私立学院教师工作证 / 被诅咒的课后作业', 'gold', '这些是前一百章留下的线头——益民私立学院、游乐园与「出口？」');
          saveGame(false); updateHUD(true);
        });
        break;
      }
      default: break;
    }
  }

  // ============================================================
  // NPC 与试镜 / 现实调查
  // ============================================================
  function interactNpc(id) {
    if (id === 'meng') talkMeng();
    else if (id === 'xuqin') { if (!state.flags.no_look_done) { showToast('1052没有回应', 'red', '门板上写满了“死”字。先完成楼梯间的考验。'); return; } if (!state.flags.xq_friend) openDinnerScene('', 1); else talkXuqinDynamic(); }
    else if (id === 'lixue') talkLixue();
    else if (id === 'huangying') talkHuang();
    else if (id === 'jiangyi') talkJiangyi();
    else if (id === 'wei') talkWei();
    else if (id === 'changshou') talkChangshou();
  }
  function talkMeng() {
    const f = state.flags;
    if (!f.fuse_done) { startDialog('孟诗', ['“新搬来的？住 1044 吧……那屋子有些年头了，夜里别总开着灯。”', '她指了指客厅墙上的电闸盒，有些不好意思地笑了笑：“阿婆正想包点饺子，可家里的保险丝断了。”', '“你要是不嫌弃，帮阿婆看看？换好了，阿婆请你吃饺子。”']); return; }
    if (!f.talisman_given) {
      startDialog('孟诗', ['“亮堂多了。谢谢你，孩子。”孟诗端出一盘热腾腾的饺子，却没怎么动筷。', '“你住的那间屋子对面——1034，门上贴着符纸。那间屋子，以前总丢孩子。”', '“晨晨是阿婆的孙子。他总说，有个叫‘哭’的朋友在等他。昨天他又跑出去，到现在还没回来……”', '她从贴身的衣袋里取出一枚斑驳的玉坠，郑重地给你戴上：“这是阿婆的母亲留下的。夜里走道黑，戴着它，心里踏实。”', '“拿着。对面的门，开电灯是看不清的。要是遇见那些孩子……护身符会替你挡一下。就一下。”'], () => {
        f.talisman_given = true; f.met_meng = true; A.ui('pickup'); showToast('获得物品：孟诗的护身符', 'gold', '去三楼对面的 1034，把晨晨带回来');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (!f.chenchen_saved) { startDialog('孟诗', ['“晨晨还在 1034……那扇门后有很多孩子，阿婆腿脚不好，进去只会添乱。”', '她替你理了理衣领，握住那枚玉坠：“握紧它。别怕，但也别逞强。”']); return; }
    if (!f.meng_truth) { openMengTruthDialog(); return; }
    if (f.family_restored) { startDialog('孟诗', ['“阿婆听见你屋里有人笑了。还有个小姑娘，在唱歌。”', '她把饺子往你面前推了推，眼角弯起来：“快趁热吃。吃完了，就回家。”']); return; }
    if (!f.case_meng) { startDialog('孟诗', ['“老三的事……阿婆已经告诉你了。可阿婆不知道，还能信任谁。”', '她看着你：“你如果认得信得过的警察，就告诉他们吧。十年了，该有个结局了。别学阿婆，一直等。”']); return; }
    startDialog('孟诗', ['“那间屋子的事，你已经知道了。阿婆守着那个秘密十年，总怕说出口，就真的再也等不到他回来。”', '“可守着尸体等来的，不是孩子。”她抬起头，眼里很平静，“你忙你的去吧。这栋楼还有很多人，在等人把他们的结局写完。”']);
  }
  function openActingScene(note) {
    showChoice({
      kicker: '老城区 · 北街15号院《恶之花》片场', title: '试镜 · 第二受害人魏有福', lockClose: false,
      body: '姜义把剧本卷成一个筒，指了指楼道。“别演鬼。鬼人人都怕——我要你演一个人。”\n“魏有福，二十六岁，普通上班族，常年加班。那天深夜，他走在回家的楼道里，忽然觉得……身后有人。”\n“来，给我一段。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '瞪大眼睛，尖叫着抱头乱跑', desc: '把恐惧全都摆在脸上。', onPick: () => openActingScene('姜义捏了捏眉心：“跑龙套的都比你像样。我让你演恐惧——不是让你扮演滑稽。”\n再想想：你刚才在楼下见过真正的六楼邻居。他害怕的时候，脸上是什么样子？') },
        { label: '表情平静，手指却攥紧公文包，瞳孔慢慢收缩', desc: '恐惧不在大喊大叫里。它藏在那些忍着不发出声音的小动作里。', true: true, onPick: finishActing },
        { label: '抱歉，我演不了，先走了', desc: '现在就离开片场。', onPick: () => closeModal() }
      ]
    });
  }
  function finishActing() {
    closeModal(true);
    const f = state.flags;
    startDialog('姜义 / 剧组', [
      '你没有嚎叫，也没有跑。灯很亮，楼道里挤满人，你却像真的看见了什么——嘴角的肌肉先抽了一下，手指慢慢收紧，呼吸变浅，视线却死死定在半空。',
      '片场安静了几秒。',
      '“好。”姜义把卷成筒的剧本在手心一拍，“就你了。魏有福，你演。”',
      '“别怪我把话说在前头：后面有场戏，家属要到场。他们不是来看我们怎么死的，是来看我们怎么活着的。”',
      '你接过剧本。封面四个字，墨迹未干：《恶之花》。'
    ], () => {
      f.film_job = true; state.currency += 1; A.ui('chime');
      showToast('获得演出机会：《恶之花》魏有福', 'gold', '姜义认可了你的演技 · 香火 +1。记得常回片场看看');
      saveGame(false); updateHUD(true);
    });
  }
  function talkJiangyi() {
    const f = state.flags;
    if (!f.film_job) { openActingScene(''); return; }
    if (f.real_truth) { startDialog('姜义', ['“《双生花》定下来了。投资方看完剧本，一个字没改。”姜义把一沓新剧本拍在你怀里，封面上两个背靠背的背影：一个在阴影里，一个在阳光下。', '“孟长喜、孟长安，都给你演。”他说完，又补了一句，“演好点。别让那两个孩子，白来这世上一回。”', '“海报已经印了。你的名字，写在最上面。”']); return; }
    if (f.case_meng) { startDialog('姜义', ['“剧本我看了，现实你比我会查。”姜义把原剧本翻到结局，“可你让我怎么拍？用凶手撒的谎，给观众一个假结局吗？”', '他把纸往桌上一拍：“先等警察有结论。你要真能把孟家那两个孩子演活，我让你一个人分饰两角。听见没有？”', '远处，原定的男主角还在抱着剧本等电话。姜义没再看他一眼。']); return; }
    startDialog('姜义', ['“你来了。正好，我正想给魏有福加两场戏。”姜义指了指对面的摄影棚，“家属闹得厉害。我们拍的是人，不是血浆。”', '“你现在只是个镜头不多的配角，可戏不在多。”他递给你一瓶水，“去准备吧。下一场，是你从门外离开。”']);
  }
  function talkWei() {
    const f = state.flags;
    if (!f.met_wei) {
      startDialog('魏有福的父亲', ['老人正坐在北街21号院的台阶上，手里攥着一张旧照片。听见脚步，他慢慢抬起头。', '“你是……韩非？电视上那个，老姜剧组里的年轻人。”他笑了笑，眼角的皱纹像晒干的水渍，“我认得你。你那天，一直在看有福的照片。”', '“十年了。有福最大的心愿，就是给阿美一个家。他总说要补办一场婚礼，偷偷攒钱，连戒指都买好了……他还想抓住那个凶手。”', '老人把照片翻过来，背面是一对年轻夫妻憨厚又温柔的笑。', '“你要是真在查，就去查吧。有福……他嘴上不说，心里一直盼着有人替他讨个公道。”'], () => {
        f.know_wei_wish = true; f.met_wei = true; A.ui('chime'); showToast('获得线索：魏有福的未了心愿', 'teal', '给阿美一个家 · 补办婚礼 · 抓住凶手。回里世界 1044 看 44 台吧');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (f.family_restored) { startDialog('魏有福的父亲', ['“昨天晚上，我梦见有福了。”老人把旧照片贴在胸口，“他穿着结婚时的西装，牵着阿美，说他们办过婚礼了，让我别担心。”', '“我知道是梦。可那孩子笑得真高兴啊。”', '他抬头看你，眼睛红红的：“韩非，谢谢你。”']); return; }
    if (f.meng_truth || f.case_meng) { startDialog('魏有福的父亲', ['“听说案子有眉目了？”老人递给你一杯晾温的白开水，“厉警官前几天来过，什么也没说，只让我好好吃药、等消息。”', '“我不急。有福等了十年，我也等了十年。”他把桌上那三支没点的烟理了理，“总该有个能去告诉他好消息的日子。”']); return; }
    startDialog('魏有福的父亲', ['“有福爱拼乐高，也爱拼图。他说，再乱的东西，只要一块块对齐了，总能拼回原样。”', '“可人不是拼图，缺了哪一块，就再也回不来了。”', '老人看着墙上那张合影，不再说话。']);
  }
  function talkChangshou() {
    if (state.flags.real_truth) { startDialog('孟长寿', ['孟长寿坐在院里，低着头，手里捏着一张皱巴巴的传票。', '“老三不是一开始就坏的。他小时候只是……总被爸打。后来爸走了，他就更沉默了。”', '“妈说，哥要照顾弟弟。可我没照顾好他。”他抬起头，眼里布满血丝，“我有错，我知道。可妈和晨晨……那不是我。那真的不是我。”']); return; }
    startDialog('孟长寿', ['“你找我妈？她早就不在了。”男人掐灭烟头，望向三楼，“这院子是她的。她说我们三个都忙，不用常回来。可后来她就再也没回来。”', '“老二自从妈走后就不见了。老三……老三在永生制药上班，很出息。”他说到“很出息”三个字时，手指不自觉地抖了一下。', '“你认识老三？”']);
  }
  function talkHuang() {
    const f = state.flags;
    if (!f.met_huang) {
      startDialog('黄赢', ['“你也在玩《完美人生》？”穿白西装的男人自来熟地拍了拍你的肩，笑得露出一口白牙，“我叫黄赢，新沪男科医院副院长。其实我最讨厌正装，可家里非逼我来——这不，溜出来看看这款游戏。”', '“我是第六次内测的特邀测试员，编号 0999，刚十四级。”他凑近了些，“我们的游戏可好玩了，每天去医院实习、查房、追护士……深度世界？哈哈，那是谣言，开发方都辟谣了。”', '你问起“黑盒”。他眨了眨眼，压低声音：“你也听过那个彩蛋？老董事长的遗嘱里说，这世上有一只黑箱，装满了人世间的遗憾、怨念、仇恨和恶意。”', '“三条提示：它在世界的最深处、脑海的最深处、人心的最深处。”他摊了摊手，“可惜第三次内测以后，老董事长设计的剧情全被删了。没人找得到。”', '“对了，”他忽然想起来似的，“凌晨三点五十九，444号聊天室。我在那儿等你。嘘，别告诉别人。”'], () => {
        f.met_huang = true; f.chat_444_hint = true; A.ui('chime'); showToast('获得线索：黑盒的三条提示', 'teal', '凌晨 03:59–04:01，444号聊天室（先完成新手任务、把等级升到3）');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (!f.chat_444) { startDialog('黄赢', ['“444号聊天室啊。凌晨三点五十九，四分零一就灰了，跟灰姑娘似的。”', '“我每晚都去冒个泡，从没见过什么鬼。”他笑得很开心，“倒是你，叫什么？公测之后，咱们一起做任务啊。”']); return; }
    startDialog('黄赢', ['“昨天凌晨你是不是去过444？”黄赢的眼睛亮了一下，“我就说那间房有点怪！别人都说我话多，只有你肯听。”', '“你说，会不会真有另一种完美人生？……算了。现在这样就挺好。”', '他拍了拍你的肩：“等公测，我带你去论坛里传的那几个隐藏任务。报酬最高的那种。”', '你看着他真诚的脸，忽然不知道，该羡慕他，还是该替他担心。']);
  }

  // —— 厉雪：三段真相与收网 ——
  function talkLixue() {
    const f = state.flags;
    const reports = pendingReports();
    const opts = [];
    if (reports.includes('meng')) opts.push({ label: '汇报：孟诗上锁卧室里的冰柜', desc: '三个养子、一个流浪汉、一只脑中的“蝴蝶”，以及冬花造冰厂。', true: true, onPick: () => reportMeng() });
    if (reports.includes('forest')) opts.push({ label: '汇报：八号的短歌', desc: '森林、黑房子、新衣裳、翅膀。而韩非本人，也来自幸福福利院。', true: true, onPick: () => reportForest() });
    if (reports.includes('ying')) opts.push({ label: '汇报：应月的三条线索', desc: '发偶、画册、床底刻痕。她一直在等一份“生日礼物”。', true: true, onPick: () => reportYing() });
    if (reports.includes('final')) opts.push({ label: '收网：把三段真相串起来', desc: '孟家三兄弟、应青梅一家，还有那个叫“蝴蝶”的东西。', true: true, onPick: () => reportFinal() });
    opts.push({ label: '聊聊近况', desc: '案子之外，她也关心你最近有没有好好吃饭。', onPick: () => { closeModal(true); chatLixueSmall(); } });
    opts.push({ label: '我先走了', desc: '合上手记，离开派出所门前。', onPick: () => closeModal() });
    const body = reports.length
      ? '厉雪把摩托车停在路灯下，摘了头盔看你。“又梦见了什么？”她掏出小本子，语气半信半疑，手却已经准备记了。\n\n她相信你——至少，相信你每次说出口的，都不是胡话。'
      : '厉雪正低头整理案卷。“有新进展我会告诉你。别一个人去招惹那些凶手，听见没有？”她抬眼看你，“你脸色不好。又熬夜了？”\n\n目前没有需要汇报的新线索。去游戏里再看看吧。';
    showChoice({ kicker: '表世界 · 幸福路派出所', title: '厉雪', body, choices: opts });
  }
  function chatLixueSmall() {
    const f = state.flags;
    let lines;
    if (f.real_truth) lines = ['“孟家三兄弟都控制住了。应青梅母女在押，她丈夫的通缉令也发出去了。”厉雪把一杯热水塞给你，“舆论很大，电影那边，姜义已经去找资方了。”', '“至于‘蝴蝶’……还没有下落。但这次，我们不会再等十年。”', '她顿了顿，别开脸：“你是第一个让我觉得，演员也能救人的人。”'];
    else if (f.case_meng || f.case_forest || f.case_yingyue) lines = ['“你提供的线索还在查。老师那边也盯得很紧。”厉雪把摩托车钥匙在手里转了一圈，“我知道你急。但证据是一点点长出来的，不能像演戏一样跳着来。”', '“别再去那些危险的地方一个人扛了。”她看了你一眼，“……至少，把我当成你的人。能帮上忙的人。”'];
    else lines = ['“你最近怎么总往老城区跑？脸色越来越差。”厉雪把一瓶水递给你，“再这样下去，不等凶手找你，你自己先倒下了。”', '“有事就给我打电话。”她别过头，声音低了一点，“别总是一个人。”'];
    startDialog('厉雪', lines);
  }
  function reportMeng() {
    closeModal(true);
    startDialog('厉雪', [
      '“你是说……孟诗家冰柜里藏着一具男尸？而且是她的小儿子孟长安杀的？”厉雪飞快地记着，笔尖几乎戳破纸面。',
      '“孟长安，永生制药临床研究高管。贺守业，北街福利院院长，十一年前就死了。孟长喜，失踪……还有那只‘蝴蝶’。”',
      '她合上本子，抬头看你：“我老师一直保存着当年原始案宗。冬花造冰厂，我今晚就带人去查。”',
      '“你回到游戏里，再帮我问问孟诗——孟长安小时候是什么样子。一个人不会一夜之间变成凶手。”'
    ], () => {
      state.flags.case_meng = true; markDoc('meng_case', true); A.ui('good');
      showToast('现实调查进展：冬花造冰厂', 'teal', '已记入线索 · 离开派出所前，如果有新发现，随时可以再找厉雪');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportForest() {
    closeModal(true);
    startDialog('厉雪', [
      '“八号？那个身份查不到的女孩？”厉雪的表情一下严肃起来，“短歌里的森林、黑房子、新衣服、翅膀……”',
      '“十年前案子刚发的时候，有人在郊区烂尾楼里发现过一个流浪汉。他叫江将，智力有些缺陷，总在拼图店门口转悠。后来他死了——是冰箱藏尸案的第一位死者。”',
      '“他留下一幅画：黑色的树，黑色的房子，周围全是没有头的小人。当时没人能看懂，只当他心理阴暗。”',
      '“还有，魏有福的二手车里有块带泥的童装碎布，和北街福利院一个失踪孩子当天穿的一样。”她抬眼，“福利院的院长叫贺守业。还有，韩非，你自己也是孤儿吧？幸福福利院？”',
      '“……别紧张。”她把水递给你，“你告诉我们的是线索，不是自首。”'
    ], () => {
      state.flags.case_forest = true; state.flags.heart_foster = true; markDoc('forest', true); A.ui('good');
      showToast('现实调查进展：黑色森林与童装', 'teal', '已记入线索 · 继续寻找下一段真相');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportYing() {
    closeModal(true);
    startDialog('厉雪', [
      '“应月，七岁，红裙，眼疾，老城区北街失踪。”厉雪很快调出了寻人启事，“发布人叫应青梅——是她姨母。”',
      '“画册、日记、头发人偶、床底刻痕……这些已经够立案了。我马上联系辖区把人控制住。”',
      '过了十几分钟，她的手机震了震。厉雪看完，很久没有说话。',
      '“应月的父母去世前签了器官捐献，把角膜留给女儿。应青梅一直拖着不让她手术。”她的声音有点哑，“角膜失效以后，医生偷偷把保存瓶送还给了应月。”',
      '“可应青梅的女儿明美，把瓶子里的营养液倒进了鱼缸，又灌了鱼缸的水回去。”',
      '“应月一直在等的那份‘生日礼物’，就是那两条被养在鱼缸里的金鱼。”她拿出一个用布包好的小玻璃缸，递给你，“我请示过了。这案子需要‘亲眼确认’——你带它回去吧。”'
    ], () => {
      state.flags.case_yingyue = true; state.flags.goldfish = true; markDoc('ying', true); A.ui('pickup');
      showToast('获得物品：装着金鱼的鱼缸 · 现实调查进展：应月案', 'gold', '回里世界 1084，把生日礼物交给应月');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportFinal() {
    closeModal(true);
    startDialog('厉雪', [
      '“孟长寿、孟长喜、孟长安，都已经控制住了。”厉雪把三份讯问笔录摆在桌上，神情疲惫又掩不住激动，“他们在生态保护林最深处挖出了一间‘伊甸之屋’。下面埋着的孩子，终于都有名字了。”',
      '“孟长喜把‘蝴蝶’的事直播了出去。现在全网都在问，那到底是什么。”',
      '“应青梅母女已被批捕，她丈夫还在追捕。‘蝴蝶’——我们还在找。但这次，不会再让任何人等十年。”',
      '她拿起手机，拨通了姜义的电话。“嗯……他就在我旁边。改名字，改剧本，海报重印。”她把手机递给你，“姜导说，他要让你一个人演孟长喜和孟长安。一个人，两辈子。”',
      '“你是第一个让我觉得，演员也能救人的人。”厉雪把一本新的笔录推到你面前，最下面签着她的名字，“剩下的，交给法律。”'
    ], () => {
      state.flags.real_truth = true; state.flags.film_upgraded = true; markDoc('truth', true); state.currency += 3; A.ui('chime');
      showToast('现实调查 · 收网完成', 'gold', '电影《双生花》定档 · 已具备同时打开黑盒两面的资格 · 香火 +3');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }

  // ============================================================
  // 结局
  // ============================================================
  function chooseEnding(id) {
    if (!D.ENDINGS[id]) return;
    if (id === 'both' && !state.flags.real_truth) { A.ui('deny'); showToast('还差现实里的三段真相', 'red', '先把孟诗的冰柜、八号的短歌与应月的线索交给厉雪并收网。'); return; }
    state.flags.final_choice_done = true;
    showEnding(id);
  }
  function showEnding(id) {
    if (!D.ENDINGS[id]) return;
    ui.ending = id; state.flags.final_choice_done = true;
    runtime.wantResumeLock = false;
    if (!meta.endings.includes(id)) { meta.endings.push(id); saveMeta(); }
    if (ui.modal) { modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; ui.modal = null; }
    if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    ui.screen = 'ending'; clearKeys(); setChaseState(false); A.ending(id === 'both' ? 'truth' : id === 'front' ? 'stay' : 'other');
    hud.classList.add('hidden'); chaseAlert.classList.add('hidden');
    saveGame(false);
    openModal({ type: 'ending', ending: id });
  }
  function endingHTML(id) {
    const e = D.ENDINGS[id]; if (!e) return '';
    const had = meta.endings.includes(id);
    const paras = e.paragraphs.map(p => { const em = p.startsWith('!') || p.startsWith('！'); return `<p class="${em ? 'em' : ''}">${esc(em ? p.slice(1) : p).replace(/\n/g, '<br>')}</p>`; }).join('');
    const stats = [['等级', 'Lv.' + calcLevel()], ['拼图', patchesCount() + ' / 7'], ['回响', state.echoes.length + ' / ' + D.ECHOES.length], [id === 'back' ? '抉择' : '轮回死亡', id === 'back' ? '反面' : (state.stats.trialDeaths || 45)]];
    return `<div class="ending-body"><div class="ending-kicker">${esc(e.kicker)}</div><h2 class="ending-title">${esc(e.title)}</h2><div class="ending-sub">${esc(e.sub)}</div><div class="ending-text">${paras}</div><div class="ending-stats">${stats.map(s => `<div class="ending-stat"><b>${esc(s[1])}</b><span>${esc(s[0])}</span></div>`).join('')}</div><div class="ending-actions"><button class="ghost-btn" data-action="ending-title">回到标题</button><button class="solid-btn" data-action="ending-restart">重新开始</button></div></div>`;
  }
  function closeEndingToTitle() {
    closeModal(true); ui.screen = 'title'; ui.ending = null;
    runtime.wantResumeLock = false;
    titleScreen.classList.remove('hidden'); introScreen.classList.add('hidden'); hud.classList.add('hidden'); dialogBox.classList.add('hidden');
    A.setTension(false); A.setZone('home'); A.startAmbient();
    updateTitleMeta();
  }

  // ============================================================
  // 开始 / 继续 / 切世界
  // ============================================================
  function beginNewGame() {
    closeModal(true); dialogBox.classList.add('hidden'); ui.dialog = null;
    runtime.wantResumeLock = false;
    runtime.lockHintDone = false;
    state = newState(); runtime.watchers = []; runtime.chase = false; runtime.prompt = null; runtime.nearest = null; runtime.invulnT = 0; runtime.lastFloor = 0; runtime.stairFloor = null;
    chaseAlert.classList.add('hidden'); clearKeys();
    titleScreen.classList.add('hidden'); hud.classList.add('hidden');
    ui.screen = 'intro'; introScreen.classList.remove('hidden');
    A.startAmbient(); A.setZone('home'); A.setTension(false);
  }
  function startNewGame() {
    if (hasSave()) { openConfirm({ title: '开始新的夜晚？', body: '已有的进度会被新的游戏覆盖。结局图鉴会保留。', confirmLabel: '开始新的夜晚', danger: true, confirmAction: 'begin-new' }); return; }
    beginNewGame();
  }
  function enterWorldFromIntro() {
    introScreen.classList.add('hidden');
    runtime.wantResumeLock = false;
    runtime.lockHintDone = false;
    ui.screen = 'playing'; runtime.invulnT = 1.0; runtime.lastFloor = 0; runtime.stairFloor = null;
    state = newState();
    runtime.watchers = []; updateCamera(0, true); updateHUD(true); saveGame(false);
    A.startAmbient(); A.setZone('home');
    showBanner('表世界 · 新沪老城区', '12月31日 · 零点之前，先去见一个人', '表世界');
    showToast('欢迎来到《完美人生》· 第六次内测前夜', 'gold', 'WASD 移动 · E 交互 · 去北街21号院拜访魏有福的父亲');
  }
  function continueGame() {
    if (!hasSave()) { A.ui('deny'); showToast('没有可以继续的存档', 'red', '先开始一段新的夜晚。'); return; }
    if (!loadGame()) { A.ui('deny'); showToast('旧存档无法读取', 'red', '它可能属于上一版《里世界》。开始新的夜晚吧。'); return; }
    closeModal(true); modalLayer.classList.add('hidden'); titleScreen.classList.add('hidden'); introScreen.classList.add('hidden'); dialogBox.classList.add('hidden'); ui.dialog = null;
    runtime.wantResumeLock = false;
    ui.screen = 'playing'; clearKeys(); runtime.invulnT = 1.8; runtime.chase = false; chaseAlert.classList.add('hidden'); runtime.prompt = null; runtime.nearest = null; runtime.lastFloor = 0; runtime.stairFloor = null;
    runtime.watchers = []; syncWatchers(); updateCamera(0, true); updateHUD(true);
    hud.classList.remove('hidden'); A.startAmbient(); A.setZone(state.map === 'apartment' ? 'inside' : 'home'); A.setTension(false);
    const loc = locationInfo(); showBanner(loc.name, loc.sub, state.map === 'apartment' ? '继续 · 里世界' : '继续 · 表世界');
    showToast('夜晚已接续', 'teal', `${loc.name} · 已停留 ${formatTime(state.playTime)}`);
  }
  function returnToTitle() {
    if (ui.screen === 'playing' || ui.screen === 'dialog') saveGame(false);
    closeModal(true); if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    runtime.wantResumeLock = false;
    ui.screen = 'title'; ui.ending = null; clearKeys(); runtime.chase = false; runtime.prompt = null; runtime.nearest = null;
    A.setTension(false); A.setZone('home'); A.startAmbient();
    hud.classList.add('hidden'); introScreen.classList.add('hidden'); titleScreen.classList.remove('hidden');
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT); zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show'); toastsEl.innerHTML = ''; chaseAlert.classList.add('hidden');
    updateTitleMeta();
  }
  function enterApartmentFromReal() {
    flashFade(); A.ui('open');
    const first = !state.flags.visited_apt;
    state.map = 'apartment';
    if (first || !state.lastApt || collidesAt(state.lastApt.x, state.lastApt.y, 13, 'apartment')) { state.player.x = D.APT_SPAWN.x; state.player.y = D.APT_SPAWN.y; }
    else { state.player.x = state.lastApt.x; state.player.y = state.lastApt.y; }
    state.player.dirX = 0; state.player.dirY = -1; state.player.yaw = 0; state.player.pitch = 0; state.player.moving = false; state.crouch = false; state.flashlight = true;
    state.worldMinutes = 0.2; runtime.invulnT = 2.0; runtime.lastFloor = 0; runtime.stairFloor = null; clearKeys(); runtime.watchers = []; syncWatchers(); setChaseState(false);
    updateCamera(0, true); A.setZone('inside');
    if (first) state.flags.visited_apt = true;
    updateHUD(true); saveGame(false);
    showBanner('幸福小区一号公寓', '欢迎来到完美人生', '里世界');
    if (first) {
      startDialog('系统', [
        '“欢迎来到完美人生，现在你可以选择属于自己的完美人生了。”',
        '“生物文件、记忆文件上传成功。神经连接成功。初代管理员账号已激活。权限编号：00000。”',
        '你在1044的客厅里睁开眼睛。墙壁泛黄，地板裂开，一台老式方箱电视横在沙发旁。窗外是永远不会亮起来的夜。',
        '系统提示你是一名“编号0000玩家”。目前等级 1，可用技能只有演戏与厨艺。',
        '“新手任务已发布：看电视。关闭屋内所有灯光，打开电视，观看任意频道满三十分钟。”',
        state.flags.know_wei_wish ? '你想起魏有福父亲那双手。你知道该用什么话，去安抚屏幕里的那张脸。' : '只是你还不知道，该拿什么去安抚屏幕里的东西。也许该先退出游戏，去问问魏有福的父亲。'
      ], () => { saveGame(false); updateHUD(true); });
    } else {
      const t = state.flags.family_restored ? '欢迎回家。' : '欢迎回来。';
      showToast('你戴上头盔，画面被血色吞没', 'red', t + ' 1044的电视还亮着');
    }
  }
  function exitToRealworld() {
    if (ui.modal) closeModal(true); if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    flashFade(); A.ui('close');
    state.lastApt = { x: state.player.x, y: state.player.y };
    state.map = 'realworld'; state.player.x = 235; state.player.y = 500; state.player.dirX = 0; state.player.dirY = -1; state.player.yaw = 0; state.player.pitch = 0; state.player.moving = false; state.crouch = false;
    state.worldMinutes = 18 * 60 + 10; runtime.invulnT = 1.2; runtime.lastFloor = 0; runtime.stairFloor = null; runtime.watchers = []; setChaseState(false); clearKeys(); updateCamera(0, true);
    A.setZone('home'); updateHUD(true); saveGame(false);
    showBanner('表世界 · 新沪老城区', '你摘下头盔。街灯刚刚亮起来。', '表世界');
    showToast('已退出游戏', 'teal', '现实里，有人需要你去见一面');
  }

  // ============================================================
  // 键盘与点击
  // ============================================================
  window.addEventListener('keydown', e => {
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (ui.modal || ui.screen === 'ending') { handleModalKey(e); return; }
    if (ui.screen === 'dialog') {
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') { if (!e.repeat) advanceDialog(); }
      else if (code === 'Escape') { if (!e.repeat) { const d = ui.dialog; if (d) { const l = lineOf(d); d.shown = l.t.length; renderDialogLine(); } } }
      return;
    }
    if (ui.screen === 'title') { if (code === 'Enter' && !e.repeat) { if (hasSave()) continueGame(); else startNewGame(); } return; }
    if (ui.screen === 'intro') { if ((code === 'Enter' || code === 'Space') && !e.repeat) enterWorldFromIntro(); return; }
    if (ui.screen !== 'playing') return;
    ui.keys[code] = true;
    if (e.repeat) return;
    if (code === 'KeyE') interact();
    else if (code === 'KeyF') toggleFlashlight();
    else if (code === 'KeyC') toggleCrouch();
    else if (code === 'KeyM') openMap();
    else if (code === 'Tab' || code === 'KeyJ') { e.preventDefault(); openJournal(); }
    else if (code === 'Escape') openPause();
    else if (code === 'Digit1' || code === 'Numpad1') useItem('candle', false);
    else if (code === 'Digit2' || code === 'Numpad2') useItem('soup', false);
    else if (code === 'Digit3' || code === 'Numpad3') useItem('special', false);
  });
  window.addEventListener('keyup', e => { ui.keys[e.code] = false; });
  window.addEventListener('blur', clearKeys);

  function handleModalKey(e) {
    const code = e.code, m = ui.modal; if (!m) return;
    if (m.type === 'ending') return;
    if (m.type === 'choice') {
      if (e.repeat) return;
      if (code === 'Escape' && !m.spec.lockClose) closeModal();
      else if (/^[1-9]$/.test(e.key)) { const i = Number(e.key) - 1; if (m.spec.choices[i] && !m.spec.choices[i].disabled) handleModalAction('choice-pick', { dataset: { index: String(i) } }); }
      return;
    }
    if (m.type === 'mirror') {
      if (code === 'Escape') { closeModal(); return; }
      if (e.repeat) return;
      if (/^[1-5]$/.test(e.key)) mirrorPick(Number(e.key) - 1);
      return;
    }
    if (m.type === 'trial') {
      if (e.repeat) return;
      if (/^[1-9]$/.test(e.key)) trialPick(Number(e.key) - 1);
      return;
    }
    if (code === 'Escape' || (code === 'Tab' && m.type === 'journal')) { if (!e.repeat) closeModal(); }
  }

  stage.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    A.startAmbient();
    if (!btn) { if (ui.screen === 'playing' && !ui.modal && use3D) requestPointerLock(); return; }
    const action = btn.dataset.action;
    if (action === 'dialog-next') { advanceDialog(); return; }
    if (ui.screen === 'ending') { handleEndingAction(action, btn); return; }
    if (ui.modal) { handleModalAction(action, btn); return; }
    switch (action) {
      case 'start-new': startNewGame(); break;
      case 'continue-game': continueGame(); break;
      case 'title-help': openHelp(); break;
      case 'title-endings': openGallery(); break;
      case 'intro-enter': enterWorldFromIntro(); break;
      case 'close-modal': closeModal(); break;
      default: break;
    }
  });
  modalCard.addEventListener('input', e => { if (e.target && e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100); });
  modalCard.addEventListener('change', e => { if (e.target && e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100); });

  function handleEndingAction(action) {
    if (action === 'ending-title') closeEndingToTitle();
    else if (action === 'ending-restart') { closeModal(true); ui.ending = null; beginNewGame(); }
  }
  function handleModalAction(action, btn) {
    const m = ui.modal; if (!m) return;
    if (action === 'close-modal') { closeModal(); return; }
    if (m.type === 'choice') {
      if (action === 'choice-pick') { const i = Number(btn.dataset.index), c = m.spec.choices[i]; if (!c) return; if (c.disabled) { A.ui('deny'); return; } A.ui('click'); try { c.onPick(); } catch (e) { console.error('选择回调出错', e); showToast('剧情回调出错：' + e.message, 'red'); } }
      return;
    }
    if (m.type === 'mirror') { if (action === 'mirror-face') mirrorPick(Number(btn.dataset.face)); return; }
    if (m.type === 'trial') { if (action === 'trial-option') trialPick(Number(btn.dataset.index)); return; }
    switch (action) {
      case 'confirm-accept': { const fn = m.onConfirm, act = m.confirmAction; closeModal(true); if (typeof fn === 'function') fn(); else if (act === 'begin-new' || act === 'restart') beginNewGame(); break; }
      case 'resume': closeModal(); break;
      case 'journal-tab': ui.journalTab = btn.dataset.tab || 'tasks'; if (m) m.tab = ui.journalTab; renderModal(); break;
      case 'use-item': useItem(btn.dataset.item, true); renderModal(); break;
      case 'buy-item': buyItem(btn.dataset.item); renderModal(); break;
      case 'toggle-sound': A.toggleMuted(); renderModal(); break;
      case 'save-now': saveGame(true); renderModal(); break;
      case 'open-journal-from-pause': closeModal(true); openJournal(); break;
      case 'open-map-from-pause': closeModal(true); openMap(); break;
      case 'open-help-from-pause': closeModal(true); openHelp(); break;
      case 'return-title': returnToTitle(); break;
      case 'restart': openConfirm({ title: '重新开始？', body: '当前这一夜的进度会被覆盖。结局图鉴仍会保留。', confirmLabel: '重新开始', confirmAction: 'restart', danger: true }); break;
      case 'ending-title': closeEndingToTitle(); break;
      case 'ending-restart': closeModal(true); ui.ending = null; beginNewGame(); break;
      default: break;
    }
  }

  // ============================================================
  // 测试 / 调试接口
  // ============================================================
  function teleport(x, y, mapId) {
    if (mapId && D.MAPS[mapId]) {
      if (state.map === 'apartment') state.lastApt = { x: state.player.x, y: state.player.y };
      state.map = mapId; runtime.invulnT = 1.2; runtime.chase = false; chaseAlert.classList.add('hidden'); A.setTension(false); runtime.prompt = null; runtime.nearest = null; runtime.lastFloor = 0; runtime.stairFloor = null;
      runtime.watchers = []; syncWatchers();
      if (mapId === 'apartment') { state.worldMinutes = 0.2; if (state.flags.visited_apt) { /* leave flags untouched */ } }
      A.setZone(mapId === 'apartment' ? 'inside' : 'home');
    }
    state.player.x = x; state.player.y = y; state.player.moving = false; state.player.yaw = 0; state.player.pitch = 0; state.player.dirX = 0; state.player.dirY = -1;
    updateCamera(0, true); updateHUD(true);
  }
  function setLook(yaw, pitch) {
    const p = state.player; p.yaw = Number.isFinite(Number(yaw)) ? Number(yaw) : 0; p.pitch = Number.isFinite(Number(pitch)) ? clamp(Number(pitch), -1.15, 1.15) : 0;
    p.dirX = -Math.sin(p.yaw); p.dirY = -Math.cos(p.yaw); updatePointerHud();
  }
  function lookBy(dYaw, dPitch) { setLook((Number(state.player.yaw) || 0) + (Number(dYaw) || 0), (Number(state.player.pitch) || 0) + (Number(dPitch) || 0)); }
  function completeRelic(id) { /* 兼容旧测试名：映射到新逻辑中的元素 */ if (id === 'all') { D.PATCHES.forEach(p => grantPatch(p.id, true)); } }
  function getSaveInfo() { return { has: hasSave(), version: 2 }; }

  window.__WMRS__ = {
    get state() { return state; }, get ui() { return ui; }, get runtime() { return runtime; }, get meta() { return meta; },
    teleport, interact, enterApartmentFromReal, exitToOverworld: exitToRealworld, startDialog, advanceDialog, openMap, openJournal, openPause, openHelp, openShop, openGallery,
    completeRelic, saveGame, loadGame, nearestInteractable, interactNpc, toggleFlashlight, handleModalAction, chooseEnding, showEnding,
    collidesAt, hasSave, patchesCount, updateHUD, getObjective, calcLevel, mirrorPick, trialPick, buyItem, useItem, getSaveInfo,
    flags() { return state.flags; }, debugSetFlag(k, v) { state.flags[k] = v === undefined ? true : v; syncWatchers(); updateHUD(true); }, syncWatchers,
    isInteractableActive: isInteractableActiveById, setLook, lookBy, requestPointerLock, releasePointerLock,
    get3DInfo() { return { use3D, pointerLocked, three: window.Game3D ? window.Game3D.info : null }; }
  };

  // ============================================================
  // 启动
  // ============================================================
  function boot() {
    resizeCanvas(); loadMeta(); updateTitleMeta();
    try { R.init(); } catch (e) {
      console.error('渲染初始化失败', e);
      const eh = document.createElement('div');
      eh.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#d35d57;background:#05080d;z-index:99;font-size:20px;text-align:center;padding:30px;';
      eh.textContent = '渲染初始化失败：' + (e && e.message ? e.message : e);
      stage.appendChild(eh); return;
    }
    if (window.Game3D) {
      try { window.Game3D.init(scene3d); use3D = true; }
      catch (e) { console.error('3D 渲染初始化失败，将回退到 2D 俯视模式', e); use3D = false; if (scene3d) scene3d.classList.add('hidden'); }
    }
    A.resume(); ui.screen = 'title'; requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
