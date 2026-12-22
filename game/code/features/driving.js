/* ============================================================
   融合版 · 表世界城区驾驶
   主路径：在 Three.js 的同一座 6000×3000 五片区城区中驾驶（第三人称追尾 / 车内视角）。
   WebGL 不可用时回退到 Canvas 2D 俯视驾驶面板，物理与存档结算共用同一套模拟。
   W/S 油门·刹车倒车，A/D 转向，空格手刹漂移，C 切换视角，H 低速下车。
   驾驶只服务现实通勤 / 撤离 / 试驾；碰撞损耗车辆与耐久并抬升警戒，不影响里世界数值。
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：285 行 · 分区 0 · 小节 1 · 函数 2
   ── 小节 ──────────────────────────────────────────────────────
   WebGL 不可用时的 Canvas 2D 俯视回退 234
   ── 函数 ──────────────────────────────────────────────────────
   create 23 · window.GameDriving 283
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/driving') : function () {};

  const D = window.GameData, R = window.GameFusionRules;
  const MAP_W = 6000, MAP_H = 3000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function create(host) {
    let canvas = null, ctx = null, session = null, keyState = {};
    const COLS = ['#b3483d', '#4d7081', '#c49b55', '#637b69', '#8d737a', '#c9c1ae'];
    function currentVehicle(s) { return D.VEHICLES.find(v => v.id === s.vehicle.owned) || D.VEHICLES[0]; }
    function is3DMode() { return !!(host.is3D && host.is3D()); }
    function clearKeys() { const k = (host.getUi && host.getUi().keys) || {}; Object.keys(k).forEach(x => { k[x] = false; }); keyState = {}; }
    function speedLimit(s) {
      const v = currentVehicle(s); let max = v.id === 'performance' ? 1080 : v.id === 'safe' ? 840 : 700;
      max *= 1 + (s.vehicle.mods.engine || 0) * 0.08;
      if (s.vehicle.condition < 30) max *= 0.82;
      return max;
    }
    function start() {
      const s = host.getState(), rt = host.getRuntime(), ui = host.getUi();
      if (!s.vehicle.owned) { host.toast('还没有车辆', 'amber', '先在车库购买一辆车。'); return { ok: false }; }
      if (s.vehicle.fuel < 5) { host.toast('燃油不足', 'amber', '去车库加油。'); return { ok: false }; }
      if (s.vehicle.condition <= 0) { host.toast('车辆损坏', 'amber', '去车库保养后再出发。'); return { ok: false }; }
      if (s.map !== 'realworld') { host.toast('里世界无法驾驶', 'amber', '回到表世界再上车。'); return { ok: false }; }
      if (ui.modal) host.closeModal(true);
      if (ui.dialog) { try { host.dismissDialog && host.dismissDialog(); } catch (e) { __wdbg(e); } }
      const st = D.DRIVE_START || { x: 560, y: 724, heading: 0 };
      const mode = is3DMode() ? '3d' : '2d';
      clearKeys();
      session = {
        mode, active: true, x: st.x, y: st.y, heading: st.heading, speed: 0, steer: 0, camMode: 'chase', elapsed: 0,
        collisionCd: 0, fuel: s.vehicle.fuel, condition: s.vehicle.condition, collisions: 0, drifting: false, skid: 0,
        hitFlash: 0, lastEvent: '', noFuelWarned: false, brokenWarned: false, prevX: st.x, prevY: st.y
      };
      if (mode === '3d') {
        rt.drive = session;
        s.player.x = st.x; s.player.y = st.y; s.player.dirX = Math.cos(st.heading); s.player.dirY = Math.sin(st.heading);
        s.player.yaw = -st.heading - Math.PI / 2; s.player.pitch = 0; s.player.moving = false; s.crouch = false;
        if (host.releasePointerLock) host.releasePointerLock();
        const stage = document.getElementById('stage'); if (stage) stage.classList.add('driving');
        const dh = document.getElementById('driveHud'); if (dh) dh.classList.remove('hidden');
        updateHudDom();
        host.toast('3D 城区驾驶 · ' + currentVehicle(s).name, 'teal', 'W/S 油门·刹车倒车，A/D 转向，空格手刹漂移，C 切换车外/车内视角，H 低速下车。');
        if (host.updateHUD) host.updateHUD(true);
        return { ok: true, mode: '3d' };
      }
      host.openModal({ type: 'driving' });
      return { ok: true, mode: '2d' };
    }
    function safeParkPos(s, x, y) {
      if (!host.collidesAt || !host.collidesAt(x, y, 13, 'realworld')) return { x, y };
      for (const d of [[22, 0], [-22, 0], [0, 22], [0, -22], [30, 30], [-30, 30], [30, -30], [-30, -30], [64, 0], [0, 64]]) {
        if (!host.collidesAt(x + d[0], y + d[1], 13, 'realworld')) return { x: x + d[0], y: y + d[1] };
      }
      const st = D.DRIVE_START || { x: 560, y: 724 }; return { x: st.x, y: st.y };
    }
    function registerCollision(s, what, severity) {
      if (!session || session.collisionCd > 0) return;
      session.collisionCd = 1.1; session.collisions++; session.hitFlash = 1;
      const dmg = Math.max(2, Math.round(Math.abs(session.speed) * 0.028 * (what === '行人' ? 0.55 : 1)));
      session.condition = Math.max(0, session.condition - dmg);
      s.vehicle.condition = Math.round(session.condition);
      const alertAdd = what === '行人' ? 3 : what === '社会车辆' ? 2 : 1;
      s.career.alert = Math.min(100, (s.career.alert || 0) + alertAdd);
      session.lastEvent = '撞上' + what + '：车辆耐久 -' + dmg + '，警戒 +' + alertAdd;
      host.toast('现实事故 · ' + what, 'amber', session.lastEvent);
      if (host.audio && host.audio.ui) host.audio.ui('fail');
    }
    function update(dt) {
      if (!session || !session.active) return;
      const s = host.getState(), rt = host.getRuntime(), ui = host.getUi();
      if (s.map !== 'realworld') { exit(true); return; }
      dt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
      session.elapsed += dt; session.collisionCd = Math.max(0, session.collisionCd - dt); session.hitFlash = Math.max(0, session.hitFlash - dt * 3);
      const keys = ui.keys || {};
      const up = !!(keys.KeyW || keys.ArrowUp || keyState.KeyW), down = !!(keys.KeyS || keys.ArrowDown || keyState.KeyS);
      const left = !!(keys.KeyA || keys.ArrowLeft || keyState.KeyA), right = !!(keys.KeyD || keys.ArrowRight || keyState.KeyD);
      const hand = !!(keys.Space || keyState.Space);
      const max = speedLimit(s), accel = s.vehicle.owned === 'performance' ? 340 : s.vehicle.owned === 'safe' ? 270 : 220;
      const fuelOk = session.fuel > 0 && session.condition > 0;
      if (fuelOk && up) session.speed += accel * dt;
      else if (fuelOk && down) session.speed -= (session.speed > 15 ? 380 : 170) * dt;
      else session.speed *= Math.pow(0.30, dt);
      session.speed = clamp(session.speed, -max * 0.28, max);
      if (left) session.steer = Math.max(-1, session.steer - 4.2 * dt);
      if (right) session.steer = Math.min(1, session.steer + 4.2 * dt);
      if (!left && !right) session.steer *= Math.pow(0.03, dt);
      session.drifting = !!hand && Math.abs(session.speed) > 140 && Math.abs(session.steer) > 0.08;
      const turnRate = (Math.abs(session.speed) / max) * (session.drifting ? 3.6 : 2.45) * (session.speed >= 0 ? 1 : -1);
      const oldHeading=session.heading;
      session.heading += session.steer * Math.min(1, Math.abs(session.speed) / 75) * turnRate * dt;
      let vx = Math.cos(session.heading) * session.speed, vy = Math.sin(session.heading) * session.speed;
      if (session.drifting) {
        const side = session.heading + Math.PI / 2;
        vx += Math.cos(side) * session.steer * 150 * dt; vy += Math.sin(side) * session.steer * 150 * dt;
        session.speed *= Math.pow(0.74, dt); session.skid = Math.min(1, session.skid + dt * 3);
      } else session.skid = Math.max(0, session.skid - dt * 2);
      session.prevX = session.x; session.prevY = session.y;
      const dyn=host.getRealDynamics?.() || {};
      const cosH=Math.cos(session.heading), sinH=Math.sin(session.heading);
      session.braking=false;
      for (const p of (dyn.peds || []).concat(dyn.npcs || [])) {
        const dx=p.x-session.x, dy=p.y-session.y;
        const ahead=(dx*cosH+dy*sinH)*Math.sign(session.speed);
        if (ahead<=0 || Math.abs(dx*sinH-dy*cosH)>39) continue;
        const gap=Math.max(0,ahead-72);
        const limit=Math.min(gap/dt,Math.sqrt(900*gap));
        if (Math.abs(session.speed)>limit) {
          session.braking=true;
          session.speed=Math.sign(session.speed)*limit;
          vx=cosH*session.speed; vy=sinH*session.speed;
        }
      }
      let nx=session.x+vx*dt, ny=session.y+vy*dt;
      const cars=[...(dyn.traffic || [])];
      if (rt.taxi?.active && rt.taxi.vehicle) {
        const v=rt.taxi.vehicle;
        cars.push({...v,axis:Math.abs(Math.cos(v.heading))>.7?'h':'v',len:104,wid:46});
      }
      // Sweep the whole chassis, including rear corners when reversing.
      const steps=Math.max(1,Math.ceil(Math.hypot(vx,vy)*dt/7));
      let hit='';
      for (let i=1;i<=steps && !hit;i++) {
        for (const offset of [-34,-17,0,17,34]) {
          const x=session.x+vx*dt*i/steps+cosH*offset,y=session.y+vy*dt*i/steps+sinH*offset;
          if (host.collidesAt(x,y,24,'realworld')) { hit='建筑'; break; }
          if (cars.some(c=>Math.abs(x-c.x)<24+(c.axis==='h'?c.len:c.wid)/2 && Math.abs(y-c.y)<24+(c.axis==='h'?c.wid:c.len)/2)) { hit='社会车辆'; break; }
        }
      }
      if (hit) {
        if (Math.abs(session.speed)>55 && session.collisionCd<=0) registerCollision(s,hit,.3);
        session.speed=0; session.heading=oldHeading; nx=session.x; ny=session.y;
      }
      session.x = clamp(nx, 22, MAP_W - 22); session.y = clamp(ny, 22, MAP_H - 22);
      // 燃油消耗
      if (fuelOk) {
        const use = (up ? 0.17 : 0.022) * dt * (1 + Math.abs(session.speed) / Math.max(1, max) * 0.45);
        session.fuel = Math.max(0, session.fuel - use);
      }
      if (session.fuel <= 0 && !session.noFuelWarned) { session.noFuelWarned = true; host.toast('燃油耗尽', 'red', '车辆熄火了。按 H 下车后去车库加油。'); }
      if (session.condition <= 0 && !session.brokenWarned) { session.brokenWarned = true; host.toast('车辆抛锚', 'red', '耐久归零。按 H 下车，再回 1044 旁车库保养。'); }
      s.vehicle.fuel = Math.round(Math.max(0, session.fuel) * 10) / 10;
      s.vehicle.condition = Math.max(0, Math.round(session.condition));
      // 3D：同步玩家坐标（供渲染器）与游戏时钟（主循环 fusion.tick 推进）；2D 回退模态期间补偿时钟
      if (session.mode === '3d') {
        const p = s.player;
        p.x = session.x; p.y = session.y; p.yaw = -session.heading - Math.PI / 2; p.pitch = 0;
        p.dirX = Math.cos(session.heading); p.dirY = Math.sin(session.heading); p.moving = false;
        updateHudDom();
      } else {
        s.worldMinutes = R.normMinutes(s.worldMinutes + dt * 1.15); s.gameHour = Math.floor(s.worldMinutes / 60) % 24;
        render();
      }
      if (rt && rt.drive && rt.drive !== session) rt.drive = session;
    }
    function exit(silent) {
      if (!session || !session.active) return;
      const s = host.getState(), rt = host.getRuntime(), mode = session.mode;
      session.active = false;
      s.vehicle.fuel = Math.max(0, Math.floor(session.fuel)); s.vehicle.condition = Math.max(0, Math.round(session.condition));
      if (mode === '2d') {
        s.worldMinutes = R.normMinutes(s.worldMinutes + session.elapsed * 1.15); s.gameHour = Math.floor(s.worldMinutes / 60) % 24;
      }
      const secs = Math.round(session.elapsed), coll = session.collisions, fuel = s.vehicle.fuel, cond = s.vehicle.condition;
      if (mode === '3d') {
        const parked = safeParkPos(s, session.x, session.y);
        s.player.x = parked.x; s.player.y = parked.y; s.player.moving = false; s.crouch = false;
        s.player.yaw = -session.heading - Math.PI / 2; s.player.pitch = 0;
        s.player.dirX = Math.cos(session.heading); s.player.dirY = Math.sin(session.heading);
        if (rt) { rt.drive = null; rt.invulnT = Math.max(rt.invulnT || 0, 1.0); rt.chase = false; rt.myRunning = false; }
        const stage = document.getElementById('stage'); if (stage) stage.classList.remove('driving');
        const dh = document.getElementById('driveHud'); if (dh) dh.classList.add('hidden');
        if (host.updateCamera) host.updateCamera(0, true);
        clearKeys();
        if (!silent) { host.toast('试驾结束 · 已停车', coll ? 'amber' : 'teal', '行驶 ' + secs + ' 秒 · 碰撞 ' + coll + ' 次 · 燃油 ' + fuel + '% · 耐久 ' + cond + '%'); host.save(false); }
        if (host.updateHUD) host.updateHUD(true);
      } else {
        if (rt) rt.drive = null;
        clearKeys();
        host.closeModal(true);
        const stage = document.getElementById('stage'); if (stage) stage.classList.remove('driving');
        if (!silent) { host.toast('试驾结束 · 已停车', coll ? 'amber' : 'teal', '行驶 ' + secs + ' 秒 · 碰撞 ' + coll + ' 次 · 燃油 ' + fuel + '% · 耐久 ' + cond + '%'); host.save(false); host.updateHUD(true); }
      }
      session = null; keyState = {};
    }
    function tryExit() {
      if (!session) return;
      if (Math.abs(session.speed) > 70) { host.toast('车速太快，不能下车', 'amber', '先松开油门，用 S 刹车到低速或静止，再按 H 下车。'); return; }
      exit(false);
    }
    function key(e) {
      if (!session) return false;
      const code = e.code;
      if (e.repeat) return true;
      if (code === 'KeyH') { tryExit(); return true; }
      if (code === 'KeyC') { session.camMode = session.camMode === 'chase' ? 'cockpit' : 'chase'; host.toast(session.camMode === 'cockpit' ? '车内视角' : '车外追尾视角', 'teal', ''); return true; }
      if (code === 'Escape') { tryExit(); return true; }
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        keyState[code] = true; const k = host.getUi().keys; k[code] = true; return true;
      }
      return false;
    }
    function keyUp(code) { keyState[code] = false; }
    function updateHudDom() {
      if (!session) return;
      const s = host.getState(), el = id => document.getElementById(id);
      const kmh = Math.round(Math.abs(session.speed) * RW_KMH()), fuel = Math.round(session.fuel), cond = Math.round(session.condition);
      const sp = el('driveSpeed'); if (sp) sp.textContent = String(kmh);
      const fu = el('driveFuel'); if (fu) fu.textContent = fuel + '%';
      const co = el('driveCondition'); if (co) co.textContent = cond + '%';
      const vn = el('driveVehicle'); if (vn) vn.textContent = currentVehicle(s).name;
      const md = el('driveMode'); if (md) md.textContent = session.camMode === 'cockpit' ? '车内视角' : '车外追尾';
      const ff = el('driveFuelFill'); if (ff) ff.style.width = clamp(fuel, 0, 100) + '%';
      const notice = el('driveNotice'); if (notice) notice.textContent = session.braking ? "行人优先 · 自动制动" : session.lastEvent || (session.drifting ? '手刹漂移中' : '行驶在五片区城区 · 注意行人与社会车辆');
      const snd = document.getElementById('stage'); if (snd) snd.classList.toggle('drive-hit', session.hitFlash > 0);
    }
    function RW_KMH() { return 0.04 * 3.6; } // 1px = 0.04m，秒速换算 km/h
    // ---------- WebGL 不可用时的 Canvas 2D 俯视回退 ----------
    function modalHTML() {
      if (!session) {
        const s = host.getState(), st = D.DRIVE_START || { x: 560, y: 724, heading: 0 };
        session = { mode: '2d', active: true, x: st.x, y: st.y, heading: st.heading, speed: 0, steer: 0, camMode: 'chase', elapsed: 0, collisionCd: 0, fuel: s.vehicle.fuel, condition: s.vehicle.condition, collisions: 0, drifting: false, skid: 0, hitFlash: 0, lastEvent: '', noFuelWarned: false, brokenWarned: false, prevX: st.x, prevY: st.y };
      }
      const s = host.getState(), v = currentVehicle(s);
      return `<div class="drive-wrap"><div class="drive-top"><span>2D 回退驾驶 · ${v ? v.name : '车辆'}（未检测到 WebGL，3D 城区不可见）</span><span id="driveReadout" class="drive-readout"></span><button class="tiny-btn" data-action="fusion" data-op="drive-exit">下车（H）</button></div><canvas id="driveCanvas" width="960" height="540" aria-label="城区驾驶画面"></canvas><div class="drive-help"><kbd>W</kbd> 油门 <kbd>S</kbd> 刹车 / 倒车 <kbd>A</kbd>/<kbd>D</kbd> 转向 <kbd>空格</kbd> 手刹漂移 <kbd>C</kbd> 车内/车外视角 <kbd>H</kbd> 低速下车<br>冲撞建筑、社会车辆与行人会损耗车辆并抬升警戒。</div></div>`;
    }
    function mount() {
      canvas = document.getElementById('driveCanvas'); ctx = canvas ? canvas.getContext('2d') : null;
      if (!session) modalHTML();
      const stage = document.getElementById('stage'); if (stage) stage.classList.add('driving');
      render();
    }
    function render() {
      if (!ctx || !session) return;
      const cv = ctx.canvas, Wc = cv.width, Hc = cv.height, zoom = 0.58;
      const camX = clamp(session.x - Wc / zoom / 2, 0, MAP_W - Wc / zoom), camY = clamp(session.y - Hc / zoom / 2, 0, MAP_H - Hc / zoom);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#4d5a50'; ctx.fillRect(0, 0, Wc, Hc);
      ctx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);
      (D.DISTRICTS || []).forEach(d => { ctx.fillStyle = d.color + '88'; ctx.fillRect(d.x, d.y, d.w, d.h); });
      (D.REAL_BUILDINGS || []).forEach(b => {
        ctx.fillStyle = 'rgba(20,25,28,.35)'; ctx.fillRect(b.x0 + 10, b.y0 + 12, b.x1 - b.x0, b.y1 - b.y0);
        ctx.fillStyle = '#c8b89e'; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
        ctx.strokeStyle = 'rgba(68,58,45,.55)'; ctx.lineWidth = 4; ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
        ctx.fillStyle = 'rgba(45,38,30,.72)'; ctx.font = '700 36px KaiTi,SimSun,serif'; ctx.textAlign = 'center'; ctx.fillText(b.name, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + 12);
      });
      for (const r of D.REAL_ROADS || []) {
        ctx.fillStyle = '#444d52'; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
        ctx.strokeStyle = 'rgba(237,222,180,.68)'; ctx.lineWidth = 5; ctx.setLineDash([46, 38]); ctx.beginPath();
        if (r.dir === 'h') { ctx.moveTo(r.x0, (r.y0 + r.y1) / 2); ctx.lineTo(r.x1, (r.y0 + r.y1) / 2); }
        else { ctx.moveTo((r.x0 + r.x1) / 2, r.y0); ctx.lineTo((r.x0 + r.x1) / 2, r.y1); }
        ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.save(); ctx.translate(session.x, session.y); ctx.rotate(session.heading);
      ctx.fillStyle = 'rgba(15,18,20,.35)'; ctx.fillRect(-50 + 8, -22 + 10, 100, 46);
      ctx.fillStyle = host.getState().vehicle.owned === 'performance' ? '#b3483d' : host.getState().vehicle.owned === 'safe' ? '#3f5e68' : '#b79a68'; ctx.fillRect(-50, -22, 100, 44);
      ctx.fillStyle = 'rgba(235,245,245,.7)'; ctx.fillRect(4, -18, 26, 36); ctx.fillStyle = 'rgba(255,238,180,.9)'; ctx.fillRect(51, -15, 8, 9); ctx.fillRect(51, 6, 8, 9);
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (session.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,65,${session.hitFlash * .25})`; ctx.fillRect(0, 0, Wc, Hc); }
      const read = document.getElementById('driveReadout');
      if (read) read.innerHTML = `<b>${Math.round(Math.abs(session.speed) * RW_KMH())} km/h</b><span>燃油 ${Math.round(session.fuel)}%</span><span>耐久 ${Math.round(session.condition)}%</span><span>${session.drifting ? '手刹漂移' : '2D 回退'}</span>`;
    }
    function handleAction(op) { if (op === 'drive-exit') { tryExit(); return true; } return false; }
    function isActive() { return !!(session && session.active); }
    return { start, update, render, exit, mount, modalHTML, key, keyUp, handleAction, tryExit, isActive, getSession: () => session, updateHudDom };
  }
  window.GameDriving = { create };
})();
