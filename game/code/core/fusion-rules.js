/* ============================================================
   融合版 · 纯规则层（不依赖 DOM）
   战斗数值 / 武器 / 敌人掉落与屠戮后果 / 现实经营 / 研发 / 档案 / 时间与死亡惩罚
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：1025 行 · 分区 9 · 小节 0 · 函数 89
   ── 分区 ──────────────────────────────────────────────────────
   章节 / 时段 / 时钟 48 · 研究 / 居所 / 洞察 衍生数值 137 · 故事奖励 → 事业素材 / 初始武器 / 传世遗物 220 · 掉落 / 敌人图鉴 / 击杀结算 306 · 现实经营 · 演员事业 414
   现实经营 · 居所 / 家具 / 车辆 514 · 现实经营 · 店铺 / 公司 / 雇员 / 项目 / 研发 614 · 研发 784 · 死亡 / 黑盒抹杀 / 夜晚结算 839
   ── 函数 ──────────────────────────────────────────────────────
   clamp 33 · int 34 · money 35 · round2 36 · pad2 37 · rngv 38 · randInt 39 · shuffle 40 · careerOf 41 · pushLog 42
   weaponDef 43 · hasWeapon 44 · hasRelic 45 · chapterOf 50 · normMinutes 58 · isNightWindow 59 · timePhase 60
   untilMidnight 67 · untilDawn 72 · fmtMinutes 76 · clockInfo 77 · advanceClock 89 · canEnterApartment 108
   enterNight 113 · waitForNight 124 · advanceDayClock 131 · researchLevel 139 · researchBonuses 140
   housingScores 162 · itemEffectBonus 180 · archiveItems 181 · archiveComplete 189 · archiveTier 195
   insightValue 196 · insightTier 199 · fileEvidence 207 · syncStoryRewards 223 · addWeapon 245 · equipWeapon 255
   getWeapon 263 · removeWeapon 270 · weaponDamageBonus 279 · critChance 283 · playerAttackDamage 287
   durabilityLossChance 303 · applyReward 308 · rollDrops 333 · registerEncounter 338 · destroyEvidence 347
   recordKill 359 · blockReasonForReport 405 · actingGrade 416 · roleStatus 423 · expressionMatch 434
   auditionPreview 441 · performAudition 451 · buyFurniture 516 · buyHome 523 · upgradeRental 532
   buildSecretRoom 542 · buyVehicle 553 · upgradeVehicleMod 565 · vehicleScore 578 · commute 588
   serviceVehicle 598 · vehicleRiskFactor 608 · companyLevelConfig 616 · storeDef 620 · openStore 621
   upgradeStore 631 · registerCompany 638 · addDepartment 647 · employeeCap 657 · hireEmployee 661
   dismissEmployee 673 · startProject 677 · companyUpgradeStatus 688 · upgradeCompany 707 · settleBusinessNight 712
   researchStatus 786 · startResearch 801 · advanceResearchNight 820 · loseItem 841 · chooseLostItems 853
   applyDeathPenalty 885 · destroyEphemeralWeapons 931 · finishNightSettlement 940 · blackboxPurge 991
   window.GameFusionRules 1011
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData;
  const P = window.GameProgression;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function int(v, d = 0, a = -Infinity, b = Infinity) { const n = Number(v); return Number.isFinite(n) ? clamp(Math.floor(n), a, b) : d; }
  function money(v) { return Math.max(0, Math.floor(Number(v) || 0)); }
  function round2(v) { return Math.round(v * 100) / 100; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function rngv(rng) { return typeof rng === 'function' ? rng() : Math.random(); }
  function randInt(rng, a, b) { return a + Math.floor(rngv(rng) * (b - a + 1)); }
  function shuffle(arr, rng) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rngv(rng) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  function careerOf(s) { return s.career; }
  function pushLog(list, text) { if (!Array.isArray(list)) return; list.push(String(text)); if (list.length > 30) list.splice(0, list.length - 30); }
  function weaponDef(id) { return (D.WEAPONS && D.WEAPONS[id]) || D.WEAPONS.bare; }
  function hasWeapon(s, id) { return (s.weapons || []).some(w => w.id === id); }
  function hasRelic(s, id) { return hasWeapon(s, id); }

  // ============================================================
  // 章节 / 时段 / 时钟
  // ============================================================
  function chapterOf(s) {
    const f = s.flags;
    if (f.warden_done || f.lv >= 6) return 5;
    if (f.mirror_done || f.six_explored || f.family_restored) return 4;
    if (f.chenchen_saved) return 3;
    if (f.tv_done || (s.fusion && s.fusion.timeUnlocked)) return 2;
    return 1;
  }
  function normMinutes(m) { m = Number(m) || 0; return ((m % 1440) + 1440) % 1440; }
  function isNightWindow(mins) { return normMinutes(mins) < 240; }
  function timePhase(mins) {
    const m = normMinutes(mins);
    if (m < 240) return '午夜窗口';
    if (m < 360) return '凌晨';
    if (m < 1080) return '白昼';
    return '黄昏';
  }
  function untilMidnight(mins) {
    const m = normMinutes(mins);
    if (m >= 360 && m < 1440) return 1440 - m;
    return 0;
  }
  function untilDawn(mins) {
    const m = normMinutes(mins);
    return m < 240 ? 240 - m : 0;
  }
  function fmtMinutes(m) { m = Math.max(0, Math.round(m)); return pad2(Math.floor(m / 60)) + ':' + pad2(Math.floor(m % 60)); }
  function clockInfo(s) {
    const m = normMinutes(s.worldMinutes), window = isNightWindow(m), phase = timePhase(m);
    const h = m / 60, hourPhase = h < 5 ? '深夜' : h < 8 ? '清晨' : h < 12 ? '上午' : h < 17 ? '白昼' : h < 19.5 ? '黄昏' : h < 22 ? '夜晚' : '深夜';
    const missedPending = !!(s.fusion && s.fusion.timeUnlocked && s.map !== 'apartment' && window && s.fusion.windowCountdownActive && !s.fusion.windowVisited);
    return {
      text: fmtMinutes(m), phase, hourPhase, hour: h, window,
      untilMidnight: untilMidnight(m), untilDawn: untilDawn(m),
      missedPending,
      countdownText: s.map === 'apartment' ? (window ? '距 04:00 强制撤离 ' + fmtMinutes(Math.max(0, 240 - m)) : '窗口已关闭') : (window ? (missedPending ? '未赴约 · 黑盒侵蚀倒计时 ' : '午夜窗口开启 · 可戴头盔进入 ') + fmtMinutes(Math.max(0, 240 - m)) : '距午夜黑盒开启 ' + fmtMinutes(untilMidnight(m))),
      urgent: phase === '午夜窗口' && m >= 210, warn: phase === '午夜窗口' && m >= 180
    };
  }
  function advanceClock(s, dt) {
    const before = normMinutes(s.worldMinutes);
    if (s.map === 'apartment') {
      let m = before + Math.max(0, dt) * 1.15;
      if (!s.fusion.timeUnlocked) m = Math.min(m, 245);
      s.worldMinutes = m;
    } else {
      s.worldMinutes = (before + Math.max(0, dt) * 1.15) % 1440;
    }
    s.gameHour = Math.floor(normMinutes(s.worldMinutes) / 60) % 24;
    s.nightWindowActive = isNightWindow(s.worldMinutes);
    const after = normMinutes(s.worldMinutes);
    return {
      before, after,
      crossedMidnight: before >= 23 * 60 && s.map !== 'apartment' && after < 60,
      crossedPrep: before < 23 * 60 + 30 && after >= 23 * 60 + 30 && s.map !== 'apartment',
      crossedDawn: s.map === 'apartment' && before < 240 && after >= 240 && s.fusion.timeUnlocked
    };
  }
  function canEnterApartment(s) {
    if (!s.fusion || !s.fusion.timeUnlocked) return { ok: true, reason: '' };
    if (!isNightWindow(s.worldMinutes)) return { ok: false, reason: '黑夜尚未降临，通道处于关闭状态' };
    return { ok: true, reason: '' };
  }
  function enterNight(s) {
    s.worldMinutes = 0.2; s.gameHour = 0; s.nightWindowActive = true;
    s.nightDeathCount = 0; s.blackboxMissPenaltyTriggered = false; s.blackboxWarnStage = 0;
    s.fusion.windowVisited = true; s.fusion.windowCountdownActive = false;
    s.fusion.nightStart = {
      day: s.fusion.day, currency: s.currency, echoes: s.echoes.length,
      warm: s.career.warm, resent: s.career.resent, kills: s.stats.kills || 0,
      deaths: s.stats.deaths || 0, perm: Object.assign({}, s.permanentBuff),
      itemsLost: s.stats.itemsLost || 0, attrsLost: s.stats.attrsLost || 0, evil: s.attrs.evil || 0
    };
  }
  function waitForNight(s) {
    // 玩家回到自己的出租屋（室内 home）也能休整；里世界公寓或其它店铺室内仍不能直接等到深夜
    const atHome = s.map === 'indoor' && s.indoorId === 'home';
    if (s.map !== 'realworld' && !atHome) return { ok: false, reason: '回到出租屋或表世界再休整' };
    s.worldMinutes = 23 * 60 + 55; s.gameHour = 23; s.nightWindowActive = false; s.fusion.prepWarned = true; s.fusion.strictCycle = true;
    return { ok: true, text: '你回到出租屋，定好闹钟，一直等到 23:55。' };
  }
  function advanceDayClock(s) {
    s.fusion.day = int(s.fusion.day, 1, 1, 999999) + 1;
    s.fusion.prepWarned = false; s.fusion.prepDay = 0;
  }

  // ============================================================
  // 研究 / 居所 / 洞察 衍生数值
  // ============================================================
  function researchLevel(s, id) { return P && P.researchLevel ? P.researchLevel(s, id) : int(s.research && s.research.levels && s.research.levels[id], 0, 0, 99); }
  function researchBonuses(s) {
    const e1 = researchLevel(s, 'E1'), e2 = researchLevel(s, 'E2'), e3 = researchLevel(s, 'E3');
    const s1 = researchLevel(s, 'S1'), s2 = researchLevel(s, 'S2'), s3 = researchLevel(s, 'S3');
    const a1 = researchLevel(s, 'A1'), a2 = researchLevel(s, 'A2');
    const i1 = researchLevel(s, 'I1'), i2 = researchLevel(s, 'I2'), i3 = researchLevel(s, 'I3');
    const engDamage = (e1 <= 3 ? e1 * 0.05 : 0.15 + (e1 - 3) * 0.025) + e3 * 0.02;
    const durabilitySave = 1 - Math.min(0.35, e2 * 0.04);
    return {
      engDamage, durabilitySave, affix: e3,
      equipBoost: e1 ? 1 + e1 * 0 : 1,
      soulAnchor: researchLevel(s, 'E5') > 0,
      itemBonus: s1 * 0.08 + (s.realEstate ? (s.realEstate.furniture.spiritual || 0) * 0.03 : 0),
      extraSanity: Math.min(10, s2 * 5),
      backlashReduce: Math.min(0.6, s3 * 0.1),
      riskReduce: Math.min(0.5, a1 * 0.06),
      securityCap: a2 * 5,
      escape: researchLevel(s, 'A3') > 0,
      insightBonus: i1 * 5,
      scan: i2 > 0,
      highlight: 1 + Math.min(0.24, i3 * 0.10)
    };
  }
  function housingScores(s) {
    const re = s.realEstate, home = D.HOMES[re.home] || D.HOMES.rental;
    const f = re.furniture || { normal: 0, security: 0, spiritual: 0 };
    const rb = researchBonuses(s);
    let comfort = (Number(home.comfort) || 0) + (re.home === 'rental' ? (re.rentalTier || 0) * 2 : 0) + (f.normal || 0) * 2;
    let security = (Number(home.security) || 0) + (re.home === 'rental' ? (re.rentalTier || 0) : 0) + (f.security || 0) * 3;
    let spiritual = (Number(home.spiritual) || 0) + (f.spiritual || 0) * 3;
    comfort = clamp(comfort, 0, 100);
    security = clamp(security, 0, Math.min(100, 100) + rb.securityCap);
    spiritual = clamp(spiritual, 0, 100);
    const backlashThreshold = 15 + (re.secretRoom || 0) * 5;
    return {
      home: re.home, homeName: home.name, comfort, security, spiritual, backlashThreshold,
      comfortBonus: Math.min(15, Math.floor(comfort / 5)),
      itemBonus: clamp(rb.itemBonus, 0, 0.6),
      backlashRisk: spiritual > backlashThreshold ? clamp((spiritual - backlashThreshold) * 0.015, 0, 0.5) : 0
    };
  }
  function itemEffectBonus(s) { return clamp(researchBonuses(s).itemBonus + (s.realEstate ? (s.realEstate.furniture.spiritual || 0) * 0.03 : 0), 0, 0.75); }
  function archiveItems(s) {
    const destroyed = new Set(s.destroyedEvidence || []), filed = new Set(s.archive && s.archive.filed || []);
    const out = [];
    for (const d of D.DOCS) out.push({ key: 'doc:' + d.id, kind: 'doc', id: d.id, title: d.title, from: d.from, discovered: !!s.flags[d.flag], destroyed: destroyed.has('doc:' + d.id), filed: filed.has('doc:' + d.id) });
    for (const p of D.PATCHES) out.push({ key: 'patch:' + p.id, kind: 'patch', id: p.id, title: '拼图物证 · ' + p.victim, from: p.loc, discovered: !!s.flags[p.flag], destroyed: destroyed.has('patch:' + p.id), filed: filed.has('patch:' + p.id) });
    for (const e of D.ECHOES) out.push({ key: 'echo:' + e.id, kind: 'echo', id: e.id, title: e.title, from: e.zone, discovered: s.echoes.includes(e.id), destroyed: destroyed.has('echo:' + e.id), filed: filed.has('echo:' + e.id) });
    return out;
  }
  function archiveComplete(s) {
    const items = archiveItems(s), total = items.length || 1;
    const filed = items.filter(x => x.discovered && !x.destroyed && x.filed).length;
    const bonus = (s.realEstate && s.realEstate.furniture ? (s.realEstate.furniture.normal || 0) * 2 : 0);
    return clamp(Math.round((filed / total) * 100 + bonus), 0, 100);
  }
  function archiveTier(pct) { return pct >= 85 ? '详实' : pct >= 55 ? '完整' : pct >= 25 ? '普通' : '残缺'; }
  function insightValue(s) {
    return Math.floor(archiveComplete(s) * 0.3 + researchBonuses(s).insightBonus + (researchBonuses(s).scan ? 5 : 0) + (s.realEstate.secretRoom || 0) * 3);
  }
  function insightTier(s) {
    const value = insightValue(s);
    let label = '无提示', desc = '完整度不足，怪物不会显露弱点；先去档案库手动归档。';
    if (value >= 80) { label = '详实洞察'; desc = '隐藏交互物高亮、弱点提示与规避建议全部开放。'; }
    else if (value >= 50) { label = '行为预判'; desc = '可预判怪物招式与行为，弱点提示开放。'; }
    else if (value >= 20) { label = '弱点提示'; desc = '可查看已解锁怪物档案的弱点与攻击方式。'; }
    return { value, label, desc };
  }
  function fileEvidence(s, key) {
    const item = archiveItems(s).find(x => x.key === key);
    if (!item) return { ok: false, reason: '没有这份卷宗' };
    if (item.destroyed) return { ok: false, reason: '关键物证已被毁坏，部分真相永远遗失' };
    if (!item.discovered) return { ok: false, reason: '尚未发现这份证据' };
    if (item.filed) return { ok: false, reason: '已经归档' };
    if (!Array.isArray(s.archive.filed)) s.archive.filed = [];
    s.archive.filed.push(key);
    if (!Array.isArray(s.archive)) s.archive = { filed: [key] };
    return { ok: true, key, complete: archiveComplete(s) };
  }

  // ============================================================
  // 故事奖励 → 事业素材 / 初始武器 / 传世遗物
  // ============================================================
  const WARM_REWARDS = { meng_truth: 1, chenchen_saved: 3, no_look_done: 2, xq_friend: 3, six_explored: 2, mirror_done: 2, yingyue_done: 4, warden_done: 3, family_restored: 6, real_truth: 5, chat_444: 1 };
  function syncStoryRewards(s) {
    const granted = [], msgs = [];
    if (!s.fusion || !s.fusion.rewardFlags) return { granted, msgs };
    const rf = s.fusion.rewardFlags;
    for (const [flag, amount] of Object.entries(WARM_REWARDS)) {
      if (s.flags[flag] && !rf['warm:' + flag]) {
        rf['warm:' + flag] = true; s.career.warm += amount;
        granted.push({ type: 'warm', amount, flag }); msgs.push('温情碎片 +' + amount);
      }
    }
    if (s.flags.tv_done && !rf['weapon:cudgel']) {
      rf['weapon:cudgel'] = true; s.fusion.combatUnlocked = true;
      if (!hasWeapon(s, 'cudgel')) { addWeapon(s, 'cudgel'); msgs.push('封门短棍已放入武器栏'); }
      granted.push({ type: 'weapon', id: 'cudgel' });
    }
    if (s.flags.family_restored && !rf['relic:residual_guard']) {
      rf['relic:residual_guard'] = true;
      if (!hasWeapon(s, 'residual_guard')) addWeapon(s, 'residual_guard');
      msgs.push('获得橙色传世遗物「残念守护」'); granted.push({ type: 'weapon', id: 'residual_guard' });
    }
    return { granted, msgs };
  }
  function addWeapon(s, id, dur) {
    const def = weaponDef(id);
    if (!def || id === 'bare') return null;
    if (def.kind === 'relic' && hasWeapon(s, id)) return null;
    let uid = 'w' + (s.weapons.length + 1) + '_' + id + '_' + (Date.now() % 100000).toString(36) + Math.floor(Math.random() * 1000).toString(36);
    while (s.weapons.some(w => w.uid === uid)) uid += 'x';
    const inst = { uid, id, dur: dur === undefined ? def.durability : clamp(int(dur, def.durability), 0, def.durability) };
    s.weapons.push(inst); if (s.weapons.length > 32) s.weapons.splice(0, s.weapons.length - 32);
    return inst;
  }
  function equipWeapon(s, uid) {
    if (!uid) { s.equipped.weapon = ''; s.weapon = 'bare'; s.weaponDurability = 0; return { ok: true, weapon: weaponDef('bare') }; }
    const w = s.weapons.find(x => x.uid === uid); if (!w) return { ok: false, reason: '武器不存在' };
    const def = weaponDef(w.id); if (def.kind === 'relic' || !def.damage) return { ok: false, reason: '这是被动遗物，不占武器槽' };
    if (w.dur <= 0) return { ok: false, reason: '武器已经碎裂' };
    s.equipped.weapon = uid; s.weapon = w.id; s.weaponDurability = w.dur;
    return { ok: true, weapon: def };
  }
  function getWeapon(s) {
    const w = (s.weapons || []).find(x => x.uid === s.equipped.weapon);
    if (!w) return { uid: '', id: 'bare', def: weaponDef('bare'), inst: null, dur: 0 };
    const def = weaponDef(w.id);
    if (def.kind === 'relic') return { uid: '', id: 'bare', def: weaponDef('bare'), inst: null, dur: 0 };
    return { uid: w.uid, id: w.id, def, inst: w, dur: w.dur };
  }
  function removeWeapon(s, uid) {
    const idx = s.weapons.findIndex(w => w.uid === uid); if (idx < 0) return false;
    const w = s.weapons[idx]; s.weapons.splice(idx, 1);
    if (s.equipped.weapon === uid) {
      const next = s.weapons.find(x => weaponDef(x.id).damage > 0 && x.dur > 0);
      if (next) equipWeapon(s, next.uid); else equipWeapon(s, '');
    }
    return w;
  }
  function weaponDamageBonus(s) {
    const rb = researchBonuses(s), body = P.effectiveAttr(s, 'body');
    return Math.max(0, body - 4) * 0.02 + rb.engDamage;
  }
  function critChance(s) {
    const luck = P.effectiveAttr(s, 'luck'), rb = researchBonuses(s);
    return clamp(0.02 + Math.max(0, luck - 1) * 0.012 + rb.affix * 0.03, 0, 0.8);
  }
  function playerAttackDamage(s, opts = {}) {
    opts = opts || {};
    const w = getWeapon(s), def = w.def, rng = opts.rng || Math.random;
    const base = Number(opts.base) || def.damage || 4;
    const luck = P.effectiveAttr(s, 'luck');
    const crit = opts.forceCrit !== undefined ? !!opts.forceCrit : rngv(rng) < critChance(s);
    const critMul = 1.5 + Math.max(0, luck - 9) * 0.005;
    let raw = base * (1 + weaponDamageBonus(s));
    if (opts.sneak) raw *= 2 + researchBonuses(s).affix * 0.15;
    if (crit) raw *= critMul;
    raw *= Number(opts.skillMul) || 1;
    raw *= 1 + Math.max(0, s.attrs.evil || 0) * 0.01 * (def.curse || 0);
    if (opts.weaponMul) raw *= opts.weaponMul;
    if (opts.rage) raw *= 1 + clamp((s.attrs.evil || 0) / 200, 0, 0.5) * 0.5;
    return { raw: round2(raw), crit, critChance: critChance(s), weapon: def, base };
  }
  function durabilityLossChance(s) { return clamp(researchBonuses(s).durabilitySave, 0.4, 1); }

  // ============================================================
  // 掉落 / 敌人图鉴 / 击杀结算
  // ============================================================
  function applyReward(s, d, rng, out) {
    if (!d || !d.type) return;
    if (d.chance !== undefined && rngv(rng) > d.chance) return;
    const n = d.min !== undefined ? randInt(rng, d.min, d.max === undefined ? d.min : d.max) : 1;
    if (d.type === 'resent') { s.career.resent += n; out.push('怨念残响 +' + n); }
    else if (d.type === 'warm') { s.career.warm += n; out.push('温情碎片 +' + n); }
    else if (d.type === 'scrap') { s.neighbors.scraps += n; out.push('零件 +' + n); }
    else if (d.type === 'bottle') { const before = s.night.bottles; s.night.bottles = Math.min(9, s.night.bottles + n); out.push('玻璃瓶 +' + (s.night.bottles - before)); }
    else if (d.type === 'cash') { s.career.cash += n; out.push('现金 +' + n); }
    else if (d.type === 'item') {
      if (['candle', 'soup', 'special', 'pupa'].includes(d.id)) { s.inventory[d.id] = (s.inventory[d.id] || 0) + n; out.push((D.ITEMS[d.id] || {}).name + ' +' + n); }
      else if (d.id === 'cinema_pass') { if (!s.flags.cinema_pass) { s.flags.cinema_pass = true; out.push('天堂电影院工作证'); } }
      else if (d.id === 'cursed_photo') { if (!s.flags.cursed_photo) { s.flags.cursed_photo = true; out.push('被诅咒的十七人合照'); } }
    } else if (d.type === 'weapon') {
      const pool = Array.isArray(d.pool) && d.pool.length ? d.pool : (d.id ? [d.id] : []);
      if (pool.length) {
        const id = pool[Math.floor(rngv(rng) * pool.length)];
        const inst = addWeapon(s, id);
        if (inst) out.push(weaponDef(id).name);
      }
    } else if (d.type === 'buff') {
      const key = { body: 'strBonus', brain: 'mindBonus', charm: 'charmBonus', luck: 'luckBonus' }[d.attr];
      if (key) { s.permanentBuff[key] = (s.permanentBuff[key] || 0) + n; out.push('超凡属性 · ' + ({ body: '体力', brain: '脑力', charm: '魅力', luck: '幸运' })[d.attr] + ' +' + n); }
    }
  }
  function rollDrops(s, table, rng) {
    const out = [];
    for (const d of table || []) applyReward(s, d, rng || Math.random, out);
    return out;
  }
  function registerEncounter(s, def, killed, rng) {
    if (!def) return null;
    const b = s.bestiary[def.id] || (s.bestiary[def.id] = { seen: 0, kills: 0, unlocked: false });
    if (!killed) b.seen++;
    else { b.kills++; b.seen = Math.max(b.seen, 1); }
    const need = def.unlock && def.unlock.includes('2 次') ? 2 : 1;
    b.unlocked = !!b.unlocked || b.kills > 0 || b.seen >= need;
    return b;
  }
  function destroyEvidence(s, keys, out) {
    if (!Array.isArray(s.destroyedEvidence)) s.destroyedEvidence = [];
    const labels = [];
    for (const key of keys || []) {
      if (s.destroyedEvidence.includes(key)) continue;
      s.destroyedEvidence.push(key);
      const doc = key.startsWith('doc:') ? D.DOCS.find(x => 'doc:' + x.id === key) : null;
      const lab = doc ? doc.title : (D.SLAUGHTER_DOC_LABELS[key] || key);
      labels.push(lab); if (Array.isArray(out)) out.push('物证毁坏：' + lab);
    }
    return labels;
  }
  function recordKill(s, def, opts = {}) {
    const rng = opts.rng || Math.random, uid = opts.uid || '';
    if (!def) return { ok: false };
    if (uid && s.killedEnemyIds.includes(uid)) return { ok: false, dup: true };
    if (uid) s.killedEnemyIds.push(uid);
    if (s.killedEnemyIds.length > 600) s.killedEnemyIds.splice(0, s.killedEnemyIds.length - 600);
    s.fusion.kills++; s.stats.kills = (s.stats.kills || 0) + 1;
    if (def.tier && def.tier.includes('精英')) s.stats.elites = (s.stats.elites || 0) + 1;
    if (def.boss) s.stats.bosses = (s.stats.bosses || 0) + 1;
    registerEncounter(s, def, true, rng);
    s.fusion.resentActivity = clamp((s.fusion.resentActivity || 0) + (def.boss ? 8 : (def.tier && def.tier.includes('精英') ? 4 : 2)), 0, 100);
    const drops = [], destroyed = [], flagsSet = [];
    if (def.category === 'specter') {
      s.slaughterPath.active = true; s.stats.slaughters = (s.stats.slaughters || 0) + 1;
      if (def.boss && !s.slaughterPath.killedBosses.includes(def.id)) s.slaughterPath.killedBosses.push(def.id);
      s.attrs.evil = Math.min(9999, (s.attrs.evil || 0) + (Number(def.evilOnKill) || 0));
      if (def.evilOnKill) drops.push('恶念 +' + def.evilOnKill);
      destroyed.push(...destroyEvidence(s, def.destroyDocs, drops));
      for (const flag of def.flagsOnKill || []) { s.flags[flag] = true; flagsSet.push(flag); }
      if (def.id === 'ku') { s.flags.chenchen_saved = true; s.flags.skill_hide = true; s.skills.hide = Math.max(1, s.skills.hide || 0); }
      if (def.id === 'xuqin') { s.flags.xq_friend = true; s.flags.xq_slain = true; }
      if (def.id === 'yingyue') {
        s.flags.yingyue_done = true; s.flags.ying_clues = true; s.flags.patch_p4 = true; s.flags.patch_p5 = true; s.flags.skill_childking = true;
        s.skills.childking = Math.max(1, s.skills.childking || 0);
      }
      if (def.id === 'warden') {
        s.flags.warden_done = true; s.flags.warden_title = true; s.flags.map_unlocked = true; s.flags.patch_p6 = true; s.flags.patch_p7 = true;
        s.flags.skill_zhaohun = true; s.skills.zhaohun = Math.max(1, s.skills.zhaohun || 0);
        s.slaughterPath.pathOfSlaughter = true; s.flags.path_of_slaughter = true;
      }
      if (def.id === 'xiaoba') {
        s.slaughterPath.completed = true; s.slaughterPath.pathOfSlaughter = true; s.fusion.xiaobaSlain = true;
        s.flags.xiaoba_slain = true; s.flags.path_of_slaughter = true; s.flags.slaughter_ending = true; s.flags.final_choice_done = true;
      }
      drops.push(...rollDrops(s, def.drop_slaughter, rng));
    } else {
      drops.push(...rollDrops(s, def.drop_salvation || def.drop_slaughter, rng));
    }
    // 击杀产出少量超凡属性（仅里世界战斗结算，由记录击杀触发）
    if (def.boss && def.category === 'specter') {
      const key = def.finalBoss ? 'luckBonus' : (def.id === 'ku' || def.id === 'warden' ? 'strBonus' : def.id === 'meng' || def.id === 'yingyue' ? 'mindBonus' : 'luckBonus');
      s.permanentBuff[key] = (s.permanentBuff[key] || 0) + (def.finalBoss ? 2 : 1);
      drops.push('超凡属性 +1');
    }
    return { ok: true, drops, destroyed, flagsSet, ending: def.finalBoss ? 'slaughter' : null };
  }
  function blockReasonForReport(s, kind) {
    const destroyed = s.destroyedEvidence || [];
    const need = { meng: ['doc:meng', 'doc:meng_case'], forest: ['doc:song', 'doc:forest'], ying: ['doc:ying'], final: ['doc:meng', 'doc:meng_case', 'doc:song', 'doc:forest', 'doc:ying', 'doc:truth'] }[kind] || [];
    if (need.some(k => destroyed.includes(k))) return '关键物证已被毁坏，部分真相永远遗失。这条汇报线已经无法继续。';
    if (s.slaughterPath && s.slaughterPath.active && (s.attrs.evil || 0) >= 30) return '你身上的血气让厉雪本能地绷紧了身体。她愿意听，却再也无法把这些碎片拼成完整的证据链。';
    return '';
  }

  // ============================================================
  // 现实经营 · 演员事业
  // ============================================================
  function actingGrade(s) {
    let g = Math.max(1, int(s.skills.acting, 1, 1, 3));
    if (s.flags.film_job) g += 1;
    if (s.flags.film_upgraded || s.flags.real_truth) g += 1;
    if (s.flags.family_restored) g += 1;
    return clamp(g, 1, 6);
  }
  function roleStatus(s, roleId) {
    const role = D.CAREER_ROLES.find(r => r.id === roleId);
    if (!role) return { ok: false, role: null, reason: '没有这份试镜邀约' };
    const grade = actingGrade(s);
    if (grade < role.threshold) return { ok: false, role, reason: '演技造诣不足：需要 ' + role.threshold + '（当前 ' + grade + '）' };
    if (s.career.rep < role.repReq) return { ok: false, role, reason: '口碑不足：需要 ' + role.repReq + '（当前 ' + s.career.rep + '）' };
    if (role.material !== 'extra' && role.material !== '' && s.career.warm < role.materialCost && s.career.resent < role.materialCost) return { ok: false, role, reason: '素材不足：需要匹配素材 ×' + role.materialCost };
    if (role.id === 'auteur' && !(s.flags.film_upgraded || s.flags.real_truth || s.flags.family_restored)) return { ok: false, role, reason: '尚无代表作：先完成一次主角级演出或收网' };
    if (s.career.actedDay === s.fusion.day) return { ok: false, role, reason: '今日已经试镜过一场，明天再来' };
    return { ok: true, role, grade, reason: '' };
  }
  function expressionMatch(roleId, expressionId) {
    if (expressionId === 'villain') return roleId === 'extra' ? 0.8 : 1.0;
    if (roleId === 'extra') return 0.95;
    if (roleId === 'support') return expressionId === 'empathy' ? 1.1 : expressionId === 'restrain' ? 0.95 : 0.85;
    if (roleId === 'lead') return expressionId === 'restrain' ? 1.1 : expressionId === 'empathy' ? 1.0 : 0.85;
    return expressionId === 'restrain' || expressionId === 'empathy' ? 1.05 : 0.9;
  }
  function auditionPreview(s, roleId, expressionId) {
    const role = D.CAREER_ROLES.find(r => r.id === roleId), exp = D.CAREER_EXPRESSIONS.find(e => e.id === expressionId);
    if (!role || !exp) return { ok: false };
    const grade = actingGrade(s), charm = P.effectiveAttr(s, 'charm'), luck = P.effectiveAttr(s, 'luck');
    const match = expressionMatch(roleId, expressionId);
    const score = clamp(Math.round(35 + grade * 6 + Math.max(-10, Math.min(40, charm)) * 0.9 + match * 18 + luck * 1.2), 0, 100);
    const passLine = roleId === 'extra' ? 55 : 70, partialLine = roleId === 'extra' ? 35 : 50;
    const result = score >= passLine ? '成功' : score >= partialLine ? '勉强过关' : '失败';
    return { ok: true, score, result, match, grade, passLine, partialLine, villain: exp.genre === 'villain', cost: role.materialCost, material: exp.genre };
  }
  function performAudition(s, roleId, expressionId, rng) {
    rng = rng || Math.random;
    const st = roleStatus(s, roleId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const role = st.role, exp = D.CAREER_EXPRESSIONS.find(e => e.id === expressionId);
    if (!exp) return { ok: false, reason: '未知的情绪表达' };
    const villain = exp.genre === 'villain';
    if (villain && s.career.pub < -60) return { ok: false, reason: '公众形象过低，惊悚反派邀约也开始回避你' };
    if (!villain && s.career.pub < 0) return { ok: false, reason: '公众形象为负，温情 / 正剧剧本拒绝邀约；只能先接惊悚反派类洗回口碑' };
    let usedType = '', materialCost = role.materialCost;
    if (role.id !== 'extra' && materialCost > 0) {
      if (villain) {
        if (s.career.resent < materialCost) return { ok: false, reason: '怨念残响不足：反派角色需要 ×' + materialCost };
        s.career.resent -= materialCost; usedType = 'resent';
      } else {
        if (s.career.warm < materialCost) return { ok: false, reason: '温情碎片不足：正剧角色需要 ×' + materialCost };
        s.career.warm -= materialCost; usedType = 'warm';
      }
    }
    const pv = auditionPreview(s, roleId, expressionId);
    const score = pv.score;
    const full = score >= pv.passLine, partial = !full && score >= pv.partialLine;
    let pay = 0, repDelta = 0, pubDelta = 0, spDelta = 0, cashDelta = 0, text = '';
    if (full) {
      const f = clamp((score - pv.passLine) / 30, 0, 1);
      pay = Math.round((role.pay[0] + (role.pay[1] - role.pay[0]) * f) * (1 + Math.min(0.25, Math.max(0, s.career.rep) / 400)));
      repDelta = randInt(rng, role.rep[0], role.rep[1]);
      pubDelta = villain ? (role.pub[1] || -2) : (role.pub[1] || 1);
      if (!villain) pubDelta = Math.max(pubDelta, 1);
      spDelta = villain ? -(role.id === 'extra' ? 3 : role.id === 'support' ? 4 : 7) : 2;
      if (!villain && exp.id === 'empathy') repDelta += 1;
      if (villain) { pubDelta -= 3; spDelta -= 2; s.career.resentUses++; }
      cashDelta = pay; text = '试镜成功 · ' + role.name + '，片酬 ' + pay + ' 现金';
    } else if (partial) {
      pay = Math.round(role.pay[0] * 0.5);
      repDelta = Math.max(0, Math.floor(role.rep[0] / 2));
      pubDelta = villain ? -2 : 0; spDelta = -4; if (villain) { pubDelta -= 2; spDelta -= 2; s.career.resentUses++; }
      cashDelta = pay; text = '勉强过关 · ' + role.name + '，片酬减半 ' + pay + ' 现金';
    } else {
      pay = 0; repDelta = -2; pubDelta = villain ? -1 : 0; spDelta = -8;
      text = '试镜失败 · 素材已经消耗，现实精神 -8';
    }
    s.career.cash = money(s.career.cash + cashDelta);
    if (pay > 0) { s.career.totalEarned += pay; s.stats.auditions = (s.stats.auditions || 0) + 1; }
    s.career.rep = clamp(s.career.rep + repDelta, -100, 100);
    s.career.pub = clamp(s.career.pub + pubDelta, -100, 100);
    s.career.sp = clamp(s.career.sp + spDelta, 0, s.career.spMax);
    s.career.actedDay = s.fusion.day;
    s.career.intel = clamp(s.career.intel + (full && role.id !== 'extra' ? 1 : 0), 0, 100);
    if (villain) {
      s.career.alert = clamp(s.career.alert + 2, 0, 100);
      if (s.career.resentUses >= 3) {
        s.career.resentUses = 0; s.career.scandal++; s.career.pub = clamp(s.career.pub - 8, -100, 100); s.career.rep = clamp(s.career.rep - 3, -100, 100);
        s.career.alert = clamp(s.career.alert + 5, 0, 100); text += ' · 舆论风波：公众形象 -8，口碑 -3，警戒 +5';
      }
    }
    if (role.id === 'auteur') s.career.alert = clamp(s.career.alert + 4, 0, 100);
    const res = { ok: true, role: role.id, roleName: role.name, expression: exp.name, score, grade: full ? '成功' : partial ? '勉强过关' : '失败', pay, repDelta, pubDelta, spDelta, text, usedType, materialCost, day: s.fusion.day };
    s.career.lastResult = res; pushLog(s.career.log, '第' + s.fusion.day + '日 · ' + text);
    return res;
  }

  // ============================================================
  // 现实经营 · 居所 / 家具 / 车辆
  // ============================================================
  function buyFurniture(s, category) {
    const f = D.FURNITURE[category]; if (!f) return { ok: false, reason: '没有这种家具' };
    if ((s.realEstate.furniture[category] || 0) >= f.cap) return { ok: false, reason: f.name + '已达到居室容量上限' };
    if (s.career.cash < f.cost) return { ok: false, reason: '现金不足，还差 ' + (f.cost - s.career.cash) };
    s.career.cash -= f.cost; s.realEstate.furniture[category] = (s.realEstate.furniture[category] || 0) + 1;
    return { ok: true, category, cost: f.cost, scores: housingScores(s), text: '购入' + f.name + ' · ' + f.effect };
  }
  function buyHome(s, id) {
    const home = D.HOMES[id]; if (!home || id === 'rental') return { ok: false, reason: '没有这套房产' };
    if (chapterOf(s) < 2) return { ok: false, reason: '第二章后才开放购房' };
    if (s.realEstate.home === id) return { ok: false, reason: '你已经住在这里' };
    if (s.career.cash < home.cost) return { ok: false, reason: '现金不足，还差 ' + (home.cost - s.career.cash) };
    s.career.cash -= home.cost; s.realEstate.home = id; s.realEstate.lastProperty = id;
    pushLog(s.career.log, '购入居所：' + home.name);
    return { ok: true, id, cost: home.cost, scores: housingScores(s), text: '你搬进了' + home.name };
  }
  function upgradeRental(s, tier) {
    if (s.realEstate.home !== 'rental') return { ok: false, reason: '只有出租屋可以做基础家装改造' };
    const costs = [0, 300, 500, 700], next = (s.realEstate.rentalTier || 0) + 1;
    if (tier !== undefined && tier !== next) return { ok: false, reason: '只能逐级改造' };
    if (next > 3) return { ok: false, reason: '出租屋已经改造到最高档' };
    const cost = costs[next];
    if (s.career.cash < cost) return { ok: false, reason: '现金不足，还差 ' + (cost - s.career.cash) };
    s.career.cash -= cost; s.realEstate.rentalTier = next;
    return { ok: true, tier: next, cost, scores: housingScores(s), text: '出租屋基础改造完成 · 第 ' + next + ' 档' };
  }
  function buildSecretRoom(s, target) {
    const cur = s.realEstate.secretRoom || 0, next = cur + 1;
    if (target !== undefined && target !== next) return { ok: false, reason: '只能逐级建造密室' };
    if (s.realEstate.home === 'rental') return { ok: false, reason: '出租屋无法改建私人密室，先购房' };
    if (next > 2) return { ok: false, reason: '私人密室已达到最高防护等级' };
    if (chapterOf(s) < 2) return { ok: false, reason: '第二章后才开放密室建造' };
    const cost = next === 1 ? 1500 : 3000;
    if (s.career.cash < cost) return { ok: false, reason: '现金不足，还差 ' + (cost - s.career.cash) };
    s.career.cash -= cost; s.realEstate.secretRoom = next;
    return { ok: true, level: next, cost, scores: housingScores(s), text: '私人密室升至 Lv.' + next + ' · 灵性反噬阈值提高，洞察 +' + (next * 3) };
  }
  function buyVehicle(s, id) {
    const def = D.VEHICLES.find(v => v.id === id); if (!def) return { ok: false, reason: '车行没有这款车' };
    const ch = chapterOf(s);
    const needCh = id === 'commuter' ? 2 : id === 'safe' ? 3 : 4;
    if (ch < needCh) return { ok: false, reason: '该车型在第 ' + needCh + ' 章后开放（当前第 ' + ch + ' 章）' };
    if (s.vehicle.owned === id) return { ok: false, reason: '你已经拥有这辆车' };
    if (s.career.cash < def.cost) return { ok: false, reason: '现金不足，还差 ' + (def.cost - s.career.cash) };
    s.career.cash -= def.cost; s.vehicle.owned = id; s.vehicle.condition = 100; s.vehicle.fuel = 100; s.vehicle.mods = { engine: 0, armor: 0, stealth: 0 };
    s.career.alert = clamp(s.career.alert + def.alert, 0, 100);
    pushLog(s.career.log, '购车：' + def.name);
    return { ok: true, id, cost: def.cost, text: '购入' + def.name + '，停进私人车库' };
  }
  function upgradeVehicleMod(s, modId) {
    if (!s.vehicle.owned) return { ok: false, reason: '还没有车辆' };
    const def = D.VEHICLE_MODS.find(m => m.id === modId); if (!def) return { ok: false, reason: '没有这个改装件' };
    const lv = s.vehicle.mods[modId] || 0; if (lv >= 3) return { ok: false, reason: '该改装已满级' };
    const cost = def.cost * (lv + 1);
    if (s.career.cash < cost) return { ok: false, reason: '现金不足，还差 ' + (cost - s.career.cash) };
    s.career.cash -= cost; s.vehicle.mods[modId] = lv + 1;
    return { ok: true, mod: modId, level: lv + 1, cost, text: def.name + ' → Lv.' + (lv + 1) + ' · ' + def.effect };
  }
  const COMMUTE_SPOTS = {
    home: { name: '出租屋', x: 235, y: 500 }, police: { name: '幸福路派出所', x: 790, y: 500 }, studio: { name: '北街 15 号院片场', x: 1545, y: 500 },
    experience: { name: '深空科技体验馆', x: 1165, y: 500 }, wei: { name: '北街 21 号院', x: 1910, y: 500 }, welfare: { name: '幸福福利院旧址', x: 2330, y: 500 }
  };
  function vehicleScore(s) {
    const v = D.VEHICLES.find(x => x.id === s.vehicle.owned); if (!v) return null;
    const mods = s.vehicle.mods || {};
    return {
      convenience: v.convenience + (mods.engine || 0) * 2,
      stealth: clamp(v.stealth + (mods.stealth || 0) * 4, 0, 100),
      protection: clamp(v.protection + (mods.armor || 0) * 4, 0, 100),
      alert: v.alert, def: v
    };
  }
  function commute(s, destId) {
    if (!s.vehicle.owned) return { ok: false, reason: '还没有购买车辆' };
    const dest = COMMUTE_SPOTS[destId]; if (!dest) return { ok: false, reason: '未知目的地' };
    if (s.map !== 'realworld' && s.map !== 'indoor') return { ok: false, reason: '只能在表世界/车库驾车通勤' };
    if (s.vehicle.fuel < 10) return { ok: false, reason: '燃油不足，先去车库加油' };
    s.vehicle.fuel = Math.max(0, s.vehicle.fuel - 10);
    s.vehicle.trips = (s.vehicle.trips || 0) + 1; s.vehicle.lastDestination = destId;
    s.worldMinutes = normMinutes(s.worldMinutes + 10); s.gameHour = Math.floor(s.worldMinutes / 60) % 24;
    return { ok: true, dest: destId, x: dest.x, y: dest.y, name: dest.name, fuel: s.vehicle.fuel };
  }
  function serviceVehicle(s, mode) {
    if (!s.vehicle.owned) return { ok: false, reason: '还没有车辆' };
    if (mode === 'fuel') {
      if (s.vehicle.fuel >= 100) return { ok: false, reason: '油箱已满' };
      if (s.career.cash < 80) return { ok: false, reason: '现金不足' };
      s.career.cash -= 80; s.vehicle.fuel = 100; return { ok: true, text: '加满燃油 · 花费 80 现金' };
    }
    if (s.career.cash < 200) return { ok: false, reason: '现金不足' };
    s.career.cash -= 200; s.vehicle.condition = 100; return { ok: true, text: '车辆保养完成 · 花费 200 现金' };
  }
  function vehicleRiskFactor(s) {
    const v = vehicleScore(s);
    return v ? (1 - Math.min(0.35, (v.stealth || 0) * 0.008 + (v.protection || 0) * 0.004)) : 1;
  }

  // ============================================================
  // 现实经营 · 店铺 / 公司 / 雇员 / 项目 / 研发
  // ============================================================
  function companyLevelConfig(s) {
    const lvl = s.company.registered ? clamp(s.company.level || 1, 1, 4) : 0;
    return D.COMPANY_LEVELS.find(c => c.level === lvl) || D.COMPANY_LEVELS[0];
  }
  function storeDef(id) { return D.STORES.find(x => x.id === id); }
  function openStore(s, id) {
    const def = storeDef(id); if (!def) return { ok: false, reason: '没有这个创业方向' };
    if (chapterOf(s) < 4) return { ok: false, reason: '第四章起才开放开店创业（当前第 ' + chapterOf(s) + ' 章）' };
    if (s.company.stores.some(st => st.id === id)) return { ok: false, reason: '这家店已经开张' };
    if (s.career.cash < def.cost) return { ok: false, reason: '启动资金不足，还差 ' + (def.cost - s.career.cash) };
    s.career.cash -= def.cost; s.company.stores.push({ id, level: 1, openedDay: s.fusion.day });
    s.career.alert = clamp(s.career.alert + 3, 0, 100);
    pushLog(s.company.log, '开出第一家店：' + def.name);
    return { ok: true, id, cost: def.cost, text: '「' + def.name + '」开张 · 启动资金 -' + def.cost };
  }
  function upgradeStore(s, id) {
    const st = s.company.stores.find(x => x.id === id); if (!st) return { ok: false, reason: '尚未拥有这家店' };
    if (st.level >= 3) return { ok: false, reason: '店铺已升至最高规模' };
    const cost = Math.round((storeDef(id).cost || 3000) * 0.6 * st.level);
    if (s.career.cash < cost) return { ok: false, reason: '现金不足，还差 ' + (cost - s.career.cash) };
    s.career.cash -= cost; st.level++; return { ok: true, level: st.level, cost, text: storeDef(id).name + ' 扩店至 Lv.' + st.level };
  }
  function registerCompany(s) {
    if (s.company.registered) return { ok: false, reason: '公司已经注册' };
    if (chapterOf(s) < 4) return { ok: false, reason: '第四章起才开放公司注册' };
    if (!s.company.stores.length) return { ok: false, reason: '需要先开出一家稳定营收的店' };
    if (s.career.cash < 5000) return { ok: false, reason: '注册与验资需要 5000 现金' };
    s.career.cash -= 5000; s.company.registered = true; s.company.level = 1;
    pushLog(s.company.log, '公司注册成立 · 初创');
    return { ok: true, level: 1, text: '公司注册成立 · 初创 · 部门 1 / 雇员上限 2 / 项目并行 1' };
  }
  function addDepartment(s, deptId) {
    if (!s.company.registered) return { ok: false, reason: '注册公司后才能设部门' };
    const def = D.DEPARTMENTS.find(d => d.id === deptId); if (!def) return { ok: false, reason: '未知部门' };
    const cfg = companyLevelConfig(s);
    if (s.company.departments.length >= cfg.deptSlots) return { ok: false, reason: '当前公司等级最多设 ' + cfg.deptSlots + ' 个部门' };
    if (s.company.departments.includes(deptId)) return { ok: false, reason: '这个部门已经成立' };
    if (s.career.cash < 500) return { ok: false, reason: '部门筹备需要 500 现金' };
    s.career.cash -= 500; s.company.departments.push(deptId);
    return { ok: true, dept: deptId, text: def.name + '成立 · ' + def.desc };
  }
  function employeeCap(s) {
    if (s.company.registered) return companyLevelConfig(s).employeeCap;
    return s.company.stores.length ? 2 : 0;
  }
  function hireEmployee(s, roleId) {
    const def = D.EMPLOYEES.find(e => e.role === roleId); if (!def) return { ok: false, reason: '没有这个岗位' };
    if (!s.company.stores.length) return { ok: false, reason: '先有一家店或工作室，再考虑雇人' };
    if (roleId === 'researcher' && !s.company.registered) return { ok: false, reason: '研发员需要公司平台' };
    if (s.company.employees.length >= employeeCap(s)) return { ok: false, reason: '雇员已达当前上限（' + employeeCap(s) + '）' };
    const hire = s.company.disabled ? 0 : Math.round(def.hire * (s.company.departments.includes('hr') ? 0.9 : 1));
    if (s.career.cash < hire) return { ok: false, reason: '招聘与培训费不足：需要 ' + hire };
    s.career.cash -= hire;
    const uid = 'emp' + Date.now().toString(36) + Math.floor(Math.random() * 10000).toString(36);
    s.company.employees.push({ uid, role: roleId, name: def.name + ' ' + (s.company.employees.filter(e => e.role === roleId).length + 1), loyalty: 70, skill: 1 });
    return { ok: true, uid, cost: hire, text: '雇佣' + def.name + ' · 招聘培训费 -' + hire + ' · 每夜薪资 ' + def.salary };
  }
  function dismissEmployee(s, uid) {
    const idx = s.company.employees.findIndex(e => e.uid === uid); if (idx < 0) return { ok: false, reason: '没有这名雇员' };
    const e = s.company.employees.splice(idx, 1)[0]; return { ok: true, text: '已解雇 ' + e.name };
  }
  function startProject(s, projectId) {
    if (!s.company.registered) return { ok: false, reason: '注册公司后才能承接多夜项目流水线' };
    const def = D.PROJECTS.find(p => p.id === projectId); if (!def) return { ok: false, reason: '没有这个项目' };
    const cfg = companyLevelConfig(s);
    if (s.company.projects.length >= cfg.projectSlots) return { ok: false, reason: '项目并行已满（' + cfg.projectSlots + '）' };
    if (s.career.cash < def.cost) return { ok: false, reason: '项目垫资不足：需要 ' + def.cost };
    s.career.cash -= def.cost;
    const base = Math.round(def.base * (s.company.departments.includes('business') ? 1.08 : 1));
    s.company.projects.push({ uid: 'prj' + Date.now().toString(36) + Math.floor(Math.random() * 10000).toString(36), id: def.id, name: def.name, nightsLeft: def.nights, base, invested: def.cost });
    return { ok: true, id: def.id, nights: def.nights, cost: def.cost, text: '立项：' + def.name + ' · 垫资 -' + def.cost + ' · 周期 ' + def.nights + ' 夜' };
  }
  function companyUpgradeStatus(s) {
    if (!s.company.registered) return { ok: false, reason: '尚未注册公司' };
    const lvl = s.company.level || 1;
    if (lvl >= 4) return { ok: false, reason: '已经是集团' };
    if (lvl === 1) {
      if (s.company.monthRevenue < 1500) return { ok: false, reason: '月营收不足 1500（当前 ' + s.company.monthRevenue + '）' };
      if (s.career.rep < 20) return { ok: false, reason: '口碑不足 20（当前 ' + s.career.rep + '）' };
      return { ok: true, next: 2, nextName: '成长期', reason: '' };
    }
    if (lvl === 2) {
      if (s.company.monthRevenue < 3000) return { ok: false, reason: '月营收不足 3000（当前 ' + s.company.monthRevenue + '）' };
      if (s.career.rep < 40) return { ok: false, reason: '口碑不足 40（当前 ' + s.career.rep + '）' };
      if (s.career.cash < 20000) return { ok: false, reason: '现金不足 20000（当前 ' + s.career.cash + '）' };
      return { ok: true, next: 3, nextName: '中型', reason: '' };
    }
    if (s.company.stores.length < 2 && !(s.flags.film_upgraded || s.flags.real_truth || s.flags.family_restored)) return { ok: false, reason: '需要多家店铺或一部代表作' };
    if (s.career.rep < 60) return { ok: false, reason: '口碑不足 60（当前 ' + s.career.rep + '）' };
    return { ok: true, next: 4, nextName: '集团', reason: '' };
  }
  function upgradeCompany(s) {
    const st = companyUpgradeStatus(s); if (!st.ok) return { ok: false, reason: st.reason };
    s.company.level = st.next; pushLog(s.company.log, '公司升级：' + st.nextName);
    return { ok: true, level: st.next, name: st.nextName, text: '公司升级为「' + st.nextName + '」 · 部门上限 / 雇员上限 / 项目并行提升' };
  }
  function settleBusinessNight(s, rng) {
    rng = rng || Math.random;
    const report = { revenue: 0, expenses: 0, loss: 0, net: 0, lines: [], events: [], bankrupt: false };
    const c = s.company;
    if (!c.stores.length && !c.projects.length && !c.employees.length) return report;
    const clerks = c.employees.filter(e => e.role === 'clerk');
    const guards = c.employees.filter(e => e.role === 'security');
    const assistants = c.employees.filter(e => e.role === 'assistant');
    const clerkBonus = 1 + Math.min(0.8, clerks.reduce((a, e) => a + e.skill * 0.08, 0));
    let revenue = 0;
    for (const st of c.stores) {
      const def = storeDef(st.id); if (!def) continue;
      const r = Math.round(def.baseRevenue * (st.level === 1 ? 1 : st.level === 2 ? 1.35 : 1.75) * clerkBonus * (1 + Math.max(0, s.career.rep) / 500));
      revenue += r; report.lines.push(def.name + ' 营收 +' + r);
      report.expenses += def.operating;
    }
    const projectBase = (c.departments.includes('business') ? 1.08 : 1);
    for (let i = c.projects.length - 1; i >= 0; i--) {
      const p = c.projects[i]; p.nightsLeft--;
      if (p.nightsLeft <= 0) {
        const bonus = 1 + assistants.reduce((a, e) => a + e.skill * 0.04, 0) + Math.min(0.3, Math.max(0, s.career.rep) / 600);
        const r = Math.round(p.base * projectBase * bonus);
        revenue += r; report.lines.push(p.name + ' 交付 +' + r); c.projects.splice(i, 1); s.stats.projects = (s.stats.projects || 0) + 1;
      } else report.lines.push(p.name + ' 还需 ' + p.nightsLeft + ' 夜');
    }
    let wages = 0;
    for (const e of c.employees) { const def = D.EMPLOYEES.find(x => x.role === e.role); wages += def ? def.salary : 0; }
    report.expenses += wages;
    if (wages) report.lines.push('雇员薪资 -' + wages);
    if (c.departments.includes('hr')) { c.employees.forEach(e => { e.loyalty = Math.min(100, e.loyalty + 2); }); }
    // 现实风险事件：警戒、安防、部门、雇员、研发与车辆共同修正
    const hs = housingScores(s), rb = researchBonuses(s), vf = vehicleRiskFactor(s);
    const secDept = c.departments.includes('security') ? 0.88 : 1;
    const guardProtect = Math.min(0.35, guards.reduce((a, e) => a + e.skill * 0.08, 0));
    let risk = 0.06 + Math.floor((s.career.alert || 0) / 10) * 0.02;
    risk *= (1 - Math.min(0.6, hs.security * 0.005)) * (1 - rb.riskReduce) * secDept * (1 - guardProtect) * vf;
    if (c.stores.length && guards.length === 0 && !c.departments.includes('security')) risk += 0.04;
    risk = clamp(risk, 0.01, 0.6);
    if (rngv(rng) < risk) {
      const roll = rngv(rng);
      const rawLoss = Math.round((c.stores.length ? 180 : 80) + (s.career.alert || 0) * 6);
      let loss = rawLoss, title = roll < 0.45 ? '现实失窃' : roll < 0.8 ? '恶意破坏' : '跟踪骚扰';
      if (guards.length || c.departments.includes('security')) loss = Math.round(loss * 0.45);
      if (rb.escape) loss = Math.round(loss * 0.7);
      if (title === '跟踪骚扰') { s.career.sp = clamp(s.career.sp - 6, 0, s.career.spMax); report.events.push(title + '：现实精神 -6'); }
      else { report.loss += loss; report.events.push(title + '：损失现金 -' + loss); }
    }
    report.revenue = revenue; report.net = revenue - report.expenses - report.loss;
    c.monthRevenue = (c.monthRevenue || 0) + revenue; c.totalRevenue = (c.totalRevenue || 0) + revenue;
    if (c.monthRevenue > 0 && s.fusion.day % 30 === 0) c.monthRevenue = revenue; // 每 30 夜滚入新的“月营收”
    const beforeCash = s.career.cash;
    s.career.cash = money(s.career.cash + report.net);
    if (report.net < 0) {
      c.negativeNights = (c.negativeNights || 0) + 1;
      if (beforeCash + report.net < 0) {
        const owed = report.expenses + report.loss - (beforeCash + revenue);
        c.employees.forEach(e => { e.loyalty = Math.max(0, e.loyalty - 12); });
        report.events.push('现金流断裂：薪资与费用无法足额支付');
      }
    } else c.negativeNights = 0;
    if (c.negativeNights >= 3) {
      const assetValue = c.stores.reduce((a, st) => a + Math.round((storeDef(st.id).cost || 0) * 0.3 * st.level), 0);
      c.stores = []; c.projects = []; c.employees = []; c.departments = []; c.registered = false; c.level = 0; c.negativeNights = 0; c.bankruptcies = (c.bankruptcies || 0) + 1;
      s.career.cash = money(s.career.cash + assetValue); s.career.rep = 0;
      report.bankrupt = true; report.events.push('连续 3 夜净现金流为负：店铺与公司折价清算（资产 30% 回收 +' + assetValue + '），口碑清零');
      pushLog(c.log, '破产清算 · 可重新攒钱二次创业');
    } else if (report.net !== 0) pushLog(c.log, '第' + s.fusion.day + '夜结算 · 营收 +' + revenue + ' · 支出 -' + (report.expenses + report.loss) + ' · 净 ' + (report.net >= 0 ? '+' : '') + report.net);
    c.lastReport = report;
    return report;
  }

  // ============================================================
  // 研发
  // ============================================================
  function researchStatus(s, id) {
    const def = D.RESEARCH.find(r => r.id === id);
    if (!def) return { ok: false, reason: '没有这项科技' };
    const lv = researchLevel(s, id);
    if (lv >= def.max) return { ok: false, def, level: lv, reason: '已满级' };
    if (s.research.active) return { ok: false, def, level: lv, reason: '已有在研项目：' + ((D.RESEARCH.find(r => r.id === s.research.active.id) || {}).name || '') + '（剩 ' + s.research.active.left + ' 夜）' };
    if (def.prereq && researchLevel(s, def.prereq) < 1) return { ok: false, def, level: lv, reason: '需要前置科技 ' + ((D.RESEARCH.find(r => r.id === def.prereq) || {}).name || def.prereq) };
    if (chapterOf(s) < 2) return { ok: false, def, level: lv, reason: '第二章起才开放研发' };
    const high = ['E3', 'E4', 'E5', 'S3', 'A2', 'A3', 'I2', 'I3'].includes(id);
    if (high && !(s.company.registered || chapterOf(s) >= 4)) return { ok: false, def, level: lv, reason: '需要在第四章后拥有公司 / 研发平台' };
    if (high && !s.company.registered) return { ok: false, def, level: lv, reason: '高阶科技需要注册公司后才能承接' };
    if (s.career.cash < def.cash) return { ok: false, def, level: lv, reason: '现金不足，还差 ' + (def.cash - s.career.cash) };
    if (s.career.intel < def.intel) return { ok: false, def, level: lv, reason: '卷宗情报不足，还差 ' + (def.intel - s.career.intel) };
    return { ok: true, def, level: lv, reason: '' };
  }
  function startResearch(s, id, opts = {}) {
    const st = researchStatus(s, id); if (!st.ok) return { ok: false, reason: st.reason };
    const def = st.def;
    let useResent = !!opts.useResent;
    if (useResent && s.career.resent < 3) return { ok: false, reason: '用怨念残响加速需要 3 份残响' };
    s.career.cash -= def.cash; s.career.intel -= def.intel;
    if (useResent) s.career.resent -= 3;
    let left = def.nights;
    if (useResent) left = Math.max(1, left - 1);
    let twisted = false;
    if (useResent) {
      const brain = Math.max(0, P.effectiveAttr(s, 'brain'));
      const chance = Math.max(0.05, 0.30 - brain * 0.008 - researchBonuses(s).backlashReduce * 0.15 - (s.realEstate.secretRoom || 0) * 0.04);
      twisted = rngv(opts.rng || Math.random) < chance;
      if (twisted) s.research.twistedCount = (s.research.twistedCount || 0) + 1;
    }
    s.research.active = { id, left, startedDay: s.fusion.day, twisted };
    return { ok: true, id, left, twisted, cash: def.cash, intel: def.intel, text: '开始研发「' + def.name + '」· 周期 ' + left + ' 夜' + (twisted ? ' · 残响反噬：产物附带精神损耗词条' : '') };
  }
  function advanceResearchNight(s) {
    const a = s.research.active; if (!a) return null;
    const def = D.RESEARCH.find(r => r.id === a.id); if (!def) { s.research.active = null; return null; }
    let step = 1;
    if (s.company.departments && s.company.departments.includes('research')) step++;
    if (s.company.employees.some(e => e.role === 'researcher')) step++;
    a.left = Math.max(0, a.left - step);
    if (a.left <= 0) {
      const before = researchLevel(s, a.id); s.research.levels[a.id] = Math.min(def.max, before + 1);
      if (!s.research.completed.includes(a.id)) s.research.completed.push(a.id);
      s.stats.researchDone = (s.stats.researchDone || 0) + 1;
      const out = { id: a.id, name: def.name, level: s.research.levels[a.id], twisted: !!a.twisted };
      pushLog(s.company.log, '研发完成：' + def.name + ' Lv.' + out.level);
      s.research.active = null; return out;
    }
    return { id: a.id, name: def.name, left: a.left, active: true };
  }

  // ============================================================
  // 死亡 / 黑盒抹杀 / 夜晚结算
  // ============================================================
  function loseItem(s, kind, id, uid) {
    if (kind === 'consumable') {
      if ((s.inventory[id] || 0) <= 0) return null;
      s.inventory[id]--; return { label: (D.ITEMS[id] || {}).name || id, kind, id };
    }
    if (kind === 'weapon') {
      const w = s.weapons.find(x => x.uid === uid); if (!w) return null;
      const def = weaponDef(w.id); removeWeapon(s, uid);
      return { label: def.name + '（' + def.tierName + '）', kind, id: w.id };
    }
    return null;
  }
  function chooseLostItems(s, count, rng, opts = {}) {
    const lost = [], taken = new Set();
    const priority = [], secondary = [], rare = [];
    const cons = ['candle', 'soup', 'special', 'pupa'];
    for (const id of cons) {
      for (let i = 0; i < Math.min(3, s.inventory[id] || 0); i++) priority.push({ kind: 'consumable', id, key: 'c:' + id + ':' + i });
    }
    for (const w of s.weapons) {
      const def = weaponDef(w.id); if (def.kind === 'relic') continue;
      const item = { kind: 'weapon', id: w.id, uid: w.uid, key: 'w:' + w.uid };
      if (def.tier === 'white') priority.push(item);
      else if (def.tier === 'orange') rare.push(item);
      else secondary.push(item);
    }
    shuffle(priority, rng); shuffle(secondary, rng); shuffle(rare, rng);
    const rb = researchBonuses(s);
    const soulAnchor = rb.soulAnchor, guard = hasRelic(s, 'residual_guard');
    for (const it of secondary) {
      const def = weaponDef(it.id);
      const keepChance = soulAnchor ? 0.72 : 0.42;
      if (rngv(rng) >= keepChance) taken.add(it.key); // 被保留
    }
    const secAllowed = secondary.filter(it => !taken.has(it.key)).slice(0, Math.max(0, Math.ceil(secondary.length * 0.25)));
    const rareAllowed = rare.filter(() => rngv(rng) < (guard ? 0.01 : 0.04)).slice(0, 1);
    const pool = [...priority, ...secAllowed, ...rareAllowed];
    for (const it of pool) {
      if (lost.length >= count) break;
      if (taken.has('lost:' + it.key)) continue;
      const got = loseItem(s, it.kind, it.id, it.uid); if (got) { lost.push(got); taken.add('lost:' + it.key); }
    }
    return lost;
  }
  function applyDeathPenalty(s, opts = {}, rng = Math.random) {
    const blackbox = !!opts.blackbox, guard = hasRelic(s, 'residual_guard');
    const loss = { blackbox, itemsLost: [], attrsLost: [], evilGain: 0, permanent: [], message: '', day: s.fusion.day, night: true };
    if (blackbox) {
      s.blackboxMissPenaltyTriggered = true; s.stats.purges = (s.stats.purges || 0) + 1; s.fusion.purgeCount = (s.fusion.purgeCount || 0) + 1;
      s.blackboxWarnStage = 3;
      s.career.rep = Math.max(-100, s.career.rep - 20); s.career.pub = Math.max(-100, s.career.pub - 10);
      s.career.cash = Math.floor(money(s.career.cash) * 0.9); s.career.alert = clamp(s.career.alert + 20, 0, 100);
      s.company.employees.forEach(e => { e.loyalty = Math.max(0, e.loyalty - 25); });
      const quit = s.company.employees.filter(e => e.loyalty <= 10);
      s.company.employees = s.company.employees.filter(e => e.loyalty > 10);
      if (quit.length) loss.permanent.push('员工离职：' + quit.map(e => e.name).join('、'));
      if (s.realEstate.furniture.spiritual > 0) { s.realEstate.furniture.spiritual--; loss.permanent.push('灵性家具受损 ×1'); }
      s.company.negativeNights = (s.company.negativeNights || 0) + 1;
      loss.permanent.push('公司动荡：口碑 -20、现金 -10%、警戒 +20');
    } else {
      s.nightDeathCount = (s.nightDeathCount || 0) + 1;
      if (!s.fusion.tutorialDeath) s.fusion.tutorialDeath = true;
    }
    const evilGain = blackbox ? 20 : 6;
    s.attrs.evil = Math.min(9999, (s.attrs.evil || 0) + evilGain); loss.evilGain = evilGain;
    // 属性：随机 1–2 项（抹杀 2–3 项），每项 -2–4（抹杀 -4–8）；残念守护使扣减减半
    const keys = ['body', 'brain', 'charm', 'luck'];
    shuffle(keys, rng);
    const attrCount = blackbox ? randInt(rng, 2, 3) : randInt(rng, 1, 2);
    const floorMap = { body: 1, brain: 1, charm: -20, luck: 1 };
    for (const k of keys.slice(0, attrCount)) {
      let amt = blackbox ? randInt(rng, 4, 8) : randInt(rng, 2, 4);
      if (guard) amt = Math.max(1, Math.floor(amt / 2));
      const before = s.attrs[k], after = Math.max(floorMap[k], before - amt);
      if (after < before) { s.attrs[k] = after; loss.attrsLost.push({ key: k, name: (D.ATTRS.find(a => a.id === k) || {}).name || k, amount: before - after, before, after }); }
    }
    s.stats.attrsLost = (s.stats.attrsLost || 0) + loss.attrsLost.reduce((a, x) => a + x.amount, 0);
    // 装备与消耗品：普通白色武器与消耗品优先，蓝紫有概率，橙色传世遗物极低概率；拼图/文书/剧情信物永久排除
    let itemCount = blackbox ? randInt(rng, 4, 7) : randInt(rng, 2, 4);
    if (guard) itemCount = Math.max(0, itemCount - 1);
    loss.itemsLost = chooseLostItems(s, itemCount, rng, { blackbox });
    s.stats.itemsLost = (s.stats.itemsLost || 0) + loss.itemsLost.length;
    // 死亡后烛光/电池大幅损耗（不改精神，调用方负责回到 50）
    s.battery = Math.max(0, Math.round((s.battery || 0) * 0.25));
    s.sanity = Math.min(P.maxSanityFor(s), 50);
    s.fusion.resentActivity = clamp((s.fusion.resentActivity || 0) + (blackbox ? 35 : 12), 0, 100);
    loss.message = (blackbox ? '黑盒抹杀：' : '里世界死亡：') + '失去 ' + loss.itemsLost.length + ' 件物品，属性扣除 ' + loss.attrsLost.map(a => a.name + ' -' + a.amount).join('、') + '，恶念 +' + evilGain;
    s.fusion.lastLoss = loss;
    return loss;
  }
  function destroyEphemeralWeapons(s) {
    const gone = [];
    for (let i = s.weapons.length - 1; i >= 0; i--) {
      const w = s.weapons[i], def = weaponDef(w.id);
      if (def.tier === 'blue' || def.tier === 'purple') { gone.push({ id: w.id, name: def.name, tier: def.tier }); if (s.equipped.weapon === w.uid) { s.weapons.splice(i, 1); s.equipped.weapon = ''; s.weapon = 'bare'; s.weaponDurability = 0; } else s.weapons.splice(i, 1); }
    }
    if (s.equipped.weapon && !s.weapons.some(w => w.uid === s.equipped.weapon)) equipWeapon(s, '');
    return gone;
  }
  function finishNightSettlement(s, opts = {}, rng = Math.random) {
    rng = rng || Math.random;
    const ephemeralDestroyed = destroyEphemeralWeapons(s);
    const start = s.fusion.nightStart || { day: s.fusion.day, currency: s.currency, echoes: s.echoes.length, warm: s.career.warm, resent: s.career.resent, kills: s.stats.kills || 0, deaths: s.stats.deaths || 0, perm: Object.assign({}, s.permanentBuff), itemsLost: s.stats.itemsLost || 0, attrsLost: s.stats.attrsLost || 0, evil: s.attrs.evil || 0 };
    const deathsThisNight = s.nightDeathCount || 0;
    const spBefore = s.career.sp;
    const spLoss = Math.min(spBefore, 4 + deathsThisNight * 5 + (opts.extraSpLoss || 0));
    s.career.sp = clamp(s.career.sp - spLoss, 0, s.career.spMax);
    // 现实精神过低：下次登入开局 debuff（直接作用当前精神上限）
    if (s.career.sp < 30) { s.blackboxWarnStage = Math.max(s.blackboxWarnStage, 1); s.flags.sp_low_debuff = true; }
    else if (s.career.sp >= 30) s.flags.sp_low_debuff = false;
    // 扭曲研发词条：每夜现实精神 -2
    const twistedDrain = (s.research.twistedCount || 0) * 2;
    if (twistedDrain) s.career.sp = Math.max(0, s.career.sp - twistedDrain);
    const researchDone = advanceResearchNight(s);
    const business = settleBusinessNight(s, rng);
    if (!s.fusion.timeUnlocked && s.flags.tv_done) { s.fusion.timeUnlocked = true; s.fusion.tutorialCycle = true; }
    const unlockedNow = s.fusion.timeUnlocked;
    // 返回现实：推进到次日清晨（时间循环已解锁时）；未解锁仍回到傍晚，保留旧主线节奏
    if (unlockedNow) { s.worldMinutes = 6 * 60; advanceDayClock(s); }
    else { s.worldMinutes = 18 * 60 + 10; s.fusion.day = (s.fusion.day || 1) + 1; s.fusion.prepWarned = false; }
    s.gameHour = Math.floor(s.worldMinutes / 60) % 24; s.nightWindowActive = isNightWindow(s.worldMinutes);
    s.sanity = Math.min(P.maxSanityFor(s), s.sanity);
    s.nightDeathCount = 0;
    const permKeys = ['strBonus', 'mindBonus', 'charmBonus', 'luckBonus'];
    const permGain = permKeys.map(k => ({ key: k, amount: (s.permanentBuff[k] || 0) - ((start.perm && start.perm[k]) || 0) })).filter(x => x.amount !== 0);
    const settlement = {
      day: start.day, nightDeaths: deathsThisNight, timeUnlocked: unlockedNow, spLoss: spLoss + twistedDrain, twistedDrain,
      gains: {
        currency: Math.max(0, s.currency - start.currency), echoes: Math.max(0, s.echoes.length - start.echoes),
        warm: Math.max(0, s.career.warm - start.warm), resent: Math.max(0, s.career.resent - start.resent),
        kills: Math.max(0, (s.stats.kills || 0) - (start.kills || 0)), permanent: permGain
      },
      losses: {
        items: s.fusion.lastLoss && s.fusion.lastLoss.day === start.day ? s.fusion.lastLoss.itemsLost : [],
        attrs: s.fusion.lastLoss && s.fusion.lastLoss.day === start.day ? s.fusion.lastLoss.attrsLost : [],
        itemsLostTotal: Math.max(0, (s.stats.itemsLost || 0) - (start.itemsLost || 0)),
        attrsLostTotal: Math.max(0, (s.stats.attrsLost || 0) - (start.attrsLost || 0)),
        evilDelta: Math.max(0, (s.attrs.evil || 0) - (start.evil || 0))
      },
      ephemeralDestroyed, research: researchDone, business,
      realChanges: [
        s.career.sp < 30 ? '现实精神低于 30：噩梦侵袭，下一次开局精神 -15（已反映在精神上限）' : '现实精神稳定；可在休整期继续经营。',
        (s.attrs.evil || 0) >= 30 ? '恶念已高：现实异常与 NPC 排斥会更频繁。' : '恶念尚浅。'
      ]
    };
    s.fusion.recentSettlement = settlement;
    s.fusion.windowVisited = true; s.fusion.windowCountdownActive = false;
    s.fusion.nightStart = null;
    return settlement;
  }
  function blackboxPurge(s, rng) {
    const loss = applyDeathPenalty(s, { blackbox: true }, rng || Math.random);
    // 从里世界被强制抛回现实，并做一次紧急夜晚结算（不销毁普通遗物；蓝紫诅咒仍随离开销毁）
    destroyEphemeralWeapons(s);
    if (!s.fusion.timeUnlocked) s.fusion.timeUnlocked = true;
    s.map = 'realworld'; s.player.x = 235; s.player.y = 500; s.player.yaw = 0; s.player.pitch = 0; s.player.dirX = 0; s.player.dirY = -1;
    s.worldMinutes = 6 * 60; s.gameHour = 6; s.nightWindowActive = false;
    advanceDayClock(s);
    s.sanity = Math.min(P.maxSanityFor(s), 50);
    s.fusion.recentSettlement = {
      day: s.fusion.day, nightDeaths: s.nightDeathCount, timeUnlocked: true, spLoss: 0, twistedDrain: 0,
      gains: { currency: 0, echoes: 0, warm: 0, resent: 0, kills: 0, permanent: [] },
      losses: { items: loss.itemsLost, attrs: loss.attrsLost, itemsLostTotal: loss.itemsLost.length, attrsLostTotal: loss.attrsLost.reduce((a, x) => a + x.amount, 0), evilDelta: loss.evilGain },
      ephemeralDestroyed: [], research: null, business: null, realChanges: loss.permanent.concat([loss.message]), blackbox: true
    };
    s.nightDeathCount = 0;
    s.fusion.windowVisited = true; s.fusion.windowCountdownActive = false;
    return { loss, settlement: s.fusion.recentSettlement };
  }

  window.GameFusionRules = {
    clamp, round2, randInt, shuffle, pad2, fmtMinutes,
    chapterOf, normMinutes, isNightWindow, timePhase, untilMidnight, untilDawn, clockInfo, advanceClock, canEnterApartment, enterNight, waitForNight, advanceDayClock,
    weaponDef, hasWeapon, hasRelic, addWeapon, equipWeapon, getWeapon, removeWeapon, weaponDamageBonus, critChance, playerAttackDamage, durabilityLossChance,
    researchLevel, researchBonuses, housingScores, itemEffectBonus, housingComfort: P.housingComfort,
    archiveItems, archiveComplete, archiveTier, insightValue, insightTier, fileEvidence,
    syncStoryRewards, applyReward, rollDrops, registerEncounter, destroyEvidence, recordKill, blockReasonForReport,
    actingGrade, roleStatus, expressionMatch, auditionPreview, performAudition,
    buyFurniture, buyHome, upgradeRental, buildSecretRoom, buyVehicle, upgradeVehicleMod, serviceVehicle, commute, vehicleScore, vehicleRiskFactor, COMMUTE_SPOTS,
    companyLevelConfig, openStore, upgradeStore, registerCompany, addDepartment, employeeCap, hireEmployee, dismissEmployee, startProject, companyUpgradeStatus, upgradeCompany, settleBusinessNight,
    researchStatus, startResearch, advanceResearchNight,
    applyDeathPenalty, chooseLostItems, destroyEphemeralWeapons, finishNightSettlement, blackboxPurge
  };
})();
