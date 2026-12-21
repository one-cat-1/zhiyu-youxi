// 第三人称视角验收：V 切换、角色自身 GLB 与动作、移动/奔跑动画同步、镜头跟随与墙体/天花板避让、暂停菜单与持久化
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const { server, url } = await startServer(); const page = await launchPage(9461);
const ev = e => page.eval(e);
async function wait(expr, t = 7000, i = 100) { const s = Date.now(); while (Date.now() - s < t) { if (await ev(expr)) return true; await sleep(i); } return false; }
async function hideDust() { await ev('(()=>{const z=document.getElementById("zoneBanner"); if(z)z.classList.remove("show"); const t=document.getElementById("toasts"); if(t)t.innerHTML=""; const fx=document.getElementById("fxLayer"); if(fx)fx.innerHTML=""; const c=document.getElementById("caughtOverlay"); if(c)c.classList.remove("show"); const a=document.getElementById("chaseAlert"); if(a)a.classList.add("hidden"); const h=document.getElementById("fpMouseHint"); if(h)h.style.display="none";})()'); }
try {
  await page.goto(url); await sleep(450); await ev('localStorage.clear()'); await page.goto(url); await sleep(650);
  log('=== 1. 默认第一人称 & 选荷花少女进入游戏 ===');
  check(await ev('__WMRS__.get3DInfo().viewMode === "first" && __WMRS__.get3DInfo().three.viewMode === "first" && __WMRS__.get3DInfo().three.thirdPerson === false'), '默认视角为第一人称（runtime / Game3D 信息一致）');
  await ev('document.querySelector(\'[data-action="start-new"]\').click()'); await sleep(350);
  await ev('document.querySelector(\'.avatar-card[data-avatar="nv2"]\').click()'); await sleep(150);
  await ev('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(350);
  await ev('document.querySelector(\'[data-action="intro-enter"]\').click()'); await sleep(900);
  await wait('Game3D.info.frames > 10', 6000);
  check(await ev('__WMRS__.state.avatar === "nv2" && __WMRS__.avatarModelReady("nv2")'), '本局形象为荷花少女（你绑定骨骼动作的带动画 GLB 已就绪）');
  check(await ev('document.getElementById("viewState").textContent === "第一人称" && !document.getElementById("viewState").classList.contains("on")'), 'HUD 状态栏显示「第一人称」');
  await ev('(()=>{const s=__WMRS__.state; s.flashlight=true; s.battery=100;})()'); await sleep(350);
  check(await ev('__WMRS__.get3DInfo().three.thirdPerson === false && __WMRS__.runtime.cam3p === null'), '第一人称下没有第三人称相机数据');
  check(await ev('document.getElementById("fpCrosshair").classList.contains("hidden") === false'), '第一人称显示准星');

  log('\n=== 2. 按 V 切换到第三人称：自己的荷花少女 GLB 出现在镜头里 ===');
  await page.press('KeyV', 'v'); await sleep(650);
  const infoT = await ev('__WMRS__.get3DInfo()');
  const selfT = await ev('(()=>{const g=Game3D.engine.selfLayer.children[0]; return {vis:g.visible,avatar:g.userData.modelAvatar,status:g.userData.modelStatus,clip:g.userData.activeClip,actions:g.userData.actions?Object.keys(g.userData.actions).sort():[],mixerTime:g.userData.mixer?g.userData.mixer.time:0,tag:!!g.userData.tag,children:g.children.length};})()');
  const camT = infoT.three.cam3p || {};
  const camRel = await ev(`(()=>{const w=__WMRS__,s=w.state,p=s.player,feet=Game3D.worldPos(s.map,p.x,p.y,0),cam=Game3D.engine.camera.position; const bx=Math.sin(p.yaw),bz=Math.cos(p.yaw); const vx=cam.x-feet.x,vz=cam.z-feet.z; return {horiz:Math.hypot(vx,vz),dot:(vx*bx+vz*bz),feetY:feet.y,camY:cam.y,camX:cam.x,camZ:cam.z,fov:Game3D.engine.camera.fov,actualY:cam.y,dist:${JSON.stringify(camT.dist || 0)}};})()`);
  check(infoT.viewMode === 'third' && infoT.three.thirdPerson === true && !!(camT.x !== undefined), '按 V → 切换为第三人称（runtime.viewMode=third，Game3D.thirdPerson=true，存在 cam3p 位姿）', { viewMode: infoT.viewMode, third: infoT.three.thirdPerson });
  check(selfT.vis && selfT.avatar === 'nv2' && selfT.status === 'ready' && selfT.mixerTime > 0.05 && selfT.actions.join(',') === 'CrouchIdle,CrouchWalk,Idle,Jump,Run,Walk' && selfT.clip === 'Idle' && selfT.children === 1 && selfT.tag === false, '第三人称显示自己的角色：带骨骼动作的荷花少女 GLB 深克隆 + AnimationMixer，你的 6 个动作可用（Idle/Walk/Run/Jump/CrouchIdle/CrouchWalk），默认 Idle，无队友名牌', selfT);
  check(camRel.horiz > 1.8 && camRel.horiz < 3.4 && camRel.dot > 0.9 * camRel.horiz && camRel.camY > camRel.feetY + 0.3, '相机位于角色后上方（后退方向约 '+camRel.horiz.toFixed(2)+'m、高于脚底 '+ (camRel.camY-camRel.feetY).toFixed(2) +'m），正对角色上身', camRel);
  check(camRel.fov === 62, '第三人称使用 62° 视野（第一人称 72°），画面更适合看全身角色', camRel.fov);
  check(await ev('document.getElementById("viewState").textContent === "第三人称" && document.getElementById("viewState").classList.contains("on")'), 'HUD 状态栏切换为「第三人称」');
  check(await ev('document.getElementById("fpCrosshair").classList.contains("hidden") && Game3D.engine.arm.visible === false'), '第三人称隐藏第一人称准星与手臂遮挡，画面干净');
  await hideDust(); await sleep(350); await page.screenshot('tp-01-street-third');
  // 相机对象与逻辑位姿一致
  check(!!camT && Math.abs(camRel.actualY - camT.y) < 0.08 && Math.abs(camRel.camX - camT.x) < 0.08, 'Three.js 相机实际位置与逻辑 cam3p 位姿一致（每帧 lookAt 目标）');

  log('\n=== 3. 移动 / 奔跑 / 动作：自己的模型实时切换骨骼动画 ===');
  const p0 = await ev('({x:__WMRS__.state.player.x,y:__WMRS__.state.player.y})');
  await page.key('KeyW', 'w'); await sleep(600);
  const walkSt = await ev('(()=>{const w=__WMRS__,s=w.state; const g=Game3D.engine.selfLayer.children[0]; return {clip:g.userData.activeClip,moving:s.player.moving,running:w.runtime.myRunning,x:s.player.x,y:s.player.y,camFollow:Math.hypot(w.runtime.cam3p.x-Game3D.worldPos(s.map,s.player.x,s.player.y,0).x,w.runtime.cam3p.z-Game3D.worldPos(s.map,s.player.x,s.player.y,0).z)};})()');
  check(walkSt.moving && walkSt.clip === 'Walk' && walkSt.running === false && Math.hypot(walkSt.x - p0.x, walkSt.y - p0.y) > 20, '真实按住 W：第三人称角色前进，自身 GLB 播放 Walk 行走动画，相机跟随（保持水平距离）', walkSt);
  await hideDust(); await page.screenshot('tp-02-walk');
  await page.key('ShiftLeft', 'Shift'); await sleep(550);
  const runSt = await ev('(()=>{const w=__WMRS__,g=Game3D.engine.selfLayer.children[0]; return {clip:g.userData.activeClip,moving:w.state.player.moving,running:w.runtime.myRunning};})()');
  check(runSt.running && runSt.clip === 'Run', '按住 Shift+W：自身 GLB 切到 Run 奔跑动画', runSt);
  await page.key('ShiftLeft', 'Shift', { up: true }); await page.key('KeyW', 'w', { up: true }); await sleep(450);
  const idleSt = await ev('Game3D.engine.selfLayer.children[0].userData.activeClip');
  check(idleSt === 'Idle', '松开按键停止移动：自动淡回 Idle 待机');
  // 空格：跳跃 Jump（你的 GLB 里烘焙了蓄力/腾空/落地）
  await page.press('Space', ' '); await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "Jump"', 1500, 80);
  const jT = await ev('({clip:Game3D.engine.selfLayer.children[0].userData.activeClip,emote:__WMRS__.runtime.myEmote&&__WMRS__.runtime.myEmote.name,seq:__WMRS__.runtime.myEmoteSeq})');
  check(jT.clip === 'Jump' && jT.emote === 'Jump' && jT.seq >= 1, '按 空格：第三人称下自己的荷花少女播放你烘焙的 Jump 跳跃（单机也能直接看到动作）', jT);
  await hideDust(); await sleep(160); await page.screenshot('tp-jump');
  await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "Idle"', 3300, 100);
  // C：蹲下 CrouchIdle；蹲下移动 → CrouchWalk；再按 C 站起
  await page.press('KeyC', 'c'); await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "CrouchIdle"', 1500, 80); await sleep(250);
  const crouchT = await ev('({clip:Game3D.engine.selfLayer.children[0].userData.activeClip,crouch:__WMRS__.state.crouch})');
  check(crouchT.clip === 'CrouchIdle' && crouchT.crouch === true, '按 C 蹲下：自身模型切到你烘焙的 CrouchIdle 蹲姿', crouchT);
  await hideDust(); await page.screenshot('tp-crouchidle');
  await page.key('KeyW', 'w'); await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "CrouchWalk"', 1800, 80); await sleep(320);
  const crouchWalkT = await ev('({clip:Game3D.engine.selfLayer.children[0].userData.activeClip,crouch:__WMRS__.state.crouch,moving:__WMRS__.state.player.moving,running:__WMRS__.runtime.myRunning})');
  check(crouchWalkT.clip === 'CrouchWalk' && crouchWalkT.crouch && crouchWalkT.moving && crouchWalkT.running === false, '蹲下时按住 W 前进：自身模型自动切换到 CrouchWalk 蹲行动画（不播 Run）', crouchWalkT);
  await hideDust(); await page.screenshot('tp-crouchwalk');
  await page.key('KeyW', 'w', { up: true }); await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "CrouchIdle"', 1800, 80);
  await page.press('KeyC', 'c'); await wait('Game3D.engine.selfLayer.children[0].userData.activeClip === "Idle"', 1800, 80);
  check((await ev('({clip:Game3D.engine.selfLayer.children[0].userData.activeClip,crouch:__WMRS__.state.crouch})')).clip === 'Idle', '松开 W、再按 C 站起：回到 Idle 待机');

  log('\n=== 4. 公寓与街道：镜头跟随、墙体避障、楼板/天花板限制 ===');
  await ev('__WMRS__.teleport(300,3810,"apartment"); __WMRS__.state.flags.visited_apt=true; __WMRS__.runtime.invulnT=99999; __WMRS__.state.flashlight=true; __WMRS__.state.battery=100; __WMRS__.setLook(-0.5,0.05);'); await sleep(900);
  const aptInfo = await ev('(()=>{const w=__WMRS__,i=w.get3DInfo(),s=w.state,g=Game3D.engine.selfLayer.children[0]; const feet=Game3D.worldPos(s.map,s.player.x,s.player.y,0); return {map:s.map,view:i.viewMode,third:i.three.thirdPerson,cam3p:i.three.cam3p,selfVis:i.three.selfVisible,selfAvatar:g.userData.modelAvatar,selfStatus:g.userData.modelStatus,clip:g.userData.activeClip,feetY:feet.y,modelY:g.position.y,camY:Game3D.engine.camera.position.y};})()');
  check(aptInfo.map === 'apartment' && aptInfo.third && aptInfo.selfVis && aptInfo.selfAvatar === 'nv2' && aptInfo.selfStatus === 'ready' && aptInfo.cam3p.dist >= 1.2 && aptInfo.camY > aptInfo.feetY + 0.25, '传送进 1044 公寓后第三人称视角保持并跟随：自己仍是荷花少女 GLB，镜头在室内落在有效距离与高度内', { dist: aptInfo.cam3p && aptInfo.cam3p.dist, camY: aptInfo.camY, feetY: aptInfo.feetY });
  await hideDust(); await sleep(250); await page.screenshot('tp-03-apartment');
  // 垂直角度限制：猛看下方/上方，相机不会穿过楼板或天花板
  await ev('__WMRS__.setLook(0.1, -1.5)'); await sleep(500);
  const down = await ev('(()=>{const c=__WMRS__.runtime.cam3p; return {y:c.y,feet:Game3D.worldPos("apartment",__WMRS__.state.player.x,__WMRS__.state.player.y,0).y,pitch:__WMRS__.state.player.pitch,dist:c.dist};})()');
  check(down.pitch >= -0.99 && down.y <= down.feet + 2.75 && down.y >= down.feet + 0.25, '向下看时镜头升高但被限制在天花板以下（不穿出屋顶）', down);
  await ev('__WMRS__.setLook(0.1, 1.5)'); await sleep(500);
  const up = await ev('(()=>{const c=__WMRS__.runtime.cam3p; return {y:c.y,feet:Game3D.worldPos("apartment",__WMRS__.state.player.x,__WMRS__.state.player.y,0).y,pitch:__WMRS__.state.player.pitch,dist:c.dist};})()');
  check(up.pitch <= 0.63 && up.y >= up.feet + 0.25 && up.y <= up.feet + 2.75, '向上看时镜头降低但被限制在楼板以上（不穿入地面）', up);
  // 靠墙/背对墙：后退射线遇碰撞立即缩短镜头臂
  await ev('__WMRS__.teleport(300,3810,"apartment"); __WMRS__.setLook(0.1, 0.0); __WMRS__.state.player.yaw = Math.PI; __WMRS__.state.player.dirX = 0; __WMRS__.state.player.dirY = 1;'); await sleep(700);
  const wall = await ev('(()=>{const w=__WMRS__,c=w.runtime.cam3p,s=w.state,p=s.player; return {dist:c.dist,desired:c.desired,px:c.px,py:c.py,camBlocked:w.collidesAt(c.px,c.py,6,s.map),selfVis:Game3D.engine.selfLayer.children[0].visible,camY:c.y,feet:Game3D.worldPos(s.map,p.x,p.y,0).y};})()');
  check(wall.dist < wall.desired && wall.camBlocked === false && wall.dist >= 0.2, '背靠墙体时镜头臂立即缩短，相机落点不在碰撞体内（不穿墙/不卡进墙里）', wall);
  // 公寓内第一/第三人称互切：手电开着时第一人称显示手臂，第三人称隐藏手臂
  await page.press('KeyV', 'v'); await sleep(550);
  const aptFirst = await ev('(()=>{const w=__WMRS__,s=w.state,feet=Game3D.worldPos(s.map,s.player.x,s.player.y,0); return {mode:w.runtime.viewMode,arm:Game3D.engine.arm.visible,cross:!document.getElementById("fpCrosshair").classList.contains("hidden"),selfVis:Game3D.engine.selfLayer.children[0].visible,fov:Game3D.engine.camera.fov,eyeH:Game3D.engine.camera.position.y-feet.y};})()');
  check(aptFirst.mode === 'first' && aptFirst.arm === true && aptFirst.cross === true && aptFirst.selfVis === false && aptFirst.fov === 72 && Math.abs(aptFirst.eyeH - 1.62) < 0.12, '公寓内切回第一人称：手电手臂恢复、准星恢复、自身模型隐藏、相机回到约 1.62m 眼高、FOV 72°', aptFirst);
  await page.press('KeyV', 'v'); await sleep(550);
  const aptThird = await ev('({mode:__WMRS__.runtime.viewMode,arm:Game3D.engine.arm.visible,cross:!document.getElementById("fpCrosshair").classList.contains("hidden"),third:__WMRS__.get3DInfo().three.thirdPerson})');
  check(aptThird.mode === 'third' && aptThird.third && aptThird.arm === false && aptThird.cross === false, '公寓内再切第三人称：即使手电开启也隐藏第一人称手臂与准星，第三人称相机生效', aptThird);
  // 换到表世界
  await ev('__WMRS__.teleport(235,560,"realworld"); __WMRS__.setLook(0,0.06);'); await sleep(800);
  const rw = await ev('(()=>{const i=__WMRS__.get3DInfo(); return {map:__WMRS__.state.map,third:i.three.thirdPerson,cam:i.three.cam3p,info:i.three};})()');
  check(rw.map === 'realworld' && rw.third && rw.cam && rw.cam.dist > 2.0 && rw.info.calls > 25, '切回表世界后第三人称镜头仍然生效：角色 + 北街 3D 场景正常渲染（draw calls 正常）', { map: rw.map, dist: rw.cam && rw.cam.dist, calls: rw.info.calls });
  await hideDust(); await sleep(300); await page.screenshot('tp-04-realworld');

  log('\n=== 5. 切回第一人称、暂停菜单、视角持久化 ===');
  await page.press('KeyV', 'v'); await sleep(600);
  const back = await ev('(()=>{const w=__WMRS__,i=w.get3DInfo(),s=w.state,feet=Game3D.worldPos(s.map,s.player.x,s.player.y,0),cam=Game3D.engine.camera.position; return {mode:w.runtime.viewMode,third:i.three.thirdPerson,cam3p:w.runtime.cam3p,fov:Game3D.engine.camera.fov,selfVis:Game3D.engine.selfLayer.children[0].visible,crossHidden:document.getElementById("fpCrosshair").classList.contains("hidden"),arm:Game3D.engine.arm.visible,eyeH:cam.y-feet.y,hud:document.getElementById("viewState").textContent};})()');
  check(back.mode === 'first' && back.third === false && back.cam3p === null && back.fov === 72 && back.selfVis === false && back.crossHidden === false && back.hud === '第一人称' && Math.abs(back.eyeH - 1.68) < 0.12, '再按 V 切回第一人称：相机回到眼睛高度（约 1.68m）、FOV 回到 72°、准星恢复、自己的角色隐藏、HUD 显示第一人称（表世界无手电）', back);
  await page.press('Escape', 'Escape'); await sleep(350);
  const pauseBtn = await ev('(()=>{const b=document.querySelector(\'[data-action="toggle-view"]\'); return {exists:!!b,text:b&&b.textContent};})()');
  check(pauseBtn.exists && pauseBtn.text.includes('当前：第一人称'), '暂停菜单提供「切换视角」按钮并显示当前为第一人称', pauseBtn);
  await ev('document.querySelector(\'[data-action="toggle-view"]\').click()'); await sleep(300);
  const pauseBtn2 = await ev('(()=>{const b=document.querySelector(\'[data-action="toggle-view"]\'); return {text:b&&b.textContent,mode:__WMRS__.runtime.viewMode,modal:__WMRS__.ui.modal&&__WMRS__.ui.modal.type};})()');
  check(pauseBtn2.mode === 'third' && pauseBtn2.modal === 'pause' && pauseBtn2.text.includes('当前：第三人称'), '在暂停菜单点击按钮 → 立即切到第三人称，按钮文字更新，暂停菜单保持打开', pauseBtn2);
  await page.press('Escape', 'Escape'); await sleep(600);
  await hideDust(); await sleep(250); await page.screenshot('tp-05-paused-to-third');
  const pausedResume = await ev('({mode:__WMRS__.runtime.viewMode,third:__WMRS__.get3DInfo().three.thirdPerson,dist:__WMRS__.runtime.cam3p&&__WMRS__.runtime.cam3p.dist})');
  check(pausedResume.mode === 'third' && pausedResume.third && pausedResume.dist > 1.5, '关闭暂停继续游戏：第三人称相机立即生效并跟随', pausedResume);
  // 持久化：刷新后仍记住第三人称
  await page.goto(url); await sleep(800);
  const persisted = await ev('({mode:__WMRS__.get3DInfo().viewMode,saved:localStorage.getItem("wmrs_view_mode_v1")})');
  check(persisted.mode === 'third' && persisted.saved === 'third', '视角偏好写入 localStorage（wmrs_view_mode_v1），刷新/重开后仍保持第三人称', persisted);
  await ev('__WMRS__.setViewMode("first",{silent:true})'); await sleep(200);
  check((await ev('__WMRS__.runtime.viewMode')) === 'first' && (await ev('localStorage.getItem("wmrs_view_mode_v1")')) === 'first', 'setViewMode("first") 可静默切回第一人称并更新持久化偏好');
  check(page.errors.length === 0, '第三人称验收全程无 JavaScript 运行时错误', page.errors.slice(0, 5));
} catch (e) {
  fail++; log('  ✗ 第三人称验收异常：' + (e && e.stack || e));
  try { log('STATE ' + JSON.stringify(await ev('(()=>{const w=__WMRS__; return {screen:w.ui.screen,mode:w.runtime.viewMode,cam3p:w.runtime.cam3p,info:w.get3DInfo().three};})()'))); log('ERRORS ' + JSON.stringify(page.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n第三人称视角验收：${pass} 通过 / ${fail} 失败` + (page.errors.length ? ` / 运行时错误 ${page.errors.length}` : ''));
  fs.writeFileSync(path.join(ROOT, 'tests/thirdperson-last.log'), lines.join('\n') + '\n' + (page.errors.length ? '\nERRORS:\n' + page.errors.join('\n') : ''), 'utf8');
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
  if (fail > 0 || page.errors.length > 0) process.exitCode = 1;
}
