// 《完美人生：一号公寓》全流程验收：真实键鼠事件驱动，从标题走到真结局「这个世界的家人」
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';

const { server, url } = await startServer();
const page = await launchPage(9352);
let pass = 0, fail = 0; const failures = []; const logLines = [];
function log(...a) { const s = a.join(' '); console.log(s); logLines.push(s); }
function check(cond, msg, extra) {
  if (cond) { pass++; log('  ✓ ' + msg); }
  else { fail++; failures.push(msg); log('  ✗ ' + msg + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); }
}
const ev = expr => page.eval(expr);
const flags = () => ev('window.__WMRS__.state.flags');
async function waitFor(expr, timeout = 4500, interval = 65) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await ev(expr)) return true; await sleep(interval); }
  return false;
}
async function advanceDialog(max = 100) {
  let n = 0;
  while (n < max) {
    const info = await ev('(()=>{const u=window.__WMRS__.ui;return {screen:u.screen,dialog:!!u.dialog}})()');
    if (info.screen !== 'dialog' || !info.dialog) return true;
    await page.press('KeyE', 'e'); await sleep(22); n++;
  }
  return false;
}
async function tp(x, y, map) {
  await ev(`window.__WMRS__.teleport(${x},${y}${map ? ',' + JSON.stringify(map) : ''})`);
  await sleep(160);
}
async function near() { return ev('(()=>{const n=window.__WMRS__.nearestInteractable();return n?{id:n.id,kind:n.kind,label:n.promptLabel||n.label}:null})()'); }
async function pressE() { await page.press('KeyE', 'e'); await sleep(200); }
async function clickSel(sel) { await sleep(110); const ok = await ev(`!!document.querySelector(${JSON.stringify(sel)})`); if (!ok) throw new Error('元素不存在: ' + sel); await page.realClick(sel); await sleep(220); }
async function choice(i) { return clickSel(`[data-action="choice-pick"][data-index="${i}"]`); }
async function modalInfo() { return ev('(()=>{const u=window.__WMRS__.ui;const m=u.modal;return m?{type:m.type,title:m.spec&&m.spec.title,body:m.spec&&m.spec.body,choices:m.spec&&m.spec.choices?m.spec.choices.map(c=>({label:c.label,desc:c.desc,disabled:!!c.disabled})):null,confirmLabel:m.confirmLabel}:null})()'); }
async function screen() { return ev('window.__WMRS__.ui.screen'); }
async function shot(n) { try { return await page.screenshot(n); } catch (e) { return null; } }
async function chooseAndAdvance(i) { await choice(i); await advanceDialog(); await sleep(180); }

try {
  await page.goto(url);
  await ev('localStorage.clear()'); await page.goto(url); await sleep(500);
  log('\n=== 1. 标题 / 开场 / 表世界基础操作 ===');
  check((await ev('document.title')).includes('一号公寓'), '标题正确：完美人生：一号公寓');
  check(await ev('document.querySelector(".logo-sub").textContent.includes("一 号 公 寓")'), '标题副标「一号公寓」');
  check(await ev('!!window.__WMRS__ && window.__WMRS__.ui.screen==="title"'), '游戏初始化并停在标题');
  check(await ev('window.__WMRS__.hasSave()===false'), '干净环境无存档');
  await clickSel('[data-action="start-new"]');
  check(await ev('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "avatar" && document.querySelectorAll(".avatar-card").length === 4'), '开始新游戏先选择玩家形象（4 套参考形象可选）');
  await clickSel('[data-action="avatar-confirm"]'); await sleep(220);
  check(await screen() === 'intro', '点击开始后进入开场白');
  check(await ev('document.getElementById("hud").classList.contains("hidden")'), '开场白时 HUD 隐藏');
  await shot('pt-01-intro');
  await clickSel('[data-action="intro-enter"]');
  await sleep(450);
  let s = await ev('(()=>{const s=window.__WMRS__.state;return {map:s.map,x:s.player.x,y:s.player.y,screen:window.__WMRS__.ui.screen,obj:window.__WMRS__.getObjective()}})()');
  check(s.map === 'realworld' && s.screen === 'playing', '序章结束进入表世界 · 新沪老城区', s);
  const info3d = await ev('(()=>{const i=window.__WMRS__.get3DInfo();return {use3D:i.use3D,map:i.three&&i.three.map,err:i.three&&i.three.error,calls:i.three&&i.three.calls,frames:i.three&&i.three.frames}})()');
  check(info3d.use3D && info3d.map === 'realworld' && !info3d.err && info3d.calls > 20 && info3d.frames > 0, '游戏运行在第一人称 3D 大世界（Three.js WebGL 真实渲染，非 2D 俯视）', info3d);
  check(await ev('!document.getElementById("scene3d").classList.contains("hidden") && document.getElementById("game").classList.contains("hidden")'), '游戏阶段显示 WebGL 场景画布并隐藏旧 2D 俯视画布');
  check(s.obj.includes('魏有福的父亲'), '初始目标引导拜访魏有福的父亲', s.obj);
  check(await ev('!document.getElementById("hud").classList.contains("hidden")'), '进入游戏后 HUD 显示');
  // 无头软件 WebGL 首帧编译较慢：等待渲染循环稳定跑满若干帧后再发真实按键，避免把首帧耗时误判为移动失效
  { const f0 = await ev('window.Game3D ? window.Game3D.engine.debug.frames : 0'); for (let i = 0; i < 80; i++) { await sleep(75); if (await ev(`(window.Game3D ? window.Game3D.engine.debug.frames : 0) - ${f0} >= 12`)) break; } }
  // 真实键盘移动
  const x0 = s.x, y0 = s.y;
  await page.key('KeyD', 'd'); await sleep(380); await page.key('KeyD', 'd', { up: true }); await sleep(120);
  const afterMove = await ev('(()=>{const p=window.__WMRS__.state.player;return {x:p.x,y:p.y}})()');
  check(afterMove.x > x0 + 20, '真实按键 D 使玩家向右移动', { x0, x1: afterMove.x });
  await page.key('KeyW', 'w'); await sleep(260); await page.key('KeyW', 'w', { up: true }); await sleep(120);
  const afterMove2 = await ev('(()=>{const p=window.__WMRS__.state.player;return {x:p.x,y:p.y}})()');
  check(afterMove2.y < afterMove.y - 8, '真实按键 W 使玩家向上移动', { y0: afterMove.y, y1: afterMove2.y });
  // 手电 / 潜行
  await page.press('KeyF', 'f'); await sleep(120);
  check(await ev('window.__WMRS__.state.flashlight === false'), 'F 键关闭手电');
  await page.press('KeyF', 'f'); await sleep(120);
  check(await ev('window.__WMRS__.state.flashlight === true'), 'F 键重新打开手电');
  await page.press('KeyC', 'c'); await sleep(120);
  check(await ev('window.__WMRS__.state.crouch === true'), 'C 键切换潜行');
  await page.press('KeyC', 'c'); await sleep(120);
  // 地图 / 手记 / 暂停
  await page.press('KeyM', 'm'); await sleep(250);
  check((await modalInfo()).type === 'map', 'M 键打开双世界地图');
  await shot('pt-02-map-early');
  await page.press('Escape', 'Escape'); await sleep(150);
  await page.press('Tab', 'Tab'); await sleep(250);
  check((await modalInfo()).type === 'journal', 'Tab 键打开手记');
  let ji = await ev('(()=>{const u=window.__WMRS__.ui;return {modal:u.modal&&u.modal.type,tab:u.journalTab,tabs:document.querySelectorAll(".journal-tab").length,quests:document.querySelectorAll(".quest-card").length}})()');
  check(ji.tabs === 5 && ji.quests >= 14, '手记含五个分页与完整任务清单', ji);
  await clickSel('[data-action="journal-tab"][data-tab="profile"]');
  check(await ev('document.querySelectorAll(".attr-card").length === 9'), '档案页显示九项属性');
  check(await ev('document.querySelector(".journal-content").textContent.includes("回魂")'), '档案页显示天赋「回魂」');
  await clickSel('[data-action="journal-tab"][data-tab="items"]');
  check(await ev('document.querySelectorAll(".item-card").length >= 3'), '物品页列有消耗品');
  await page.press('Escape', 'Escape'); await sleep(150);
  await page.press('Escape', 'Escape'); await sleep(200);
  check((await modalInfo()).type === 'pause', 'Esc 打开暂停菜单');
  await clickSel('[data-action="resume"]'); await sleep(150);
  check(await screen() === 'playing' && (await modalInfo()) === null, '继续探索关闭暂停');

  log('\n=== 2. 退出规则：未完成新手任务 / 未知魏有福心愿 ===');
  await tp(170, 440); let n = await near();
  check(n && n.id === 'headset_home', '出租屋头盔可交互', n);
  await pressE(); await sleep(300);
  check(await screen() === 'dialog', '首次戴上头盔触发系统欢迎');
  await advanceDialog(); await sleep(300);
  let f = await flags();
  check(f.visited_apt === true, '首次进入里世界记录 visited_apt');
  s = await ev('(()=>{const s=window.__WMRS__.state;return {map:s.map,x:s.player.x,y:s.player.y}})()');
  check(s.map === 'apartment' && Math.abs(s.x - 300) < 3 && Math.abs(s.y - 3810) < 3, '首次登录出现在1044凶宅', s);
  check((await ev('window.__WMRS__.getObjective()')).includes('魏有福的父亲'), '未知心愿时目标提示退出问魏父');
  await tp(230, 3750); n = await near();
  check(n && n.id === 'tv_1044', '客厅电视可交互', n);
  await pressE(); await sleep(250);
  check(await screen() === 'dialog' && (await ev('window.__WMRS__.ui.dialog.speaker')).includes('1044'), '未知心愿时电视仅给提示，不进入任务');
  await advanceDialog(); await sleep(150);
  check((await flags()).tv_done !== true, '未贸然完成看电视任务');
  await tp(250, 3935); n = await near();
  check(n && n.id === 'helmet_1044', '1044的游戏头盔可交互', n);
  await pressE(); await sleep(200);
  check(await screen() === 'dialog' && (await ev('window.__WMRS__.ui.dialog.lines.map(l=>l.t).join("").includes("退出键是灰色的")')), '未完成任务时系统提示退出键灰色');
  await advanceDialog(); await sleep(350);
  check((await ev('window.__WMRS__.state.map')) === 'realworld', '新手引导允许先摘下头盔回现实');

  log('\n=== 3. 表世界：魏有福的未了心愿 / 黄赢 / 试镜 / 厉雪 ===');
  await tp(1910, 468); n = await near(); check(n && n.id === 'wei_grandpa', '北街21号院可找到魏有福的父亲', n);
  await pressE(); await sleep(200); await advanceDialog(); await sleep(180);
  f = await flags(); check(f.know_wei_wish === true && f.met_wei === true, '获得魏有福的未了心愿：婚礼与凶手');
  await shot('pt-03-realworld');
  await tp(1165, 470); n = await near(); check(n && n.id === 'huangying', '深空科技体验馆前可找到黄赢', n);
  await pressE(); await sleep(200); await advanceDialog(); await sleep(180);
  f = await flags(); check(f.met_huang === true, '结识黄赢并听到黑盒三条提示');
  await tp(1545, 470); n = await near(); check(n && n.id === 'jiangyi', '片场可找到姜义', n);
  await pressE(); await sleep(200);
  let mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('试镜'), '姜义触发《恶之花》试镜');
  await choice(0); await sleep(180);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.body.includes('滑稽'), '试镜错误选项被纠正（不消耗生命）');
  await choice(1); await sleep(250);
  check(await screen() === 'dialog', '正确演出后姜义认可');
  await advanceDialog(); await sleep(180);
  f = await flags(); check(f.film_job === true, '获得《恶之花》魏有福演出机会');

  log('\n=== 4. 1044凶宅：看电视 / 戒指 / 八号短歌 ===');
  await tp(170, 440); await pressE(); await sleep(350);
  check((await ev('window.__WMRS__.state.map')) === 'apartment', '再次戴上头盔进入里世界');
  await tp(230, 3750); await pressE(); await sleep(220);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('44 台'), '看电视任务进入44台阴间小剧场');
  await choice(1); await sleep(180); // 错误选项
  let s2 = await ev('window.__WMRS__.state.sanity'); check(s2 < 100, '错误选择扣除精神阈值', s2);
  await choice(0); await sleep(180);
  const tvR = await ev('(()=>{const w=__WMRS__,r=w.runtime.tvRitual; if(!r) return null; return {active:r.active,mode:r.mode,seat:r.seat,seated:!!w.runtime.myTvSeated,progress:r.progress};})()');
  check(tvR && tvR.active && tvR.mode === 'single' && tvR.seated === true, '共情魏有福后自动入座，进入实时「44台」观看仪式（自由移动/离座暴动）', tvR);
  check(!(await ev('!!window.__WMRS__.ui.modal')), '选择后不再被全屏对话框挡住：事件面板关闭，玩家进入动作');
  await ev('__WMRS__.completeTvRitual()'); await sleep(750);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('相亲相爱一家人'), '共情魏有福后进入第二阶段');
  await choice(0); await sleep(300);
  await advanceDialog();
  f = await flags(); s = await ev('(()=>{const s=window.__WMRS__.state;return {sanity:s.sanity,currency:s.currency,lvl:window.__WMRS__.calcLevel(),ring:window.__WMRS__.state.flags.ring}})()');
  check(f.tv_done === true && f.ring === true && f.key === true && f.human_pupa === true, '看电视任务完成，获得戒指 / 钥匙 / 人蛹', f);
  check(s.lvl === 2, '看电视后升至等级 2', s.lvl);
  await tp(520, 3760); n = await near(); check(n && n.id === 'mirror_1044', '卫生间水雾镜可交互', n);
  await pressE(); await sleep(200); await advanceDialog(); await sleep(180);
  f = await flags(); check(f.eight_song === true && f.read_song === true, '发现八号的短歌并记入手记', { eight_song: f.eight_song, read_song: f.read_song });
  // 旧床回复
  await ev('window.__WMRS__.state.sanity = 40'); await tp(420, 3960); n = await near(); check(n && n.id === 'bed_1044', '1044旧床可交互', n);
  await pressE(); await sleep(180);
  check(await ev('window.__WMRS__.state.sanity') === 60, '旧床休息恢复 20 点精神阈值');
  check(await ev('window.__WMRS__.hasSave() === true'), '休息后已写入本地存档');
  // 退出并汇报八号短歌
  await tp(250, 3935); await pressE(); await sleep(300);
  check((await ev('window.__WMRS__.state.map')) === 'realworld', '完成任务后可从游戏头盔退出到表世界');
  await tp(790, 470); n = await near(); check(n && n.id === 'lixue', '幸福路派出所可找到厉雪', n);
  await pressE(); await sleep(220);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.choices.some(c => c.label.includes('八号的短歌')), '厉雪对话出现“汇报八号短歌”选项', mi && mi.choices && mi.choices.map(c => c.label));
  let idxForest = mi.choices.findIndex(c => c.label.includes('八号的短歌'));
  await choice(idxForest); await sleep(250); await advanceDialog(); await sleep(250);
  f = await flags(); check(f.case_forest === true && f.heart_foster === true && f.read_forest === true, '向厉雪汇报后现实线推进：黑色森林与童装', { case_forest: f.case_forest, read_forest: f.read_forest });
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title === '厉雪', '汇报后回到厉雪对话菜单');
  if (mi && mi.choices) await choice(mi.choices.length - 1);

  log('\n=== 5. 三楼：孟诗 / 保险丝 / 护身符 / 1034 / 冰柜 ===');
  // tv_done 返回现实后已是清晨 06:00：按新的强制黑盒时间规则，等到下一个午夜窗口再戴头盔
  await ev('window.__WMRS__.state.worldMinutes = 12; window.__WMRS__.updateHUD(true);');
  await tp(170, 440); await pressE(); await sleep(350);
  check((await ev('window.__WMRS__.state.map')) === 'apartment', '回到一号公寓');
  await tp(150, 4350); n = await near(); check(n && n.id === 'fuse_1031', '1031保险丝可交互', n);
  await pressE(); await sleep(200); await advanceDialog(); await sleep(180);
  f = await flags(); check(f.fuse_done === true, '修好1031保险丝');
  await tp(420, 4395); n = await near(); check(n && n.id === 'meng_1031', '可与孟诗交谈', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(200);
  f = await flags(); check(f.talisman_given === true && f.talisman_broken !== true, '获得孟诗的护身符');
  await tp(955, 4430); n = await near(); check(n && n.id === 'ku_1034', '1034捉迷藏事件可触发', n);
  await pressE(); await sleep(200);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('蒙眼布'), '1034进入蒙眼布规则怪谈');
  await choice(0); await sleep(180);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('换个玩法'), '进入反向下注阶段');
  await choice(1); await sleep(160); // 错误选项（太温柔）
  let san = await ev('window.__WMRS__.state.sanity'); check(san < 100, '错误应对被群鬼逼近，精神阈值下降', san);
  await choice(0); await sleep(300); await advanceDialog(); await sleep(200);
  f = await flags(); check(f.chenchen_saved === true && f.skill_hide === true && f.talisman_broken === true, '救回晨晨，获得专属被动「捉迷藏」，护身符碎裂');
  check(await ev('window.__WMRS__.calcLevel()') === 3, '寻找晨晨后升至等级 3');
  await tp(880, 4520); n = await near(); check(n && n.id === 'altar_1034', '灵坛暗格可搜出第二块拼图', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(200);
  f = await flags(); check(f.patch_p2 === true && (await ev('window.__WMRS__.patchesCount()')) === 1, '找回第二块拼图（崔彩依）');
  // 回响拾取
  await tp(520, 4550); n = await near(); check(n && n.kind === 'echo' && n.id.includes('e_apt_05'), '打开手电可在1031照出回响「没包完的饺子」', n);
  let cur0 = await ev('window.__WMRS__.state.currency'); await pressE(); await sleep(200); await advanceDialog(); await sleep(180);
  check(await ev('window.__WMRS__.state.echoes.includes("e_apt_05")') === true, '拾取回响并记入手记');
  check(await ev('window.__WMRS__.state.currency') === cur0 + 1, '拾取回响获得 1 点香火');
  await tp(420, 4395); await pressE(); await sleep(180); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.meng_truth === true && f.read_rules === true && f.read_meng === true, '听完孟诗的秘密：冰柜与《公寓楼生存守则》');
  check(await ev('window.__WMRS__.runtime.watchers.length') === 1, '孟诗坦白后，无面鬼出现在楼梯间');
  let rr = await ev('window.__WMRS__.ui.screen');
  check(rr === 'playing', '孟诗长对话结束后回到探索');
  await shot('pt-04-floor3');

  log('\n=== 6. 四至五楼：隐藏任务「不要回头」 ===');
  await tp(1176, 3720); await sleep(350);
  const gotNoLook = await waitFor('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type==="choice" && window.__WMRS__.ui.modal.spec.title.includes("四楼与五楼之间")', 3500);
  check(gotNoLook, '走到四楼与五楼之间自动触发「不要回头」');
  if (gotNoLook) {
    await choice(1); // 回头 -> 旧版只扣精神；现在会直接触发死亡演出（小说规则：回头即死）
    const dyingNL = await waitFor('!!window.__WMRS__.runtime.dying', 2600, 70);
    check(dyingNL, '不要回头：选择「回头看清」触发死亡演出');
    if (dyingNL) { await page.press('Space', ' '); await sleep(520); }
    await waitFor('window.__WMRS__.ui.screen === "playing" && !window.__WMRS__.runtime.dying', 3500, 100);
    check((await flags()).no_look_done !== true && (await ev('window.__WMRS__.state.stats.deaths')) >= 1, '回头死亡计入死亡次数并回到 1044 旧床（任务未完成，可重试）');
    await tp(1176, 3720); await sleep(400);
    const retried = await waitFor('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type==="choice" && window.__WMRS__.ui.modal.spec.title.includes("四楼与五楼之间")', 3500);
    check(retried, '死亡后重新进入楼梯转角可再次触发「不要回头」');
    let mnow = await modalInfo();
    await choice(0); await sleep(180);
    mnow = await modalInfo(); check(mnow.title.includes('1051 的门开着'), '识破假熟人后进入1051抉择');
    await choice(0); await sleep(180);
    mnow = await modalInfo(); check(mnow.title.includes('最后三分钟'), '把无面鬼引入1051后进入关门抉择');
    await choice(0); await sleep(300); await advanceDialog(); await sleep(250);
    f = await flags(); check(f.no_look_done === true && f.midnight_butcher === true, '完成隐藏任务「不要回头」并获得午夜屠夫资格');
    check(await ev('window.__WMRS__.runtime.watchers.length') === 0, '任务完成后无面鬼从楼梯间移除');
  }

  log('\n=== 7. 五至六楼：徐琴的饭局 / 灶台 / 外来者 / 第三块拼图 ===');
  await tp(460, 3345); n = await near(); check(n && n.id === 'xuqin', '1052可找到徐琴', n);
  await pressE(); await sleep(220);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('猪心'), '徐琴的饭局开始：被诅咒的猪心');
  await choice(2); await sleep(160); // 问人肉 -> 错误
  let san2 = await ev('window.__WMRS__.state.sanity'); check(san2 < 100, '饭桌失言会扣除精神阈值', san2);
  await choice(0); await sleep(180);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('你叫什么名字'), '进入名字问答');
  await choice(1); await sleep(300); await advanceDialog(); await sleep(220);
  f = await flags(); s = await ev('(()=>{const s=window.__WMRS__.state;return {charm:s.attrs.charm,cur:s.currency}})()');
  check(f.xq_friend === true && f.explore5_done === true && f.ate_pig_heart === true, '与徐琴成为朋友并完成探索五楼');
  check(s.charm < -10 && s.charm >= -20, '被诅咒的猪心使魅力下降（并叠加此前里世界死亡的永久属性惩罚，魅力最低 -20）', s.charm);
  check(await ev('window.__WMRS__.collidesAt(1176,2962,13,"apartment")===false'), '徐琴友谊开启后，六楼楼梯口放行');
  // 灶台商店
  await tp(215, 3345); n = await near(); check(n && n.id === 'xuqin_kitchen', '1052灶台可交互', n);
  const inv0 = await ev('JSON.parse(JSON.stringify(window.__WMRS__.state.inventory))'); const cur1 = await ev('window.__WMRS__.state.currency');
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'shop', '打开徐琴的灶台商店');
  await clickSel('[data-action="buy-item"][data-item="candle"]'); await sleep(180);
  check(await ev('window.__WMRS__.state.inventory.candle') === inv0.candle + 1 && await ev('window.__WMRS__.state.currency') === cur1 - 2, '用2点香火兑换红烛');
  await shot('pt-05-shop');
  await page.press('Escape', 'Escape'); await sleep(180);
  // 使用红烛测试：先把烛光耗低
  await ev('window.__WMRS__.state.battery = 10; window.__WMRS__.state.flashlight = true; window.__WMRS__.updateHUD(true)');
  await page.press('Digit1', '1'); await sleep(180);
  const selectedOnly = await ev('({battery:window.__WMRS__.state.battery, selected:window.__WMRS__.runtime.quickSelected, candle:window.__WMRS__.state.inventory.candle})');
  check(selectedOnly.battery < 10.8 && selectedOnly.selected === 'candle', '按 1 第一次只拿起红烛并选中，不立即消耗');
  await page.press('Digit1', '1'); await sleep(220);
  check(await ev('window.__WMRS__.state.battery') >= 89, '已选中红烛后再按 1 才使用，烛光 +80');
  // 2F 第一块拼图
  await tp(350, 5120); n = await near(); check(n && n.id === 'patch_1021', '二楼储物间可搜寻第一块拼图', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(200);
  f = await flags(); check(f.patch_p1 === true && await ev('window.__WMRS__.patchesCount()') === 2, '找回第一块拼图（崔天赐），累计 2 块');
  // 六楼
  await tp(340, 2650); n = await near(); check(n && n.id === 'den_1064', '1064巢穴可交互', n);
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('以蛹为饵'), '1064以蛹为饵');
  await choice(0); await sleep(280); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.six_1064_cleared === true && f.cinema_pass === true && f.cursed_photo === true, '徐琴与1051清掉虫楼，获得天堂电影院工作证与合照');
  await tp(890, 2660); n = await near(); check(n && n.id === 'needle_1062', '1062门缝可交互', n);
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('演技'), '1062用演技骗开房门');
  await choice(0); await sleep(280); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.six_1062_cleared === true, '1062的针筒男被解决');
  await tp(740, 2768); n = await near(); check(n && n.id === 'loot_1061', '1061/1063杂物柜可搜', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(240);
  f = await flags(); check(f.six_explored === true && f.patch_p3 === true && await ev('window.__WMRS__.patchesCount()') === 3, '探索六楼完成，找回第三块拼图（肖晴）');
  check((await ev('window.__WMRS__.getObjective()')).includes('1074'), '目标指向七楼1074镜屋');

  log('\n=== 8. 七楼：镜神的游戏 ===');
  await tp(360, 2025); n = await near(); check(n && n.id === 'mirror_1074', '1074等身镜可交互', n);
  await pressE(); await sleep(220); await advanceDialog(); await sleep(200);
  mi = await modalInfo(); check(mi && mi.type === 'mirror', '触发镜神的游戏表情模仿');
  await shot('pt-06-mirror');
  let guard = 0, mirrorOk = false;
  while (guard++ < 300) {
    const st = await ev('(()=>{const u=window.__WMRS__.ui;if(u.modal&&u.modal.type==="mirror"&&u.mirror)return {phase:u.mirror.phase,seq:u.mirror.seq,input:u.mirror.inputIdx,round:u.mirror.round};return null})()');
    if (!st) { mirrorOk = (await flags()).mirror_done === true || await screen() === 'dialog'; break; }
    if (st.phase === 'show') { await sleep(110); continue; }
    if (st.phase === 'input') { const face = st.seq[st.input]; await clickSel(`[data-action="mirror-face"][data-face="${face}"]`); await sleep(70); continue; }
    if (st.phase === 'mercy') { await clickSel('[data-action="mirror-face"][data-face="4"]'); await sleep(250); continue; }
    await sleep(100);
  }
  await advanceDialog(); await sleep(250);
  f = await flags(); check(f.mirror_done === true && f.skill_mirror_bless === true, '镜神的游戏通关，获得镜神的祝福');
  check(await ev('window.__WMRS__.calcLevel()') === 5, '完成镜神任务后升至等级 5');
  check(await ev('window.__WMRS__.collidesAt(1176,1762,13,"apartment")===false'), '八楼台阶放行');

  log('\n=== 9. 八楼：瞳屋 · 三条线索 → 厉雪 → 鱼缸 ===');
  await tp(180, 1365); n = await near(); check(n && n.id === 'ying_bed', '1084床底可查看', n);
  await pressE(); await sleep(160); await advanceDialog(); await sleep(180);
  await tp(540, 1360); n = await near(); check(n && n.id === 'ying_diary', '1084画册日记可查看', n);
  await pressE(); await sleep(160); await advanceDialog(); await sleep(180);
  await tp(330, 1535); n = await near(); check(n && n.id === 'ying_doll', '1084头发人偶可拿起', n);
  await pressE(); await sleep(160); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.ying_clues === true && f.ying_bed_done && f.ying_diary_done && f.ying_doll_done, '集齐瞳屋三条线索');
  check((await ev('window.__WMRS__.getObjective()')).includes('厉雪'), '线索指向表世界的厉雪');
  // 回现实告诉厉雪
  await tp(250, 3935); await pressE(); await sleep(300);
  check((await ev('window.__WMRS__.state.map')) === 'realworld', '回表世界向厉雪汇报应月线索');
  await tp(790, 470); await pressE(); await sleep(220);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.choices.some(c => c.label.includes('应月的三条线索')), '厉雪对话出现应月案汇报选项');
  let idxYing = mi.choices.findIndex(c => c.label.includes('应月'));
  await choice(idxYing); await sleep(250); await advanceDialog(); await sleep(250);
  f = await flags(); check(f.case_yingyue === true && f.goldfish === true && f.read_ying === true, '厉雪查明真相并交付装着金鱼的鱼缸');
  mi = await modalInfo(); if (mi && mi.type === 'choice' && mi.choices) await choice(mi.choices.length - 1);
  await ev('window.__WMRS__.state.worldMinutes = 12; window.__WMRS__.updateHUD(true);');
  await tp(170, 440); await pressE(); await sleep(350);
  await tp(520, 1550); n = await near(); check(n && n.id === 'ying_gift', '1084鱼缸处可交生日礼物', n);
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('生日礼物'), '进入应月生日礼物抉择');
  await choice(1); await sleep(160); // 错误：递纸人
  let san3 = await ev('window.__WMRS__.state.sanity'); check(san3 < 100, '错误的礼物会令应月失控并扣除精神阈值', san3);
  await choice(0); await sleep(300); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.yingyue_done === true && f.skill_childking === true && f.patch_p4 && f.patch_p5, '瞳屋完成：获得孩子王与第四、第五块拼图（阿美、张灵梵）');
  check(await ev('window.__WMRS__.patchesCount()') === 5, '拼图累计 5 / 7');
  check((await ev('window.__WMRS__.getObjective()')).includes('九楼1091'), '目标指向九楼楼长试炼');

  log('\n=== 10. 九楼：F级管理者任务「楼长」 ===');
  await tp(340, 900); n = await near(); check(n && n.id === 'trial_1091', '1091楼长试炼可交互', n);
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'confirm' && mi.confirmLabel === '推开它', '触发F级管理者任务确认框');
  await clickSel('[data-action="confirm-accept"]'); await sleep(250);
  mi = await modalInfo(); check(mi && mi.type === 'trial', '进入管理者记忆试炼');
  await shot('pt-07-trial');
  const correct = [0, 1, 1, 2];
  if (mi && mi.type === 'trial') {
    // 故意错一次：验证死亡计数 +1 与记忆惩罚
    await clickSel('[data-action="trial-option"][data-index="1"]'); await sleep(220);
    let tr = await ev('window.__WMRS__.ui.trial ? {stage:window.__WMRS__.ui.trial.stage,deaths:window.__WMRS__.ui.trial.deaths} : null');
    check(tr && tr.stage === 0 && tr.deaths === 46, '错误选择使死亡计数由45增至46并留在同一幕', tr);
    for (let st = 0; st < 4; st++) {
      const cur = await ev('window.__WMRS__.ui.trial ? window.__WMRS__.ui.trial.stage : -1');
      if (cur < 0) break;
      await clickSel(`[data-action="trial-option"][data-index="${correct[st]}"]`); await sleep(260);
    }
  }
  check(await screen() === 'dialog', '通关记忆后进入前任楼长对话');
  await advanceDialog(); await sleep(280);
  f = await flags();
  check(f.warden_done === true && f.warden_title === true && f.skill_zhaohun === true, '完成楼长试炼：获得F级称号「楼长」与天赋「招魂」');
  check(f.patch_p6 === true && f.patch_p7 === true && await ev('window.__WMRS__.patchesCount()') === 7, '九楼最后两块拼图到手，7 / 7');
  check(await ev('window.__WMRS__.calcLevel()') === 6, '楼长试炼后升至等级 6');
  check(await ev('window.__WMRS__.state.stats.trialDeaths') === 46, '记录本次轮回死亡次数（46）');
  check(await ev('window.__WMRS__.collidesAt(1176,560,13,"apartment")===false'), '十楼台阶放行');
  await tp(330, 190); n = await near(); check(n && n.id === 'wall_map', '1101手绘地图可查看', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.map_unlocked === true, '手绘地图解锁游戏地图功能');
  await tp(510, 195); n = await near(); check(n && n.id === 'desk_1101', '1101书桌遗物可查看', n);
  await pressE(); await sleep(180); await advanceDialog(); await sleep(220);
  f = await flags(); check(f.teacher_pass === true && f.cursed_homework === true && f.loot_1101 === true, '获得益民私立学院教师工作证与被诅咒的课后作业');
  await shot('pt-08-floor10');

  log('\n=== 11. 1044：七块拼图与「这个世界的家人」 ===');
  await tp(445, 3750); n = await near(); check(n && n.id === 'deep_1044', '最深卧室可进行拼图合魂', n);
  await pressE(); await sleep(220); mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('最后一块拼图'), '人体拼图终章开始');
  await choice(0); await sleep(180);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('唯一的家人'), '小八与七人合体的情感抉择');
  await choice(0); await sleep(300); await advanceDialog(); await sleep(280);
  f = await flags(); check(f.family_restored === true && f.skill_touch === true, '七位受害者获救，获得「触摸灵魂深处的秘密」');
  check(await ev('window.__WMRS__.calcLevel()') === 7, '人体拼图后升至等级 7');
  check((await ev('window.__WMRS__.getObjective()')).includes('厉雪'), '目标提示回表世界找厉雪收网');

  log('\n=== 12. 现实收网：孟诗冰柜 → 收网《双生花》 → 真结局 ===');
  // 从里世界退出
  await tp(250, 3935); await pressE(); await sleep(300);
  check((await ev('window.__WMRS__.state.map')) === 'realworld', '回到表世界收网');
  await tp(790, 470); await pressE(); await sleep(220);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.choices.some(c => c.label.includes('孟诗上锁卧室')), '厉雪对话出现孟诗冰柜汇报');
  let idxMeng = mi.choices.findIndex(c => c.label.includes('孟诗'));
  await choice(idxMeng); await sleep(250); await advanceDialog(); await sleep(250);
  f = await flags(); check(f.case_meng === true && f.read_meng_case === true, '汇报孟诗冰柜，厉雪查到冬花造冰厂');
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.choices.some(c => c.label.includes('收网')), '三段真相齐备后出现收网选项', mi && mi.choices && mi.choices.map(c => c.label));
  if (mi && mi.choices) {
    let idxFinal = mi.choices.findIndex(c => c.label.includes('收网'));
    await choice(idxFinal); await sleep(250); await advanceDialog(); await sleep(280);
    mi = await modalInfo(); if (mi && mi.type === 'choice' && mi.choices) await choice(mi.choices.length - 1);
  }
  f = await flags(); check(f.real_truth === true && f.film_upgraded === true && f.read_truth === true, '现实收网完成：孟家三兄弟、伊甸之屋、双生花', { real_truth: f.real_truth, film_upgraded: f.film_upgraded, read_truth: f.read_truth });
  s = await ev('window.__WMRS__.state');
  check(s.currency >= 15, '流程中积累足够香火（可用于灶台兑换）', s.currency);
  // 姜义换代台词
  await tp(1545, 470); await pressE(); await sleep(220);
  check((await ev('window.__WMRS__.ui.dialog ? window.__WMRS__.ui.dialog.lines.map(l=>l.t).join("") : ""')).includes('双生花'), '姜义改口《双生花》，韩非一人分饰两角');
  await advanceDialog(); await sleep(180);
  // 回到公寓，打开黑盒
  await ev('window.__WMRS__.state.worldMinutes = 12; window.__WMRS__.updateHUD(true);');
  await tp(170, 440); await pressE(); await sleep(350);
  check(await ev('window.__WMRS__.state.map') === 'apartment', '最后一次戴上头盔，回1044打开黑盒');
  await tp(500, 3920); n = await near(); check(n && n.id === 'blackbox_final', '1044的黑盒可打开', n);
  await pressE(); await sleep(250);
  mi = await modalInfo(); check(mi && mi.type === 'choice' && mi.title.includes('你要打开哪一面'), '最终抉择：黑盒的两面', mi);
  const third = mi && mi.choices && mi.choices[2];
  check(third && !third.disabled && third.label.includes('两面皆开'), '满足现实收网条件后，“两面皆开”可选');
  await shot('pt-09-blackbox');
  await choice(2); await sleep(450);
  check(await screen() === 'ending', '进入结局画面');
  mi = await modalInfo(); check(mi && mi.type === 'ending', '结局模态卡呈现');
  const endingTitle = await ev('document.querySelector(".ending-title") ? document.querySelector(".ending-title").textContent : ""');
  check(endingTitle === '这个世界的家人', '真结局标题：这个世界的家人', endingTitle);
  check(await ev('window.__WMRS__.meta.endings.includes("both")'), '结局图鉴记录真结局 both');
  const etext = await ev('document.querySelector(".ending-text").textContent');
  check(etext.includes('小八') && etext.includes('益民私立学院') && etext.includes('出口？'), '真结局文本覆盖小八、七位家人、益民私立学院与出口？');
  await shot('pt-10-ending-true');
  await ev('document.querySelector(\'[data-action="ending-title"]\').scrollIntoView({block:"center"})'); await sleep(220);
  await clickSel('[data-action="ending-title"]'); await sleep(350);
  check(await screen() === 'title', '从结局返回标题');
  check((await ev('document.getElementById("endingCount").textContent')).startsWith('1 / 3'), '标题图鉴计数更新为 1 / 3');
  check(await ev('window.__WMRS__.hasSave() === true'), '结局后存档存在，可继续探索');
  await shot('pt-11-title-unlocked');

  log('\n=== 13. 存档续玩 / 控制台错误 ===');
  await page.press('Enter', 'Enter'); await sleep(400);
  check(await screen() === 'playing' || await screen() === 'dialog', '标题按 Enter 可继续存档');
  const st = await ev('(()=>{const s=window.__WMRS__.state;return {map:s.map,lvl:window.__WMRS__.calcLevel(),patches:window.__WMRS__.patchesCount(),family:s.flags.family_restored}})()');
  check(st.family === true && st.lvl === 7 && st.map === 'apartment', '续玩恢复最终进度与地图', st);
  check(page.errors.length === 0, '全流程无 JavaScript 运行时错误', page.errors.slice(0, 6));

} catch (e) {
  fail++; failures.push('测试异常：' + e.message); log('  ✗ 测试异常：' + (e && e.stack || e));
  try { await shot('pt-failure'); log('STATE: ' + JSON.stringify(await ev('(()=>{const s=window.__WMRS__.state;return {map:s.map,flags:s.flags,screen:window.__WMRS__.ui.screen,modal:window.__WMRS__.ui.modal&&window.__WMRS__.ui.modal.type}})()'))); } catch (e2) { /* ignore */ }
  try { log('ERRORS: ' + JSON.stringify(page.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  const summary = `\n全流程验收：${pass} 通过 / ${fail} 失败` + (page.errors.length ? ` / 运行时错误 ${page.errors.length}` : '');
  log(summary);
  fs.writeFileSync(path.join(ROOT, 'tests/playthrough-last.log'), logLines.join('\n') + '\n' + (failures.length ? '\nFAILURES:\n' + failures.join('\n') : '') + '\n' + (page.errors.length ? '\nERRORS:\n' + page.errors.join('\n') : ''), 'utf8');
  await page.close(); server.close();
  if (fail > 0 || page.errors.length > 0) process.exitCode = 1;
}
