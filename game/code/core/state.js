/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：316 行 · 分区 0 · 小节 0 · 函数 15
   ── 函数 ──────────────────────────────────────────────────────
   clamp 12 · intIn 13 · strList 14 · neighbors 15 · career 27 · estate 41 · vehicle 53 · company 64 · research 93
   bestiary 108 · weapons 117 · fusion 136 · newState 155 · normalizeState 181 · window.GameState 314
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData;
  const { SKILL_FLAG_MAP, levelFromFlags, maxSanityFor } = window.GameProgression;
  const { collidesAt } = window.GameWorld;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function intIn(v, a, b, d) { const n = Number(v); return Number.isFinite(n) ? clamp(Math.floor(n), a, b) : d; }
  function strList(v, max = 400) { return Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string').map(x => x.slice(0, 160)))].slice(-max) : []; }
  function neighbors(raw = {}) {
    const count = (x, max = 999999) => clamp(Math.floor(Number(x) || 0), 0, max);
    return {
      photo: !!raw.photo, caseOpen: !!raw.caseOpen,
      scraps: count(raw.scraps), lamp: !!raw.lamp, hinge: !!raw.hinge, drawer: !!raw.drawer,
      people: [0, 1, 2].map(i => {
        const p = raw.people?.[i] || {};
        return { trust: count(p.trust, 100), gifts: count(p.gifts), jobs: count(p.jobs),
          last: ['soup','candle','bottle'].includes(p.last) ? p.last : '' };
      })
    };
  }
  function career(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    return {
      cash: intIn(raw.cash, 0, 999999999, 300),
      sp: intIn(raw.sp, 0, 200, 100), spMax: intIn(raw.spMax, 100, 125, 100),
      rep: intIn(raw.rep, -100, 100, 0), pub: intIn(raw.pub, -100, 100, 0),
      intel: intIn(raw.intel, 0, 100, 0), alert: intIn(raw.alert, 0, 100, 0),
      warm: intIn(raw.warm, 0, 999999, 0), resent: intIn(raw.resent, 0, 999999, 0),
      actedDay: intIn(raw.actedDay, -1, 999999, -1), resentUses: intIn(raw.resentUses, 0, 9999, 0),
      scandal: intIn(raw.scandal, 0, 9999, 0), totalEarned: intIn(raw.totalEarned, 0, 999999999, 0),
      lastResult: raw.lastResult && typeof raw.lastResult === 'object' ? raw.lastResult : null,
      log: Array.isArray(raw.log) ? raw.log.slice(-20) : []
    };
  }
  function estate(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const f = raw.furniture && typeof raw.furniture === 'object' ? raw.furniture : {};
    const home = D.HOMES && D.HOMES[raw.home] ? raw.home : 'rental';
    return {
      home,
      rentalTier: intIn(raw.rentalTier, 0, 3, 0),
      furniture: { normal: intIn(f.normal, 0, 8, 0), security: intIn(f.security, 0, 6, 0), spiritual: intIn(f.spiritual, 0, 8, 0) },
      secretRoom: intIn(raw.secretRoom, 0, 2, 0),
      lastProperty: typeof raw.lastProperty === 'string' ? raw.lastProperty.slice(0, 40) : ''
    };
  }
  function vehicle(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const mods = raw.mods && typeof raw.mods === 'object' ? raw.mods : {};
    const owned = D.VEHICLES && D.VEHICLES.some(v => v.id === raw.owned) ? raw.owned : '';
    return {
      owned, mods: { engine: intIn(mods.engine, 0, 3, 0), armor: intIn(mods.armor, 0, 3, 0), stealth: intIn(mods.stealth, 0, 3, 0) },
      condition: intIn(raw.condition, 0, 100, 100), fuel: intIn(raw.fuel, 0, 100, 100),
      hiddenStorage: intIn(raw.hiddenStorage, 0, 3, 0), trips: intIn(raw.trips, 0, 999999, 0),
      lastDestination: typeof raw.lastDestination === 'string' ? raw.lastDestination.slice(0, 40) : ''
    };
  }
  function company(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const storeIds = (D.STORES || []).map(x => x.id);
    const stores = [];
    for (const st of Array.isArray(raw.stores) ? raw.stores : []) {
      if (!st || !storeIds.includes(st.id) || stores.some(x => x.id === st.id)) continue;
      stores.push({ id: st.id, level: intIn(st.level, 1, 3, 1), openedDay: intIn(st.openedDay, 0, 999999, 0) });
    }
    const deptIds = (D.DEPARTMENTS || []).map(x => x.id);
    const departments = [...new Set((Array.isArray(raw.departments) ? raw.departments : []).filter(x => deptIds.includes(x)))].slice(0, 4);
    const empRoles = (D.EMPLOYEES || []).map(x => x.role);
    const employees = (Array.isArray(raw.employees) ? raw.employees : []).filter(e => e && empRoles.includes(e.role)).slice(0, 12).map((e, i) => ({
      uid: typeof e.uid === 'string' && e.uid ? e.uid.slice(0, 40) : 'emp' + i + '_' + (e.role || ''),
      role: e.role, name: typeof e.name === 'string' ? e.name.slice(0, 16) : ((D.EMPLOYEES.find(x => x.role === e.role) || {}).name || '雇员'),
      loyalty: intIn(e.loyalty, 0, 100, 70), skill: intIn(e.skill, 1, 5, 1)
    }));
    const projectIds = (D.PROJECTS || []).map(x => x.id);
    const projects = (Array.isArray(raw.projects) ? raw.projects : []).filter(p => p && projectIds.includes(p.id)).slice(0, 6).map((p, i) => {
      const def = D.PROJECTS.find(x => x.id === p.id);
      return { uid: typeof p.uid === 'string' && p.uid ? p.uid.slice(0, 40) : 'prj' + i + '_' + p.id, id: p.id, name: def.name, nightsLeft: intIn(p.nightsLeft, 1, 6, def.nights), base: intIn(p.base, 50, 999999, def.base), invested: intIn(p.invested, 0, 999999, 0) };
    });
    return {
      registered: !!raw.registered, level: intIn(raw.level, 0, 4, 0), stores, departments, employees, projects,
      monthRevenue: intIn(raw.monthRevenue, 0, 99999999, 0), totalRevenue: intIn(raw.totalRevenue, 0, 999999999, 0),
      negativeNights: intIn(raw.negativeNights, 0, 99, 0), bankruptcies: intIn(raw.bankruptcies, 0, 99, 0),
      lastReport: raw.lastReport && typeof raw.lastReport === 'object' ? raw.lastReport : null,
      log: Array.isArray(raw.log) ? raw.log.slice(-20) : []
    };
  }
  function research(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const src = raw.levels && typeof raw.levels === 'object' ? raw.levels : {};
    const levels = {};
    for (const def of D.RESEARCH || []) levels[def.id] = intIn(src[def.id], 0, def.max, 0);
    let active = null;
    if (raw.active && typeof raw.active === 'object') {
      const def = (D.RESEARCH || []).find(x => x.id === raw.active.id);
      if (def && levels[def.id] < def.max) active = { id: def.id, left: intIn(raw.active.left, 1, 12, def.nights), startedDay: intIn(raw.active.startedDay, 0, 999999, 0), twisted: !!raw.active.twisted };
    }
    return {
      levels, active, completed: strList(raw.completed, 100),
      twistedCount: intIn(raw.twistedCount, 0, 99, 0)
    };
  }
  function bestiary(raw = {}) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const def of D.ENEMIES || []) {
      const b = raw[def.id]; if (!b || typeof b !== 'object') continue;
      out[def.id] = { seen: intIn(b.seen, 0, 9999, 0), kills: intIn(b.kills, 0, 9999, 0), unlocked: !!b.unlocked };
    }
    return out;
  }
  function weapons(rawList, rawEquipped, rawWeaponId) {
    const out = [], seen = new Set();
    for (const w of Array.isArray(rawList) ? rawList : []) {
      if (!w || typeof w !== 'object') continue;
      const def = D.WEAPONS && D.WEAPONS[w.id]; if (!def || w.id === 'bare') continue;
      let uid = typeof w.uid === 'string' && w.uid ? w.uid.slice(0, 48) : '';
      if (!uid || seen.has(uid)) uid = 'w' + out.length + '_' + w.id;
      if (seen.has(uid)) continue;
      seen.add(uid);
      out.push({ uid, id: w.id, dur: intIn(w.dur, 0, def.durability || 0, def.durability || 0) });
      if (out.length >= 32) break;
    }
    let eq = typeof rawEquipped === 'string' ? rawEquipped : '';
    if (eq && !seen.has(eq)) {
      const byId = out.find(w => w.id === eq) || (!seen.has(rawWeaponId) ? out.find(w => w.id === rawWeaponId) : null);
      eq = byId ? byId.uid : '';
    }
    return { list: out, equipped: eq };
  }
  function fusion(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const rf = raw.rewardFlags && typeof raw.rewardFlags === 'object' ? raw.rewardFlags : {};
    const rewardFlags = {};
    Object.keys(rf).forEach(k => { if (rf[k]) rewardFlags[k] = true; });
    return {
      timeUnlocked: !!raw.timeUnlocked, day: intIn(raw.day, 1, 999999, 1), prepWarned: !!raw.prepWarned,
      strictCycle: !!raw.strictCycle,
      windowCountdownActive: !!raw.windowCountdownActive, windowVisited: raw.windowVisited !== false,
      prepDay: intIn(raw.prepDay, 0, 999999, 0), purgeCount: intIn(raw.purgeCount, 0, 999, 0),
      recentSettlement: raw.recentSettlement && typeof raw.recentSettlement === 'object' ? raw.recentSettlement : null,
      lastLoss: raw.lastLoss && typeof raw.lastLoss === 'object' ? raw.lastLoss : null,
      nightStart: raw.nightStart && typeof raw.nightStart === 'object' ? raw.nightStart : null,
      rewardFlags, resentActivity: intIn(raw.resentActivity, 0, 100, 0),
      kills: intIn(raw.kills, 0, 999999, 0), combatUnlocked: !!raw.combatUnlocked,
      tutorialDeath: !!raw.tutorialDeath, tutorialCycle: !!raw.tutorialCycle,
      xiaobaSlain: !!raw.xiaobaSlain, lastNightResentGain: intIn(raw.lastNightResentGain, 0, 99999, 0)
    };
  }
  function newState() {
    return {
      v: 2, map: 'realworld', avatar: null, indoorId: null, indoorReturn: null,
      player: { x: 235, y: 560, dirX: 0, dirY: -1, yaw: 0, pitch: 0, anim: 0, moving: false },
      sanity: 100, battery: 100, batteryMax: 100, flashlight: true, crouch: false,
      currency: 2, inventory: Object.assign({ pupa: 0 }, D.STARTING_INVENTORY),
      flags: {}, echoes: [], neighbors: neighbors(), night: { doors: {}, searched: {}, bottles: 0 },
      attrs: { body: 4, brain: 6, charm: -10, luck: 9, evil: 0 },
      progress: { levelSeen: 1, attrPoints: 0, skillPoints: 0 },
      skills: { acting: 1, cooking: 1 },
      skillSlots: ['acting', 'cooking'],
      equipped: { ring: null, amulet: null, trinket: null, weapon: '' },
      cooldowns: {}, gateForce: {}, cineSeen: [],
      lastApt: { x: D.APT_SPAWN.x, y: D.APT_SPAWN.y },
      playTime: 0, worldMinutes: 20 * 60 + 40,
      stats: { steps: 0, caught: 0, collapses: 0, echoesFound: 0, trialDeaths: 0, attrAllocated: 0, skillsUpgraded: 0, itemsUsed: 0, skillsUsed: 0, deaths: 0, tvRituals: 0, hidesSurvived: 0, kills: 0, elites: 0, bosses: 0, purges: 0, auditions: 0, projects: 0, researchDone: 0, itemsLost: 0, attrsLost: 0, slaughters: 0 },
      weapons: [], weapon: 'bare', weaponDurability: 0,
      killedEnemyIds: [], destroyedEvidence: [],
      slaughterPath: { active: false, completed: false, pathOfSlaughter: false, killedBosses: [] },
      realEstate: estate(), vehicle: vehicle(), career: career(), company: company(), research: research(), archive: { filed: [] }, bestiary: {},
      phone: { taxi: null, ledger: [], taskDone: false, lastRide: null },
      fusion: fusion(), permanentBuff: { strBonus: 0, mindBonus: 0, charmBonus: 0, luckBonus: 0 },
      gameHour: 20, nightWindowActive: false, blackboxWarnStage: 0, blackboxMissPenaltyTriggered: false, nightDeathCount: 0
    };
  }

  function normalizeState(raw, meta = {}) {
    if (!raw || raw.v !== 2) return null;
    const base = newState();
    const s = Object.assign(base, raw);
    s.player = Object.assign({}, base.player, raw.player || {});
    s.inventory = Object.assign({ pupa: 0 }, D.STARTING_INVENTORY, raw.inventory || {});
    s.flags = Object.assign({}, raw.flags || {});
    s.neighbors = neighbors(raw.neighbors || {});
    const night = raw.night || {};
    const visit = night.visit || {};
    s.night = {
      visit: {
        who: [0,1,2].includes(visit.who) ? visit.who : 0, task: [0,1,2].includes(visit.task) ? visit.task : 0,
        gifted: !!visit.gifted, done: !!visit.done, helped: !!visit.helped, stocked: !!visit.stocked, arrived: !!visit.arrived,
        gain: clamp(Number(visit.gain) || 0, 0, 100), deaths: Math.max(0, Number(visit.deaths ?? raw.stats?.deaths) || 0)
      },
      doors: Object.assign({}, night.doors), searched: Object.assign({}, night.searched),
      bottles: clamp(Math.floor(Number(night.bottles) || 0), 0, 9),
      floor: Number.isInteger(night.floor) && night.floor >= 1 && night.floor <= 10 ? night.floor : 0,
      event: [1, 2, 3].includes(night.event) ? night.event : 0,
      remaining: clamp(Number(night.remaining) || 0, 0, 18)
    };
    s.attrs = Object.assign({}, base.attrs, raw.attrs || {});
    s.progress = Object.assign({}, base.progress, raw.progress || {});
    s.skills = Object.assign({}, base.skills, raw.skills || {});
    s.equipped = Object.assign({}, base.equipped, raw.equipped || {});
    // —— 融合版嵌套状态：全部补默认/限幅，旧 v2 存档缺省即安全 ——
    s.realEstate = estate(raw.realEstate);
    s.vehicle = vehicle(raw.vehicle);
    s.career = career(raw.career);
    s.company = company(raw.company);
    s.research = research(raw.research);
    s.archive = { filed: strList(raw.archive && raw.archive.filed, 80) };
    s.bestiary = bestiary(raw.bestiary);
    s.fusion = fusion(raw.fusion);
    s.permanentBuff = Object.assign({}, base.permanentBuff, raw.permanentBuff && typeof raw.permanentBuff === 'object' ? raw.permanentBuff : {});
    ['strBonus', 'mindBonus', 'charmBonus', 'luckBonus'].forEach(k => { s.permanentBuff[k] = intIn(s.permanentBuff[k], 0, 999, 0); });
    s.killedEnemyIds = strList(raw.killedEnemyIds, 600);
    s.destroyedEvidence = strList(raw.destroyedEvidence, 100);
    const sp0 = raw.slaughterPath && typeof raw.slaughterPath === 'object' ? raw.slaughterPath : {};
    s.slaughterPath = { active: !!sp0.active, completed: !!sp0.completed, pathOfSlaughter: !!sp0.pathOfSlaughter, killedBosses: strList(sp0.killedBosses, 100) };
    if (s.slaughterPath.completed) s.fusion.xiaobaSlain = true;
    s.cooldowns = Object.assign({}, raw.cooldowns || {});
    s.phone = { taxi: raw.phone && raw.phone.taxi && typeof raw.phone.taxi === 'object' ? raw.phone.taxi : null, ledger: Array.isArray(raw.phone && raw.phone.ledger) ? raw.phone.ledger.slice(-30) : [], taskDone: !!(raw.phone && raw.phone.taskDone), lastRide: raw.phone && raw.phone.lastRide && typeof raw.phone.lastRide === 'object' ? raw.phone.lastRide : null };
    s.gateForce = Object.assign({}, raw.gateForce || {});
    s.cineSeen = Array.isArray(raw.cineSeen) ? raw.cineSeen.slice() : [];
    s.avatar = (raw.avatar && D.AVATARS.some(a => a.id === raw.avatar)) ? raw.avatar : (meta.avatar || null);
    s.skillSlots = Array.isArray(raw.skillSlots) && raw.skillSlots.length ? raw.skillSlots.slice(0, 2) : base.skillSlots.slice();
    while (s.skillSlots.length < 2) s.skillSlots.push(base.skillSlots[s.skillSlots.length] || 'cooking');
    if (!['acting', 'cooking', 'zhaohun', 'touch'].includes(s.skillSlots[0])) s.skillSlots[0] = 'acting';
    if (!['acting', 'cooking', 'zhaohun', 'touch'].includes(s.skillSlots[1])) s.skillSlots[1] = s.skillSlots[0] === 'cooking' ? 'acting' : 'cooking';
    s.lastApt = Object.assign({}, base.lastApt, raw.lastApt || {});
    s.stats = Object.assign({}, base.stats, raw.stats || {});
    s.echoes = Array.isArray(raw.echoes) ? [...new Set(raw.echoes.filter(id => D.ECHOES.some(e => e.id === id)))] : [];
    // 属性校验与旧档迁移：融合版取消软上限，但保留“不跌到 0”的死亡下限
    const clampInt = intIn;
    s.attrs.body = clampInt(s.attrs.body, 1, 9999, 4);
    s.attrs.brain = clampInt(s.attrs.brain, 1, 9999, 6);
    s.attrs.charm = clampInt(s.attrs.charm, -20, 9999, -10);
    s.attrs.luck = clampInt(s.attrs.luck, 1, 9999, 9);
    s.attrs.evil = clampInt(s.attrs.evil, 0, 9999, 0);
    D.SKILLS.forEach(def => { const cur = Number(s.skills[def.id]); s.skills[def.id] = def.kind === 'active' && !def.unlockFlag ? clampInt(cur, 1, def.levels.length, 1) : clampInt(cur, 0, def.levels.length, 0); });
    SKILL_FLAG_MAP.forEach(([fl, id]) => { if (s.flags[fl] && !(s.skills[id] >= 1)) s.skills[id] = 1; });
    // 成长点：旧存档没有 progress 时按已达等级补发属性点与技能点
    const lvNow = levelFromFlags(s.flags);
    if (!raw.progress || typeof raw.progress.levelSeen !== 'number') {
      s.progress.levelSeen = lvNow;
      s.progress.attrPoints = Math.max(0, lvNow - 1) * 2;
      s.progress.skillPoints = Math.max(0, lvNow - 1);
    } else {
      s.progress.levelSeen = clampInt(s.progress.levelSeen, 1, 7, 1);
      if (s.progress.levelSeen > lvNow) s.progress.levelSeen = lvNow;
      s.progress.attrPoints = clampInt(s.progress.attrPoints, 0, 9999, 0);
      s.progress.skillPoints = clampInt(s.progress.skillPoints, 0, 9999, 0);
    }
    // 旧档：持有小号人蛹但旧格式 inventory 里根本没有 pupa 字段时补 1（新档里 pupa:0 表示已全部掷出，不能靠读档刷回来）
    const hadPupaField = !!(raw.inventory && Object.prototype.hasOwnProperty.call(raw.inventory, 'pupa'));
    if (s.flags.human_pupa && !hadPupaField) s.inventory.pupa = Math.max(Number(s.inventory.pupa) || 0, 1);
    // 装备槽校验与旧档自动佩戴
    if (!['ring', null].includes(s.equipped.ring)) s.equipped.ring = null;
    if (!['talisman', null].includes(s.equipped.amulet)) s.equipped.amulet = null;
    if (!['cinema_pass', 'teacher_pass', null].includes(s.equipped.trinket)) s.equipped.trinket = null;
    if (s.flags.ring && !s.equipped.ring) s.equipped.ring = 'ring';
    if (s.flags.talisman_given && !s.flags.talisman_broken && !s.equipped.amulet) s.equipped.amulet = 'talisman';
    if (s.flags.talisman_broken && s.equipped.amulet === 'talisman') s.equipped.amulet = null;
    if (s.equipped.trinket === 'cinema_pass' && !s.flags.cinema_pass) s.equipped.trinket = null;
    if (s.equipped.trinket === 'teacher_pass' && !s.flags.teacher_pass) s.equipped.trinket = null;
    // 武器槽：uid 校验；旧档没有武器栏时补徒手，不误报错
    const wq = weapons(raw.weapons, s.equipped.weapon, raw.weapon);
    s.weapons = wq.list; s.equipped.weapon = wq.equipped;
    const curW = s.weapons.find(w => w.uid === s.equipped.weapon);
    s.weapon = curW ? curW.id : 'bare'; s.weaponDurability = curW ? curW.dur : 0;
    // 生存时间与状态镜像
    s.worldMinutes = Number.isFinite(Number(raw.worldMinutes)) ? ((Number(raw.worldMinutes) % 1440) + 1440) % 1440 : 20 * 60 + 40;
    s.gameHour = Math.floor(s.worldMinutes / 60) % 24;
    s.nightWindowActive = s.worldMinutes < 240;
    s.blackboxWarnStage = clampInt(raw.blackboxWarnStage, 0, 3, 0);
    s.blackboxMissPenaltyTriggered = !!raw.blackboxMissPenaltyTriggered;
    s.nightDeathCount = clampInt(raw.nightDeathCount, 0, 9999, 0);
    // 过期的冷却/强制开门记录
    const nowMs = Date.now();
    Object.keys(s.cooldowns).forEach(k => { if (!(Number(s.cooldowns[k]) > nowMs)) delete s.cooldowns[k]; });
    Object.keys(s.gateForce).forEach(k => { if (!(Number(s.gateForce[k]) > nowMs)) delete s.gateForce[k]; });
    if (!D.MAPS[s.map]) s.map = 'realworld';
    s.indoorId = (typeof raw.indoorId === 'string' && D.INTERIORS && D.INTERIORS[raw.indoorId]) ? raw.indoorId : null;
    s.indoorReturn = raw.indoorReturn && typeof raw.indoorReturn === 'object' ? {
      x: Number.isFinite(Number(raw.indoorReturn.x)) ? Number(raw.indoorReturn.x) : 235,
      y: Number.isFinite(Number(raw.indoorReturn.y)) ? Number(raw.indoorReturn.y) : 560,
      yaw: Number.isFinite(Number(raw.indoorReturn.yaw)) ? Number(raw.indoorReturn.yaw) : 0,
      pitch: Number.isFinite(Number(raw.indoorReturn.pitch)) ? Number(raw.indoorReturn.pitch) : 0
    } : null;
    if (s.map === 'indoor' && !s.indoorId) s.map = 'realworld';
    s.batteryMax = Number(s.batteryMax) || 100;
    s.battery = Number.isFinite(Number(s.battery)) ? clamp(Number(s.battery), 0, s.batteryMax) : 100;
    s.currency = Math.max(0, Math.floor(Number(s.currency) || 0));
    Object.keys(s.inventory).forEach(k => { const n = Number(s.inventory[k]); s.inventory[k] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; });
    s.sanity = Number.isFinite(Number(s.sanity)) ? clamp(Number(s.sanity), 0, maxSanityFor(s)) : maxSanityFor(s);
    s.player.x = Number(s.player.x); s.player.y = Number(s.player.y);
    if (!Number.isFinite(s.player.x) || !Number.isFinite(s.player.y)) { s.player.x = 235; s.player.y = 560; }
    if (s.map === 'realworld') {
      if (collidesAt(s.player.x, s.player.y, 13, 'realworld', s)) { s.player.x = 235; s.player.y = 560; }
    } else if (s.map === 'indoor') {
      if (collidesAt(s.player.x, s.player.y, 13, 'indoor', s)) { const sp = (D.INTERIORS[s.indoorId] || {}).spawn || D.INTERIOR_SPAWN || { x: 600, y: 560 }; s.player.x = sp.x; s.player.y = sp.y; }
    } else if (s.map === 'apartment' && collidesAt(s.player.x, s.player.y, 13, 'apartment', s)) {
      s.player.x = D.APT_SPAWN.x; s.player.y = D.APT_SPAWN.y;
    }
    s.player.moving = false; s.player.anim = 0;
    s.player.yaw = Number.isFinite(Number(s.player.yaw)) ? Number(s.player.yaw) : 0;
    s.player.pitch = Number.isFinite(Number(s.player.pitch)) ? clamp(Number(s.player.pitch), -1.15, 1.15) : 0;
    // 第一人称：朝向始终由镜头水平转角 yaw 推导（yaw=0 面向北 / 公寓房间深处）
    s.player.dirX = -Math.sin(s.player.yaw); s.player.dirY = -Math.cos(s.player.yaw);
    return s;
  }
  window.GameState = Object.freeze({ newState, normalizeState });
})();
