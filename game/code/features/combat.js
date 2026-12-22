/* ============================================================
   融合版 · 即时近战战斗 / 怪物 AI / 武器耐久
   设计边界：不新增独立血条（怪物只显示执念护盾条），受击统一扣精神；
   怪物伤害/击杀在本地结算；全部帧判定走主循环 rAF dt。
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData, R = window.GameFusionRules, P = window.GameProgression, W = window.GameWorld;
  const ACT = {
    light: { cost: 15, windup: 0.22, active: 0.10, recover: 0.45, mul: 1.0 },
    heavy: { cost: 30, windup: 0.55, active: 0.12, recover: 0.70, mul: 1.85 },
    dodge: { cost: 20, windup: 0.08, active: 0.25, recover: 0.30, dist: 80 }
  };
  function dot(ax, ay, bx, by) { return ax * bx + ay * by; }
  function norm(x, y) { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
  function create(host) {
    const alertedOnce = {};
    let localNow = 0;

    function getS() { return host.getState(); }
    function getRt() { return host.getRuntime(); }
    function ensure(s, rt) {
      rt = rt || getRt();
      if (!rt.combat) rt.combat = { action: null, blocking: false, blockRecover: 0, buffer: null, bufferAt: -99, inCombatT: 0, lastActionAt: 0, lastHitAt: 0, lastIncoming: null, curseT: 0, debuff: 0 };
      if (!Array.isArray(rt.enemies)) rt.enemies = [];
      if (typeof rt.stamina !== 'number' || !Number.isFinite(rt.stamina)) rt.stamina = 100;
      rt.staminaMax = 100 + Math.floor(Math.max(0, P.effectiveAttr(s, 'body') - 4) * 1);
      rt.stamina = Math.max(0, Math.min(rt.staminaMax, rt.stamina));
      return rt.combat;
    }

    function hasWeapon(s) { const w = R.getWeapon(s); return w.id !== 'bare' && w.dur > 0; }
    function weaponOf(s) { return R.getWeapon(s); }

    function reset(opts) {
      const s = getS(), rt = getRt();
      if (opts && opts.keepStamina) { ensure(s, rt); } else { rt.staminaMax = 100 + Math.floor(Math.max(0, P.effectiveAttr(s, 'body') - 4) * 1); rt.stamina = rt.staminaMax; }
      rt.combat = { action: null, blocking: false, blockRecover: 0, buffer: null, bufferAt: -99, inCombatT: 0, lastActionAt: 0, lastHitAt: 0, lastIncoming: null, curseT: 0, debuff: 0 };
      rt.enemies = []; rt.enemySig = ''; rt.tvWraith = null; rt.myCombatAction = null;
    }

    function freeNear(x, y, r) {
      for (const off of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [45, 20], [-45, 20], [20, 36], [-20, 36]]) {
        const px = x + off[0], py = y + off[1];
        if (!host.collidesAt(px, py, r || 11, 'apartment')) return { x: px, y: py };
      }
      return { x, y };
    }
    function makeEnemy(def, x, y, opts = {}) {
      const s = getS(), rt = getRt();
      const pos = freeNear(x, y, 11);
      const act = s.fusion.resentActivity || 0;
      const scaleHp = 1 + (act / 100) * 0.5, scaleDmg = 1 + (act / 100) * 0.35;
      const uid = opts.uid || (def.id + ':' + (opts.slot !== undefined ? opts.slot : Math.floor(x) + ',' + Math.floor(y)) + ':d' + s.fusion.day);
      const enemy = {
        uid, defId: def.id, def, name: def.name, x: pos.x, y: pos.y, home: { x: pos.x, y: pos.y },
        hp: Math.round(def.hp * scaleHp), maxHp: Math.round(def.hp * scaleHp), baseDmg: def.baseDmg * scaleDmg,
        shield: def.shieldDurability || 0, maxShield: def.shieldDurability || 0, shieldBroken: !(def.shieldDurability > 0),
        floor: D.floorAtY(pos.y), state: 'patrol', alerted: false, boss: !!def.boss, elite: !!def.tier.includes('精英'),
        dormantBoss: !!def.boss && !opts.awake, attackT: 0, windup: opts.windup || 0, cooldown: 0.8 + Math.random() * 0.8,
        attackCd: def.attackCd || 1.8, range: def.range || 52, speed: def.moveSpeed || 70, aggro: def.aggro || 150,
        facing: opts.facing !== undefined ? opts.facing : Math.random() * Math.PI * 2, timer: 0, hitFlash: 0, dead: false, deadAt: 0,
        enraged: false, staggerT: 0, sneaked: false, passive: !!opts.passive, ranged: ['needle', 'eavesdropper', 'xuqin'].includes(def.id),
        phase: Math.random() * 6.28, calls: 0, bossMarked: false
      };
      rt.enemies.push(enemy);
      R.registerEncounter(s, def, false);
      return enemy;
    }
    function spawnEnemy(defId, x, y, opts) {
      const def = D.ENEMY_MAP[defId] || (D.ENEMIES.find(e => e.id === defId));
      if (!def) return null;
      const s = getS(), rt0 = getRt(); ensure(s, rt0);
      if (!rt0.enemySig) syncEntities(false);
      return makeEnemy(def, x, y, opts || {});
    }
    function floorSpawnDefs(f) {
      return D.ENEMIES.filter(e => e.category === 'alien' && !e.boss && ((e.floor || []).includes(f) || (f >= 6 && e.id === 'roamer')));
    }
    function syncEntities(force) {
      const s = getS(), rt = getRt(); ensure(s, rt);
      if (s.map !== 'apartment') { if (rt.enemies.length) { rt.enemies = []; rt.enemySig = ''; } rt.tvWraith = null; return; }
      const f = D.floorAtY(s.player.y);
      const fFlags = [s.fusion.day, f, s.fusion.combatUnlocked ? 1 : 0, s.fusion.timeUnlocked ? 1 : 0, s.flags.chenchen_saved ? 1 : 0, s.flags.meng_slain ? 1 : 0, s.flags.xq_slain ? 1 : 0, s.flags.yingyue_slain ? 1 : 0, s.flags.warden_slain ? 1 : 0, s.flags.family_restored ? 1 : 0, s.flags.xiaoba_slain ? 1 : 0, s.flags.warden_done ? 1 : 0, s.flags.mirror_done ? 1 : 0].join('|');
      const sig = fFlags + '|' + D.PATCHES.filter(p => s.flags[p.flag]).length;
      if (!force && sig === rt.enemySig) return;
      rt.enemySig = sig; rt.enemies = []; rt.enemiesFloor = f; rt.enemiesResetAt = Date.now();
      const t = D.floorTop(f);
      const addBoss = (id, x, y, active, opts) => {
        if (!active) return;
        const def = D.ENEMY_MAP[id]; if (!def) return;
        const e = makeEnemy(def, x, y, Object.assign({ uid: 'boss:' + id + ':d' + s.fusion.day, awake: false }, opts || {}));
        e.dormantBoss = true; return e;
      };
      if (f === 3) {
        addBoss('meng', 395, t + 322, !s.flags.meng_slain && !s.flags.case_meng && !s.flags.family_restored);
        addBoss('ku', 955, t + 300, !s.flags.chenchen_saved && !s.flags.ku_slain);
      } else if (f === 5) {
        addBoss('xuqin', 470, t + 322, !s.flags.xq_slain && !s.flags.xq_friend);
      } else if (f === 8) {
        addBoss('yingyue', 330, t + 320, !s.flags.yingyue_slain && !s.flags.yingyue_done);
      } else if (f === 9) {
        addBoss('warden', 380, t + 318, !s.flags.warden_slain && !s.flags.warden_done);
      } else if (f === 4) {
        const pat = D.PATCHES.filter(p => s.flags[p.flag]).length;
        addBoss('xiaoba', 430, t + 128, !s.flags.family_restored && !s.flags.xiaoba_slain && s.flags.warden_done && pat >= 7 && s.fusion.timeUnlocked);
      }
      if (!s.fusion.combatUnlocked) return;
      const pool = floorSpawnDefs(f); if (!pool.length) return;
      const count = (s.fusion.resentActivity >= 60 ? 3 : s.fusion.resentActivity >= 30 ? 2 : 1);
      const slots = [[220, t + 468], [840, t + 472], [650, t + 466]];
      for (let i = 0; i < Math.min(count, slots.length); i++) {
        const def = pool[Math.floor(Math.random() * pool.length)];
        const uid = 'spawn:' + def.id + ':f' + f + ':s' + i + ':d' + s.fusion.day;
        if (s.killedEnemyIds.includes(uid)) continue;
        makeEnemy(def, slots[i][0], slots[i][1], { uid, slot: i, passive: !hasWeapon(s) });
      }
    }

    function setAction(c, kind) {
      const cfg = ACT[kind];
      c.action = { kind, phase: 'telegraph', t: 0, windup: cfg.windup, active: cfg.active, recover: cfg.recover, mul: cfg.mul || 1, hitDone: false, dir: null, dist: cfg.dist || 0, moved: 0 };
      c.inCombatT = Math.max(c.inCombatT || 0, 3.2);
      c.buffer = null;
    }
    function staminaFail() {
      host.audio && host.audio.ui && host.audio.ui('deny');
      host.toast('体力耗尽，无法行动', 'red', '停止攻击或格挡片刻，体力会回复；奔跑时不会回复。');
      return { ok: false, reason: 'stamina' };
    }
    function dodgeDir(s) {
      const keys = (host.getUi() && host.getUi().keys) || {};
      const fwd = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0);
      const strafe = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
      if (fwd || strafe) {
        const yaw = Number(s.player.yaw) || 0;
        const fx = -Math.sin(yaw), fy = -Math.cos(yaw), rx = Math.cos(yaw), ry = -Math.sin(yaw);
        return norm(fwd * fx + strafe * rx, fwd * fy + strafe * ry);
      }
      const fx = Number(s.player.dirX) || 0, fy = Number(s.player.dirY) || -1;
      return norm(-fx, -fy);
    }
    function canDodgeCancel(c) {
      const a = c.action;
      return !!(a && a.kind === 'light' && a.phase === 'recover' && a.t >= a.recover - 0.15);
    }
    function startDodge(s, rt, c) {
      const cost = Math.round(ACT.dodge.cost * (weaponOf(s).id === 'warden_coat' ? 1.2 : 1));
      if (rt.stamina < cost) return staminaFail();
      rt.stamina -= cost; c.blocking = false; c.blockRecover = 0;
      setAction(c, 'dodge'); c.action.dir = dodgeDir(s); c.action.cost = cost;
      return { ok: true, action: 'dodge', cost };
    }
    function startAttack(s, rt, c, type) {
      const cfg = ACT[type]; if (!cfg) return { ok: false, reason: 'unknown' };
      if (rt.stamina < cfg.cost) return staminaFail();
      if (!s.map || s.map !== 'apartment') {
        // 表世界也可以练手挥动，但没有里世界怪物可命中
      }
      rt.stamina -= cfg.cost; c.blocking = false; c.blockRecover = 0;
      setAction(c, type);
      const w = weaponOf(s);
      if (c.action) c.action.weaponUid = w.uid;
      return { ok: true, action: type, cost: cfg.cost };
    }
    function bufferOrStart(type, opts) {
      opts = opts || {};
      const s = getS(), rt = getRt(), c = ensure(s, rt), ui = host.getUi();
      if (!ui || ui.screen !== 'playing' || ui.modal || ui.dialog || rt.dying) return { ok: false, reason: 'busy' };
      if (rt.noLook && rt.noLook.active) return tryBreakNoLook();
      if (c.action) {
        if (type === 'dodge' && canDodgeCancel(c)) return startDodge(s, rt, c);
        // 输入缓冲 120ms：在动作末尾附近的请求会记录，动作结束后自动尝试；同帧重复输入不叠加
        const remain = c.action.phase === 'recover' ? Math.max(0, c.action.recover - c.action.t) : Math.max(0, c.action.windup - c.action.t + c.action.active + c.action.recover);
        if (!opts.noBuffer && remain <= 0.20) { c.buffer = type; c.bufferAt = localNow; return { ok: true, buffered: true, action: type }; }
        return { ok: false, reason: 'busy' };
      }
      ensureStamina(s, rt);
      return type === 'dodge' ? startDodge(s, rt, c) : startAttack(s, rt, c, type);
    }
    function input(type, opts) {
      if (type === 'dodge') return bufferOrStart('dodge', opts);
      if (type === 'light' || type === 'heavy') return bufferOrStart(type, opts);
      if (type === 'blockDown') return blockDown();
      if (type === 'blockUp') { blockUp(); return { ok: true }; }
      return { ok: false, reason: 'unknown' };
    }
    function blockDown() {
      const s = getS(), rt = getRt(), c = ensure(s, rt), ui = host.getUi();
      if (!ui || ui.screen !== 'playing' || ui.modal || ui.dialog || rt.dying) return { ok: false, reason: 'busy' };
      if (c.action) return { ok: false, reason: 'busy' };
      if (c.blocking) return { ok: true, blocking: true };
      if (rt.stamina < 12) return staminaFail();
      rt.stamina -= 12; c.blocking = true; c.blockRecover = 0; c.inCombatT = Math.max(c.inCombatT || 0, 2.5);
      host.audio && host.audio.ui && host.audio.ui('click');
      return { ok: true, blocking: true, cost: 12 };
    }
    function blockUp() {
      const c = getRt().combat; if (!c) return;
      if (c.blocking) { c.blocking = false; c.blockRecover = 0.20; }
    }
    function ensureStamina(s, rt) {
      rt.staminaMax = 100 + Math.floor(Math.max(0, P.effectiveAttr(s, 'body') - 4) * 1);
      rt.stamina = Math.max(0, Math.min(rt.staminaMax, rt.stamina));
    }

    function nearestEnemies(s, rt) {
      const p = s.player;
      return rt.enemies.filter(e => !e.dead && D.floorAtY(e.y) === D.floorAtY(p.y)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    }
    function applyDamageToEnemy(s, rt, e, raw, opts) {
      opts = opts || {};
      const def = e.def;
      // 防御是系数换算出的固定减免（不是叠乘减伤），护盾独立吸收；溢出的伤害直接进入耐久（机制击穿）
      const defense = (def.defCoeff || 0) * 15;
      const dealt = Math.max(1, raw - defense);
      e.alerted = true; e.dormantBoss = false; e.passive = false; e.hitFlash = 1; e.lastHitAt = Date.now();
      if (opts.sneak) { e.sneaked = true; e.staggerT = Math.max(e.staggerT || 0, 0.7); if (!alertedOnce['sneak']) { alertedOnce['sneak'] = true; host.toast('偷袭命中', 'gold', '未察觉时从背后出手：伤害 ×2，并打出大额硬直。'); } }
      let remain = dealt, shieldBefore = e.shield;
      if (e.shield > 0) {
        const absorb = Math.min(e.shield, remain); e.shield -= absorb; remain -= absorb;
        if (e.shield <= 0 && !e.shieldBroken) { e.shieldBroken = true; host.toast('执念护盾碎裂', 'gold', '足够高的单次输出把它打穿了——机制阶段被跳过。'); host.hitFx && host.hitFx('break', e.name, true); }
      }
      if (remain > 0) e.hp = Math.max(0, e.hp - remain);
      const stag = opts.heavy ? 0.55 : opts.sneak ? 0.7 : 0.28;
      if (e.hp > 0) { e.state = 'stagger'; e.attackT = 0; e.staggerT = Math.max(e.staggerT || 0, stag); }
      e.phaseWeapon = opts.weapon;
      host.hitFx && host.hitFx(opts.crit ? 'crit' : opts.heavy ? 'heavy' : 'light', (opts.crit ? '暴击 ' : '') + Math.round(dealt) + (e.shield > 0 || shieldBefore > 0 ? '（护盾 ' + Math.round(e.shield) + '）' : ''), !!opts.crit);
      if (e.boss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.35) {
        e.enraged = true; host.toast(e.name + ' · 狂暴', 'red', '残血让它攻速与伤害提升；用减伤、格挡或更高输出压过去。');
      }
      rt.combat.lastHitAt = Date.now();
      if (e.hp <= 0) killEnemy(s, rt, e, opts);
      return dealt;
    }
    function killEnemy(s, rt, e, opts) {
      if (e.dead) return;
      e.dead = true; e.deadAt = Date.now();
      const def = e.def;
      const saved = e.uid;
      const res = R.recordKill(s, def, { uid: e.uid, rng: Math.random });
      if (!res.ok && res.dup) { host.toast('目标已溃散', 'teal', ''); return; }
      const kind = def.category === 'specter' ? 'gold' : 'teal';
      host.toast('击杀 · ' + def.name, kind, (res.drops || []).join(' · ') || '它化成一团黑雾');
      if (def.category === 'alien' && (res.drops || []).some(x => x.includes('残响') || x.includes('武器') || x.includes('刀') || x.includes('棍'))) {
        // 已是掉落提示，不重复刷屏
      }
      host.hitFx && host.hitFx('kill', def.name, true);
      host.audio && host.audio.ui && host.audio.ui('good');
      host.save(false);
      if (res.ending === 'slaughter' && host.showSlaughterEnding) host.showSlaughterEnding(res);
    }
    function consumeDurability(s, rt, kind, opts) {
      opts = opts || {};
      const w = weaponOf(s); if (!w.uid || !w.inst) return false;
      const def = w.def;
      const luck = P.effectiveAttr(s, 'luck');
      let quantity = 1;
      if (kind === 'block') quantity = def.blockGuard ? 0.6 : 1;
      const luckPreserve = Math.random() * 100 < Math.max(0, luck);
      const researchPreserve = Math.random() > R.durabilityLossChance(s);
      if (luckPreserve || researchPreserve) return false;
      w.inst.dur = Math.max(0, w.inst.dur - quantity); s.weaponDurability = w.inst.dur;
      if (w.inst.dur <= 0) {
        const name = def.name; R.removeWeapon(s, w.uid);
        host.toast(name + ' 碎裂了', 'red', def.repair === false ? '诅咒武器不可修复，已从武器栏消失。' : '普通武器可在 1044 工具台用 2 零件修复。');
        host.audio && host.audio.ui && host.audio.ui('fail');
      }
      return w.inst.dur <= 0;
    }
    function collectHitTargets(s, rt, reach) {
      const p = s.player, out = [];
      const fx = Number(p.dirX) || 0, fy = Number(p.dirY) || -1;
      for (const e of rt.enemies) {
        if (e.dead) continue;
        if (D.floorAtY(e.y) !== D.floorAtY(p.y)) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d > reach + (e.radius || 12)) continue;
        const dtv = d < 1 ? 1 : dot(dx / d, dy / d, fx, fy);
        if (dtv < 0.1) continue;
        out.push({ e, dist: d, dot: dtv });
      }
      out.sort((a, b) => a.dist - b.dist);
      return out;
    }
    function resolvePlayerHit(s, rt, c) {
      const a = c.action; if (!a || a.hitDone) return; a.hitDone = true;
      const heavy = a.kind === 'heavy';
      const w = weaponOf(s);
      const reach = (a.kind === 'dodge' ? 0 : (w.def.range || 56)) + (heavy ? 6 : 0);
      const targets = collectHitTargets(s, rt, reach);
      let hitAny = false;
      if (a.kind !== 'dodge') {
        ensureStamina(s, rt);
        const critRoll = R.playerAttackDamage(s, { weaponMul: a.mul, forceCrit: undefined, rng: Math.random });
        const crit = critRoll.crit;
        const useCrit = crit;
        for (const t of targets) {
          const e = t.e;
          const sneak = !e.alerted && !e.dormantBoss && !e.passive || (!e.alerted && e.dormantBoss && e.hp === e.maxHp);
          const roll = R.playerAttackDamage(s, { weaponMul: a.mul, sneak, forceCrit: useCrit, rng: Math.random, skillMul: 1 + (host.skillLevel('butcher') || 0) * 0.06 });
          applyDamageToEnemy(s, rt, e, roll.raw, { heavy, crit: useCrit, sneak, weapon: w.def });
          hitAny = true;
          if (w.def.curse > 0 && e.def.category === 'specter') {
            const cost = w.def.tier === 'purple' ? 4 : 2;
            s.sanity = Math.max(0, s.sanity - cost);
            host.toast('诅咒反噬', 'red', w.def.name + ' 撕扯着你的精神 -' + cost + '（攻击悲剧亡魂的代价更高）');
          }
        }
        rt.combat.lastSwing = { at: Date.now(), hit: hitAny, heavy, crit, targets: targets.length };
        host.audio && host.audio.ui && host.audio.ui(hitAny ? 'click' : 'deny');
        consumeDurability(s, rt, 'swing');
      }
      // 44 台暴动：玩家可强杀 TV 怨灵直接终结事件
      if (a.kind !== 'dodge' && rt.tvWraith && !rt.tvWraith.dead) {
        const tw = rt.tvWraith, dx = tw.x - s.player.x, dy = tw.y - s.player.y, d = Math.hypot(dx, dy);
        const fx = Number(s.player.dirX) || 0, fy = Number(s.player.dirY) || -1;
        if (d <= reach + 48 && (d < 1 || dot(dx / d, dy / d, fx, fy) >= 0)) {
          const roll = R.playerAttackDamage(s, { weaponMul: a.mul, forceCrit: undefined, rng: Math.random });
          const defense = tw.def.defCoeff * 15, dealt = Math.max(1, Math.round(roll.raw - defense));
          let remain = dealt; if (tw.shield > 0) { const ab = Math.min(tw.shield, remain); tw.shield -= ab; remain -= ab; if (!tw.shield) tw.shieldBroken = true; }
          if (remain > 0) tw.hp = Math.max(0, tw.hp - remain);
          host.hitFx && host.hitFx(roll.crit ? 'crit' : 'heavy', 'TV怨灵 -' + dealt, roll.crit);
          if (tw.hp <= 0) {
            tw.dead = true;
            const res = R.recordKill(s, tw.def, { uid: tw.uid, rng: Math.random });
            host.toast('强杀 · TV 怨灵', 'gold', (res.drops || []).join(' · ') || '雪花屏彻底黑了下去');
            if (host.onTvWraithSlain) host.onTvWraithSlain(tw, res);
            rt.tvWraith = null;
          }
        }
      }
    }
    function moveEnemy(e, nx, ny) {
      if (!host.collidesAt(nx, e.y, 11, 'apartment')) e.x = nx;
      if (!host.collidesAt(e.x, ny, 11, 'apartment')) e.y = ny;
    }
    function enemyAttack(s, rt, e) {
      const p = s.player, dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
      const ranged = e.ranged && dist > e.range + 8;
      const maxRange = ranged ? 200 : e.range + 20;
      if (dist > maxRange) { rt.combat.lastIncoming = { at: Date.now(), name: e.name, missed: true }; return; }
      if (ranged && !host.hasLOS(e.x, e.y, p.x, p.y, 'apartment')) { rt.combat.lastIncoming = { at: Date.now(), name: e.name, missed: true }; return; }
      let mul = 1;
      if (e.enraged) mul *= 1.18;
      // 每第 3 次出手为“重击”，前摇更长、伤害更高
      e.calls = (e.calls || 0) + 1;
      const isHeavy = !ranged && e.calls % 3 === 0;
      if (isHeavy) mul *= 1.22;
      const fx = Number(p.dirX) || 0, fy = Number(p.dirY) || -1;
      const front = dist < 1 ? 0 : dot(-dx / dist, -dy / dist, fx, fy);
      const c = rt.combat;
      let blocked = false, raw = e.baseDmg * mul;
      if (c.blocking && c.blockRecover <= 0 && front >= 0.15) {
        // 正面普通攻击可格挡，灵异攻击穿透更多
        const spectral = e.def.category === 'specter' || ['tv_wraith', 'ku', 'meng', 'xuqin', 'yingyue', 'warden', 'xiaoba', 'faceless'].includes(e.def.id);
        const w = weaponOf(s);
        blocked = true;
        if (spectral) raw *= 0.78;
        else raw *= w.def.blockGuard ? 0.25 : 0.35;
        consumeDurability(s, rt, 'block');
      }
      const actual = host.damageSanity(Math.max(1, raw), e.def.id === 'ku' ? 'child' : 'ghost');
      rt.combat.lastIncoming = { at: Date.now(), name: e.name, amount: actual, blocked, ranged, heavy: isHeavy };
      if (!blocked) {
        host.stageShake && host.stageShake();
        host.hitFx && host.hitFx('hurt', e.name + (isHeavy ? ' · 重击' : ''), false);
      } else {
        host.audio && host.audio.ui && host.audio.ui('click');
        host.toast('格挡成功', 'teal', '抵住了' + e.name + '的' + (ranged ? '远程攻击' : '正面攻击') + '，武器耐久 -1。');
      }
    }
    function updateEnemies(dt, time) {
      const s = getS(), rt = getRt(), p = s.player, c = rt.combat, now = Date.now();
      if (s.map !== 'apartment') return;
      const dangerPause = (rt.tvRitual && rt.tvRitual.active && !rt.tvRitual.rioting) || (rt.hideEvent && rt.hideEvent.active) || (rt.noLook && rt.noLook.active) || rt.dying;
      const armed = hasWeapon(s);
      const fNow = D.floorAtY(p.y), ly = p.y - D.floorTop(fNow);
      const inSafeRoom = fNow === 4 && p.x < 590 && ly < 390;
      const hideLv = host.skillLevel('hide');
      const actingBuff = host.buffActive && host.buffActive('acting');
      let anyEngaged = false;
      for (const e of rt.enemies) {
        if (e.dead) continue;
        e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt * 4);
        e.cooldown = Math.max(0, (e.cooldown || 0) - dt);
        if (dangerPause) continue;
        const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
        // 游荡的外来畸变只有在玩家亮出武器后才主动进入战斗；Boss 在第一次被攻击前保持休眠
        const canHostile = e.boss ? e.alerted : (armed || e.alerted);
        if (!e.alerted && canHostile && !inSafeRoom) {
          let eff = e.aggro;
          if (s.crouch) eff *= hideLv > 0 ? (0.40 - 0.06 * (hideLv - 1)) : 0.62;
          if (!host.lightOn()) eff *= 0.75;
          if (actingBuff) eff *= 0.75;
          const los = host.hasLOS(e.x, e.y, p.x, p.y, 'apartment');
          if (dist < eff && los) {
            e.alerted = true; e.dormantBoss = false; e.state = 'chase';
            if (!alertedOnce[e.defId]) { alertedOnce[e.defId] = true; host.toast('它发现你了 · ' + e.name, 'red', e.def.category === 'specter' ? '悲剧亡魂被惊动：可以选择战斗、逃跑，或用剧情方式化解。' : '挥刀会进入交战；格挡、闪避和体力管理决定生死。'); host.audio && host.audio.stinger && host.audio.stinger(); }
          }
        }
        if (!e.alerted) {
          // 未警觉：在出生点附近小幅巡逻
          e.phase += dt; e.state = 'patrol';
          if (dist < 420) {
            const tx = e.home.x + Math.cos(e.phase * 0.35) * 26, ty = e.home.y + Math.sin(e.phase * 0.35) * 12;
            const mv = norm(tx - e.x, ty - e.y), sp = (e.def.moveSpeed || 70) * 0.16 * dt;
            moveEnemy(e, e.x + mv.x * sp, e.y + mv.y * sp);
          }
          continue;
        }
        anyEngaged = true;
        e.facing = Math.atan2(dy, dx);
        if (e.state === 'stagger') {
          e.staggerT = Math.max(0, (e.staggerT || 0) - dt);
          if (e.staggerT <= 0) e.state = 'chase';
          continue;
        }
        if (e.state === 'telegraph') {
          e.attackT += dt;
          if (e.attackT >= e.windup) { enemyAttack(s, rt, e); e.state = 'recover'; e.timer = e.attackCd * (e.enraged ? 0.45 : 0.55); e.attackT = 0; }
          continue;
        }
        if (e.state === 'recover') {
          e.timer -= dt;
          if (e.timer <= 0) { e.state = 'chase'; }
          continue;
        }
        // chase / search
        if (dist > e.aggro * 2.4 && e.state === 'chase') { e.state = 'search'; e.timer = 2.2; e.lastKnown = { x: p.x, y: p.y }; }
        if (e.state === 'search') {
          e.timer -= dt;
          const target = e.lastKnown || e.home, mv = norm(target.x - e.x, target.y - e.y), sp = e.speed * 0.55 * dt;
          if (dist < 10) { e.timer -= dt; } else moveEnemy(e, e.x + mv.x * sp, e.y + mv.y * sp);
          if (e.timer <= 0) { e.alerted = e.boss; e.state = e.alerted ? 'chase' : 'patrol'; }
          continue;
        }
        const desired = e.ranged ? e.range + 52 : e.range;
        if (dist > desired) {
          const mv = norm(dx, dy), sp = e.speed * (e.enraged ? 1.22 : 1) * (e.boss ? 0.86 : 1) * dt;
          moveEnemy(e, e.x + mv.x * sp, e.y + mv.y * sp);
        } else if (!e.ranged && dist < e.range * 0.55 && dist > 1) {
          const mv = norm(-dx, -dy), sp = e.speed * 0.35 * dt; moveEnemy(e, e.x + mv.x * sp, e.y + mv.y * sp);
        }
        if (e.cooldown <= 0 && ((e.ranged && dist <= 200 && dist >= e.range * 0.6 && host.hasLOS(e.x, e.y, p.x, p.y, 'apartment')) || (!e.ranged && dist <= e.range + 12))) {
          e.state = 'telegraph'; e.attackT = 0;
          const brain = Math.max(0, P.effectiveAttr(s, 'brain') - 6);
          e.windup = (e.def.windup || 0.7) * (1 + Math.min(0.35, brain * 0.02));
          e.cooldown = e.attackCd;
        }
      }
      if (anyEngaged) c.inCombatT = Math.max(c.inCombatT || 0, 0.5);
      rt.enemies = rt.enemies.filter(e => !e.dead);
    }
    function updateTvWraith(s, rt) {
      const tr = rt.tvRitual;
      if (!(tr && tr.active && tr.rioting && rt.tvGhost)) { if (rt.tvWraith) rt.tvWraith = null; return; }
      if (!rt.tvWraith) {
        const def = D.ENEMY_MAP.tv_wraith;
        rt.tvWraith = { uid: 'tv:' + (tr.startedAt || Date.now()), def, hp: def.hp, maxHp: def.hp, shield: def.shieldDurability, maxShield: def.shieldDurability, shieldBroken: false, dead: false, x: rt.tvGhost.x, y: rt.tvGhost.y };
        R.registerEncounter(s, def, false);
      }
      rt.tvWraith.x = rt.tvGhost.x; rt.tvWraith.y = rt.tvGhost.y;
    }

    function tick(dt, time) {
      const s = getS(), rt = getRt(); if (!s || !rt) return;
      localNow = time || (Date.now() / 1000);
      const c = ensure(s, rt);
      rt.staminaMax = 100 + Math.floor(Math.max(0, P.effectiveAttr(s, 'body') - 4) * 1);
      syncEntities(false);
      updateTvWraith(s, rt);
      if (s.map !== 'apartment' || rt.dying) { rt.combat.inCombatT = 0; return; }
      const ui = host.getUi();
      // 体力回复：静止 18/s，未交战时慢走 9/s，奔跑或战斗中不回复
      const keys = (ui && ui.keys) || {};
      const sprinting = !!(keys.ShiftLeft || keys.ShiftRight) && !s.crouch && s.player.moving;
      if (!c.action && !c.blocking && c.inCombatT <= 0) {
        if (!s.player.moving) rt.stamina += 18 * dt;
        else if (!sprinting) rt.stamina += 9 * dt;
      }
      rt.stamina = Math.min(rt.staminaMax, Math.max(0, rt.stamina));
      // 诅咒 / 传世遗物代价
      const w = weaponOf(s);
      if (w.uid && w.def.curse > 0) {
        const brainBonus = Math.max(0, P.effectiveAttr(s, 'brain') - 6) * 0.04 + R.researchBonuses(s).backlashReduce * 0.6 + P.researchLevel(s, 'S3') * 0.1;
        let rate = w.id === 'soul_cleaver' ? 0.35 : (w.def.tier === 'purple' ? 0.02 : 0.015) * w.def.curse;
        rate *= Math.max(0.25, 1 - Math.min(0.75, brainBonus));
        s.sanity = Math.max(0, s.sanity - rate * dt);
      }
      // 玩家动作推进
      if (c.blockRecover > 0) c.blockRecover = Math.max(0, c.blockRecover - dt);
      if (c.action) {
        const a = c.action; a.t += dt;
        if (a.kind === 'dodge') {
          if (a.phase === 'telegraph') { if (a.t >= a.windup) { a.phase = 'active'; a.t = 0; } }
          else if (a.phase === 'active') {
            const step = Math.min(a.dist - a.moved, a.dist / a.active * dt);
            const nx = s.player.x + a.dir.x * step, ny = s.player.y + a.dir.y * step;
            if (!host.collidesAt(nx, s.player.y, 13, s.map)) s.player.x = nx;
            if (!host.collidesAt(s.player.x, ny, 13, s.map)) s.player.y = ny;
            a.moved += step;
            if (a.t >= a.active) { a.phase = 'recover'; a.t = 0; }
          } else if (a.t >= a.recover) { c.action = null; rt.myCombatAction = null; }
        } else if (a.kind === 'light' || a.kind === 'heavy') {
          if (a.phase === 'telegraph') {
            if (a.t >= a.windup) { a.phase = 'active'; a.t = 0; resolvePlayerHit(s, rt, c); }
          } else if (a.phase === 'active') {
            if (a.t >= a.active) { a.phase = 'recover'; a.t = 0; }
          } else {
            if (a.t >= a.recover || (c.buffer === 'dodge' && a.t >= a.recover - 0.15)) {
              const buf = c.buffer, bufAt = c.bufferAt; c.action = null; rt.myCombatAction = null;
              if (buf && localNow - bufAt <= 0.25) {
                c.buffer = null;
                if (buf === 'dodge') { const r = startDodge(s, rt, c); if (!r.ok) {} }
                else { ensureStamina(s, rt); const r = startAttack(s, rt, c, buf); }
              }
            }
          }
        }
      } else if (c.buffer && localNow - c.bufferAt <= 0.12) {
        const buf = c.buffer; c.buffer = null;
        if (buf === 'dodge') { const r = startDodge(s, rt, c); if (!r.ok) {} }
        else { const r = startAttack(s, rt, c, buf); if (!r.ok) {} }
      } else if (c.buffer && localNow - c.bufferAt > 0.12) c.buffer = null;
      rt.myCombatAction = c.action ? (c.action.kind + ':' + c.action.phase) : (c.blocking ? 'block' : null);
      if (c.action || c.blocking) c.inCombatT = Math.max(c.inCombatT || 0, 2.5);
      if (c.blocking && rt.stamina <= 0) { c.blocking = false; c.blockRecover = 0.2; }
      if (c.inCombatT > 0) c.inCombatT = Math.max(0, c.inCombatT - dt);
      updateEnemies(dt, time);
      // 玩家倒地检查由主循环的 sanity<=0 负责；敌方攻击可能已使其归零
      const mindSan = P.maxSanityFor(s); if (s.sanity > mindSan) s.sanity = mindSan;
    }
    function moveMul() {
      const rt = getRt(); if (!rt) return 1; const c = rt.combat || {};
      let m = 1;
      if (c.action) {
        if (c.action.kind === 'dodge') m = 0;
        else if (c.action.phase === 'recover') m = 0.45;
        else m = 0.25;
      } else if (c.blocking) m = 0.35;
      if (weaponOf(getS()).id === 'warden_coat') m *= 0.92;
      return m;
    }
    function inCombat() { const rt = getRt(); if (!rt) return false; return !!(rt.combat && (rt.combat.inCombatT > 0 || rt.combat.action || rt.combat.blocking)) || !!(rt.enemies && rt.enemies.some(e => !e.dead && e.alerted)); }
    function isDodging() { const c = getRt().combat; return !!(c && c.action && c.action.kind === 'dodge'); }
    function nearestThreat(s, rt) {
      s = s || getS(); rt = rt || getRt(); const p = s.player; let best = null, bd = Infinity;
      for (const e of rt.enemies || []) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
      return best ? { enemy: best, dist: bd } : null;
    }
    function repairOptions(s) {
      const out = [];
      for (const w of s.weapons || []) {
        const def = R.weaponDef(w.id); if (!def.repair || w.dur >= def.durability) continue;
        out.push({ id: 'repair_' + w.uid, label: '修复 ' + def.name + '（耐久 ' + w.dur + '/' + def.durability + ' · 2 零件）', enabled: s.neighbors.scraps >= 2, run: () => {
          if (s.neighbors.scraps < 2) return false;
          s.neighbors.scraps -= 2; w.dur = Math.min(def.durability, w.dur + 8); if (s.equipped.weapon === w.uid) s.weaponDurability = w.dur; return true;
        } });
      }
      return out;
    }
    function equipWeapon(uid) {
      const s = getS(); const res = R.equipWeapon(s, uid);
      if (res.ok) { host.toast('已装备 ' + (uid ? res.weapon.name : '徒手'), 'teal', uid ? '伤害 ' + res.weapon.damage + ' · 耐久 ' + (R.getWeapon(s).dur || 0) + '/' + res.weapon.durability : '没有武器时无法主动挑衅游荡怪物'); host.save(false); host.updateHUD(true); }
      else { host.toast(res.reason || '无法装备', 'red'); host.audio && host.audio.ui && host.audio.ui('deny'); }
      return res;
    }
    function breakStatus(s) {
      const grade = R.getWeapon(s), power = R.playerAttackDamage(s, { forceCrit: true, rng: Math.random }).raw;
      return { ready: P.maxSanityFor(s) >= 130 && power >= 55, power: Math.round(power), needPower: 55, maxSanity: P.maxSanityFor(s), needSanity: 130 };
    }
    function tryBreakNoLook() {
      const s = getS(), rt = getRt(), st = breakStatus(s);
      if (!(rt.noLook && rt.noLook.active)) return { ok: false, reason: 'no-event' };
      if (!st.ready) {
        host.toast('还不能正面破局', 'red', '精神上限 ' + st.maxSanity + '（需 130）· 暴击输出 ' + st.power + '（需 55）。未达标时回头仍会触发即死演出。');
        return { ok: false, reason: 'not-ready', status: st };
      }
      const res = R.recordKill(s, D.ENEMY_MAP.faceless, { uid: 'break:no_look:d' + s.fusion.day, rng: Math.random });
      s.flags.no_look_done = true; s.flags.midnight_butcher = true; s.skills.butcher = Math.max(1, s.skills.butcher || 0);
      rt.noLook = null; rt.invulnT = 1.5; rt.combat.lastBreakAt = Date.now();
      host.toast('以杀证道 · 不要回头 已被暴力冲破', 'gold', '你没有回头，而是正面斩碎了身后的规则。获得「午夜屠夫」资格 · 香火 +2 · ' + (res.drops || []).join(' · '));
      s.currency += 2;
      if (host.onNoLookBreak) host.onNoLookBreak(res);
      host.save(false); host.updateHUD(true);
      return { ok: true, break: true, drops: res.drops };
    }
    function updateHUD() {
      const s = getS(), rt = getRt(); if (!s || !rt) return; const c = rt.combat || {};
      const wc = document.getElementById('weaponCard');
      if (wc) {
        const w = weaponOf(s), active = inCombat() || c.action || c.blocking || (rt.enemies || []).some(e => !e.dead && e.alerted);
        wc.classList.toggle('hidden', !active);
        if (active) {
          const name = document.getElementById('weaponName'), dur = document.getElementById('weaponDur'), sf = document.getElementById('combatStaminaFill'), sTxt = document.getElementById('combatStaminaText'), st = document.getElementById('combatStateText');
          if (name) name.textContent = w.def.name + (w.def.curse > 0 ? ' · 诅咒' : '');
          if (dur) { dur.textContent = w.id === 'bare' ? '—' : w.dur + ' / ' + w.def.durability; dur.style.color = w.id !== 'bare' && w.dur <= Math.max(2, w.def.durability * 0.25) ? '#ff7b70' : ''; }
          if (sf) sf.style.width = Math.max(0, Math.min(100, rt.stamina / (rt.staminaMax || 100) * 100)) + '%';
          if (sTxt) sTxt.textContent = Math.round(rt.stamina) + ' / ' + (rt.staminaMax || 100);
          if (st) {
            let txt = '警戒';
            if (c.action) txt = c.action.kind === 'dodge' ? '闪避' : (c.action.kind === 'heavy' ? '重击' : '轻击') + ' · ' + ({ telegraph: '前摇', active: '判定', recover: '后摇' }[c.action.phase] || '');
            else if (c.blocking) txt = '格挡中';
            else if (c.inCombatT > 0) txt = '交战';
            st.textContent = txt;
          }
          const sr = document.getElementById('shieldRow'), sb = document.getElementById('shieldFill'), sl = document.getElementById('shieldLabel');
          let shieldEnemy = (rt.enemies || []).filter(e => !e.dead && e.alerted && (e.boss || e.elite) && e.maxShield > 0).sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
          if (shieldEnemy && shieldEnemy.shield > 0) {
            if (sr) sr.classList.remove('hidden');
            if (sl) sl.textContent = shieldEnemy.name + ' · 执念护盾';
            if (sb) sb.style.width = (shieldEnemy.shield / shieldEnemy.maxShield * 100) + '%';
          } else if (sr) sr.classList.add('hidden');
          const sense = nearestThreat(s, rt);
          const wd = document.getElementById('weaponNearest');
          if (wd) wd.textContent = sense && !sense.enemy.passive ? '最近敌意：' + sense.enemy.name + ' · 约 ' + (sense.dist * 0.025).toFixed(1) + ' 米' : (w.def.desc || '');
        }
      }
    }
    return {
      reset, tick, input, attack: (type, opts) => input(type || 'light', opts), dodge: () => input('dodge'), blockDown, blockUp, moveMul, isDodging, inCombat,
      equipWeapon, repairOptions, spawnEnemy, syncEntities, nearestThreat, nearestEnemies, updateHUD, breakStatus, tryBreakNoLook, resolvePlayerHit,
      getStamina: () => { const rt = getRt(); return { value: rt.stamina || 0, max: rt.staminaMax || 100 }; },
      getEnemies: () => (getRt().enemies || []).slice(), getAction: () => { const c = getRt().combat; return c ? c.action : null; }
    };
  }
  window.GameCombat = { create, ACT };
})();
