(function () {
  'use strict';
  const D = window.GameData;
  function patchesCount(state) { return D.PATCHES.filter(p => state.flags[p.flag]).length; }
  function collidersFor(mapId, state) {
    if (mapId === 'indoor' && state && state.indoorId && D.INTERIORS && D.INTERIORS[state.indoorId]) return D.INTERIORS[state.indoorId].colliders || [];
    const m = D.MAPS[mapId]; return (m && m.colliders) || [];
  }
  function gateOpen(g, state) {
    if (state.gateForce && Number(state.gateForce[g.id]) > Date.now()) return true;
    if (g.openFlag) return !!state.flags[g.openFlag];
    if (g.needPatches) return patchesCount(state) >= g.needPatches;
    return false;
  }
  function hitsDoor(x, y, r, mapId, state) {
    if (mapId !== 'apartment' || !state.night) return false;
    const f = D.floorAtY(y), dx = x < 620 ? 330 : 900;
    return Math.abs(y - D.floorTop(f) - 400) < 10 + r && Math.abs(x - dx) < 30 + r && !!state.night.doors?.[f + ':' + dx];
  }
  function collidesAt(x, y, r, mapId, state) {
    const m = D.MAPS[mapId]; if (!m) return true;
    const b = m.bounds;
    if (x - r < b.x || x + r > b.x + b.w || y - r < b.y || y + r > b.y + b.h) return true;
    if (hitsDoor(x, y, r, mapId, state)) return true;
    const cs = collidersFor(mapId, state);
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.type === 'circle') { const dx = x - c.x, dy = y - c.y, rr = r + c.r; if (dx * dx + dy * dy < rr * rr) return true; }
      else if (x + r > c.x && x - r < c.x + c.w && y + r > c.y && y - r < c.y + c.h) return true;
    }
    if (m.gates) for (const g of m.gates) { if (!gateOpen(g, state) && x + r > g.x && x - r < g.x + g.w && y + r > g.y && y - r < g.y + g.h) return true; }
    return false;
  }
  function pointBlocked(x, y, mapId, state) {
    const m = D.MAPS[mapId]; if (!m) return true;
    if (hitsDoor(x, y, 0, mapId, state)) return true;
    for (const c of collidersFor(mapId, state)) {
      if (c.type === 'circle') { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy < c.r * c.r) return true; }
      else if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return true;
    }
    if (m.gates) for (const g of m.gates) { if (!gateOpen(g, state) && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return true; }
    return false;
  }
  function hasLOS(x1, y1, x2, y2, mapId, state) {
    const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy); if (dist < 1) return true;
    const steps = Math.ceil(dist / 16);
    for (let i = 1; i < steps; i++) { const t = i / steps; if (pointBlocked(x1 + dx * t, y1 + dy * t, mapId, state)) return false; }
    return true;
  }
  // 回响显形判定：3D 世界（game.js）与 2D 回退渲染（render-2d-fallback.js）共用同一份规则，
  // 避免两处各自维护（历史上 2D 版缺少等级 1.15× 射程与「招魂/课后作业」无条件显形）。
  // opts: { rangeMul 等级加成倍数(默认 1), revealAll 无条件显形(默认 false), lightOn 手电是否亮着 }
  function echoRevealed(state, e, opts) {
    const o = opts || {};
    if (state.map !== e.map || state.echoes.includes(e.id)) return false;
    const dx = e.x - state.player.x, dy = e.y - state.player.y, dist = Math.hypot(dx, dy);
    if (o.revealAll) return dist < 500;
    if (!o.lightOn) return false;
    const rangeMul = Number(o.rangeMul) || 1;
    if (dist < 135 * rangeMul) return true;
    if (dist > 330 * rangeMul) return false;
    const len = Math.hypot(state.player.dirX, state.player.dirY) || 1;
    return (dx * state.player.dirX + dy * state.player.dirY) / (dist * len) > 0.55;
  }
  window.GameWorld = Object.freeze({ patchesCount, gateOpen, collidesAt, pointBlocked, hasLOS, collidersFor, echoRevealed });
})();
