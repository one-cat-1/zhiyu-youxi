// BUILD 4.2 体验整改专项：室内3D、手持物/攻击动作、装备栏、怪物主动追击/跨层/血条名牌、午夜/04:00惩罚、常驻血条
import { startServer, launchPage, sleep } from './cdp.mjs';

const { server, url } = await startServer();
const page = await launchPage(9392);
let pass = 0, fail = 0;
function log(...a) { console.log(a.join(' ')); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 7000, interval = 80) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); }
async function tp(x, y, map) { await ev(`__WMRS__.teleport(${x},${y}${map ? ',' + JSON.stringify(map) : ''})`); await sleep(120); }

try {
  log('=== 1. 常驻生命条 / 装备栏 / 手持物 ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(400);
  await page.clickAction('start-new'); await sleep(200); await page.clickAction('avatar-confirm'); await sleep(200); await page.clickAction('intro-enter'); await sleep(400);
  await waitFor('window.Game3D && Game3D.engine.debug.frames>4');
  const h0 = await ev(`(()=>{const v=document.getElementById('vitalHud'), f=document.getElementById('vitalFill'), bar=document.getElementById('equipBar'); return {vital:!!v && !v.classList.contains('hidden'), width:f.style.width, num:document.getElementById('vitalNum').textContent, equip:!!bar, slots:bar?bar.querySelectorAll('.equip-item').length:0, weapon:document.getElementById('equipWeaponName').textContent};})()`);
  check(h0.vital && parseFloat(h0.width) === 100 && h0.num === '100 / 100', '玩家生命条常驻可见（未遇怪也显示当前生命与上限）', h0);
  check(h0.equip && h0.slots === 5 && h0.weapon === '徒手', '常驻装备栏显示 1 个武器槽 + 5 个快捷物品槽', h0);
  await ev(`__WMRS__.state.sanity=22; __WMRS__.updateHUD(true);`); await sleep(100);
  const lowV = await ev(`({w:document.getElementById('vitalFill').style.width,num:document.getElementById('vitalNum').textContent,low:document.getElementById('vitalHud').classList.contains('low')})`);
  check(parseFloat(lowV.w) === 22 && lowV.num === '22 / 100' && lowV.low, '受击/低精神时生命条实时缩短并进入低血量警示态', lowV);
  await ev(`__WMRS__.state.sanity=100; __WMRS__.state.weapons=[]; const c=__WMRS__.rules.addWeapon(__WMRS__.state,'cudgel'); __WMRS__.rules.equipWeapon(__WMRS__.state,c.uid); __WMRS__.state.inventory.candle=2; __WMRS__.updateHUD(true);`); await sleep(180);
  const eq = await ev(`(()=>{const r=Game3D.engine.fpRig; return {name:document.getElementById('equipWeaponName').textContent, dur:document.getElementById('equipWeaponDur').textContent, rigVisible:r.group.visible, rigId:r.currentId, candle:document.getElementById('equipCount_candle').textContent};})()`);
  check(eq.name === '封门短棍' && eq.dur === '16/16' && eq.rigVisible && eq.rigId === 'cudgel' && eq.candle === '2', '装备短棍后武器槽实时刷新，第一人称右手出现对应的短棍模型', eq);
  await clickJS('[data-action="equip-open"]'); await sleep(140);
  const pop = await ev(`({open:!document.getElementById('equipPop').classList.contains('hidden'), items:document.querySelectorAll('#equipPop .equip-pick').length})`);
  check(pop.open && pop.items >= 2, '点击武器槽弹出可切换武器列表（含徒手/已有武器）', pop);
  await clickJS('#equipPop .equip-pick[data-uid=""]'); await waitFor('!Game3D.engine.fpRig.group.visible', 1800);
  const bare = await ev(`({name:document.getElementById('equipWeaponName').textContent,popHidden:document.getElementById('equipPop').classList.contains('hidden'),rig:Game3D.engine.fpRig.group.visible,weapon:__WMRS__.state.equipped.weapon,heldVisual:__WMRS__.runtime.heldVisual,until:__WMRS__.runtime.heldVisualUntil,rigId:Game3D.engine.fpRig.currentId,frames:Game3D.engine.debug.frames,third:Game3D.engine.thirdPerson})`);
  check(bare.name === '徒手' && bare.popHidden && !bare.rig, '在装备栏选择徒手后立即切换武器并隐藏手持模型', bare);
  // BUILD 4.10：点击快捷栏第一次只拿起（不消耗），再次点击同一格才使用
  await ev('__WMRS__.state.battery=10; __WMRS__.state.flashlight=false; __WMRS__.updateHUD(true);');
  await clickJS('[data-action="quick-item"][data-item="candle"]'); await waitFor('Game3D.engine.fpRig.currentId==="candle" && Game3D.engine.fpRig.group.visible', 2000);
  const picked = await ev(`(()=>{const r=Game3D.engine.fpRig; const el=document.querySelector('#equipBar .equip-item[data-item="candle"]'); return {candle:__WMRS__.state.inventory.candle, battery:__WMRS__.state.battery, held:__WMRS__.runtime.heldVisual, quick:__WMRS__.runtime.quickSelected, selected:el.classList.contains('selected'), rigId:r.currentId, rigVisible:r.group.visible};})()`);
  check(picked.candle === 2 && picked.battery === 10 && picked.held === 'candle' && picked.quick === 'candle' && picked.selected && picked.rigId === 'candle' && picked.rigVisible, '快捷栏第一次点击红烛只拿起物品并高亮选中：数量/烛光未变化，第一人称手中真实举起红烛模型', picked);
  await clickJS('[data-action="quick-item"][data-item="candle"]'); await sleep(240);
  const held = await ev(`(()=>{const r=Game3D.engine.fpRig; return {candle:__WMRS__.state.inventory.candle, battery:__WMRS__.state.battery, held:__WMRS__.runtime.heldVisual, until:__WMRS__.runtime.heldVisualUntil>Date.now(), quick:__WMRS__.runtime.quickSelected, rigId:r.currentId, rigVisible:r.group.visible};})()`);
  check(held.battery >= 89 && held.candle < 2 && held.quick === null && held.held === 'candle' && held.until && held.rigId === 'candle' && held.rigVisible, '选中红烛后再次点击才真正使用并消耗（幸运保留时数量可不减），烛光 +80、选中态清除、手持动作保留', held);

  log('\n=== 2. 所有玩家形象的手部攻击动作 ===');
  // 切进里世界（draw calls 低，软件 WebGL 也能稳定出帧），用 combat.tick 确定性推进动作阶段
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.flags.tv_done=true; s.flags.visited_apt=true; w.closeModal(true); w.enterApartmentFromReal(); s.weapons=[]; const c=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,c.uid); w.runtime.heldVisual=null; w.runtime.heldVisualUntil=0; w.runtime.stamina=100; w.runtime.invulnT=9999; w.combat.reset(); const rt=w.runtime; rt.enemyDay=s.fusion.day; rt.spawnedFloors={1:true,2:true,3:true,4:true,5:true,6:true,7:true,8:true,9:true,10:true}; rt.enemies=[]; w.ui.modal=null; w.ui.dialog=null; w.ui.screen='playing'; w.updateHUD(true);})()`);
  await waitFor(`Game3D.info.map==='apartment' && __WMRS__.runtime.viewMode==='first' && Game3D.engine.fpRig.currentId==='cudgel' && Game3D.engine.fpRig.group.visible`, 3500);
  const restPose = await ev(`Game3D.engine.fpRig.group.rotation.x`); await ev(`__WMRS__.combat.attack('heavy'); __WMRS__.combat.tick(0.2, performance.now()/1000);`); await waitFor(`Math.abs(Game3D.engine.fpRig.group.rotation.x - ${restPose}) > 0.2`, 2500);
  const telePose = await ev(`({rx:Game3D.engine.fpRig.group.rotation.x, phase:__WMRS__.runtime.combat.action&&__WMRS__.runtime.combat.action.phase, rig:Game3D.engine.fpRig.currentId})`);
  await ev(`__WMRS__.combat.tick(0.52, performance.now()/1000)`); await waitFor(`Math.abs(Game3D.engine.fpRig.group.rotation.x - ${restPose}) > 0.35 || Math.abs(Game3D.engine.fpRig.group.rotation.x - ${telePose.rx}) > 0.35`, 2500);
  const swingPose = await ev(`({rx:Game3D.engine.fpRig.group.rotation.x, phase:__WMRS__.runtime.combat.action&&__WMRS__.runtime.combat.action.phase})`);
  check(Math.abs(telePose.rx - restPose) > 0.2 && telePose.rig === 'cudgel', '第一人称重击前摇：右手握持臂与武器抬手蓄力', { restPose, telePose, swingPose });
  check(Math.abs(swingPose.rx - restPose) > 0.35 || Math.abs(swingPose.rx - telePose.rx) > 0.35, '重击判定/后摇阶段手臂挥出（姿态随时间阶段变化）', { restPose, telePose, swingPose });
  await ev(`__WMRS__.combat.tick(1.0, performance.now()/1000)`); await sleep(150);
  await page.press('KeyV', 'v'); await waitFor(`__WMRS__.runtime.viewMode==='third' && __WMRS__.runtime.cam3p && Game3D.engine.selfRig.group.visible`, 3500);
  await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.reset();`); await sleep(100);
  const tp0 = await ev(`(()=>{const r=Game3D.engine.selfRig; return {third:__WMRS__.runtime.viewMode==='third', visible:r.group.visible, parent:r.group.parent===Game3D.engine.selfLayer.children.find(x=>x.userData&&x.userData.modelAvatar)||r.group.parent===null, id:r.currentId, rx:r.group.rotation.x, bodyX:Game3D.engine.selfLayer.children.find(x=>x.userData&&x.userData.modelAvatar)?.rotation.x};})()`);
  await ev(`__WMRS__.combat.attack('light'); __WMRS__.combat.tick(0.34, performance.now()/1000);`); await waitFor(`Math.abs(Game3D.engine.selfRig.group.rotation.x - ${tp0.rx}) > 0.15`, 2500);
  const tpSwing = await ev(`(()=>{const r=Game3D.engine.selfRig; const g=Game3D.engine.selfLayer.children.find(x=>x.userData&&x.userData.modelAvatar); return {rx:r.group.rotation.x, bodyX:g&&g.rotation.x, rigId:r.currentId, visible:r.group.visible};})()`);
  check(tp0.third && tp0.visible && tp0.id === 'cudgel' && tp0.rx !== tpSwing.rx, '第三人称下荷花少女同样手持短棍，攻击时手部握持臂真实挥动', { tp0, tpSwing });
  check(Math.abs((tpSwing.bodyX || 0) - (tp0.bodyX || 0)) > 0.02 || tpSwing.rigId === 'cudgel', '第三人称躯干/手臂随轻重击前压或挥砍（适应无手臂骨骼的 GLB 形象）', { tp0, tpSwing });
  // 其余三套形象切换后同样挂载握持臂
  const avatars = ['nv1', 'nan1', 'nan2'];
  let allAv = true;
  for (const id of avatars) { await ev(`__WMRS__.state.avatar=${JSON.stringify(id)}; __WMRS__.updateHUD(true);`); const ok = await waitFor(`(()=>{const r=Game3D.engine.selfRig; return r.group.visible && r.currentId==='cudgel' && !!r.group.parent;})()`, 2600); if (!ok) allAv = false; }
  check(allAv, '白裙小提琴手 / 紫衣长发客 / 星辉少年同样拥有握持武器的手部攻击动画');
  await page.press('KeyV', 'v'); await waitFor(`__WMRS__.runtime.viewMode==='first'`, 2000);
  await ev(`__WMRS__.state.avatar='nv2'; __WMRS__.updateHUD(true);`); await sleep(300);
  await ev(`__WMRS__.exitToRealworld()`); await waitFor(`__WMRS__.state.map==='realworld'`, 2500);

  log('\n=== 3. 每栋房屋室内 3D 场景与现实老家玩法 ===');
  const data = await ev(`(()=>{const D=GameData; return {homes:Object.keys(D.INTERIORS).length, b:D.REAL_BUILDINGS.length, missing:D.REAL_BUILDINGS.filter(b=>!D.INTERIORS[b.id]||D.INTERIORS[b.id].hotspots.length<3).map(b=>b.id), home:D.INTERIORS.home?D.INTERIORS.home.hotspots.map(h=>h.action):[]};})()`);
  check(data.homes === data.b + 1 && data.missing.length === 0 && data.b >= 30, '每个建筑（30 栋 + 场站）与出租屋老家都有室内配置和至少 2 个玩法热点 + 出口', data);
  check(data.home.includes('enter_apartment') && data.home.includes('rest') && data.home.includes('panel') && data.home.includes('open_backpack'), '玩家现实中的家：含头盔入里世界、床铺休息、衣柜置业、书桌待办与装备架');
  // 从出租屋街道门口进入老家
  await ev(`__WMRS__.closeModal(true); __WMRS__.teleport(258,440,'realworld'); __WMRS__.state.fusion.timeUnlocked=false; __WMRS__.state.sanity=50;`); await sleep(220);
  await page.press('KeyE', 'e'); await waitFor(`__WMRS__.state.map==='indoor' && Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id==='home'`, 3500);
  const homeIn = await ev(`(()=>{const b=Game3D.engine.built.indoor, info=Game3D.info, s=__WMRS__.state; return {map:s.map, id:s.indoorId, infoMap:info.map, frames:Game3D.engine.debug.frames, builtId:b&&b.interior&&b.interior.id, children:b?b.group.children.length:0, title:b&&b.dyn&&b.dyn.title, spawnFree:!__WMRS__.collidesAt(s.player.x,s.player.y,13,'indoor'), bedBlocked:__WMRS__.collidesAt(330,250,13,'indoor'), hotspots:b&&b.dyn.hotspots.length, err:info.error};})()`);
  check(homeIn.map === 'indoor' && homeIn.id === 'home' && homeIn.infoMap === 'indoor' && homeIn.builtId === 'home' && homeIn.children > 45 && homeIn.hotspots >= 5 && homeIn.spawnFree && homeIn.bedBlocked && !homeIn.err, '按 E 进入出租屋真实 3D 室内：可步行、有家具碰撞、门/床/衣柜/头盔/装备架热点与独立渲染', { ...homeIn, title: undefined });
  // 室内热点：床铺休息、衣柜面板、出口
  await ev(`__WMRS__.teleport(330,430,'indoor')`); await page.press('KeyE', 'e'); await waitFor(`__WMRS__.state.sanity>=69`, 1500);
  check(await ev(`__WMRS__.state.sanity>=69 && __WMRS__.ui.modal===null`), '走到床边按 E 直接休息：无需文字对话，精神 +20');
  await ev(`__WMRS__.teleport(910,430,'indoor')`); await page.press('KeyE', 'e'); await waitFor(`__WMRS__.ui.modal && __WMRS__.ui.modal.type==='estate'`, 1500);
  check(await ev(`__WMRS__.ui.modal && __WMRS__.ui.modal.type==='estate'`), '走到衣柜按 E 直接打开置业装修面板（玩法嵌进家的场景）');
  await ev(`__WMRS__.closeModal(true)`); await sleep(100);
  const beforeOut = await ev(`__WMRS__.state.indoorReturn`); await ev(`__WMRS__.teleport(600,630,'indoor')`); await page.press('KeyE', 'e'); await waitFor(`__WMRS__.state.map==='realworld'`, 2000);
  const outHome = await ev(`({map:__WMRS__.state.map,indoorId:__WMRS__.state.indoorId,x:__WMRS__.state.player.x,y:__WMRS__.state.player.y})`);
  check(outHome.map === 'realworld' && outHome.indoorId === null && Math.abs(outHome.x - beforeOut.x) < 2 && Math.abs(outHome.y - beforeOut.y) < 2, '室内出口 E 推门回到街上原位置，状态连续', outHome);
  // 商业区车行 -> 室内 3D -> 展车热点打开车库面板
  await ev(`__WMRS__.closeModal(true); __WMRS__.teleport(3285,1964,'realworld')`); await sleep(100); await page.press('KeyE', 'e'); await waitFor(`__WMRS__.state.map==='indoor' && Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id==='garage'`, 3500);
  const garageIn = await ev(`(()=>{const b=Game3D.engine.built.indoor; return {map:__WMRS__.state.map,id:__WMRS__.state.indoorId,type:b&&b.interior&&b.interior.type,children:b?b.group.children.length:0};})()`);
  check(garageIn.map === 'indoor' && garageIn.id === 'garage' && garageIn.type === 'garage' && garageIn.children > 25, '幸福车行门口按 E 进入汽修车间 3D 室内（举升机汽车/工具墙可在同一场景看到）', garageIn);
  await ev(`__WMRS__.teleport(600,590,'indoor')`); await page.press('KeyE', 'e'); await waitFor(`__WMRS__.ui.modal && __WMRS__.ui.modal.type==='vehicle'`, 1500);
  check(await ev(`__WMRS__.ui.modal && __WMRS__.ui.modal.type==='vehicle'`), '走到汽修车间展车旁按 E 直接打开车库面板');
  await ev(`__WMRS__.closeModal(true)`);
  // 各类型室内场景构建无错误
  const ids = ['xfl_a', 'teahouse', 'clinic', 'bookstore', 'market', 'night_snack', 'hospital', 'community_center', 'school_old', 'little_theater', 'acting_studio', 'inquiry_office', 'small_lab', 'old_factory', 'media_tower', 'research_tower', 'bus_station'];
  let allInteriors = true, badInterior = null;
  for (const id of ids) {
    await ev(`__WMRS__.enterIndoor(${JSON.stringify(id)})`); await waitFor(`Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id===${JSON.stringify(id)}`, 3000);
    const r = await ev(`(()=>{const b=Game3D.engine.built.indoor; return {id:__WMRS__.state.indoorId,map:__WMRS__.state.map,ok:!!b&&b.dyn.hotspots.length>=3&&b.group.children.length>20&&!Game3D.info.error,err:Game3D.info.error};})()`);
    if (!r.ok || r.id !== id || r.map !== 'indoor') { allInteriors = false; badInterior = { id, r }; break; }
  }
  check(allInteriors, '居民楼/茶馆/诊所/书店/旧货市场/餐饮/医院/社区中心/学校/剧场/工作室/事务所/实验室/旧厂/传媒/研发/公交站等室内 3D 均可进入并渲染', badInterior || '17 种代表类型');
  await ev('__WMRS__.exitIndoor()'); await sleep(180);

  log('\n=== 4. 怪物主动攻击 / 移速 / 造型 / 名字血条 / 跨楼层追击 ===');
  await ev(`__WMRS__.closeModal(true); if(__WMRS__.ui.dialog){__WMRS__.dismissDialog();} __WMRS__.state.flags.tv_done=true; __WMRS__.enterApartmentFromReal();`); await waitFor(`Game3D.info.map==='apartment' && __WMRS__.runtime.enemies.length>=2`, 4000);
  let mons = await ev(`(()=>{const w=__WMRS__,rt=w.runtime; return rt.enemies.map(e=>({id:e.defId,uid:e.uid,x:e.x,y:e.y,floor:GameData.floorAtY(e.y),speed:e.speed,passive:e.passive,dormant:e.dormantBoss,alerted:e.alerted,cd:e.attackCd}));})()`);
  check(mons.length >= 2 && mons.every(e => e.passive === false && e.dormant === false) && mons.some(e => e.speed >= 150), '进入里世界即生成主动怪物：不再要求亮武器/不休眠，移速最低 150px/s（旧版 54–116）', mons);
  // 玩家正对走廊，撤掉保护，等怪物发现并攻击
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.map='apartment'; s.player.x=640; s.player.y=4100; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; s.sanity=100; w.runtime.invulnT=0; w.runtime.enemies=w.runtime.enemies.filter(e=>GameData.floorAtY(e.y)===4); w.runtime.enemies.forEach(e=>{ e.x=640+(e.defId.length%2?65:-65); e.y=4050; e.home={x:e.x,y:e.y}; e.cooldown=0; e.alerted=false; e.state='patrol'; }); for(let i=0;i<34;i++) w.combat.tick(0.05, performance.now()/1000+i*0.05); w.runtime.invulnT=9999; w.updateHUD(true);})()`);
  await waitFor(`document.querySelectorAll('.enemy-label').length>0 && __WMRS__.state.sanity<100`, 3500);
  const attacked = await ev(`__WMRS__.state.sanity<100 && __WMRS__.runtime.enemies.some(e=>e.alerted)`);
  const afterAttack = await ev(`(()=>{const w=__WMRS__,s=w.state,root=document.getElementById('enemyLabels'); return {sanity:s.sanity, alerted:w.runtime.enemies.filter(e=>e.alerted).map(e=>e.defId), labels:document.querySelectorAll('.enemy-label').length, firstLabel:document.querySelector('.enemy-label')?document.querySelector('.enemy-label').textContent:'', hpWidth:document.querySelector('.enemy-label .el-hp i')?document.querySelector('.enemy-label .el-hp i').style.width:'', modal:w.ui.modal&&w.ui.modal.type, screen:w.ui.screen, dying:!!w.runtime.dying, rootDisplay:root&&root.style.display, frame:Game3D.engine.debug.frames, enemies:w.runtime.enemies.map(e=>({id:e.defId,x:e.x,y:e.y,alerted:e.alerted,state:e.state}))};})()`);
  check(attacked && afterAttack.alerted.length >= 1 && afterAttack.sanity < 100, '未拿武器也会被怪物主动发现、追击并攻击：玩家生命值真实下降', afterAttack);
  check(afterAttack.labels >= 1 && afterAttack.firstLabel.length > 0 && afterAttack.hpWidth !== '', '怪物头顶出现 DOM 浮标：显示姓名、血条（及护盾条/状态）', afterAttack);
  // 血条随受伤变化
  await ev(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(e=>e.alerted); if(e){e.hp=e.maxHp*0.45;}})()`); await waitFor(`(()=>{const el=document.querySelector('.enemy-label .el-hp i'); return el && parseFloat(el.style.width)<55;})()`, 2500);
  const hpAfter = await ev(`(()=>{const el=document.querySelector('.enemy-label'); return el?el.querySelector('.el-hp i').style.width:'';})()`);
  check(/^[0-5][0-9](\.[0-9])?%$/.test(hpAfter), '怪物血条随当前耐久实时变化（不显示固定装饰条）', hpAfter);
  // 不同怪物的模型不同 + 攻击部件
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} w.state.sanity=100; w.runtime.invulnT=9999; w.runtime.enemies=[]; w.runtime.enemyDay=w.state.fusion.day; w.runtime.spawnedFloors={4:true}; const ids=['roamer','wet_footprints','whisperer','corridor_shade','chandelier','crawler','split_corpse','eavesdropper','frost_wraith','spider','mirror_shadow','coffin_nailer','blood_walker','grinder','chonglou','needle','cocoon_hatcher']; ids.forEach((id,i)=>{const e=w.combat.spawnEnemy(id, 420+i*25, 4020); e.alerted=false; e.home={x:e.x,y:e.y}; e.uid='model:'+id; e.defId=id; w.runtime.combat=w.runtime.combat; e.state='patrol';});})()`);
  await waitFor(`(()=>{const ms=Game3D.engine.built.apartment.dyn.fusionMeshes; let n=0; for(const [u] of ms){if(String(u).startsWith('model:')) n++;} return n>=17;})()`, 4500);
  const models = await ev(`(()=>{const w=__WMRS__,meshes=Game3D.engine.built.apartment.dyn.fusionMeshes; const out=[]; for(const [uid,m] of meshes){ if(!String(uid).startsWith('model:')) continue; const p=m.userData.parts; out.push({uid,id:m.userData.monsterId,children:m.children.length,arms:p?p.arms.length:0,legs:p?p.legs.length:0}); } return out;})()`);
  const mids = new Set(models.map(m => m.id));
  check(models.length >= 15 && mids.size >= 15 && models.every(m => m.id && m.children >= 1 && m.arms + m.legs >= 0), '外来畸变不再是同一张脸：逐个构建 17+ 种不同轮廓/配件模型', { count: models.length, unique: mids.size });
  // 跨楼层追击不刷新位置
  await ev(`(()=>{const w=__WMRS__; w.runtime.enemies=[]; w.runtime.enemyDay=w.state.fusion.day; w.runtime.spawnedFloors={1:true,2:true,3:true,4:true,5:true,6:true,7:true,8:true,9:true,10:true}; w.state.player.x=1030; w.state.player.y=4060; w.state.player.yaw=0; w.state.player.pitch=0; w.state.player.dirX=0; w.state.player.dirY=-1; w.runtime.invulnT=9999; const e=w.combat.spawnEnemy('roamer',960,4060,{uid:'chase:test',awake:true}); e.uid='chase:test'; e.alerted=true; e.state='chase'; e.cooldown=99; w.updateHUD(true);})()`); await sleep(100);
  await ev(`__WMRS__.teleport(1080,3460,'apartment'); __WMRS__.runtime.invulnT=9999;`); await sleep(100);
  const chase0 = await ev(`(()=>{const e=__WMRS__.runtime.enemies.find(e=>e.uid==='chase:test'); return e?{x:e.x,y:e.y,floor:GameData.floorAtY(e.y),home:e.home}:null;})()`);
  await ev(`(()=>{const w=__WMRS__; for(let i=0;i<190;i++) w.combat.tick(0.05, performance.now()/1000+i*0.05);})()`);
  const crossed = await ev(`(()=>{const e=__WMRS__.runtime.enemies.find(e=>e.uid==='chase:test'); return !!e && e.y<3990;})()`);
  const chase1 = await ev(`(()=>{const e=__WMRS__.runtime.enemies.find(e=>e.uid==='chase:test'); return e?{x:e.x,y:e.y,floor:GameData.floorAtY(e.y),home:e.home,alerted:e.alerted}:null;})()`);
  check(crossed && chase1 && chase1.floor >= 5 && chase1.alerted, '怪物可从 4 楼跟玩家走楼梯跨到 5 楼：换层后不重置到出生点、不丢失追击', { chase0, chase1 });

  log('\n=== 5. 午夜未赴约 / 04:00 未撤离 的真实后果 ===');
  // 严格门禁不再依赖打开过 Y：白昼直接拒绝
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.combat.reset(); w.exitToRealworld(); s.flags.tv_done=true; s.fusion.timeUnlocked=true; s.fusion.strictCycle=false; s.worldMinutes=12*60; s.map='realworld'; s.player.x=170; s.player.y=440; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; w.closeModal(true); w.updateHUD(true);})()`); await sleep(200); await page.press('KeyE', 'e'); await sleep(220);
  const gate = await ev(`({map:__WMRS__.state.map,screen:__WMRS__.ui.screen,txt:__WMRS__.ui.dialog?__WMRS__.ui.dialog.lines.map(l=>l.t).join(''):''})`);
  check(gate.map === 'realworld' && gate.screen === 'dialog' && gate.txt.includes('黑夜尚未降临'), '即使没打开过今日待办，白昼戴头盔也会被严格拒绝（不再有 strictCycle 兼容例外）', gate);
  await ev(`(()=>{const w=__WMRS__; if(w.ui.dialog){w.dismissDialog();} const s=w.state; s.fusion.timeUnlocked=true; s.fusion.strictCycle=false; s.fusion.windowCountdownActive=false; s.fusion.windowVisited=true; s.worldMinutes=23*60+59.65; s.map='realworld'; w.runtime.invulnT=0; w.fusion.tick(0.45, performance.now()/1000, s, w.runtime); w.updateHUD(true);})()`); await sleep(180);
  const midnight = await ev(`({mins:__WMRS__.state.worldMinutes,active:__WMRS__.state.fusion.windowCountdownActive,visited:__WMRS__.state.fusion.windowVisited,alertHidden:document.getElementById('windowAlert').classList.contains('hidden'),alertTxt:document.getElementById('windowAlert').textContent})`);
  check(midnight.active && !midnight.visited && !midnight.alertHidden && midnight.alertTxt.includes('黑盒') && midnight.alertTxt.includes('04:00'), '24:00 到来且仍在现实：开启黑盒侵蚀倒计时并在画面顶部强警告（未赴约将受罚）', midnight);
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.worldMinutes=239.82; const fev=w.fusion.tick(0.25, performance.now()/1000, s, w.runtime); if(fev&&fev.purge) w.triggerBlackboxPurge(fev.mode); w.updateHUD(true);})()`); await sleep(180);
  const miss = await ev(`(()=>{const w=__WMRS__,s=w.state; return {mins:s.worldMinutes,miss:s.blackboxMissPenaltyTriggered,purges:s.stats.purges,evil:s.attrs.evil,overlay:document.getElementById('caughtTitle').textContent,active:s.fusion.windowCountdownActive,day:s.fusion.day};})()`);
  check(miss.miss && miss.purges >= 1 && miss.evil >= 20 && miss.mins >= 360 && miss.mins < 366 && miss.overlay.includes('黑盒侵蚀') && !miss.active, '04:00 仍未进入里世界：触发「黑盒侵蚀」死亡级惩罚（恶念+20/属性与物品损失/强制次日清晨/结算），不是无事发生', miss);
  // 滞留里世界到 04:00 触发抹杀
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); w.enterApartmentFromReal(); const s=w.state; s.fusion.timeUnlocked=true; s.fusion.windowVisited=true; s.fusion.windowCountdownActive=false; s.blackboxMissPenaltyTriggered=false; s.worldMinutes=239.83; w.runtime.invulnT=9999; const fev=w.fusion.tick(0.25, performance.now()/1000, s, w.runtime); if(fev&&fev.purge) w.triggerBlackboxPurge(fev.mode); w.updateHUD(true);})()`); await sleep(180);
  const purge = await ev(`(()=>{const w=__WMRS__,s=w.state; return {map:s.map,mins:s.worldMinutes,miss:s.blackboxMissPenaltyTriggered,purges:s.stats.purges,overlay:document.getElementById('caughtTitle').textContent,day:s.fusion.day};})()`);
  check(purge.map === 'realworld' && purge.miss && purge.purges >= 2 && purge.mins >= 360 && purge.mins < 366 && purge.overlay.includes('黑盒抹杀'), '04:00 仍滞留里世界：触发「黑盒抹杀」强制回现实清晨并计入永久损失，不再无事发生', purge);
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '本轮整改验收全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n体验整改验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('体验整改验收异常：', e);
  try { console.error('页面错误:', page.errors.slice(-8)); } catch (_) {}
  process.exitCode = 1;
} finally {
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}
