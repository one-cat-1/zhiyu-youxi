// 成长系统验收：背包装备与全部道具效果 / 等级真实特权 / 属性加点生效 / 技能升级与释放 / 444聊天室 / 剧情动画 / 角色语音
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';

const { server, url } = await startServer();
const page = await launchPage(9377);
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
const flags = () => ev('window.__WMRS__.state.flags');
async function waitFor(expr, timeout = 4000, interval = 70) { const s = Date.now(); while (Date.now() - s < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); }
async function clickReal(sel) { await sleep(80); await page.realClick(sel); await sleep(180); }
async function pressE() { await page.press('KeyE', 'e'); await sleep(220); }
async function tp(x, y, map) { await ev(`window.__WMRS__.teleport(${x},${y}${map ? ',' + JSON.stringify(map) : ''})`); await sleep(150); }
async function setFlags(obj) { await ev(`(()=>{Object.assign(window.__WMRS__.state.flags, ${JSON.stringify(obj)}); window.__WMRS__.syncWatchers(); window.__WMRS__.updateHUD(true);})()`); await sleep(120); }

try {
  log('=== 1. 数据层与脚本（物品图鉴 / 属性 / 技能 / 等级 / 聊天室 / 语音 / 过场） ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  const meta = await ev(`(()=>{const D=GameData; return {
    items:Object.keys(D.ITEMS).length, patches:D.PATCHES.length, attrs:D.ATTRS.length, skills:D.SKILLS.length, levels:D.LEVELS.length, chat:D.CHAT_444.length,
    usableItems:Object.values(D.ITEMS).filter(i=>i.category!=='patch' && i.usable).map(i=>i.id),
    usablePatch:Object.values(D.ITEMS).filter(i=>i.category==='patch' && i.usable).length,
    skills3:D.SKILLS.every(s=>s.levels.length===3), levelTitles:D.LEVELS.map(l=>l.lv+':'+l.unlock).join(' | '),
    voice:!!window.GameVoice, cine:!!window.GameCinematics, cineList:GameCinematics.list().length,
    cineCanvas:!!document.getElementById('cineCanvas'), cineHidden:document.getElementById('cineLayer').classList.contains('hidden'),
    hadHudLevel:!!document.getElementById('hudLevel'), hadSkillBar:!!document.getElementById('skillBar'), hadBackpackBtn:!!document.querySelector('[data-action="open-backpack"]')
  };})()`);
  log('  ' + JSON.stringify(meta));
  check(meta.items === 20 && meta.patches === 7, '物品图鉴 20 项（13 件道具 + 7 块拼图）');
  check(['candle', 'soup', 'special', 'pupa', 'ring', 'key', 'talisman', 'cinema_pass', 'teacher_pass', 'cursed_photo', 'cursed_homework', 'goldfish', 'film_script'].every(id => meta.usableItems.includes(id)), '全部 13 件非拼图道具都标记为可使用/可佩戴', meta.usableItems);
  check(meta.usablePatch === 0, '拼图是收藏/剧情道具，不误标为可使用');
  check(meta.attrs === 4 && meta.skills === 8 && meta.skills3, '4 项可分配属性 · 8 个技能树 · 每个技能 3 级');
  check(meta.levels === 7 && meta.levels && meta.chat >= 10, '等级表 1–7 级 · 444 聊天室 11 条消息定义');
  check(meta.voice && meta.cine && meta.cineList === 18 && meta.cineCanvas && meta.cineHidden, '语音模块 / 18 个过场动画（含 3 段违规死亡演出）/ 过场画布已加载且初始隐藏', { v: meta.voice, c: meta.cine, n: meta.cineList });
  check(meta.hadHudLevel && meta.hadSkillBar && meta.hadBackpackBtn, 'HUD 含等级/点数、技能栏（Q/R）、背包按钮');
  for (const rel of ['game/code/features/voice.js', 'game/code/features/cinematics.js']) { const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8'); check(txt.length > 3000 && !/https?:\/\//.test(txt) && !/src\s*=\s*["']http/.test(txt), `${rel} 非空、无外链资源（离线可用）`); }
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  check(html.indexOf('game/code/features/voice.js') > 0 && html.indexOf('game/code/features/cinematics.js') > html.indexOf('game/code/features/voice.js') && html.indexOf('game/code/core/game.js') > html.indexOf('game/code/features/cinematics.js'), 'index.html 脚本顺序：voice.js → cinematics.js → game.js');

  // 启动游戏
  await page.clickAction('start-new'); await sleep(220); await page.clickAction('avatar-confirm'); await sleep(220); await page.clickAction('intro-enter'); await sleep(300);
  await waitFor('window.Game3D && Game3D.engine.debug.frames > 20', 5000);

  log('\n=== 2. 初始成长状态 · 背包（B）· 消耗品真实恢复 ===');
  let g = await ev('(()=>{const w=__WMRS__,s=w.state;return {lv:w.calcLevel(), attr:s.progress.attrPoints, skill:s.progress.skillPoints, ms:w.maxSanity(), body:w.effectiveAttr("body"), acting:w.skillLevel("acting"), cooking:w.skillLevel("cooking"), slots:s.skillSlots.slice()}})()');
  check(g.lv === 1 && g.attr === 0 && g.skill === 0 && g.ms === 100 && g.body === 4, 'Lv.1 初始：无属性点/技能点，精神上限 100，体力 4', g);
  check(g.acting === 1 && g.cooking === 1 && g.slots[0] === 'acting' && g.slots[1] === 'cooking', '初始技能：中级演技 / 初级厨艺 已装入 Q/R 槽');
  await page.press('KeyB', 'b'); await sleep(260);
  check(await ev('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "backpack"'), '按 B 打开背包');
  const bp0 = await ev('({filter:document.querySelectorAll(".bp-filter").length, cards:document.querySelectorAll(".bp-card").length, name:(document.querySelector(".bp-detail-name")||{}).textContent, action:(document.querySelector(".bp-action")||{}).textContent})');
  check(bp0.filter === 5 && bp0.cards === 1 && bp0.name === '红烛' && bp0.action === '使用', '背包 5 个分类；初始只有红烛 ×1，详情面板显示使用按钮', bp0);
  await ev('window.__WMRS__.state.battery = 10; window.__WMRS__.updateHUD(true); window.__WRandom = Math.random; Math.random = () => 0.999;'); // 排除 9% 幸运“烛泪不灭”的随机性
  await clickReal('.bp-action');
  await ev('Math.random = window.__WRandom;');
  let afterCandle = await ev('(()=>{const s=__WMRS__.state;return {b:s.battery, n:s.inventory.candle, used:s.stats.itemsUsed, open:__WMRS__.ui.modal&&__WMRS__.ui.modal.type}})()');
  check(afterCandle.b >= 89 && afterCandle.n === 0 && afterCandle.used === 1 && afterCandle.open === 'backpack', '在背包里点击「使用」红烛：烛光 +80、数量 -1、背包保持打开', afterCandle);
  await page.press('KeyB', 'b'); await sleep(220);
  check(await ev('window.__WMRS__.ui.modal === null'), '再按 B 关闭背包');
  const soupRes = await ev('(()=>{const w=__WMRS__,s=w.state; s.inventory.soup=1; s.inventory.special=1; s.sanity=20; const a=w.useItem("soup"); const b=w.useItem("special"); return {soup:a, special:b, sanity:s.sanity, charm:w.effectiveAttr("charm"), ate:s.flags.ate_special, soupN:s.inventory.soup, specialN:s.inventory.special, ms:w.maxSanity()};})()');
  check(soupRes.soup.ok && Math.abs(soupRes.sanity - 100) < 0.01 && soupRes.ate === true && soupRes.charm === -11 && soupRes.soupN === 0 && soupRes.specialN === 0, '安神汤/招牌菜走真实使用路径：恢复量受厨艺(+2)加成、招牌菜首次食用魅力 -1', { soup: soupRes.soup.message, special: soupRes.special.message, sanity: soupRes.sanity, charm: soupRes.charm });
  check((await ev('window.__WMRS__.useItem("candle")')).reason === 'empty', '数量为 0 时使用道具会被拒绝');

  log('\n=== 3. 升级真实发放点数 · 属性加点立刻生效（体力/脑力/魅力/幸运） ===');
  await setFlags({ tv_done: true });
  await ev('(()=>{const w=__WMRS__,s=w.state,f=s.flags; f.ring=true; f.key=true; f.human_pupa=true; s.inventory.pupa=1; s.equipped.ring="ring"; w.updateHUD(true);})()');
  g = await ev('(()=>{const w=__WMRS__,s=w.state;return {lv:w.calcLevel(), seen:s.progress.levelSeen, attr:s.progress.attrPoints, skill:s.progress.skillPoints, hud:document.getElementById("hudLevel").textContent, pts:document.getElementById("hudPoints").textContent}})()');
  check(g.lv === 2 && g.seen === 2 && g.attr === 2 && g.skill === 1, '完成「看电视」升至 Lv.2：自动发放 2 点可分配属性点 + 1 点技能点', g);
  check(g.hud.includes('Lv.2') && g.pts.includes('属性点 2') && g.pts.includes('技能点 1'), 'HUD 实时显示等级、待分配属性点与技能点', g);
  await page.press('Tab', 'Tab'); await sleep(260);
  await clickJS('[data-action="journal-tab"][data-tab="profile"]'); await sleep(220);
  const prof = await ev('(()=>{const c=document.querySelector(".journal-content");return {attrCards:document.querySelectorAll(".attr-card").length, hasHun:!!c&&c.textContent.includes("回魂"), growth:document.querySelectorAll(".growth-box").length, perksOn:document.querySelectorAll(".perk-item.on").length, skills:document.querySelectorAll(".skill-card").length, plusOn:document.querySelectorAll(".attr-plus:not(:disabled)").length, attrTxt:c?c.textContent.includes("可分配属性点"):false, tabCount:document.querySelectorAll(".journal-tab").length}})()');
  check(prof.attrCards === 9 && prof.hasHun && prof.tabCount === 5, '档案保持九项属性卡与五个分页，仍显示「回魂」');
  check(prof.growth >= 2 && prof.perksOn === 2 && prof.skills === 8 && prof.plusOn === 4, '档案含成长面板：Lv.1–2 特权点亮、8 个技能卡、4 个加点按钮可用', prof);
  await clickJS('.attr-plus[data-attr="body"]'); await sleep(160);
  let al = await ev('(()=>{const w=__WMRS__,s=w.state;return {body:s.attrs.body, eff:w.effectiveAttr("body"), left:s.progress.attrPoints, ms:w.maxSanity(), allocated:s.stats.attrAllocated}})()');
  check(al.body === 5 && al.eff === 5 && al.left === 1 && al.ms === 106 && al.allocated === 1, '体力 +1：可分配点 2→1，最大精神阈值 100→106（真实上限）', al);
  // 体力提高后的真实恢复上限：精神 100 时再喝安神汤可以恢复到 106
  const capHeal = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=100; s.inventory.soup=1; s.cooldowns={}; w.useItem("soup"); return {sanity:s.sanity, ms:w.maxSanity()};})()');
  check(capHeal.sanity === 106, '精神阈值突破原来的 100 上限：体力加点后可恢复到 106', capHeal);
  await clickJS('.attr-plus[data-attr="brain"]'); await sleep(160);
  al = await ev('(()=>{const w=__WMRS__,s=w.state;return {brain:s.attrs.brain, left:s.progress.attrPoints, disabled:document.querySelectorAll(".attr-plus:not(:disabled)").length}})()');
  check(al.brain === 7 && al.left === 0 && al.disabled === 0, '脑力 +1：点数用尽后所有加点按钮自动禁用', al);
  // 注入 8 点测试点数，验证魅力与幸运的真实效果
  await ev('window.__WMRS__.state.progress.attrPoints = 10; window.__WMRS__.state.attrs.charm = -10; window.__WMRS__.state.flags.ate_special = false; window.__WMRS__.updateHUD(true);');
  const charmRes = await ev('(()=>{const w=__WMRS__,s=w.state,out=[]; for(let i=0;i<6;i++) out.push(w.allocateAttr("charm")); return {attr:s.attrs.charm, eff:w.effectiveAttr("charm"), left:s.progress.attrPoints, pCandle:w.shopPrice("candle"), pSpecial:w.shopPrice("special")};})()');
  check(charmRes.eff === -4 && charmRes.left === 4 && charmRes.pCandle === 1 && charmRes.pSpecial === 2, '魅力加到 -4（基础 -10 +6）：灶台红烛 2→1、招牌菜 3→2 香火（真实折扣）', charmRes);
  const charmHeal = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=20; s.inventory.soup=1; s.cooldowns={}; w.useItem("soup"); return s.sanity;})()');
  check(Math.abs(charmHeal - 60) < 0.01, '魅力 -4 时安神汤恢复 35+厨艺2+魅力3 = 40（20→60）', charmHeal);
  const luckAlloc = await ev('(()=>{const w=__WMRS__,before=w.state.progress.attrPoints; const r=w.allocateAttr("luck"); return {ok:r.ok,before,after:w.state.progress.attrPoints,luck:w.effectiveAttr("luck")};})()');
  check(luckAlloc.ok && luckAlloc.after === luckAlloc.before - 1 && luckAlloc.luck === 10, '幸运 +1：可分配点 -1，有效幸运 9→10', luckAlloc);
  await ev('window.__WRandom = Math.random; Math.random = () => 0; window.__WMRS__.state.inventory.candle = 1; window.__WMRS__.state.battery = 10;');
  const luckRes = await ev('(()=>{const w=__WMRS__,s=w.state; const r=w.useItem("candle"); return {ok:r.ok, left:s.inventory.candle, battery:s.battery, msg:r.message};})()');
  await ev('Math.random = () => 0.999');
  const noLuckRes = await ev('(()=>{const w=__WMRS__,s=w.state; s.battery=10; s.inventory.candle=1; const r=w.useItem("candle"); return {left:s.inventory.candle, msg:r.message};})()');
  await ev('Math.random = window.__WRandom');
  check(luckRes.left === 1 && luckRes.ok && luckRes.msg.includes('烛泪不灭') && noLuckRes.left === 0, '幸运 10：随机数 0 时红烛本次不消耗；未触发时正常消耗', { luck: luckRes.msg, normal: noLuckRes.msg });

  log('\n=== 4. 技能升级与真实释放（Q/R · 入戏 · 下厨 · 招魂 · 触摸灵魂） ===');
  const up1 = await ev('(()=>{const w=__WMRS__,s=w.state; document.querySelector(\'.skill-up[data-skill="acting"]\').click(); return {acting:s.skills.acting, name:w.skillName("acting"), left:s.progress.skillPoints, upgraded:s.stats.skillsUpgraded};})()');
  check(up1.acting === 2 && up1.name === '高级演技' && up1.left === 0 && up1.upgraded === 1, '用 1 点技能点把「中级演技」升为「高级演技」Lv.2', up1);
  check((await ev('window.__WMRS__.upgradeSkill("acting")')).reason === 'points', '技能点不足时无法继续升级');
  // 重新渲染后检查卡片文案已更新
  await sleep(120);
  const cardTxt = await ev('Array.from(document.querySelectorAll(".skill-card")).find(el=>el.textContent.includes("演技"))?.textContent || ""');
  check(cardTxt.includes('高级演技') && cardTxt.includes('Lv.2/3') && cardTxt.includes('察觉范围 ×0.60'), '技能卡实时显示当前等级与高级演技的实际效果（×0.60）', cardTxt.slice(0, 80));
  await page.press('Escape', 'Escape'); await sleep(200);
  check(await ev('window.__WMRS__.ui.modal === null && window.__WMRS__.ui.screen === "playing"'), 'Esc 关闭手记回到探索');
  // Q：入戏
  await page.press('KeyQ', 'q'); await sleep(200);
  let sk = await ev('(()=>{const w=__WMRS__,r=w.runtime; return {buff:r.buffs.acting||null, cd:w.cooldownLeft("skill:acting"), used:w.state.stats.skillsUsed, buffPill:document.getElementById("buffState").textContent, hidden:document.getElementById("buffState").classList.contains("hidden")};})()');
  check(sk.buff && sk.buff.mult === 0.60 && sk.buff.until > Date.now() && sk.cd > 0 && sk.used >= 1 && !sk.hidden && sk.buffPill.includes('入戏'), '按 Q 释放高级演技「入戏」：buff ×0.60、进入冷却、HUD 显示剩余秒数', sk);
  const cdBefore = sk.cd;
  await sleep(1200);
  const cdAfter = await ev('window.__WMRS__.cooldownLeft("skill:acting")');
  check(cdAfter < cdBefore && cdAfter > 0, '技能冷却随时间真实递减', { cdBefore, cdAfter });
  check((await ev('window.__WMRS__.useSkillSlot(1, true)')).reason === 'locked', 'Lv.4 之前第二技能槽（R）真实锁定');
  // 升到 Lv.5：一次补齐 3 个里程碑
  await setFlags({ chenchen_saved: true, xq_friend: true, mirror_done: true, skill_mirror_bless: true });
  g = await ev('(()=>{const w=__WMRS__,s=w.state;return {lv:w.calcLevel(),seen:s.progress.levelSeen,attr:s.progress.attrPoints,skill:s.progress.skillPoints,ms:w.maxSanity(),mirrorLv:w.skillLevel("mirror")}})()');
  check(g.lv === 5 && g.seen === 5 && g.attr === 9 && g.skill === 3, '连续升至 Lv.5：本次补发 6 点属性点（此前后台测试注入剩余 3 点 → 9）+ 3 点技能点（不漏发/重发）', g);
  check(g.ms === 116, 'Lv.5「镜面行者」特权：最大精神阈值 +10（体力 5 → 100+6+10=116）', g.ms);
  // Lv.5 冷却 -10%：高级演技 52s → 46.8s
  await ev('window.__WMRS__.state.cooldowns = {}');
  await ev('window.__WMRS__.useSkill("acting")');
  const cdMs = await ev('window.__WMRS__.state.cooldowns["skill:acting"] - Date.now()');
  check(cdMs > 45800 && cdMs <= 46900, 'Lv.5 特权使主动技能冷却 -10%（高级演技 52000ms → ≈46800ms）', cdMs);
  // R：下厨
  await ev('(()=>{const s=__WMRS__.state; s.cooldowns={}; s.currency=10; s.sanity=20;})()');
  await page.press('KeyR', 'r'); await sleep(200);
  let cook = await ev('(()=>{const w=__WMRS__,s=w.state; return {currency:s.currency, sanity:s.sanity, cd:w.cooldownLeft("skill:cooking"), slot:document.getElementById("skillSlot1").textContent};})()');
  check(cook.currency === 9 && cook.sanity === 36 && cook.cd > 0 && cook.slot.includes('厨艺'), 'Lv.5 按 R 释放「初级厨艺」：消耗 1 香火、精神 20→36、进入冷却', cook);
  // 招魂：装入 Q 槽并验证成功/失败分支
  await setFlags({ skill_zhaohun: true });
  check((await ev('window.__WMRS__.assignSkillSlot("zhaohun", 0)')).ok === true, '已解锁的主动技能「招魂」可装入 Q 槽（替换演技，厨艺留在 R 槽）');
  let slots = await ev('window.__WMRS__.state.skillSlots.slice()');
  check(slots[0] === 'zhaohun' && slots[1] === 'cooking', '技能槽状态：Q=招魂，R=厨艺', slots);
  await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.currency=0; w.runtime.stunUntil=0; w.runtime.revealUntil=0; Math.random=()=>0;})()');
  const zhOk = await ev('(()=>{const w=__WMRS__,s=w.state; const r=w.useSkill("zhaohun"); return {ok:r.ok,msg:r.message,detail:r.detail,currency:s.currency,reveal:w.runtime.revealUntil>Date.now(),stun:w.runtime.stunUntil>Date.now(),cd:w.cooldownLeft("skill:zhaohun"),again:w.useSkill("zhaohun")};})()');
  check(zhOk.ok && zhOk.currency === 7 && zhOk.reveal && zhOk.stun && zhOk.cd > 120 && zhOk.again.reason === 'cooldown', '招魂成功：香火 +7（2+等级5）、回响显形、震慑无面鬼、进入长冷却；冷却中再按被拒', { msg: zhOk.msg, detail: zhOk.detail, cur: zhOk.currency });
  const zhFail = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.sanity=50; Math.random=()=>0.999; const r=w.useSkill("zhaohun"); Math.random=window.__WRandom; return {ok:r.ok,msg:r.message,sanity:s.sanity,cd:w.cooldownLeft("skill:zhaohun")};})()');
  check(zhFail.ok && zhFail.msg.includes('没有回应') && zhFail.sanity === 46, '招魂失败分支：精神 50→46，仍进入冷却', zhFail);
  // 触摸灵魂深处的秘密
  await setFlags({ skill_touch: true });
  const touch = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.currency=3; s.sanity=20; w.runtime.stunUntil=0; const r=w.useSkill("touch"); return {ok:r.ok,msg:r.message,detail:r.detail,sanity:s.sanity,currency:s.currency,stunMs:w.runtime.stunUntil-Date.now(),cd:w.cooldownLeft("skill:touch")};})()');
  check(touch.ok && touch.sanity === 44 && touch.currency === 3 && touch.stunMs > 9000 && touch.cd > 70 && touch.detail.includes('当前目标'), '触摸灵魂深处的秘密：精神 20→44、震慑无面鬼 10 秒、读出当前目标、进入冷却', { msg: touch.msg, sanity: touch.sanity, stunMs: Math.round(touch.stunMs), cd: touch.cd });
  check((await ev('window.__WMRS__.assignSkillSlot("touch", 1)')).ok === true && (await ev('window.__WMRS__.state.skillSlots[1]')) === 'touch', '可把「触摸灵魂」装入 R 槽（按 R 释放）');

  log('\n=== 5. 被动技能真实减伤 · 午夜屠夫反震 ===');
  await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=100; s.cooldowns={};})()');
  const m1 = await ev('(()=>{const w=__WMRS__,s=w.state; s.flags.skill_childking=false; const a=w.damageSanity(10,"ghost"); return {actual:a, sanity:s.sanity, ms:w.maxSanity()};})()');
  check(Math.abs(m1.actual - 9) < 0.01 && Math.abs(m1.sanity - 91) < 0.01, '镜神的祝福 Lv.1：鬼怪类精神伤害 10 → 9（-10%）', m1);
  const upMirror = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=100; const r=w.upgradeSkill("mirror"); const a=w.damageSanity(10,"ghost"); return {ok:r.ok, lv:w.skillLevel("mirror"), actual:a, sanity:s.sanity};})()');
  check(upMirror.ok && upMirror.lv === 2 && Math.abs(upMirror.actual - 8.5) < 0.01, '用技能点强化镜神的祝福到 Lv.2：减伤变为 15%（10 → 8.5）', upMirror);
  await setFlags({ skill_childking: true });
  const c1 = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=100; const a=w.damageSanity(10,"child"); return {actual:a, sanity:s.sanity};})()');
  check(Math.abs(c1.actual - 4.7) < 0.01, '孩子王 Lv.1（孩子类 -45%）+ 镜神 Lv.2（-15%）叠加：10 → 4.7', c1);
  // 午夜屠夫反震：在楼梯间被追上的瞬间触发
  await setFlags({ midnight_butcher: true, meng_truth: true, no_look_done: false });
  await ev('(()=>{const s=__WMRS__.state; s.sanity=100; s.stats.caught=0; __WMRS__.runtime.invulnT=0; __WMRS__.runtime.stunUntil=0; __WMRS__.runtime.parryReadyAt=0; __WMRS__.runtime.decoy=null;})()');
  await tp(1176, 3410, 'apartment');
  await ev('window.__WRandom = Math.random; Math.random = () => 0;');
  const chased = await waitFor('window.__WMRS__.runtime.chase === true', 3500, 60);
  const parried = await waitFor('__WMRS__.runtime.stunUntil > Date.now() && __WMRS__.runtime.parryReadyAt > Date.now()', 4000, 60);
  await ev('Math.random = window.__WRandom');
  const parryState = await ev('(()=>{const w=__WMRS__,s=w.state;return {caught:s.stats.caught,sanity:s.sanity,stun:w.runtime.stunUntil>Date.now(),cd:w.runtime.parryReadyAt-Date.now(),chase:w.runtime.chase};})()');
  check(parried && parryState.caught === 0 && parryState.sanity > 99.0 && parryState.stun && parryState.cd > 20000, '午夜屠夫：被无面鬼追上的瞬间反震——不计被抓、不扣被追上那一击的精神（仅保留追上之前零点几点的追逐流逝）、无面鬼被震慑并进入反震冷却', parryState);
  await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.runtime.stunUntil = 0; window.__WMRS__.teleport(300, 3810, "apartment");');

  log('\n=== 6. 全部道具的实际效果（戒指/钥匙/护身符/人蛹/工作证/合照/作业/鱼缸/剧本/拼图） ===');
  await setFlags({ ring: true, key: true, human_pupa: true, talisman_given: true, talisman_broken: false, cinema_pass: true, teacher_pass: true, cursed_photo: true, cursed_homework: true, goldfish: true, film_job: true, yingyue_done: false, patch_p1: true, patch_p2: true, patch_p3: true, patch_p4: true, patch_p5: true, patch_p6: true, patch_p7: true });
  await ev('(()=>{const s=__WMRS__.state; s.inventory.pupa=2; s.inventory.candle=1; s.inventory.soup=1; s.inventory.special=1; s.cooldowns={}; s.equipped={ring:"ring",amulet:"talisman",trinket:null}; s.gateForce={}; s.attrs.evil=0; s.sanity=50; s.currency=20; s.worldMinutes=100;})(); window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.runtime.decoy = null;');
  await tp(1176, 3380, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.runtime.buffs = {}; window.__WMRS__.state.currency = 20; window.__WMRS__.state.sanity = 50;');
  const owned = await ev('window.__WMRS__.ownedItemIds()');
  check(owned.length === 20 && owned.includes('film_script') && owned.includes('p7'), '全部 13 件道具 + 7 块拼图都进入背包清单', owned.length);
  // 戒指
  const ring = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; const r=w.useItem("ring"); const info=w.ringPulseInfo(); return {ok:r.ok,msg:r.message,detail:r.detail,found:info.found,cd:w.cooldownLeft("item:ring"),again:w.useItem("ring"),pulse:!!w.runtime.ringPulse};})()');
  check(ring.ok && ring.found && ring.detail.includes('米') && ring.cd > 0 && ring.again.reason === 'cooldown' && ring.pulse, '房东的戒指：释放灵视脉冲读出最近鬼怪的方向/距离/状态，并进入 20 秒冷却', { detail: ring.detail, cd: ring.cd });
  // 人蛹
  const pupaR = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; const before=s.inventory.pupa; const r=w.useItem("pupa"); return {ok:r.ok,msg:r.message,before,after:s.inventory.pupa,decoy:!!w.runtime.decoy&&w.runtime.decoy.until>Date.now()};})()');
  await sleep(260);
  const lured = await ev('(()=>{const w=__WMRS__;return {lured:w.runtime.watchers[0]&&w.runtime.watchers[0].lured,state:w.runtime.watchers[0]&&w.runtime.watchers[0].state,chase:w.runtime.chase};})()');
  check(pupaR.ok && pupaR.after === pupaR.before - 1 && pupaR.decoy && lured.lured === true && lured.state === 'patrol' && lured.chase === false, '小号人蛹：消耗 1 个掷出，8 秒内无面鬼被诱饵引走（放弃追击/朝诱饵移动）', { r: pupaR, lured });
  await ev('(()=>{const s=__WMRS__.state; s.cooldowns={};})()'); await tp(235, 560, 'realworld');
  const pupaNo = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; const before=s.inventory.pupa; const r=w.useItem("pupa"); return {r,before,after:s.inventory.pupa};})()');
  check(pupaNo.r.ok === false && pupaNo.r.reason === 'no-target' && pupaNo.after === pupaNo.before, '没有鬼在附近时掷人蛹不会浪费（返回 no-target、不消耗）');
  await tp(1176, 3380, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.runtime.decoy = null; window.__WMRS__.runtime.stunUntil = 0; window.__WMRS__.state.cooldowns = {};');
  // 护身符
  const tal = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=50; s.cooldowns={}; w.runtime.guardUntil=0; const r=w.useItem("talisman"); const guardOn=w.runtime.guardUntil>Date.now(); const cd=w.cooldownLeft("item:talisman"); const dmg=w.damageSanity(10,"ghost"); return {ok:r.ok,msg:r.message,sanity:s.sanity,guardOn,guardAfter:w.runtime.guardUntil,cd,dmg};})()');
  check(tal.ok && tal.guardOn && tal.cd > 0 && tal.cd <= 25 && Math.abs(tal.dmg - 4.3) < 0.05 && tal.guardAfter === 0, '孟诗的护身符：先回 8 点精神并获得「护身」，下一次精神伤害再减半（10 → 4.25 ≈ 4.3）', { msg: tal.msg, dmg: tal.dmg });
  // 工作证
  const pass = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.equipped.trinket=null; const p0=w.shopPrice("special"), c0=w.effectiveAttr("charm"); const a=w.useItem("cinema_pass"); const p1=w.shopPrice("special"), c1=w.effectiveAttr("charm"); const b=w.useItem("teacher_pass"); const brain=w.effectiveAttr("brain"); const trinket=s.equipped.trinket; const c=w.useItem("teacher_pass"); return {p0,p1,c0,c1,a:a.ok,b:b.ok,brain,trinket,afterUnequip:s.equipped.trinket};})()');
  check(pass.p1 < pass.p0 && pass.c1 === pass.c0 + 1 && pass.brain === 9 && pass.trinket === 'teacher_pass' && pass.afterUnequip === null, '天堂电影院工作证：魅力 +1、灶台再降价；教师工作证：脑力 +2；饰品槽互斥、可卸下', pass);
  // 合照
  const photo = await ev('(()=>{const w=__WMRS__,s=w.state; s.sanity=50; s.attrs.evil=0; s.currency=20; s.cooldowns={}; const r=w.useItem("cursed_photo"); return {ok:r.ok,msg:r.message,sanity:s.sanity,evil:s.attrs.evil,currency:s.currency,cd:w.cooldownLeft("item:cursed_photo"),again:w.useItem("cursed_photo")};})()');
  check(photo.ok && photo.sanity === 42 && photo.evil === 1 && photo.currency === 23 && photo.cd > 0 && photo.again.reason === 'cooldown', '被诅咒的十七人合照：精神 -8、恶念 +1、香火 +3，45 秒冷却', { msg: photo.msg, sanity: photo.sanity, evil: photo.evil, cur: photo.currency });
  // 作业：关掉手电，在 25 秒显形期内捡起附近回响
  await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.flashlight=false; s.battery=50; s.sanity=50; s.attrs.evil=1; w.runtime.revealUntil=0;})()');
  await tp(520, 4510, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999;');
  const beforeEcho = await ev('(()=>{const w=__WMRS__; const n=w.nearestInteractable(); return n?n.id:null;})()');
  const hw = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; const r=w.useItem("cursed_homework"); return {ok:r.ok,msg:r.message,sanity:s.sanity,evil:s.attrs.evil,reveal:w.runtime.revealUntil>Date.now(),cd:w.cooldownLeft("item:cursed_homework")};})()');
  await sleep(180);
  const afterEcho = await ev('(()=>{const w=__WMRS__; const n=w.nearestInteractable(); return n?n.id:null;})()');
  check(beforeEcho !== 'echo_e_apt_05' && afterEcho === 'echo_e_apt_05' && hw.ok && hw.sanity === 44 && hw.evil === 2 && hw.reveal && hw.cd > 0, '被诅咒的课后作业：精神 -6、恶念 +1，关掉手电也能让附近未拾取回响显形并成为可交互目标', { beforeEcho, afterEcho, msg: hw.msg });
  // 鱼缸
  const fish = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.sanity=50; const r=w.useItem("goldfish"); const s1=s.sanity; s.flags.yingyue_done=true; const cnt=w.itemCount("goldfish"); const r2=w.useItem("goldfish"); return {ok:r.ok,s1,cnt,after:r2.reason};})()');
  check(fish.ok && fish.s1 === 60 && fish.cnt === 0 && fish.after === 'empty', '装着金鱼的鱼缸：使用恢复 10 精神；交给应月后自动离开背包（不可再用）', fish);
  // 剧本
  await ev('window.__WMRS__.runtime.buffs = {};');
  const script = await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.sanity=50; const r=w.useItem("film_script"); return {ok:r.ok,sanity:s.sanity,buff:w.runtime.buffs.acting||null,msg:r.message};})()');
  check(script.ok && script.sanity === 54 && script.buff && script.buff.mult === 0.75 && script.buff.until > Date.now(), '剧本《恶之花》：恢复 4 精神并进入 30 秒「入戏」（察觉范围 ×0.75）', script.msg);
  // 钥匙：临时开闸门 + 暗格补给
  await ev('(()=>{const w=__WMRS__,s=w.state; s.cooldowns={}; s.gateForce={}; s.flags.xq_friend=false; w.syncWatchers();})()');
  await tp(1176, 3040, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999;');
  const gateBefore = await ev('window.__WMRS__.collidesAt(1176,2962,13,"apartment")');
  const keyR = await ev('(()=>{const w=__WMRS__,s=w.state; const r=w.useItem("key"); return {ok:r.ok,msg:r.message,force:s.gateForce.gate6||0,cd:w.cooldownLeft("item:key")};})()');
  const gateAfter = await ev('window.__WMRS__.collidesAt(1176,2962,13,"apartment")');
  await ev('window.__WMRS__.state.gateForce.gate6 = Date.now() - 1');
  const gateExpired = await ev('window.__WMRS__.collidesAt(1176,2962,13,"apartment")');
  check(gateBefore === true && keyR.ok && gateR_ok(keyR) && gateAfter === false && gateExpired === true && keyR.cd > 40, '房东的钥匙：对未开启的楼梯闸门使用可临时打开 30 秒（过期恢复阻挡），不改变剧情条件', { gateBefore, gateAfter, gateExpired, msg: keyR.msg, cd: keyR.cd });
  await ev('window.__WMRS__.state.flags.xq_friend=true; window.__WMRS__.state.flags.skill_zhaohun=true;'); await sleep(120);
  await tp(300, 3810, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.state.cooldowns = {};');
  const keyStash = await ev('(()=>{const w=__WMRS__,s=w.state; const total=()=>["candle","soup","special"].reduce((a,k)=>a+s.inventory[k],0); const before=total(); const c0={...s.inventory}; const r=w.useItem("key"); return {ok:r.ok,msg:r.message,gain:total()-before,cd:w.cooldownLeft("item:key"),before:c0,after:{...s.inventory}};})()');
  check(keyStash.ok && keyStash.gain === 1 && keyStash.cd > 90, '附近没有闸门时，房东的钥匙打开暗格：随机摸出一份补给并进入 100 秒冷却', { msg: keyStash.msg, gain: keyStash.gain, cd: keyStash.cd });
  // 拼图不可使用
  check((await ev('window.__WMRS__.useItem("p1")')).reason === 'unusable', '拼图（p1）不可直接使用，返回 unusable');
  // 背包分类 UI
  await ev('(()=>{const w=__WMRS__,s=w.state; s.flags.yingyue_done=false; s.cooldowns={}; w.openBackpack();})()'); await sleep(220);
  const bpAll = await ev('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type, cards:document.querySelectorAll(".bp-card").length, actions:document.querySelectorAll(".bp-action").length})');
  check(bpAll.type === 'backpack' && bpAll.cards === 20 && bpAll.actions === 1, '背包「全部」页展示 20 件物品，右侧详情含可点击操作按钮', bpAll);
  const counts = {};
  for (const f of ['consumable', 'equip', 'tool', 'patch']) { await clickJS(`.bp-filter[data-filter="${f}"]`); await sleep(120); counts[f] = await ev('document.querySelectorAll(".bp-card").length'); }
  await clickJS('.bp-filter[data-filter="all"]'); await sleep(100);
  check(counts.consumable === 3 && counts.equip === 4 && counts.tool === 6 && counts.patch === 7, '背包分类过滤正确：消耗品 3 / 装备 4 / 奇物 6 / 拼图 7', counts);
  await clickJS('.bp-card[data-item="teacher_pass"]'); await sleep(140);
  const bpDetail = await ev('({name:document.querySelector(".bp-detail-name").textContent, action:document.querySelector(".bp-action").textContent, effect:document.querySelector(".bp-effect").textContent.slice(0,20)})');
  check(bpDetail.name === '益民私立学院教师工作证' && bpDetail.action === '佩戴' && bpDetail.effect.includes('脑力 +2'), '点击背包装备卡可查看详情并佩戴', bpDetail);
  await page.press('Escape', 'Escape'); await sleep(200);

  log('\n=== 7. 444 号聊天室（Lv.3 + 黄赢线索 + 里世界 03:59–04:01） ===');
  await setFlags({ met_huang: true, visited_apt: true, tv_done: true });
  await tp(640, 3900, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.state.worldMinutes = 239.5; window.__WMRS__.state.flags.chat_444 = false; window.__WMRS__.state.currency = 10; window.__WMRS__.runtime.chatNotified = false;');
  await page.press('KeyT', 't'); await sleep(280);
  const chat = await ev('(()=>{const w=__WMRS__,s=w.state,m=w.ui.modal; return {type:m&&m.type, msgs:document.querySelectorAll(".chat-msg").length, flag:s.flags.chat_444, cur:s.currency, status:document.querySelector(".chat-topbar")?document.querySelector(".chat-topbar").textContent:""};})()');
  check(chat.type === 'chat' && chat.msgs === 11 && chat.flag === true && chat.cur === 12 && chat.status.includes('在线'), '凌晨 03:59–04:01 按 T 打开 444 号聊天室：显示 11 条消息、首次进入奖励香火 +2 并记录 chat_444', chat);
  await page.press('Escape', 'Escape'); await sleep(200);
  await ev('window.__WMRS__.state.worldMinutes = 100;');
  await page.press('KeyT', 't'); await sleep(240);
  const chatOff = await ev('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type, hasWait:!!document.querySelector(\'[data-action="chat-wait"]\'), text:document.querySelector(".chat-wait")?document.querySelector(".chat-wait").textContent.slice(0,40):""})');
  check(chatOff.type === 'chat' && chatOff.hasWait && chatOff.text.includes('房间还没亮'), '非开放时段打开聊天室显示离线状态与「等到凌晨」按钮', chatOff);
  await clickReal('[data-action="chat-wait"]');
  await sleep(180);
  const waited = await ev('({modal:__WMRS__.ui.modal, mins:__WMRS__.state.worldMinutes})');
  check(waited.modal === null && waited.mins >= 238.55 && waited.mins < 241, '点击「等到 03:58」后里世界时钟跳到凌晨等待时段，游戏恢复运行', waited);
  await ev('window.__WMRS__.state.worldMinutes = 50;');

  log('\n=== 8. 剧情过场动画（覆盖层不阻塞底层逻辑 · 空格跳过） ===');
  check((await ev('GameCinematics.list().length')) === 18, '18 个剧情过场场景定义完整（15 段剧情 + tvRiot / doorDeath / notLook 三段危险死亡演出）');
  const cine1 = await ev('(()=>{const ok=__WMRS__.playCine("reunion"); return {ok, cur:GameCinematics.current(), shown:!document.getElementById("cineLayer").classList.contains("hidden")};})()');
  await sleep(500);
  const cineMid = await ev('(()=>{const c=GameCinematics.current(); const cv=document.getElementById("cineCanvas"); const ctx=cv.getContext("2d"); const d=ctx.getImageData(0,0,cv.width,cv.height).data; let lit=0; for(let i=3;i<d.length;i+=4*997){ if(d[i]>10||d[i-1]>10||d[i-2]>10) lit++; } return {cur:c&&c.id, t:c&&c.t, lit};})()');
  check(cine1.ok && cine1.cur && cine1.cur.id === 'reunion' && cine1.shown && cineMid.cur === 'reunion' && cineMid.t > 0.2 && cineMid.lit > 20, 'playCine 播放过场：覆盖层显示、时间轴推进、画布真实绘制出像素', { cur: cineMid.cur, t: cineMid.t, lit: cineMid.lit });
  await page.press('Space', ' '); await sleep(200);
  check((await ev('GameCinematics.current() === null && document.getElementById("cineLayer").classList.contains("hidden")')) === true, '按空格立即跳过并隐藏过场层');
  await ev('window.__WMRS__.playCine("tv44")'); await sleep(220);
  const autoEnd = await waitFor('GameCinematics.current() === null && document.getElementById("cineLayer").classList.contains("hidden")', 9000, 200);
  check(autoEnd, '过场动画无需操作也会按时自动结束并淡出（未卡死）');
  // 剧情钩子：第一次看电视时自动播放 tv44，且底层选项照常可操作
  await setFlags({ know_wei_wish: true, tv_done: false });
  await tp(195, 3760, 'apartment'); await ev('window.__WMRS__.runtime.invulnT = 9999; window.__WMRS__.state.flags.cineSeen = window.__WMRS__.state.flags.cineSeen || []; window.__WMRS__.state.cineSeen = [];');
  const nearTv = await ev('(()=>{const n=__WMRS__.nearestInteractable(); return n?n.id:null;})()');
  await pressE(); await sleep(280);
  const tvHook = await ev('(()=>{const w=__WMRS__; const c=GameCinematics.current(); return {near:window.__nearTv, type:w.ui.modal&&w.ui.modal.type, title:w.ui.modal&&w.ui.modal.spec&&w.ui.modal.spec.title, cine:c&&c.id, seen:w.state.cineSeen.slice()};})()'.replace('window.__nearTv', JSON.stringify(nearTv)));
  check(nearTv === 'tv_1044' && tvHook.type === 'choice' && tvHook.title.includes('44 台') && tvHook.cine === 'tv44' && tvHook.seen.includes('tv44'), '剧情钩子：第一次打开 44 台电视时自动播放「阴间小剧场」过场，同时底层选择框立即可用', tvHook);
  // 过场播放中点选底层选项仍然生效（过场层 pointer-events:none 不吞点击）
  if (nearTv === 'tv_1044' && tvHook.type === 'choice') { await sleep(120); await page.realClick('[data-action="choice-pick"][data-index="1"]'); await sleep(250); }
  const under = await ev('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type, body:__WMRS__.ui.modal&&__WMRS__.ui.modal.spec&&__WMRS__.ui.modal.spec.body})');
  check(under.type === 'choice' && under.body && under.body.includes('你的声音'), '过场动画覆盖期间，真实鼠标点击底层选项仍然生效（不阻塞游戏交互）', { type: under.type });
  await ev('window.__WMRS__.closeModal(true); if(window.GameCinematics) GameCinematics.stop();'); await sleep(150);
  await setFlags({ tv_done: true });

  log('\n=== 9. 角色语音（按角色声线 · 对话自动朗读 · 开关与语速设置） ===');
  const voiceInfo = await ev('(()=>{const g=GameVoice.getState(); const V=GameVoice; return {supported:g.supported,enabled:g.enabled,zh:g.zhVoices.length,tts:g.ttsAvailable, xuqin:V.profileKey("徐琴"), warden:V.profileKey("楼长"), meng:V.profileKey("孟诗"), lixue:V.profileKey("厉雪"), sys:V.profileKey("系统 / 44台"), p1:V.profileFor("徐琴").pitch, p2:V.profileFor("楼长").pitch, p3:V.profileFor("孟诗").pitch};})()');
  check(voiceInfo.supported && voiceInfo.enabled && voiceInfo.xuqin === 'xuqin' && voiceInfo.warden === 'warden' && voiceInfo.meng === 'meng' && voiceInfo.lixue === 'lixue' && voiceInfo.sys === 'system', '语音模块启用：徐琴/楼长/孟诗/厉雪/系统各自映射到不同角色声线', voiceInfo);
  check(voiceInfo.p1 !== voiceInfo.p2 && voiceInfo.p1 !== voiceInfo.p3 && voiceInfo.p2 !== voiceInfo.p3, '不同角色使用不同音高（徐琴高而甜、楼长低沉、孟诗苍老）', { 徐琴: voiceInfo.p1, 楼长: voiceInfo.p2, 孟诗: voiceInfo.p3 });
  await ev('window.__WMRS__.startDialog("徐琴", ["“宝宝，吃吧。看看姐姐的手艺。”"])'); await sleep(260);
  const spoke = await ev('(()=>{const g=GameVoice.getState(); return {mode:g.mode, last:g.lastUtterance, profile:g.currentProfile, speaker:document.getElementById("dialogSpeaker").textContent, tag:document.getElementById("dialogVoice").textContent, count:g.spokenCount};})()');
  check(spoke.last.includes('宝宝') && spoke.profile === 'xuqin' && spoke.speaker === '徐琴' && spoke.tag.includes('开') && spoke.count >= 1, '打开对话即自动语音朗读：说话人=徐琴、文本传给语音引擎、对话框显示语音开', spoke);
  await clickReal('#dialogVoice');
  const off = await ev('(()=>{const g=GameVoice.getState(); return {enabled:g.enabled, tag:document.getElementById("dialogVoice").textContent, off:document.getElementById("dialogVoice").classList.contains("off")};})()');
  check(off.enabled === false && off.tag.includes('关') && off.off, '点击对话框右上角「语音」按钮可立即关闭角色语音');
  await clickReal('#dialogVoice');
  check((await ev('GameVoice.getState().enabled')) === true, '再次点击恢复开启');
  await ev('(()=>{for(let i=0;i<8 && __WMRS__.ui.screen==="dialog";i++) __WMRS__.advanceDialog();})()'); await sleep(180);
  await ev('window.__WMRS__.openPause()'); await sleep(200);
  const pause = await ev('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type, hasToggle:!!document.getElementById("voiceToggleBtn"), hasRate:!!document.getElementById("voiceRateSlider"), rows:document.querySelectorAll(".setting-row").length})');
  check(pause.type === 'pause' && pause.hasToggle && pause.hasRate && pause.rows >= 4, '暂停菜单新增「角色语音」开关与语速滑条', pause);
  await ev('(()=>{const s=document.getElementById("voiceRateSlider"); s.value=130; s.dispatchEvent(new Event("input",{bubbles:true}));})()');
  check(Math.abs((await ev('GameVoice.rate()')) - 1.3) < 0.001, '语速滑条实时改变语音语速（1.0 → 1.3）');
  await ev('(()=>{const s=document.getElementById("voiceRateSlider"); s.value=100; s.dispatchEvent(new Event("input",{bubbles:true}));})()');
  const savedVoice = await ev('JSON.parse(localStorage.getItem("wmrs_voice_v1")||"null")');
  check(savedVoice && savedVoice.enabled === true && Math.abs(savedVoice.rate - 1) < 0.001, '语音开关与语速持久化到 localStorage（wmrs_voice_v1）', savedVoice);
  await ev('(()=>{const s=document.getElementById("lookSensSlider"); s.value=180; s.dispatchEvent(new Event("input",{bubbles:true}));})()');
  const lookSet = await ev('(()=>{const w=window.__WMRS__; const el=document.getElementById("lookSensVal"); return {sens:w.getLookSens(), label:el?el.textContent:"", saved:JSON.parse(localStorage.getItem("wmrs_look_v1")||"null")};})()');
  check(Math.abs(lookSet.sens - 1.8) < 0.001 && lookSet.saved && Math.abs(lookSet.saved.sens - 1.8) < 0.001 && String(lookSet.label).includes('1.80'), '暂停菜单「鼠标灵敏度」滑条实时生效并持久化（wmrs_look_v1）', lookSet);
  await ev('(()=>{const s=document.getElementById("lookSensSlider"); s.value=100; s.dispatchEvent(new Event("input",{bubbles:true}));})()');
  check((await ev('(()=>{const s=document.getElementById("lookSensSlider"); return {has:!!s, val:s&&s.value, sens:window.__WMRS__.getLookSens()};})()')).sens === 1, '鼠标灵敏度可调回 1.00×');
  await page.press('Escape', 'Escape'); await sleep(160);

  log('\n=== 10. 存档兼容（成长字段保存/读取 · 旧版 v2 存档迁移补发点数） ===');
  const saveOk = await ev('(()=>{const w=__WMRS__,s=w.state; s.attrs.body=6; w.saveGame(false); const d=JSON.parse(localStorage.getItem("wmrs_save_v2")); return {hasProgress:!!d.state.progress, hasSkills:!!d.state.skills, hasEquipped:!!d.state.equipped, body:d.state.attrs.body, attrPoints:d.state.progress.attrPoints};})()');
  check(saveOk.hasProgress && saveOk.hasSkills && saveOk.hasEquipped && saveOk.body === 6 && saveOk.attrPoints === saveOk.attrPoints, '本地存档 v2 写入 growth 字段（progress/skills/attrs/equipped）', saveOk);
  await ev('window.__WMRS__.state.attrs.body = 29;');
  const loadOk = await ev('(()=>{const w=__WMRS__; const ok=w.loadGame(); return {ok, body:w.state.attrs.body, lv:w.calcLevel(), ms:w.maxSanity()};})()');
  check(loadOk.ok && loadOk.body === 6 && loadOk.lv === 5, 'loadGame 从存档还原成长进度（内存里被改的体力 29 恢复为存档值 6）', loadOk);
  const noDup = await ev('(()=>{const w=__WMRS__,s=w.state; s.inventory.pupa=0; s.flags.human_pupa=true; w.saveGame(false); const ok=w.loadGame(); return {ok, pupa:w.state.inventory.pupa};})()');
  check(noDup.ok && noDup.pupa === 0, '新格式存档里 pupa:0（已掷完）读档后不会被旧档迁移逻辑错误补回 1（防刷道具）', noDup);
  const legacy = await ev(`(()=>{const w=__WMRS__; const d=JSON.parse(localStorage.getItem("wmrs_save_v2")); d.state.progress=undefined; d.state.skills=undefined; d.state.equipped=undefined; d.state.cooldowns=undefined; d.state.gateForce=undefined; d.state.cineSeen=undefined; delete d.state.attrs.body; delete d.state.attrs.brain; delete d.state.attrs.luck; delete d.state.attrs.evil; d.state.attrs.charm=-10; d.state.flags={tv_done:true, xq_friend:true, ring:true, key:true, human_pupa:true, visited_apt:true}; d.state.inventory={candle:2,soup:0,special:0}; d.state.map='apartment'; d.state.sanity=75; localStorage.setItem("wmrs_save_v2", JSON.stringify(d)); const ok=w.loadGame(); const s=w.state; return {ok, lv:w.calcLevel(), seen:s.progress.levelSeen, attr:s.progress.attrPoints, skill:s.progress.skillPoints, body:s.attrs.body, ring:s.equipped.ring, pupa:s.inventory.pupa, sanity:s.sanity, acting:w.skillLevel("acting")};})()`);
  check(legacy.ok && legacy.lv === 3 && legacy.seen === 3 && legacy.attr === 4 && legacy.skill === 2, '旧版 v2 存档迁移：按已达 Lv.3 补发 4 点属性点 + 2 点技能点', legacy);
  check(legacy.body === 4 && legacy.ring === 'ring' && legacy.pupa === 1 && legacy.sanity === 75 && legacy.acting === 1, '旧档缺省字段补齐：体力回到基础上限 4、自动佩戴戒指、小号人蛹计数补 1、精神与技能保留', legacy);

  check(page.errors.length === 0, '成长系统验收全程无 JavaScript 运行时错误', page.errors.slice(0, 6));
} catch (e) {
  fail++; log('  ✗ 成长系统测试异常：' + (e && e.stack || e));
  try { log('STATE ' + JSON.stringify(await ev('(()=>{const s=window.__WMRS__.state,w=window.__WMRS__;return {map:s.map,screen:w.ui.screen,modal:w.ui.modal&&w.ui.modal.type,flags:s.flags,progress:s.progress,attrs:s.attrs,skills:s.skills,lv:w.calcLevel()}})()'))); } catch (e2) { /* ignore */ }
  try { log('ERRORS ' + JSON.stringify(page.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n成长系统验收：${pass} 通过 / ${fail} 失败` + (page.errors.length ? ` / 运行时错误 ${page.errors.length}` : ''));
  fs.writeFileSync(path.join(ROOT, 'tests/systems-last.log'), lines.join('\n') + '\n' + (page.errors.length ? '\nERRORS:\n' + page.errors.join('\n') : ''), 'utf8');
  await page.close(); server.close();
  if (fail > 0 || page.errors.length > 0) process.exitCode = 1;
}
function gateR_ok(k) { return !!(k.force && k.force > Date.now()); }
