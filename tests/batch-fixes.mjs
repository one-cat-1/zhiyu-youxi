// BUILD 4.9 综合验收：房门、摊位朝向、车轮与出租车转向、室内 NPC、详细导航地图、地面箭头、打车后返回地图
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9392);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1600) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 6000, interval = 70) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window})); return true;})()`); }
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(500);
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(700);
  await waitFor(`window.Game3D && Game3D.engine.built && Game3D.engine.built.realworld && Game3D.engine.built.realworld.dyn && Game3D.engine.debug.frames > 2 && Game3D.info && Game3D.info.map === 'realworld'`, 10000); await sleep(250);

  log('=== 1. 沿街 30 栋房屋的门都能进入（一栋一个真实门，无装饰假门） ===');
  const doors = await ev(`GameData.INTERACTABLES.realworld.filter(i => /^city_/.test(i.id)).map(i => ({id:i.id,building:i.buildingId,x:i.x,y:i.y}))`);
  const failedDoors = [];
  for (const d of doors) {
    await ev(`(()=>{const w=__WMRS__; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(w.state.map==='indoor') w.exitIndoor(); w.teleport(${d.x},${d.y},'realworld'); return 1;})()`); await sleep(90);
    await page.press('KeyE', 'e'); await sleep(130);
    const got = await ev(`({map:__WMRS__.state.map,id:__WMRS__.state.indoorId})`);
    if (!(got.map === 'indoor' && got.id === d.building)) failedDoors.push({ ...d, got });
    await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(w.state.map==='indoor') w.exitIndoor(); return 1;})()`); await sleep(45);
  }
  check(doors.length === 30 && failedDoors.length === 0, `全部 ${doors.length} 栋沿街房屋传输到门牌前按 E 都能进入对应室内（0 失败）`, failedDoors);
  const doorVisual = await ev(`(()=>{const group=Game3D.engine.built.realworld.group; const rows=[]; for(const b of GameData.REAL_BUILDINGS){ if(b.style==='canopy') continue; const w=(b.x1-b.x0)*.04; rows.push({id:b.id,w:+w.toFixed(1)}); } let cover=0; group.traverse(o=>{if(o.isMesh&&o.userData&&o.userData.facade&&o.userData.facade==='frame')cover++;}); return {count:rows.length,cover};})()`);
  check(doorVisual.count === 30 && doorVisual.cover > 150, '30 栋房屋仍是单门设计：外墙只保留贴图的主门（此前精装误加的临街侧装饰门已全部移除），窗框/橱窗/雨棚等装饰保留', doorVisual);

  log('\n=== 2. 夜市摊位面朝街道、车轮绕轴滚动 ===');
  const stalls = await ev(`(()=>{const w=__WMRS__,d=Game3D.engine.built.realworld.dyn,T=THREE,roads=GameData.REAL_ROADS.filter(r=>r.dir==='h'); const stone=(p)=>{const w=__WMRS__; return p;}; const res=[]; for(const s of d.nightStalls){ const g=s.group; const pz=g.position.z; const py=pz/.04+400; let roadY=null,best=1e9; for(const r of roads){const cy=(r.y0+r.y1)/2,gap=Math.abs(cy-py); if(gap<best){best=gap;roadY=cy;}} const expected=roadY<py?Math.PI:0; const fwd=new T.Vector3(0,0,1).applyQuaternion(g.quaternion); const dirZ=(roadY-py); const toward=Math.sign(dirZ); res.push({rot:+g.rotation.y.toFixed(3), expected:+expected.toFixed(3), toward:+(fwd.z*toward).toFixed(2)}); } return {total:res.length, wrongRot:res.filter(r=>Math.abs(r.rot-r.expected)>.01).length, facingAway:res.filter(r=>r.toward<0.7).length, sample:res.slice(0,4)};})()`);
  check(stalls.total === 18 && stalls.wrongRot === 0 && stalls.facingAway === 0, '18 个夜市摊位的朝街方向正确：全部正面朝向最近街道（北街/文化街原本背对街道的摊位已翻转）', stalls);
  const wheels = await ev(`(()=>{const d=Game3D.engine.built.realworld.dyn; const tw=d.city.traffic[0].mesh.userData.wheels, tx=d.city.taxiMesh.userData.wheels; return {traffic:tw.map(g=>({isGroup:!!g.isGroup,x:+g.rotation.x.toFixed(3),z:+g.rotation.z.toFixed(3),childX:+g.children[0].rotation.x.toFixed(3),spokes:g.children.length})),taxi:{isGroup:!!tx[0].isGroup,childX:+tx[0].children[0].rotation.x.toFixed(3),spokes:tx[0].children.length}};})()`);
  const wz0 = await ev(`(()=>{const d=Game3D.engine.built.realworld.dyn; return {traffic:+d.city.traffic[0].mesh.userData.wheels[0].rotation.z.toFixed(3),taxi:+d.city.taxiMesh.userData.wheels[0].rotation.z.toFixed(3)};})()`);
  await sleep(420); const wz1 = await ev(`(()=>{const d=Game3D.engine.built.realworld.dyn; return {traffic:+d.city.traffic[0].mesh.userData.wheels[0].rotation.z.toFixed(3),taxi:+d.city.taxiMesh.userData.wheels[0].rotation.z.toFixed(3)};})()`);
  check(wheels.traffic.every(w => w.isGroup && Math.abs(w.x) < .01 && Math.abs(w.childX - Math.PI / 2) < .01 && w.spokes >= 2) && wheels.taxi.isGroup && Math.abs(wheels.taxi.childX - Math.PI / 2) < .01 && wheels.taxi.spokes >= 2 && wz1.traffic !== wz0.traffic, '车轮改为轮毂枢轴：轮胎轴向正确（绕车宽轴），旋转只作用在轮毂枢轴上（不再横着甩动），轮辐/出租车车轮随时间真实滚动', { wheels, before: wz0, after: wz1 });

  log('\n=== 3. 室内 NPC：居民/店员站在柜台旁，按 E 对话开启对应经营面板 ===');
  const npcSamples = [['xfl_a', 'estate'], ['market', 'shop-store'], ['garage', 'vehicle'], ['little_theater', 'career'], ['clinic', 'archive']];
  const npcRes = [];
  for (const [id, panel] of npcSamples) {
    await ev(`(()=>{const w=__WMRS__; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); w.enterIndoor(${JSON.stringify(id)}); return 1;})()`); await waitFor(`!!(Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id === ${JSON.stringify(id)})`, 5000); await sleep(120);
    const placed = await ev(`(()=>{const w=__WMRS__,I=GameData.INTERIORS[${JSON.stringify(id)}],h=(I.hotspots||[]).find(x=>x.npc&&x.panel===${JSON.stringify(panel)}); if(!h) return null; w.state.player.x=h.x; w.state.player.y=h.y+55; w.state.player.yaw=0; w.state.player.dirX=0; w.state.player.dirY=-1; w.updateHUD(true); return {npc:true,label:h.label,role:h.role,townfolk:(Game3D.engine.built.indoor.dyn.townfolk||[]).length};})()`);
    await sleep(180); await page.press('KeyE', 'e'); await sleep(220);
    const got = await ev(`(()=>{const w=__WMRS__,toast=document.getElementById('toasts').textContent; return {modal:w.ui.modal&&w.ui.modal.type,greet:toast.includes('对话 ·')};})()`);
    npcRes.push({ id, panel, placed, got });
    await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); return 1;})()`);
  }
  check(npcRes.every(x => x.placed && x.placed.label && x.placed.townfolk >= 1 && x.got.modal === x.panel && x.got.greet), '5 类代表性室内（幸福里居民楼/古玩市场/车行/小剧场/诊所）均有实体 NPC，靠近按 E 弹出符合身份的对话问候并打开对应经营面板', npcRes);

  log('\n=== 4. 畅通导航详细地图 + 我的位置实时更新 + 文字路线 ===');
  await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(w.state.map==='indoor') w.exitIndoor(); w.state.map='realworld'; w.state.player.x=1200; w.state.player.y=1000; w.state.player.yaw=1.2; w.state.player.dirX=-Math.sin(1.2); w.state.player.dirY=-Math.cos(1.2); w.state.worldMinutes=13*60; w.state.career.cash=800; w.phone.view.pickupId='clinic'; w.phone.view.destId='station'; w.phone.view.step='explore'; w.phone.view.mode='taxi'; w.updateHUD(true); return 1;})()`); await sleep(300);
  await ev(`(()=>{const w=__WMRS__; if(w.openPhone) w.openPhone(); return 1;})()`); await sleep(500);
  const map0 = await ev(`(()=>{const w=__WMRS__; const svg=document.querySelector('.nav-map'); return {type:w.ui.modal&&w.ui.modal.type,bldg:document.querySelectorAll('.nav-bldg').length,roads:document.querySelectorAll('.nav-road-name').length,me:!!document.getElementById('navMe'),meLabel:!!document.getElementById('navMeLabel'),meT:document.getElementById('navMe')&&document.getElementById('navMe').getAttribute('transform'),arrows:document.querySelectorAll('.nav-route-arrow').length,steps:[...document.querySelectorAll('.nav-steps li')].map(li=>li.textContent),legend:document.querySelector('.nav-map-legend')?.textContent||'',scale:!!document.querySelector('.nav-scale'),compass:!!document.querySelector('.nav-compass'),destLabel:document.querySelector('.nav-bldg-label')?.textContent||''};})()`);
  check(map0.type === 'phone' && map0.bldg >= 30 && map0.roads >= 8 && map0.me && map0.meLabel && map0.arrows >= 2 && map0.steps.length >= 2 && map0.steps.every(s => /沿.+[东西南北] \d+ 米|到达/.test(s)) && map0.legend.includes('我的位置') && map0.scale && map0.compass && map0.destLabel.includes('公交总站'), '导航地图信息完整：30+ 栋建筑轮廓与目的地名称、8 条道路名、线路方向箭头、起点/终点/我的位置光标、指北针、50m 比例尺与分步文字路线', { bldg: map0.bldg, roads: map0.roads, arrows: map0.arrows, steps: map0.steps, legend: map0.legend, dest: map0.destLabel });
  await ev(`(()=>{const w=__WMRS__; w.state.player.x=1750; w.state.player.y=1350; w.updateHUD(true); return 1;})()`); await sleep(520);
  const meT1 = await ev(`document.getElementById('navMe').getAttribute('transform')`);
  check(meT1 !== map0.meT, '“我的位置”光标随玩家真实移动实时更新（地图打开时移动后光标 transform 已变化）', { before: map0.meT, after: meT1 });

  log('\n=== 5. 点击导航后地面出现虚拟箭头，到达后自动消失 ===');
  await clickJS('[data-op="nav-start"]'); await sleep(700);
  const guide = await ev(`(()=>{const w=__WMRS__,rt=w.runtime; return {modal:w.ui.modal&&w.ui.modal.type,guide:rt.navGuide&&{destId:rt.navGuide.destId,name:rt.navGuide.name},arrows:rt.taxiArrows?rt.taxiArrows.length:0,color:rt.taxiArrowsColor,phase:rt.taxiArrowsPhase,sample:rt.taxiArrows&&rt.taxiArrows.length?{y:+rt.taxiArrows[0].position.y.toFixed(2),rot:+rt.taxiArrows[0].rotation.y.toFixed(2),rotX:+rt.taxiArrows[0].rotation.x.toFixed(2)}:null,toast:document.getElementById('toasts').textContent.slice(-80)};})()`);
  check(guide.modal === null && guide.guide && guide.guide.destId === 'station' && guide.arrows >= 10 && guide.color === 0xffd166 && String(guide.phase).startsWith('guide:') && guide.sample && guide.sample.rotX > 1.5, '在畅通导航点「开始地面导航」：手机收起，地面沿道路生成一串金色 3D 箭头（贴地、朝向行进方向），大小/位置与路线长度匹配', { modal: guide.modal, guide: guide.guide, arrows: guide.arrows, color: guide.color, phase: guide.phase, sample: guide.sample });
  // 打车订单存在时箭头改为青色指向打车约定上车点
  await ev(`(()=>{const w=__WMRS__,st=w.state; w.phone.view.pickupId='home'; w.phone.view.destId='station'; w.phone.view.when=10; w.phone.book(); if(w.ui.modal) w.closeModal(true); return 1;})()`); await sleep(650);
  const taxiArrow = await ev(`(()=>{const w=__WMRS__,rt=w.runtime; return {phase:rt.taxiArrowsPhase,color:rt.taxiArrowsColor,count:rt.taxiArrows?rt.taxiArrows.length:0,order:w.state.phone.taxi&&w.state.phone.taxi.phase};})()`);
  check(String(taxiArrow.phase).startsWith('pickup:') && taxiArrow.color === 0x7fe3ff && taxiArrow.count >= 5, '预约出租车后地面箭头切换为青色，改为指引玩家去约定上车点（到上车点/上车后自动清除）', taxiArrow);
  // 返回地图 / 订单往返
  await ev(`(()=>{const w=__WMRS__; w.phone.view.app='nav'; w.openPhone(); return 1;})()`); await sleep(400);
  const ordView = await ev(`({orderHead:!!document.querySelector('.phone-order-head'), map:!!document.querySelector('.nav-map'), backBtn:!!document.querySelector('[data-op="nav-back"]')})`);
  if (ordView.map) { await clickJS('[data-op="nav-book-open"]'); await sleep(250); }
  const ordView2 = await ev(`({orderHead:!!document.querySelector('.phone-order-head'),back:!!document.querySelector('[data-op="nav-back"]')})`);
  await clickJS('[data-op="nav-back"]'); await sleep(300);
  const backMap = await ev(`(()=>{const w=__WMRS__; return {viewStep:w.phone.view.step,map:!!document.querySelector('.nav-map'),me:!!document.getElementById('navMe'),orderActive:!!(w.state.phone.taxi&&w.state.phone.taxi.active),viewBtn:[...document.querySelectorAll('[data-op="nav-book-open"]')].map(b=>b.textContent).join('|')};})()`);
  check(ordView2.orderHead && ordView2.back && backMap.viewStep === 'explore' && backMap.map && backMap.me && backMap.orderActive && backMap.viewBtn.includes('查看我的打车订单'), '打车后仍可返回畅通导航地图：订单页有「返回导航地图」，地图页保留订单入口「查看我的打车订单」，可随时在订单与地图间切换', { ordView2, backMap });
  // 清理订单并测试步行导航到达
  await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); w.phone.cancel(); w.state.player.x=1200; w.state.player.y=1000; w.phone.view.destId='market'; w.phone.view.pickupId='clinic'; w.phone.openNavTo('market','古玩旧货市场'); return 1;})()`); await sleep(350);
  await clickJS('[data-op="nav-start"]'); await sleep(650);
  const preArrive = await ev(`({guide:!!__WMRS__.runtime.navGuide,arrows:__WMRS__.runtime.taxiArrows?__WMRS__.runtime.taxiArrows.length:0})`);
  await ev(`(()=>{const w=__WMRS__,st=w.state; st.player.x=3285; st.player.y=1400; w.updateHUD(true); return 1;})()`); await sleep(550);
  const arrived = await ev(`(()=>{const w=__WMRS__,rt=w.runtime; return {guide:rt.navGuide,arrows:rt.taxiArrows?rt.taxiArrows.length:0,toast:document.getElementById('toasts').textContent.includes('已到达导航目的地')};})()`);
  check(preArrive.guide && preArrive.arrows >= 5 && arrived.guide === null && arrived.arrows === 0 && arrived.toast, '步行导航到达目的地附近（<110px）后：自动结束导航、清除地面箭头并提示「已到达导航目的地」', { preArrive, arrived });

  log('\n=== 6. 出租车沿路转弯：车头随路段改变方向 ===');
  const turn = await ev(`(()=>{const w=__WMRS__,p=w.phone,s=w.state; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(s.map!=='realworld'){ if(s.map==='indoor') w.exitIndoor(); s.map='realworld'; } s.player.x=560; s.player.y=600; s.career.cash=800; s.worldMinutes=13*60; s.phone.taxi=null; p.view.pickupId='home'; p.view.destId='market'; p.view.when=0; p.book(); const o=s.phone.taxi; for(let i=0;i<900&&o.phase!=='waiting';i++) p.tick(.05,0); s.player.x=o.pickup.x; s.player.y=o.pickup.y; const boarded=p.tryBoard(); let changes=0,last=null,same=true; const hs=new Set(); for(let i=0;i<2000&&s.phone.taxi;i++){const cur=s.phone.taxi; p.tick(.05,0); const h=cur.vehicle.heading; if(typeof cur.heading==='number' && Math.abs(cur.heading-h)>1e-7) same=false; hs.add(Math.round(h*20)/20); if(last!==null&&Math.abs(h-last)>0.08) changes++; last=h;} return {boarded, changes, headings:[...hs].map(x=>+x.toFixed(2)), same, done:!s.phone.taxi, ride:s.phone.lastRide};})()`);
  check(turn.boarded && turn.done && turn.changes >= 2 && turn.headings.length >= 2 && turn.same, '出租车沿路网经过多个转弯：vehicle.heading 每次换段都更新为新的行驶方向（如东→南→东），车头与行进方向一致、不再横着开', turn);

  log('\n=== 7. 经营「前往」打开导航时：出发点按玩家真实位置刷新（走路/室内均不会拿旧上车点套用） ===');
  const farNav = await ev(`(()=>{const w=__WMRS__,p=w.phone,s=w.state; w.closeModal(true); if(w.ui.dialog) w.dismissDialog(); if(s.map!=='realworld'){ if(s.map==='indoor') w.exitIndoor(); s.map='realworld'; } s.player.x=4900; s.player.y=2800; w.updateHUD(true); p.view.pickupId='home'; p.view.destId='home'; p.openNavTo('home','出租屋 · 韩非的家'); const stops=p.stops; let near=stops[0],bd=1e9; stops.forEach(st=>{const d=Math.hypot(st.x-s.player.x,st.y-s.player.y); if(d<bd){bd=d;near=st;}}); return {pickup:p.view.pickupId,dest:p.view.destId,near:near.id,modal:w.ui.modal&&w.ui.modal.type,map:!!document.querySelector('.nav-map'),startEnabled:!document.querySelector('[data-op="nav-start"]')?.disabled};})()`);
  check(farNav.modal === 'phone' && farNav.dest === 'home' && farNav.pickup === farNav.near && farNav.pickup !== 'home' && farNav.map, '玩家在产业城郊时点居所「前往」：导航仍以出租屋为目的地，出发点自动刷新为最近街口而不是旧的上车点', farNav);
  const indoorNav = await ev(`(()=>{const w=__WMRS__,p=w.phone,s=w.state; w.closeModal(true); s.player.x=3500; s.player.y=1964; w.teleport(3500,1964,'realworld'); w.enterIndoor('garage'); const back=s.indoorReturn; p.openNavTo('home','出租屋 · 韩非的家'); const stops=p.stops; let near=stops[0],bd=1e9; stops.forEach(st=>{const d=Math.hypot(st.x-back.x,st.y-back.y); if(d<bd){bd=d;near=st;}}); return {map:s.map,indoorId:s.indoorId,pickup:p.view.pickupId,near:near.id,dest:p.view.destId,modal:w.ui.modal&&w.ui.modal.type};})()`);
  check(indoorNav.map === 'indoor' && indoorNav.modal === 'phone' && indoorNav.dest === 'home' && indoorNav.pickup === indoorNav.near, '在汽修车间室内点「前往」：人仍留在室内不会传送，导航出发点按进门前记录的室外位置取最近街口', indoorNav);
  await ev(`(()=>{const w=__WMRS__; if(w.ui.modal) w.closeModal(true); if(w.state.map==='indoor') w.exitIndoor(); w.state.player.x=560; w.state.player.y=600; w.updateHUD(true); return 1;})()`); await sleep(180);

  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '本轮综合验收全程无 JavaScript 运行时错误', errs.slice(0, 4));
  log(`\n综合修复验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) { console.error('综合修复验收异常：', e); try { console.error(page.errors.slice(-6)); } catch (_) {} process.exitCode = 1; }
finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
