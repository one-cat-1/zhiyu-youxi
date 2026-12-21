(function () {
  'use strict';
  const D = window.GameData, W = window.GameWorld;
  const spots = [{ f: 4, name: '床底', x: 410, y: 3890, key: 'bed' }];
  for (let f = 1; f <= 10; f++) {
    for (const x of [545, 1055]) spots.push({ f, x, y: D.floorTop(f) + 367, name: '衣柜', key: f + ':' + x });
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const events = ['', '雨夜 · 声音减半', '回声 · 声音加倍', '鬼吹灯 · 手电熄灭'];
  function patrol(f) {
    const y = D.floorTop(f) + 465;
    return { id: 'roamer' + f, kind: 'roamer', speed: 86, radius: 158, path: [[235, y], [920, y], [1110, y], [130, y]] };
  }
  function investigate(w, target) {
    w.state = 'investigate'; w.goal = { x: target.x, y: target.y }; w.timer = 10; w.alertT = 2;
  }
  // 先到门洞中线，再进出房间；跨层只走楼梯井，碰撞仍由主循环校验。
  function waypoint(w, target, s) {
    if (W.hasLOS(w.x, w.y, target.x, target.y, 'apartment', s)) return target;
    const f = D.floorAtY(w.y), t = D.floorTop(f), other = D.floorAtY(target.y);
    if (w.x < 1100 && w.y < t + 420 && (target.y >= t + 410 || other !== f || (target.x < 640) !== (w.x < 640))) {
      const x = w.x < 640 ? 330 : 900;
      return { x, y: Math.abs(w.x - x) > 10 ? t + 353 : t + 460 };
    }
    if (other === f && w.y < t + 390 && target.y < t + 390 && w.x < 1100) return target;
    if (other !== f) return { x: 1176, y: w.x < 1140 ? t + 460 : D.floorTop(other) + 460 };
    if (w.x > 1120 && w.y < t + 440) return { x: 1176, y: t + 460 };
    const x = target.x < 640 ? 330 : 900;
    if (target.y < t + 410 && target.x < 1100) {
      return { x, y: Math.abs(w.x - x) > 10 || s.night.doors[f + ':' + x] ? t + 440 : t + 353 };
    }
    return target;
  }
  function steer(w, dt, s) {
    const patrolPoint = w.path[w.target];
    let target = { x: patrolPoint[0], y: patrolPoint[1] };
    if (w.state === 'patrol') {
      if (distance(w, target) < 10) w.target = (w.target + 1) % w.path.length;
    } else {
      w.timer -= dt;
      if (w.timer <= 0) { w.state = 'patrol'; return [0, 0]; }
      target = w.goal;
      if (w.state === 'investigate' && (distance(w, target) < 24 || w.timer < 3)) {
        w.state = 'search'; w.timer = 3; w.origin = { x: w.x, y: w.y };
      }
      if (w.state === 'search') target = { x: w.origin.x + 42 * Math.sin(w.timer * 3), y: w.origin.y };
    }
    const point = waypoint(w, target, s), d = distance(w, point);
    const rate = w.speed * (w.state === 'investigate' ? 1.1 : .52) / Math.max(1, d);
    return [(point.x - w.x) * rate, (point.y - w.y) * rate];
  }
  function create({ runtime: r, ui, toast, save, audio, syncWatchers }) {
    const panel = document.getElementById('nightSense'), stage = document.getElementById('stage');
    let cover, search, breath, holding, volume, elapsed, pulse, winded;
    function reset() {
      r.drawerOut = false;
      cover = search = null; breath = 6; holding = winded = false; volume = elapsed = pulse = 0;
      panel.hidden = true; stage.classList.remove('in-cover');
    }
    reset();
    const free = s => s.map === 'apartment' && !r.tvRitual && !r.hideEvent && !r.noLook?.active && !r.dying;
    function nearby(s) {
      const p = s.player, f = D.floorAtY(p.y), t = D.floorTop(f);
      const x = p.x < 640 ? 330 : 900, door = { x, y: t + 400, key: f + ':' + x };
      const spot = spots.find(a => a.f === f && p.y < t + 390 && distance(p, a) <= 96);
      return { spot, door: distance(p, door) < 76 ? door : null };
    }
    function fixture(s) {
      const p = s.player;
      if (!free(s) || p.y >= 3990) return;
      if (Math.hypot(p.x - 335, p.y - 3896) < 100) return 'drawer';
      if (Math.hypot(p.x - 515, p.y - 3892) < 94) return 'case';
    }
    function peephole(s) {
      if (!free(s) || cover || search || r.chase) return;
      const { door } = nearby(s);
      if (door && s.player.y < door.y && s.night.doors[door.key]) return door;
    }
    function noise(s, strength, at = s.player) {
      if (!free(s)) return;
      const n = s.night;
      const reach = strength * (n.remaining > 0 ? [1, .5, 2, 1][n.event] : 1);
      volume = Math.max(volume, reach);
      for (const w of r.watchers) {
        if (w.state === 'chase' || r.decoy || r.stunUntil > Date.now()) continue;
        const clear = W.hasLOS(w.x, w.y, at.x, at.y, s.map, s);
        if (distance(w, at) < reach * (clear ? 1 : .45)) investigate(w, at);
      }
    }
    function action(s, key) {
      if (!free(s)) return;
      const n = s.night, p = s.player, { spot, door } = nearby(s);
      if (cover) {
        if (key === 'KeyH') { cover = null; stage.classList.remove('in-cover'); }
        return;
      }
      if (key === 'KeyG' && door) {
        if (n.doors[door.key]) delete n.doors[door.key];
        else {
          if ([p, ...r.watchers].some(a => Math.abs(a.y - door.y) < 24 && Math.abs(a.x - door.x) < 44)) return toast('门口有阻挡，退后一步', 'amber');
          n.doors[door.key] = true;
        }
        audio.ui('click'); noise(s, (s.crouch ? 62 : 390) * (s.neighbors.hinge && door.key === '4:330' ? .5 : 1), door);
      } else if (key === 'KeyH' && spot) {
        if (r.chase) return toast('先离开它的视线', 'red');
        search = null; cover = spot; s.flashlight = false; stage.classList.add('in-cover');
      } else if (key === 'KeyZ' && spot && !search && !n.searched[spot.key]) {
        search = { spot, left: 2 }; noise(s, 380); audio.ui('click');
      } else if (key === 'KeyG' && !door && n.bottles) {
        let hit = p;
        for (let i = 8; i <= 320; i += 8) {
          const x = p.x - Math.sin(p.yaw) * i, y = p.y - Math.cos(p.yaw) * i;
          if (W.collidesAt(x, y, 4, s.map, s)) break;
          hit = { x, y };
        }
        n.bottles--; audio.ui('deny'); noise(s, 850, hit); toast('玻璃碎了', 'amber', '响声来自落点');
      }
    }
    function tick(s, dt) {
      if (!free(s)) { if (!panel.hidden || cover || search) reset(); return; }
      const n = s.night, p = s.player, { spot, door } = nearby(s);
      volume = Math.max(0, volume - 370 * dt);
      if (cover && cover !== spot) { cover = null; stage.classList.remove('in-cover'); }
      if (search && (spot !== search.spot || p.moving || ui.screen !== 'playing' || ui.modal)) search = null;
      if (search && (search.left -= dt) <= 0) {
        search = null; n.searched[spot.key] = true; s.neighbors.scraps++;
        n.bottles = Math.min(9, n.bottles + 1);
        const id = Math.random() < .65 ? 'candle' : 'soup';
        s.inventory[id] = (s.inventory[id] || 0) + 1;
        n.floor = spot.f;
        syncWatchers();
        toast('找到' + D.ITEMS[id].name + '和玻璃瓶', 'teal', '走廊响起脚步声。H 躲藏，按住 L 屏息。');
        noise(s, 540); save(false);
      }
      holding = !!(cover && ui.keys.KeyL && !winded);
      breath = Math.max(0, Math.min(6, breath + dt * (holding ? -1 : .6)));
      if (breath <= 0) { winded = true; holding = false; noise(s, 320); }
      if (breath >= 2) winded = false;
      if (cover && !holding && (pulse -= dt) <= 0) { noise(s, 125); pulse = 1.2; }
      if (!n.event && !r.chase && ui.screen === 'playing' && !ui.modal && (elapsed += dt) >= 28) {
        n.event = 1 + Math.floor(Math.random() * 3); n.remaining = 18;
        if (n.event === 3) s.flashlight = false;
        audio.stinger(); toast(events[n.event], 'amber', '今晚的公寓不太对劲');
      }
      if (n.remaining > 0) n.remaining = Math.max(0, n.remaining - dt);
      window.GameNeighbors.tick(s, dt, toast);
      const lines = [`声响 ${Math.min(100, Math.ceil(volume / 6))} · 玻璃瓶 ${n.bottles}/9`];
      if (n.remaining) lines.push(events[n.event] + ' ' + Math.ceil(n.remaining) + 's');
      const w = r.watchers[0];
      if (w && distance(w, p) < 520) lines.push(({ investigate: '脚步朝声源靠近', search: '它在附近搜寻', patrol: '附近有脚步声', chase: '快跑！' })[w.state]);
      if (cover) lines.push(`H 离开${cover.name} · ${holding ? '屏息中' : '按住 L 屏息'} ${breath.toFixed(1)}s`);
      else {
        if (!r.chase) lines.push(n.visit.arrived ? 'N 邻居便条 · 零件 ' + s.neighbors.scraps : 'N 我的邻居们');
        if (!search && !r.chase) {
          if (peephole(s)) lines.push('按住 P 看猫眼');
          const where = fixture(s);
          if (where === 'drawer') lines.push('K ' + (r.drawerOut ? '推回抽屉' : '拉开床头柜') + (s.neighbors.photo ? ' · O 检视照片' : r.drawerOut ? ' · O 拾取照片' : ''));
          if (where === 'case') lines.push('K 床右黑盒' + (s.neighbors.photo ? ' · O 检视照片' : ''));
        }
        if (door) lines.push('G ' + (n.doors[door.key] ? '开门' : '关门') + ' · 蹲下轻推');
        else if (n.bottles) lines.push('G 向前投瓶');
        if (spot) lines.push(spot.name + ' · H 躲藏 · ' + (search ? `翻找 ${Math.ceil(search.left)}s` : n.searched[spot.key] ? '已搜过' : 'Z 搜索'));
        else if (!n.floor) lines.push('房间后角衣柜 / 1044 床边 · Z 搜索');
      }
      panel.hidden = false;
      const text = lines.join('\n');
      if (panel.textContent !== text) { panel.textContent = text; panel.dataset.alert = String(volume > 250 || r.chase); }
    }
    return { fixture, peephole, reset, tick, noise, action, canVisit: s => free(s) && !cover && !search && !r.chase, get hidden() { return !!cover; }, get holding() { return holding; } };
  }
  window.GameNight = { spots, patrol, investigate, steer, create };
})();
