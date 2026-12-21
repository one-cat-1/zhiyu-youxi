/* ============================================================
   完美人生：里世界 — 游戏主逻辑与界面
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, R = window.GameRender, A = window.GameAudio;
  const SAVE_KEY = 'wmrs_save_v1', META_KEY = 'wmrs_meta_v1';
  const W = 1280, H = 720;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const stage = $('stage'), hud = $('hud'), titleScreen = $('titleScreen'), introScreen = $('introScreen');
  const modalLayer = $('modalLayer'), modalCard = $('modalCard'), dialogBox = $('dialogBox'), dialogText = $('dialogText'), dialogSpeaker = $('dialogSpeaker');
  const zoneBanner = $('zoneBanner'), caughtOverlay = $('caughtOverlay'), toastsEl = $('toasts'), fadeEl = $('fade'), chaseAlert = $('chaseAlert');

  const SERIF = '"KaiTi","STKaiti","SimSun",serif';
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ============================================================
  // 状态
  // ============================================================
  function newState() {
    return {
      v: 1, map: 'overworld',
      player: { x: 700, y: 2293, dirX: 0, dirY: -1, anim: 0, moving: false },
      sanity: 100, battery: 100, batteryMax: 100, flashlight: true, crouch: false,
      currency: 1, inventory: Object.assign({}, D.STARTING_INVENTORY),
      flags: {}, echoes: [], bells: [], picked: {},
      checkpoint: { map: 'overworld', x: 700, y: 2293 },
      discovered: ['home'], playTime: 0, worldMinutes: 23 * 60 + 47,
      stats: { steps: 0, caught: 0, collapses: 0, echoesFound: 0, relicsFound: 0, bellsFound: 0 }
    };
  }

  function normalizeState(raw) {
    const base = newState();
    raw = raw || {};
    const s = Object.assign(base, raw);
    s.player = Object.assign({}, base.player, raw.player || {});
    s.inventory = Object.assign({}, base.inventory, raw.inventory || {});
    s.flags = Object.assign({}, raw.flags || {});
    s.picked = Object.assign({}, raw.picked || {});
    s.stats = Object.assign({}, base.stats, raw.stats || {});
    s.checkpoint = Object.assign({}, base.checkpoint, raw.checkpoint || {});
    s.echoes = Array.isArray(raw.echoes) ? raw.echoes.filter(x => typeof x === 'string') : [];
    s.bells = Array.isArray(raw.bells) ? raw.bells.filter(x => typeof x === 'string') : [];
    s.discovered = Array.isArray(raw.discovered) ? raw.discovered.slice() : ['home'];
    if (!D.MAPS[s.map]) s.map = 'overworld';
    s.batteryMax = Number(s.batteryMax) || 100;
    s.sanity = clamp(Number(s.sanity), 0, 100); if (!isFinite(s.sanity)) s.sanity = 100;
    s.battery = clamp(Number(s.battery), 0, s.batteryMax); if (!isFinite(s.battery)) s.battery = 100;
    s.currency = Math.max(0, Number(s.currency) || 0);
    s.player.x = Number(s.player.x) || base.player.x; s.player.y = Number(s.player.y) || base.player.y;
    if (typeof s.player.dirX !== 'number') s.player.dirX = 0;
    if (typeof s.player.dirY !== 'number') s.player.dirY = -1;
    s.player.moving = false; s.player.anim = 0;
    return s;
  }

  let state = newState();
  let runtime = {
    cam: { x: 0, y: 0 }, watchers: [], prompt: null, nearest: null, chase: false,
    invulnT: 0, collapseCd: 0, heartbeatT: 0, stepT: 0, hudT: 0, currentZoneId: 'home'
  };
  let ui = { screen: 'title', modal: null, dialog: null, ending: null, keys: {}, carousel: null, keypad: null, bannerT: null, overlayT: null };
  let meta = { endings: [] };
  let lastZoneBannerId = null;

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
  function hasSave() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!(d && d.state); } catch (e) { return false; } }
  function saveGame(show) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), state }));
      if (show) showToast('进度已保存', 'teal', '当前浏览器存档');
    } catch (e) { if (show) showToast('无法写入本地存档', 'red', '浏览器可能禁用了本地存储'); }
  }
  function loadGame() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!d || !d.state) return false;
      state = normalizeState(d.state);
      return true;
    } catch (e) { return false; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  // ============================================================
  // 通用界面
  // ============================================================
  function showToast(text, kind, sub) {
    if (!toastsEl) return;
    while (toastsEl.children.length >= 4) toastsEl.removeChild(toastsEl.firstChild);
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'teal');
    el.innerHTML = esc(text) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    toastsEl.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3900);
  }

  function showBanner(name, sub, kicker) {
    if (!zoneBanner) return;
    const zk = zoneBanner.querySelector('.zb-kicker'), zn = zoneBanner.querySelector('.zb-name'), zs = zoneBanner.querySelector('.zb-sub');
    if (zk) zk.textContent = kicker || '里世界';
    if (zn) zn.textContent = name || '';
    if (zs) zs.textContent = sub || '';
    zoneBanner.classList.remove('show');
    void zoneBanner.offsetWidth;
    zoneBanner.classList.add('show');
    clearTimeout(ui.bannerT);
    ui.bannerT = setTimeout(() => { zoneBanner.classList.remove('show'); }, 3500);
  }

  function showCaughtOverlay(title, sub) {
    if (!caughtOverlay) return;
    $('caughtTitle').textContent = title;
    $('caughtSub').textContent = sub;
    caughtOverlay.classList.add('show');
    clearTimeout(ui.overlayT);
    ui.overlayT = setTimeout(() => caughtOverlay.classList.remove('show'), 2300);
  }

  function flashFade() {
    fadeEl.classList.add('instant');
    void fadeEl.offsetWidth;
    fadeEl.classList.remove('instant');
  }

  function formatTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function formatClock(minutes) {
    const total = Math.floor(minutes) % (24 * 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  function relicsCount() { return D.RELICS.filter(r => state.flags[r.flag]).length; }
  function lightOn() { return !!(state.flashlight && state.battery > 0); }
  function discoveredRelicCount() { return relicsCount(); }
  function zoneAt(x, y) {
    for (const z of D.ZONES) { const b = z.bounds; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return z; }
    return null;
  }
  function locationInfo() {
    if (state.map === 'overworld') {
      const z = zoneAt(state.player.x, state.player.y);
      return z ? { name: z.name, sub: z.sub, zone: z.id } : { name: '无灯路段', sub: '请沿着路灯走', zone: 'inside' };
    }
    const m = D.MAPS[state.map];
    return { name: m.name, sub: m.sub || '', zone: m.zone || 'inside' };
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
  // 画布尺寸与主循环
  // ============================================================
  let dpr = 1;
  function resizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  window.addEventListener('resize', resizeCanvas);

  let lastFrame = performance.now();
  let animTime = 0;
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now; animTime += dt;
    update(dt, now);
    draw(animTime);
    requestAnimationFrame(loop);
  }

  function draw(time) {
    const sx = canvas.width / W, sy = canvas.height / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (ui.screen === 'title' || ui.screen === 'intro') R.drawTitle(ctx, time);
    else R.drawWorld(ctx, state, runtime, time, dtForRender);
    ctx.restore();
  }
  let dtForRender = 0.016;

  function update(dt, now) {
    dtForRender = dt;
    const time = now / 1000;
    if (ui.modal) {
      if (ui.modal.type === 'carousel') updateCarousel(dt);
      return;
    }
    if (ui.screen === 'dialog') { updateDialog(dt); return; }
    if (ui.screen !== 'playing') return;
    updatePlaying(dt, time);
  }

  function clearKeys() { ui.keys = {}; }

  // ============================================================
  // 碰撞与镜头
  // ============================================================
  function collidesAt(x, y, r, mapId) {
    const m = D.MAPS[mapId], b = m.bounds;
    if (x - r < b.x || x + r > b.x + b.w || y - r < b.y || y + r > b.y + b.h) return true;
    const cs = m.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], t = c.type || 'rect';
      if (t === 'rect') {
        if (x + r > c.x && x - r < c.x + c.w && y + r > c.y && y - r < c.y + c.h) return true;
      } else if (t === 'circle') {
        const dx = x - c.x, dy = y - c.y, rr2 = r + c.r;
        if (dx * dx + dy * dy < rr2 * rr2) return true;
      } else if (t === 'ellipse') {
        const dx = (x - c.x) / (c.rx + r), dy = (y - c.y) / (c.ry + r);
        if (dx * dx + dy * dy < 1) return true;
      }
    }
    return false;
  }

  function pointBlocked(x, y, mapId) {
    const m = D.MAPS[mapId];
    const cs = m.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], t = c.type || 'rect';
      if (t === 'rect') { if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return true; }
      else if (t === 'circle') { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy < c.r * c.r) return true; }
      else if (t === 'ellipse') { const dx = (x - c.x) / c.rx, dy = (y - c.y) / c.ry; if (dx * dx + dy * dy < 1) return true; }
    }
    return false;
  }

  function hasLOS(x1, y1, x2, y2, mapId) {
    const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy);
    if (dist < 1) return true;
    const steps = Math.ceil(dist / 18);
    for (let i = 2; i < steps; i++) {
      const t = i / steps;
      if (pointBlocked(x1 + dx * t, y1 + dy * t, mapId)) return false;
    }
    return true;
  }

  function moveCircle(ent, dx, dy, r, mapId) {
    let moved = false;
    const nx = ent.x + dx, ny = ent.y + dy;
    if (!collidesAt(nx, ent.y, r, mapId)) { ent.x = nx; moved = true; }
    if (!collidesAt(ent.x, ny, r, mapId)) { ent.y = ny; moved = true; }
    return moved;
  }

  function updateCamera(dt, immediate) {
    const m = D.MAPS[state.map];
    let tx = m.w <= W ? -(W - m.w) / 2 : clamp(state.player.x - W / 2, 0, m.w - W);
    let ty = m.h <= H ? -(H - m.h) / 2 : clamp(state.player.y - H / 2, 0, m.h - H);
    if (immediate) { runtime.cam.x = tx; runtime.cam.y = ty; return; }
    const k = 1 - Math.exp(-dt * 9);
    runtime.cam.x += (tx - runtime.cam.x) * k;
    runtime.cam.y += (ty - runtime.cam.y) * k;
  }

  // ============================================================
  // 巡夜人
  // ============================================================
  function createWatchers(mapId) {
    return (D.WATCHERS[mapId] || []).map(def => {
      const idx = def.startIdx || 0, p = def.path[idx];
      return { def: def.id, path: def.path, wp: idx, x: p[0], y: p[1], state: 'patrol', loseT: 0, alertT: 0, vx: 0, vy: 0, speed: def.speed, radius: def.radius, stuckT: 0 };
    });
  }
  function resetWatchers(mapId) {
    runtime.watchers = createWatchers(mapId);
    setChaseState(false);
  }
  function setChaseState(chasing) {
    chasing = !!chasing;
    if (runtime.chase === chasing) return;
    runtime.chase = chasing;
    A.setTension(chasing);
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !chasing);
  }

  function updateWatchers(dt, time) {
    if (!runtime.watchers || !runtime.watchers.length) { setChaseState(false); return; }
    const p = state.player, mapId = state.map, on = lightOn(), sprint = isSprinting() && p.moving;
    let chaseAny = false;
    for (const w of runtime.watchers) {
      if (w.alertT > 0) w.alertT = Math.max(0, w.alertT - dt);
      const dx = p.x - w.x, dy = p.y - w.y, dist = Math.hypot(dx, dy);
      let senseR = w.radius * (state.crouch ? 0.56 : 1) * (sprint ? 1.22 : 1) * (on ? 1.38 : 1) * (state.flags.catCharm ? 0.82 : 1);
      if (w.state === 'chase') senseR *= 1.25;
      const see = runtime.invulnT <= 0 && dist < senseR && hasLOS(w.x, w.y - 30, p.x, p.y - 20, mapId);
      if (w.state !== 'chase' && see) {
        w.state = 'chase'; w.loseT = 0; w.alertT = 1.4; w.stuckT = 0;
        A.stinger();
        showToast('它看见你了', 'red', '关掉手电（F），蹲下（C），躲到墙或树后甩开它。');
      }
      if (w.state === 'chase') {
        chaseAny = true;
        w.alertT = 0.4;
        if (see) w.loseT = 0; else w.loseT += dt;
        const spd = w.speed * 2.02;
        if (dist > 1) {
          w.vx = dx / dist * spd; w.vy = dy / dist * spd;
          moveCircle(w, w.vx * dt, w.vy * dt, 11, mapId);
        }
        if (dist < 26 && runtime.invulnT <= 0) { triggerCaught(); return; }
        if ((w.loseT > 3.2 && dist > 125) || dist > 560) { w.state = 'return'; w.loseT = 0; w.stuckT = 0; }
      } else if (w.state === 'return') {
        const wp = w.path[w.wp], tx = wp[0] - w.x, ty = wp[1] - w.y, td = Math.hypot(tx, ty);
        if (td < 10) { w.state = 'patrol'; w.vx = 0; w.vy = 0; w.stuckT = 0; }
        else {
          const spd = w.speed * 1.35; w.vx = tx / td * spd; w.vy = ty / td * spd;
          if (!moveCircle(w, w.vx * dt, w.vy * dt, 11, mapId)) {
            w.stuckT += dt;
            if (w.stuckT > 1.1 && dist > 260) { w.x = wp[0]; w.y = wp[1]; w.stuckT = 0; w.state = 'patrol'; }
          } else w.stuckT = 0;
        }
      } else {
        const wp = w.path[w.wp], tx = wp[0] - w.x, ty = wp[1] - w.y, td = Math.hypot(tx, ty);
        if (td < 8) { w.wp = (w.wp + 1) % w.path.length; w.vx = 0; w.vy = 0; }
        else {
          const spd = w.speed; w.vx = tx / td * spd; w.vy = ty / td * spd;
          const moved = moveCircle(w, w.vx * dt, w.vy * dt, 11, mapId);
          if (!moved) { w.stuckT += dt; if (w.stuckT > 1.2) { w.x = wp[0]; w.y = wp[1]; w.stuckT = 0; w.wp = (w.wp + 1) % w.path.length; } } else w.stuckT = 0;
        }
      }
    }
    setChaseState(chaseAny);
    if (chaseAny) {
      runtime.heartbeatT -= dt;
      if (runtime.heartbeatT <= 0) { A.heartbeat(1); runtime.heartbeatT = 0.52; }
    }
  }

  function triggerCaught() {
    if (runtime.invulnT > 0) return;
    A.caught();
    state.stats.caught++;
    state.sanity = Math.max(5, state.sanity - 18);
    state.player.moving = false;
    respawn('它替你按下了「重来」', '你在电话亭旁醒来。别让它再看见你。');
    saveGame(false);
  }

  function triggerCollapse() {
    if (runtime.collapseCd > 0) return;
    A.collapse();
    state.stats.collapses++;
    state.sanity = 50;
    state.player.moving = false;
    respawn('你在黑暗里丢失了自己', '电话亭的铃声把你叫了回来。理智回到 50。');
    saveGame(false);
  }

  function respawn(title, sub) {
    const cp = state.checkpoint;
    state.map = D.MAPS[cp.map] ? cp.map : 'overworld';
    state.player.x = cp.x; state.player.y = cp.y; state.player.moving = false;
    state.player.dirX = 0; state.player.dirY = 1;
    state.crouch = false; state.flashlight = false;
    resetWatchers(state.map);
    runtime.invulnT = 2.4; runtime.collapseCd = 1.5; runtime.heartbeatT = 0;
    updateCamera(0, true);
    const loc = locationInfo(); runtime.currentZoneId = loc.zone;
    A.setZone(state.map === 'overworld' ? loc.zone : (D.MAPS[state.map].zone || 'inside'));
    runtime.prompt = null; runtime.nearest = null;
    showCaughtOverlay(title, sub);
    updateHUD(true);
  }

  // ============================================================
  // 玩家与探索
  // ============================================================
  function inputAxis() {
    const k = ui.keys;
    let dx = 0, dy = 0;
    if (k.KeyA || k.ArrowLeft) dx -= 1; if (k.KeyD || k.ArrowRight) dx += 1;
    if (k.KeyW || k.ArrowUp) dy -= 1; if (k.KeyS || k.ArrowDown) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    return { dx, dy };
  }
  function isSprinting() { return !!(ui.keys.ShiftLeft || ui.keys.ShiftRight) && !state.crouch; }

  function updatePlaying(dt, time) {
    const p = state.player;
    if (runtime.invulnT > 0) runtime.invulnT -= dt;
    if (runtime.collapseCd > 0) runtime.collapseCd -= dt;
    state.playTime += dt;
    state.worldMinutes += dt * 0.42;
    if (state.worldMinutes >= 24 * 60 + 4 * 60 + 44) {
      state.worldMinutes = 23 * 60 + 47;
      showToast('挂钟的指针悄悄倒退了一格。', 'teal', '现在是 23:47。');
    }
    // 移动
    const ax = inputAxis();
    const moving = ax.dx !== 0 || ax.dy !== 0;
    p.moving = moving;
    if (moving) {
      let speed = 180;
      if (state.crouch) speed *= 0.55;
      else if (isSprinting()) speed *= 1.55;
      const len = Math.hypot(ax.dx, ax.dy) || 1;
      const dx = ax.dx / len * speed * dt, dy = ax.dy / len * speed * dt;
      if (!collidesAt(p.x + dx, p.y, 13, state.map)) p.x += dx;
      if (!collidesAt(p.x, p.y + dy, 13, state.map)) p.y += dy;
      p.dirX = ax.dx / len; p.dirY = ax.dy / len;
      p.anim += dt * (state.crouch ? 0.5 : isSprinting() ? 1.3 : 0.85);
      runtime.stepT -= dt;
      if (runtime.stepT <= 0) {
        runtime.stepT = state.crouch ? 0.72 : isSprinting() ? 0.25 : 0.4;
        A.step(state.crouch); state.stats.steps++;
      }
    } else {
      runtime.stepT = 0;
    }
    updateCamera(dt, false);
    // 区域发现
    if (state.map === 'overworld') {
      const z = zoneAt(p.x, p.y), zid = z ? z.id : null;
      if (zid !== runtime.currentZoneId) {
        runtime.currentZoneId = zid;
        A.setZone(zid || 'inside');
        if (z && !state.discovered.includes(z.id)) {
          state.discovered.push(z.id);
          showBanner(z.name, z.sub, '首次进入 · 里世界');
          A.ui('chime');
          saveGame(false);
        }
      }
    }
    // 手电、理智
    const on = lightOn();
    if (on) {
      state.battery = Math.max(0, state.battery - dt * 0.38);
      if (state.battery <= 0) {
        state.flashlight = false; A.ui('off');
        showToast('手电熄灭了', 'red', '背包里有备用电池（1）。电话亭也能暂歇。');
      } else {
        state.sanity = Math.min(100, state.sanity + dt * 0.3);
      }
    } else {
      state.sanity = Math.max(0, state.sanity - dt * 0.32);
    }
    if (runtime.chase) state.sanity = Math.max(0, state.sanity - dt * 3.2);
    if (state.sanity <= 0) { triggerCollapse(); return; }
    // 巡夜人
    updateWatchers(dt, time);
    if (ui.dialog || ui.modal) return;
    // 最近可交互物
    runtime.nearest = nearestInteractable();
    runtime.prompt = runtime.nearest ? { x: runtime.nearest.x, y: runtime.nearest.y, label: runtime.nearest.promptLabel || runtime.nearest.label } : null;
    // HUD 节流
    runtime.hudT -= dt;
    if (runtime.hudT <= 0) { runtime.hudT = 0.08; updateHUD(); }
  }

  // ============================================================
  // 可交互物
  // ============================================================
  function echoVisible(e) {
    if (state.map !== e.map || state.echoes.includes(e.id)) return false;
    if (!lightOn()) return false;
    const dx = e.x - state.player.x, dy = e.y - state.player.y, dist = Math.hypot(dx, dy);
    if (dist < 140) return true;
    if (dist > 335) return false;
    const len = Math.hypot(state.player.dirX, state.player.dirY) || 1;
    return (dx * state.player.dirX + dy * state.player.dirY) / (dist * len) > 0.55;
  }

  function isActive(it) {
    const on = lightOn();
    if (it.kind === 'relic') {
      const r = D.RELICS.find(x => x.id === it.relicId);
      if (!r || state.flags[r.flag]) return false;
      if (it.hideWithoutLight && !on) return false;
      return true;
    }
    if (it.kind === 'pickup') return !state.picked[it.pickId];
    if (it.kind === 'truth') return !state.flags.truth;
    return true;
  }

  function nearestInteractable() {
    const p = state.player;
    let best = null, bd = Infinity;
    const list = D.INTERACTABLES[state.map] || [];
    for (const it of list) {
      if (!isActive(it)) continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d <= it.r && d < bd) {
        best = it; bd = d;
        if (it.kind === 'elevator') it.promptLabel = relicsCount() >= 4 ? '乘电梯前往负一层' : '查看 4 号楼电梯';
        else if (it.kind === 'relic' && it.requiresLight && !lightOn()) it.promptLabel = '查看黑板（似乎需要光）';
        else if (it.kind === 'relic' && it.relicId === 'patch') it.promptLabel = '输入药柜密码';
        else if (it.kind === 'relic' && it.relicId === 'card') it.promptLabel = '取出 4 号信箱里的东西';
        else it.promptLabel = it.label;
      }
    }
    if (lightOn()) {
      for (const e of D.ECHOES) {
        if (!echoVisible(e)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= 56 && d < bd) {
          bd = d;
          best = { id: 'echo_' + e.id, kind: 'echo', echo: e, x: e.x, y: e.y, r: 56, promptLabel: '拾取残响 · ' + e.title };
        }
      }
    }
    for (const b of D.BELLS) {
      if (b.map !== state.map || state.bells.includes(b.id)) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d <= 58 && d < bd) {
        bd = d;
        best = { id: 'bell_' + b.id, kind: 'bell', bell: b, x: b.x, y: b.y, r: 58, promptLabel: '捡起铜铃铛' };
      }
    }
    return best;
  }

  function interact() {
    if (ui.screen !== 'playing' || ui.modal || ui.dialog) return;
    const it = runtime.nearest || nearestInteractable();
    if (!it) return;
    handleInteract(it);
  }

  function handleInteract(it) {
    runtime.prompt = null;
    switch (it.kind) {
      case 'npc': interactNpc(it.npc); break;
      case 'object': {
        const d = D.DIALOGUES[it.dialog];
        if (!d) break;
        if (d.doc) markDoc(d.doc);
        startDialog(d.speaker, d.lines);
        break;
      }
      case 'checkpoint': {
        let cpx = it.x, cpy = it.y + 36;
        for (const off of [36, 24, 12, 0, -16, 48]) {
          if (!collidesAt(it.x, it.y + off, 13, state.map)) { cpy = it.y + off; break; }
        }
        if (collidesAt(cpx, cpy, 13, state.map)) {
          for (const d of [[38, 0], [-38, 0], [38, 24], [-38, 24], [0, 20]]) {
            if (!collidesAt(it.x + d[0], it.y + d[1], 13, state.map)) { cpx = it.x + d[0]; cpy = it.y + d[1]; break; }
          }
        }
        state.checkpoint = { map: state.map, x: cpx, y: cpy };
        const before = state.sanity;
        state.sanity = Math.min(100, state.sanity + 20);
        A.ui('chime');
        saveGame(false);
        showToast('电话接通了安全屋', 'gold', `进度已保存 · 理智 +${Math.round(state.sanity - before)}`);
        break;
      }
      case 'portal': enterMap(it.targetMap, it.tx, it.ty, '进入室内'); break;
      case 'exit': exitToOverworld(it.returnX, it.returnY); break;
      case 'elevator': handleElevator(); break;
      case 'relic': handleRelicInteract(it); break;
      case 'carousel':
        if (state.flags.relic_musicbox) startDialog('八音盒控制台', ['音乐已经停了。木马不会再转了。', '只有 7 号木马还睁着眼睛，像是在等谁回来。']);
        else openCarousel();
        break;
      case 'shop': openShop(); break;
      case 'cat': interactCat(); break;
      case 'truth': readTruth(); break;
      case 'pickup': {
        state.picked[it.pickId] = true;
        state.inventory[it.item] = (state.inventory[it.item] || 0) + 1;
        A.ui('pickup');
        showToast('获得 备用电池 ×1', 'gold', '按 1 使用，手电电量 +80。');
        saveGame(false); updateHUD(true);
        break;
      }
      case 'echo': collectEcho(it.echo); break;
      case 'bell': collectBell(it.bell); break;
      default: break;
    }
  }

  function handleRelicInteract(it) {
    const r = D.RELICS.find(x => x.id === it.relicId);
    if (!r || state.flags[r.flag]) return;
    if (it.requiresLight && !lightOn()) {
      A.ui('deny');
      startDialog('黑暗', ['太暗了。黑板上的字被擦得干干净净，什么也看不见。', '（打开手电筒 F，再试一次。）']);
      return;
    }
    if (it.relicId === 'patch') { openKeypad(); return; }
    if (it.relicId === 'musicbox') { openCarousel(); return; }
    if (it.relicId === 'card') { completeRelic('card'); return; }
    if (it.relicId === 'plate') { completeRelic('plate'); return; }
  }

  function markDoc(docId) {
    const d = D.DOCS.find(x => x.id === docId);
    if (!d) return;
    if (!state.flags[d.flag]) {
      state.flags[d.flag] = true;
      showToast('线索已记入手记', 'teal', d.title);
      saveGame(false);
    }
  }

  function completeRelic(relicId) {
    const r = D.RELICS.find(x => x.id === relicId);
    if (!r || state.flags[r.flag]) return;
    state.flags[r.flag] = true;
    state.currency += 2;
    state.stats.relicsFound = relicsCount();
    A.relic();
    const n = relicsCount();
    showToast('遗物已收回 · ' + r.name, 'gold', n >= 4 ? '四件遗物已经集齐。回到幸福小区 4 号楼，乘电梯。' : `已收回 ${n}/4。还有 ${4 - n} 件遗物散落在里世界。`);
    saveGame(false);
    const lines = {
      card: ['你从 4 号信箱里抽出一张褪色的贺卡。', '信封上写着：“念念，生日快乐。爸爸今年一定回来。”', '……邮戳上的日期，已经过去整整一年。'],
      patch: ['药柜“咔哒”一声弹开了。', '里面只有一片没拆封的退烧贴，包装上印着有效期：2013 年 6 月。', '药柜最里面贴着一张便签：“小满，妈妈不是不要你。妈妈只是走不出那天下班的路。”'],
      plate: ['黑板上的粉笔灰簌簌落下，露出三个字：陈小北。', '一张木头名牌从黑板槽里滑了出来。背面用铅笔写着：“今天我也到校了。”', '后排的男孩终于笑了。你听见走廊里响起很轻的下课铃。'],
      musicbox: ['音乐停了。旋转木马上的灯一盏接一盏熄灭。', '林女士走过去，在第 7 匹木马旁蹲下，像是替谁理了理裙摆。', '控制台下面，躺着一只落满灰的八音盒。它的发条还是热的。']
    };
    startDialog('遗物 · ' + r.name, lines[relicId] || [r.desc]);
  }

  function collectEcho(echo) {
    if (state.echoes.includes(echo.id)) return;
    state.echoes.push(echo.id);
    state.currency += 1;
    state.stats.echoesFound = state.echoes.length;
    A.ui('pickup');
    showToast('残响 +1 · 余温 +1', 'teal', echo.title);
    saveGame(false);
    startDialog('残响 · ' + echo.title, [echo.text, '（余温 +1。全文已记入手记。）']);
  }

  function collectBell(b) {
    if (state.bells.includes(b.id)) return;
    state.bells.push(b.id);
    state.stats.bellsFound = state.bells.length;
    A.ui('chime');
    const n = state.bells.length;
    showToast(`铜铃铛 ${n}/3`, 'gold', n >= 3 ? '三只铃铛都找齐了。把它们带回晚灯街的“乖乖宠物店”吧。' : '年糕的项圈还空着。继续找找看。');
    saveGame(false); updateHUD(true);
  }

  function readTruth() {
    if (state.flags.truth) return;
    state.flags.truth = true;
    state.currency += 3;
    if (!state.flags.read_truth) { state.flags.read_truth = true; showToast('线索已记入手记', 'teal', '《实验记录 · MS-404》'); }
    A.ui('chime');
    showToast('获得真相残页 · 实验记录 MS-404', 'gold', '余温 +3。带着它回到 4 号楼，结算时会多出一种选择。');
    saveGame(false);
    const doc = D.DOCS.find(d => d.id === 'truth');
    startDialog(doc.title, [doc.text]);
  }

  function interactCat() {
    if (state.flags.catCharm) {
      startDialog('年糕', ['年糕眯起眼睛，尾巴慢慢晃了一下。', '它脖子上的铃铛，终于又响了。']);
      return;
    }
    const n = state.bells.length;
    if (n >= D.BELLS.length) {
      state.flags.catCharm = true;
      state.batteryMax = 150;
      state.battery = Math.min(state.batteryMax, state.battery + 50);
      A.relic();
      showToast('获得【猫眼护符】', 'gold', '电量上限 +50。巡夜人更难发现你。');
      saveGame(false); updateHUD(true);
      startDialog('年糕', ['年糕盯着你看了很久。', '你把三只铜铃铛系回它的项圈。', '『叮——』', '它凑过来，把额头抵在你的手背上。', '（获得【猫眼护符】：电量上限 +50，巡夜人更难发现你。）']);
    } else {
      startDialog('年糕', [
        '年糕盯着你看了很久。',
        `它的项圈上还缺 ${D.BELLS.length - n} 只铃铛。（已找回 ${n}/3）`,
        '（幸福小区游乐场滑梯旁、晚灯街音像店后巷、童梦游乐园西南角——把三只铜铃铛带回来给它。）'
      ]);
    }
  }

  function interactNpc(id) {
    if (id === 'niannian') {
      if (state.flags.relic_card) startDialog('念念', ['这就是爸爸寄来的贺卡吗？', '……他说今年又回不来了。', '没关系。现在我知道答案了。谢谢你替我把它找出来。', '（她把贺卡贴在胸口，秋千慢慢停住了。）']);
      else startDialog('念念', ['你看见我的贺卡了吗？', '爸爸说，他会把贺卡放进 4 号信箱。可是这里只有 1、2、3、5、6 号。', '爸爸还说，4 号信箱最害羞，要用手电筒照一照，它才会出来。', '（她指了指 4 号楼门前的信报箱。那里确实空着一格。）']);
    } else if (id === 'zhou') {
      startDialog('门卫老周', ['这么晚才回来？……哦，新来的租客吧。', '这年头，活人比鬼还怕黑。手电筒省着点用，备用电池在晚灯街的便利店有得换。', '学校里那个穿校服的男孩，每天放学都站在教室最后面。他说黑板把他的名字吃了。你带光进去照照，兴许能还给他。', '还有，巡逻的那些东西不是没看见你，只是在等你先眨眼。蹲下走（C）、关掉手电，别拿光直照它们。', '要是实在甩不掉，就找红色电话亭。铃声一响，它们就装作没看见你。']);
    } else if (id === 'nurse') {
      if (state.flags.relic_patch) startDialog('护士阿玲', ['药柜开了？……那就好。', '小满的烧早就退了。只是她的妈妈一直没有回来接她。', '你把退烧贴带走吧。留在这里，也只是提醒她那一夜有多长。']);
      else startDialog('护士阿玲', ['你也是来退烧的？', '小满的退烧贴，在三号药柜里。我记得很清楚——三十九度二，烧了一整夜。', '密码？医生把密码写在处方笺上了。但他这个人，从来只写数字，不写小数点。', '处方笺就在他的办公桌上。你走过去就能看见。']);
    } else if (id === 'lin') {
      if (state.flags.relic_musicbox) startDialog('林女士', ['音乐停了。姗姗没有回来。', '她只是……终于不用再等了。', '谢谢你。把八音盒带走吧，它不该只留在这里。']);
      else startDialog('林女士', ['你听，音乐还没停。姗姗最喜欢坐 7 号木马。', '她说，等木马转到 7，就把八音盒还给我。可它一直转，一直转……', '控制台在旋转木马东南侧。等指针停在 7 的时候按下去，音乐就会停了。', '别数木马上的孩子。数到第 8 个，她们会不高兴的。']);
    } else if (id === 'xiaobei') {
      if (state.flags.relic_plate) startDialog('小北', ['陈小北。……原来我的名字长这样。', '谢谢你。现在我可以放学了。', '（他把名牌别在胸口，朝黑板鞠了一躬。走廊尽头的灯，忽然亮了一盏。）']);
      else startDialog('小北', ['嘘，老师在点名。', '应到四十一人，实到四十一人。可我明明站在这里，她却从来没有念过我的名字。', '我的名字没有丢，只是被擦进黑板里了。你带手电筒了吗？有光的话，它就会出来。', '（黑板被擦得发白，只有“还差一个”四个字格外清楚。）']);
    }
  }

  function handleElevator() {
    const n = relicsCount();
    if (n < 4) {
      startDialog('4号楼 · 电梯', [
        '电梯停在 4 楼。按钮面板上没有 1，也没有 -1。',
        '楼层按钮旁边，用红笔写着四个名字：“念念、小满、小北、姗姗”。',
        `（还差 ${4 - n} 件遗物。把它们带回这里，电梯才会继续向下。）`
      ]);
      return;
    }
    openFinale();
  }

  // ============================================================
  // 地图切换
  // ============================================================
  function enterMap(mapId, tx, ty, kicker) {
    if (!D.MAPS[mapId]) return;
    flashFade();
    state.map = mapId; state.player.x = tx; state.player.y = ty; state.player.moving = false; state.player.dirX = 0; state.player.dirY = 1;
    state.crouch = false;
    resetWatchers(mapId);
    runtime.invulnT = 1.0; runtime.heartbeatT = 0; runtime.stepT = 0; runtime.prompt = null; runtime.nearest = null;
    updateCamera(0, true);
    const m = D.MAPS[mapId];
    if (mapId === 'overworld') {
      const z = zoneAt(tx, ty); runtime.currentZoneId = z ? z.id : null;
      A.setZone(runtime.currentZoneId || 'inside');
    } else {
      const zid = m.zone || 'inside';
      runtime.currentZoneId = zid;
      if (zid && D.ZONES.some(z => z.id === zid) && !state.discovered.includes(zid)) state.discovered.push(zid);
      A.setZone(zid);
    }
    const loc = locationInfo();
    showBanner(loc.name, loc.sub, kicker || '里世界');
    A.ui('open');
    saveGame(false);
    updateHUD(true);
  }

  function exitToOverworld(rx, ry) {
    flashFade();
    state.map = 'overworld'; state.player.x = rx; state.player.y = ry; state.player.moving = false; state.player.dirX = 0; state.player.dirY = 1; state.crouch = false;
    resetWatchers('overworld');
    runtime.invulnT = 1.0; runtime.prompt = null; runtime.nearest = null;
    updateCamera(0, true);
    const z = zoneAt(rx, ry); runtime.currentZoneId = z ? z.id : null;
    A.setZone(runtime.currentZoneId || 'inside');
    A.ui('close');
    saveGame(false);
    updateHUD(true);
  }

  // ============================================================
  // 对话
  // ============================================================
  function startDialog(speaker, lines, onEnd) {
    const arr = (lines || []).map(l => {
      if (l && typeof l === 'object') return { speaker: l.speaker || speaker, text: String(l.text || '') };
      return { speaker: speaker || '？？？', text: String(l) };
    }).filter(l => l.text.length);
    if (!arr.length) { if (onEnd) onEnd(); return; }
    ui.dialog = { lines: arr, index: 0, shown: 0, lastCount: -1, onEnd: onEnd || null };
    ui.screen = 'dialog'; clearKeys();
    runtime.prompt = null; runtime.nearest = null;
    dialogBox.classList.remove('hidden');
    dialogText.textContent = '';
    dialogSpeaker.textContent = arr[0].speaker;
    A.ui('open');
  }

  function updateDialog(dt) {
    const d = ui.dialog; if (!d) return;
    const line = d.lines[d.index]; if (!line) return;
    const full = line.text.length;
    if (d.shown < full) {
      d.shown = Math.min(full, d.shown + dt * 56);
      const c = Math.floor(d.shown);
      if (c !== d.lastCount) { d.lastCount = c; dialogText.textContent = line.text.slice(0, c); }
    }
  }

  function advanceDialog() {
    if (ui.screen !== 'dialog' || !ui.dialog) return;
    const d = ui.dialog, full = d.lines[d.index].text.length;
    if (d.shown < full - 0.01) {
      d.shown = full; d.lastCount = full; dialogText.textContent = d.lines[d.index].text;
      return;
    }
    d.index++;
    if (d.index >= d.lines.length) { endDialog(); return; }
    d.shown = 0; d.lastCount = -1;
    dialogSpeaker.textContent = d.lines[d.index].speaker;
    dialogText.textContent = '';
    A.ui('click');
  }

  function endDialog() {
    const cb = ui.dialog && ui.dialog.onEnd;
    ui.dialog = null; ui.screen = 'playing';
    dialogBox.classList.add('hidden'); clearKeys();
    runtime.hudT = 0;
    if (cb) cb();
  }

  // ============================================================
  // 物品与商店
  // ============================================================
  function itemDef(id) { return D.SHOP_ITEMS.find(x => x.id === id); }

  function useItem(id, fromModal) {
    const item = itemDef(id);
    if (!item) return false;
    if (!state.inventory[id] || state.inventory[id] <= 0) {
      if (!fromModal) { showToast('没有' + item.name + '了', 'red', '可以在晚灯街的暖灯便利店兑换。'); A.ui('deny'); }
      return false;
    }
    if (id === 'battery') {
      if (state.battery >= state.batteryMax - 0.5) { if (!fromModal) showToast('手电电量已经满了', 'teal'); return false; }
      const before = state.battery; state.battery = Math.min(state.batteryMax, state.battery + 80);
      state.inventory[id]--; A.ui('power'); showToast('使用了 备用电池', 'teal', `电量 +${Math.round(state.battery - before)}（${Math.round(state.battery)} / ${state.batteryMax}）`);
    } else if (id === 'candy') {
      if (state.sanity >= 99) { if (!fromModal) showToast('你现在很清醒，不需要安神糖', 'teal'); return false; }
      state.sanity = Math.min(100, state.sanity + 35); state.inventory[id]--; A.ui('pickup'); showToast('使用了 安神糖', 'teal', '理智 +35');
    } else if (id === 'milk') {
      if (state.sanity >= 99) { if (!fromModal) showToast('你现在很清醒，不需要热牛奶', 'teal'); return false; }
      state.sanity = Math.min(100, state.sanity + 20); state.inventory[id]--; A.ui('pickup'); showToast('喝了 热牛奶', 'teal', '理智 +20');
    }
    saveGame(false); updateHUD(true);
    return true;
  }

  function buyItem(id) {
    const item = itemDef(id); if (!item) return;
    if (state.currency < item.price) { A.ui('fail'); showToast('余温不够', 'red', `还差 ${item.price - state.currency} 点余温。去黑暗里找找会发光的残响吧。`); return; }
    state.currency -= item.price; state.inventory[id] = (state.inventory[id] || 0) + 1;
    A.ui('buy'); showToast('兑换了 ' + item.name, 'gold', `余温 -${item.price} · 现有 ${state.inventory[id]} 个`);
    saveGame(false); updateHUD(true);
  }

  // ============================================================
  // 按键
  // ============================================================
  window.addEventListener('keydown', e => {
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    // 模态框优先
    if (ui.modal || ui.screen === 'ending') { handleModalKey(e); return; }
    if (ui.screen === 'dialog') {
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') { if (!e.repeat) advanceDialog(); }
      else if (code === 'Escape') { if (!e.repeat) { const d = ui.dialog; if (d) { d.shown = d.lines[d.index].text.length; d.lastCount = d.shown; dialogText.textContent = d.lines[d.index].text; } } }
      return;
    }
    if (ui.screen === 'title') {
      if (code === 'Enter' && !e.repeat) { if (hasSave()) continueGame(); else startNewGame(); }
      return;
    }
    if (ui.screen === 'intro') {
      if (code === 'Enter' || code === 'Space') { if (!e.repeat) enterWorldFromIntro(); }
      return;
    }
    if (ui.screen !== 'playing') return;
    ui.keys[code] = true;
    if (e.repeat) return;
    if (code === 'KeyE') interact();
    else if (code === 'KeyF') toggleFlashlight();
    else if (code === 'KeyC') toggleCrouch();
    else if (code === 'KeyM') openMap();
    else if (code === 'Tab' || code === 'KeyJ') { e.preventDefault(); openJournal(); }
    else if (code === 'Escape') openPause();
    else if (code === 'Digit1' || code === 'Numpad1') useItem('battery', false);
    else if (code === 'Digit2' || code === 'Numpad2') useItem('candy', false);
    else if (code === 'Digit3' || code === 'Numpad3') useItem('milk', false);
  });
  window.addEventListener('keyup', e => { ui.keys[e.code] = false; });
  window.addEventListener('blur', clearKeys);

  function toggleFlashlight() {
    if (state.battery <= 0) {
      A.ui('deny');
      showToast('手电没有电了', 'red', '按 1 使用备用电池，或去便利店兑换。');
      return;
    }
    state.flashlight = !state.flashlight;
    A.ui(state.flashlight ? 'power' : 'off');
    saveGame(false);
    updateHUD(true);
  }

  function toggleCrouch() {
    state.crouch = !state.crouch;
    A.ui('click');
    updateHUD(true);
  }

  function handleModalKey(e) {
    const code = e.code, m = ui.modal;
    if (!m) return;
    if (m.type === 'keypad') {
      if (e.repeat) return;
      if (/^[0-9]$/.test(e.key)) { keypadInput(e.key); e.preventDefault(); return; }
      if (code === 'Backspace') { const k = ui.keypad; if (k && k.buffer.length) { k.buffer = k.buffer.slice(0, -1); k.msg = ''; renderModal(); } e.preventDefault(); return; }
      if (code === 'Enter') { keypadSubmit(); e.preventDefault(); return; }
      if (code === 'Escape') { closeModal(); return; }
      return;
    }
    if (m.type === 'carousel') {
      if (code === 'Space' || code === 'Enter') { if (!e.repeat) carouselStop(); e.preventDefault(); return; }
      if (code === 'Escape') { closeModal(); return; }
      return;
    }
    if (m.type === 'finale') { if (code === 'Escape') closeModal(); return; }
    if (m.type === 'ending') return;
    if (code === 'Escape' || (code === 'Tab' && m.type === 'journal')) { if (!e.repeat) closeModal(); }
  }

  // ============================================================
  // 模态框框架
  // ============================================================
  function openModal(obj) {
    const prev = obj.prev || (ui.modal ? ui.modal.prev : (ui.screen === 'title' ? 'title' : 'playing'));
    ui.modal = Object.assign({}, obj, { prev });
    clearKeys(); runtime.prompt = null; runtime.nearest = null;
    renderModal();
    modalLayer.classList.remove('hidden');
    A.ui('open');
  }

  function closeModal(silent) {
    if (!ui.modal) return;
    const m = ui.modal;
    if (m.type === 'carousel') ui.carousel = null;
    if (m.type === 'keypad') ui.keypad = null;
    if (m.type === 'confirm') ui.modal = null;
    else ui.modal = null;
    modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; modalCard.className = 'modal-card';
    clearKeys();
    if (ui.screen !== 'ending') ui.screen = m.prev === 'title' ? 'title' : 'playing';
    if (!silent) A.ui('close');
    runtime.hudT = 0;
  }

  function renderModal() {
    const m = ui.modal; if (!m) return;
    let size = 'medium', html = '';
    switch (m.type) {
      case 'help': size = 'large'; html = helpHTML(); break;
      case 'gallery': size = 'large'; html = galleryHTML(); break;
      case 'confirm': size = 'small'; html = confirmHTML(m); break;
      case 'pause': size = 'medium'; html = pauseHTML(); break;
      case 'journal': size = 'large'; html = journalHTML(m.tab || 'tasks'); break;
      case 'map': size = 'wide modal-card-map'; html = mapHTML(); break;
      case 'shop': size = 'medium'; html = shopHTML(); break;
      case 'keypad': size = 'small'; html = keypadHTML(); break;
      case 'carousel': size = 'medium'; html = carouselHTML(); break;
      case 'finale': size = 'finale-card'; html = finaleHTML(); break;
      default: html = '<div class="modal-body">未知界面</div>';
    }
    if (m.type === 'pause') modalCard.className = 'modal-card large';
    else if (m.type === 'help') modalCard.className = 'modal-card large';
    else if (m.type === 'map') modalCard.className = 'modal-card wide map-card';
    else if (m.type === 'journal') modalCard.className = 'modal-card large';
    else if (m.type === 'finale' || m.type === 'ending') modalCard.className = 'modal-card ' + size;
    else modalCard.className = 'modal-card ' + size;
    modalCard.innerHTML = html;
    if (m.type === 'map') { const cv = $('mapCanvas'); if (cv) R.drawMap(cv, state); }
  }

  function helpHTML() {
    return `
      <div class="modal-head"><div><div class="mh-kicker">治疗须知</div><h2>如何离开这场梦</h2><p>里世界没有固定路线。你只需要记得，把被遗忘的东西还回去。</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body">
        <div class="help-grid">
          <div class="help-block"><h4>① 今夜的治疗</h4><p>在五个区域里自由探索，寻回 <b>四件遗物</b>。之后回到<b>幸福小区 4 号楼电梯</b>，乘电梯前往负一层。手电筒（F）不只是照明：被擦掉的名字、藏起的信箱和“残响”，都要用光照才会显形。</p></div>
          <div class="help-block"><h4>② 巡夜人</h4><p>学校、游乐园与纺织厂有巡夜人巡逻。被它盯上时，屏幕上方会出现警告，耳机里会有心跳声。按住蹲行（C）并关掉手电（F）可大幅缩小它的感知范围；躲到墙、树或旋转木马后面，甩开它。</p></div>
          <div class="help-block"><h4>③ 残响与余温</h4><p>黑暗里藏着 25 道“残响”。用手电照向它们才会浮现，拾取后可得<b>余温</b>并解锁手记里的怪谈。余温可在晚灯街的“暖灯便利店”兑换备用电池、安神糖与热牛奶；电话亭可存档并恢复理智。</p></div>
          <div class="help-block"><h4>④ 可选调查</h4><p>乖乖宠物店的橘猫“年糕”丢了三只铜铃铛，找齐后能得到【猫眼护符】。第七纺织厂车间的办公桌上有一份实验记录——带走它，结算时会多出第三种选择。</p></div>
        </div>
        <div class="help-keys">
          <span><kbd>WASD</kbd> / <kbd>方向键</kbd> 移动</span><span><kbd>E</kbd> 交互 / 继续对话</span><span><kbd>F</kbd> 手电</span><span><kbd>C</kbd> 潜行</span><span><kbd>Shift</kbd> 奔跑</span><span><kbd>M</kbd> 地图</span><span><kbd>Tab</kbd> / <kbd>J</kbd> 手记</span><span><kbd>1</kbd> 电池 <kbd>2</kbd> 安神糖 <kbd>3</kbd> 热牛奶</span><span><kbd>Esc</kbd> 暂停 / 关闭</span>
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">进度会自动保存；电话亭可手动存档并回满少量理智。</span><span class="foot-actions"><button class="ghost-btn amber" data-action="close-modal">知道了</button></span></div>`;
  }

  function galleryHTML() {
    const cards = D.ENDING_META.map(e => {
      const un = meta.endings.includes(e.id);
      return `<div class="gallery-card ${un ? 'unlocked' : 'locked'}"><div class="gallery-no">${esc(e.no)}</div><h3>${un ? esc(e.name) : '？ ？ ？'}</h3><p>${un ? esc(e.desc) : '尚未抵达的结局。继续这场治疗，或者试着找到那张不该存在的实验记录。'}</p></div>`;
    }).join('');
    return `<div class="modal-head"><div><div class="mh-kicker">结局回廊</div><h2>你离开过几次？</h2><p>已达成 ${meta.endings.length} / 3 个结局</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body"><div class="gallery-grid">${cards}</div></div>
      <div class="modal-foot"><span class="foot-note">结局图鉴会在浏览器中保留；开始新一轮治疗不会清空它。</span><span class="foot-actions"><button class="ghost-btn amber" data-action="close-modal">回到标题</button></span></div>`;
  }

  function confirmHTML(m) {
    return `<div class="modal-head"><div><div class="mh-kicker">确认</div><h2>${esc(m.title || '确认操作')}</h2></div><button class="modal-x" data-action="close-modal" aria-label="取消">×</button></div>
      <div class="modal-body"><p style="margin:0;font-size:calc(var(--u)*14px);line-height:1.9;color:rgba(220,228,225,.8);letter-spacing:calc(var(--u)*.5px)">${esc(m.body || '')}</p></div>
      <div class="modal-foot"><span class="foot-note">Esc 取消</span><span class="foot-actions"><button class="ghost-btn" data-action="close-modal">取消</button><button class="ghost-btn ${m.danger ? 'danger' : 'amber'}" data-action="confirm-accept">${esc(m.confirmLabel || '确定')}</button></span></div>`;
  }

  function pauseHTML() {
    const au = A.getState();
    return `<div class="modal-head"><div><div class="mh-kicker">暂停 · 治疗中</div><h2>梦境暂停</h2><p>${esc(locationInfo().name)} · 已停留 ${formatTime(state.playTime)}</p></div><button class="modal-x" data-action="close-modal" aria-label="继续">×</button></div>
      <div class="modal-body"><div class="pause-grid">
        <div class="pause-menu">
          <button class="ghost-btn amber" data-action="close-modal">继续探索</button>
          <button class="ghost-btn" data-action="open-journal-from-pause">打开手记</button>
          <button class="ghost-btn" data-action="open-map-from-pause">区域地图</button>
          <button class="ghost-btn" data-action="open-help-from-pause">治疗须知</button>
          <button class="ghost-btn" data-action="return-title">保存并返回标题</button>
          <button class="ghost-btn danger" data-action="restart">重新开始治疗</button>
        </div>
        <div>
          <div class="settings-box">
            <h3>声音 · 沉浸设置</h3>
            <div class="setting-row"><span>里世界环境音</span><button class="ghost-btn" data-action="toggle-sound">${au.muted ? '已静音' : '开启中'}</button></div>
            <div class="setting-row"><span>音量</span><input id="volSlider" type="range" min="0" max="100" value="${Math.round(au.volume * 100)}" aria-label="音量"></div>
            <p class="setting-note">环境音与音效由浏览器实时合成，戴上耳机更容易听见低语。首次点击页面后启用。</p>
          </div>
          <div class="save-line"><span class="save-dot"></span>进度保存在当前浏览器 · 电话亭可手动存档</div>
        </div>
      </div></div>
      <div class="modal-foot"><span class="foot-note">残响 ${state.echoes.length}/${D.ECHOES.length} · 遗物 ${relicsCount()}/4 · 余温 ${state.currency}</span><span class="foot-actions"><button class="ghost-btn" data-action="close-modal">回到梦境</button></span></div>`;
  }

  // -------------------- 手记 --------------------
  function journalTasksHTML() {
    const relicCards = D.RELICS.map(r => {
      const done = !!state.flags[r.flag];
      return `<div class="quest-card ${done ? 'done' : ''}">
        <div class="quest-icon">${done ? '✓' : r.glyph}</div>
        <div class="quest-body"><div class="quest-top"><span class="quest-name">${esc(r.name)}</span><span class="quest-zone">${esc(r.zone)}</span><span class="quest-status">${done ? '已收回' : '未寻回'}</span></div>
        <div class="quest-desc">${done ? esc(r.desc) : '这件遗物还留在里世界的某个角落。'}</div>
        ${done ? '' : `<div class="quest-clue">线索：${esc(r.clue)}</div>`}</div></div>`;
    }).join('');
    const catDone = !!state.flags.catCharm, bn = state.bells.length;
    const truthDone = !!state.flags.truth;
    return `<h3 class="jc-title">今夜的治疗</h3><p class="jc-sub">${relicsCount() >= 4 ? '四件遗物已经集齐。回到幸福小区 4 号楼，乘电梯前往负一层。' : '在里世界里寻回四件被遗忘的遗物，然后回到 4 号楼的电梯。夜还很长，不必着急。'}</p>
      <div class="jc-section"><h4>遗物 · ${relicsCount()} / 4</h4>${relicCards}</div>
      <div class="jc-section"><h4>可选调查</h4>
        <div class="quest-card ${catDone ? 'done' : ''}"><div class="quest-icon">${catDone ? '✓' : '♧'}</div><div class="quest-body"><div class="quest-top"><span class="quest-name">年糕的铃铛</span><span class="quest-zone">乖乖宠物店 · 晚灯街</span><span class="quest-status">${catDone ? '已完成' : '铜铃铛 ' + bn + '/3'}</span></div>
          <div class="quest-desc">${catDone ? '三只铃铛都系回了年糕的项圈。获得【猫眼护符】：电量上限 +50，巡夜人更难发现你。' : '橘猫年糕的项圈上空空的。找齐三只铜铃铛后带回给它。'}</div>
          ${catDone ? '' : '<div class="quest-clue">位置：幸福小区游乐场滑梯旁、晚灯街音像店后巷、童梦游乐园西南角。</div>'}</div></div>
        <div class="quest-card ${truthDone ? 'done' : ''}"><div class="quest-icon">${truthDone ? '✓' : '▤'}</div><div class="quest-body"><div class="quest-top"><span class="quest-name">第七车间的实验记录</span><span class="quest-zone">第七纺织厂 · 可选</span><span class="quest-status">${truthDone ? '已取得' : '未调查'}</span></div>
          <div class="quest-desc">${truthDone ? '《实验记录 · MS-404》已记入手记。四件遗物集齐后，结算时会多出一种选择。' : '第七纺织厂内似乎还留着什么。从园区西侧铁门进入，在车间办公室的桌上找找看。小心巡夜人。'}</div>
          ${truthDone ? '' : '<div class="quest-clue">提示：办公桌在第七车间右上角。关掉手电、蹲行可以避开巡视的工人。</div>'}</div></div>
      </div>`;
  }

  function journalItemsHTML() {
    const usable = D.SHOP_ITEMS.map(it => {
      const n = state.inventory[it.id] || 0;
      return `<div class="item-card"><div class="item-glyph">${it.glyph}</div><div class="item-info"><div class="item-name">${esc(it.name)} <b>×${n}</b></div><div class="item-desc">${esc(it.desc)}</div></div><button class="item-use" data-action="use-item" data-item="${it.id}" ${n <= 0 ? 'disabled' : ''}>使用</button></div>`;
    }).join('');
    const keys = [];
    D.RELICS.forEach(r => { if (state.flags[r.flag]) keys.push({ g: r.glyph, name: r.name, desc: r.desc }); });
    if (state.flags.truth) keys.push({ g: '▤', name: '实验记录 · MS-404', desc: '深空科技的研究记录。所谓“治愈”，只是把遗憾织成另一个世界。' });
    if (state.flags.catCharm) keys.push({ g: '♧', name: '猫眼护符', desc: '年糕的谢礼。电量上限 +50，巡夜人的感知范围降低。' });
    const keyHTML = keys.length ? `<div class="item-grid">${keys.map(k => `<div class="item-card"><div class="item-glyph">${k.g}</div><div class="item-info"><div class="item-name">${esc(k.name)}</div><div class="item-desc">${esc(k.desc)}</div></div></div>`).join('')}</div>` : '<p class="jc-sub">还没有找到任何关键物品。先和小区里的住户聊聊吧。</p>';
    return `<h3 class="jc-title">随身物品</h3><p class="jc-sub">余温：<b style="color:var(--teal);font-weight:normal">${state.currency}</b>。余温来自被手电显影的残响，可在暖灯便利店兑换补给。手电筒亮着时可用 1 / 2 / 3 快速使用。</p>
      <div class="jc-section"><h4>消耗品</h4><div class="item-grid">${usable}</div></div>
      <div class="jc-section"><h4>关键物品</h4>${keyHTML}</div>`;
  }

  function journalEchoesHTML() {
    const rows = D.ECHOES.map((e, i) => {
      const found = state.echoes.includes(e.id);
      return `<div class="echo-card ${found ? 'found' : 'locked'}"><div class="echo-head"><span class="echo-zone">${esc(e.zone)}</span><span class="echo-title">${found ? esc(e.title) : '未显影的残响'}</span><span class="echo-num">${String(i + 1).padStart(2, '0')} / ${D.ECHOES.length}</span></div><div class="echo-text">${found ? esc(e.text) : '把手电筒照向黑暗的角落，它才会回应你。'}</div></div>`;
    }).join('');
    return `<h3 class="jc-title">残响 · ${state.echoes.length} / ${D.ECHOES.length}</h3><p class="jc-sub">被执念留在里世界的声音与字句。只有手电筒的光能让它们显影；靠近后按 E 拾取，每道残响都会化为 1 点余温。</p><div class="echo-list">${rows}</div>`;
  }

  function journalCluesHTML() {
    const rows = D.DOCS.map(d => {
      const read = !!state.flags[d.flag];
      return `<div class="doc-card ${read ? '' : 'locked'}"><div class="doc-title">${read ? esc(d.title) : '？？？'} <span style="margin-left:auto;font-size:calc(var(--u)*11px);color:rgba(190,208,212,.45);letter-spacing:0">${esc(d.from)}</span></div><div class="doc-text">${read ? esc(d.text) : '尚未发现这份线索。留意公告栏、办公桌，以及那些亮着灯的地方。'}</div></div>`;
    }).join('');
    return `<h3 class="jc-title">线索与文书</h3><p class="jc-sub">你在里世界读过的每一行字，都可能藏着离开的办法。</p>${rows}`;
  }

  function journalHTML(tab) {
    const tabs = [
      { id: 'tasks', name: '任务', count: relicsCount() + '/4' },
      { id: 'items', name: '物品', count: String((state.inventory.battery || 0) + (state.inventory.candy || 0) + (state.inventory.milk || 0)) },
      { id: 'echoes', name: '残响', count: state.echoes.length + '/' + D.ECHOES.length },
      { id: 'clues', name: '线索', count: D.DOCS.filter(d => state.flags[d.flag]).length + '/' + D.DOCS.length }
    ];
    let body = '';
    if (tab === 'items') body = journalItemsHTML();
    else if (tab === 'echoes') body = journalEchoesHTML();
    else if (tab === 'clues') body = journalCluesHTML();
    else body = journalTasksHTML();
    return `<div class="modal-head"><div><div class="mh-kicker">手记 · 住客 NO.404</div><h2>完美人生治疗记录</h2><p>${esc(locationInfo().name)} · ${formatClock(state.worldMinutes)} · 已停留 ${formatTime(state.playTime)}</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body" style="padding:0">
        <div class="journal-layout">
          <div class="journal-nav">
            ${tabs.map(t => `<button class="journal-tab ${t.id === tab ? 'active' : ''}" data-action="journal-tab" data-tab="${t.id}">${t.name}<small>${t.count}</small></button>`).join('')}
            <div class="journal-nav-foot">遗物 ${relicsCount()}/4<br>余温 ${state.currency} · 铜铃铛 ${state.bells.length}/3<br>${state.flags.truth ? '实验记录已取得' : '第七车间尚未调查'}</div>
          </div>
          <div class="journal-content">${body}</div>
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">Tab / Esc 返回梦境 · 金色方块代表还未寻回的遗物</span><span class="foot-actions"><button class="ghost-btn" data-action="close-modal">合上手记</button></span></div>`;
  }

  function mapHTML() {
    const loc = locationInfo();
    const zl = D.ZONES.map(z => `<div><span>${esc(z.name)}</span><span>${state.discovered.includes(z.id) ? '已踏足' : '未探索'}</span></div>`).join('');
    const inMap = state.map === 'overworld' ? loc.name : D.MAPS[state.map].name + '（' + loc.name + '）';
    return `<div class="modal-head"><div><div class="mh-kicker">区域地图</div><h2>里世界 · 夜间治疗</h2><p>当前位置：${esc(inMap)}</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body" style="padding:calc(var(--u)*18px) calc(var(--u)*22px)">
        <div class="map-layout">
          <div class="map-frame"><canvas id="mapCanvas" width="880" height="560"></canvas></div>
          <div class="map-side">
            <h3>图例</h3>
            <div class="map-legend"><span><i class="lg-dot you"></i>你的位置</span><span><i class="lg-dot relic"></i>未寻回的遗物</span><span><i class="lg-dot echo"></i>已显影的残响</span><span><i class="lg-dot" style="background:#dfb573;border-radius:0"></i>公共电话（存档）</span></div>
            <h3>区域踏足</h3>
            <div class="map-zone-list">${zl}</div>
            <p style="margin-top:calc(var(--u)*12px)">修好手电，沿路灯走。<br>“无灯路段”不会显示在地图上。</p>
          </div>
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">遗物 ${relicsCount()}/4 · 残响 ${state.echoes.length}/${D.ECHOES.length}${state.flags.truth ? ' · 已找到实验记录' : ''}</span><span class="foot-actions"><button class="ghost-btn amber" data-action="close-modal">返回探索</button></span></div>`;
  }

  function shopHTML() {
    const cards = D.SHOP_ITEMS.map(it => {
      const can = state.currency >= it.price;
      return `<div class="shop-item"><div class="shop-art">${it.glyph}</div><div class="shop-name">${esc(it.name)}</div><div class="shop-desc">${esc(it.desc)}</div><div class="shop-price">${it.price} 余温</div><button class="ghost-btn amber" data-action="buy-item" data-item="${it.id}" ${can ? '' : 'disabled'}>兑换</button><div class="shop-owned">已有 ×${state.inventory[it.id] || 0}</div></div>`;
    }).join('');
    return `<div class="modal-head"><div><div class="mh-kicker">晚灯街 · 暖灯便利店</div><h2>收银台</h2><p>阿福把找零推过来：“余温不够的话，就多去听听他们留下了什么。”</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body">
        <div class="shop-balance"><span>持有余温</span><strong>${state.currency}</strong><span>手电电量 ${Math.round(state.battery)} / ${state.batteryMax} · 理智 ${Math.round(state.sanity)}</span></div>
        <div class="shop-grid">${cards}</div>
      </div>
      <div class="modal-foot"><span class="foot-note">余温来自被手电显影的残响。手记里也能使用补给。</span><span class="foot-actions"><button class="ghost-btn" data-action="close-modal">离开收银台</button></span></div>`;
  }

  function keypadHTML() {
    const k = ui.keypad || { buffer: '', msg: '' };
    const slots = [0, 1, 2].map(i => k.buffer[i] ? k.buffer[i] : '·').join('');
    const keys = [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9'], ['clear', '清空'], ['0', '0'], ['submit', '确定']];
    return `<div class="modal-head"><div><div class="mh-kicker">仁和诊所 · 3 号药柜</div><h2>电子密码锁</h2><p>三位数密码 · 输入后按“确定”</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body">
        <div class="keypad-wrap">
          <div class="keypad-display" id="keypadDisplay"><span class="keypad-slots">${slots.split('').map(ch => `<i>${ch}</i>`).join('')}</span></div>
          <div class="keypad-hint">护士阿玲说，密码是小满昨夜烧到的温度。<br>医生只在处方笺上写数字，从不写小数点。</div>
          <div class="keypad-msg" id="keypadMsg">${esc(k.msg || '')}</div>
          <div class="keypad-keys">${keys.map(kk => `<button class="${kk[0] === 'clear' || kk[0] === 'submit' ? 'wide' : ''}" data-action="${kk[0] === 'clear' ? 'keypad-clear' : kk[0] === 'submit' ? 'keypad-submit' : 'keypad-digit'}" data-digit="${kk[1]}">${kk[1]}</button>`).join('')}</div>
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">键盘数字键可直接输入 · Backspace 删除 · Esc 离开</span><span class="foot-actions"><button class="ghost-btn" data-action="close-modal">先离开</button></span></div>`;
  }

  function carouselHTML() {
    const cg = ui.carousel;
    const cells = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<div class="cg-num ${n - 1 === cg.index ? 'active' : ''} ${n === 7 ? 'marker' : ''}">${n}</div>`).join('');
    return `<div class="modal-head"><div><div class="mh-kicker">童梦游乐园 · 八音盒控制台</div><h2>让音乐停下来</h2><p>“等木马转到第 7 匹的时候，按下去。” —— 林女士</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body">
        <div class="carousel-game">
          <div class="cg-kicker">指针正在 1 — 8 号木马之间循环</div>
          <div class="cg-numbers">${cells}</div>
          <div class="cg-track"><i id="cgBar" style="left:${cg.index / 8 * 100 + 6}%"></i></div>
          <div class="cg-msg ${cg.msgKind || ''}" id="cgMsg">${esc(cg.msg || '看准发光的指针。它停在 7 号时，立刻按下“停下”。')}</div>
          <div class="cg-actions"><button class="ghost-btn" data-action="carousel-cancel">先离开</button><button class="ghost-btn stop-btn" data-action="carousel-stop">停 下 <kbd>Space</kbd></button></div>
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">空格 / 回车 也可以停下 · 错过一次不会失败，音乐会从头再转</span><span class="foot-actions"></span></div>`;
  }

  function finaleHTML() {
    return `<div class="modal-head"><div><div class="mh-kicker">幸福小区 · 4 号楼电梯</div><h2>负一层</h2><p>电梯门打开，里面没有楼层按钮，只有一面镜子。</p></div><button class="modal-x" data-action="close-modal" aria-label="关闭">×</button></div>
      <div class="modal-body">
        <p class="finale-intro">镜子里的人和你长得一模一样，只是胸前别着四件遗物。它替你按住了“开门”键，轻声问：<br>“你要把今晚的梦，怎么结束？”</p>
        <div class="finale-choices">
          <button class="choice-btn" data-action="ending-choice" data-ending="wake"><span class="choice-num">01</span><span class="choice-body"><strong>醒来</strong><em>把四件遗物留在这里，摘下头盔。天会亮，遗憾不一定。</em></span></button>
          <button class="choice-btn" data-action="ending-choice" data-ending="stay"><span class="choice-num">02</span><span class="choice-body"><strong>留下</strong><em>接过巡夜人的灯，替下一位住客看着 4 号楼的电梯。</em></span></button>
          ${state.flags.truth ? '<button class="choice-btn true-choice" data-action="ending-choice" data-ending="truth"><span class="choice-num">03</span><span class="choice-body"><strong>拒绝治疗</strong><em>你握着第七车间的实验记录。把真相带回现实，而不是继续被“治愈”。</em></span></button>' : ''}
        </div>
      </div>
      <div class="modal-foot"><span class="foot-note">${state.flags.truth ? '你找到了实验记录，因此看见了第三种选择。' : '隐藏结局需要先找到第七纺织厂的实验记录。'}</span><span class="foot-actions"></span></div>`;
  }

  function renderEnding(id) {
    const e = D.ENDINGS[id];
    const paras = e.paragraphs.map(p => {
      const em = p.startsWith('!');
      return `<p class="${em ? 'em' : ''}">${esc(em ? p.slice(1) : p)}</p>`;
    }).join('');
    modalCard.className = 'modal-card ending-card';
    modalCard.innerHTML = `<div class="ending-body">
      <div class="ending-kicker">${esc(e.kicker)}</div>
      <h2 class="ending-title">${esc(e.title)}</h2>
      <div class="ending-sub">${esc(e.sub)}</div>
      <div class="ending-text">${paras}</div>
      <div class="ending-stats">
        <div class="ending-stat"><b>${formatTime(state.playTime)}</b><span>停留时间</span></div>
        <div class="ending-stat"><b>${state.echoes.length} / ${D.ECHOES.length}</b><span>显影残响</span></div>
        <div class="ending-stat"><b>${relicsCount()} / 4</b><span>归还遗物</span></div>
        <div class="ending-stat"><b>${state.stats.caught}</b><span>被重来的次数</span></div>
      </div>
      <div class="ending-actions"><button class="ghost-btn" data-action="ending-title">回到标题</button><button class="ghost-btn amber" data-action="ending-restart">再入梦境</button></div>
    </div>`;
  }

  // -------------------- 各模态业务 --------------------
  function openHelp() { openModal({ type: 'help' }); }
  function openGallery() { openModal({ type: 'gallery' }); }
  function openPause() { if (ui.screen === 'playing') openModal({ type: 'pause' }); }
  function openMap() { if (ui.screen === 'playing') openModal({ type: 'map' }); }
  function openJournal() { if (ui.screen === 'playing') openModal({ type: 'journal', tab: 'tasks' }); }
  function openShop() { if (ui.screen === 'playing') openModal({ type: 'shop' }); }

  function openConfirm(opts) {
    openModal({ type: 'confirm', title: opts.title, body: opts.body, confirmLabel: opts.confirmLabel, confirmAction: opts.confirmAction, danger: opts.danger, prev: opts.prev });
  }

  function openKeypad() {
    ui.keypad = { buffer: '', msg: '' };
    openModal({ type: 'keypad' });
  }
  function keypadInput(d) {
    const k = ui.keypad; if (!k) return;
    if (k.buffer.length >= 3) return;
    k.buffer += d; k.msg = ''; A.ui('digits'); renderModal();
  }
  function keypadSubmit() {
    const k = ui.keypad; if (!k) return;
    if (k.buffer.length < 3) { k.msg = `还差 ${3 - k.buffer.length} 位数字。`; A.ui('deny'); renderModal(); return; }
    if (k.buffer === '392') {
      A.ui('good');
      closeModal(true);
      completeRelic('patch');
    } else {
      k.msg = '药柜发出空空的咳嗽声。密码不对。';
      A.ui('fail'); renderModal();
      const disp = $('keypadDisplay'); if (disp) disp.classList.add('shake');
    }
  }

  function openCarousel() {
    ui.carousel = { index: 0, acc: 0, running: true, tries: 0, msg: '', msgKind: '', tick: 0 };
    openModal({ type: 'carousel' });
  }
  function updateCarousel(dt) {
    const cg = ui.carousel; if (!cg || !cg.running) return;
    cg.acc += dt;
    while (cg.acc >= 0.12) {
      cg.acc -= 0.12; cg.index = (cg.index + 1) % 8;
      A.carouselTick(cg.index);
      updateCarouselDOM();
    }
  }
  function updateCarouselDOM() {
    if (!ui.carousel) return;
    const cells = document.querySelectorAll('.cg-num');
    cells.forEach((el, i) => el.classList.toggle('active', i === ui.carousel.index));
    const bar = $('cgBar'); if (bar) bar.style.left = (ui.carousel.index / 8 * 100 + 6) + '%';
  }
  function setCarouselMsg(msg, kind) {
    if (!ui.carousel) return;
    ui.carousel.msg = msg; ui.carousel.msgKind = kind || '';
    const el = $('cgMsg'); if (el) { el.textContent = msg; el.className = 'cg-msg ' + (kind || ''); }
  }
  function carouselStop() {
    const cg = ui.carousel; if (!cg || !cg.running) return;
    if (cg.index === 6) {
      cg.running = false;
      A.ui('good');
      setCarouselMsg('咔哒。音乐停了。旋转木马上的灯，一盏接一盏熄灭。', 'good');
      setTimeout(() => {
        if (ui.modal && ui.modal.type === 'carousel' && ui.carousel === cg) {
          closeModal(true);
          completeRelic('musicbox');
        }
      }, 480);
    } else {
      cg.tries++;
      A.ui('fail');
      setCarouselMsg('指针掠过了。再听一遍——等它停在 7 号木马。', 'bad');
      const body = document.querySelector('.carousel-game'); if (body) { body.style.animation = 'none'; void body.offsetWidth; body.style.animation = 'shake .28s ease'; }
    }
  }

  function openFinale() {
    openModal({ type: 'finale' });
  }

  function chooseEnding(id) {
    if (!D.ENDINGS[id]) return;
    if (id === 'truth' && !state.flags.truth) return;
    showEnding(id);
  }

  function showEnding(id) {
    ui.screen = 'ending'; ui.ending = id; ui.modal = null; ui.dialog = null; ui.carousel = null; ui.keypad = null;
    clearKeys();
    if (!meta.endings.includes(id)) { meta.endings.push(id); saveMeta(); }
    clearSave();
    A.setTension(false); chaseAlert.classList.add('hidden');
    A.ending(id);
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT);
    zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show'); toastsEl.innerHTML = '';
    hud.classList.add('hidden'); dialogBox.classList.add('hidden');
    renderEnding(id);
    modalLayer.classList.remove('hidden');
    updateTitleMeta();
  }

  function hideEndingLayer() {
    ui.ending = null; modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; modalCard.className = 'modal-card';
  }

  function closeEndingToTitle() {
    hideEndingLayer();
    ui.screen = 'title'; hud.classList.add('hidden'); introScreen.classList.add('hidden'); titleScreen.classList.remove('hidden');
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT);
    zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show'); toastsEl.innerHTML = '';
    A.startAmbient(); A.setTension(false); A.setZone('home');
    updateTitleMeta(); clearKeys();
  }

  // ============================================================
  // HUD
  // ============================================================
  function updateHUD(force) {
    const loc = locationInfo();
    $('zoneName').textContent = loc.name;
    $('zoneSub').textContent = loc.sub;
    $('clock').textContent = formatClock(state.worldMinutes);
    const n = relicsCount();
    $('objectiveText').textContent = n >= 4 ? '回到幸福小区 4 号楼的电梯' : `收集被遗忘的遗物（${n}/4）`;
    const san = clamp(state.sanity, 0, 100), bat = clamp(state.battery, 0, state.batteryMax);
    $('sanityFill').style.width = san + '%';
    $('batteryFill').style.width = (bat / state.batteryMax * 100) + '%';
    $('sanityFill').parentNode.classList.toggle('low', san < 25);
    $('batteryFill').parentNode.classList.toggle('low', bat < 18);
    $('sanityNum').textContent = Math.round(san);
    $('batteryNum').textContent = Math.round(bat);
    $('relicPips').innerHTML = D.RELICS.map(r => `<span class="${state.flags[r.flag] ? 'on' : ''}">${state.flags[r.flag] ? '◆' : '◇'}</span>`).join(' ');
    $('currencyText').textContent = '余温 ' + state.currency;
    const ls = $('lightState'), ss = $('stealthState'), cs = $('charmState');
    if (lightOn()) { ls.textContent = '手电 开'; ls.className = 'pill on'; }
    else if (state.battery <= 0) { ls.textContent = '手电 没电'; ls.className = 'pill'; }
    else { ls.textContent = '手电 关'; ls.className = 'pill'; }
    ss.textContent = state.crouch ? '潜行中' : (isSprinting() && state.player.moving ? '奔跑' : '站立');
    ss.className = 'pill' + (state.crouch ? ' crouch' : '');
    cs.classList.toggle('hidden', !state.flags.catCharm);
    cs.className = 'pill' + (state.flags.catCharm ? ' charm' : ' hidden');
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !runtime.chase);
  }

  // ============================================================
  // 流程开始 / 继续 / 回标题
  // ============================================================
  function startNewGame() {
    A.startAmbient();
    if (hasSave()) {
      openConfirm({
        prev: 'title', title: '重新开始治疗？', body: '当前梦境进度会被新的治疗覆盖。已经达成的结局图鉴仍会保留。', confirmLabel: '开始新的治疗', confirmAction: 'begin-new', danger: true
      });
    } else beginNewGame();
  }

  function resetRuntimeForMap(mapId, tx, ty) {
    runtime.cam = { x: 0, y: 0 }; runtime.prompt = null; runtime.nearest = null;
    runtime.chase = false; runtime.invulnT = 1.2; runtime.collapseCd = 0; runtime.heartbeatT = 0; runtime.stepT = 0; runtime.hudT = 0;
    runtime.watchers = createWatchers(mapId);
    chaseAlert.classList.add('hidden'); A.setTension(false);
    const m = D.MAPS[mapId];
    runtime.currentZoneId = mapId === 'overworld' ? (zoneAt(tx, ty) ? zoneAt(tx, ty).id : null) : (m.zone || 'inside');
    updateCamera(0, true);
  }

  function beginNewGame() {
    if (modalLayer) { modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; }
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT);
    zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show');
    toastsEl.innerHTML = '';
    ui.ending = null; ui.modal = null; ui.dialog = null; ui.carousel = null; ui.keypad = null; clearKeys();
    state = newState();
    resetRuntimeForMap('overworld', state.player.x, state.player.y);
    titleScreen.classList.add('hidden'); hud.classList.add('hidden'); dialogBox.classList.add('hidden');
    introScreen.classList.remove('hidden');
    ui.screen = 'intro';
    A.startAmbient(); A.setZone('home'); A.setTension(false);
  }

  function enterWorldFromIntro() {
    if (ui.screen !== 'intro') return;
    A.startAmbient();
    introScreen.classList.add('hidden'); titleScreen.classList.add('hidden');
    hud.classList.remove('hidden'); ui.screen = 'playing';
    clearKeys();
    resetRuntimeForMap('overworld', state.player.x, state.player.y);
    updateCamera(0, true);
    runtime.currentZoneId = 'home'; A.setZone('home');
    showBanner('幸福小区', '所有灯都为你留着', '里世界 · 23:47');
    saveGame(false);
    updateHUD(true);
    runtime.hudT = 0.1;
    setTimeout(() => {
      if (ui.screen === 'playing' && !ui.modal && !ui.dialog) showToast('欢迎回来，住客 NO.404', 'teal', '4 号楼前空着一格信报箱。也可以去和秋千旁的念念聊聊。');
    }, 1100);
    setTimeout(() => {
      if (ui.screen === 'playing' && !ui.modal && !ui.dialog) showToast('F 手电 · C 潜行 · Tab 手记', 'teal', '用光照亮黑暗里的残响；遇到巡夜人时，关掉手电蹲下走。');
    }, 5200);
  }

  function continueGame() {
    if (!hasSave()) { showToast('没有可以继续的梦境', 'red', '开始新的治疗吧。'); return; }
    closeModal(true);
    if (!loadGame()) return;
    resetRuntimeForMap(state.map, state.player.x, state.player.y);
    updateCamera(0, true);
    titleScreen.classList.add('hidden'); introScreen.classList.add('hidden'); hud.classList.remove('hidden');
    dialogBox.classList.add('hidden'); modalLayer.classList.add('hidden');
    ui.screen = 'playing'; ui.modal = null; ui.dialog = null; ui.ending = null; clearKeys();
    A.startAmbient(); A.setZone(state.map === 'overworld' ? (runtime.currentZoneId || 'inside') : (D.MAPS[state.map].zone || 'inside')); A.setTension(false);
    const loc = locationInfo();
    showBanner(loc.name, loc.sub, '继续治疗');
    updateHUD(true);
    showToast('梦境已接续', 'teal', `${loc.name} · 已停留 ${formatTime(state.playTime)}`);
  }

  function returnToTitle() {
    saveGame(false);
    closeModal(true);
    ui.screen = 'title'; ui.dialog = null; ui.modal = null; ui.carousel = null; ui.keypad = null; clearKeys();
    hud.classList.add('hidden'); dialogBox.classList.add('hidden'); introScreen.classList.add('hidden'); titleScreen.classList.remove('hidden');
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT);
    zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show'); toastsEl.innerHTML = '';
    chaseAlert.classList.add('hidden'); A.setTension(false);
    updateTitleMeta();
  }

  // ============================================================
  // 点击分发
  // ============================================================
  stage.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    A.startAmbient();
    if (!btn) return;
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
  modalCard.addEventListener('input', e => {
    if (e.target && e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100);
  });
  modalCard.addEventListener('change', e => {
    if (e.target && e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100);
  });

  function handleEndingAction(action, btn) {
    if (action === 'ending-choice') { chooseEnding(btn.dataset.ending); return; }
    if (action === 'ending-title') { closeEndingToTitle(); return; }
    if (action === 'ending-restart') { hideEndingLayer(); beginNewGame(); return; }
  }

  function handleModalAction(action, btn) {
    const m = ui.modal; if (!m) return;
    if (action === 'confirm-accept') {
      const act = m.confirmAction || 'begin-new';
      closeModal(true);
      if (act === 'begin-new' || act === 'restart') beginNewGame();
      return;
    }
    switch (action) {
      case 'close-modal': closeModal(); break;
      case 'journal-tab': m.tab = btn.dataset.tab || 'tasks'; renderModal(); break;
      case 'use-item': useItem(btn.dataset.item, true); renderModal(); break;
      case 'buy-item': buyItem(btn.dataset.item); renderModal(); break;
      case 'toggle-sound': A.toggleMuted(); renderModal(); break;
      case 'open-journal-from-pause': closeModal(true); ui.screen = 'playing'; openJournal(); break;
      case 'open-map-from-pause': closeModal(true); ui.screen = 'playing'; openMap(); break;
      case 'open-help-from-pause': closeModal(true); ui.screen = 'playing'; openHelp(); break;
      case 'return-title': returnToTitle(); break;
      case 'restart':
        openConfirm({ title: '重新开始治疗？', body: '当前梦境进度会被覆盖。结局图鉴仍会保留。', confirmLabel: '重新开始', confirmAction: 'restart', danger: true });
        break;
      case 'keypad-digit': keypadInput(btn.dataset.digit); break;
      case 'keypad-clear': if (ui.keypad) { ui.keypad.buffer = ''; ui.keypad.msg = ''; } A.ui('click'); renderModal(); break;
      case 'keypad-submit': keypadSubmit(); break;
      case 'carousel-stop': carouselStop(); break;
      case 'carousel-cancel': closeModal(); break;
      case 'ending-choice': chooseEnding(btn.dataset.ending); break;
      default: break;
    }
  }

  // ============================================================
  // 测试 / 调试接口（不显示在界面中）
  // ============================================================
  function teleport(x, y, mapId) {
    if (mapId && D.MAPS[mapId]) {
      state.map = mapId;
      runtime.watchers = createWatchers(mapId);
      runtime.prompt = null; runtime.nearest = null; runtime.invulnT = 1.2; runtime.chase = false;
      chaseAlert.classList.add('hidden'); A.setTension(false);
    }
    state.player.x = x; state.player.y = y; state.player.moving = false; state.player.dirX = 0; state.player.dirY = -1;
    const m = D.MAPS[state.map];
    runtime.currentZoneId = state.map === 'overworld' ? (zoneAt(x, y) ? zoneAt(x, y).id : null) : (m.zone || 'inside');
    updateCamera(0, true);
    updateHUD(true);
  }
  window.__WMRS__ = {
    get state() { return state; }, get ui() { return ui; }, get runtime() { return runtime; }, get meta() { return meta; },
    teleport, interact, enterMap, exitToOverworld, startDialog, advanceDialog, openMap, openJournal, openPause, openHelp, openShop,
    completeRelic, saveGame, loadGame, nearestInteractable, interactNpc, toggleFlashlight, handleModalAction, chooseEnding, showEnding,
    zoneAt, locationInfo, collidesAt, hasSave, relicsCount, updateHUD
  };

  // ============================================================
  // 启动
  // ============================================================
  function boot() {
    resizeCanvas();
    loadMeta();
    updateTitleMeta();
    try { R.init(); } catch (e) {
      console.error('渲染初始化失败', e);
      const eh = document.createElement('div');
      eh.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#d35d57;background:#05080d;z-index:99;font-size:20px;text-align:center;padding:30px;';
      eh.textContent = '渲染初始化失败：' + (e && e.message ? e.message : e);
      stage.appendChild(eh);
      return;
    }
    A.resume();
    ui.screen = 'title';
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
