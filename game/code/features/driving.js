/* ============================================================
   融合版 · 表世界城区驾驶（本地 Canvas 2D 试驾）
   W/S 油门·刹车倒车，A/D 转向，空格手刹漂移，C 切换车内/车外视角，H 低速下车。
   驾驶只服务现实通勤/撤离/试驾；冲撞会损耗车辆并抬升警戒，不影响里世界战斗数值。
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, R = window.GameFusionRules;
  const W = 1800, H = 1200;
  const ROADS = [
    { x: 0, y: 230, w: W, h: 150 }, { x: 0, y: 780, w: W, h: 160 },
    { x: 390, y: 0, w: 140, h: H }, { x: 1000, y: 0, w: 140, h: H }, { x: 1500, y: 0, w: 130, h: H }
  ];
  const BLOCKS = [
    { x: 70, y: 45, w: 260, h: 135, c: '#d9c6a6', name: '老城居民楼' }, { x: 610, y: 38, w: 310, h: 140, c: '#cdb391', name: '商业街' }, { x: 1190, y: 48, w: 250, h: 130, c: '#c9b49b', name: '公共文化' },
    { x: 70, y: 430, w: 260, h: 285, c: '#d8c9ae', name: '老公寓' }, { x: 590, y: 430, w: 350, h: 120, c: '#b9c4c0', name: '深空体验馆' }, { x: 590, y: 590, w: 350, h: 125, c: '#d6bfa4', name: '片场及商业' }, { x: 1190, y: 430, w: 250, h: 285, c: '#c8b8a3', name: '社区中心' },
    { x: 70, y: 985, w: 260, h: 160, c: '#d5c6ab', name: '出租屋街区' }, { x: 610, y: 985, w: 310, h: 160, c: '#b5c1bd', name: '车行汽修' }, { x: 1190, y: 985, w: 250, h: 160, c: '#c7b59d', name: '旧厂仓库' }
  ];
  function create(host) {
    let canvas = null, ctx = null, session = null, keyState = {};
    function currentVehicle(s) { return D.VEHICLES.find(v => v.id === s.vehicle.owned); }
    function spawnTraffic() {
      const lanes = [
        { axis: 'h', y: 282, dir: 1, speed: 120 }, { axis: 'h', y: 332, dir: -1, speed: 105 }, { axis: 'h', y: 836, dir: 1, speed: 130 }, { axis: 'h', y: 884, dir: -1, speed: 110 },
        { axis: 'v', x: 436, dir: 1, speed: 115 }, { axis: 'v', x: 490, dir: -1, speed: 100 }, { axis: 'v', x: 1048, dir: 1, speed: 120 }, { axis: 'v', x: 1094, dir: -1, speed: 95 }
      ];
      return lanes.map((l, i) => ({
        lane: l, pos: 120 + (i * 211) % 1450, x: l.axis === 'v' ? l.x : 120 + (i * 211) % 1450, y: l.axis === 'h' ? l.y : 100 + (i * 173) % 980,
        len: 48, wid: 24, color: ['#b24b40', '#4d7081', '#c49b55', '#637b69', '#8e737a', '#c9c1ae'][i % 6]
      }));
    }
    function spawnPeds() {
      const peds = [];
      for (let i = 0; i < 16; i++) {
        const horizontal = i % 2 === 0;
        peds.push({ x: 80 + Math.random() * (W - 160), y: 80 + Math.random() * (H - 160), vx: (Math.random() - .5) * 28, vy: (Math.random() - .5) * 28, ph: Math.random() * 6.28, color: ['#8f5e56', '#4d6b78', '#7e765d', '#806278'][i % 4] });
      }
      return peds;
    }
    function start() {
      const s = host.getState();
      if (!s.vehicle.owned) { host.toast('还没有车辆', 'amber', '先在车库购买一辆车。'); return { ok: false }; }
      if (s.vehicle.fuel < 5) { host.toast('燃油不足', 'amber', '去车库加油。'); return { ok: false }; }
      if (s.vehicle.condition <= 0) { host.toast('车辆损坏', 'amber', '去车库保养后再出发。'); return { ok: false }; }
      session = {
        active: true, x: 460, y: 1080, heading: -Math.PI / 2, speed: 0, steer: 0, camMode: 'chase', elapsed: 0, collisionCd: 0,
        traffic: spawnTraffic(), peds: spawnPeds(), skid: 0, hitFlash: 0, fuelUsed: 0, condition: s.vehicle.condition, fuel: s.vehicle.fuel, collisions: 0, drifting: false
      };
      keyState = {};
      host.openModal({ type: 'driving' });
      return { ok: true };
    }
    function speedLimit(s) {
      const v = currentVehicle(s); let max = v.id === 'performance' ? 760 : v.id === 'safe' ? 560 : 480;
      max *= 1 + (s.vehicle.mods.engine || 0) * 0.08;
      return max;
    }
    function update(dt) {
      if (!session || !session.active) return;
      const s = host.getState(); if (s.map !== 'realworld') { exit(true); return; }
      dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      session.elapsed += dt; session.collisionCd = Math.max(0, session.collisionCd - dt); session.hitFlash = Math.max(0, session.hitFlash - dt * 3);
      const keys = host.getUi().keys || {}, ctrl = keyState;
      const up = keys.KeyW || keys.ArrowUp || ctrl.KeyW, down = keys.KeyS || keys.ArrowDown || ctrl.KeyS;
      const left = keys.KeyA || keys.ArrowLeft || ctrl.KeyA, right = keys.KeyD || keys.ArrowRight || ctrl.KeyD;
      const hand = keys.Space || ctrl.Space;
      const max = speedLimit(s), accel = s.vehicle.owned === 'performance' ? 285 : s.vehicle.owned === 'safe' ? 225 : 185;
      if (up) session.speed += accel * dt;
      else if (down) session.speed -= (session.speed > 15 ? 360 : 160) * dt;
      else session.speed *= Math.pow(0.28, dt);
      session.speed = Math.max(-max * 0.28, Math.min(max, session.speed));
      const grip = hand ? 0.48 : 1;
      if (left) session.steer = Math.max(-1, session.steer - 4 * dt);
      if (right) session.steer = Math.min(1, session.steer + 4 * dt);
      if (!left && !right) session.steer *= Math.pow(0.02, dt);
      session.drifting = !!hand && Math.abs(session.speed) > 160;
      const turnRate = (Math.abs(session.speed) / max) * (session.drifting ? 3.6 : 2.5) * (session.speed >= 0 ? 1 : -1);
      session.heading += session.steer * Math.min(1, Math.abs(session.speed) / 80) * turnRate * dt;
      // 手刹漂移：额外横向滑移与减速
      let vx = Math.cos(session.heading) * session.speed, vy = Math.sin(session.heading) * session.speed;
      if (session.drifting) {
        const side = session.heading + Math.PI / 2;
        vx += Math.cos(side) * session.steer * 140 * dt; vy += Math.sin(side) * session.steer * 140 * dt;
        session.speed *= Math.pow(0.72, dt); session.skid = Math.min(1, session.skid + dt * 3);
      } else session.skid = Math.max(0, session.skid - dt * 2);
      let nx = session.x + vx * dt, ny = session.y + vy * dt;
      // 建筑碰撞：停止并损耗车辆
      let hit = false;
      for (const b of BLOCKS) if (nx + 14 > b.x && nx - 14 < b.x + b.w && ny + 12 > b.y && ny - 12 < b.y + b.h) { hit = true; break; }
      if (nx < 20 || nx > W - 20) { hit = true; nx = Math.max(20, Math.min(W - 20, nx)); }
      if (ny < 20 || ny > H - 20) { hit = true; ny = Math.max(20, Math.min(H - 20, ny)); }
      if (hit) { if (Math.abs(session.speed) > 70) registerCollision(s, '建筑', 0.35); session.speed *= -0.18; nx = session.x; ny = session.y; }
      session.x = nx; session.y = ny;
      // 车流移动与碰撞
      for (const car of session.traffic) {
        if (car.lane.axis === 'h') { car.x += car.lane.dir * car.lane.speed * dt; if (car.x > W + 60) car.x = -60; if (car.x < -60) car.x = W + 60; car.y = car.lane.y; }
        else { car.y += car.lane.dir * car.lane.speed * dt; if (car.y > H + 60) car.y = -60; if (car.y < -60) car.y = H + 60; car.x = car.lane.x; }
        const halfW = car.lane.axis === 'h' ? car.len / 2 : car.wid / 2, halfH = car.lane.axis === 'h' ? car.wid / 2 : car.len / 2;
        if (Math.abs(session.x - car.x) < halfW + 16 && Math.abs(session.y - car.y) < halfH + 14) {
          if (session.collisionCd <= 0) { registerCollision(s, '社会车辆', 0.22); session.speed *= -0.25; session.x -= vx * dt * 1.5; session.y -= vy * dt * 1.5; }
        }
      }
      // 行人移动与碰撞（低概率/可避让）
      for (const ped of session.peds) {
        ped.ph += dt; ped.x += ped.vx * dt + Math.sin(ped.ph * .7) * 6 * dt; ped.y += ped.vy * dt;
        if (ped.x < 40 || ped.x > W - 40) ped.vx *= -1; if (ped.y < 40 || ped.y > H - 40) ped.vy *= -1;
        if (Math.abs(session.x - ped.x) < 17 && Math.abs(session.y - ped.y) < 17 && session.collisionCd <= 0 && Math.abs(session.speed) > 45) {
          registerCollision(s, '行人', 0.5); session.speed *= 0.4;
        }
      }
      // 燃油消耗：油门与怠速
      const use = (up ? 1 : 0.25) * dt * (1 + Math.abs(session.speed) / max);
      session.fuel = Math.max(0, session.fuel - use * 0.35);
      if (session.fuel <= 0) { host.toast('燃油耗尽', 'red', '车辆熄火了。按 H 下车后去车库加油。'); session.speed *= Math.pow(0.01, dt); }
      // 写回车辆状态（离开时持久化；每帧写回可确保实时显示）
      s.vehicle.fuel = Math.round(Math.max(0, session.fuel) * 10) / 10; s.vehicle.condition = Math.max(0, Math.round(session.condition));
      if (session.condition <= 0) { host.toast('车辆抛锚', 'red', '耐久归零，只能拖回车库保养。'); exit(true); return; }
      render();
    }
    function registerCollision(s, what, severity) {
      session.collisionCd = 1.1; session.collisions++; session.hitFlash = 1;
      const dmg = Math.max(2, Math.round(Math.abs(session.speed) * 0.025 * (what === '行人' ? 0.6 : 1)));
      session.condition = Math.max(0, session.condition - dmg);
      s.vehicle.condition = Math.round(session.condition);
      const alertAdd = what === '行人' ? 3 : what === '社会车辆' ? 2 : 1;
      s.career.alert = Math.min(100, (s.career.alert || 0) + alertAdd);
      session.lastEvent = '撞上' + what + '：车辆耐久 -' + dmg + '，警戒 +' + alertAdd;
      host.toast('现实事故 · ' + what, 'amber', session.lastEvent);
      host.audio && host.audio.ui && host.audio.ui('fail');
    }
    function exit(silent) {
      if (!session || !session.active) return;
      const s = host.getState(); session.active = false;
      s.vehicle.fuel = Math.max(0, Math.floor(session.fuel)); s.vehicle.condition = Math.max(0, Math.round(session.condition));
      s.worldMinutes = R.normMinutes(s.worldMinutes + session.elapsed * 1.15); s.gameHour = Math.floor(s.worldMinutes / 60) % 24;
      const secs = Math.round(session.elapsed), coll = session.collisions;
      session = null; keyState = {};
      host.closeModal(true);
      if (!silent) { host.toast('试驾结束 · 已停车', coll ? 'amber' : 'teal', '行驶 ' + secs + ' 秒 · 碰撞 ' + coll + ' 次 · 燃油 ' + Math.round(s.vehicle.fuel) + '% · 耐久 ' + Math.round(s.vehicle.condition) + '%'); host.save(false); host.updateHUD(true); }
    }
    function tryExit() {
      if (!session) return;
      if (Math.abs(session.speed) > 70) { host.toast('车速太快，不能下车', 'amber', '先松开油门，用 S 刹车到低速或静止，再按 H 下车。'); return; }
      exit(false);
    }
    function render() {
      if (!ctx || !session) return;
      const s = host.getState(), cv = ctx.canvas;
      const Wc = cv.width, Hc = cv.height, zoom = session.camMode === 'cockpit' ? 1.22 : 0.92;
      // 相机跟随（车外/车内视角只改变缩放与是否画车辆）
      const camX = Math.max(0, Math.min(W - Wc / zoom, session.x - Wc / zoom / 2)), camY = Math.max(0, Math.min(H - Hc / zoom, session.y - Hc / zoom / 2));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#8f9a96'; ctx.fillRect(0, 0, Wc, Hc);
      ctx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);
      // 地块与建筑
      ctx.fillStyle = '#a9b0a4'; ctx.fillRect(0, 0, W, H);
      for (const b of BLOCKS) {
        ctx.fillStyle = 'rgba(40,45,45,.18)'; ctx.fillRect(b.x + 8, b.y + 10, b.w, b.h);
        ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = 'rgba(72,63,50,.35)'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(60,55,45,.62)'; ctx.font = '700 16px KaiTi,SimSun,serif'; ctx.textAlign = 'center'; ctx.fillText(b.name, b.x + b.w / 2, b.y + b.h / 2 + 6);
        ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let wx = b.x + 20; wx < b.x + b.w - 14; wx += 34) for (let wy = b.y + 18; wy < b.y + b.h - 20; wy += 28) ctx.fillRect(wx, wy, 12, 9);
      }
      // 道路
      for (const r of ROADS) { ctx.fillStyle = '#454d51'; ctx.fillRect(r.x, r.y, r.w, r.h); }
      ctx.strokeStyle = 'rgba(244,228,184,.8)'; ctx.lineWidth = 3; ctx.setLineDash([26, 22]);
      for (const r of ROADS) {
        ctx.beginPath();
        if (r.w > r.h) { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); }
        else { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // 人行道/斑马线简画
      ctx.fillStyle = 'rgba(231,222,198,.45)';
      for (const x of [460, 1070, 1560]) { ctx.fillRect(x - 10, 190, 120, 16); ctx.fillRect(x - 10, 756, 120, 16); }
      // 行人
      for (const p of session.peds) {
        ctx.fillStyle = 'rgba(30,35,35,.25)'; ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 6, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#edd6ba'; ctx.beginPath(); ctx.arc(p.x, p.y - 9, 4, 0, Math.PI * 2); ctx.fill();
      }
      // 社会车辆
      for (const car of session.traffic) {
        const horizontal = car.lane.axis === 'h';
        ctx.save(); ctx.translate(car.x, car.y);
        if (!horizontal) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(20,22,22,.3)'; ctx.fillRect(-car.len / 2 + 4, -car.wid / 2 + 6, car.len, car.wid);
        ctx.fillStyle = car.color; ctx.fillRect(-car.len / 2, -car.wid / 2, car.len, car.wid);
        ctx.fillStyle = 'rgba(230,240,240,.65)'; ctx.fillRect(-car.len * 0.12, -car.wid / 2 + 3, car.len * 0.3, car.wid - 6);
        ctx.restore();
      }
      // 玩家车辆
      ctx.save(); ctx.translate(session.x, session.y);
      if (session.drifting) { ctx.strokeStyle = 'rgba(230,225,210,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 24, session.heading + Math.PI * .7, session.heading + Math.PI * 1.3); ctx.stroke(); }
      ctx.rotate(session.heading);
      ctx.fillStyle = 'rgba(15,18,20,.35)'; ctx.fillRect(-22 + 4, -12 + 5, 48, 25);
      ctx.fillStyle = s.vehicle.owned === 'performance' ? '#b3483d' : s.vehicle.owned === 'safe' ? '#3f5e68' : '#b79a68'; ctx.fillRect(-24, -13, 48, 26);
      ctx.fillStyle = 'rgba(240,244,242,.72)'; ctx.fillRect(2, -10, 12, 20);
      ctx.fillStyle = 'rgba(20,25,28,.8)'; ctx.fillRect(-22, -15, 9, 4); ctx.fillRect(-22, 11, 9, 4);
      if (session.camMode !== 'cockpit') { ctx.fillStyle = 'rgba(255,245,210,.85)'; ctx.fillRect(25, -9, 4, 5); ctx.fillRect(25, 4, 4, 5); }
      ctx.restore();
      // 瞄准线与前方提示
      if (session.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,65,${session.hitFlash * .26})`; ctx.fillRect(0, 0, W, H); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // 车内视角遮罩
      if (session.camMode === 'cockpit') {
        ctx.fillStyle = 'rgba(15,18,20,.88)'; ctx.beginPath(); ctx.rect(0, 0, Wc, 70); ctx.rect(0, Hc - 92, Wc, 92); ctx.rect(0, 0, 95, Hc); ctx.rect(Wc - 95, 0, 95, Hc); ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(226,209,177,.22)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, Hc * .74); ctx.quadraticCurveTo(Wc / 2, Hc * .66, Wc, Hc * .74); ctx.stroke();
      }
      // 迷你仪表：时速 / 油量 / 耐久
      const kmh = Math.round(Math.abs(session.speed) / 3.2);
      const hud = document.getElementById('driveReadout');
      if (hud) hud.innerHTML = `<b>${kmh} km/h</b><span>燃油 ${Math.round(session.fuel)}%</span><span>耐久 ${Math.round(session.condition)}%</span><span>${session.drifting ? '手刹漂移' : session.camMode === 'cockpit' ? '车内视角' : '车外视角'}</span>`;
    }
    function modalHTML() {
      const s = host.getState(), v = currentVehicle(s);
      return `<div class="drive-wrap"><div class="drive-top"><span>城区试驾 · ${v ? v.name : '车辆'}</span><span id="driveReadout" class="drive-readout"></span><button class="tiny-btn" data-action="fusion" data-op="drive-exit">下车（H）</button></div><canvas id="driveCanvas" width="960" height="540" aria-label="城区驾驶画面"></canvas><div class="drive-help"><kbd>W</kbd> 油门 <kbd>S</kbd> 刹车 / 倒车 <kbd>A</kbd>/<kbd>D</kbd> 转向 <kbd>空格</kbd> 手刹漂移 <kbd>C</kbd> 车内/车外视角 <kbd>H</kbd> 低速下车<br>避让行人与社会车辆：冲撞会损耗车辆并抬升警戒；城郊道路更开阔，适合提速。</div></div>`;
    }
    function mount() {
      canvas = document.getElementById('driveCanvas'); ctx = canvas ? canvas.getContext('2d') : null;
      if (!session || !session.active) { session = { active: true, x: 460, y: 1080, heading: -Math.PI / 2, speed: 0, steer: 0, camMode: 'chase', elapsed: 0, collisionCd: 0, traffic: spawnTraffic(), peds: spawnPeds(), skid: 0, hitFlash: 0, fuelUsed: 0, condition: host.getState().vehicle.condition, fuel: host.getState().vehicle.fuel, collisions: 0, drifting: false }; }
      render();
    }
    function key(e) {
      const code = e.code;
      if (code === 'KeyH') { tryExit(); return true; }
      if (code === 'KeyC') { if (session) session.camMode = session.camMode === 'chase' ? 'cockpit' : 'chase'; return true; }
      if (code === 'Escape') { tryExit(); return true; }
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) { keyState[code] = true; host.getUi().keys[code] = true; return true; }
      return false;
    }
    function keyUp(code) { keyState[code] = false; }
    function handleAction(op) { if (op === 'drive-exit') { tryExit(); return true; } return false; }
    function isActive() { return !!(session && session.active); }
    return { start, update, render, exit, mount, modalHTML, key, keyUp, handleAction, tryExit, isActive, getSession: () => session };
  }
  window.GameDriving = { create };
})();
