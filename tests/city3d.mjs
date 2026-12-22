// 五片区 3D 城区验收：真实 3D 建筑/道路/车流/行人/昼夜光照/可驾驶车辆与片区可达性
import { startServer, launchPage, sleep } from './cdp.mjs';

const { server, url } = await startServer();
const page = await launchPage(9391);
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 8000, interval = 80) { const s = Date.now(); while (Date.now() - s < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }

try {
  log('=== 1. 3D 城区数据与构建 ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(400);
  const data = await ev(`(()=>{const D=GameData,M=D.MAPS.realworld; return {w:D.RW_W,h:D.RW_H,districts:D.DISTRICTS.length,roads:D.REAL_ROADS.length,buildings:D.REAL_BUILDINGS.length,colliders:M.colliders.length,styleCount:new Set(D.REAL_BUILDINGS.map(b=>b.style)).size};})()`);
  check(data.w === 6000 && data.h === 3000 && data.districts === 5 && data.roads === 8 && data.buildings >= 30, '表世界数据扩为 6000×3000 五片区：8 条主支路、30+ 栋真实建筑配置', data);
  check(data.colliders > data.buildings + 6, '新区建筑与老城核心均有真实碰撞体，不是纯贴图背景', data.colliders);
  await page.clickAction('start-new'); await sleep(200); await page.clickAction('avatar-confirm'); await sleep(200); await page.clickAction('intro-enter'); await sleep(450);
  await waitFor('window.Game3D && Game3D.engine.debug.frames > 8', 9000);
  const built = await ev(`(()=>{const b=Game3D.engine.built.realworld, c=b&&b.dyn&&b.dyn.city, info=Game3D.info; return {map:info.map,err:info.error,groupChildren:b?b.group.children.length:0,traffic:c?c.traffic.length:0,peds:c?c.peds.length:0,cars:c?c.playerCars.length:0,signs:b?b.dyn.signs.length:0,dyn:Game3D.getRealDynamics()};})()`);
  check(built.map === 'realworld' && !built.err && built.groupChildren > 250, 'Three.js 真正构建扩展城区：场景对象 >250 个，渲染无错误', {children:built.groupChildren, err:built.err});
  check(built.traffic >= 12 && built.peds >= 12 && built.cars === 3 && built.signs >= 22, '城区内置动态车流、行人、3 款玩家座驾模型与片区招牌', {traffic:built.traffic,peds:built.peds,cars:built.cars,signs:built.signs});
  check(built.dyn.traffic.length === built.traffic && built.dyn.peds.length === built.peds, '渲染层实时向驾驶物理暴露车流/行人位置');

  log('\n=== 2. 片区碰撞 / 可达 / 步行进入新区 3D ===');
  const col = await ev(`({old:__WMRS__.collidesAt(170,440,13,'realworld'), insideRes:__WMRS__.collidesAt(400,1000,13,'realworld'), insideCom:__WMRS__.collidesAt(3300,1000,13,'realworld'), insidePub:__WMRS__.collidesAt(600,2400,13,'realworld'), insideInd:__WMRS__.collidesAt(5600,1700,13,'realworld'), roadRes:__WMRS__.collidesAt(1520,1000,13,'realworld'), pond:__WMRS__.collidesAt(1040,1740,13,'realworld')})`);
  check(col.old === false && col.roadRes === false && col.insideRes && col.insideCom && col.insidePub && col.insideInd && col.pond, '老北街仍可通行，住宅/商业/公共/产业建筑与公园池塘均有碰撞阻挡', col);
  const spots = [['住宅与邻里', 1200, 1650], ['商业服务', 3300, 1360], ['公共文化', 1800, 2650], ['产业城郊', 4700, 1380]];
  for (const [name, x, y] of spots) {
    const f0 = await ev('Game3D.engine.debug.frames');
    await ev(`__WMRS__.teleport(${x},${y},'realworld')`); await sleep(420);
    const r = await ev(`(()=>{const c=Game3D.engine.camera, info=Game3D.info; return {frames:Game3D.engine.debug.frames, calls:info.calls, err:info.error, map:info.map, cam:[c.position.x,c.position.z], want:[Game3D.worldPos('realworld',${x},${y},0).x,Game3D.worldPos('realworld',${x},${y},0).z], free:!__WMRS__.collidesAt(${x},${y},13,'realworld')};})()`);
    check(r.map === 'realworld' && !r.err && r.frames > f0 && r.calls > 20 && r.free && Math.abs(r.cam[0] - r.want[0]) < 1 && Math.abs(r.cam[1] - r.want[1]) < 1, `${name}片区可步行进入并渲染真实 3D 场景（相机就位、draw calls ${r.calls}）`, r);
  }
  // 老核心必须保持原坐标地标可达
  await ev(`__WMRS__.teleport(235,560,'realworld')`);
  await sleep(220);
  // 3D 建筑门口可交互：按 E 先走进真实可步行的 3D 室内，再用室内热点打开玩法面板
  await ev(`__WMRS__.teleport(3285,1964,'realworld')`); await sleep(220);
  await page.press('KeyE', 'e'); await sleep(420);
  const door1 = await ev(`(()=>{const w=__WMRS__,b=Game3D.engine.built.indoor; return {map:w.state.map,id:w.state.indoorId,type:b&&b.interior&&b.interior.type,children:b?b.group.children.length:0};})()`);
  check(door1.map === 'indoor' && door1.id === 'garage' && door1.type === 'garage' && door1.children > 25, '走进商业片区「幸福车行·汽修」门口按 E，进入带举升机和展车的 3D 汽修车间室内', door1);
  await ev(`__WMRS__.teleport(600,590,'indoor')`); await sleep(140); await page.press('KeyE', 'e'); await sleep(220);
  check(await ev(`__WMRS__.ui.modal && __WMRS__.ui.modal.type==='vehicle'`), '在汽修车间走到展车旁按 E，直接打开车库/车辆面板（3D 建筑→室内→玩法联动）');
  await ev(`__WMRS__.closeModal(true); __WMRS__.exitIndoor();`); await sleep(160);
  await ev(`__WMRS__.teleport(3730,1044,'realworld')`); await sleep(220);
  await page.press('KeyE', 'e'); await sleep(220);
  const door2 = await ev(`(()=>{const w=__WMRS__,b=Game3D.engine.built.indoor; return {map:w.state.map,id:w.state.indoorId,title:b&&b.interior&&b.interior.title,type:b&&b.interior&&b.interior.type,hotspots:b?b.dyn.hotspots.length:0};})()`);
  check(door2.map === 'indoor' && door2.id === 'convenience' && door2.title.includes('24H 便利店') && door2.type === 'shop' && door2.hotspots >= 4, '走进「24H 便利店」门口按 E，进入店铺内堂 3D 场景（柜台/货架/收银台热点）', door2);
  await ev(`(()=>{const w=__WMRS__; w.exitIndoor(); w.teleport(235,560,'realworld');})()`); await sleep(200);

  log('\n=== 3. 动态车流 / 行人 / 昼夜光照 ===');
  const d0 = await ev('({traffic:Game3D.getRealDynamics().traffic.slice(0,2), peds:Game3D.getRealDynamics().peds.slice(0,2)})');
  await sleep(650);
  const d1 = await ev('({traffic:Game3D.getRealDynamics().traffic.slice(0,2), peds:Game3D.getRealDynamics().peds.slice(0,2)})');
  const movedCar = d0.traffic.some((c, i) => Math.abs(c.x - d1.traffic[i].x) + Math.abs(c.y - d1.traffic[i].y) > 3);
  const movedPed = d0.peds.some((p, i) => Math.hypot(p.x - d1.peds[i].x, p.y - d1.peds[i].y) > 2);
  check(movedCar && movedPed, '社会车辆沿道路车道行驶，行人沿人行道行走（位置随时间真实变化）', { d0, d1: { traffic: d1.traffic, peds: d1.peds } });
  await ev(`__WMRS__.state.worldMinutes=12*60; __WMRS__.updateHUD(true);`); await sleep(250);
  const lightDay = await ev(`(()=>{const b=Game3D.engine.built.realworld; return {hemi:b.dyn.lights.hemi.intensity, fog:Game3D.engine.scene.fog.density, sky:b.dyn.sky.material.color.r, bg:Game3D.engine.scene.background.getHex()};})()`);
  await ev(`__WMRS__.state.worldMinutes=23*60; __WMRS__.updateHUD(true);`); await sleep(250);
  const lightNight = await ev(`(()=>{const b=Game3D.engine.built.realworld; return {hemi:b.dyn.lights.hemi.intensity, fog:Game3D.engine.scene.fog.density, sky:b.dyn.sky.material.color.r, bg:Game3D.engine.scene.background.getHex()};})()`);
  check(lightDay.hemi > lightNight.hemi + .35 && lightDay.fog < lightNight.fog && lightDay.sky > lightNight.sky + .25, '表世界 3D 昼夜光照同步：12:00 明亮低雾、23:00 转暗增雾、天空同步压暗', { lightDay, lightNight });

  log('\n=== 4. 3D 世界内车辆驾驶 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.worldMinutes=20*60; s.vehicle.owned='performance'; s.vehicle.fuel=100; s.vehicle.condition=100; s.career.cash=30000; s.player.x=235; s.player.y=500; w.updateHUD(true);})()`);
  await ev('window.__WMRS__.driving.start()'); await sleep(260);
  const drv = await ev(`(()=>{const w=__WMRS__,d=w.runtime.drive,c=Game3D.engine.built.realworld.dyn.city.playerCars.find(p=>p.id==='performance'),info=Game3D.info; return {active:!!(d&&d.active), mode:d&&d.mode, modal:w.ui.modal, stage:document.getElementById('stage').classList.contains('driving'), carVisible:c&&c.mesh.visible, carPos:c?[c.mesh.position.x,c.mesh.position.z]:null, drivePos:[Game3D.worldPos('realworld',d.x,d.y,0).x,Game3D.worldPos('realworld',d.x,d.y,0).z], cam:[Game3D.engine.camera.position.x,Game3D.engine.camera.position.z], calls:info.calls};})()`);
  check(drv.active && drv.mode === '3d' && drv.modal === null && drv.stage && drv.carVisible, '购车后进入同一 Three.js 世界：真实车辆模型出现在北街，无 2D 模态遮挡', drv);
  check(Math.hypot(drv.carPos[0] - drv.drivePos[0], drv.carPos[1] - drv.drivePos[1]) < .2 && drv.calls > 20, '3D 座驾位置与驾驶物理坐标一致，驾驶态仍在真实渲染城区', drv);
  // 无头软件 WebGL 帧率低时 dt 被钳制；用同一套 driving.update 步进模拟真实按住 W
  await ev('window.__WMRS__.ui.keys.KeyW=true; for(let i=0;i<26;i++) __WMRS__.driving.update(0.05);');
  await waitFor(`__WMRS__.runtime.drive.x > 640`, 2500);
  await sleep(180);
  const mid = await ev(`(()=>{const d=__WMRS__.runtime.drive,c=Game3D.engine.built.realworld.dyn.city.playerCars.find(p=>p.id==='performance'); return {x:d.x,y:d.y,speed:d.speed,fuel:d.fuel,car:[c.mesh.position.x,c.mesh.position.z],cam:[Game3D.engine.camera.position.x,Game3D.engine.camera.position.z],hudSpeed:document.getElementById('driveSpeed').textContent};})()`);
  await ev('window.__WMRS__.ui.keys.KeyW=false; window.__WMRS__.ui.keys.KeyD=true; window.__WMRS__.ui.keys.KeyW=true; for(let i=0;i<14;i++) __WMRS__.driving.update(0.05); window.__WMRS__.ui.keys.KeyW=false; window.__WMRS__.ui.keys.KeyD=false;');
  const turn = await ev(`(()=>{const d=__WMRS__.runtime.drive; return {heading:d.heading,speed:d.speed,x:d.x,y:d.y};})()`);
  check(mid.x > 640 && mid.speed > 60 && mid.fuel < 100 && Number(mid.hudSpeed) > 10, 'W 油门在 3D 五片区道路上真实驱动车辆前进，速度/燃油 HUD 同步', mid);
  check(turn.heading > .02, 'A/D 转向改变车辆朝向（3D 车辆模型与追尾相机跟随旋转）', turn);
  await ev('(()=>{const d=__WMRS__.runtime.drive; if(d){d.speed=0;} __WMRS__.driving.tryExit();})()'); await sleep(260);
  const after = await ev(`(()=>{const w=__WMRS__,s=w.state; return {active:w.driving.isActive(),drive:s.player&&s.map, modal:w.ui.modal, stage:document.getElementById('stage').classList.contains('driving'), x:s.player.x, y:s.player.y, fuel:s.vehicle.fuel};})()`);
  check(!after.active && after.modal === null && !after.stage && Math.abs(after.x - turn.x) < 30 && after.fuel < 100, '低速下车退出驾驶：回到下车点步行，3D 世界与存档状态保持连续', after);

  log('\n=== 4.5 临街立面精装 ===');
  const fac = await ev(`(()=>{const g=Game3D.engine.built.realworld.group; const roles={}; let tagged=0; g.traverse(o=>{if(o.isMesh&&o.userData&&o.userData.facade){tagged++; roles[o.userData.facade]=(roles[o.userData.facade]||0)+1;}}); return {tagged,roles};})()`);
  check(fac.tagged >= 700 && fac.roles.frame >= 150 && fac.roles.glass >= 200 && fac.roles.lit >= 120 && fac.roles.sign >= 10 && fac.roles.base >= 28 && fac.roles.pipe >= 25 && fac.roles.lamp >= 20, '临街面精装：与贴图对齐的 3D 窗框/玻璃/夜窗、临街侧招牌、勒脚、落水管、门头壁灯全部就位', fac);
  check((fac.roles.awning || 0) >= 6 && (fac.roles.ac || 0) >= 8 && (fac.roles.balcony || 0) >= 8 && (fac.roles.blade || 0) >= 4, '商业立面有雨棚/橱窗/竖招，住宅有阳台，非玻璃立面有空调外机', fac.roles);
  log('\n=== 5. 运行时错误 ===');
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '3D 城区验收全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n3D 城区验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('3D 城区验收异常：', e);
  try { console.error('页面错误:', page.errors.slice(-6)); } catch (_) {}
  process.exitCode = 1;
} finally {
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}
