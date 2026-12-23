// 静态校验：二号公寓的数据完整性 / 地图可达性 / 闸门 / 场景物件落点
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const src = fs.readFileSync(path.join(ROOT, 'game/code/core/data.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(src, sandbox);
const D = sandbox.window.GameData;
let pass = 0, fail = 0;
const errors = [];
function check(cond, msg) { if (cond) { pass++; } else { fail++; errors.push(msg); console.log('  ✗ ' + msg); } }

// 地图尺寸与边界
check(D.MAPS.apartment && D.MAPS.realworld, '两个可玩地图都存在');
check(D.APT_W === 1280 && D.APT_H === 6020, '公寓画布尺寸 1280×6020');
check(D.MAPS.apartment.bounds.x === 80 && D.MAPS.apartment.bounds.w === 1152, '公寓碰撞边界与走廊一致');
check(D.ECHOES.length === 26, `回响总数应为 26，实际 ${D.ECHOES.length}`);
check(D.PATCHES.length === 7, `拼图应为 7 块，实际 ${D.PATCHES.length}`);
check(D.DOCS.length === 7, `文书应为 7 份，实际 ${D.DOCS.length}`);
check(D.ENDING_META.length === 3 && ['front', 'back', 'both'].every(id => D.ENDINGS[id]), '结局定义完整（front/back/both）');
check(D.PATCHES.every(p => p.flag && p.victim && p.desc && p.loc), '拼图字段完整');
check(new Set(D.ECHOES.map(e => e.id)).size === D.ECHOES.length, '回响 id 唯一');
const interIds = [...D.INTERACTABLES.apartment, ...D.INTERACTABLES.realworld].map(i => i.id);
check(new Set(interIds).size === interIds.length, '交互物 id 全地图唯一');

// 碰撞检查（与 game.js 同逻辑）
function collides(x, y, r, mapId, flags = {}, gatesOpen = true) {
  const m = D.MAPS[mapId], b = m.bounds;
  if (x - r < b.x || x + r > b.x + b.w || y - r < b.y || y + r > b.y + b.h) return true;
  for (const c of m.colliders) {
    if (c.type === 'circle') { const dx = x - c.x, dy = y - c.y, rr = r + c.r; if (dx * dx + dy * dy < rr * rr) return true; }
    else if (x + r > c.x && x - r < c.x + c.w && y + r > c.y && y - r < c.y + c.h) return true;
  }
  if (!gatesOpen && m.gates) for (const g of m.gates) {
    const open = g.openFlag ? !!flags[g.openFlag] : g.needPatches ? (flags.__patches || 0) >= g.needPatches : false;
    if (!open && x + r > g.x && x - r < g.x + g.w && y + r > g.y && y - r < g.y + g.h) return true;
  }
  return false;
}

// 全闸门开启时的可达性 BFS（步长 5，走廊宽 100、门洞宽 60，足以精确验证）
function reachable(mapId) {
  const m = D.MAPS[mapId], step = 5;
  const nx = Math.ceil(m.w / step), ny = Math.ceil(m.h / step);
  const idx = (ix, iy) => iy * nx + ix;
  const free = new Uint8Array(nx * ny);
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const x = ix * step + step / 2, y = iy * step + step / 2;
    if (!collides(x, y, 10, mapId, {}, true)) free[idx(ix, iy)] = 1;
  }
  let sx, sy;
  if (mapId === 'apartment') { sx = D.APT_SPAWN.x; sy = D.APT_SPAWN.y; } else { sx = 235; sy = 560; }
  const s = [Math.floor(sx / step), Math.floor(sy / step)];
  const seen = new Uint8Array(nx * ny);
  const qx = new Int32Array(nx * ny), qy = new Int32Array(nx * ny);
  let h = 0, t = 0;
  if (free[idx(s[0], s[1])]) { qx[t] = s[0]; qy[t] = s[1]; t++; seen[idx(s[0], s[1])] = 1; }
  while (h < t) {
    const x = qx[h], y = qy[h]; h++;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = x + dx, ay = y + dy;
      if (ax < 0 || ay < 0 || ax >= nx || ay >= ny) continue;
      const k = idx(ax, ay); if (!free[k] || seen[k]) continue;
      seen[k] = 1; qx[t] = ax; qy[t] = ay; t++;
    }
  }
  return { step, nx, ny, seen, free };
}
function canReach(R, x, y, radius) {
  // 交互物半径内是否存在一个与出生点连通的自由格（且格中心到点距离 ≤ radius + 4）
  const { step, nx, ny, seen } = R;
  const cx = Math.floor(x / step), cy = Math.floor(y / step);
  let best = Infinity;
  const rx = Math.ceil(radius / step) + 1;
  for (let dy = -rx; dy <= rx; dy++) for (let dx = -rx; dx <= rx; dx++) {
    const ix = cx + dx, iy = cy + dy; if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) continue;
    if (!seen[iy * nx + ix]) continue;
    const px = ix * step + step / 2, py = iy * step + step / 2;
    const d = Math.hypot(px - x, py - y);
    if (d <= radius + 4 && d < best) best = d;
  }
  return best < Infinity ? best : null;
}

const RA = reachable('apartment'), RR = reachable('realworld');
console.log('公寓可达性格数:', RA.seen.reduce((a, b) => a + b, 0), '· 真实世界:', RR.seen.reduce((a, b) => a + b, 0));
// 公寓：每层大厅 + 每个房间至少有一个可达点
for (let f = 10; f >= 1; f--) {
  const t = D.floorTop(f);
  check(canReach(RA, 640, t + 470, 60) !== null, `${f}F 走廊大厅可达`);
  check(canReach(RA, 150, t + 300, 90) !== null, `${f}F 左房间可达`);
  check(canReach(RA, 750, t + 300, 90) !== null, `${f}F 右房间可达`);
  check(canReach(RA, 1176, t + 470, 40) !== null, `${f}F 楼梯平台可达`);
}
// 无障碍链：从 4F 出生点能走到 10F 楼梯平台与 1F 楼梯平台
check(canReach(RA, 1176, 470, 30) !== null, '公寓楼梯井从 4F 可直通 10F 平台（门全开时）');
check(canReach(RA, 1176, 5870, 30) !== null, '公寓楼梯井从 4F 可直通 1F 平台（门全开时）');

// 闸门：关闭时堵住，开启后可通过
for (const g of D.APT_GATES) {
  const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
  check(collides(cx, cy, 13, 'apartment', {}, false) === true, `闸门 ${g.id} 关闭时阻挡玩家`);
  const f = {}; if (g.openFlag) f[g.openFlag] = true; if (g.needPatches) f.__patches = g.needPatches;
  check(collides(cx, cy, 13, 'apartment', f, false) === false, `闸门 ${g.id} 在条件满足后放行`);
}
// 闸门条件反向测试：没有对应旗标时不能通过
check(collides(1176, 2962, 13, 'apartment', { xq_friend: false }, false) === true, '未结识徐琴时无法通过 gate6');
check(collides(1176, 1762, 13, 'apartment', { xq_friend: true, mirror_done: false }, false) === true, '未完成镜神任务时无法通过 gate8');
check(collides(1176, 1160, 13, 'apartment', { mirror_done: true, __patches: 4 }, false) === true, '拼图不足 5 块时无法通过 gate9');
check(collides(1176, 1160, 13, 'apartment', { mirror_done: true, __patches: 5 }, false) === false, '5 块拼图时 gate9 放行');
check(collides(1176, 560, 13, 'apartment', { __patches: 7 }, false) === true, '未完成楼长试炼时无法通过 gate10');

// 公寓交互物落点：未卡进碰撞体，且半径内有可达点
for (const it of D.INTERACTABLES.apartment) {
  const inside = collides(it.x, it.y, 2, 'apartment', {}, true);
  // 交互点本身允许位于家具边沿；只要半径内有可达格即可
  const d = canReach(RA, it.x, it.y, it.r);
  check(d !== null, `交互物 ${it.id} 可到达（半径 ${it.r}）`);
  if (it.kind === 'npc' || it.kind === 'patch' || it.kind === 'kitchen') check(!inside, `交互物 ${it.id} 的交互点不在实心碰撞体内`);
}
for (const it of D.INTERACTABLES.realworld) {
  check(collides(it.x, it.y, 10, 'realworld', {}, true) === false, `表世界交互物 ${it.id} 位于可行走区域`);
  check(canReach(RR, it.x, it.y, it.r) !== null, `表世界交互物 ${it.id} 可到达`);
}
// 回响可达性
for (const e of D.ECHOES) {
  const R = e.map === 'apartment' ? RA : RR;
  check(collides(e.x, e.y, 6, e.map, {}, true) === false, `回响 ${e.id} 不在碰撞体内`);
  check(canReach(R, e.x, e.y, 56) !== null, `回响 ${e.id}（${e.zone}）可被手电照到并拾取`);
}
// 拼图/关键物件坐标与事件一致性
const patchInter = { p1: 'patch_1021', p2: 'altar_1034', p3: 'loot_1061' };
for (const [pid, iid] of Object.entries(patchInter)) check(D.INTERACTABLES.apartment.some(i => i.id === iid && i.patchId === pid), `拼图 ${pid} 对应交互物 ${iid}`);
for (const id of ['blackbox_final', 'mirror_1074', 'ying_gift', 'trial_1091', 'wall_map', 'desk_1101']) check(D.INTERACTABLES.apartment.some(i => i.id === id), `关键交互物存在：${id}`);
// 叙事关键数据
check(D.SHOP_ITEMS.length === 3 && D.SHOP_ITEMS.every(i => i.price > 0), '徐琴灶台 3 件商品');
check(D.WATCHERS.apartment.length === 1 && D.WATCHERS.apartment[0].disableFlag === 'no_look_done', '无面鬼在「不要回头」完成后移除');
check(D.DIALOGUES.gate_1f && D.DIALOGUES.laisheng && D.DIALOGUES.welfare, '普通对话条目存在');

// 第一人称 3D 构建静态检查（本地离线资源、加载顺序、楼梯井封口）
check(collides(1176, 412, 13, 'apartment', {}, true) === true, '10F 楼梯井北端封墙碰撞体存在（不能走进 11 楼虚空）');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
check(html.includes('id="scene3d"') && html.includes('id="fpCrosshair"') && html.includes('id="fpPrompt"') && html.includes('id="fpMouseHint"'), 'index.html 含 3D 场景画布、准星、交互提示与鼠标提示层');
check(html.includes('game/code/vendor/three.min.js') && html.includes('game/code/render/render3d.js') && html.includes('game/code/render/render3d-apartment.js'), 'index.html 引用本地 Three.js 与两个 3D 渲染脚本');
check(html.indexOf('game/code/vendor/three.min.js') < html.indexOf('game/code/render/render3d.js') && html.indexOf('game/code/render/render3d.js') < html.indexOf('game/code/render/render3d-apartment.js') && html.indexOf('game/code/render/render3d-apartment.js') < html.indexOf('game/code/core/game.js'), '脚本顺序：three.min.js → render3d.js → render3d-apartment.js → game.js');
const threePath = path.join(ROOT, 'game/code/vendor/three.min.js'), threeBuf = fs.readFileSync(threePath);
check(threeBuf.length === 603445, '本地 Three.js r128 UMD 包完整（603,445 字节）', threeBuf.length);
check(crypto.createHash('sha256').update(threeBuf).digest('hex').toUpperCase() === '9274BBCEC8D96168626C732B5D31C775AA8CFB7EAA0599BEC0C175908A2C1CE2', 'Three.js r128 包 SHA-256 与下载原件一致');
for (const rel of ['game/code/render/render3d.js', 'game/code/render/render3d-apartment.js']) {
  const p = path.join(ROOT, rel), st = fs.statSync(p), txt = fs.readFileSync(p, 'utf8');
  check(st.size > 20000 && txt.includes('Game3D') && !/https?:\/\//.test(txt), `${rel} 存在、非空且不含外链资源`);
}
const gameSrc = fs.readFileSync(path.join(ROOT, 'game/code/core/game.js'), 'utf8');
check(gameSrc.includes('requestPointerLock') && gameSrc.includes('movementX') && gameSrc.includes('setLook') && gameSrc.includes('updatePointerHud'), 'game.js 接入指针锁定 / 鼠标环视 / 调试视角 API / HUD 提示');
check(html.includes('第一人称 3D 大世界') && html.includes('BUILD 3.0'), '标题与版本号更新为 BUILD 3.0 · 第一人称 3D 大世界');
check(html.indexOf('game/assets/voice/index.js') > html.indexOf('game/code/core/data.js') && html.indexOf('game/assets/voice/index.js') < html.indexOf('game/code/features/voice.js'), '配音索引 game/assets/voice/index.js 在 data.js 之后、voice.js 之前加载');
{
  // MiMo 离线配音：索引与清单一致、每条台词都有 mp3、不含外链
  const vdir = path.join(ROOT, 'game/assets/voice');
  const vlines = JSON.parse(fs.readFileSync(path.join(vdir, 'lines.json'), 'utf8'));
  const idxSrc = fs.readFileSync(path.join(vdir, 'index.js'), 'utf8');
  const idx = JSON.parse(idxSrc.replace(/^[\s\S]*?window\.GameVoiceIndex = /, '').replace(/;\s*$/, ''));
  const miss = vlines.filter(e => !fs.existsSync(path.join(vdir, idx[e.text] ? idx[e.text].f : '__none__')));
  check(vlines.length >= 350 && Object.keys(idx).length === vlines.length, `MiMo 配音索引覆盖全部台词（${vlines.length} 条）`, Object.keys(idx).length);
  check(miss.length === 0, '每条台词都能在 game/assets/voice/ 找到对应的 mp3 文件', miss.slice(0, 3).map(e => e.id));
  check(!/https?:\/\//.test(idxSrc) && vlines.every(e => e.text && e.say && e.dir && e.voice), '配音索引/清单无外链，每条都有台词、朗读文本、导演提示与音色');
  check(fs.existsSync(path.join(ROOT, 'game/code/features/voice.js')) && fs.readFileSync(path.join(ROOT, 'game/code/features/voice.js'), 'utf8').includes('GameVoiceIndex'), 'voice.js 接入 GameVoiceIndex（命中优先播本地配音）');
}
// 融合版静态检查：新表、脚本顺序、本地化与样式入口
check(D.ENEMIES.length === 26 && D.ENEMIES.filter(e => e.category === 'specter').length === 7 && D.ENEMIES.every(e => e.hp > 0 && e.baseDmg > 0 && e.drop_slaughter), '融合版怪物表 26 种（19 外来畸变 + 7 悲剧亡魂），数值与屠戮掉落池完整');
check(Array.isArray(D.RESEARCH) && D.RESEARCH.length >= 14 && D.RESEARCH.every(r => r.prereq === null || D.RESEARCH.some(p => p.id === r.prereq)), '融合版研发树节点完整且前置引用有效');
check(['bare', 'cudgel', 'resentment_knife', 'gluttony_knives', 'warden_coat', 'soul_cleaver'].every(id => D.WEAPONS[id]) && Object.values(D.WEAPONS).some(w => w.tier === 'orange' && w.legacy), '融合版徒手 / 白 / 蓝 / 紫 / 橙武器与传世遗物定义完整');
check(D.CAREER_ROLES.length === 4 && D.STORES.length === 3 && D.VEHICLES.length === 3 && D.HOMES.commodity && D.HOMES.oldhouse, '融合版事业 / 店铺 / 车辆 / 两种购房方案配置完整');
check(D.RW_W === 6000 && D.RW_H === 3000 && D.DISTRICTS.length === 5 && D.REAL_ROADS.length === 8 && D.REAL_BUILDINGS.length >= 30, '表世界已扩为 6000×3000 五片区 3D 城区（8 条道路、30+ 栋建筑）');
check(D.MAPS.realworld.colliders.length >= D.REAL_BUILDINGS.length + 6 && D.DRIVE_START && D.MAPS.realworld.bounds.w >= 5900 && D.MAPS.realworld.bounds.h >= 2900, '五片区建筑碰撞、扩大后的步行边界与 3D 驾驶起点配置完整');
check(['core/progression.js', 'core/fusion-rules.js', 'core/state.js', 'features/fusion.js', 'features/combat.js', 'features/driving.js', 'core/game.js'].map(f => html.indexOf('game/code/' + f)).every((v, i, a) => v > 0 && (i === 0 || v > a[i - 1])), '融合版脚本顺序：progression → fusion-rules → state → fusion → combat → driving → game');
check(html.includes('game/styles/fusion.css') && html.indexOf('game/styles/fusion.css') > html.indexOf('game/styles/ui-theme.css'), '融合版样式 fusion.css 在 main.css / ui-theme.css 之后加载');
for (const rel of ['game/code/core/fusion-rules.js', 'game/code/features/fusion.js', 'game/code/features/combat.js', 'game/code/features/driving.js']) {
  const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  check(txt.length > 500 && txt.includes('Game') && !/https?:\/\//.test(txt), `${rel} 存在、离线可用且无外链资源`);
}
// BUILD 4.2：每栋房屋 + 现实老家都有可步行的室内布局，全部交互热点都能从房门走进
check(D.INTERIORS && D.REAL_BUILDINGS.every(b => D.INTERIORS[b.id] && D.INTERIORS[b.id].hotspots.length >= 3 && D.INTERIORS[b.id].colliders.length >= 2) && D.INTERIORS.home && D.CITY_DOORS.length === 30, '每栋 3D 建筑与出租屋老家都有室内配置（玩法热点 + 家具碰撞 + 出口）');
{
  const bounds = D.MAPS.indoor.bounds; let bad = [];
  for (const [iid, it] of Object.entries(D.INTERIORS)) {
    const free = (x, y) => {
      if (x < bounds.x + 13 || y < bounds.y + 13 || x > bounds.x + bounds.w - 13 || y > bounds.y + bounds.h - 13) return false;
      return !it.colliders.some(c => c.type === 'circle' ? Math.hypot(x - c.x, y - c.y) < c.r + 13 : x + 13 > c.x && x - 13 < c.x + c.w && y + 13 > c.y && y - 13 < c.y + c.h);
    };
    const sp = it.spawn || D.INTERIOR_SPAWN, step = 24, q = [[sp.x, sp.y]], seen = new Set([sp.x + ',' + sp.y]);
    if (!free(sp.x, sp.y)) { bad.push(iid + ':spawn'); continue; }
    for (let qi = 0; qi < q.length; qi++) {
      const [x, y] = q[qi];
      for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (seen.has(k) || !free(nx, ny)) continue; seen.add(k); q.push([nx, ny]); }
    }
    for (const h of it.hotspots) { let ok = false; for (const [x, y] of q) if (Math.hypot(x - h.x, y - h.y) <= h.r) { ok = true; break; } if (!ok) bad.push(iid + ':' + h.id); }
  }
  check(bad.length === 0, '全部室内热点均从玄关可达（BFS 穿越房门/家具碰撞，无卡死热点）', bad.slice(0, 6));
}
check(html.indexOf('game/code/render/render3d-indoors.js') > html.indexOf('game/code/render/render3d.js') && html.indexOf('game/code/render/render3d-indoors.js') < html.indexOf('game/code/render/render3d-apartment.js'), '室内渲染脚本在 render3d.js 后、公寓渲染前加载（纯本地 classic script）');
check(html.includes('id="vitalHud"') && html.includes('id="equipBar"') && html.includes('id="enemyLabels"') && html.includes('id="windowAlert"'), '页面包含常驻生命条 / 装备栏 / 怪物头顶浮标层 / 黑盒窗口警告');
{
  const hp = html.indexOf('game/code/render/avatars-earth.js'), hr = html.indexOf('game/code/render/render3d.js'), hi = html.indexOf('game/code/render/render3d-indoors.js');
  const src = fs.readFileSync(path.join(ROOT, 'game/code/render/avatars-earth.js'), 'utf8');
  check(hp > 0 && hp > hr && hp < hi && /GameEarthAvatars/.test(src) && /buildNv1/.test(src) && /buildNan1/.test(src) && /地球online/.test(src), '地球 Online 白裙小提琴手/紫衣长发客移植模块在 render3d.js 后、室内/公寓渲染前加载，含两套模型与来源标记');
  check(D.AVATARS.find(a => a.id === 'nv1').desc.includes('地球 Online') && D.AVATARS.find(a => a.id === 'nan1').desc.includes('地球 Online') && ['armR', 'armL', 'legL', 'legR', 'body', 'violin', 'hairBack'].every(k => src.includes("'" + k + "'")), '两个形象目录说明已标注地球 Online 来源，且两套模型具备肩/髋/躯干/小提琴/长发关节和攻击姿态函数');
}

// 剧情文本层（core/story.js）：加载顺序、结构完整、game.js 的引用不悬空、没有孤立的段落
{
  const storySrc = fs.readFileSync(path.join(ROOT, 'game/code/core/story.js'), 'utf8');
  const sb = { window: {} };
  vm.runInNewContext(storySrc, sb);
  const ST = sb.window.GameStory;
  check(html.indexOf('game/code/core/story.js') > 0 && html.indexOf('game/code/core/story.js') < html.indexOf('game/code/core/game.js'), '剧情文本层 core/story.js 在 game.js 之前加载');
  check(!!ST && ST.scene && ST.dialog && ST.confirm && Array.isArray(ST.mirrorFaces) && Array.isArray(ST.trialStages), 'GameStory 暴露 scene / dialog / confirm / mirrorFaces / trialStages');
  const badScene = Object.keys(ST.scene).filter(k => {
    const s = ST.scene[k];
    if (!s) return true;
    const texts = Object.values(s).filter(v => typeof v === 'string');
    if (!texts.length || texts.some(t => !t)) return true;       // 每段正文/标题都非空
    if (s.choices && s.choices.some(c => !c || typeof c.label !== 'string' || !c.label)) return true;
    return false;
  });
  check(badScene.length === 0, '每个选择式场景都有正文与非空选项文案', badScene.slice(0, 5));
  const badLines = Object.keys(ST.dialog).filter(k => {
    const v = ST.dialog[k];
    if (typeof v === 'function') return false;
    return !Array.isArray(v) || !v.length || v.some(x => typeof x !== 'string' || !x);
  });
  check(badLines.length === 0, '每条台词都是非空字符串数组（或带参数的函数）', badLines.slice(0, 5));
  const used = new Set([...gameSrc.matchAll(/ST\.(scene|dialog|confirm)\.([A-Za-z_$][\w$]*)/g)].map(x => x[1] + '.' + x[2]));
  const missing = [...used].filter(k => { const [kind, key] = k.split('.'); return !ST[kind][key]; });
  check(missing.length === 0, 'game.js 引用的 ST.* 剧情段落全部存在', missing.slice(0, 8));
  const orphan = [];
  for (const kind of ['scene', 'dialog', 'confirm']) for (const k of Object.keys(ST[kind])) if (!used.has(kind + '.' + k)) orphan.push(kind + '.' + k);
  check(orphan.length === 0, '剧情文本没有写好了却没人用的孤立段落', orphan.slice(0, 8));
}

console.log(`\n静态校验：${pass} 通过 / ${fail} 失败`);
if (fail) { fs.writeFileSync(path.join(ROOT, 'tests/validate-last.log'), 'FAIL\n' + errors.join('\n'), 'utf8'); process.exit(1); }
fs.writeFileSync(path.join(ROOT, 'tests/validate-last.log'), `PASS ${pass} / FAIL ${fail}\n`, 'utf8');
