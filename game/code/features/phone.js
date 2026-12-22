/* ============================================================
   BUILD 4.5 · 智能手机：支付通余额 / 打车任务
   - 在 3D 表世界道路上真实行驶的出租车：预约时间 → 从最近车行/待命点出发 → 到约定位置接人 → 按道路网送达店铺区域
   - 车费 = 起步价 + 每米里程 × 实际道路路径长度；余额在支付通中实时显示；叫车扣款、上车前取消全额退款
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData;
  const TAXI_SPEED = 320;       // 像素/秒；0.04m/px ≈ 12.8m/s ≈ 46km/h
  const BOARD_RADIUS = 190;     // 上车点可交互半径（像素）
  const BASE_FARE = 6, PER_METER = 0.32, MIN_FARE = 10;
  const ROAD_BY_ID = {};
  (D.REAL_ROADS || []).forEach(r => { ROAD_BY_ID[r.id] = r; });
  const LANES = (D.REAL_ROADS || []).map(r => r.dir === 'h'
    ? { id: r.id, kind: 'h', c: (r.y0 + r.y1) / 2, min: r.pathX0 !== undefined ? r.pathX0 : r.x0, max: r.pathX1 !== undefined ? r.pathX1 : r.x1, name: r.name }
    : { id: r.id, kind: 'v', c: (r.x0 + r.x1) / 2, min: r.y0, max: r.y1, name: r.name });
  const LANE = {}; LANES.forEach(l => { LANE[l.id] = l; });
  const STOP_DEFS = [
    ['home', '北街 · 出租屋/派出所街口', 'north', 560, '出租屋、厉雪派出所、深空体验馆、老北街片场'],
    ['market', '商业片区 · 古玩旧货市场', 'neighborAve', 3285, '古玩旧货市场、幸福车行·汽修、同福典当行'],
    ['convenience', '商业片区 · 便利店夜宵街', 'neighborAve', 3740, '24H 便利店、老巷夜宵、新潮理发店、杂货旧货仓'],
    ['teahouse', '邻里片区 · 春水茶馆', 'neighborAve', 480, '春水茶馆、老城独栋住宅、幸福里居民楼'],
    ['clinic', '邻里片区 · 旧书店街口', 'neighborAve', 2040, '邻里社区诊所、街角旧书店、住宅 / 社区服务'],
    ['hospital', '公共文化 · 社区医院/邮局', 'cultureAve', 600, '新沪社区医院、幸福路邮局'],
    ['civic', '公共文化 · 文化中心/小剧场', 'cultureAve', 2050, '社区文化中心、新沪小剧场、益民私立学院旧址'],
    ['school', '文化片区 · 旧校舍/西环南口', 'westRing', 2700, '益民私立学院旧址、旧校舍、公共文化片区'],
    ['media', '产业片区 · 传媒大厦/事务所', 'countryAve', 1080, '星空文化传媒大厦、私家侦探事务所、改装工坊'],
    ['lab', '产业片区 · 研发楼/旧厂房', 'countryAve', 1700, '深空联合研发楼、旧厂房仓库、机修工坊'],
    ['logistics', '产业片区 · 物流仓/配电坊', 'countryAve', 2360, '物流装卸仓、配电工坊、城郊仓库'],
    ['station', '城郊 · 公交总站', 'countryAve', 2860, '城郊公交总站、城郊物流仓、郊区末班车']
  ];
  const STOPS = STOP_DEFS.map(([id, name, laneId, along, shops]) => {
    const l = LANE[laneId];
    return { id, name, lane: laneId, along, x: l.kind === 'h' ? along : l.c, y: l.kind === 'v' ? along : l.c, shops };
  });
  const STOP = {}; STOPS.forEach(s => { STOP[s.id] = s; });
  const DEPOTS = [
    { x: 560, y: 600, lane: 'north' }, { x: 2870, y: 1400, lane: 'neighborAve' }, { x: 2870, y: 2090, lane: 'cultureAve' },
    { x: 4060, y: 1400, lane: 'eastRing' }, { x: 5190, y: 1400, lane: 'countryAve' }, { x: 4060, y: 2670, lane: 'countryRing' }, { x: 5190, y: 2670, lane: 'countryAve' }
  ];
  // 道路交叉口节点（两条路的实际范围都覆盖交点才连通）
  const NODES = [];
  LANES.filter(l => l.kind === 'h').forEach(h => LANES.filter(l => l.kind === 'v').forEach(v => {
    if (v.c >= h.min && v.c <= h.max && h.c >= v.min && h.c <= v.max) NODES.push({ id: h.id + '|' + v.id, x: v.c, y: h.c, h: h.id, v: v.id });
  }));
  function nodeDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function nodesOnLane(laneId) { const l = LANE[laneId]; if (!l) return []; return l.kind === 'h' ? NODES.filter(n => n.h === laneId) : NODES.filter(n => n.v === laneId); }
  function nearestLaneAt(x, y) {
    let best = null, bd = Infinity;
    LANES.forEach(l => { if (l.kind === 'h') { const cx = Math.max(l.min, Math.min(l.max, x)); const d = Math.hypot(x - cx, y - l.c); if (d < bd) { bd = d; best = { lane: l.id, x: cx, y: l.c }; } } else { const cy = Math.max(l.min, Math.min(l.max, y)); const d = Math.hypot(x - l.c, y - cy); if (d < bd) { bd = d; best = { lane: l.id, x: l.c, y: cy }; } } });
    return best || { lane: 'north', x: 560, y: 600 };
  }
  function snapPoint(p) { if (p && p.lane && LANE[p.lane]) { const l = LANE[p.lane]; return { lane: l.id, x: l.kind === 'h' ? p.x : l.c, y: l.kind === 'v' ? p.y : l.c }; } const q = nearestLaneAt(Number(p && p.x) || 0, Number(p && p.y) || 0); return { lane: q.lane, x: q.x, y: q.y }; }
  /** 在八条道路组成的路网上规划最短折线路径（同一道路直达；跨路经交叉口 Dijkstra） */
  function buildRoute(a, b) {
    const A = snapPoint(a), B = snapPoint(b);
    if (A.lane === B.lane) return [{ x: A.x, y: A.y, lane: A.lane }, { x: B.x, y: B.y, lane: B.lane }];
    const startNodes = nodesOnLane(A.lane), endNodes = nodesOnLane(B.lane);
    if (!startNodes.length || !endNodes.length) return [{ x: A.x, y: A.y, lane: A.lane }, { x: B.x, y: B.y, lane: B.lane }];
    const dist = {}, prev = {}, visited = {}; NODES.forEach(n => { dist[n.id] = Infinity; });
    startNodes.forEach(n => { dist[n.id] = nodeDist(A, n); });
    while (true) {
      let cur = null, cd = Infinity; NODES.forEach(n => { if (!visited[n.id] && dist[n.id] < cd) { cur = n; cd = dist[n.id]; } });
      if (!cur) break; visited[cur.id] = true;
      for (const m of NODES) { if (visited[m.id] || m.id === cur.id) continue; if ((m.h === cur.h) || (m.v === cur.v)) { const nd = cd + nodeDist(cur, m); if (nd < dist[m.id]) { dist[m.id] = nd; prev[m.id] = cur.id; } } }
    }
    let bestEnd = null, bestTotal = Infinity; endNodes.forEach(n => { const t = dist[n.id] + nodeDist(n, B); if (t < bestTotal) { bestTotal = t; bestEnd = n; } });
    const chain = []; let id = bestEnd.id; let guard = 0; while (id && guard++ < 40) { const n = NODES.find(x => x.id === id); if (!n) break; chain.unshift({ x: n.x, y: n.y }); id = prev[id]; }
    const pts = [{ x: A.x, y: A.y, lane: A.lane }, ...chain, { x: B.x, y: B.y, lane: B.lane }].filter((p, i, arr) => i === 0 || Math.hypot(p.x - arr[i - 1].x, p.y - arr[i - 1].y) > .5);
    pts.forEach((p, i) => { p.lane = i === 0 ? A.lane : i === pts.length - 1 ? B.lane : p.lane; }); return pts;
  }
  function routeLength(route) { let d = 0; for (let i = 1; i < (route || []).length; i++) d += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y); return d; }
  function calcFare(meters) { return Math.max(MIN_FARE, Math.round(BASE_FARE + Math.max(0, meters) * PER_METER)); }
  function chooseDepot(pickup) {
    // 从最接近上车点的待命车行出发；若上车点就是待命点，则换下一个最近点，避免“原地瞬移接客”
    const sorted = DEPOTS.map(d => ({ ...d, dist: Math.hypot(d.x - pickup.x, d.y - pickup.y) })).sort((a, b) => a.dist - b.dist);
    return sorted[0].dist > 70 ? sorted[0] : (sorted[1] || sorted[0]);
  }
  function fmtClock(min) { const t = ((Math.floor(min) % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmtMoney(n) { return Math.floor(Number(n) || 0).toLocaleString('zh-CN'); }
  function routeHeading(route, leg) { if (!route || !route.length) return 0; const a = route[Math.max(0, Math.min(route.length - 2, leg || 0))] || route[0], b = route[Math.max(1, Math.min(route.length - 1, (leg || 0) + 1))] || route[0]; return Math.atan2(b.y - a.y, b.x - a.x); }
  function stepVehicle(o, distance) {
    const r = o.route; if (!r || r.length < 2) return true;
    let left = Math.max(0, distance), guard = 0;
    while (left > 1e-6 && o.leg < r.length - 1 && guard++ < 30) {
      const cur = r[o.leg], next = r[o.leg + 1], dx = next.x - cur.x, dy = next.y - cur.y, seg = Math.hypot(dx, dy);
      if (seg < .5) { o.leg++; continue; }
      const step = Math.min(left, seg - (o.segT || 0)); o.heading = Math.atan2(dy, dx);
      o.vehicle.x += (dx / seg) * step; o.vehicle.y += (dy / seg) * step; o.segT = (o.segT || 0) + step; left -= step;
      if (o.segT >= seg - .5) { o.segT = 0; o.leg++; }
    }
    return o.leg >= r.length - 1;
  }
  function remainingRouteMeters(o) {
    if (!o || !o.route || o.leg >= o.route.length - 1) return 0; let d = 0; const v = o.vehicle || { x: 0, y: 0 }, cur = o.route[o.leg];
    d += Math.hypot(cur.x - v.x, cur.y - v.y); for (let i = o.leg + 1; i < o.route.length - 1; i++) d += Math.hypot(o.route[i + 1].x - o.route[i].x, o.route[i + 1].y - o.route[i].y); return d;
  }

  function create(host) {
    const view = { app: 'taxi', pickupId: null, destId: null, when: 0 };
    const PHASE = { scheduled: '已预约 · 待发车', toPickup: '司机已出发 · 赶来接你', waiting: '车辆已到达 · 等候上车', riding: '行程中 · 前往目的地' };
    function state() { return host.getState(); }
    function ensureView(s) {
      if (!view.pickupId || !STOP[view.pickupId]) { let best = STOPS[0], bd = Infinity; STOPS.forEach(st => { const d = Math.hypot(st.x - s.player.x, st.y - s.player.y); if (d < bd) { bd = d; best = st; } }); view.pickupId = best.id; }
      if (!view.destId || !STOP[view.destId] || view.destId === view.pickupId) view.destId = view.pickupId === 'market' ? 'convenience' : 'market';
      view.when = Math.max(0, Math.min(90, Number(view.when) || 0));
    }
    function quote(pickupId, destId, whenMin) {
      const p = STOP[pickupId] || STOPS[0], d = STOP[destId] || STOP.market; const tripRoute = buildRoute(p, d), lenPx = routeLength(tripRoute), meters = Math.round(lenPx * .04);
      const fare = pickupId === destId ? 0 : calcFare(meters), etaReal = lenPx / TAXI_SPEED, etaMin = etaReal * 1.15, delay = Math.max(0, Number(whenMin) || 0);
      const depot = chooseDepot(p), toPickup = buildRoute(depot, p), depotLen = routeLength(toPickup), depotEtaMin = depotLen / TAXI_SPEED * 1.15;
      const pickupWaitMin = Math.max(delay, depotEtaMin);
      const s = state(), arriveMin = ((s.worldMinutes + pickupWaitMin) % 1440 + 1440) % 1440;
      return { pickupId: p.id, destId: d.id, pickup: p, dest: d, route: tripRoute, meters, fare, etaReal, etaMin, depot, depotEtaMin, pickupWaitMin, arrivalClock: fmtClock(arriveMin), exactSchedule: delay > 0 && delay >= depotEtaMin - .15, note: delay > 0 && delay >= depotEtaMin - .15 ? `预约 ${delay} 分钟后到达；司机会在车行等到时间刚好再出发，${fmtClock(arriveMin)} 准时到上车点。` : `距离较远，司机需 ${Math.ceil(depotEtaMin)} 游戏分钟赶来；最早 ${fmtClock(arriveMin)} 到达上车点。` };
    }
    function pushLedger(s, label, amount) {
      const now = fmtClock(s.worldMinutes); s.phone.ledger = (s.phone.ledger || []).slice(-29); s.phone.ledger.push({ at: now, day: s.fusion ? s.fusion.day : 1, label, amount, balance: s.career.cash });
    }
    function book() {
      const s = state(); ensureView(s); const pickup = STOP[view.pickupId], dest = STOP[view.destId], q = quote(view.pickupId, view.destId, view.when);
      if (!pickup || !dest || pickup.id === dest.id) { host.toast('请选择不同的上车点和目的地', 'amber'); return { ok: false, reason: 'same-stop' }; }
      if (s.phone.taxi && s.phone.taxi.active) { host.toast('已有一个打车订单', 'amber', '先取消当前订单或完成行程。'); return { ok: false, reason: 'busy' }; }
      if (s.career.cash < q.fare) { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast('支付通余额不足', 'red', `本次车费 ¥${q.fare}，当前现金 ¥${fmtMoney(s.career.cash)}。去试镜或经营赚取片酬后再叫车。`); return { ok: false, reason: 'cash' }; }
      const delay = Math.max(0, Number(view.when) || 0), nowMin = ((s.worldMinutes % 1440) + 1440) % 1440;
      const phase = delay > 0 && delay >= q.depotEtaMin - .15 ? 'scheduled' : 'toPickup';
      const toPickupRoute = buildRoute(q.depot, pickup);
      s.career.cash -= q.fare;
      const order = {
        active: true, orderId: 'taxi_' + Date.now(), phase, createdAt: nowMin, delayMin: delay, requestedMin: delay,
        pickupId: pickup.id, pickupName: pickup.name, destinationId: dest.id, destinationName: dest.name,
        pickup: { x: pickup.x, y: pickup.y, lane: pickup.lane }, destination: { x: dest.x, y: dest.y, lane: dest.lane }, depot: { x: q.depot.x, y: q.depot.y, lane: q.depot.lane },
        vehicle: { x: q.depot.x, y: q.depot.y, heading: routeHeading(toPickupRoute, 0) }, route: toPickupRoute, leg: 0, segT: 0,
        depotEtaMin: q.depotEtaMin, etaGameMin: q.depotEtaMin, pickupInMin: q.pickupWaitMin, fare: q.fare, meters: q.meters,
        tripRoute: q.route, tripMeters: q.meters, tripEtaMin: q.etaMin, scheduledClock: q.arrivalClock, speed: TAXI_SPEED, lastNotice: ''
      };
      s.phone.taxi = order; s.phone.lastRide = null; pushLedger(s, `打车 · ${pickup.name} → ${dest.name}`, -q.fare);
      host.save(false); host.updateHUD(true);
      if (host.toast) host.toast('打车已预约 · 已支付 ¥' + q.fare, 'teal', `${q.arrivalClock} 到「${pickup.name}」上车，前往「${dest.name}」· 约 ${q.meters} 米。`);
      host.renderModal(); return { ok: true, order, quote: q };
    }
    function cancel() {
      const s = state(), o = s.phone.taxi; if (!o || !o.active) return { ok: false };
      if (o.phase === 'riding') { host.toast('行程中不能取消', 'amber', '到达后会把你送到目的地。'); return { ok: false, reason: 'riding' }; }
      s.career.cash += o.fare || 0; pushLedger(s, '取消打车 · 全额退款', o.fare || 0); const refunded = o.fare || 0;
      s.phone.taxi = null; if (host.getRuntime()) host.getRuntime().taxi = null; host.save(false); host.updateHUD(true);
      if (host.toast) host.toast('已取消打车 · 全额退款 ¥' + refunded, 'teal', '支付通余额已恢复。'); host.renderModal(); return { ok: true, refunded };
    }
    function tryBoard(showFar) {
      const s = state(), o = s.phone.taxi; if (!o || !o.active || o.phase !== 'waiting') return false;
      if (s.map !== 'realworld') { if (showFar && host.toast) host.toast('出租车在街上等你', 'amber', '回到表世界路面后再上车。'); return false; }
      const dist = Math.hypot(s.player.x - o.pickup.x, s.player.y - o.pickup.y);
      if (dist > BOARD_RADIUS) { if (showFar && host.toast) host.toast('还没到约定的上车点', 'amber', `距「${o.pickupName}」还有 ${Math.round(dist * .04)} 米，请走到出租车旁按 E。`); return false; }
      const trip = o.tripRoute && o.tripRoute.length >= 2 ? o.tripRoute : buildRoute(o.pickup, o.destination);
      o.route = trip; o.leg = 0; o.segT = 0; o.vehicle = { x: o.pickup.x, y: o.pickup.y, heading: routeHeading(trip, 0) }; o.phase = 'riding'; o.riding = true; o.pickupInMin = 0;
      s.player.x = o.pickup.x; s.player.y = o.pickup.y; s.player.dirX = Math.cos(o.vehicle.heading); s.player.dirY = Math.sin(o.vehicle.heading); s.player.yaw = -o.vehicle.heading - Math.PI / 2; s.player.pitch = 0; s.player.moving = false; s.crouch = false;
      if (host.getRuntime()) { const rt = host.getRuntime(); rt.invulnT = 3; rt.taxi = o; rt.nearest = null; rt.prompt = null; }
      if (host.getUi().modal && host.getUi().modal.type === 'phone') host.closeModal(true);
      host.save(false); host.updateHUD(true);
      if (host.toast) host.toast('已上出租车 · 前往「' + o.destinationName + '」', 'teal', `全程约 ${o.tripMeters} 米，车费已支付 ¥${o.fare}。车辆沿道路约 ${TAXI_SPEED * .04 * 3.6 | 0} km/h 行驶，到站自动下车。`);
      return true;
    }
    function finishRide(s, o) {
      const rt = host.getRuntime(); const d = o.destination;
      s.player.x = d.x; s.player.y = d.y; s.player.dirX = Math.cos(o.vehicle.heading); s.player.dirY = Math.sin(o.vehicle.heading); s.player.yaw = -o.vehicle.heading - Math.PI / 2; s.player.pitch = 0; s.player.moving = false;
      s.phone.lastRide = { destinationName: o.destinationName, pickupName: o.pickupName, fare: o.fare, meters: o.tripMeters, at: fmtClock(s.worldMinutes) };
      const firstRide = !s.phone.taskDone; s.phone.taskDone = true;
      s.phone.taxi = null; if (rt) rt.taxi = null;
      host.save(false); host.updateHUD(true);
      if (host.toast) host.toast((firstRide ? '出行任务完成 · ' : '出租车已到达 · ') + o.destinationName, 'gold', `已送达目的地区域，车费 ¥${o.fare} 已通过支付通支付。`);
    }
    function tick(dt, time) {
      const s = state(); if (!s) return; const rt = host.getRuntime(); const o = s.phone.taxi;
      if (!o || !o.active || !o.route || !o.vehicle || !o.pickup || !o.destination) { if (rt) rt.taxi = null; return; }
      o.speed = TAXI_SPEED; if (rt) rt.taxi = o;
      const gm = Math.max(0, dt || 0) * 1.15;
      if (o.phase === 'scheduled') {
        o.pickupInMin = Math.max(0, (o.pickupInMin || 0) - gm);
        if (o.pickupInMin <= (o.depotEtaMin || 0) + 0.001) { o.phase = 'toPickup'; if (host.toast) host.toast('出租车已从车行出发', 'teal', `正赶往「${o.pickupName}」接你，预计 ${fmtClock(((s.worldMinutes + o.pickupInMin) % 1440 + 1440) % 1440)} 到达。`); host.renderModal(); }
        else { o.vehicle.x = o.depot.x; o.vehicle.y = o.depot.y; o.heading = routeHeading(o.route, 0); return; }
      }
      if (o.phase === 'toPickup') {
        o.pickupInMin = Math.max(0, (o.pickupInMin || 0) - gm);
        const done = stepVehicle(o, TAXI_SPEED * Math.max(0, dt || 0));
        if (done) { o.phase = 'waiting'; o.vehicle.x = o.pickup.x; o.vehicle.y = o.pickup.y; o.pickupInMin = 0; if (host.toast) host.toast('出租车已到达约定上车点', 'gold', `已到「${o.pickupName}」等你——走到出租车旁按 E（或在手机里点上车）。`); host.audio && host.audio.ui && host.audio.ui('chime'); host.renderModal(); host.updateHUD(true); host.save(false); }
      } else if (o.phase === 'riding') {
        const done = stepVehicle(o, TAXI_SPEED * Math.max(0, dt || 0));
        s.player.x = o.vehicle.x; s.player.y = o.vehicle.y; s.player.dirX = Math.cos(o.vehicle.heading); s.player.dirY = Math.sin(o.vehicle.heading); s.player.yaw = -o.vehicle.heading - Math.PI / 2; s.player.moving = false;
        if (done) finishRide(s, o);
      }
    }
    function open() { const s = state(); ensureView(s); host.openModal({ type: 'phone', app: view.app }); }
    function updateHUD(s) {
      const o = s && s.phone && s.phone.taxi, badge = document.getElementById('phoneBadge'), hud = document.getElementById('taxiHud');
      if (badge) { badge.textContent = o && o.active ? (o.phase === 'waiting' ? '到' : o.phase === 'riding' ? '行' : '约') : ''; badge.classList.toggle('hidden', !(o && o.active)); }
      const riding = !!(o && o.active && o.phase === 'riding');
      const stage = document.getElementById('stage'); if (stage) stage.classList.toggle('taxi-riding', riding);
      if (hud) {
        hud.classList.toggle('hidden', !riding); if (riding) {
          const remainM = Math.max(0, remainingRouteMeters(o) * .04), etaMin = remainingRouteMeters(o) / TAXI_SPEED * 1.15;
          const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
          set('taxiHudSpeed', String(Math.round(TAXI_SPEED * .04 * 3.6))); set('taxiHudDest', o.destinationName); set('taxiHudRemain', Math.round(remainM) + ' m'); set('taxiHudEta', Math.max(1, Math.ceil(etaMin)) + ' 分钟'); set('taxiHudFare', '¥' + o.fare); set('taxiHudFrom', o.pickupName);
        }
      }
    }
    function pickupPrompt() { const s = state(), o = s.phone.taxi; if (!o || !o.active || o.phase !== 'waiting' || s.map !== 'realworld') return ''; const d = Math.hypot(s.player.x - o.pickup.x, s.player.y - o.pickup.y); return d <= BOARD_RADIUS ? '按 E 上出租车 · 前往 ' + o.destinationName : ''; }
    function target() { const s = state(), o = s.phone.taxi; if (!o || !o.active) return ''; if (o.phase === 'riding') return '前往 ' + o.destinationName; if (o.phase === 'waiting') return '出租车在「' + o.pickupName + '」等候 · 按 E 上车'; if (o.phase === 'scheduled') return '出租车已预约 · 将在 ' + o.scheduledClock + ' 到达「' + o.pickupName + '」'; return '出租车正赶来「' + o.pickupName + '」'; }

    function taxiAppHTML() {
      const s = state(), cash = Math.floor(s.career.cash || 0), o = s.phone.taxi;
      let body = '';
      const task = `<div class="phone-task"><span>出行任务 · 打车前往任意店铺区域</span><b class="${s.phone.taskDone ? 'done' : ''}">${s.phone.taskDone ? '已完成' : '进行中'}</b></div>`;
      if (o && o.active) {
        const phaseText = PHASE[o.phase] || o.phase, remainingMin = Math.max(0, o.pickupInMin || 0), distPx = Math.hypot(s.player.x - o.pickup.x, s.player.y - o.pickup.y), near = o.phase === 'waiting' && s.map === 'realworld' && distPx <= BOARD_RADIUS;
        const expected = fmtClock(((s.worldMinutes + remainingMin) % 1440 + 1440) % 1440);
        let status = '';
        if (o.phase === 'scheduled') status = `司机在待命车行等候，预计 ${Math.max(0, Math.ceil(remainingMin - (o.depotEtaMin || 0)))} 游戏分钟后出发；${o.scheduledClock} 到上车点。`;
        else if (o.phase === 'toPickup') status = `司机已出发，距上车点约 ${Math.round(remainingRouteMeters(o) * .04)} 米，预计 ${expected} 到达。`;
        else if (o.phase === 'waiting') status = s.map === 'realworld' ? `出租车已停在「${o.pickupName}」等你，距你约 ${Math.round(distPx * .04)} 米。` : '出租车已在表世界约定地点等你；请先回到表世界路面。';
        else if (o.phase === 'riding') status = `车辆正沿道路前往「${o.destinationName}」，剩余约 ${Math.round(remainingRouteMeters(o) * .04)} 米，到站自动下车。`;
        body = `${task}<div class="phone-order-head"><h3>我的打车订单</h3><span class="phone-phase ${o.phase}">${esc(phaseText)}</span></div>
          <div class="phone-ticket"><div class="phone-ticket-row"><span>上车点</span><b>${esc(o.pickupName)}</b></div><div class="phone-ticket-row"><span>目的地</span><b>${esc(o.destinationName)}</b></div><div class="phone-ticket-grid"><div><small>约定到达</small><b>${esc(o.scheduledClock || expected)}</b></div><div><small>车费（已支付）</small><b>¥${o.fare}</b></div><div><small>道路里程</small><b>${o.meters} m</b></div></div></div>
          <p class="phone-note">${esc(status)}</p>
          <div class="phone-actions">${o.phase !== 'riding' ? `<button class="phone-btn ghost" data-action="phone" data-op="cancel">取消订单 · 全额退款 ¥${o.fare}</button>` : ''}${o.phase === 'waiting' ? `<button class="phone-btn primary" data-action="phone" data-op="board" ${near ? '' : 'disabled'}>${near ? '上出租车（E）' : '走到出租车旁上车'}</button>` : ''}${o.phase === 'riding' ? '<span class="phone-riding-pill">行程中 · 到达后自动下车</span>' : ''}</div>
          <div class="phone-payline">支付通余额 <b>¥${fmtMoney(cash)}</b></div>`;
      } else {
        ensureView(s);
        const q = quote(view.pickupId, view.destId, view.when), same = view.pickupId === view.destId, enough = cash >= q.fare, etaReal = Math.ceil(q.etaMin), whenOpts = [[0, '现在（立即叫车）'], [5, '5 分钟后'], [10, '10 分钟后'], [15, '15 分钟后'], [30, '30 分钟后'], [45, '45 分钟后'], [60, '60 分钟后']];
        const last = s.phone.lastRide ? `<p class="phone-last">上次行程：${esc(s.phone.lastRide.pickupName)} → ${esc(s.phone.lastRide.destinationName)} · ${s.phone.lastRide.meters} m · ¥${s.phone.lastRide.fare}</p>` : '';
        body = `${task}<div class="phone-app-head"><h3>打车 · 预约一辆出租车</h3><span class="phone-app-tag">真实道路行驶</span></div>
          <label class="phone-field"><span>约定上车位置</span><select id="phoneTaxiPickup">${STOPS.map(st => `<option value="${st.id}" ${st.id === view.pickupId ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select></label>
          <label class="phone-field"><span>目的地区域 / 店铺</span><select id="phoneTaxiDest">${STOPS.map(st => `<option value="${st.id}" ${st.id === view.destId ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select></label>
          <div class="phone-dest-hint">${esc(q.dest.shops)}</div>
          <label class="phone-field"><span>约定打车时间（游戏时钟）</span><select id="phoneTaxiWhen">${whenOpts.map(([v, t]) => `<option value="${v}" ${Number(view.when) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <div class="phone-quote ${same ? 'warn' : ''}"><div class="phone-quote-main"><span>预估车费</span><b>¥${q.fare}</b></div><div class="phone-quote-sub">${same ? '上车点和目的地相同，请更换目的地区域。' : `道路里程 ${q.meters} 米 · 起步 ¥${BASE_FARE} + ¥${PER_METER.toFixed(2)}/米（越远越贵）· 车程约 ${etaReal} 游戏分钟`}</div><div class="phone-quote-note">${same ? '' : esc(q.note)}</div></div>
          <div class="phone-payline">支付通余额 <b>¥${fmtMoney(cash)}</b>${enough ? '' : '<em>余额不足</em>'}</div>
          <button class="phone-btn primary wide" data-action="phone" data-op="book" ${same || !enough ? 'disabled' : ''}>确认叫车 · 支付 ¥${q.fare}</button>
          <div class="phone-quickrow"><button class="phone-btn ghost small" data-action="phone" data-op="nearest">上车点定位到我的位置</button><span class="phone-tip">叫车成功会立即从支付通扣款；上车前可全额取消退款。</span></div>${last}`;
      }
      return body;
    }
    function payAppHTML() {
      const s = state(), cash = Math.floor(s.career.cash || 0), ledger = (s.phone.ledger || []).slice().reverse();
      return `<div class="phone-app-head"><h3>支付通</h3><span class="phone-app-tag">余额实时同步</span></div>
        <div class="phone-balance-card"><small>可用现金余额</small><div class="phone-balance">¥${fmtMoney(cash)}</div><div class="phone-balance-sub">与游戏现金钱包同步 · 可用于打车、购物、置业、车辆与公司经营</div></div>
        <div class="phone-pay-extra"><span>香火 <b>${s.currency}</b></span><span>待分配属性点 <b>${s.progress.attrPoints || 0}</b></span></div>
        <h4 class="phone-list-head">支付通账单</h4><div class="phone-ledger">${ledger.length ? ledger.slice(0, 9).map(t => `<div class="phone-ledger-row"><div><b>${esc(t.label)}</b><small>${esc(t.at || '')}${t.day ? ' · 第 ' + t.day + ' 日' : ''}</small></div><span class="${t.amount < 0 ? 'minus' : 'plus'}">${t.amount < 0 ? '-' : '+'}¥${Math.abs(t.amount)}</span><em>余额 ¥${fmtMoney(t.balance)}</em></div>`).join('') : '<p class="phone-empty">暂无支付记录。叫一辆出租车后，这里会显示扣款、退款与余额。</p>'}</div>`;
    }
    function html(m) {
      const s = state(); ensureView(s);
      if (m && m.app) view.app = m.app === 'pay' ? 'pay' : 'taxi';
      if (!m || !m.app) { const o = s.phone.taxi; if (o && o.active) view.app = 'taxi'; }
      const app = view.app === 'pay' ? 'pay' : 'taxi', cash = Math.floor(s.career.cash || 0), o = s.phone.taxi;
      return `<div class="phone-shell ${app}"><div class="phone-notch"></div>
        <div class="phone-status"><span>${fmtClock(s.worldMinutes)}</span><span>${o && o.active ? '打车 · ' + (PHASE[o.phase] || '') : app === 'pay' ? '支付通' : '信号满格 · 5G'}</span><span>▮▮▮▮</span></div>
        <div class="phone-screen">${app === 'pay' ? payAppHTML() : taxiAppHTML()}</div>
        <div class="phone-tabbar"><button class="phone-tab ${app === 'taxi' ? 'active' : ''}" data-action="phone" data-op="app" data-app="taxi"><span>🚕</span>打车</button><button class="phone-tab ${app === 'pay' ? 'active' : ''}" data-action="phone" data-op="app" data-app="pay"><span>💳</span>支付通</button><button class="phone-tab phone-home-tab" data-action="phone" data-op="close"><span>⌂</span>收起</button></div></div>`;
    }
    function handleAction(btn, m) {
      const op = btn.dataset.op || '', s = state(); ensureView(s);
      if (op === 'close') { host.closeModal(); return; }
      if (op === 'app') { view.app = btn.dataset.app === 'pay' ? 'pay' : 'taxi'; if (m) m.app = view.app; host.renderModal(); return; }
      if (op === 'nearest') { let best = STOPS[0], bd = Infinity; STOPS.forEach(st => { const d = Math.hypot(st.x - s.player.x, st.y - s.player.y); if (d < bd) { bd = d; best = st; } }); view.pickupId = best.id; if (view.destId === best.id) view.destId = best.id === 'market' ? 'convenience' : 'market'; host.renderModal(); return; }
      if (op === 'book') { book(); return; }
      if (op === 'cancel') { cancel(); return; }
      if (op === 'board') { tryBoard(true); return; }
    }
    function handleChange(e) {
      const ui = host.getUi(); if (!ui || !ui.modal || ui.modal.type !== 'phone') return; const id = e.target && e.target.id; if (!id || !/^phoneTaxi/.test(id)) return;
      if (id === 'phoneTaxiPickup') { view.pickupId = e.target.value; if (view.destId === view.pickupId) view.destId = view.pickupId === 'market' ? 'convenience' : 'market'; }
      else if (id === 'phoneTaxiDest') view.destId = e.target.value;
      else if (id === 'phoneTaxiWhen') view.when = Number(e.target.value) || 0;
      host.renderModal();
    }
    return { html, handleAction, handleChange, tick, tryBoard, pickupPrompt, target, isRiding: () => { const o = state() && state().phone.taxi; return !!(o && o.active && o.phase === 'riding'); }, updateHUD, open, quote, book, cancel, ensureView, view, stops: STOPS, phaseText: PHASE };
  }
  window.GamePhone = { create, STOPS, TAXI_SPEED, BOARD_RADIUS, BASE_FARE, PER_METER, buildRoute, routeLength, calcFare, LANES };
})();
