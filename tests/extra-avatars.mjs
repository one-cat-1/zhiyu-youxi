// 地球 Online 形象移植验收：白裙小提琴手 nv1 / 紫衣长发客 nan1 替换原内置低模 + 行走/攻击关节动画
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9393);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 3000, interval = 80) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function frame() { const n = await ev('Game3D.engine.debug.frames'); return waitFor(`Game3D.engine.debug.frames > ${n}`, 2500, 60); }
const selfInfo = () => ev(`(()=>{const w=__WMRS__,g=Game3D.engine.selfLayer.children[0],r=g&&g.children.find(c=>c.userData&&c.userData.earthAvatar); let meshes=0,colors=[]; if(r) r.traverse(o=>{ if(o.isMesh){meshes++; if(o.material&&!colors.includes(o.material.color.getHex())) colors.push(o.material.color.getHex());} }); return {avatar:w.state.avatar, third:w.runtime.viewMode==='third', visible:g&&g.visible, earth:r?r.userData.earthAvatar:null, meshes, colors, armR:r&&r.getObjectByName('armR')?+r.getObjectByName('armR').rotation.x.toFixed(3):null, armL:r&&r.getObjectByName('armL')?+r.getObjectByName('armL').rotation.x.toFixed(3):null, legL:r&&r.getObjectByName('legL')?+r.getObjectByName('legL').rotation.x.toFixed(3):null, legR:r&&r.getObjectByName('legR')?+r.getObjectByName('legR').rotation.x.toFixed(3):null, violin:r&&r.getObjectByName('violin')?{x:+r.getObjectByName('violin').rotation.x.toFixed(3),z:+r.getObjectByName('violin').rotation.z.toFixed(3)}:null, bodyX:r&&r.getObjectByName('body')?+r.getObjectByName('body').rotation.x.toFixed(3):null, hairX:r&&r.getObjectByName('hairBack')?+r.getObjectByName('hairBack').rotation.x.toFixed(3):null};})()`);

try {
  log('=== 1. 两个模型已从地球 Online 接入并替换原始低模 ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(400);
  const loaded = await ev(`({earth:!!window.GameEarthAvatars, source:window.GameEarthAvatars&&window.GameEarthAvatars.source, nv1desc:GameData.AVATARS.find(a=>a.id==='nv1').desc, nan1desc:GameData.AVATARS.find(a=>a.id==='nan1').desc, scripts:[...document.scripts].map(s=>s.src).some(s=>s.includes('avatars-earth.js'))})`);
  check(loaded.earth && loaded.scripts && loaded.source.includes('地球online'), '已加载地球 Online 形象移植模块（source 标记指向地球online buildNv1/buildNan1）', loaded);
  const built = await ev(`(()=>{const out={}; for(const id of ['player_nv1','player_nan1']){ const g=Game3DKit.makePerson(id); let meshes=0; const cols={}; g.traverse(o=>{ if(o.isMesh){ meshes++; cols[o.material.color.getHexString()]=1; } }); out[id]={earth:g.userData.earthAvatar||null, meshes, colors:Object.keys(cols), armR:!!g.getObjectByName('armR'), armL:!!g.getObjectByName('armL'), legL:!!g.getObjectByName('legL'), body:!!g.getObjectByName('body'), violin:!!g.getObjectByName('violin'), hairBack:!!g.getObjectByName('hairBack'), scale:g.scale.x}; } return out;})()`);
  check(built.player_nv1.earth === 'nv1' && built.player_nv1.meshes >= 38 && ['f1f4fb','6a9fdf','8f4c2b','7b4a36'].every(c => built.player_nv1.colors.includes(c)) && built.player_nv1.violin && !built.player_nv1.hairBack, '白裙小提琴手替换为地球 Online 的完整低模：白裙/蓝蝴蝶结/棕发/小提琴（38+ 网格）', built.player_nv1);
  check(built.player_nan1.earth === 'nan1' && built.player_nan1.meshes >= 38 && ['4e4074','9a86cb','262033','d7c28e'].every(c => built.player_nan1.colors.includes(c)) && built.player_nan1.hairBack && !built.player_nan1.violin, '紫衣长发客替换为地球 Online 的完整低模：紫袍/亮紫束腰/长发/金发簪（38+ 网格）', built.player_nan1);
  check(built.player_nv1.armR && built.player_nv1.armL && built.player_nv1.legL && built.player_nv1.body && built.player_nan1.armR && built.player_nan1.armL && built.player_nan1.legL && built.player_nan1.body, '两套模型都拆出了可动的肩/髋/躯干/道具关节（供行走与攻击驱动）');

  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(350);
  await waitFor('window.Game3D && Game3D.engine.debug.frames>2');
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.flags.tv_done=true; s.flags.visited_apt=true; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} w.enterApartmentFromReal(); s.player.x=640; s.player.y=4060; s.player.yaw=0; s.player.pitch=0; s.player.dirX=0; s.player.dirY=-1; s.avatar='nv1'; s.weapons=[]; s.equipped.weapon=''; s.weapon='bare'; s.crouch=false; w.runtime.heldVisual=null; w.runtime.invulnT=9999; w.runtime.stamina=100; w.combat.reset(); w.runtime.enemyDay=s.fusion.day; w.runtime.spawnedFloors={1:true,2:true,3:true,4:true,5:true,6:true,7:true,8:true,9:true,10:true}; w.runtime.enemies=[]; w.ui.modal=null; w.ui.dialog=null; w.ui.screen='playing'; w.setViewMode('third',{silent:true}); w.updateHUD(true);})()`);
  await waitFor(`Game3D.info.thirdPerson && (()=>{const g=Game3D.engine.selfLayer.children[0];return g&&g.children.some(c=>c.userData&&c.userData.earthAvatar==='nv1');})()`, 4000);
  await frame();
  const idleNv = await selfInfo();
  check(idleNv.avatar === 'nv1' && idleNv.earth === 'nv1' && idleNv.visible && idleNv.meshes >= 38 && idleNv.violin, '游戏内选中白裙小提琴手并切第三人称：渲染的是新移植的完整模型（带小提琴），不再是原始 generic 低模', idleNv);
  log('\n=== 2. 白裙小提琴手：行走/待机与轻重击攻击动作 ===');
  // 行走：按住 W 一帧以上，两腿交替、双臂摆动
  await ev(`__WMRS__.ui.keys.KeyW=true;`); const walked = await waitFor(`(()=>{const g=Game3D.engine.selfLayer.children[0],r=g&&g.children.find(c=>c.userData&&c.userData.earthAvatar==='nv1'); const l=r&&r.getObjectByName('legL'); return !!l && Math.abs(l.rotation.x)>0.08;})()`, 3000); await ev(`__WMRS__.ui.keys.KeyW=false;`);
  const walkNv = await selfInfo();
  check(walked && Math.abs(walkNv.legL) > 0.08 && Math.abs(walkNv.armR) > 0.01, '白裙小提琴手行走时双腿真实交替迈步、双臂随步伐摆动', { walked, idle: idleNv, walk: walkNv });
  await frame();
  // 轻击（徒手也能展示弓手挥击）：telegraph -> active/recover
  const baseNv = await selfInfo(); await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.attack('light'); __WMRS__.combat.tick(0.11, performance.now()/1000);`); await frame();
  const teleNv = await selfInfo(); await ev(`__WMRS__.combat.tick(0.14, performance.now()/1000);`); await frame();
  const swingNv = await selfInfo();
  check(Math.abs(teleNv.armR - baseNv.armR) > 0.25 && Math.abs(teleNv.violin.z - baseNv.violin.z) > 0.15, '白裙小提琴手轻击前摇：右手臂后引蓄力，怀中提琴随肩转动', { base: baseNv, tele: teleNv });
  check(Math.abs(swingNv.armR - teleNv.armR) > 0.5 && Math.abs(swingNv.violin.x - teleNv.violin.x) > 0.2 && Math.abs(swingNv.bodyX - teleNv.bodyX) > 0.08, '白裙小提琴手轻击命中/后摇：右臂向前挥出、提琴随动、躯干前压', { tele: teleNv, swing: swingNv });
  await ev(`for(let i=0;i<3;i++) __WMRS__.combat.tick(0.5, performance.now()/1000 + i);`); await frame();
  // 重击：更大幅度
  const baseNv2 = await selfInfo(); await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.attack('heavy'); __WMRS__.combat.tick(0.2, performance.now()/1000);`); await frame(); const teleH = await selfInfo();
  await ev(`__WMRS__.combat.tick(0.4, performance.now()/1000);`); await frame(); const swingH = await selfInfo();
  check(Math.abs(teleH.armR - baseNv2.armR) > 0.45 && Math.abs(swingH.armR - teleH.armR) > 0.9 && Math.abs(swingH.violin.z - teleH.violin.z) > 0.3, '白裙小提琴手重击：更大抬臂蓄力与全身挥击（轻重击幅度不同）', { base: baseNv2, tele: teleH, swing: swingH });
  await ev(`for(let i=0;i<4;i++) __WMRS__.combat.tick(0.5, performance.now()/1000 + i);`); await frame();

  log('\n=== 3. 紫衣长发客：行走与宽袖掌击攻击动作 ===');
  await ev(`(()=>{const w=__WMRS__; w.state.avatar='nan1'; w.state.weapons=[]; w.state.equipped.weapon=''; w.state.weapon='bare'; w.runtime.heldVisual=null; w.runtime.invulnT=9999; w.runtime.stamina=100; w.combat.reset(); w.state.player.x=640; w.state.player.y=4060; w.state.player.yaw=0; w.state.player.pitch=0; w.state.player.dirX=0; w.state.player.dirY=-1; w.updateHUD(true);})()`);
  await waitFor(`(()=>{const g=Game3D.engine.selfLayer.children[0];return g&&g.children.some(c=>c.userData&&c.userData.earthAvatar==='nan1');})()`, 4000); await frame();
  const idleNan = await selfInfo();
  check(idleNan.avatar === 'nan1' && idleNan.earth === 'nan1' && idleNan.visible && idleNan.meshes >= 38 && idleNan.hairX !== null, '游戏内选中紫衣长发客：渲染的是新移植的完整模型（宽袖/长发/发簪），不再是原始 generic 低模', idleNan);
  await ev(`__WMRS__.ui.keys.KeyW=true;`); const walkedNan = await waitFor(`(()=>{const g=Game3D.engine.selfLayer.children[0],r=g&&g.children.find(c=>c.userData&&c.userData.earthAvatar==='nan1'); const l=r&&r.getObjectByName('legL'); return !!l && Math.abs(l.rotation.x)>0.08;})()`, 3000); await ev(`__WMRS__.ui.keys.KeyW=false;`); const walkNan = await selfInfo();
  check(walkedNan && Math.abs(walkNan.legL) > 0.08 && Math.abs(walkNan.hairX - idleNan.hairX) > 0.005, '紫衣长发客行走时双腿迈步，宽袖与后披长发跟随摆动', { walked: walkedNan, idle: idleNan, walk: walkNan });
  await frame();
  const baseNan = await selfInfo(); await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.attack('light'); __WMRS__.combat.tick(0.11, performance.now()/1000);`); await frame(); const teleNan = await selfInfo();
  await ev(`__WMRS__.combat.tick(0.14, performance.now()/1000);`); await frame(); const swingNan = await selfInfo();
  check(Math.abs(teleNan.armR - baseNan.armR) > 0.2 && Math.abs(teleNan.armL - baseNan.armL) > 0.2, '紫衣长发客轻击前摇：双宽袖抬起蓄力', { base: baseNan, tele: teleNan });
  check(Math.abs(swingNan.armR - teleNan.armR) > 0.5 && Math.abs(swingNan.armL - teleNan.armL) > 0.35 && Math.abs(swingNan.bodyX - teleNan.bodyX) > 0.06 && Math.abs(swingNan.hairX - teleNan.hairX) > 0.05, '紫衣长发客轻击命中/后摇：双掌前扫、躯干前压、长发滞后甩动', { tele: teleNan, swing: swingNan });
  await ev(`for(let i=0;i<3;i++) __WMRS__.combat.tick(0.5, performance.now()/1000 + i);`); await frame();
  const baseNan2 = await selfInfo(); await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.attack('heavy'); __WMRS__.combat.tick(0.25, performance.now()/1000);`); await frame(); const teleNanH = await selfInfo();
  await ev(`__WMRS__.combat.tick(0.4, performance.now()/1000);`); await frame(); const swingNanH = await selfInfo();
  check(Math.abs(teleNanH.armR - baseNan2.armR) > 0.4 && Math.abs(swingNanH.armR - teleNanH.armR) > 0.8 && Math.abs(swingNanH.armL - teleNanH.armL) > 0.8 && Math.abs(swingNanH.bodyX - teleNanH.bodyX) > 0.08, '紫衣长发客重击：双宽袖同时抬得更高、前压更猛（重击幅度大于轻击）', { base: baseNan2, tele: teleNanH, swing: swingNanH });
  log('\n=== 4. 持械时新模型与武器握持臂可同时工作 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; s.weapons=[]; const c=w.rules.addWeapon(s,'cudgel'); w.rules.equipWeapon(s,c.uid); w.runtime.stamina=100; w.combat.reset(); w.updateHUD(true);})()`); await waitFor(`(()=>{const g=Game3D.engine.selfLayer.children[0],r=g&&g.children.find(c=>c.userData&&c.userData.earthAvatar==='nan1'); const rig=Game3D.engine.selfRig; return r&&rig.group.visible&&rig.group.parent===g&&rig.currentId==='cudgel';})()`, 3000);
  const equipped = await ev(`(()=>{const rig=Game3D.engine.selfRig,g=Game3D.engine.selfLayer.children[0],r=g.children.find(c=>c.userData&&c.userData.earthAvatar==='nan1'); return {rigVisible:rig.group.visible,rigId:rig.currentId,rigMounted:rig.group.parent===g,armR:r.getObjectByName('armR')?+r.getObjectByName('armR').rotation.x.toFixed(3):null};})()`);
  await ev(`__WMRS__.runtime.stamina=100; __WMRS__.combat.attack('light'); __WMRS__.combat.tick(0.34, performance.now()/1000);`); await frame(); const equippedSwing = await ev(`(()=>{const rig=Game3D.engine.selfRig,g=Game3D.engine.selfLayer.children[0],r=g.children.find(c=>c.userData&&c.userData.earthAvatar==='nan1'); return {rigVisible:rig.group.visible,rigId:rig.currentId,rigRx:+rig.group.rotation.x.toFixed(3),armR:r.getObjectByName('armR')?+r.getObjectByName('armR').rotation.x.toFixed(3):null};})()`);
  check(equipped.rigVisible && equipped.rigId === 'cudgel' && equipped.rigMounted && Math.abs(equippedSwing.armR - equipped.armR) > 0.3, '装备短棍时：紫衣客的宽袖掌击仍播放，同时右手握持短棍的独立武器臂同步挥动', { equipped, swing: equippedSwing });
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '两个移植形象验收全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n地球 Online 形象移植验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('移植验收异常：', e); try { console.error('页面错误:', page.errors.slice(-6)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
