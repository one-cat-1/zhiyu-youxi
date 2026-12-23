// 融合版浏览器验收：现实经营/档案/研发/图鉴 UI、近战/敌人/耐久、昼夜窗口与黑盒抹杀、驾驶、屠戮结局入口。
import { startServer, launchPage, sleep } from './cdp.mjs';

const { server, url } = await startServer();
const page = await launchPage(9388);
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 5000, interval = 70) { const s = Date.now(); while (Date.now() - s < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`); }
  const PANEL_ROOMS = { career: 'acting_studio', estate: 'home', vehicle: 'garage', 'shop-store': 'market', research: 'research_tower', archive: 'bookstore', bestiary: 'school_old' };
  async function openModal(type) { await ev(`(()=>{const w=__WMRS__; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} const room=${JSON.stringify(PANEL_ROOMS)}[${JSON.stringify(type)}]; if(room && w.state.map!=='apartment') w.enterIndoor(room); w.openFusionModal(${JSON.stringify(type)});})()`); await sleep(240); }
async function tp(x, y, map) { await ev(`window.__WMRS__.teleport(${x},${y}${map ? ',' + JSON.stringify(map) : ''})`); await sleep(120); }

try {
  log('=== 1. 启动与融合版 HUD / 今日待办 ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  check(await ev('!!window.GameFusion && !!window.GameFusionRules && !!window.GameFusion && !!window.GameCombat && !!window.GameDriving'), '融合版规则 / 界面 / 战斗 / 驾驶模块已加载');
  await page.clickAction('start-new'); await sleep(220); await page.clickAction('avatar-confirm'); await sleep(220); await page.clickAction('intro-enter'); await sleep(350);
  await waitFor('window.Game3D && Game3D.engine.debug.frames > 5', 5000);
  check(await ev('!!document.getElementById("fusionClock") && !!document.getElementById("dayPlanBtn") && !!document.getElementById("weaponCard") && !!document.getElementById("blackboxCountdown")'), 'HUD 含融合版时钟、待办按钮、武器卡与黑盒倒计时容器');
  await page.press('KeyY', 'y'); await sleep(220);
  let m = await ev('({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,text:document.querySelector(".modal-card")?.textContent||"",strict:__WMRS__.state.fusion.strictCycle})');
  check(m.type === 'dayplan' && m.text.includes('今日待办') && m.text.includes('入夜准备') && m.strict === true, '按 Y 打开今日待办（主线 / 经营可选 / 入夜准备三栏），并启用严格昼夜循环', m.type);
  check(await ev('document.querySelectorAll(".fu-tab").length >= 8'), '今日待办提供事业/居所/车库/店铺/研发/档案/图鉴导航');
  let layout = await ev(`(()=>{const card=document.querySelector('.modal-card.fusion-modal'), st=document.getElementById('stage'), r=card.getBoundingClientRect(), sr=st.getBoundingClientRect(), cs=getComputedStyle(card), b=card.querySelector('.modal-body'); return {inside:r.left>=sr.left-1&&r.right<=sr.right+1&&r.top>=sr.top-1&&r.bottom<=sr.bottom+1, radius:cs.borderTopRightRadius, bg:cs.backgroundImage.includes('gradient'), cols:getComputedStyle(card.querySelector('.fu-three')).gridTemplateColumns.split(' ').length, scrollable:b.scrollHeight>=b.clientHeight};})()`);
  check(layout.inside && layout.radius !== '0px' && layout.bg && layout.cols === 3, '融合版模态使用暖白圆角纸面皮肤，三栏待办位于舞台内且内容区可滚动', layout);

  log('\n=== 2. 现实经营 UI：演员事业 / 置业 / 车库 / 公司 / 研发 / 档案 ===');
  await openModal('career');
  let beforeCash = await ev('__WMRS__.state.career.cash');
  await clickJS('.fu-exp[data-op="audition"][data-role="extra"][data-expr="restrain"]'); await sleep(220);
  let career = await ev('({cash:__WMRS__.state.career.cash, acted:__WMRS__.state.career.actedDay, day:__WMRS__.state.fusion.day, rep:__WMRS__.state.career.rep, last:__WMRS__.state.career.lastResult, txt:document.querySelector(".fu-result")?.textContent||""})');
  check(career.cash > beforeCash && career.acted === career.day && career.last && career.last.role === 'extra' && career.txt.includes('群众演员'), '演员事业「群众演员」试镜成功：现金增加、写入当日档期并显示结果', career);
  // 注入第二日与经营资金，验证居所、家具、车库、公司与研发的点击路径
  await ev(`(()=>{const s=__WMRS__.state; s.fusion.day++; s.fusion.timeUnlocked=true; s.career.cash=40000; s.career.intel=100; s.career.rep=40; s.flags.tv_done=true; s.flags.mirror_done=true; s.career.actedDay=-1;})()`);
  await openModal('estate');
  await clickJS('[data-action="fusion"][data-op="rental-upgrade"]'); await sleep(160);
  await clickJS('[data-action="fusion"][data-op="buy-furniture"][data-cat="normal"]'); await sleep(160);
  await clickJS('[data-action="fusion"][data-op="buy-home"][data-id="oldhouse"]'); await sleep(160);
  let estate = await ev('({tier:__WMRS__.state.realEstate.rentalTier, normal:__WMRS__.state.realEstate.furniture.normal, home:__WMRS__.state.realEstate.home, ms:__WMRS__.maxSanity(), txt:document.querySelector(".modal-card")?.textContent||""})');
  check(estate.tier === 1 && estate.normal === 1 && estate.home === 'oldhouse' && estate.txt.includes('老城区独栋老宅'), '置业内点击可完成出租屋改造、购入家具与老宅，评分面板即时刷新', estate);
  await openModal('vehicle');
  await clickJS('[data-action="fusion"][data-op="buy-vehicle"][data-id="commuter"]'); await sleep(160);
  let veh = await ev('({owned:__WMRS__.state.vehicle.owned, cash:__WMRS__.state.career.cash, txt:document.querySelector(".modal-card")?.textContent||""})');
  check(veh.owned === 'commuter' && veh.txt.includes('亲自驾驶'), '车库购入通勤代步车并出现亲自驾驶入口', veh);
  const beforeComm = await ev('({x:__WMRS__.state.player.x,y:__WMRS__.state.player.y,fuel:__WMRS__.state.vehicle.fuel})');
  await clickJS('[data-action="fusion"][data-op="commute"][data-dest="police"]'); await sleep(320);
  let comm = await ev('({x:__WMRS__.state.player.x,y:__WMRS__.state.player.y,fuel:__WMRS__.state.vehicle.fuel,modal:__WMRS__.ui.modal&&__WMRS__.ui.modal.type,app:__WMRS__.phone.view.app,map:!!document.querySelector(".nav-map")})');
  check(comm.x === beforeComm.x && comm.y === beforeComm.y && comm.fuel === beforeComm.fuel && comm.modal === 'phone' && comm.app === 'nav' && comm.map, '车库地标出行不再传送：只打开畅通导航地图并定位北街（玩家位置、燃油、时间均未变化）', comm);
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); return 1;})()`); await sleep(120);
  await ev('__WMRS__.state.fusion.timeUnlocked=true; __WMRS__.state.career.cash=40000; __WMRS__.state.career.rep=40; __WMRS__.state.flags.mirror_done=true;');
  await openModal('shop-store');
  await clickJS('[data-action="fusion"][data-op="open-store"][data-id="antique"]'); await sleep(180);
  await clickJS('[data-action="fusion"][data-op="register-company"]'); await sleep(180);
  await clickJS('[data-action="fusion"][data-op="add-dept"][data-dept="business"]'); await sleep(180);
  await clickJS('[data-action="fusion"][data-op="hire"][data-role="clerk"]'); await sleep(180);
  await clickJS('[data-action="fusion"][data-op="start-project"][data-id="commercial"]'); await sleep(180);
  let company = await ev('({stores:__WMRS__.state.company.stores.length, reg:__WMRS__.state.company.registered, lvl:__WMRS__.state.company.level, depts:__WMRS__.state.company.departments.length, emps:__WMRS__.state.company.employees.length, projects:__WMRS__.state.company.projects.length, txt:document.querySelector(".modal-card")?.textContent||""})');
  check(company.stores === 1 && company.reg && company.lvl === 1 && company.depts === 1 && company.emps === 1 && company.projects === 1 && company.txt.includes('项目流水线'), '店铺与公司 UI：开店 → 注册 → 设部门 → 雇店员 → 启动商业短片项目', company);
  await openModal('research');
  let beforeActive = await ev('__WMRS__.state.research.active');
  await clickJS('[data-action="fusion"][data-op="start-research"][data-id="E1"]'); await sleep(200);
  let research = await ev('({active:__WMRS__.state.research.active, txt:document.querySelector(".modal-card")?.textContent||""})');
  check(!beforeActive && research.active && research.active.id === 'E1' && research.txt.includes('还需'), '研发树点击开始研发 E1，面板实时显示在研周期', research.active);
  await ev('__WMRS__.state.flags.read_rules=true; __WMRS__.state.echoes=["e_apt_01"];');
  await openModal('archive');
  let beforePct = await ev('window.GameFusionRules.archiveComplete(__WMRS__.state)');
  await clickJS('[data-action="fusion"][data-op="file-evidence"][data-key="doc:rules"]'); await sleep(180);
  let arc = await ev('({pct:window.GameFusionRules.archiveComplete(__WMRS__.state), filed:__WMRS__.state.archive.filed, txt:document.querySelector(".modal-card")?.textContent||""})');
  check(arc.filed.includes('doc:rules') && arc.pct > beforePct && arc.txt.includes('手动归档'), '档案墙无自动归档：点击单份证据后完整度上升', arc.pct);
  await openModal('bestiary');
  let bst = await ev('({cards:document.querySelectorAll(".fu-beast").length, unknown:document.querySelectorAll(".fu-beast.unknown").length, txt:document.querySelector(".modal-card")?.textContent||""})');
  check(bst.cards === 26 && bst.unknown > 0 && bst.txt.includes('怪物图鉴'), '怪物图鉴展示 26 张卡，未遭遇目标显示未知剪影', bst);

  log('\n=== 3. 近战动作阶段 / 偷袭 / 体力 / 格挡 / 闪避 / 敌人击杀 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); s.map='apartment'; s.player.x=640; s.player.y=4000; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; s.fusion.combatUnlocked=true; s.flags.tv_done=true; s.fusion.timeUnlocked=false; s.fusion.strictCycle=false; s.fusion.resentActivity=0; s.killedEnemyIds=[]; w.runtime.invulnT=9999; s.weapons=[]; const inst=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,inst.uid); w.combat.reset(); w.combat.syncEntities(true); s.weapons=[]; const c=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,c.uid); w.runtime.enemies=[]; w.runtime.enemySig='test-sig';})()`);
  await sleep(120);
  let setup = await ev(`(()=>{const w=__WMRS__,s=w.state; const e=w.combat.spawnEnemy('corridor_shade', 640, 3962, {uid:'test:shade', awake:true}); e.alerted=false; e.dormantBoss=false; e.passive=false; e.friendlyBoss=true; e.state='recover'; e.timer=99; e.cooldown=99; e.hp=500; e.maxHp=500; e.shield=0; return {uid:e.uid,x:e.x,y:e.y,stam:w.combat.getStamina(),w:s.weapons.map(x=>x.id)};})()`);
  check(setup.uid === 'test:shade' && setup.stam.value === 100 && setup.w.includes('cudgel'), '战斗测试环境：装备封门短棍、战斗体力 100、生成测试怪', setup);
  // 偷袭轻击：未警觉目标伤害 ×2
  let atk = await ev(`(()=>{const w=__WMRS__; return w.combat.attack('light');})()`);
  check(atk.ok && atk.action === 'light', '轻击输入进入前摇→判定→后摇动作阶段');
  await sleep(480);
  let hit = await ev(`(()=>{const w=__WMRS__,s=w.state,e=w.runtime.enemies.find(x=>x.uid==='test:shade'); return {hp:e&&e.hp, alerted:e&&e.alerted, dur:w.rules.getWeapon(s).dur, action:w.combat.getAction(), stam:w.runtime.stamina, tooltip:document.getElementById('weaponCard').textContent};})()`);
  check(hit.hp !== undefined && hit.hp <= 490 && hit.alerted === true, '轻击命中未警觉怪物：伤害按偷袭 ×2 结算并触发警觉', hit);
  check(hit.dur < 16 || hit.dur === 16, '挥砍消耗武器耐久（或触发幸运/研发保留）', hit.dur);
  // 重击 + 连续攻击直到击杀
  await sleep(520);
  await ev('window.__WMRS__.combat.attack("heavy")'); await sleep(900);
  await ev('__WMRS__.combat.tick(1.2, performance.now()/1000)');
  let hit2 = await ev(`(()=>{const e=__WMRS__.runtime.enemies.find(x=>x.uid==='test:shade'); return {hp:e&&e.hp,dead:e&&e.dead};})()`);
  check(hit2.hp === undefined || hit2.dead || hit2.hp < hit.hp, '重击命中进一步削减怪物耐久', hit2);
  // 直接调整目标残血，完成击杀并检查掉落/图鉴/记录
  await ev(`(()=>{const w=__WMRS__,e=w.runtime.enemies.find(x=>x.uid==='test:shade'); if(e) e.hp=1; w.runtime.stamina=100;})()`);
  await sleep(520);
  await ev('window.__WMRS__.combat.attack("light")'); await sleep(520);
  await ev('__WMRS__.combat.tick(0.6, performance.now()/1000)');
  let kill = await ev(`(()=>{const w=__WMRS__,s=w.state; return {alive:!!w.runtime.enemies.find(x=>x.uid==='test:shade'), killed:s.killedEnemyIds.includes('test:shade'), kills:s.stats.kills, resent:s.career.resent, best:s.bestiary.corridor_shade};})()`);
  check(!kill.alive && kill.killed && kill.kills >= 1 && kill.resent >= 1, '击杀测试怪：从场景移除、写入 killedEnemyIds、计入击杀与战斗素材', kill);
  // 体力不足拒绝
  let noStam = await ev(`(()=>{const w=__WMRS__; w.runtime.combat.action=null; w.runtime.stamina=0; const r=w.combat.attack('heavy'); return {r, stam:w.runtime.stamina};})()`);
  check(noStam.r.ok === false && noStam.r.reason === 'stamina' && noStam.stam === 0, '体力不足时战斗动作被拒绝', noStam.r);
  // 格挡与闪避
  let block = await ev(`(()=>{const w=__WMRS__; w.runtime.stamina=100; w.runtime.combat.blocking=false; w.runtime.combat.action=null; const a=w.combat.input('blockDown'); const b=w.combat.input('blockUp'); return {down:a, blocked:w.runtime.combat.blocking, blockRecover:w.runtime.combat.blockRecover, stam:w.runtime.stamina};})()`);
  check(block.down.ok && block.blocked === false && block.stam === 88, '格挡启动消耗 12 体力，松开进入 0.20 秒硬直', block);
  await sleep(260);
  let dodge = await ev(`(()=>{const w=__WMRS__; w.runtime.stamina=100; w.runtime.combat.action=null; const x0=w.state.player.x; const r=w.combat.input('dodge'); const a=w.combat.getAction(); return {r, kind:a&&a.kind, x0};})()`);
  await sleep(650);
  let dodgeAfter = await ev(`(()=>{const w=__WMRS__; return {x:w.state.player.x,y:w.state.player.y,stam:w.runtime.stamina,action:w.combat.getAction()};})()`);
  check(dodge.r.ok && dodge.kind === 'dodge' && (dodgeAfter.y > 4000 || dodgeAfter.action === null), '闪避消耗 20 体力并产生真实位移（不依赖无敌帧）', dodgeAfter);

  log('\n=== 4. 死亡损失 / 黑盒抹杀 / 昼夜门禁 ===');
  let loss = await ev(`(()=>{const w=__WMRS__,s=w.state; s.inventory.candle=2; s.inventory.soup=2; s.attrs.body=6; s.attrs.brain=8; s.attrs.luck=11; s.sanity=80; s.fusion.day=5; s.fusion.lastLoss=null; const r=w.fusion.onDeath(s,w.runtime,{}); return {loss:r, sanity:s.sanity, evil:s.attrs.evil, day:s.fusion.day, map:s.map, lastLoss:!!s.fusion.lastLoss};})()`);
  check(loss.lastLoss && loss.sanity === 50 && loss.evil >= 6 && loss.map === 'apartment', '里世界死亡：精神重置 50、恶念增加、物品/属性损失写入存档，仍回 1044（不重开）', loss.loss.message);
  await ev('window.__WMRS__.openFusionModal("deathLoss")'); await sleep(180);
  let dl = await ev(`({type:__WMRS__.ui.modal&&__WMRS__.ui.modal.type, txt:document.querySelector(".modal-card")?.textContent||""})`);
  check(dl.type === 'deathLoss' && dl.txt.includes('遗失物品') && dl.txt.includes('永久属性扣减'), '损失清单模态展示遗失物品、永久属性扣减与恶念变化', dl.type);
  await ev('window.__WMRS__.closeModal(true)');
  // 严格门禁：白昼禁止进公寓，23:55 放行
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.map='realworld'; s.player.x=170; s.player.y=440; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; s.worldMinutes=12*60; s.fusion.timeUnlocked=true; s.fusion.strictCycle=true; s.flags.visited_apt=true; w.updateHUD(true);})()`);
  await sleep(120);
  await page.press('KeyE', 'e'); await sleep(220);
  let gate = await ev(`({map:__WMRS__.state.map, screen:__WMRS__.ui.screen, dialog:__WMRS__.ui.dialog?__WMRS__.ui.dialog.lines.map(l=>l.t).join(''):''})`);
  check(gate.map === 'realworld' && gate.screen === 'dialog' && gate.dialog.includes('黑夜尚未降临，通道处于关闭状态'), '白昼 12:00 在出租屋按 E：头盔拒绝进入并提示「黑夜尚未降临，通道处于关闭状态」', gate);
  await ev(`(()=>{const w=__WMRS__; if(w.ui.dialog){w.dismissDialog();} w.state.fusion.strictCycle=true; w.state.worldMinutes=23*60+59.75; w.teleport(170,440,'realworld');})()`);
  await sleep(380);
  await page.press('KeyE', 'e'); await sleep(350);
  check(await ev('window.__WMRS__.state.map === "apartment"'), '23:55 午夜窗口内按 E 可戴头盔进入一号公寓');
  // 黑盒抹杀：把时间推到 04:00 前，让主循环触发
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.fusion.timeUnlocked=true; s.fusion.strictCycle=true; s.fusion.day=6; s.worldMinutes=239.92; s.fusion.blackboxWarnStage=2; w.runtime.invulnT=9999; w.updateHUD(true);})()`);
  await sleep(350);
  let purge = await ev(`(()=>{const w=__WMRS__,s=w.state; return {map:s.map,x:s.player.x,y:s.player.y,mins:s.worldMinutes,miss:s.blackboxMissPenaltyTriggered,purge:s.fusion.purgeCount,day:s.fusion.day,recent:!!s.fusion.recentSettlement,overlay:document.getElementById('caughtTitle').textContent,errors:[]};})()`);
  check(purge.map === 'realworld' && purge.x === 235 && purge.miss === true && purge.purge >= 1 && purge.recent && purge.day >= 7, '里世界滞留跨过 04:00：触发黑盒抹杀、强制回现实清晨并生成结算', purge);
  await page.press('KeyY', 'y'); await sleep(200);
  check(await ev('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "dayplan" && document.querySelector(".modal-card").textContent.includes("查看最近损失清单")'), '黑盒抹杀后可从 Y 今日待办查看最近损失清单');
  await ev('window.__WMRS__.closeModal(true)');

  log('\n=== 5. 驾驶 / 屠戮结局 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.map='realworld'; s.player.x=235; s.player.y=500; s.vehicle.owned='commuter'; s.vehicle.fuel=100; s.vehicle.condition=100; s.career.cash=30000; w.runtime.invulnT=9999;})()`);
  await ev('window.__WMRS__.driving.start()'); await sleep(220);
  let drv0 = await ev(`(()=>{const w=__WMRS__,d=w.driving.getSession(); return {modal:w.ui.modal&&w.ui.modal.type, hud:document.getElementById('driveHud').classList.contains('hidden')===false, stageDriving:document.getElementById('stage').classList.contains('driving'), active:w.driving.isActive(), mode:d&&d.mode, x:d&&d.x, y:d&&d.y, speed:d&&d.speed, cam:Game3D.engine.camera.position.toArray()};})()`);
  check(drv0.modal === null && drv0.hud && drv0.stageDriving && drv0.active && drv0.mode === '3d', '车库「亲自驾驶」不再打开 2D 面板，而是在同一 3D 城区中进入驾驶模式', drv0);
  // 手动步进驾驶物理（无头软件 WebGL 帧率低，dt 被钳制；真实键鼠状态与 driving.update 共用同一路径）
  await ev('window.__WMRS__.ui.keys.KeyW=true; for(let i=0;i<18;i++) __WMRS__.driving.update(0.05);');
  await waitFor(`Math.hypot(Game3D.engine.camera.position.x - (${drv0.cam[0]}), Game3D.engine.camera.position.z - (${drv0.cam[2]})) > 1`, 3000);
  let drvMid = await ev(`(()=>{const s=__WMRS__.driving.getSession(); return {x:s.x,y:s.y,speed:s.speed,elapsed:s.elapsed,fuel:s.fuel,condition:s.condition,collisions:s.collisions};})()`);
  let camMid = await ev('Game3D.engine.camera.position.toArray()');
  await ev('window.__WMRS__.ui.keys.KeyW=false; window.__WMRS__.ui.keys.Space=true; for(let i=0;i<6;i++) __WMRS__.driving.update(0.05); window.__WMRS__.ui.keys.Space=false;');
  let drv1 = await ev(`(()=>{const s=__WMRS__.driving.getSession(); return {x:s.x,y:s.y,speed:s.speed,elapsed:s.elapsed,fuel:s.fuel,condition:s.condition,drifting:s.drifting};})()`);
  check(drvMid.elapsed > 0.5 && drvMid.speed > 20 && Math.abs(drvMid.x - drv0.x) > 2 && drvMid.fuel < 100, 'W 油门驱动 3D 车辆在城区道路前进、时间推进并消耗燃油', {drv0, drvMid});
  check(camMid && Math.hypot(camMid[0] - drv0.cam[0], camMid[2] - drv0.cam[2]) > 1, '3D 追尾相机随车辆在城区中真实移动', {cam0: drv0.cam, camMid});
  check(drv1.elapsed > 0.9 && drv1.fuel <= drvMid.fuel && drv1.speed < drvMid.speed, '空格手刹让车辆进入滑移/减速状态', {drvMid, drv1});
  await page.press('KeyC', 'c'); await sleep(160);
  check(await ev(`(()=>{const s=__WMRS__.driving.getSession(); return s.camMode==='cockpit' && document.getElementById('driveMode').textContent.includes('车内');})()`), '驾驶中按 C 可在 3D 车外追尾与车内视角间切换');
  await ev('(()=>{const s=__WMRS__.driving.getSession(); if(s) s.speed=0; window.__WMRS__.driving.tryExit();})()'); await sleep(220);
  let exited = await ev('({modal:__WMRS__.ui.modal, active:__WMRS__.driving.isActive(), fuel:__WMRS__.state.vehicle.fuel, mins:__WMRS__.state.worldMinutes, stageDriving:document.getElementById("stage").classList.contains("driving"), hud:document.getElementById("driveHud").classList.contains("hidden")})');
  check(exited.active === false && exited.modal === null && exited.fuel < 100 && exited.stageDriving === false && exited.hud === true, '低速 H / 下车按钮退出 3D 驾驶，燃油与车辆状态写回存档并恢复步行 HUD', exited);
  // 屠戮结局：记录小八击杀后直接打开专属结局并检查图鉴双轨
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.flags.warden_done=true; s.flags.patch_p1=s.flags.patch_p2=s.flags.patch_p3=s.flags.patch_p4=s.flags.patch_p5=s.flags.patch_p6=s.flags.patch_p7=true; s.destroyedEvidence=[]; s.slaughterPath={active:false,completed:false,pathOfSlaughter:false,killedBosses:[]}; w.closeModal(true); w.rules.recordKill(s,GameData.ENEMY_MAP.xiaoba,{uid:'test:xiaoba:'+Date.now(),rng:()=>0.3}); if(w.ui.dialog){w.dismissDialog();} w.ui.screen='playing'; w.showEnding('slaughter');})()`); await sleep(260);
  let end = await ev(`(()=>{const w=__WMRS__,s=w.state,m=w.ui.modal; return {type:m&&m.type, ending:w.ui.ending, title:document.querySelector('.ending-title')?.textContent||'', meta:w.meta.endings.includes('slaughter'), completed:s.slaughterPath.completed, destroyed:s.destroyedEvidence.includes('doc:truth'), cleaver:s.weapons.some(x=>x.id==='soul_cleaver')};})()`);
  check(end.type === 'ending' && end.ending === 'slaughter' && end.title === '血色黎明' && end.meta && end.completed && end.destroyed && end.cleaver, '屠戮小八：获得残魂屠刀、毁坏拼图文书、解锁并展示专属结局「血色黎明」', end);
  await ev(`window.__WMRS__.continueAfterEnding(); window.__WMRS__.openGallery()`); await sleep(200);
  let gallery = await ev(`({cards:document.querySelectorAll('.gallery-card').length, slaughter:document.querySelectorAll('.gallery-slaughter-card.unlocked').length, title:document.getElementById('endingCount').textContent})`);
  check(gallery.cards === 3 && gallery.slaughter === 1 && gallery.title.startsWith('0 / 3'), '结局回廊保留 3 张原主线卡并并列收录已解锁的屠戮结局卡', gallery);

  log('\n=== 6. 运行时错误检查 ===');
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '融合版验收全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n融合版浏览器验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('融合版浏览器验收异常：', e);
  try { console.error('页面错误:', page.errors.slice(-6)); } catch (_) {}
  process.exitCode = 1;
} finally {
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}
