/* ============================================================
   BUILD 4.5 · 智能手机：支付通余额 / 打车任务
   - 在 3D 表世界道路上真实行驶的出租车：预约时间 → 从最近车行/待命点出发 → 到约定位置接人 → 按道路网送达店铺区域
   - 车费 = 起步价 + 每米里程 × 实际道路路径长度；余额在支付通中实时显示；叫车扣款、上车前取消全额退款
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：386 行 · 分区 0 · 小节 0 · 函数 16
   ── 函数 ──────────────────────────────────────────────────────
   nodeDist 62 · nodesOnLane 63 · nearestLaneAt 64 · snapPoint 69 · buildRoute 71 · routeLength 88 · calcFare 89
   chooseDepot 90 · fmtClock 95 · esc 96 · fmtMoney 97 · routeHeading 98 · stepVehicle 99
   remainingRouteMeters 118 · create 123 · window.GamePhone 384
   <<CODE-MAP */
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
  const STOP_AREA = { home: 'oldcore', market: 'commercial', convenience: 'commercial', teahouse: 'residential', clinic: 'residential', hospital: 'public', civic: 'public', school: 'public', media: 'industry', lab: 'industry', logistics: 'industry', station: 'industry' };
  const AREA_ORDER = ['oldcore', 'residential', 'commercial', 'public', 'industry'];
  const AREA_SHORT = { oldcore: '老城核心', residential: '住宅邻里', commercial: '商业服务', public: '公共文化', industry: '产业城郊' };
  const STOP_ALIASES = {
    home: '出租屋 回家 派出所 警局 北街 深空科技体验馆 片场 老城 商业街', market: '古玩 旧货市场 市场 古董 购物 车行 汽修 典当 当铺', convenience: '便利店 超市 夜宵 宵夜 吃饭 理发 杂货 购物',
    teahouse: '茶馆 喝茶 茶楼 老宅 居民楼 住宅', clinic: '诊所 看病 医院门诊 旧书店 书店 买书', hospital: '医院 看病 挂号 邮政 邮局 寄信', civic: '文化中心 小剧场 剧场 演出 学校 学院',
    school: '学校 学院 旧校舍 旧址 私立学院 教室', media: '传媒 事务所 侦探 改装 工坊', lab: '研发楼 研发 实验室 旧厂房 工厂 机修', logistics: '物流 仓库 装卸 配电 电工', station: '公交 总站 车站 汽车站 郊区 城郊'
  };
  STOPS.forEach(st => { st.area = STOP_AREA[st.id] || 'oldcore'; });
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
  function stepVehicle(o, distance, people) {
    const r = o.route; if (!r || r.length < 2) return true;
    let left = Math.max(0, distance), guard = 0;
    while (left > 1e-6 && o.leg < r.length - 1 && guard++ < 30) {
      const cur = r[o.leg], next = r[o.leg + 1], dx = next.x - cur.x, dy = next.y - cur.y, seg = Math.hypot(dx, dy);
      if (seg < .5) { o.leg++; continue; }
      let step = Math.min(left, seg - (o.segT || 0));
      o.vehicle.heading = o.heading = Math.atan2(dy, dx);
      for (const p of people) {
        const x=p.x-o.vehicle.x, y=p.y-o.vehicle.y;
        const ahead=(x*dx+y*dy)/seg;
        if (ahead>0 && Math.abs(x*dy-y*dx)/seg<39) step=Math.min(step,Math.max(0,ahead-73));
      }
      if (step<=0) { o.speed=0; return false; }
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
    const view = { app: 'nav', pickupId: null, destId: null, when: 0, step: 'explore', area: null, mode: 'taxi', search: '' };
    const PHASE = { scheduled: '已预约 · 待发车', toPickup: '司机已出发 · 赶来接你', waiting: '车辆已到达 · 等候上车', riding: '行程中 · 前往目的地' };
    function state() { return host.getState(); }
    function ensureView(s) {
      if (!view.pickupId || !STOP[view.pickupId]) { let best = STOPS[0], bd = Infinity; STOPS.forEach(st => { const d = Math.hypot(st.x - s.player.x, st.y - s.player.y); if (d < bd) { bd = d; best = st; } }); view.pickupId = best.id; }
      if (!view.destId || !STOP[view.destId]) view.destId = view.pickupId === 'market' ? 'convenience' : 'market';
      if (!view.area || !AREA_ORDER.includes(view.area)) view.area = STOP[view.destId].area;
      if (view.mode !== 'drive' && view.mode !== 'walk' && view.mode !== 'taxi') view.mode = 'taxi';
      if (view.step !== 'book' && view.step !== 'explore') view.step = 'explore';
      view.search = String(view.search || '');
      view.when = Math.max(0, Math.min(90, Number(view.when) || 0));
    }
    function nearestStop(s) { let best = STOPS[0], bd = Infinity; STOPS.forEach(st => { const d = Math.hypot(st.x - s.player.x, st.y - s.player.y); if (d < bd) { bd = d; best = st; } }); return best; }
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
      const dyn=window.Game3D?.getRealDynamics?.() || {};
      const people=(dyn.peds || []).concat(dyn.npcs || []);
      if (s.map==='realworld' && o.phase!=='riding') people.push(s.player);
      o.speed = TAXI_SPEED; if (rt) rt.taxi = o;
      const gm = Math.max(0, dt || 0) * 1.15;
      if (o.phase === 'scheduled') {
        o.pickupInMin = Math.max(0, (o.pickupInMin || 0) - gm);
        if (o.pickupInMin <= (o.depotEtaMin || 0) + 0.001) { o.phase = 'toPickup'; if (host.toast) host.toast('出租车已从车行出发', 'teal', `正赶往「${o.pickupName}」接你，预计 ${fmtClock(((s.worldMinutes + o.pickupInMin) % 1440 + 1440) % 1440)} 到达。`); host.renderModal(); }
        else { o.vehicle.x = o.depot.x; o.vehicle.y = o.depot.y; o.heading = routeHeading(o.route, 0); return; }
      }
      if (o.phase === 'toPickup') {
        o.pickupInMin = Math.max(0, (o.pickupInMin || 0) - gm);
        const done = stepVehicle(o, TAXI_SPEED * Math.max(0, dt || 0), people);
        if (done) { o.phase = 'waiting'; o.vehicle.x = o.pickup.x; o.vehicle.y = o.pickup.y; o.pickupInMin = 0; if (host.toast) host.toast('出租车已到达约定上车点', 'gold', `已到「${o.pickupName}」等你——走到出租车旁按 E（或在手机里点上车）。`); host.audio && host.audio.ui && host.audio.ui('chime'); host.renderModal(); host.updateHUD(true); host.save(false); }
      } else if (o.phase === 'riding') {
        const done = stepVehicle(o, TAXI_SPEED * Math.max(0, dt || 0), people);
        s.player.x = o.vehicle.x; s.player.y = o.vehicle.y; s.player.dirX = Math.cos(o.vehicle.heading); s.player.dirY = Math.sin(o.vehicle.heading); s.player.yaw = -o.vehicle.heading - Math.PI / 2; s.player.moving = false;
        if (done) finishRide(s, o);
      }
    }
    function open(taxi=false) { const s = state(); ensureView(s);
      if (taxi) {
        Object.assign(view,{app:'nav',mode:'taxi',step:'book',search:'',when:0,pickupId:nearestStop(s).id});
        if (view.destId===view.pickupId) view.destId=view.pickupId==='market'?'convenience':'market';
        view.area=STOP[view.destId].area;
      }
      host.openModal({ type: 'phone', app: view.app }); }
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

    // ============ 畅通导航：搜索 / 区域地图 / 路线 / 打车入口 ============
    function searchStops(query) {
      const q = String(query || '').trim().toLowerCase(), terms = q.split(/\s+/).filter(Boolean);
      let list = STOPS.map(st => { const hay = (st.name + ' ' + st.shops + ' ' + (STOP_ALIASES[st.id] || '') + ' ' + (AREA_SHORT[st.area] || '')).toLowerCase(); let score = 0; if (q && hay.includes(q)) score += 10; terms.forEach(t => { if (hay.includes(t)) score += 3; if (st.name.toLowerCase().includes(t)) score += 4; }); return { st, score }; });
      if (q) list = list.filter(x => x.score > 0).sort((a, b) => b.score - a.score); else list = list.filter(x => ['market', 'hospital', 'civic', 'lab', 'home', 'station'].includes(x.st.id)).map((x, i) => ({ st: x.st, score: 10 - i }));
      return list.slice(0, 7).map(x => x.st);
    }
    function suggestHTML(query) {
      const q = String(query || '').trim(); if (!q) return '';
      const found = searchStops(q); if (!found.length) return `<div class="nav-no-result">没有找到“${esc(q)}”<small>试试：医院、市场、书店、小剧场、研发楼、车站、便利店、出租屋</small></div>`;
      return found.map(st => `<button class="nav-suggest" data-action="phone" data-op="nav-dest" data-id="${st.id}"><b>${esc(st.name)}</b><span>${esc(st.shops)}</span><em>${esc(AREA_SHORT[st.area] || '')}</em></button>`).join('');
    }
    function mapPoint(x, y) { return [(10 + x * 0.095).toFixed(1), (14 + y * 0.094).toFixed(1)]; }
    function navMapSVG(s, q) {
      const districts = (D.DISTRICTS || []), lines = LANES.map(l => {
        const [x1, y1] = l.kind === 'h' ? mapPoint(l.min, l.c) : mapPoint(l.c, l.min), [x2, y2] = l.kind === 'h' ? mapPoint(l.max, l.c) : mapPoint(l.c, l.max);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="nav-road"/>`;
      }).join('');
      const dBlocks = districts.map(d => {
        const [x1, y1] = mapPoint(d.x, d.y), [x2, y2] = mapPoint(d.x + d.w, d.y + d.h), w = (x2 - x1), h = (y2 - y1), active = view.area === d.id;
        return `<g class="nav-district ${active ? 'active' : ''}" data-action="phone" data-op="nav-area" data-area="${d.id}"><rect x="${x1}" y="${y1}" width="${w}" height="${h}" rx="5" fill="${d.color}" fill-opacity="${active ? '.5' : '.28'}" stroke="${active ? '#ffe0a0' : 'rgba(235,210,170,.42)'}" stroke-width="${active ? 1.8 : 1}"/><text x="${(+x1 + +w / 2).toFixed(1)}" y="${(+y1 + +h / 2 + 4).toFixed(1)}" text-anchor="middle" class="nav-district-name">${esc(AREA_SHORT[d.id] || d.name)}</text></g>`;
      }).join('');
      const routePts = (q && q.route || []).map(p => mapPoint(p.x, p.y));
      const routeLine = routePts.length >= 2 ? `<polyline points="${routePts.map(p => p.join(',')).join(' ')}" class="nav-route-line"/><polyline points="${routePts.map(p => p.join(',')).join(' ')}" class="nav-route-dash"/>` : '';
      const stopDots = STOPS.map(st => { const [cx, cy] = mapPoint(st.x, st.y), on = st.id === view.destId, org = st.id === view.pickupId; return `<g class="nav-map-stop ${on ? 'dest' : ''} ${org ? 'origin' : ''}" data-action="phone" data-op="nav-dest" data-id="${st.id}"><circle cx="${cx}" cy="${cy}" r="${on || org ? 4.3 : 2.7}" fill="${on ? '#ffd27a' : org ? '#8fe3c8' : 'rgba(250,241,218,.72)'}" stroke="#1a1614" stroke-width="1"/><title>${esc(st.name)}</title></g>`; }).join('');
      const [ox, oy] = q ? mapPoint(q.pickup.x, q.pickup.y) : ['0', '0'], [dx, dy] = q ? mapPoint(q.dest.x, q.dest.y) : ['0', '0'];
      const markers = q ? `<circle cx="${ox}" cy="${oy}" r="5.5" fill="none" stroke="#8fe3c8" stroke-width="2"/><circle cx="${dx}" cy="${dy}" r="5.5" fill="none" stroke="#ffd27a" stroke-width="2"/><circle cx="${dx}" cy="${dy}" r="2" fill="#ffd27a"/>` : '';
      return `<svg class="nav-map" viewBox="0 0 600 315" role="img" aria-label="五片区导航地图：可点击区域或站点选择目的地"><defs><filter id="navGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect x="0" y="0" width="600" height="315" rx="12" fill="#121922"/>${dBlocks}${lines}${routeLine}${stopDots}${markers}</svg>`;
    }
    function routeSummary(q) {
      const driveMin = Math.max(1, Math.ceil(q.meters / 0.35 / 20)), walkMin = Math.max(1, Math.ceil(q.meters / 1.35));
      return { taxi: Math.max(1, Math.ceil(q.etaMin)) + ' 游戏分钟', drive: '约 ' + driveMin + ' 分钟 · 路况畅通', walk: '步行约 ' + walkMin + ' 分钟' };
    }
    function navExploreHTML(s, cash, task) {
      const q = quote(view.pickupId, view.destId, view.when), same = view.pickupId === view.destId, mode = view.mode, sums = routeSummary(q);
      const areaStops = STOPS.filter(st => st.area === view.area), areaDist = (D.DISTRICTS || []).find(d => d.id === view.area) || {};
      const quick = '<div class="nav-hot"><span>热门目的地</span><button data-action="phone" data-op="nav-dest" data-id="market">古玩市场</button><button data-action="phone" data-op="nav-dest" data-id="hospital">社区医院</button><button data-action="phone" data-op="nav-dest" data-id="civic">小剧场</button><button data-action="phone" data-op="nav-dest" data-id="lab">研发楼</button></div>';
      const areaCard = `<div class="nav-area-card"><div><b>${esc(AREA_SHORT[view.area] || '')}片区</b><small>${esc(areaDist.desc || '点击地图上的区域切换')}</small></div><div class="nav-area-stops">${areaStops.map(st => `<button class="nav-area-stop ${st.id === view.destId ? 'active' : ''}" data-action="phone" data-op="nav-dest" data-id="${st.id}">${esc(st.name.split(' · ').pop())}</button>`).join('')}</div></div>`;
      const modeBar = `<div class="nav-modebar"><button class="nav-mode ${mode === 'drive' ? 'active' : ''}" data-action="phone" data-op="nav-mode" data-mode="drive"><span>🚗</span>驾车<small>${sums.drive.split(' · ')[0]}</small></button><button class="nav-mode ${mode === 'taxi' ? 'active' : ''}" data-action="phone" data-op="nav-mode" data-mode="taxi"><span>🚕</span>打车<small>¥${q.fare}</small></button><button class="nav-mode ${mode === 'walk' ? 'active' : ''}" data-action="phone" data-op="nav-mode" data-mode="walk"><span>🚶</span>步行<small>${sums.walk.replace('步行', '')}</small></button></div>`;
      let detail = '';
      if (mode === 'taxi') {
        detail = `<div class="nav-route-card taxi"><div class="nav-route-head"><b>打车去 ${esc(q.dest.name)}</b><span>${same ? '请更换目的地' : sums.taxi}</span></div><p>${esc(q.dest.shops)}</p><div class="nav-fareline"><span>道路里程 <b>${q.meters} m</b></span><span>预估车费 <b>¥${q.fare}</b></span><span>最早到达 <b>${q.arrivalClock}</b></span></div><div class="nav-route-btns"><button class="phone-btn primary wide" data-action="phone" data-op="nav-book-open" ${same ? 'disabled' : ''}>🚕 打车前往 · 预约上车时间</button></div></div>`;
      } else if (mode === 'drive') {
        detail = `<div class="nav-route-card"><div class="nav-route-head"><b>驾车前往 ${esc(q.dest.name)}</b><span>${sums.drive}</span></div><p>${esc(q.dest.shops)}</p><div class="nav-fareline"><span>推荐路线 <b>沿主路 ${q.meters} m</b></span><span>路口 <b>${Math.max(0, q.route.length - 2)} 个</b></span><span>预估 <b>${q.etaMin.toFixed(1)} 分钟</b></span></div><div class="nav-route-btns"><button class="phone-btn ghost" data-action="phone" data-op="nav-mode" data-mode="taxi">改叫出租车 · ¥${q.fare}</button></div></div>`;
      } else {
        detail = `<div class="nav-route-card"><div class="nav-route-head"><b>步行前往 ${esc(q.dest.name)}</b><span>${sums.walk}</span></div><p>${esc(q.dest.shops)}</p><div class="nav-fareline"><span>道路里程 <b>${q.meters} m</b></span><span>预计 <b>${sums.walk.replace('步行约 ', '')}</b></span></div><div class="nav-route-btns"><button class="phone-btn ghost" data-action="phone" data-op="nav-mode" data-mode="taxi">不想走？叫车 · ¥${q.fare}</button></div></div>`;
      }
      return `${task}<div class="nav-head"><div class="nav-title"><span>畅通导航</span><em>高德风格 · 实时路况</em></div><button class="nav-mypos" data-action="phone" data-op="nearest" title="把出发点定位到离我最近的路口">◎ 我的位置</button></div>
        <div class="nav-search"><span>🔍</span><input id="phoneNavSearch" autocomplete="off" placeholder="搜索地点、店铺或区域名，如：医院 / 古玩市场 / 研发楼" value="${esc(view.search)}"><button data-action="phone" data-op="nav-search-clear" aria-label="清空搜索">×</button></div>
        <div id="navSuggest" class="nav-suggest-box ${view.search ? '' : 'hidden'}">${suggestHTML(view.search)}</div>
        ${navMapSVG(s, q)}
        <div class="nav-map-legend"><span><i class="origin"></i>起点 ${esc(q.pickup.name.split(' · ').pop())}</span><span><i class="dest"></i>终点 ${esc(q.dest.name.split(' · ').pop())}</span><em>点地图区域切换</em></div>
        ${areaCard}${modeBar}${detail}
        <div class="nav-origin-row"><span>出发点：<b>${esc(q.pickup.name)}</b></span><button class="phone-btn ghost small" data-action="phone" data-op="nav-book-open" ${same ? 'disabled' : ''}>打车/改上车点</button></div>
        ${quick}`;
    }

    function navBookHTML(s, cash, task) {
      ensureView(s);
      const q = quote(view.pickupId, view.destId, view.when), same = view.pickupId === view.destId, enough = cash >= q.fare, whenOpts = [[0, '现在（立即叫车）'], [5, '5 分钟后'], [10, '10 分钟后'], [15, '15 分钟后'], [30, '30 分钟后'], [45, '45 分钟后'], [60, '60 分钟后']];
      return `${task}<div class="nav-book-head"><button class="phone-btn ghost small" data-action="phone" data-op="nav-back">← 返回导航</button><h3>打车 · 确认上车信息</h3></div>
        <div class="nav-book-dest"><small>从畅通导航选择的目的地</small><b>${esc(q.dest.name)}</b><span>${esc(q.dest.shops)}</span></div>
        <label class="phone-field"><span>约定上车位置</span><select id="phoneTaxiPickup">${STOPS.map(st => `<option value="${st.id}" ${st.id === view.pickupId ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select></label>
        <label class="phone-field"><span>目的地区域 / 店铺</span><select id="phoneTaxiDest">${STOPS.map(st => `<option value="${st.id}" ${st.id === view.destId ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select></label>
        <label class="phone-field"><span>约定打车时间（游戏时钟）</span><select id="phoneTaxiWhen">${whenOpts.map(([v, t]) => `<option value="${v}" ${Number(view.when) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="phone-quote ${same ? 'warn' : ''}"><div class="phone-quote-main"><span>预估车费</span><b>¥${q.fare}</b></div><div class="phone-quote-sub">${same ? '上车点和目的地相同，请更换目的地区域。' : `道路里程 ${q.meters} 米 · 起步 ¥${BASE_FARE} + ¥${PER_METER.toFixed(2)}/米（越远越贵）· 车程约 ${Math.ceil(q.etaMin)} 游戏分钟`}</div><div class="phone-quote-note">${same ? '' : esc(q.note)}</div></div>
        <div class="phone-payline">支付通余额 <b>¥${fmtMoney(cash)}</b>${enough ? '' : '<em>余额不足</em>'}</div>
        <button class="phone-btn primary wide" data-action="phone" data-op="book" ${same || !enough ? 'disabled' : ''}>确认叫车 · 支付 ¥${q.fare}</button>
        <div class="phone-quickrow"><button class="phone-btn ghost small" data-action="phone" data-op="nearest">上车点定位到我的位置</button><span class="phone-tip">叫车成功会立即从支付通扣款；上车前可全额取消退款。</span></div>`;
    }

    function taxiAppHTML() {
      const s = state(), cash = Math.floor(s.career.cash || 0), o = s.phone.taxi;
      const task = `<div class="phone-task"><span>出行任务 · 打车前往任意店铺区域</span><b class="${s.phone.taskDone ? 'done' : ''}">${s.phone.taskDone ? '已完成' : '进行中'}</b></div>`;
      ensureView(s);
      if (o && o.active) {
        const phaseText = PHASE[o.phase] || o.phase, remainingMin = Math.max(0, o.pickupInMin || 0), distPx = Math.hypot(s.player.x - o.pickup.x, s.player.y - o.pickup.y), near = o.phase === 'waiting' && s.map === 'realworld' && distPx <= BOARD_RADIUS;
        const expected = fmtClock(((s.worldMinutes + remainingMin) % 1440 + 1440) % 1440);
        let status = '';
        if (o.phase === 'scheduled') status = `司机在待命车行等候，预计 ${Math.max(0, Math.ceil(remainingMin - (o.depotEtaMin || 0)))} 游戏分钟后出发；${o.scheduledClock} 到上车点。`;
        else if (o.phase === 'toPickup') status = `司机已出发，距上车点约 ${Math.round(remainingRouteMeters(o) * .04)} 米，预计 ${expected} 到达。`;
        else if (o.phase === 'waiting') status = s.map === 'realworld' ? `出租车已停在「${o.pickupName}」等你，距你约 ${Math.round(distPx * .04)} 米。` : '出租车已在表世界约定地点等你；请先回到表世界路面。';
        else if (o.phase === 'riding') status = `车辆正沿道路前往「${o.destinationName}」，剩余约 ${Math.round(remainingRouteMeters(o) * .04)} 米，到站自动下车。`;
        return `${task}<div class="phone-order-head"><h3>畅通导航 · 我的打车订单</h3><span class="phone-phase ${o.phase}">${esc(phaseText)}</span></div>
          <div class="phone-ticket"><div class="phone-ticket-row"><span>上车点</span><b>${esc(o.pickupName)}</b></div><div class="phone-ticket-row"><span>目的地</span><b>${esc(o.destinationName)}</b></div><div class="phone-ticket-grid"><div><small>约定到达</small><b>${esc(o.scheduledClock || expected)}</b></div><div><small>车费（已支付）</small><b>¥${o.fare}</b></div><div><small>道路里程</small><b>${o.meters} m</b></div></div></div>
          <p class="phone-note">${esc(status)}</p>
          <div class="phone-actions">${o.phase !== 'riding' ? `<button class="phone-btn ghost" data-action="phone" data-op="cancel">取消订单 · 全额退款 ¥${o.fare}</button>` : ''}${o.phase === 'waiting' ? `<button class="phone-btn primary" data-action="phone" data-op="board" ${near ? '' : 'disabled'}>${near ? '上出租车（E）' : '走到出租车旁上车'}</button>` : ''}${o.phase === 'riding' ? '<span class="phone-riding-pill">行程中 · 到达后自动下车</span>' : ''}</div>
          <div class="phone-payline">支付通余额 <b>¥${fmtMoney(cash)}</b></div>`;
      }
      if (view.step === 'book') return navBookHTML(s, cash, task);
      return navExploreHTML(s, cash, task);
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
      if (m && m.app) view.app = m.app === 'pay' ? 'pay' : 'nav';
      if (!m || !m.app) { const o = s.phone.taxi; if (o && o.active) view.app = 'nav'; }
      const app = view.app === 'pay' ? 'pay' : 'nav', o = s.phone.taxi;
      return `<div class="phone-shell nav-phone ${app}"><div class="phone-notch"></div>
        <div class="phone-status"><span>${fmtClock(s.worldMinutes)}</span><span>${o && o.active ? '畅通导航 · ' + (PHASE[o.phase] || '') : app === 'pay' ? '支付通' : '畅通导航 · 5G'}</span><span>▮▮▮▮</span></div>
        <div class="phone-screen">${app === 'pay' ? payAppHTML() : taxiAppHTML()}</div>
        <div class="phone-tabbar"><button class="phone-tab ${app === 'nav' ? 'active' : ''}" data-action="phone" data-op="app" data-app="nav"><span>🧭</span>畅通导航</button><button class="phone-tab ${app === 'pay' ? 'active' : ''}" data-action="phone" data-op="app" data-app="pay"><span>💳</span>支付通</button><button class="phone-tab phone-home-tab" data-action="phone" data-op="close"><span>⌂</span>收起</button></div></div>`;
    }
    function handleAction(btn, m) {
      const op = btn.dataset.op || '', s = state(); ensureView(s);
      if (op === 'close') { host.closeModal(); return; }
      if (op === 'app') { view.app = btn.dataset.app === 'pay' ? 'pay' : 'nav'; view.search = ''; if (m) m.app = view.app; host.renderModal(); return; }
      if (op === 'nav-search-clear') { view.search = ''; host.renderModal(); return; }
      if (op === 'nav-dest') { const id = btn.dataset.id; if (STOP[id]) { view.destId = id; view.area = STOP[id].area; view.step = 'explore'; view.search = ''; host.renderModal(); } return; }
      if (op === 'nav-area') { const area = btn.dataset.area; if (AREA_ORDER.includes(area)) { const list = STOPS.filter(st => st.area === area), pick = list.find(st => st.id !== view.pickupId) || list[0]; if (pick.id === view.pickupId) { if (host.toast) host.toast('你已经在「' + AREA_SHORT[area] + '」附近', 'teal', '点地点名称可设为目的地，或先点「我的位置」重新定位出发点。'); return; } view.area = area; view.destId = pick.id; view.step = 'explore'; view.search = ''; host.renderModal(); } return; }
      if (op === 'nav-mode') { view.mode = ['drive', 'taxi', 'walk'].includes(btn.dataset.mode) ? btn.dataset.mode : 'taxi'; host.renderModal(); return; }
      if (op === 'nav-book-open') { view.step = 'book'; view.mode = 'taxi'; host.renderModal(); return; }
      if (op === 'nav-back') { view.step = 'explore'; host.renderModal(); return; }
      if (op === 'nearest') { const near = nearestStop(s); view.pickupId = near.id; if (view.destId === near.id) view.destId = near.id === 'market' ? 'convenience' : 'market'; view.area = STOP[view.destId].area; host.renderModal(); return; }
      if (op === 'book') { book(); return; }
      if (op === 'cancel') { cancel(); return; }
      if (op === 'board') { tryBoard(true); return; }
    }
    function handleChange(e) {
      const ui = host.getUi(); if (!ui || !ui.modal || ui.modal.type !== 'phone') return; const id = e.target && e.target.id; if (!id || !/^phoneTaxi/.test(id)) return;
      if (id === 'phoneTaxiPickup') { view.pickupId = e.target.value; if (view.destId === view.pickupId) view.destId = view.pickupId === 'market' ? 'convenience' : 'market'; }
      else if (id === 'phoneTaxiDest') view.destId = e.target.value;
      else if (id === 'phoneTaxiWhen') view.when = Number(e.target.value) || 0;
      if (view.destId && STOP[view.destId]) view.area = STOP[view.destId].area;
      host.renderModal();
    }
    function handleInput(e) {
      const ui = host.getUi(); if (!ui || !ui.modal || ui.modal.type !== 'phone' || !e.target || e.target.id !== 'phoneNavSearch') return;
      view.search = e.target.value; const box = document.getElementById('navSuggest'); if (box) { box.classList.toggle('hidden', !view.search.trim()); box.innerHTML = suggestHTML(view.search); }
    }
    return { html, handleAction, handleChange, handleInput, tick, tryBoard, pickupPrompt, target, isRiding: () => { const o = state() && state().phone.taxi; return !!(o && o.active && o.phase === 'riding'); }, updateHUD, open, quote, book, cancel, ensureView, view, stops: STOPS, areas: AREA_SHORT, phaseText: PHASE };
  }
  window.GamePhone = { create, STOPS, TAXI_SPEED, BOARD_RADIUS, BASE_FARE, PER_METER, buildRoute, routeLength, calcFare, LANES };
})();
