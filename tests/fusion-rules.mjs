// 融合版纯规则回归：不启动浏览器，直接验证迁移、时间、战斗公式、掉落/屠戮、经营、研发、死亡与结算。
import assert from 'node:assert/strict';

globalThis.window = {};
for (const name of ['data', 'world', 'progression', 'state', 'fusion-rules']) await import(`../game/code/core/${name}.js`);
const { GameData: D, GameState, GameProgression: P, GameFusionRules: R } = window;
const rng = v => () => v;
const fresh = () => GameState.newState();
let pass = 0;
function ok(cond, msg, extra) { assert.ok(cond, msg + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); pass++; }
function eq(a, b, msg) { assert.equal(a, b, msg); pass++; }

// 1. 数据表
eq(D.ENEMIES.length, 26, '怪物图鉴 26 种');
ok(D.ENEMIES.every(e => e.id && e.name && e.hp > 0 && e.baseDmg > 0 && Array.isArray(e.floor) && Array.isArray(e.mechanics) && Array.isArray(e.drop_slaughter)), '每种怪物都有完整基础字段与掉落池');
ok(D.ENEMIES.filter(e => e.category === 'specter').length === 7 && D.ENEMIES.filter(e => e.category === 'alien').length === 19, '7 悲剧亡魂 + 19 外来畸变');
ok(D.RESEARCH.length === 14 && D.RESEARCH.every(r => r.id && r.max > 0 && r.nights > 0), '四系研发 14 个节点完整');
ok(D.WEAPONS.cudgel.tier === 'white' && D.WEAPONS.resentment_knife.tier === 'blue' && D.WEAPONS.gluttony_knives.tier === 'purple' && D.WEAPONS.soul_cleaver.tier === 'orange', '白蓝紫橙四梯度武器齐备');
ok(D.SLAUGHTER_ENDING && D.SLAUGHTER_ENDING.title === '血色黎明' && D.ENDING_META.length === 3, '屠戮结局与旧三结局分开收录');

// 2. 存档迁移 / 无上限
{
  const old = GameState.normalizeState({ v: 2, flags: { tv_done: true, human_pupa: true }, attrs: { body: 4, brain: 6, charm: -10, luck: 9, evil: 0 } });
  ok(old && old.fusion && old.realEstate && old.career && old.company && old.research && Array.isArray(old.weapons), '旧 v2 存档补齐融合版嵌套字段');
  eq(old.fusion.timeUnlocked, false, '旧档缺省不处于严格昼夜循环');
  eq(old.career.cash, 300, '旧档缺省现金 300');
  eq(old.inventory.pupa, 1, '旧档人蛹迁移仍保留');
  const rich = fresh(); rich.attrs.body = 120; rich.attrs.brain = 88; rich.attrs.luck = 72;
  ok(P.maxSanityFor(rich) > 700, '属性不设 30 点软上限，体力 120 实际提高精神上限', P.maxSanityFor(rich));
  const rawWeapon = GameState.normalizeState({ v: 2, weapons: [{ uid: 'u1', id: 'cudgel', dur: 9 }], equipped: { weapon: 'u1' }, weapon: 'cudgel' });
  eq(rawWeapon.weapon, 'cudgel', '武器 uid/耐久读档恢复');
  eq(rawWeapon.weaponDurability, 9, '当前武器耐久恢复');
  eq(rawWeapon.equipped.weapon, 'u1', '已装备武器 uid 保持');
}

// 3. 时间与黑盒窗口
{
  const s = fresh(); s.fusion.timeUnlocked = true; s.fusion.strictCycle = true; s.worldMinutes = 12 * 60;
  ok(!R.canEnterApartment(s).ok && R.canEnterApartment(s).reason === '黑夜尚未降临，通道处于关闭状态', '严格循环下白昼 12:00 禁止进入公寓');
  s.worldMinutes = 30; ok(R.canEnterApartment(s).ok, '午夜 00:30 开放通道');
  const w = R.waitForNight(s); // 上一步 worldMinutes=30，wait 仍可设置到 23:55（测试直接调用）
  ok(w.ok && s.worldMinutes === 23 * 60 + 55 && s.fusion.strictCycle, '休整至 23:55 并启用严格循环');
  s.map = 'realworld'; s.worldMinutes = 23 * 60 + 29; s.fusion.timeUnlocked = true; s.fusion.strictCycle = false;
  const ev = R.advanceClock(s, 1); ok(ev.crossedPrep && s.nightWindowActive === false, '23:30 触发入夜准备且尚未进入午夜');
  s.fusion.strictCycle = true;
  s.worldMinutes = 23 * 60 + 58; const ev2 = R.advanceClock(s, 2); ok(ev2.crossedMidnight && R.isNightWindow(s.worldMinutes), '跨过 24:00 进入午夜窗口');
  s.map = 'apartment'; s.fusion.timeUnlocked = true; R.enterNight(s);
  eq(s.worldMinutes, 0.2, '进入里世界重置到 00:12 内测基准');
  s.worldMinutes = 239; s.map = 'apartment'; const ev3 = R.advanceClock(s, 1.2);
  ok(ev3.crossedDawn && s.worldMinutes >= 240, '里世界跨过 04:00 触发黑盒抹杀判定');
}

// 4. 武器 / 伤害 / 耐久
{
  const s = fresh(); s.flags.tv_done = true; s.fusion.timeUnlocked = true;
  const cudgel = R.addWeapon(s, 'cudgel'); R.equipWeapon(s, cudgel.uid);
  eq(R.getWeapon(s).id, 'cudgel', '白装可装备');
  const base = R.playerAttackDamage(s, { forceCrit: false, rng: rng(0.9) }).raw;
  s.attrs.body = 24; const strong = R.playerAttackDamage(s, { forceCrit: false, rng: rng(0.9) }).raw;
  ok(strong > base, '体力提高近战伤害', { base, strong });
  s.research.levels.E1 = 5; const researched = R.playerAttackDamage(s, { forceCrit: false, rng: rng(0.9) }).raw;
  ok(researched > strong, '工程改造 E1 提高武器伤害', { strong, researched });
  s.attrs.evil = 50; const knife = R.addWeapon(s, 'resentment_knife'); R.equipWeapon(s, knife.uid);
  const cursed = R.playerAttackDamage(s, { forceCrit: false, rng: rng(0.9) }).raw;
  s.attrs.evil = 0; R.equipWeapon(s, knife.uid); const plain = R.playerAttackDamage(s, { forceCrit: false, rng: rng(0.9) }).raw;
  ok(cursed > plain, '恶念放大诅咒武器输出', { cursed, plain });
  const crit = R.playerAttackDamage(s, { forceCrit: true, rng: rng(0.9) }).raw;
  ok(crit > plain, '暴击系数生效');
  s.weapons = [{ uid: knife.uid, id: 'resentment_knife', dur: 1 }]; s.fusion.timeUnlocked = true; s.flags.mirror_done = true;
  const destroy = R.destroyEphemeralWeapons(s);
  ok(destroy.length === 1 && destroy[0].id === 'resentment_knife' && s.weapons.length === 0, '蓝紫诅咒武器离开里世界销毁');
  const orange = R.addWeapon(s, 'warden_coat'); R.equipWeapon(s, orange.uid);
  eq(R.destroyEphemeralWeapons(s).length, 0, '橙色传世遗物可带出副本');
  eq(R.getWeapon(s).id, 'warden_coat', '橙色传世遗物保留装备');
}

// 5. 档案 / 洞察
{
  const s = fresh(); s.flags.read_rules = true; s.flags.patch_p1 = true;
  eq(R.archiveComplete(s), 0, '发现但未归档不算完整度');
  const items = R.archiveItems(s), total = items.length;
  ok(total >= 40 && items.some(x => x.key === 'doc:rules' && x.discovered), '档案条目包含文书/拼图/回响');
  const r1 = R.fileEvidence(s, 'doc:rules'); ok(r1.ok && R.archiveComplete(s) > 0, '手动归档一份证据后完整度上升');
  eq(R.fileEvidence(s, 'doc:rules').ok, false, '同一份证据不可重复归档');
  eq(R.fileEvidence(s, 'doc:meng').ok, false, '未发现证据不可归档');
  s.fusion.timeUnlocked = true; s.career.intel = 100; s.career.cash = 5000;
  eq(R.startResearch(s, 'I1', { rng: rng(0.9) }).ok, true, '情报分析 I1 可研');
  for (let i = 0; i < 2; i++) R.advanceResearchNight(s);
  eq(P.researchLevel(s, 'I1'), 1, '两夜后档案解析升至 Lv.1');
  const v0 = R.insightValue(s);
  s.archive.filed = items.filter(x => x.discovered && !x.destroyed).map(x => x.key);
  ok(R.insightValue(s) > v0, '归档更多证据提高洞察');
  s.destroyedEvidence.push('doc:rules');
  eq(R.fileEvidence(s, 'doc:rules').ok, false, '已毁坏物证无法归档');
  ok(R.archiveComplete(s) < 100, '毁坏物证使档案无法补满 100%');
}

// 6. 演员事业
{
  const s = fresh();
  const st0 = R.roleStatus(s, 'extra'); ok(st0.ok, '初始可接群众演员');
  const a = R.performAudition(s, 'extra', 'restrain', rng(0)); ok(a.ok && a.grade === '成功' && s.career.cash > 300 && s.career.actedDay === s.fusion.day, '试镜成功获得片酬并占用当日档期', a);
  eq(R.performAudition(s, 'extra', 'restrain', rng(0)).ok, false, '每日只能试镜一次');
  s.fusion.day++; s.flags.film_job = true; s.career.rep = 10; s.career.warm = 5;
  ok(R.actingGrade(s) === 2 && R.roleStatus(s, 'support').ok, '电影机会与口碑解锁配角');
  s.career.pub = -5; s.career.actedDay = -1;
  ok(R.roleStatus(s, 'support').ok, '公众形象为负时仍可接配角，但温情剧本在试镜时拒绝');
  const blocked = R.performAudition(s, 'support', 'empathy', rng(0)); ok(!blocked.ok && blocked.reason.includes('公众形象'), '温情 / 正剧拒绝负面公众形象', blocked);
  s.career.pub = 0; s.career.warm = 5;
  const sup = R.performAudition(s, 'support', 'empathy', rng(0)); ok(sup.ok && s.career.warm === 2, '配角消耗 3 枚温情碎片并结算', sup);
  s.fusion.day++; s.flags.film_upgraded = true; s.skills.acting = 2; s.career.rep = 30; s.career.actedDay = -1; s.career.resent = 8;
  const vil = R.performAudition(s, 'lead', 'villain', rng(0)); ok(vil.ok && vil.spDelta < 0 && s.career.resent === 2 && s.career.alert > 0, '反派主角消耗怨念残响并压低公众形象、抬升警戒', vil);
}

// 7. 居所 / 车辆
{
  const s = fresh(); s.career.cash = 50; s.flags.tv_done = true;
  eq(R.chapterOf(s), 2, '看电视后进入第 2 章');
  eq(R.buyHome(s, 'commodity').ok, false, '现金不足无法购房');
  s.career.cash = 30000; ok(R.buyFurniture(s, 'normal').ok && s.career.cash === 29800, '普通家具 200 现金');
  const before = R.housingScores(s).comfort; ok(R.buyHome(s, 'commodity').ok && R.housingScores(s).comfort > before, '购房后舒适度提高');
  ok(R.buildSecretRoom(s).ok, '商品房可建私人密室');
  ok(R.buyVehicle(s, 'commuter').ok, '第 2 章可购通勤代步车');
  const f0 = s.vehicle.fuel; const c = R.commute(s, 'police'); ok(c.ok && s.vehicle.fuel === f0 - 10 && c.name.includes('派出所'), '驾车通勤扣 10 燃油并抵达目的地');
  ok(R.upgradeVehicleMod(s, 'engine').ok && s.vehicle.mods.engine === 1, '车辆改装生效');
  eq(R.buyVehicle(s, 'performance').ok, false, '高性能车第 4 章前锁定');
}

// 8. 公司 / 研发
{
  const s = fresh(); s.career.cash = 30000; s.career.intel = 100; s.flags.mirror_done = true; s.fusion.timeUnlocked = true;
  eq(R.chapterOf(s), 4, '完成镜神后进入第 4 章');
  ok(R.openStore(s, 'antique').ok, '第 4 章可开古董店');
  ok(R.registerCompany(s).ok && s.company.level === 1, '单店 + 5000 现金可注册初创公司');
  ok(R.addDepartment(s, 'business').ok, '初创可设 1 个部门');
  ok(R.hireEmployee(s, 'clerk').ok && s.company.employees.length === 1, '可雇佣店员');
  ok(R.startProject(s, 'commercial').ok && s.company.projects.length === 1, '可启动 1 夜项目');
  const cash0 = s.career.cash; const rep = R.settleBusinessNight(s, rng(0.99));
  ok(rep.revenue > 0 && rep.net > 0 && s.career.cash === cash0 + rep.net, '经营结算营收、薪资与净现金流', rep);
  s.company.level = 2; s.company.monthRevenue = 4000; s.career.rep = 30; s.career.cash = 3000; s.fusion.day = 7;
  for (let i = 0; i < 4; i++) s.company.employees.push({ uid: 'cost' + i, role: 'researcher', name: '研发员 ' + i, loyalty: 70, skill: 1 });
  const neg = R.settleBusinessNight(s, rng(0.99)); ok(neg.net < 0 && s.company.negativeNights === 1, '负现金流累计夜晚数');
  s.fusion.day = 8; s.career.cash = 0; s.company.employees.forEach(e => e.loyalty = 70);
  R.settleBusinessNight(s, rng(0.99)); R.settleBusinessNight(s, rng(0.99));
  ok(s.company.bankruptcies === 1 && s.company.stores.length === 0 && s.career.rep === 0, '连续 3 夜负现金流破产清算并清零口碑');
  const r = fresh(); r.career.cash = 5000; r.career.intel = 50; r.flags.tv_done = true; r.fusion.timeUnlocked = true;
  ok(R.startResearch(r, 'E1').ok, '第 2 章可研基础科技 E1');
  eq(R.startResearch(r, 'E2').ok, false, '前置未满足 / 已有在研时拒绝');
  R.advanceResearchNight(r); R.advanceResearchNight(r);
  eq(P.researchLevel(r, 'E1'), 1, '两夜后 E1 完成');
  ok(R.researchStatus(r, 'E2').ok, '前置完成后 E2 解锁');
  s.fusion.timeUnlocked = true; const rr = fresh(); rr.career.cash = 5000; rr.career.intel = 50; rr.flags.tv_done = true; rr.fusion.timeUnlocked = true;
  const startTwist = R.startResearch(rr, 'E1', { useResent: true, rng: rng(0.0) }); // 无残响会失败
  eq(startTwist.ok, false, '残响加速需要 3 份怨念残响');
  rr.career.resent = 3; const tw = R.startResearch(rr, 'E1', { useResent: true, rng: rng(0.0) });
  ok(tw.ok && tw.left === 1 && tw.twisted === true && rr.research.twistedCount === 1, '残响加速缩短周期并可能附加扭曲词条', tw);
}

// 9. 死亡惩罚 / 守护 / 黑盒抹杀
{
  const s = fresh(); s.flags.tv_done = true; s.fusion.timeUnlocked = true; s.fusion.day = 3;
  s.inventory.candle = 2; s.inventory.soup = 2; s.attrs.body = 6; s.attrs.brain = 8; s.attrs.charm = -6; s.attrs.luck = 11;
  R.addWeapon(s, 'cudgel'); const guarded = R.addWeapon(s, 'resentment_knife'); R.equipWeapon(s, guarded.uid);
  R.addWeapon(s, 'residual_guard');
  const loss = R.applyDeathPenalty(s, {}, rng(0));
  ok(loss.itemsLost.length >= 1 && loss.itemsLost.length <= 3, '残念守护使丢失物品数减少 1（2–4 → 1–3）', loss.itemsLost);
  ok(loss.attrsLost.length >= 1 && loss.attrsLost.every(x => x.amount >= 1), '残念守护使属性扣减减半后向下取整', loss.attrsLost);
  eq(s.attrs.evil, 6, '死亡额外增加恶念 +6');
  eq(s.sanity, 50, '死亡后精神重置为 50');
  ok(s.weapons.some(w => w.id === 'residual_guard'), '传世守护遗物不会被死亡随机抽走');
  ok(!s.destroyedEvidence.includes('patch:p1'), '死亡不随机毁坏拼图');
  s.fusion.day = 3; s.blackboxMissPenaltyTriggered = false; s.fusion.purgeCount = 0; s.career.rep = 10; s.career.cash = 10000;
  const purge = R.blackboxPurge(s, rng(0.1));
  ok(purge.loss.blackbox && s.blackboxMissPenaltyTriggered && purge.loss.evilGain === 20 && s.map === 'realworld' && s.worldMinutes === 360, '04:00 滞留触发黑盒抹杀：巨额恶念、属性/物品损失并强制回到现实清晨', purge.loss);
  eq(s.fusion.purgeCount, 1, '抹杀次数写入存档');
  ok(s.fusion.recentSettlement && s.fusion.recentSettlement.blackbox === true, '抹杀生成强制结算记录');
}

// 10. 掉落池 / 屠戮后果
{
  const s = fresh(); s.flags.cinema_pass = true; s.fusion.timeUnlocked = true;
  const kills1 = R.recordKill(s, D.ENEMY_MAP.roamer, { uid: 'k:roamer:1', rng: rng(0.5) });
  ok(kills1.ok && !s.slaughterPath.active && s.destroyedEvidence.length === 0 && s.career.resent > 0, '击杀外来畸变只给战斗素材，不毁坏案件物证');
  eq(R.recordKill(s, D.ENEMY_MAP.roamer, { uid: 'k:roamer:1', rng: rng(0.5) }).ok, false, '同一 uid 不重复结算掉落');
  const ku = R.recordKill(s, D.ENEMY_MAP.ku, { uid: 'k:ku:1', rng: rng(0.2) });
  ok(ku.ok && s.slaughterPath.active && s.flags.ku_slain && s.attrs.evil >= 8 && s.weapons.some(w => w.id === 'child_blade'), '屠戮哭（贺雨槐）掉落紫色诅咒短刃、恶念暴涨');
  ok(s.destroyedEvidence.includes('doc:song') && R.blockReasonForReport(s, 'forest').length > 0, '屠戮悲剧亡魂永久灰化关联文书并阻断汇报');
  ok(s.flags.chenchen_saved === true, '击杀哭也会释放晨晨，保持后续楼层可推进');
  const w = R.recordKill(s, D.ENEMY_MAP.warden, { uid: 'k:warden:1', rng: rng(0.2) });
  ok(w.ok && s.slaughterPath.pathOfSlaughter && s.flags.warden_done && s.flags.patch_p6 && s.flags.patch_p7 && s.weapons.some(w => w.id === 'warden_coat'), '屠戮楼长跳过试炼、掉落橙色传世大衣并标记以杀证道');
  s.flags.warden_done = true; s.flags.patch_p1 = s.flags.patch_p2 = s.flags.patch_p3 = true;
  const xb = R.recordKill(s, D.ENEMY_MAP.xiaoba, { uid: 'k:xiaoba:1', rng: rng(0.2) });
  ok(xb.ok && xb.ending === 'slaughter' && s.slaughterPath.completed && s.destroyedEvidence.includes('patch:p1') && s.destroyedEvidence.includes('doc:truth') && s.weapons.some(w => w.id === 'soul_cleaver'), '屠戮小八完成专属路线：毁坏全部拼图文书并掉落终极遗物');
  eq(s.slaughterPath.killedBosses.length >= 3, true, '屠戮 BOSS 列表持久记录');
}

// 11. 夜晚结算 / 研发推进 / 素材与时间
{
  const s = fresh(); s.flags.tv_done = true; s.flags.chenchen_saved = true; s.fusion.timeUnlocked = true; s.career.cash = 5000; s.career.intel = 50;
  R.startResearch(s, 'E1'); R.advanceResearchNight(s); R.enterNight(s);
  const blue = R.addWeapon(s, 'resentment_knife'); const orange = R.addWeapon(s, 'warden_coat');
  s.currency += 4; s.echoes.push('e_apt_01'); s.fusion.resentActivity = 20;
  s.flags.mirror_done = true; // 触发新的温情素材奖励
  R.syncStoryRewards(s);
  const beforeDay = s.fusion.day; const st = R.finishNightSettlement(s, {}, rng(0.99));
  ok(st.day === beforeDay && s.fusion.day === beforeDay + 1 && s.worldMinutes === 360, '返回现实推进到次日 06:00 与下一天');
  ok(st.ephemeralDestroyed.some(x => x.id === 'resentment_knife') && s.weapons.some(w => w.id === 'warden_coat'), '结算销毁蓝紫诅咒武器、保留橙色遗物');
  ok(st.gains.currency === 4 && st.gains.echoes === 1 && st.gains.warm >= 2, '结算统计香火/回响/素材收益', st.gains);
  ok(st.research && st.research.level === 1 && P.researchLevel(s, 'E1') === 1, '里世界一夜推进研发并完成 E1');
  ok(s.fusion.recentSettlement === st && s.neighbors.scraps >= 0, '结算写入最近结算记录');
  // 未解锁时间循环的旧流程：退出后回到傍晚、不强制严格锁门
  const old = fresh(); old.map = 'apartment'; R.enterNight(old); const stOld = R.finishNightSettlement(old, {}, rng(0.99));
  ok(stOld.timeUnlocked === false && old.worldMinutes === 18 * 60 + 10 && !old.fusion.strictCycle, '旧档未完成看电视时保留原傍晚节奏');
}

console.log('融合版纯规则测试通过：' + pass + ' 项');
