// BUILD 4.4 体验专项：伤害跳字、怪物精确血量、经营必须进屋、24小时昼夜、视角灵敏度、属性加点面板、背包现金
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9396);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 900) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 4000, interval = 70) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); }
try {
  log('=== 1. 视角灵敏度设置：降低默认、可调、可迁移旧存档 ===');
  await page.goto(url); await ev(`localStorage.clear(); localStorage.setItem('wmrs_look_v1',JSON.stringify({sens:1}));`); await page.goto(url); await sleep(450);
  await waitFor('!!window.__WMRS__');
  const migrated = await ev(`({sens:__WMRS__.getLookSens(), saved:JSON.parse(localStorage.getItem('wmrs_look_v1')||'null')})`);
  check(Math.abs(migrated.sens - 0.5) < 0.001 && migrated.saved && migrated.saved.v === 2 && Math.abs(migrated.saved.sens - 0.5) < 0.001, '旧版默认 1.00× 灵敏度存档读取时自动减半迁移为 0.50× 并写入 v2 标记', migrated);
  await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(450);
  await waitFor('window.Game3D && Game3D.engine.debug.frames>1');
  const defSens = await ev('__WMRS__.getLookSens()');
  check(Math.abs(defSens - 0.45) < 0.001, '新玩家默认视角灵敏度为 0.45×（旧版为 1.00×，转动速度降低 55%）', defSens);
  await ev('__WMRS__.openPause()'); await sleep(180);
  const slider = await ev(`(()=>{const s=document.getElementById('lookSensSlider'),v=document.getElementById('lookSensVal'); return {min:s&&s.min,max:s&&s.max,step:s&&s.step,val:s&&s.value,label:v&&v.textContent,presets:document.querySelectorAll('[data-action="look-preset"]').length};})()`);
  check(slider.min === '15' && slider.max === '250' && slider.val === '45' && slider.label.includes('0.45') && slider.presets >= 4, '暂停菜单提供 0.15×–2.50× 滑条、数值显示与 4 个快捷预设（默认显示 0.45×）', slider);
  await clickJS('[data-action="look-preset"][data-sens="0.25"]'); await sleep(160);
  const preset = await ev(`({sens:__WMRS__.getLookSens(),label:document.getElementById('lookSensVal').textContent,saved:JSON.parse(localStorage.getItem('wmrs_look_v1')||'null'),val:document.getElementById('lookSensSlider').value})`);
  check(Math.abs(preset.sens - .25) < .001 && preset.label.includes('0.25') && preset.val === '25' && preset.saved.v === 2, '点击「很稳 0.25×」预设立即生效并持久化', preset);
  await ev(`(()=>{const s=document.getElementById('lookSensSlider'); s.value=75; s.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(120);
  const slid = await ev(`({sens:__WMRS__.getLookSens(),label:document.getElementById('lookSensVal').textContent,saved:JSON.parse(localStorage.getItem('wmrs_look_v1')||'null')})`);
  check(Math.abs(slid.sens - .75) < .001 && slid.label.includes('0.75') && slid.saved.sens === .75, '拖动滑条可精细调整并立即保存', slid);
  await page.press('Escape', 'Escape'); await sleep(160);

  log('\n=== 2. 属性加点面板：真实扣点、提升属性、刷新与存档 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); s.flags.tv_done=true; s.progress.levelSeen=2; s.progress.attrPoints=3; s.attrs.body=4; s.stats.attrAllocated=0; w.updateHUD(true);})()`); await sleep(120);
  const hudBefore = await ev(`({badge:document.getElementById('hudAttrBadge').textContent,hidden:document.getElementById('hudAttrBadge').classList.contains('hidden'),points:document.getElementById('hudPoints').textContent})`);
  check(hudBefore.badge === '3' && !hudBefore.hidden && hudBefore.points.includes('属性点 3'), 'HUD「属性」按钮显示可分配点数角标，成长栏实时显示属性点 3', hudBefore);
  await page.press('KeyU', 'u'); await sleep(180);
  const attr0 = await ev(`(()=>{const w=__WMRS__,s=w.state; return {type:w.ui.modal&&w.ui.modal.type,rows:document.querySelectorAll('.attrs-row').length,buttons:document.querySelectorAll('.attrs-row .attr-plus').length,left:document.getElementById('attrsLeft')&&document.getElementById('attrsLeft').textContent,body:s.attrs.body,eff:w.effectiveAttr('body'),max:w.maxSanity(),cash:document.getElementById('bpCash')?document.getElementById('bpCash').textContent:''};})()`);
  check(attr0.type === 'attrs' && attr0.rows === 4 && attr0.buttons === 4 && attr0.left === '3', '按 U 打开独立属性加点面板：显示 4 项属性（体力/脑力/魅力/幸运）与剩余点数', attr0);
  await clickJS('.attrs-row .attr-plus[data-attr="body"]'); await sleep(200);
  const attr1 = await ev(`(()=>{const w=__WMRS__,s=w.state; return {body:s.attrs.body,pts:s.progress.attrPoints,allocated:s.stats.attrAllocated,eff:w.effectiveAttr('body'),max:w.maxSanity(),left:document.getElementById('attrsLeft')&&document.getElementById('attrsLeft').textContent,btnDisabled:document.querySelectorAll('.attrs-row .attr-plus:disabled').length,badge:document.getElementById('hudAttrBadge').textContent,saved:JSON.parse(localStorage.getItem('wmrs_save_v2')||'null').state.progress.attrPoints,stillAttrs:w.ui.modal&&w.ui.modal.type};})()`);
  check(attr1.body === 5 && attr1.pts === 2 && attr1.allocated === 1 && attr1.eff === 5 && attr1.max > attr0.max && attr1.left === '2' && attr1.badge === '2' && attr1.saved === 2 && attr1.stillAttrs === 'attrs', '在面板点击体力 +1：基础体力 4→5、点数 3→2、最大精神阈值提升、面板与 HUD 角标即时刷新并写入存档', { attr0, attr1 });
  await ev(`(()=>{const w=__WMRS__; w.state.progress.attrPoints=0; w.updateHUD(true); w.closeModal(true); w.openAttrs();})()`); await sleep(180);
  const attrDisabled = await ev(`({badgeHidden:document.getElementById('hudAttrBadge').classList.contains('hidden'),disabled:document.querySelectorAll('.attrs-row .attr-plus:disabled').length,left:document.getElementById('attrsLeft')&&document.getElementById('attrsLeft').textContent})`);
  check(attrDisabled.badgeHidden && attrDisabled.disabled === 4 && attrDisabled.left === '0', '属性点耗尽后 4 个 +1 按钮全部禁用、角标隐藏，不能无点硬加', attrDisabled);
  await page.press('Escape', 'Escape'); await sleep(160);

  log('\n=== 3. 背包显示现金与香火余额 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); s.career.cash=12345; s.currency=7; w.updateHUD(true);})()`); await sleep(120);
  const hudMoney = await ev(`document.getElementById('currencyText').textContent`);
  check(hudMoney.includes('现金 ¥12,345') && hudMoney.includes('香火 7'), 'HUD 金钱栏同时显示现金 ¥12,345 与香火 7', hudMoney);
  await page.press('KeyB', 'b'); await sleep(200);
  const bp = await ev(`(()=>{const w=__WMRS__,txt=document.querySelector('.modal-card')?.textContent||''; return {type:w.ui.modal&&w.ui.modal.type,wallet:document.querySelector('.bp-wallet')?.textContent||'',subtitle:txt.slice(0,220)};})()`);
  check(bp.type === 'backpack' && bp.wallet.includes('现金') && bp.wallet.includes('¥12,345') && bp.wallet.includes('香火') && bp.wallet.includes('7') && bp.subtitle.includes('现金 ¥12,345'), '背包顶部钱包栏与标题明确显示当前现金 ¥12,345、香火 7、属性点与技能点', bp);
  await page.press('Escape', 'Escape'); await sleep(120);

  log('\n=== 4. 经营必须进对应房屋：今日待办只给状态与「前往」，不能点字直接完成 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} if(s.map!=='realworld'){w.exitToRealworld();} s.flags.tv_done=true; s.fusion.timeUnlocked=true; s.worldMinutes=13*60; s.career.cash=20000; s.career.rep=40; s.realEstate.rentalTier=0; s.realEstate.home='rental'; s.fusion.day++; s.realEstate.rentalTier=0; w.updateHUD(true);})()`); await sleep(200);
  await page.press('KeyY', 'y'); await sleep(220);
  const day = await ev(`(()=>{const m=document.querySelector('.modal-card'); const q=s=>m?m.querySelectorAll(s).length:0; return {type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,direct:q('[data-op="open"][data-modal="career"],[data-op="open"][data-modal="estate"],[data-op="open"][data-modal="vehicle"],[data-op="open"][data-modal="shop-store"],[data-op="open"][data-modal="research"],[data-op="open"][data-modal="archive"],[data-op="open"][data-modal="bestiary"]'),guides:q('[data-op="guide"]'),guideModals:[...m.querySelectorAll('[data-op="guide"]')].map(b=>b.dataset.modal),audition:q('[data-op="audition"]'),actions:q('[data-op="rental-upgrade"],[data-op="buy-vehicle"],[data-op="start-research"],[data-op="open-store"],[data-op="file-evidence"]'),note:m.textContent.includes('不能直接办理经营')};})()`);
  check(day.type === 'dayplan' && day.direct === 0 && day.audition === 0 && day.actions === 0 && day.guides >= 7 && ['career', 'estate', 'vehicle', 'shop-store', 'research', 'archive', 'bestiary'].every(x => day.guideModals.includes(x)) && day.note, 'Y 今日待办只剩状态总览与 7 个项目「前往」引导：没有 audition/装修/购车/研发/归档等直接办理按钮', day);
  // 关闭待办后直接调用经营面板也应被拒绝（不在对应房屋）
  await ev(`__WMRS__.closeModal(true); __WMRS__.openFusionModal('career');`); await sleep(160);
  const blockedOpen = await ev(`({modal:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,toast:document.getElementById('toasts').textContent.includes('这里不能办理')})`);
  check(blockedOpen.modal === null && blockedOpen.toast, '不在对应房屋时调用事业面板会被拒绝（即使绕过按钮也无法远程打开经营界面）', blockedOpen);
  // 直接向 fusion 派发经营活动：现实世界应拒绝，不扣钱不改变置业状态
  const blockedAct = await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); const before={cash:s.career.cash,tier:s.realEstate.rentalTier}; w.fusion.handleAction({dataset:{op:'rental-upgrade'}},{type:'estate'}); return {before,cash:s.career.cash,tier:s.realEstate.rentalTier,toast:document.getElementById('toasts').textContent.slice(-140)};})()`);
  check(blockedAct.tier === 0 && blockedAct.cash === blockedAct.before.cash && blockedAct.toast.includes('前往'), '现实世界直接派发「出租屋改造」被拒绝：不改置业、不扣现金，并提示前往对应房屋', blockedAct);
  // 点今日待办的事业「前往」→ 真实进入小剧场室内；室内打开事业面板，且其它标签只给前往引导
  await page.press('KeyY', 'y'); await sleep(220); await clickJS('.fu-card-btn[data-op="guide"][data-modal="career"]'); await sleep(420);
  const guided = await ev(`(()=>{const w=__WMRS__,s=w.state; return {modal:w.ui.modal&&w.ui.modal.type,map:s.map,indoorId:s.indoorId,app:w.phone&&w.phone.view.app,step:w.phone&&w.phone.view.step,dest:w.phone&&w.phone.view.destId,search:!!document.getElementById('phoneNavSearch'),mapEl:!!document.querySelector('.nav-map')};})()`);
  check(guided.modal === 'phone' && guided.map === 'realworld' && guided.indoorId === null && guided.app === 'nav' && guided.step === 'explore' && guided.dest === 'civic' && guided.search && guided.mapEl, '点「演员事业」不再传送：打开畅通导航并把目的地区域定位到文化街口（小剧场所在），人留在原地', guided);
  // BUILD 4.9：面板本身仍要求在对应房屋内办理——手动走到小剧场室内再开面板
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); w.enterIndoor('little_theater');})()`); await sleep(320);
  await ev(`__WMRS__.openFusionModal('career')`); await sleep(220);
  const insideCareer = await ev(`(()=>{const w=__WMRS__; return {type:w.ui.modal&&w.ui.modal.type,activeTab:!!document.querySelector('.fu-tab.active')&&document.querySelector('.fu-tab.active').textContent.includes('事业'),guideTabs:[...document.querySelectorAll('.fu-tab.guide')].map(b=>b.dataset.modal),directTabs:document.querySelectorAll('.fu-tab[data-op="open"]').length,audition:!!document.querySelector('.fu-exp[data-op="audition"]')};})()`);
  check(insideCareer.type === 'career' && insideCareer.activeTab && insideCareer.audition && insideCareer.guideTabs.includes('estate') && insideCareer.guideTabs.includes('vehicle') && insideCareer.directTabs === 0, '进入小剧场室内后可打开演员事业面板并看到真实试镜按钮；面板内其它标签都变成「前往对应房屋」引导（不能原地切换办理）', insideCareer);
  // 前往出租屋并在室内改造成功
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); w.enterIndoor('home'); w.state.career.cash=20000;})()`); await sleep(260);
  await ev(`__WMRS__.openFusionModal('estate')`); await sleep(220);
  const beforeTier = await ev(`({modal:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,tier:__WMRS__.state.realEstate.rentalTier})`);
  await clickJS('[data-action="fusion"][data-op="rental-upgrade"]'); await sleep(220);
  const afterTier = await ev(`({tier:__WMRS__.state.realEstate.rentalTier,cash:__WMRS__.state.career.cash,stillEstate:__WMRS__.ui.modal&&__WMRS__.ui.modal.type})`);
  check(beforeTier.modal === 'estate' && afterTier.tier === beforeTier.tier + 1 && afterTier.cash < 20000 && afterTier.stillEstate === 'estate', '进入出租屋室内后打开置业面板，点击「出租屋改造」才会真实扣现金并提升改造档位', { beforeTier, afterTier });
  await ev(`__WMRS__.closeModal(true); __WMRS__.exitIndoor();`); await sleep(220);

  log('\n=== 5. 伤害跳字 + 怪物血条显示具体剩余血量 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} s.flags.tv_done=true; s.flags.visited_apt=true; s.fusion.combatUnlocked=true; w.enterApartmentFromReal(); s.player.x=640; s.player.y=4100; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; s.sanity=100; s.weapons=[]; const c=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,c.uid); w.runtime.stamina=100; w.runtime.invulnT=9999; w.combat.reset(); const rt=w.runtime; rt.enemyDay=s.fusion.day; rt.spawnedFloors={1:true,2:true,3:true,4:true,5:true,6:true,7:true,8:true,9:true,10:true}; rt.enemies=[]; const e=w.combat.spawnEnemy('corridor_shade',640,4050,{uid:'qol:target',awake:true}); e.uid='qol:target'; e.alerted=false; e.friendlyBoss=true; e.cooldown=99; e.hp=300; e.maxHp=300; e.shield=0; e.state='recover'; e.timer=99; w.ui.modal=null; w.ui.dialog=null; w.ui.screen='playing'; w.setViewMode('first',{silent:true}); w.updateHUD(true);})()`);
  await waitFor(`!!(Game3D.engine.built.apartment && document.querySelector('.enemy-label .el-hpnum'))`, 4000);
  const hp0 = await ev(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(e=>e.uid==='qol:target'),el=document.querySelector('.enemy-label .el-hpnum'); return {hp:e&&e.hp,max:e&&e.maxHp,text:el&&el.textContent,width:document.querySelector('.enemy-label .el-hp i')?.style.width};})()`);
  check(hp0.text === '300 / 300' && hp0.hp === 300 && parseFloat(hp0.width) === 100, '怪物头顶血条下方明确显示具体剩余血量「300 / 300」与满血条', hp0);
  await ev(`(()=>{const w=__WMRS__; w.runtime.stamina=100; w.combat.attack('light'); w.combat.tick(0.12, performance.now()/1000); w.combat.tick(0.14, performance.now()/1000);})()`);
  const spawned = await waitFor(`document.querySelectorAll('#damageLayer .dmg-num').length >= 1`, 3500);
  await waitFor(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(e=>e.uid==='qol:target'),el=document.querySelector('.enemy-label .el-hpnum'); return !!e && !!el && el.textContent === Math.ceil(e.hp)+' / '+Math.ceil(e.maxHp);})()`, 3000);
  const dmg0 = await ev(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(e=>e.uid==='qol:target'),els=[...document.querySelectorAll('#damageLayer .dmg-num')]; return {hp:e&&e.hp,els:els.map(el=>({text:el.textContent,cls:el.className,left:el.style.left,top:el.style.top,opacity:el.style.opacity})),label:document.querySelector('.enemy-label .el-hpnum')?.textContent,width:document.querySelector('.enemy-label .el-hp i')?.style.width};})()`);
  const dealt = Math.round(300 - (dmg0.hp || 300));
  const primary = dmg0.els.find(el => new RegExp('-' + dealt + '(\\D|$)').test(el.text));
  check(spawned && dealt > 0 && primary && /dmg-num/.test(primary.cls) && dmg0.label === `${Math.ceil(dmg0.hp)} / 300`, '玩家攻击怪物后在其头顶弹出伤害跳字（数值等于实际扣血），同时血条数字与宽度同步缩短', { dealt, dmg0 });
  // 跳字动画：过两帧后位置与透明度变化
  const f0 = await ev('Game3D.engine.debug.frames'); await waitFor(`Game3D.engine.debug.frames > ${f0 + 1}`, 3500); await sleep(160);
  const dmg1 = await ev(`(()=>{const el=document.querySelector('#damageLayer .dmg-num'); return {count:document.querySelectorAll('#damageLayer .dmg-num').length,top:el&&el.style.top,opacity:el&&el.style.opacity,left:el&&el.style.left};})()`);
  check(dmg1.count >= 1 && (dmg1.top !== (primary && primary.top) || dmg1.opacity !== (primary && primary.opacity)), '伤害跳字会向上飘动并渐隐（跨帧位置/透明度发生变化），不是静止文字', { before: primary, after: dmg1 });
  await sleep(1250);
  const dmgGone = await ev(`document.querySelectorAll('#damageLayer .dmg-num').length`);
  check(dmgGone === 0, '伤害跳字动画播放完毕后自动从画面移除（不残留）', dmgGone);
  // 重击：更大字号 class，且护盾伤害单独显示
  await ev(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(e=>e.uid==='qol:target'); if(e){e.hp=e.maxHp; e.state='recover'; e.timer=99; e.cooldown=99; e.alerted=false; e.friendlyBoss=true;} w.runtime.combat.action=null; w.runtime.myCombatAction=null; w.runtime.stamina=100; w.runtime.invulnT=9999; w.combat.attack('heavy'); w.combat.tick(0.3, performance.now()/1000); w.combat.tick(0.3, performance.now()/1000);})()`); await sleep(220);
  const heavyDmg = await ev(`[...document.querySelectorAll('#damageLayer .dmg-num')].map(el=>({text:el.textContent,cls:el.className}))`);
  check(heavyDmg.some(x => /heavy/.test(x.cls) || /crit/.test(x.cls)), '重击/暴击伤害使用更大的 heavy/crit 跳字样式，与轻击有明显区分', heavyDmg);

  log('\n=== 6. 表世界 24 小时昼夜：正午白昼、黄昏暖色、深夜月色 ===');
  await ev(`(()=>{const w=__WMRS__; w.combat.reset(); w.exitToRealworld(); w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} w.state.map='realworld'; w.state.player.x=235; w.state.player.y=500; w.setViewMode('first',{silent:true});})()`);
  await waitFor(`Game3D.engine.built.realworld && Game3D.info.map==='realworld'`, 4000);
  const sky = await ev(`(()=>{const w=__WMRS__,s=w.state,b=Game3D.engine.built.realworld,e=Game3D.engine; const at=(h)=>{s.worldMinutes=h*60; w.updateHUD(true); b.update(s, performance.now()/1000, w.runtime, e); const lightHex=b.dyn.lights.moon.color.getHex(); return {hour:h,daySky:+b.dyn.daySky.material.opacity.toFixed(3),daySkyVisible:b.dyn.daySky.visible,hemi:+b.dyn.lights.hemi.intensity.toFixed(3),amb:+b.dyn.lights.amb.intensity.toFixed(3),sun:b.dyn.sunGroup.visible,moon:b.dyn.moonGroup.visible,fog:+e.scene.fog.density.toFixed(5),lightHex:lightHex,lightR:(lightHex>>16)&255,lightB:lightHex&255,clock:document.getElementById('clock').textContent,phase:document.getElementById('fusionClock').textContent};}; return {noon:at(12),golden:at(17.5),dusk:at(18.5),night:at(23),dawn:at(6)};})()`);
  check(sky.noon.daySkyVisible && sky.noon.daySky > .85 && sky.noon.sun && !sky.noon.moon && sky.noon.hemi > 1.0 && sky.noon.clock === '12:00' && sky.noon.phase.includes('白昼'), '12:00 正午：蓝天太阳清晰可见、无月亮、半球光强 >1.0、雾更稀薄，HUD 显示 24 小时制 12:00 / 白昼', sky.noon);
  check(sky.night.daySkyVisible === false && sky.night.daySky < .01 && sky.night.moon && !sky.night.sun && sky.night.hemi < .55 && sky.night.fog > .0075 && sky.night.clock === '23:00', '23:00 深夜：白昼天空淡出、月亮可见、太阳隐藏、光照明显变暗且夜雾加浓，HUD 显示 23:00', sky.night);
  check(sky.golden.daySkyVisible && sky.golden.sun && sky.golden.hemi > sky.night.hemi && sky.golden.hemi < sky.noon.hemi && (sky.golden.lightR / Math.max(1, sky.golden.lightB)) > (sky.noon.lightR / Math.max(1, sky.noon.lightB)) && sky.golden.phase.includes('黄昏'), '17:30 黄昏过渡：天空/太阳仍在但光照转暖、暖色光比例高于正午，与白昼/深夜连续变化', { golden: sky.golden, noon: sky.noon });
  check(sky.dusk.moon && !sky.dusk.sun && sky.dawn.sun && sky.dawn.daySky > sky.night.daySky && sky.dawn.hemi > sky.night.hemi, '18:30 月亮接管天空，06:00 日出重新开始提亮：完整 24 小时闭环（夜→晨→昼→黄昏→夜）', { dusk: sky.dusk, dawn: sky.dawn });
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '本轮体验专项全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n体验专项验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('体验专项验收异常：', e); try { console.error('页面错误:', page.errors.slice(-6)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
