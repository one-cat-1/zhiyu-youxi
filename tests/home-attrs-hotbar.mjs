// BUILD 4.10 回归：回家休息/休整判定、家中无 NPC、里世界默认关门、属性面板具体数值、快捷栏先拿后消耗
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9394);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1700) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 6000, interval = 70) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window})); return true;})()`); }
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(500);
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(700);
  await waitFor(`window.Game3D && Game3D.engine.built && Game3D.engine.built.realworld && Game3D.engine.debug.frames > 2`, 10000); await sleep(250);

  log('=== 1. 回到自己的出租屋：床能休息、今日待办能休整到 23:55（不再误判为里世界） ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.flags.tv_done=true; s.progress.levelSeen=2; s.worldMinutes=13*60; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); w.enterApartmentFromReal(); w.exitToRealworld(); const d=GameData.INTERACTABLES.realworld.find(i=>i.id==='home_door'); window.__homeDoor={x:d.x,y:d.y}; w.teleport(d.x,d.y,'realworld'); return 1;})()`); await sleep(250);
  await page.press('KeyE', 'e'); await sleep(250);
  const homeIn = await ev(`({map:__WMRS__.state.map,id:__WMRS__.state.indoorId,title:document.getElementById('zoneName')?.textContent||''})`);
  check(homeIn.map === 'indoor' && homeIn.id === 'home', '从北街出租屋门口按 E 回到自己的家（表世界 · 室内 home，不是里世界 apartment）', homeIn);
  await ev(`(()=>{const w=__WMRS__,s=w.state; if(w.ui.dialog) w.dismissDialog(); if(w.ui.modal) w.closeModal(true); s.player.x=330; s.player.y=430; s.player.yaw=0; s.player.dirX=0; s.player.dirY=-1; s.sanity=35; s.battery=10; w.runtime.stamina=20; w.runtime.staminaMax=100; s.worldMinutes=13*60; w.updateHUD(true); return 1;})()`); await sleep(200);
  await page.press('KeyE', 'e'); await sleep(240);
  const rested = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; return {map:s.map,id:s.indoorId,sanity:s.sanity,max:w.maxSanity(),battery:s.battery,batteryMax:s.batteryMax,stamina:r.stamina,staminaMax:r.staminaMax,worldMinutes:s.worldMinutes,toast:document.getElementById('toasts').textContent.slice(-220),modal:w.ui.modal&&w.ui.modal.type,dialog:!!w.ui.dialog};})()`);
  check(rested.map === 'indoor' && rested.id === 'home' && rested.sanity === rested.max && rested.battery >= rested.batteryMax - .25 && rested.battery <= rested.batteryMax && rested.stamina === rested.staminaMax && rested.staminaMax === 100 && rested.worldMinutes >= 13*60+30 && rested.worldMinutes < 13*60+31.6 && rested.toast.includes('状态已回满') && !rested.dialog, '在家里床边按 E：正常睡床休息并回满状态（精神 35→100、烛光 10→满、战斗体力 20→100、时间 +30 分钟），不再显示里世界不能休息', rested);
  await page.press('KeyY', 'y'); await sleep(260);
  const dayUI = await ev(`({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,btn:!!document.querySelector('[data-op="wait-night"]'),note:document.querySelector('.fu-guide-note')?.textContent.slice(0,40)||''})`);
  await clickJS('[data-op="wait-night"]'); await sleep(260);
  const waited = await ev(`(()=>{const w=__WMRS__,s=w.state; return {worldMinutes:s.worldMinutes,strict:!!s.fusion.strictCycle,modal:w.ui.modal&&w.ui.modal.type,toast:document.getElementById('toasts').textContent.slice(-160),map:s.map,id:s.indoorId};})()`);
  check(dayUI.type === 'dayplan' && dayUI.btn && waited.worldMinutes >= 23*60+55 && waited.worldMinutes < 23*60+56.5 && waited.strict && waited.modal === null && waited.toast.includes('已休整至 23:55') && waited.map === 'indoor', '在出租屋室内打开今日待办点「在出租屋休整至 23:55」：时间正确推进到 23:55 并启用严格循环，不再被休整规则拒绝', { dayUI, waited });
  const ruleReject = await ev(`(()=>{const R=__WMRS__.rules,s=__WMRS__.state; const keep={map:s.map,id:s.indoorId}; const a=R.waitForNight(Object.assign({},s,{map:'apartment',indoorId:null})); const b=R.waitForNight(Object.assign({},s,{map:'indoor',indoorId:'market'})); s.map=keep.map; s.indoorId=keep.id; return {a:a.ok,b:b.ok,reason:a.reason};})()`);
  check(ruleReject.a === false && ruleReject.b === false, '里世界公寓/其它店铺室内仍不允许直接休整到 23:55，只放行表世界与出租屋室内', ruleReject);

  log('\n=== 2. 玩家自己的家不安排任何 NPC，其它店铺/居民楼照常 ===');
  const homeNpc = await ev(`(()=>{const D=GameData,b=Game3D.engine.built.indoor; return {dataNpc:(D.INTERIORS.home.hotspots||[]).filter(h=>h.npc).length,builtId:b&&b.interior&&b.interior.id,townfolk:b&&b.dyn.townfolk?b.dyn.townfolk.length:0,npcMarkers:b?b.dyn.markers.filter(m=>m.hotspot&&m.hotspot.npc).length:-1,labels:(b?b.dyn.hotspots:[]).map(h=>h.label)};})()`);
  await ev(`(()=>{const w=__WMRS__; w.enterIndoor('market'); return 1;})()`); await waitFor(`!!(Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id === 'market')`, 5000); await sleep(160);
  const marketNpc = await ev(`(()=>{const D=GameData,b=Game3D.engine.built.indoor; return {id:b&&b.interior&&b.interior.id,npc:(D.INTERIORS.market.hotspots||[]).filter(h=>h.npc).length,townfolk:b&&b.dyn.townfolk?b.dyn.townfolk.length:0,label:(b&&b.dyn.hotspots||[]).filter(h=>h.npc).map(h=>h.label)};})()`);
  check(homeNpc.dataNpc === 0 && homeNpc.builtId === 'home' && homeNpc.townfolk === 0 && homeNpc.npcMarkers === 0 && !homeNpc.labels.some(x=>/聊聊/.test(x)) && marketNpc.id === 'market' && marketNpc.npc >= 1 && marketNpc.townfolk >= 1, '出租屋 home 室内没有任何 NPC 实体/交互浮标/热点，其它室内（古玩市场等）仍保留居民与店员', { homeNpc, marketNpc });

  log('\n=== 3. 刚进入里世界：全部房间门默认关闭，玩家安全；按 G 可正常开关 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(s.map==='indoor') w.exitIndoor(); s.flags.tv_done=true; s.flags.visited_apt=true; s.worldMinutes=13*60; s.sanity=100; w.enterApartmentFromReal(); return 1;})()`); await sleep(450);
  const doorsClosed = await ev(`(()=>{const w=__WMRS__,s=w.state; const missing=[]; for(let f=1;f<=10;f++) for(const dx of [330,900]) if(!s.night.doors[f+':'+dx]) missing.push(f+':'+dx); const f=4,dx=330,y=GameData.floorTop(f)+400; const blocked=GameWorld.collidesAt(dx,y,13,'apartment',s); const los=GameWorld.hasLOS(dx,y-50,dx,y+60,'apartment',s); return {map:s.map,count:Object.keys(s.night.doors).length,missing,blocked,los,built:!!(Game3D.engine.built.apartment&&Game3D.engine.built.apartment.dyn.doors.length),player:[s.player.x,s.player.y],prompt:w.runtime.prompt&&w.runtime.prompt.label,nightText:document.getElementById('nightSense').textContent.slice(-80)};})()`);
  await sleep(1900);
  const afterIdle = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; return {sanity:s.sanity,dying:!!r.dying,chase:!!r.chase,hide:!!(r.hideEvent&&r.hideEvent.active),map:s.map,watchers:(r.watchers||[]).length,chaseAlert:!document.getElementById('chaseAlert').classList.contains('hidden')};})()`);
  check(doorsClosed.map === 'apartment' && doorsClosed.missing.length === 0 && doorsClosed.count === 20 && doorsClosed.blocked && !doorsClosed.los && doorsClosed.built, '进入里世界后 1F–10F 共 20 扇房门全部初始为关闭：门碰撞生效、视线被挡住、3D 门扇为关闭姿态', doorsClosed);
  check(afterIdle.sanity === 100 && !afterIdle.dying && !afterIdle.chase && !afterIdle.hide && afterIdle.map === 'apartment' && !afterIdle.chaseAlert, '进入后原地停留约 2 秒：精神保持 100、未被追、未触发躲藏/开门即死，玩家不再一进里世界就挂', afterIdle);
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.player.x=330; s.player.y=3950; w.updateHUD(true); return 1;})()`); await sleep(200);
  const beforeOpen = await ev(`({prompt:__WMRS__.runtime.prompt&&__WMRS__.runtime.prompt.label,night:document.getElementById('nightSense').textContent})`);
  await page.press('KeyG', 'g'); await sleep(250);
  const opened = await ev(`(()=>{const w=__WMRS__,s=w.state; const f=4,dx=330,y=GameData.floorTop(f)+400; const built=Game3D.engine.built.apartment; const dm=built?built.dyn.doors.find(d=>d.key==='4:330'):null; return {key:!!s.night.doors['4:330'],blocked:GameWorld.collidesAt(dx,y,13,'apartment',s),rot:dm?+dm.mesh.rotation.y.toFixed(2):null,angle:dm?+dm.angle.toFixed(2):null};})()`);
  check(beforeOpen.prompt && beforeOpen.prompt.includes('休息') === false && beforeOpen.night.includes('开门') && opened.key === false && !opened.blocked && opened.rot !== null && Math.abs(opened.rot - opened.angle) < .05, '关着的门靠近后 HUD 提示按 G 开门；按 G 后门扇旋转打开、门碰撞解除', { beforeOpen, opened });
  await page.press('KeyG', 'g'); await sleep(220);

  log('\n=== 4. 属性加点面板：加点后具体攻击/移速/暴击/体力实时变化，不再只显示 0% 或对象文本 ===');
  await ev(`(()=>{const w=__WMRS__,R=w.rules,s=w.state; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(s.map!=='realworld') w.exitToRealworld(); s.flags.tv_done=true; s.progress.levelSeen=2; s.progress.attrPoints=5; s.stats.attrAllocated=0; s.attrs.body=4; s.attrs.brain=6; s.attrs.charm=-1; s.attrs.luck=9; s.weapons=[]; const c=R.addWeapon(s,'cudgel'); R.equipWeapon(s,c.uid); s.sanity=80; s.cooldowns={}; w.updateHUD(true); return 1;})()`); await sleep(180);
  await page.press('KeyU', 'u'); await sleep(260);
  const stats0 = await ev(`(()=>{const w=__WMRS__,s=w.state,m=document.querySelector('.modal-card'); const txt=m?m.textContent:''; return {open:!!m&&w.ui.modal&&w.ui.modal.type==='attrs',body:s.attrs.body,st:w.derivedStats(),melee:document.querySelector('[data-stat="melee"]')?.textContent||'',move:document.querySelector('[data-stat="move"]')?.textContent||'',sanity:document.querySelector('[data-stat="sanity"]')?.textContent||'',other:document.querySelector('[data-stat="other"]')?.textContent||'',hasObj:txt.includes('[object Object]'),txt:txt.slice(0,1800)};})()`);
  check(stats0.open && stats0.body === 4 && stats0.st && stats0.st.bodyAtkPct === 0 && stats0.st.totalAtkPct === 0 && stats0.melee.includes('轻击') && stats0.move.includes('5.3 米/秒') && !stats0.hasObj, '初始体力 4 时面板诚实显示加成 +0%，同时给出武器基础伤害、轻击/重击具体数值与步行 5.3 米/秒等实际数值，不含 [object Object]', { melee: stats0.melee, move: stats0.move, other: stats0.other });
  await clickJS('.attrs-row .attr-plus[data-attr="body"]'); await sleep(240);
  const stats1 = await ev(`(()=>{const w=__WMRS__,s=w.state,m=document.querySelector('.modal-card'); const txt=m?m.textContent:''; const row=document.querySelector('.attrs-row .attrs-info'); const raw=w.rules.playerAttackDamage(s,{forceCrit:false,rng:()=>0.999}).raw; return {body:s.attrs.body,pts:s.progress.attrPoints,st:w.derivedStats(),raw,melee:document.querySelector('[data-stat="melee"]')?.textContent||'',move:document.querySelector('[data-stat="move"]')?.textContent||'',row:row?row.textContent:'',hasObj:txt.includes('[object Object]'),hasZero:txt.includes('攻击加成 +0%'),still:!!(w.ui.modal&&w.ui.modal.type==='attrs')};})()`);
  check(stats1.body === 5 && stats1.pts === 4 && stats1.still && stats1.st.totalAtkPct === 2 && Math.abs(stats1.raw - stats1.st.light) < .001 && stats1.melee.includes('攻击加成 +2%') && stats1.melee.includes(`轻击 ${stats1.raw}`) && stats1.move.includes('体力加成 +2%') && stats1.move.includes('5.4 米/秒') && stats1.row.includes('近战伤害 +2%') && stats1.row.includes('轻击') && !stats1.hasObj && !stats1.hasZero, '体力 4→5：加点后立刻显示攻击加成 +2%、当前短棍轻击伤害由规则同源计算并与面板一致、移速 +2%（5.3→5.4 米/秒），行内摘要也给出具体数值', { body: stats1.body, raw: stats1.raw, light: stats1.st.light, melee: stats1.melee, move: stats1.move, row: stats1.row.slice(0, 220) });
  await clickJS('.attrs-row .attr-plus[data-attr="body"]'); await sleep(200);
  const stats2 = await ev(`(()=>{const w=__WMRS__,s=w.state; return {body:s.attrs.body,st:w.derivedStats(),melee:document.querySelector('[data-stat="melee"]')?.textContent||'',move:document.querySelector('[data-stat="move"]')?.textContent||''};})()`);
  check(stats2.body === 6 && stats2.st.totalAtkPct === 4 && stats2.melee.includes('攻击加成 +4%') && stats2.st.staminaMax === 102 && stats2.melee.includes(`暴击轻击 ${stats2.st.lightCrit}`) && stats2.move.includes('体力加成 +4%') && stats2.move.includes('5.5 米/秒'), '继续加到体力 6：攻击加成升到 +4%、战斗体力上限 101→102、暴击轻击与移速数值同步刷新（不是恒定 0%）', { body: stats2.body, totalAtkPct: stats2.st.totalAtkPct, staminaMax: stats2.st.staminaMax, move: stats2.move, melee: stats2.melee });
  await ev('__WMRS__.closeModal(true);'); await sleep(160);

  log('\n=== 5. 快捷栏：第一次点击/按键只拿起选中，不消耗；再次点击/按同一键才使用 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; s.sanity=20; s.inventory.soup=2; s.inventory.candle=2; s.inventory.special=1; s.battery=10; s.flashlight=false; s.cooldowns={}; r.quickSelected=null; r.heldVisual=null; r.heldVisualUntil=0; w.updateHUD(true); return 1;})()`); await sleep(220);
  await clickJS('[data-action="quick-item"][data-item="soup"]'); await sleep(260);
  const pickSoup = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime,el=document.querySelector('#equipBar .equip-item[data-item="soup"]'); return {soup:s.inventory.soup,sanity:s.sanity,quick:r.quickSelected,held:r.heldVisual,sel:el.classList.contains('selected'),aria:el.getAttribute('aria-pressed'),rigId:Game3D.engine.fpRig.currentId,rigVisible:Game3D.engine.fpRig.group.visible,toast:document.getElementById('toasts').textContent.slice(-130)};})()`);
  check(pickSoup.soup === 2 && pickSoup.sanity === 20 && pickSoup.quick === 'soup' && pickSoup.held === 'soup' && pickSoup.sel && pickSoup.aria === 'true' && pickSoup.rigVisible && pickSoup.rigId === 'soup' && pickSoup.toast.includes('已拿起'), '点击快捷栏安神汤第一次：只拿起并高亮选中（金色在手/浮标「再点使用」），数量仍为 2、精神仍 20，未消耗', pickSoup);
  await clickJS('[data-action="quick-item"][data-item="soup"]'); await sleep(260);
  const usedSoup = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime,el=document.querySelector('#equipBar .equip-item[data-item="soup"]'); return {soup:s.inventory.soup,sanity:s.sanity,quick:r.quickSelected,sel:el.classList.contains('selected'),held:r.heldVisual,rigVisible:Game3D.engine.fpRig.group.visible};})()`);
  check(usedSoup.soup === 1 && usedSoup.sanity > 20 && usedSoup.quick === null && !usedSoup.sel, '已选中后再点一次安神汤：才真正喝下（数量 2→1、精神提高），选中态清除，不会一点击就消耗', usedSoup);
  // 切换选中：点别的物品只换拿起目标，不消耗当前或目标
  await clickJS('[data-action="quick-item"][data-item="candle"]'); await sleep(160);
  const pickCandle = await ev(`(()=>{const s=__WMRS__.state,r=__WMRS__.runtime; return {quick:r.quickSelected,candle:s.inventory.candle,battery:s.battery,soup:s.inventory.soup};})()`);
  await clickJS('[data-action="quick-item"][data-item="soup"]'); await sleep(160);
  const pickAgain = await ev(`(()=>{const s=__WMRS__.state,r=__WMRS__.runtime; return {quick:r.quickSelected,candle:s.inventory.candle,soup:s.inventory.soup};})()`);
  check(pickCandle.quick === 'candle' && pickCandle.candle === 2 && pickCandle.battery === 10 && pickAgain.quick === 'soup' && pickAgain.soup === 1 && pickAgain.candle === 2, '拿起红烛（不点燃不消耗）再改点安神汤：只切换手里的选中物品，两种物品的数量/烛光都不变', { pickCandle, pickAgain });
  // 键盘 2：第一次选中，第二次使用
  await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); w.state.cooldowns={}; w.runtime.quickSelected=null; w.updateHUD(true); return 1;})()`); await sleep(140);
  await page.press('Digit2', '2'); await sleep(160);
  const key1 = await ev(`(()=>{const s=__WMRS__.state,r=__WMRS__.runtime; return {soup:s.inventory.soup,quick:r.quickSelected,rig:Game3D.engine.fpRig.currentId};})()`);
  await page.press('Digit2', '2'); await sleep(220);
  const key2 = await ev(`(()=>{const s=__WMRS__.state,r=__WMRS__.runtime; return {soup:s.inventory.soup,sanity:s.sanity,quick:r.quickSelected};})()`);
  check(key1.soup === 1 && key1.quick === 'soup' && key1.rig === 'soup' && key2.soup === 0 && key2.quick === null, '键盘 2 与鼠标点击一致：第一次拿起安神汤（数量仍 1），第二次才喝下（数量 0、选中清除、精神提高）', { key1, key2 });
  // 直接调用 useItem 的旧 API 保持直接使用（道具系统/商店/脚本兼容）
  const api = await ev(`(()=>{const w=__WMRS__,s=w.state; s.inventory.soup=1; s.sanity=20; s.cooldowns={}; w.runtime.quickSelected=null; const r=w.useItem('soup'); return {ok:r.ok,soup:s.inventory.soup,sanity:s.sanity};})()`);
  check(api.ok && api.soup === 0 && api.sanity > 20, '直接调用 useItem("soup") 的既有道具 API 仍保持立即使用（供商店/背包/自动化兼容）', api);

  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '本轮回归全程无 JavaScript 运行时错误', errs.slice(0, 4));
  log(`\n回家/属性/快捷栏回归：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) { console.error('回归异常：', e); try { console.error(page.errors.slice(-6)); } catch (_) {} process.exitCode = 1; }
finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
