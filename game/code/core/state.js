(function () {
  'use strict';
  const D = window.GameData;
  const { SKILL_FLAG_MAP, levelFromFlags, maxSanityFor } = window.GameProgression;
  const { collidesAt } = window.GameWorld;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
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
  function newState() {
    return {
      v: 2, map: 'realworld', avatar: null,
      player: { x: 235, y: 560, dirX: 0, dirY: -1, yaw: 0, pitch: 0, anim: 0, moving: false },
      sanity: 100, battery: 100, batteryMax: 100, flashlight: true, crouch: false,
      currency: 2, inventory: Object.assign({ pupa: 0 }, D.STARTING_INVENTORY),
      flags: {}, echoes: [], neighbors: neighbors(), night: { doors: {}, searched: {}, bottles: 0 },
      attrs: { body: 4, brain: 6, charm: -10, luck: 9, evil: 0 },
      progress: { levelSeen: 1, attrPoints: 0, skillPoints: 0 },
      skills: { acting: 1, cooking: 1 },
      skillSlots: ['acting', 'cooking'],
      equipped: { ring: null, amulet: null, trinket: null },
      cooldowns: {}, gateForce: {}, cineSeen: [],
      lastApt: { x: D.APT_SPAWN.x, y: D.APT_SPAWN.y },
      playTime: 0, worldMinutes: 20 * 60 + 40,
      stats: { steps: 0, caught: 0, collapses: 0, echoesFound: 0, trialDeaths: 0, attrAllocated: 0, skillsUpgraded: 0, itemsUsed: 0, skillsUsed: 0, deaths: 0, tvRituals: 0, hidesSurvived: 0 }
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
    s.cooldowns = Object.assign({}, raw.cooldowns || {});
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
    // 属性校验与旧档迁移
    const clampInt = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, Math.floor(n))) : d; };
    s.attrs.body = clampInt(s.attrs.body, 4, 30, 4);
    s.attrs.brain = clampInt(s.attrs.brain, 6, 30, 6);
    s.attrs.charm = clampInt(s.attrs.charm, -20, 30, -10);
    s.attrs.luck = clampInt(s.attrs.luck, 9, 30, 9);
    s.attrs.evil = clampInt(s.attrs.evil, 0, 99, 0);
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
      s.progress.attrPoints = clampInt(s.progress.attrPoints, 0, 99, 0);
      s.progress.skillPoints = clampInt(s.progress.skillPoints, 0, 99, 0);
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
    // 过期的冷却/强制开门记录
    const nowMs = Date.now();
    Object.keys(s.cooldowns).forEach(k => { if (!(Number(s.cooldowns[k]) > nowMs)) delete s.cooldowns[k]; });
    Object.keys(s.gateForce).forEach(k => { if (!(Number(s.gateForce[k]) > nowMs)) delete s.gateForce[k]; });
    if (!D.MAPS[s.map]) s.map = 'realworld';
    s.batteryMax = Number(s.batteryMax) || 100;
    s.battery = Number.isFinite(Number(s.battery)) ? clamp(Number(s.battery), 0, s.batteryMax) : 100;
    s.currency = Math.max(0, Math.floor(Number(s.currency) || 0));
    Object.keys(s.inventory).forEach(k => { const n = Number(s.inventory[k]); s.inventory[k] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; });
    s.sanity = Number.isFinite(Number(s.sanity)) ? clamp(Number(s.sanity), 0, maxSanityFor(s)) : maxSanityFor(s);
    s.player.x = Number(s.player.x); s.player.y = Number(s.player.y);
    if (!Number.isFinite(s.player.x) || !Number.isFinite(s.player.y)) { s.player.x = 235; s.player.y = 560; }
    if (s.map === 'realworld') {
      if (collidesAt(s.player.x, s.player.y, 13, 'realworld', s)) { s.player.x = 235; s.player.y = 560; }
    } else if (collidesAt(s.player.x, s.player.y, 13, 'apartment', s)) {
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
