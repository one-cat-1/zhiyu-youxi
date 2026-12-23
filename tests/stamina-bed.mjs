// BUILD 4.10：基础体力回复 10/s（含奔跑/交战/出招/格挡）+ 里世界 1044 旧床与表世界家中床铺满状态恢复
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9396);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1500) : '')); } }
const ev = e => page.eval(e);
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  for (const a of ['start-new','avatar-confirm','intro-enter']) { await page.clickAction(a); await sleep(220); }
  for (let i = 0; i < 40; i++) { if (await ev('window.Game3D && Game3D.engine.debug.frames > 3')) break; await sleep(180); }

  log('=== 1. 体力基础回复：每秒 +10，在交战/奔跑/出招状态也生效；静止额外 +18 保留 ===');
  await sleep(250);
  const combatRegen = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime,c=w.combat.reset||null; s.sanity=100; s.map='realworld'; s.player.x=600; s.player.y=520; const cc=r.combat&&r.combat; /* get via tick side effect */ w.combat.tick(0.0001,0); const rt0={t:performance.now(),s:r.stamina,max:r.staminaMax}; r.stamina=20; if(r.combat){r.combat.action=null;r.combat.blocking=false;r.combat.inCombatT=10;} return rt0;})()`);
  await sleep(1050);
  const combatAfter = await ev(`(()=>{const r=__WMRS__.runtime; return {t:performance.now(),s:r.stamina,max:r.staminaMax,inCombatT:r.combat&&r.combat.inCombatT,blocking:r.combat&&r.combat.blocking,action:!!(r.combat&&r.combat.action)};})()`);
  const rateCombat = (combatAfter.s - 20) / ((combatAfter.t - combatRegen.t) / 1000);
  check(rateCombat >= 8 && rateCombat <= 12.5 && combatAfter.inCombatT > 0 && !combatAfter.blocking && !combatAfter.action, `交战中（inCombatT>0）体力仍按基础回复增长：实测约 ${rateCombat.toFixed(1)} /秒（目标 10/秒）`, { rateCombat, combatRegen, combatAfter });
  // 出招动作进行中也应回 10/s（基础回复不受 c.action 限制）
  const actionRegen = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; s.weapons=[]; const c=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,c.uid); r.stamina=100; r.combat.action=null; r.combat.blocking=false; r.combat.inCombatT=0; r.invulnT=9999; const res=w.combat.attack&&w.combat.attack('light'); return {attack:res&&res.ok||!!r.combat.action};})()`);
  const actionAfter = await ev(`(()=>{const r=__WMRS__.runtime; return {t:performance.now(),stamina:r.stamina,action:!!r.combat.action,blocking:r.combat.blocking,costLeft:r.stamina};})()`);
  await sleep(700);
  const actionEnd = await ev(`performance.now()`);
  // 在出招状态下（若动作已结束则用强行设置 action 的受控状态验证基础回复规则）
  const forced = await ev(`(()=>{const w=__WMRS__,r=w.runtime; r.stamina=20; r.combat.action={kind:'light',phase:'recover',t:0,windup:9,active:9,recover:9,mul:1,hitDone:true}; r.combat.blocking=false; r.combat.inCombatT=0; return performance.now();})()`);
  await sleep(600);
  const forcedAfter = await ev(`(()=>{const r=__WMRS__.runtime; const out={t:performance.now(),stamina:r.stamina,action:!!r.combat.action}; r.combat.action=null; r.combat.inCombatT=0; r.stamina=r.staminaMax; return out;})()`);
  const rateAction = (forcedAfter.stamina - 20) / ((forcedAfter.t - forced) / 1000);
  check(rateAction >= 6 && rateAction <= 14, `出招动作进行中体力也按基础回复增长：实测约 ${rateAction.toFixed(1)} /秒（目标 10/秒；不因出招被冻结）`, { rateAction, forcedAfter });
  // 静止时保留原有 +18/s 额外回复，总计约 28/s
  const idleStart = await ev(`(()=>{const w=__WMRS__,r=w.runtime; r.combat.action=null; r.combat.blocking=false; r.combat.inCombatT=0; r.stamina=20; return performance.now();})()`);
  await sleep(1000);
  const idleAfter = await ev(`({t:performance.now(),stamina:__WMRS__.runtime.stamina,max:__WMRS__.runtime.staminaMax})`);
  const rateIdle = (idleAfter.stamina - 20) / ((idleAfter.t - idleStart) / 1000);
  check(rateIdle >= 24 && rateIdle <= 32, `静止时体力回复 = 基础 10/s + 原有静止 18/s = 约 28/s（实测 ${rateIdle.toFixed(1)}/秒）`, { rateIdle, idleAfter });
  const capped = await ev(`(()=>{const r=__WMRS__.runtime; r.stamina=r.staminaMax-2; return true;})()`);
  await sleep(300);
  const capVal = await ev(`({s:__WMRS__.runtime.stamina,max:__WMRS__.runtime.staminaMax})`);
  check(capVal.s === capVal.max, '体力回复不会超过体力上限（staminaMax）', capVal);

  log('\n=== 2. 里世界 1044 旧床休息：精神 / 战斗体力 / 烛光全部回满并保存 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); s.flags.tv_done=true; s.flags.visited_apt=true; s.worldMinutes=13*60; s.sanity=100; w.enterApartmentFromReal(); return 1;})()`); await sleep(450);
  await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); s.player.x=410; s.player.y=3900; s.player.yaw=0; s.player.dirX=0; s.player.dirY=-1; s.sanity=23; s.battery=12; r.stamina=17; r.combat.inCombatT=8; r.invulnT=9999; w.updateHUD(true); return 1;})()`); await sleep(260);
  const bedTarget = await ev(`(()=>{const w=__WMRS__; w.runtime.nearest=null; w.interact(); return true;})()`);
  await sleep(260);
  const sleptApt = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; const sv=JSON.parse(localStorage.getItem('wmrs_save_v2')||'null'); return {map:s.map,sanity:s.sanity,max:w.maxSanity(),battery:s.battery,batteryMax:s.batteryMax,stamina:r.stamina,staminaMax:r.staminaMax,inCombatT:r.combat&&r.combat.inCombatT,toast:document.getElementById('toasts').textContent.slice(-240),savedSanity:sv&&sv.state?sanityFix(sv.state):null}; function sanityFix(st){return st.sanity;}})()`);
  check(sleptApt.map === 'apartment' && sleptApt.sanity === sleptApt.max && sleptApt.battery >= sleptApt.batteryMax - .25 && sleptApt.battery <= sleptApt.batteryMax && sleptApt.stamina === sleptApt.staminaMax && sleptApt.inCombatT === 0 && sleptApt.toast.includes('状态已回满'), '里世界 1044 旧床按 E：精神 23→满、战斗体力 17→满、烛光 12→满（随后正常照明消耗微乎其微），并显示「状态已回满」；战斗状态清除', sleptApt);

  log('\n=== 3. 表世界出租屋床铺休息：同样精神 / 战斗体力 / 烛光全部回满 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; if(w.ui.dialog) w.dismissDialog(); w.exitToRealworld(); const d=GameData.INTERACTABLES.realworld.find(i=>i.id==='home_door'); w.teleport(d.x,d.y,'realworld'); return 1;})()`); await sleep(280);
  await page.press('KeyE','e'); await sleep(300);
  await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); s.player.x=330; s.player.y=430; s.player.yaw=0; s.player.dirX=0; s.player.dirY=-1; s.sanity=19; s.battery=8; r.stamina=11; r.combat.inCombatT=7; r.invulnT=9999; s.worldMinutes=13*60; w.updateHUD(true); return 1;})()`); await sleep(260);
  await ev(`(()=>{const w=__WMRS__; w.runtime.nearest=null; w.interact(); return true;})()`); await sleep(260);
  const sleptHome = await ev(`(()=>{const w=__WMRS__,s=w.state,r=w.runtime; return {map:s.map,id:s.indoorId,sanity:s.sanity,max:w.maxSanity(),battery:s.battery,batteryMax:s.batteryMax,stamina:r.stamina,staminaMax:r.staminaMax,inCombatT:r.combat&&r.combat.inCombatT,worldMinutes:s.worldMinutes,toast:document.getElementById('toasts').textContent.slice(-240)};})()`);
  check(sleptHome.map === 'indoor' && sleptHome.id === 'home' && sleptHome.sanity === sleptHome.max && sleptHome.battery >= sleptHome.batteryMax - .25 && sleptHome.battery <= sleptHome.batteryMax && sleptHome.stamina === sleptHome.staminaMax && sleptHome.inCombatT === 0 && sleptHome.worldMinutes >= 13*60+30 && sleptHome.worldMinutes < 13*60+32 && sleptHome.toast.includes('状态已回满'), '表世界出租屋床上按 E：精神 19→满、战斗体力 11→满、烛光 8→满（随后正常照明消耗微乎其微）、时间 +30 分钟并显示「状态已回满」', sleptHome);

  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '体力回复与床铺休息验收全程无 JavaScript 运行时错误', errs.slice(0, 4));
  log(`\n体力与床铺休息验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) { console.error('验收异常：', e); try { console.error(page.errors.slice(-6)); } catch (_) {} process.exitCode = 1; }
finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
