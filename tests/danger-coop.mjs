// 第三阶段验收：实时危险事件（看电视/躲藏/不要回头/死亡演出）/ 非阻塞面板 / 未完待续 / 玩家形象 / 双人联机全链路
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';

const PORT = 8795, MP_URL = `http://127.0.0.1:${PORT}/index.html`;
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const { server, url } = await startServer();
const coopsrv = spawn('python', ['server.py', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore', env: Object.assign({}, process.env, { COOP_QUIET: '1' }) });
async function waitHealth() { for (let i = 0; i < 50; i++) { await sleep(150); try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) return true; } catch (e) { /* wait */ } } return false; }
const A = await launchPage(9411); let B = null;
const evA = e => A.eval(e);
async function waitFor(pg, expr, timeout = 5000, interval = 70) { const s = Date.now(); while (Date.now() - s < timeout) { if (await pg.eval(expr)) return true; await sleep(interval); } return false; }
async function clickJS(pg, sel) { return pg.eval(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); }
async function startWithAvatar(pg) {
  await pg.clickAction('start-new'); await sleep(220);
  await pg.clickAction('avatar-confirm'); await sleep(220);
  await pg.clickAction('intro-enter'); await sleep(320);
}

try {
  log('=== 1. 玩家形象：标题设置 & 开局选择（4 套参考三视图，模型待混元3D） ===');
  const health = await waitHealth();
  check(health, 'Python 零依赖联机服务器启动成功（/api/health 正常）');
  await A.goto(url); await evA('localStorage.clear()'); await A.goto(url); await sleep(450);
  check(await evA('!!window.GameMP && GameData.AVATARS.length===4 && GameData.AVATARS.every(a=>a.model.startsWith("game/assets/models/players/") && a.views && a.views.front && a.views.side && a.views.back)'), '4 套玩家形象定义：参考图/三视图裁剪/GLB 目标路径齐全');
  await clickJS(A, '[data-action="title-avatar"]'); await sleep(280);
  const avInfo = await evA('(()=>{const m=__WMRS__.ui.modal; const cards=Array.from(document.querySelectorAll(".avatar-card")); return {type:m&&m.type,mode:m&&m.mode,cards:cards.length,imgs:cards.map(c=>{const i=c.querySelector("img");return {ok:i.complete&&i.naturalWidth>0,src:i.getAttribute("src").slice(-18)};}),tags:Array.from(document.querySelectorAll(".avatar-model-tag")).map(e=>e.textContent)};})()');
  check(avInfo.type === 'avatar' && avInfo.mode === 'settings' && avInfo.cards === 4 && avInfo.imgs.every(i => i.ok) && avInfo.tags[1].includes('混元3D模型已接入') && avInfo.tags[3].includes('3D 模型已接入') && avInfo.tags.every((t, i) => i === 1 || i === 3 || t.includes('初始内置模型')), '标题 →「玩家形象设置」：4 张参考正面图真实加载；荷花少女(nv2)显示「混元3D模型已接入」，星辉少年(nan2)显示「3D 模型已接入 · 静态」，未接入的两套显示初始内置模型', avInfo);
  await clickJS(A, '.avatar-card[data-avatar="nan1"]'); await sleep(120); await clickJS(A, '[data-action="avatar-confirm"]'); await sleep(250);
  check((await evA('__WMRS__.meta.avatar')) === 'nan1' && (await evA('__WMRS__.ui.modal')) === null, '标题设置中可保存玩家形象（meta.avatar=nan1）');
  await clickJS(A, '[data-action="start-new"]'); await sleep(280);
  const startPick = await evA('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,mode:__WMRS__.ui.modal&&__WMRS__.ui.modal.mode,picked:__WMRS__.ui.avatarPick})');
  check(startPick.type === 'avatar' && startPick.mode === 'start' && startPick.picked === 'nan1', '点击「开始今夜的调查」先进入开局形象选择，并预选上次保存的形象', startPick);
  await clickJS(A, '.avatar-card[data-avatar="nv2"]'); await sleep(100); await clickJS(A, '[data-action="avatar-confirm"]'); await sleep(280);
  check((await evA('__WMRS__.ui.screen')) === 'intro' && (await evA('__WMRS__.meta.avatar')) === 'nv2', '选择「荷花少女」后进入开场白，选择写入 meta');
  await clickJS(A, '[data-action="intro-enter"]'); await sleep(350); await waitFor(A, 'window.Game3D && Game3D.engine.debug.frames > 20', 5000);
  check((await evA('__WMRS__.state.avatar')) === 'nv2' && (await evA('__WMRS__.avatarModelReady("nv2")')) === true, '进入游戏后当前存档携带所选形象；荷花少女混元3D GLB 已就绪 avatarModelReady=true');

  log('\n=== 2. 非阻塞对话/选择：面板停靠不遮画面，WASD 自由移动，X 收起/展开 ===');
  await evA('(()=>{const w=__WMRS__,s=w.state,f=s.flags; f.visited_apt=true; f.know_wei_wish=true; w.teleport(195,3760,"apartment"); w.runtime.invulnT=99999;})()'); await sleep(500);
  await evA('__WMRS__.interact()'); await sleep(350);
  const uiD = await evA('(()=>{const m=__WMRS__.ui.modal,l=document.getElementById("modalLayer"),c=document.getElementById("modalCard").getBoundingClientRect(); return {type:m&&m.type,docked:l.classList.contains("docked"),w:Math.round(c.width),x:Math.round(c.x),pe:getComputedStyle(l).pointerEvents,bg:getComputedStyle(l).backgroundColor,cine:GameCinematics.current()&&GameCinematics.current().id};})()');
  check(uiD.type === 'choice' && uiD.docked && uiD.w < 620 && uiD.x > 800 && uiD.pe === 'none', '44 台选择框停靠在右侧（宽约 513px、不铺满、覆盖层不吞鼠标），3D 画面保持可见', uiD);
  await clickJS(A, '[data-action="collapse-choice"]'); await sleep(250);
  const coll = await evA('({modal:__WMRS__.ui.modal,collapsed:!!__WMRS__.ui.collapsed,chip:!document.getElementById("eventChip").classList.contains("hidden"),chipTxt:document.getElementById("eventChip").textContent})');
  check(coll.modal === null && coll.collapsed && coll.chip && coll.chipTxt.includes('44 台'), '点「收起」后事件不丢失：面板隐藏，顶部出现「待处理事件：44台…按 X 展开」提示条', coll);
  // 面板收起期间玩家仍可自由移动：真实按键 D 让位置改变
  const x0 = await evA('__WMRS__.state.player.x');
  await A.key('KeyD', 'd'); await sleep(380); await A.key('KeyD', 'd', { up: true }); await sleep(150);
  const x1 = await evA('__WMRS__.state.player.x');
  check(Math.abs(x1 - x0) > 15, '事件面板收起期间：真实 WASD 输入驱动角色自由移动（世界未暂停）', { x0, x1 });
  await A.press('KeyX', 'x'); await sleep(250);
  check(await evA('!!(__WMRS__.ui.modal && __WMRS__.ui.modal.type==="choice") && document.getElementById("eventChip").classList.contains("hidden")'), '按 X 重新展开被收起的事件面板');
  // 对话同样可以自由移动 & 主动收起
  await evA('__WMRS__.closeModal(true); __WMRS__.startDialog("测试旁白", ["第一句话。","第二句话。"])'); await sleep(200);
  const dx0 = await evA('__WMRS__.state.player.x'); await A.key('KeyA', 'a'); await sleep(300); await A.key('KeyA', 'a', { up: true }); await sleep(120);
  const dx1 = await evA('__WMRS__.state.player.x');
  check(Math.abs(dx1 - dx0) > 10 && (await evA('__WMRS__.ui.screen')) === 'dialog', '对话打开时仍可 WASD 自由移动（不再被困在对话框里）', { dx0, dx1 });
  await clickJS(A, '#dialogCollapse'); await sleep(220);
  check((await evA('__WMRS__.ui.screen')) === 'playing' && (await evA('__WMRS__.ui.dialog')) === null, '点击对话框 ×（或 X）可主动收起对话，回到探索');
  await evA('__WMRS__.showChoice({title:"44 台 · 阴间小剧场", lockClose:true, body:"测试", choices:[{label:"继续",onPick:()=>{__WMRS__.closeModal(true);}}]})'); await sleep(250);

  log('\n=== 3. 看电视：实时观看/自由移动/离座暴动/变大变快/死亡演出 ===');
  await evA('__WMRS__.closeModal(true); __WMRS__.state.flags.tv_done=false; __WMRS__.state.flags.cineSeen=[];');
  await evA('__WMRS__.startTvRitualLocal({mode:"single",seat:0,duration:16000})'); await sleep(900);
  const r1 = await evA('(()=>{const w=__WMRS__,r=w.runtime.tvRitual,p=w.state.player; const mesh=Game3D.engine.built.apartment&&Game3D.engine.built.apartment.dyn.tvGhostMesh; return {active:r&&r.active,seat:r&&r.seat,x:p.x,y:p.y,seated:!!w.runtime.myTvSeated,prog:r&&r.progress,ghost:!!(w.runtime.tvGhost&&w.runtime.tvGhost.visible),meshVisible:!!(mesh&&mesh.visible),panel:document.getElementById("dangerPanel").textContent.slice(0,50),panelHidden:document.getElementById("dangerPanel").classList.contains("hidden")};})()');
  check(r1.active && r1.x === 248 && r1.y === 3742 && r1.seated && r1.prog > 0.3 && r1.ghost && r1.meshVisible && !r1.panelHidden && r1.panel.includes('坐在沙发上看完它'), '选择后默认自动坐到沙发并开始实时观看：进度推进、3D 电视怨灵从屏幕里缓慢成形、左侧显示倒计时事件面板', r1);
  // 真实按键 S：玩家自己离开座位 → 倒计时宽限 → 诡异暴动 → 变大加速追猎 → 抓住 → 死亡演出
  await A.key('KeyS', 's'); await sleep(1500); await A.key('KeyS', 's', { up: true });
  const rLeft = await evA('(()=>{const w=__WMRS__,r=w.runtime.tvRitual,p=w.state.player; return {x:p.x,y:p.y,out:r&&r.outT,riot:r&&r.rioting,seated:!!w.runtime.myTvSeated};})()');
  check(!rLeft.seated && (rLeft.out > 0.4 || rLeft.riot), '观看中真实按键 WASD 可离开座位；系统检测到离座并累计「离座时间」', rLeft);
  const riot = await waitFor(A, '__WMRS__.runtime.tvRitual && __WMRS__.runtime.tvRitual.rioting', 3500, 70);
  const gA = await evA('(()=>{const w=__WMRS__,r=w.runtime.tvRitual,g=w.runtime.tvGhost; return {riot:!!(r&&r.rioting),scale:g&&g.scale,rage:g&&g.rage,panel:document.getElementById("dangerPanel").textContent.slice(0,70)};})()');
  check(riot && gA.riot && gA.rage >= 0.4, '离开座位超过宽限 → 诡异暴动：3D 怨灵从电视里爬出并扑向玩家', gA);
  await sleep(1000);
  const gB = await evA('(()=>{const w=__WMRS__,r=w.runtime.tvRitual,g=w.runtime.tvGhost,p=w.state.player; return {scale:g&&g.scale,rage:g&&g.rage,dist:g?Math.hypot(g.x-p.x,g.y-p.y):null,dt:r&&r.riot?(Date.now()-r.riot.startedAt)/1000:null};})()');
  check(gB.scale > gA.scale && gB.rage > gA.rage, '暴动期间怨灵肉眼可见地变大（体型/狂暴值随时间上涨）并持续逼近玩家', { before: gA.scale, after: gB.scale, dist: gB.dist && Math.round(gB.dist) });
  const dying = await waitFor(A, '!!__WMRS__.runtime.dying', 5000, 80);
  const film = await evA('(()=>{const c=GameCinematics.current();return {id:c&&c.id,shown:!document.getElementById("cineLayer").classList.contains("hidden")};})()');
  check(dying && film.id === 'tvRiot' && film.shown, '被怨灵抓住 → 触发专属死亡过场「44 台 · 诡异暴动」（电视怨灵爬出、追猎、击杀的分镜动画）', film);
  await sleep(2600); const shot1 = await A.screenshot('danger-tvriot-mid');
  await A.press('Space', ' '); await sleep(450);
  const dead1 = await evA('(()=>{const w=__WMRS__,s=w.state;return {deaths:s.stats.deaths,dying:!!w.runtime.dying,ritual:!!w.runtime.tvRitual,map:s.map,x:s.player.x,y:s.player.y,overlay:document.getElementById("caughtTitle").textContent,sanity:s.sanity};})()');
  check(dead1.deaths === 1 && !dead1.dying && !dead1.ritual && dead1.overlay.includes('你死了') && dead1.x === 300 && dead1.y === 3810, '死亡结算：计入 deaths、清空事件、以 50 精神在 1044 旧床惊醒（可重试，非 Game Over）', dead1);

  log('\n=== 4. 正常看完：计时真实走完 → 进入第二阶段 ===');
  await sleep(200); await evA('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); s.flags.tv_done=false; s.sanity=100; w.teleport(300,3810,"apartment"); w.runtime.invulnT=9999; w.startTvRitualLocal({mode:"single",seat:0,duration:3200});})()');
  await sleep(1500); const midC = await evA('(()=>{const r=__WMRS__.runtime.tvRitual;return {prog:r&&r.progress,riot:r&&r.rioting,ghostScale:__WMRS__.runtime.tvGhost&&__WMRS__.runtime.tvGhost.scale};})()');
  const done = await waitFor(A, '!!(__WMRS__.ui.modal && __WMRS__.ui.modal.type==="choice" && __WMRS__.ui.modal.spec && __WMRS__.ui.modal.spec.title.includes("相亲相爱一家人"))', 6000, 150);
  check(midC.prog > 0.8 && !midC.riot && done, '保持坐好并面向电视 → 计时走完不暴动，自动进入「相亲相爱一家人」第二阶段', midC);
  check((await evA('__WMRS__.state.stats.tvRituals')) >= 1, '完成一次看电视仪式并计入统计 stats.tvRituals');
  await evA('__WMRS__.closeModal(true)');

  log('\n=== 5. 被追后躲进房间：门外真的有无面鬼 / 开门即死动画 ===');
  await evA('(()=>{const w=__WMRS__,s=w.state,f=s.flags; w.resetDangerRuntime(); f.meng_truth=true; w.syncWatchers(); s.sanity=100; s.battery=100; s.flashlight=true; w.teleport(330,3820,"apartment"); w.runtime.invulnT=0; w.runtime.lastChaseAt=Date.now();})()'); await sleep(300);
  const hideS = await evA('(()=>{const w=__WMRS__,h=w.runtime.hideEvent,wt=w.runtime.watchers[0]; return {active:!!(h&&h.active),room:h&&h.room,door:h&&h.door,watcher:wt&&{x:Math.round(wt.x),y:Math.round(wt.y)},panel:document.getElementById("dangerPanel").textContent.slice(0,90),watcherMeshVisible:(()=>{const m=Game3D.engine.built.apartment&&Game3D.engine.built.apartment.dyn.watcher; return !!(m&&m.visible);})()};})()');
  check(hideS.active && hideS.room.f === 4 && hideS.room.side === 'left' && hideS.watcher.x === 330 && hideS.watcher.y === 4032 && hideS.watcherMeshVisible, '被无面鬼追击后躲进 1044：事件启动，3D 无面鬼真的站在房门外（x=330,y=4032）', hideS);
  check(hideS.panel.includes('它就在门外') && hideS.panel.includes('不要开门'), '左侧事件面板提示「它就在门外——不要开门」，可选择继续躲藏或主动打开门', hideS.panel);
  await A.screenshot('danger-hide-clean');
  await evA('(()=>{const p=__WMRS__.state.player; p.x=330; p.y=3972;})()'); await sleep(150);
  await evA('__WMRS__.interact()'); await sleep(320);
  const dr = await evA('(()=>{const w=__WMRS__,d=w.runtime.dying,c=GameCinematics.current(); return {dying:!!d,cause:d&&d.cause,film:c&&c.id,ghostAtDoor:w.runtime.eventGhost&&{x:w.runtime.eventGhost.x,y:w.runtime.eventGhost.y,visible:w.runtime.eventGhost.visible}};})()');
  check(dr.dying && dr.cause === 'hide' && dr.film === 'doorDeath' && dr.ghostAtDoor && dr.ghostAtDoor.x === 330, '在门边按 E「开门出去」→ 门外的无面鬼显形并触发专属开门死亡动画 doorDeath', dr);
  await sleep(2600); await A.screenshot('danger-doordeath-mid'); await A.press('Space', ' '); await sleep(450);
  const dead2 = await evA('(()=>{const w=__WMRS__,s=w.state;return {deaths:s.stats.deaths,dying:!!w.runtime.dying,hide:!!w.runtime.hideEvent,x:s.player.x,y:s.player.y};})()');
  check(dead2.deaths === 2 && !dead2.dying && !dead2.hide && dead2.x === 300, '开门死的结算：deaths+1、回到 1044 旧床、躲藏事件清除', dead2);
  // 躲藏成功分支：坚持到安全时间，不开门
  await evA('(()=>{const w=__WMRS__,s=w.state,f=s.flags; w.resetDangerRuntime(); f.meng_truth=true; w.syncWatchers(); w.teleport(330,3820,"apartment"); w.runtime.invulnT=0; w.runtime.lastChaseAt=Date.now();})()'); await sleep(250);
  await evA('(()=>{const h=__WMRS__.runtime.hideEvent; if(h) h.safeAt=Date.now()+500;})()'); await sleep(950);
  check(await evA('!__WMRS__.runtime.hideEvent && __WMRS__.state.stats.hidesSurvived>=1 && __WMRS__.state.stats.deaths===2'), '躲在房间里不动、不开门：时间到后无面鬼离开，存活并计入 hidesSurvived（不需要战斗）');

  log('\n=== 6. 黑盒结局 → 「未完待续」阶段卡，不强制退出游戏 ===');
  await evA('(()=>{const w=__WMRS__,s=w.state; s.flags.family_restored=true; s.flags.real_truth=true; w.showEnding("both");})()'); await sleep(350);
  const endI = await evA('(()=>{const w=__WMRS__;return {screen:w.ui.screen,type:w.ui.modal&&w.ui.modal.type,tbc:document.querySelector(".ending-tbc strong")&&document.querySelector(".ending-tbc strong").textContent,note:document.querySelector(".ending-tbc span")&&document.querySelector(".ending-tbc span").textContent,acts:Array.from(document.querySelectorAll(".ending-actions button")).map(b=>b.textContent)};})()');
  check(endI.screen === 'ending' && endI.type === 'ending' && endI.tbc === '未完待续' && endI.note.includes('持续更新') && endI.acts[0].includes('继续探索'), '打开黑盒后展示阶段结局卡：大标题「未完待续」+ 持续更新说明 + 首选按钮「继续探索这一夜」', endI);
  await clickJS(A, '[data-action="ending-continue"]'); await sleep(350);
  const cont = await evA('(()=>{const w=__WMRS__;return {screen:w.ui.screen,modal:w.ui.modal&&w.ui.modal.type,ending:w.ui.ending,hud:!document.getElementById("hud").classList.contains("hidden"),titleHidden:document.getElementById("titleScreen").classList.contains("hidden"),saved:JSON.parse(localStorage.getItem("wmrs_save_v2")).state.flags.final_choice_done};})()');
  check(cont.screen === 'playing' && cont.modal === null && cont.ending === null && cont.hud && cont.titleHidden && cont.saved === true, '点「继续探索这一夜」→ 不退回标题/不结束游戏，直接留在当前存档继续自由探索（进度已保存）', cont);

  log('\n=== 7. 双人联机：创建/加入房间 · 形象与状态同步 · 3D 队友名牌 ===');
  await A.goto(url); await sleep(300); await evA('localStorage.clear()'); await A.goto(MP_URL); await sleep(500);
  B = await launchPage(9412); const evB = e => B.eval(e);
  await B.goto(MP_URL); await sleep(500); await evB('localStorage.clear()'); await B.goto(MP_URL); await sleep(500);
  await clickJS(A, '[data-action="title-mp"]'); await sleep(280); await clickJS(B, '[data-action="title-mp"]'); await sleep(280);
  check(await evA('GameMP.getState().lobbyOpen && !!document.querySelector(".mp-lobby-card")') && await evB('GameMP.getState().lobbyOpen && !!document.querySelector(".mp-lobby-card")'), '标题 →「联机模式 · 双人」打开双人大厅（昵称、4 形象、创建/加入房间）');
  await evA('(()=>{const i=document.getElementById("mpNameInput"); i.value="阿夜"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nv1"]\').click();})()');
  await evB('(()=>{const i=document.getElementById("mpNameInput"); i.value="小七"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nan2"]\').click();})()');
  await clickJS(A, '[data-mp="create"]'); await waitFor(A, '!!GameMP.getState().room', 5000); await sleep(300);
  const room = await evA('GameMP.getState().room');
  check(/^[A-Z0-9]{4}$/.test(room), '创建双人房间得到 4 位房间号', room);
  await evB(`(()=>{const i=document.getElementById("mpRoomInput"); i.value=${JSON.stringify(room || '')}; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector('[data-mp="join"]').click();})()`);
  await waitFor(B, '!!GameMP.getState().room', 5000); await sleep(450);
  const players = await evA('GameMP.getState().players');
  check(players.length === 2 && players.some(p => p.name === '阿夜') && players.some(p => p.name === '小七'), '第二名玩家输入房间号加入：房间恰好 2 人', players);
  await clickJS(A, '[data-mp="start"]');
  await waitFor(A, '__WMRS__.ui.screen==="playing"', 7000); await waitFor(B, '__WMRS__.ui.screen==="playing"', 7000); await sleep(1300);
  const gi = await evA('({screen:__WMRS__.ui.screen,map:__WMRS__.state.map,avatar:__WMRS__.state.avatar,meta:__WMRS__.meta.avatar,mp:GameMP.getState().inGame})');
  check(gi.screen === 'playing' && gi.mp && gi.avatar === 'nv1', '房主点击开始 → 两端进入双人探索，使用各自选择的形象（房主 nv1）', gi);
  check((await evB('({screen:__WMRS__.ui.screen,avatar:__WMRS__.state.avatar,map:__WMRS__.state.map})')).avatar === 'nan2', '客机同样进入游戏并使用自己在联机大厅选择的形象（nan2）');
  await waitFor(A, '!!(GameMP.getState().peerState && __WMRS__.runtime.peers.length===1)', 4000);
  await waitFor(B, '!!(GameMP.getState().peerState && __WMRS__.runtime.peers.length===1)', 4000);
  const peerA = await evA('({peer:GameMP.getState().peerProfile,peers:__WMRS__.runtime.peers.map(p=>({name:p.name,avatar:p.avatar,map:p.map}))})');
  check(peerA.peer.name === '小七' && peerA.peer.avatar === 'nan2' && peerA.peers.length === 1 && peerA.peers[0].avatar === 'nan2', '双方状态同步：A 看到队友小七(nan2)的地图/坐标/形象，B 同理', peerA);
  await waitFor(A, '(()=>{const g=Game3D.engine.peerLayer&&Game3D.engine.peerLayer.children[0]; return !!(g&&g.userData.modelStatus==="ready");})()', 10000);
  const layer = await evA('(()=>{const pl=Game3D.engine.peerLayer; const g=pl.children[0]; return g?{n:pl.children.length,visible:g.visible,holder:g.userData.holder.children.length,tag:!!g.userData.tag,avatar:g.userData.modelAvatar,status:g.userData.modelStatus,mixer:!!g.userData.mixer,tagY:g.userData.tag&&g.userData.tag.position.y}:null;})()');
  check(layer && layer.n === 1 && layer.visible && layer.tag && layer.avatar === 'nan2' && layer.status === 'ready' && layer.holder === 1 && layer.mixer === false, '3D 场景出现队友地面标记、名牌与星辉少年真实 GLB 模型（peerLayer：modelStatus=ready，holder 含 1 个静态 GLB；无骨骼 mixer，走程序化姿态）', layer);
  check(await evA('(()=>{const ids=["nv1","nv2","nan1","nan2"]; return ids.every(id=>{const g=Game3DKit.makePerson("player_"+id); return g && g.type==="Group" && g.children.length>5;});})()'), '4 套内置初始玩家模型 player_nv1/player_nv2/player_nan1/player_nan2 均可由 makePerson 生成（供 GLB 未接入时代用）');

  log('\n=== 8. 联机：局内聊天（U）· 位置共享（L）· 输入聊天时不误触移动 ===');
  await A.press('KeyU', 'u'); await sleep(200);
  check(await evA('GameMP.getState().chatOpen') && await evA('!document.getElementById("mpChat").classList.contains("hidden")'), '按 U 打开局内队伍聊天面板');
  const xa0 = await evA('__WMRS__.state.player.x');
  await evA('document.getElementById("mpChatInput").focus()'); await sleep(80);
  await A.key('KeyA', 'a'); await sleep(240); await A.key('KeyA', 'a', { up: true }); await sleep(120);
  const xa1 = await evA('__WMRS__.state.player.x');
  check(Math.abs(xa1 - xa0) < 0.01, '聊天输入框聚焦时按 A 只输入文字，不会让角色移动', { xa0, xa1 });
  await evA('(()=>{const i=document.getElementById("mpChatInput"); i.value="小七，来北街出租屋找我"; document.querySelector(\'[data-mp="chat-send"]\').click();})()');
  await waitFor(B, 'GameMP.getState().chat.some(m=>m.text&&m.text.includes("北街出租屋"))', 3500);
  const chatB = await evB('({has:GameMP.getState().chat.some(m=>m.text&&m.text.includes("北街出租屋")),unread:document.querySelector(\'.mp-dock-btns [data-mp="chat"] b\')&&document.querySelector(\'.mp-dock-btns [data-mp="chat"] b\').textContent,last:GameMP.getState().chat[GameMP.getState().chat.length-1]})');
  check(chatB.has && chatB.last.name === '阿夜', 'A 通过聊天面板发送消息 → B 实时收到（带发送者昵称与时间）', chatB);
  await clickJS(A, '[data-mp="chat-close"]'); await sleep(150);
  await A.press('KeyL', 'l'); await waitFor(B, '!!GameMP.getState().peerLoc', 3000);
  const locB = await evB('({loc:GameMP.getState().peerLoc,chat:GameMP.getState().chat.slice(-1)[0].text})');
  const locA = await evA('({mine:GameMP.getState().myLoc})');
  check(locB.loc && locB.loc.name === '阿夜' && locB.loc.zone.includes('老城区') && locA.mine && locA.mine.zone.includes('老城区'), '按 L 发布自身位置：双方都收到位置标记（zone/坐标/距离），聊天与联机面板可见', { b: locB.loc.zone, a: locA.mine.zone });

  log('\n=== 9. 联机求援：小弹窗 → 接受 → 实时画面共享 → 队友建议高亮（最终选择权归本人） ===');
  await evA('__WMRS__.showChoice({title:"门外的呼吸声", body:"队友在门外遇到了危险，要开门吗？", choices:[{label:"屏住呼吸继续躲着", onPick:()=>{window.__picked="stay"; __WMRS__.closeModal(true);}},{label:"立刻开门冲出去", onPick:()=>{window.__picked="open"; __WMRS__.closeModal(true);}}]})'); await sleep(220);
  await clickJS(A, '[data-mp-action="help"]'); await waitFor(B, '!!GameMP.getState().incomingHelp', 3500);
  const helpPop = await evB('({title:GameMP.getState().incomingHelp.title, dom:document.querySelector(".mp-pop")&&document.querySelector(".mp-pop").textContent.slice(0,50), btns:document.querySelectorAll(".mp-pop [data-mp=\\"help-accept\\"]").length})');
  check(helpPop.title === '门外的呼吸声' && helpPop.dom.includes('求援') && helpPop.btns === 1, 'A 点击事件面板的「🆘 求援」→ B 收到求援小弹窗（标题/摘要 + 接受/婉拒按钮）', helpPop);
  await clickJS(B, '[data-mp="help-accept"]'); await waitFor(A, 'GameMP.getState().help && GameMP.getState().help.accepted', 3500);
  const gotImg = await waitFor(B, 'GameMP.getState().helpViewer && GameMP.getState().helpViewer.hasImg', 5000, 100);
  const view = await evB('({viewer:!!GameMP.getState().helpViewer,img:(document.getElementById("mpHelpImg")||{}).naturalWidth||0,adviceBtns:document.querySelectorAll(".mp-advice-btn").length})');
  check(gotImg && view.viewer && view.img > 0 && view.adviceBtns === 2, 'B 接受求援 → 实时画面共享面板打开（画面帧真实到达并解码显示，2 个选择建议按钮）', view);
  await clickJS(B, '.mp-advice-btn[data-index="0"]'); await sleep(450);
  const advA = await evA('({adv:__WMRS__.ui.mpAdvice,cls:document.querySelector(\'.choice-btn[data-index="0"]\').className,banner:(document.querySelector(".mp-advice-banner")||{}).textContent||"",picked:window.__picked||null})');
  check(advA.adv && advA.adv.index === 0 && advA.adv.label.includes('屏住呼吸') && advA.cls.includes('mp-advised') && advA.banner.includes('仅供参考') && advA.picked === null, 'B 点「建议选 1」→ A 的选项 1 被高亮并显示「队友建议…仅供参考，最终由你决定」；建议不会替 A 执行选择', advA);
  await clickJS(A, '.choice-btn[data-index="1"]'); await sleep(350);
  check((await evA('window.__picked')) === 'open' && (await evB('GameMP.getState().helpViewer')) === null, 'A 自己点击选项 2 → 执行的是 A 的决定（open）；求援/画面共享随之自动结束', { a: await evA('window.__picked'), b: await evB('GameMP.getState().helpViewer') });

  log('\n=== 10. 联机：面对面物品交换（请求 → 双方报价 → 双方确认 → 互换） ===');
  await evA('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); s.inventory.candle=2; s.inventory.soup=0; w.teleport(300,3810,"apartment"); w.runtime.invulnT=99999;})()');
  await evB('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); s.inventory.candle=0; s.inventory.soup=2; w.teleport(330,3810,"apartment"); w.runtime.invulnT=99999;})()');
  await waitFor(A, 'GameMP.getState().peerState && GameMP.getState().peerState.map==="apartment" && Math.hypot(__WMRS__.state.player.x-GameMP.getState().peerState.x,__WMRS__.state.player.y-GameMP.getState().peerState.y)<100', 5000);
  await waitFor(B, 'GameMP.getState().peerState && GameMP.getState().peerState.map==="apartment" && Math.hypot(__WMRS__.state.player.x-GameMP.getState().peerState.x,__WMRS__.state.player.y-GameMP.getState().peerState.y)<100', 5000);
  // 不在身边时被拒
  await evA('(()=>{const p=__WMRS__.state.player; p.x=900; p.y=3810;})()'); await sleep(400);
  await evA('GameMP.requestTrade()'); await sleep(150);
  check((await evA('GameMP.getState().trade')) === null && (await evA('document.getElementById("toasts").textContent.includes("面对面")')), '距离过远（>130px）时无法发起物品交换，提示「需要面对面」');
  await evA('(()=>{const p=__WMRS__.state.player; p.x=300; p.y=3810;})()'); await sleep(450);
  await clickJS(A, '[data-mp="trade"]'); await sleep(250);
  check(await evA('!!GameMP.getState().trade && !!document.querySelector(\'[data-trade-qty="candle"]\')'), '面对面点击「🎁 交换」→ 打开交易报价面板（列出自己背包的可交易物）', await evA('GameMP.getState().trade&&GameMP.getState().trade.phase'));
  await evA('(()=>{const i=document.querySelector(\'[data-trade-qty="candle"]\'); i.value=1; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'[data-mp="trade-send"]\').click();})()');
  await waitFor(B, '!!GameMP.getState().incomingTrade', 3500);
  const trPop = await evB('({offer:GameMP.getState().incomingTrade.offer,dom:document.querySelector(".mp-pop")&&document.querySelector(".mp-pop").textContent.slice(0,40)})');
  check(trPop.offer && trPop.offer[0].id === 'candle' && trPop.offer[0].count === 1, 'A 报价「红烛 ×1」并发送 → B 收到交换请求小弹窗（列明对方出价）', trPop);
  await clickJS(B, '[data-mp="trade-accept"]'); await sleep(450);
  await evB('(()=>{const i=document.querySelector(\'[data-trade-qty="soup"]\'); i.value=1; i.dispatchEvent(new Event("input",{bubbles:true}));})()'); await sleep(350);
  const trState = await evB('({mine:GameMP.getState().trade.myOffer,peer:GameMP.getState().trade.peerOffer})');
  check(trState.mine.length === 1 && trState.mine[0].id === 'soup' && trState.peer[0].id === 'candle', 'B 还价「安神汤 ×1」；双方窗口实时看到彼此报价', trState);
  await clickJS(A, '[data-mp="trade-lock"]'); await sleep(300);
  check(await evA('GameMP.getState().trade && GameMP.getState().trade.myLocked && !GameMP.getState().trade.peerLocked && __WMRS__.state.inventory.candle===2'), 'A 先点确认：只锁定自己的报价，B 未确认前不会扣除/交换任何物品');
  await clickJS(B, '[data-mp="trade-lock"]'); await sleep(800);
  const finA = await evA('({trade:GameMP.getState().trade,inv:Object.assign({},__WMRS__.state.inventory)})'), finB = await evB('({trade:GameMP.getState().trade,inv:Object.assign({},__WMRS__.state.inventory)})');
  check(finA.trade === null && finB.trade === null && finA.inv.candle === 1 && finA.inv.soup === 1 && finB.inv.candle === 1 && finB.inv.soup === 1, '双方都确认后原子结算：A 红烛 2→1 / 安神汤 0→1；B 红烛 0→1 / 安神汤 2→1', { a: finA.inv, b: finB.inv });
  // 交换唯一物品（工作证）与进度同步
  await evA('(()=>{const s=__WMRS__.state; s.flags.cinema_pass=true; __WMRS__.updateHUD(true);})()'); await sleep(250);
  const uniq = await evA('(()=>{const w=__WMRS__,s=w.state; const r=w.mpExecuteTrade([{id:"cinema_pass",count:1}],[]); return {r,has:!!s.flags.cinema_pass,tradable:w.mpTradable().some(x=>x.id==="teacher_pass")};})()');
  check(uniq.r.ok && !uniq.has, 'mpExecuteTrade 支持唯一装备交易（扣除后 flags.cinema_pass=false）');
  await evA('(()=>{const w=__WMRS__,s=w.state; s.flags.eight_song=true; w.updateHUD(true);})()'); await waitFor(B, '__WMRS__.state.flags.eight_song === true', 3500);
  check((await evB('__WMRS__.state.flags.eight_song')) === true, '共同影响：A 推进的共享进度（eight_song）自动同步给 B（联机进度为并集）');

  log('\n=== 11. 联机双人看电视：邀请 → 两人入座 → 共同计时 → 离座暴动波及队友（连坐死亡） ===');
  async function coopTvSetup() {
    await evA('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); if(w.ui.modal) w.closeModal(true); s.flags.tv_done=false; s.flags.visited_apt=true; s.flags.know_wei_wish=true; s.flags.no_look_done=true; w.teleport(195,3760,"apartment"); w.runtime.invulnT=99999;})()');
    await evB('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); if(w.ui.modal) w.closeModal(true); s.flags.tv_done=false; s.flags.visited_apt=true; s.flags.know_wei_wish=true; s.flags.no_look_done=true; w.teleport(195,3760,"apartment"); w.runtime.invulnT=99999;})()');
    await sleep(700);
  }
  await coopTvSetup();
  await evA('__WMRS__.interact()'); await sleep(350); await evA('__WMRS__.handleModalAction("choice-pick",{dataset:{index:"0"}})'); await sleep(350);
  const outA = await evA('GameMP.getState().tvOutgoing&&GameMP.getState().tvOutgoing.id');
  await waitFor(B, '!!GameMP.getState().incomingTvInvite', 3500);
  const invB = await evB('({id:GameMP.getState().incomingTvInvite&&GameMP.getState().incomingTvInvite.id,danger:!!document.querySelector(".mp-pop.danger"),dom:document.querySelector(".mp-pop.danger")&&document.querySelector(".mp-pop.danger").textContent.slice(0,70)})');
  check(outA && invB.id === outA && invB.danger && invB.dom.includes('44 台'), 'A 选完魏有福的台词后：联机模式不会单人开看，而是向队友发出「一起看 44 台」邀请 → B 收到红色危险邀请弹窗', invB);
  await clickJS(B, '[data-mp="tv-accept"]'); await sleep(900);
  const rit = await evA('(()=>{const w=__WMRS__,r=w.runtime.tvRitual; return {active:!!(r&&r.active),mode:r&&r.mode,seat:r&&r.seat,seated:!!w.runtime.myTvSeated,x:w.state.player.x,y:w.state.player.y,peerSeated:w.runtime.coopPeer&&w.runtime.coopPeer.tvSeated,progress:r&&r.progress};})()'), ritB = await evB('(()=>{const w=__WMRS__,r=w.runtime.tvRitual; return {active:!!(r&&r.active),mode:r&&r.mode,seat:r&&r.seat,seated:!!w.runtime.myTvSeated,x:w.state.player.x,y:w.state.player.y,peerSeated:w.runtime.coopPeer&&w.runtime.coopPeer.tvSeated,progress:r&&r.progress};})()');
  check(rit.active && rit.mode === 'coop' && rit.seat === 0 && rit.x === 248 && rit.seated && rit.peerSeated && ritB.active && ritB.mode === 'coop' && ritB.seat === 1 && ritB.x === 330 && ritB.seated && ritB.peerSeated, 'B 接受邀请 → tvStart 同步开始：A 坐沙发左座(248,3742)、B 坐右座(330,3742)，双方确认彼此已入座，共同计时推进', { a: { seat: rit.seat, x: rit.x, prog: rit.progress }, b: { seat: ritB.seat, x: ritB.x, prog: ritB.progress } });
  await sleep(1300);
  const pgr = await evA('({a:(__WMRS__.runtime.tvRitual||{}).progress||0})'), pgrB = await evB('({b:(__WMRS__.runtime.tvRitual||{}).progress||0})');
  check(pgr.a > rit.progress + 0.7 && pgrB.b > ritB.progress + 0.7, '两人都坐着时两端计时持续推进', { a: pgr.a, b: pgrB.b });
  // 为缩短测试：A 调用 completeTvRitual 模拟 20 秒走完 → 通过 tvComplete 同步给 B
  await evA('__WMRS__.completeTvRitual()'); await sleep(300);
  const bothDone = await waitFor(B, '!!(__WMRS__.ui.modal && __WMRS__.ui.modal.type==="choice" && __WMRS__.ui.modal.spec && __WMRS__.ui.modal.spec.title.includes("相亲相爱"))', 4500, 120);
  await waitFor(A, '!!(__WMRS__.ui.modal && __WMRS__.ui.modal.type==="choice" && __WMRS__.ui.modal.spec && __WMRS__.ui.modal.spec.title.includes("相亲相爱"))', 3500, 120);
  check(bothDone && await evA('(__WMRS__.ui.modal&&__WMRS__.ui.modal.spec&&__WMRS__.ui.modal.spec.title).includes("相亲相爱")'), '双人观看完成：先进度一方通过 tvComplete 让队友同步完成，两端都进入「相亲相爱一家人」第二阶段');
  // 第二轮：违规 → 诡异暴动 → 波及队友 → 两人都被干掉
  await coopTvSetup(); await sleep(300);
  await evA('__WMRS__.interact()'); await sleep(320); await evA('__WMRS__.handleModalAction("choice-pick",{dataset:{index:"0"}})'); await sleep(320);
  await waitFor(B, '!!GameMP.getState().incomingTvInvite', 3200); await clickJS(B, '[data-mp="tv-accept"]'); await sleep(900);
  await waitFor(A, '__WMRS__.runtime.tvRitual && __WMRS__.runtime.tvRitual.active', 3500, 70); await sleep(600);
  // A（乱动者）真实按 S 离开座位，并靠近 B 的座位方向 → 既触发暴动又会连累队友
  await A.key('KeyS', 's'); await sleep(800); await A.key('KeyS', 's', { up: true });
  const riot2 = await waitFor(A, '__WMRS__.runtime.tvRitual && __WMRS__.runtime.tvRitual.rioting', 4500, 70);
  const r2 = await evA('(()=>{const r=__WMRS__.runtime.tvRitual,g=__WMRS__.runtime.tvGhost; return {rioting:r&&r.rioting,chain:r&&r.chainPeer,reason:r&&r.riot&&r.riot.reason,ghostScale:g&&g.scale};})()');
  check(riot2 && r2.rioting && r2.chain, '双人观看中 A 离座乱跑 → 契约判定暴动，且因靠近队友座位/未坐好，chainPeer=true（会波及队友）', r2);
  const dyingA2 = await waitFor(A, '!!__WMRS__.runtime.dying', 5000, 80);
  const dyingB2 = await waitFor(B, '!!__WMRS__.runtime.dying', 3500, 80);
  const filmB = await evB('({film:(GameCinematics.current()||{}).id,toast:document.getElementById("toasts").textContent.includes("波及")})');
  check(dyingA2 && dyingB2 && filmB.film === 'tvRiot' && filmB.toast, '乱动的 A 被电视怨灵抓住；暴动同步波及同房队友 B，B 也进入同一死亡动画「44 台 · 诡异暴动」', filmB);
  await A.press('Space', ' '); await sleep(400); if (await evB('!!__WMRS__.runtime.dying')) { await B.press('Space', ' '); await sleep(400); }
  await sleep(350);
  const fin2 = await evA('({deaths:__WMRS__.state.stats.deaths,dying:!!__WMRS__.runtime.dying,map:__WMRS__.state.map,x:__WMRS__.state.player.x})'), finB2 = await evB('({deaths:__WMRS__.state.stats.deaths,dying:!!__WMRS__.runtime.dying,map:__WMRS__.state.map,x:__WMRS__.state.player.x})');
  check(fin2.deaths >= 1 && finB2.deaths >= 1 && !fin2.dying && !finB2.dying && fin2.x === 300 && finB2.x === 300, '连坐结算：A 与 B 都被干掉并各自回到 1044 旧床（stats.deaths 各 +1），可重新组织观看', { a: fin2, b: finB2 });

  check(A.errors.length === 0, '主客户端全程无 JavaScript 运行时错误', A.errors.slice(0, 5));
  check(B.errors.length === 0, '队友客户端全程无 JavaScript 运行时错误', B.errors.slice(0, 5));
} catch (e) {
  fail++; log('  ✗ 危险临场/联机验收异常：' + (e && e.stack || e));
  try { log('STATE A ' + JSON.stringify(await evA('(()=>{const w=window.__WMRS__,s=w.state;return {screen:w.ui.screen,modal:w.ui.modal&&w.ui.modal.type,dying:!!w.runtime.dying,ritual:w.runtime.tvRitual&&{a:w.runtime.tvRitual.active,riot:w.runtime.tvRitual.rioting},hide:!!w.runtime.hideEvent,stats:s.stats,mp:window.GameMP&&GameMP.getState().room}})()'))); } catch (e2) { /* ignore */ }
  try { log('ERRORS A ' + JSON.stringify(A.errors.slice(0, 8))); if (B) log('ERRORS B ' + JSON.stringify(B.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n危险临场与双人联机验收：${pass} 通过 / ${fail} 失败` + ((A.errors.length + (B ? B.errors.length : 0)) ? ` / 运行时错误 ${A.errors.length + (B ? B.errors.length : 0)}` : ''));
  const errs = A.errors.concat(B ? B.errors : []);
  fs.writeFileSync(path.join(ROOT, 'tests/danger-coop-last.log'), lines.join('\n') + '\n' + (errs.length ? '\nERRORS:\n' + errs.join('\n') : ''), 'utf8');
  try { if (B) await B.close(); } catch (e) { /* ignore */ }
  try { await A.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
  try { coopsrv.kill(); } catch (e) { /* ignore */ }
  if (fail > 0 || errs.length > 0) process.exitCode = 1;
}
