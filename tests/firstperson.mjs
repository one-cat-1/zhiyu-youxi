// 第一人称 3D 专项验收：WebGL/Three.js 场景、鼠标拖动环视、相对视角移动、镜头高度沿楼梯连续、HUD 指针提示
import fs from 'node:fs'; import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9364);
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
async function holdUntil(code, key, expr, timeout = 5000) { await page.key(key === 's' ? 'KeyS' : code, key); const t = Date.now(); while (Date.now() - t < timeout) { await sleep(45); if (await ev(expr)) break; } await page.key(key === 's' ? 'KeyS' : code, key, { up: true }); await sleep(160); }
try {
  await page.goto(url); await sleep(550); await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  check(await ev('window.Game3D && window.THREE && window.THREE.REVISION === "128"'), 'Three.js r128 已从本地 vendor 加载');
  check(await ev('!document.getElementById("scene3d").classList.contains("hidden") === false'), '标题阶段 3D 画布隐藏（仍显示 2D 标题插画）');
  await page.realClick('[data-action="start-new"]'); await sleep(300); await page.eval('(()=>{const b=document.querySelector(\'[data-action="avatar-confirm"]\'); if(b) b.click();})()'); await sleep(250); await page.realClick('[data-action="intro-enter"]'); await sleep(1100);
  for (let _i = 0; _i < 80; _i++) { if ((await ev('Game3D.info.frames')) > 8) break; await sleep(100); }
  let info = await ev('(()=>{const w=window.__WMRS__;return {use3D:w.get3DInfo().use3D,map:w.state.map,canvas3d:!document.getElementById("scene3d").classList.contains("hidden"),canvas2d:!document.getElementById("game").classList.contains("hidden"),three:window.Game3D.info,hint:!document.getElementById("fpMouseHint").classList.contains("hidden"),cross:!document.getElementById("fpCrosshair").classList.contains("hidden")}})()');
  check(info.use3D && info.three && !info.three.error, '游戏进入第一人称 WebGL 模式且无渲染错误', info.three);
  check(info.map === 'realworld' && info.canvas3d && !info.canvas2d, '游戏阶段显示 #scene3d，隐藏旧 2D 场景画布');
  check(info.three.calls > 30 && info.three.calls < 600 && info.three.frames > 3, '表世界 3D 场景有真实 draw call 与帧更新', { calls: info.three.calls, frames: info.three.frames });
  check(info.hint && info.cross, '未锁定鼠标时显示“点击画面”提示与准星');
  await page.screenshot('fp-01-realworld');
  // 鼠标拖动回退环视（无需指针锁定也能验证输入链路）
  const yaw0 = await ev('window.__WMRS__.state.player.yaw');
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 720, y: 450, button: 'left', clickCount: 1 });
  await sleep(60);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 760, y: 458, button: 'left', buttons: 1 });
  await sleep(45);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800, y: 466, button: 'left', buttons: 1 });
  await sleep(45);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 880, y: 480, button: 'left', buttons: 1 });
  await sleep(60);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 880, y: 480, button: 'left', clickCount: 1 });
  await sleep(200);
  const look = await ev('(()=>{const p=window.__WMRS__.state.player;return {yaw:p.yaw,pitch:p.pitch,dirX:p.dirX,dirY:p.dirY}})()');
  check(Math.abs(yaw0) < 0.0001 && look.yaw < -0.25, '在3D画面上按住左键拖动，镜头水平转角 yaw 随鼠标右移而改变', look);
  check(look.pitch < -0.02, '鼠标下移时镜头俯仰 pitch 改变并受范围限制', look.pitch);
  // 鼠标灵敏度：同一段拖动在 2.0× 下转角约为 1.0× 的两倍（设置存 wmrs_look_v1）
  await ev('window.__WMRS__.setLook(0,0); window.__WMRS__.setLookSens(2)');
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 720, y: 450, button: 'left', clickCount: 1 });
  await sleep(60);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 760, y: 458, button: 'left', buttons: 1 });
  await sleep(45);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800, y: 466, button: 'left', buttons: 1 });
  await sleep(45);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 880, y: 480, button: 'left', buttons: 1 });
  await sleep(60);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 880, y: 480, button: 'left', clickCount: 1 });
  await sleep(200);
  const look2 = await ev('(()=>{const p=window.__WMRS__.state.player; return {yaw:p.yaw, pitch:p.pitch, sens:window.__WMRS__.getLookSens(), saved:JSON.parse(localStorage.getItem("wmrs_look_v1")||"null")};})()');
  check(look2.sens === 2 && look2.saved && look2.saved.sens === 2, 'setLookSens(2) 写入 localStorage（wmrs_look_v1）', look2.saved);
  check(Math.abs(look2.yaw / look.yaw - 2) < 0.02, '鼠标灵敏度 2.0× 下同一段拖动转角约为 1.0× 的两倍', { base: look.yaw, double: look2.yaw });
  await ev('(()=>{const w=window.__WMRS__; w.setLookSens(1); w.setLook(' + look.yaw + ',' + look.pitch + ');})()');
  const p0 = await ev('(()=>({x:window.__WMRS__.state.player.x,y:window.__WMRS__.state.player.y}))()');
  await holdUntil('KeyW', 'w', `window.__WMRS__.state.player.x > ${p0.x + 18}`, 2500);
  const p1 = await ev('(()=>({x:window.__WMRS__.state.player.x,y:window.__WMRS__.state.player.y,yaw:window.__WMRS__.state.player.yaw}))()');
  check(p1.x > p0.x + 15 && p1.y < p0.y - 5, '按 W 沿当前视线方向前进（右转后同时向东、向北移动）', { from: p0, to: p1 });
  const p2 = await ev('(()=>({x:window.__WMRS__.state.player.x,y:window.__WMRS__.state.player.y}))()');
  await holdUntil('KeyS', 's', `window.__WMRS__.state.player.y > ${p2.y + 10}`, 2200);
  const p3 = await ev('(()=>({x:window.__WMRS__.state.player.x,y:window.__WMRS__.state.player.y}))()');
  check(p3.y > p2.y + 6, '按 S 沿视线后退', { from: p2, to: p3 });
  await ev('window.__WMRS__.setLook(0,0)');
  // 界面打开时释放鼠标锁定与准星/提示
  await page.press('Tab', 'Tab'); await sleep(300);
  const ui1 = await ev('(()=>({modal:window.__WMRS__.ui.modal&&window.__WMRS__.ui.modal.type,hint:!document.getElementById("fpMouseHint").classList.contains("hidden"),cross:!document.getElementById("fpCrosshair").classList.contains("hidden"),prompt:!document.getElementById("fpPrompt").classList.contains("hidden")}))()');
  check(ui1.modal === 'journal' && !ui1.hint && !ui1.cross && !ui1.prompt, '打开手记时隐藏准星 / 移动提示 / 交互提示，鼠标交给 UI', ui1);
  await page.press('Escape', 'Escape'); await sleep(350);
  const ui2 = await ev('(()=>({modal:!!window.__WMRS__.ui.modal,hint:!document.getElementById("fpMouseHint").classList.contains("hidden"),cross:!document.getElementById("fpCrosshair").classList.contains("hidden")}))()');
  check(!ui2.modal && ui2.hint && ui2.cross, '关闭手记后恢复第一人称准星与点击锁定提示', ui2);
  // 交互提示 DOM：站到魏父旁
  await ev('(()=>{const w=window.__WMRS__;w.teleport(1910,468);w.runtime.invulnT=99999;w.updateHUD(true);})()'); await sleep(450);
  const pr = await ev('(()=>({hidden:document.getElementById("fpPrompt").classList.contains("hidden"),text:document.getElementById("fpPromptText").textContent,near:window.__WMRS__.runtime.nearest&&window.__WMRS__.runtime.nearest.id}))()');
  check(!pr.hidden && pr.text.includes('魏有福的父亲'), '靠近 NPC 时 #fpPrompt 显示交互文案', pr);
  // 进入里世界：WebGL 场景切换 + 楼梯镜头连续
  await ev('window.__WMRS__.teleport(300,3830,"apartment"); window.__WMRS__.state.flags.visited_apt=true; window.__WMRS__.state.flags.tv_done=true;'); await sleep(1100);
  info = await ev('(()=>{const w=window.__WMRS__,g=window.Game3D;return {map:w.state.map,three:g.info,camY:g.engine.camera.position.y,floor:g.info.floor}})()');
  check(info.map === 'apartment' && info.three.map === 'apartment' && !info.three.error, '切换到里世界公寓 3D 场景且无渲染错误', info.three);
  check(info.three.calls < 600, '公寓分层剔除后 draw call 保持轻量', info.three.calls);
  check(Math.abs(info.camY - (9.9 + 1.62)) < 0.12 && info.floor === 4, '4F 1044 镜头眼高 = 楼层基座 + 1.62m（含轻微呼吸 bob）', { camY: info.camY, floor: info.floor });
  const cams = {};
  for (const [name, x, y] of [['stairs_3700', 1176, 3700], ['stairs_3601', 1176, 3601], ['landing_5f_end', 1176, 3599], ['hall_5f', 1176, 3465], ['hall_4f', 1176, 4070], ['top_of_9f_flight', 1176, 601], ['10f_landing', 1176, 470]]) {
    await ev(`window.__WMRS__.teleport(${x},${y})`); await sleep(180); cams[name] = await ev('window.Game3D.engine.camera.position.y');
  }
  check(cams.stairs_3700 > 9.9 + 1.62 + 1.5, '玩家在4F→5F楼梯段时镜头随坡度升高', cams.stairs_3700);
  check(Math.abs(cams.stairs_3601 - cams.landing_5f_end) < 0.06, '穿过 4F/5F 楼层边界的楼梯时镜头高度连续，不瞬移高度', { a: cams.stairs_3601, b: cams.landing_5f_end });
  check(Math.abs(cams.hall_4f - cams.hall_5f) > 3.0, '四楼与五楼走廊镜头高度相差一个层高（3.3m）', { f4: cams.hall_4f, f5: cams.hall_5f });
  check(Math.abs(cams.top_of_9f_flight - (9.0 * 3.3 + 1.62)) < 0.12, '9F 楼梯顶端抵达 10F 基准高度', { cam: cams.top_of_9f_flight, expect: 9.0 * 3.3 + 1.62 });
  check(Math.abs(cams['10f_landing'] - (9.0 * 3.3 + 1.62)) < 0.12, '10F 楼梯平台处于第10层基准高度', { cam: cams['10f_landing'], expect: 9.0 * 3.3 + 1.62 });
  check(await ev('window.__WMRS__.collidesAt(1176,412,13,"apartment") === true'), '10F 楼梯井北端封墙阻止继续向上（没有11楼）');
  // ===== 对话 / 模态框结束后自动接回鼠标锁定（用假 Pointer Lock 驱动真实状态机；无头 Edge 本身不授予真实锁定）=====
  await ev(`(()=>{
    const c=document.getElementById('scene3d'); window.__lockCalls=0; window.__fakeLock=false; window.__lockDefineErr=null;
    try { Object.defineProperty(document,'pointerLockElement',{configurable:true,get(){return window.__fakeLock?c:null;}}); } catch(e){ window.__lockDefineErr=String(e); }
    c.requestPointerLock = function(){ window.__lockCalls++; const p=Promise.resolve(); if(!window.__fakeLock){ setTimeout(()=>{ window.__fakeLock=true; document.dispatchEvent(new Event('pointerlockchange')); },10); } return p; };
    document.exitPointerLock = function(){ if(window.__fakeLock){ window.__fakeLock=false; setTimeout(()=>document.dispatchEvent(new Event('pointerlockchange')),10); } };
  })()`);
  check(!(await ev('window.__lockDefineErr')), '测试替身：在页面内模拟 Pointer Lock 的成功/退出事件');
  await ev('window.__WMRS__.requestPointerLock()'); await sleep(80);
  let lk = await ev('(()=>({locked:__WMRS__.get3DInfo().pointerLocked,calls:window.__lockCalls,hintHidden:document.getElementById("fpMouseHint").classList.contains("hidden")}))()');
  check(lk.locked && lk.calls === 1 && lk.hintHidden, '点在画面上锁定鼠标后，“点击画面”提示隐藏', lk);
  // 1) 普通对话：打开时释放并记住恢复意图，最后一句结束后自动重新锁定
  await ev('window.__WMRS__.startDialog("回归测试", ["第一句话。", "第二句话。"])'); await sleep(90);
  let dl = await ev('(()=>({screen:__WMRS__.ui.screen,locked:__WMRS__.get3DInfo().pointerLocked,want:__WMRS__.runtime.wantResumeLock,hintHidden:document.getElementById("fpMouseHint").classList.contains("hidden")}))()');
  check(dl.screen === 'dialog' && !dl.locked && dl.want === true && dl.hintHidden, '打开对话：释放鼠标锁定、弹出鼠标交给界面，并记住稍后自动恢复', dl);
  const callsBeforeDialogEnd = await ev('window.__lockCalls');
  for (let i = 0; i < 12; i++) { if (await ev('window.__WMRS__.ui.screen !== "dialog"')) break; await ev('window.__WMRS__.advanceDialog()'); await sleep(25); }
  await sleep(140);
  let de = await ev('(()=>({screen:__WMRS__.ui.screen,locked:__WMRS__.get3DInfo().pointerLocked,want:__WMRS__.runtime.wantResumeLock,calls:window.__lockCalls,hintHidden:document.getElementById("fpMouseHint").classList.contains("hidden"),cross:!document.getElementById("fpCrosshair").classList.contains("hidden")}))()');
  check(de.screen === 'playing' && de.locked === true && de.calls === callsBeforeDialogEnd + 1 && de.want === false, '对话最后一句结束后自动重新请求并恢复鼠标锁定', de);
  check(de.hintHidden && de.cross, '自动恢复锁定后不再显示“点击画面，开始第一人称探索”，准星直接恢复', de);
  // 2) 对话 onEnd 紧接着弹出下一段对话：中间不能抢锁/闪烁，只在最后一段结束后锁定
  await ev('window.__WMRS__.startDialog("甲", ["第一段。"], ()=>window.__WMRS__.startDialog("乙", ["第二段。"]))'); await sleep(80);
  const callsBeforeChain = await ev('window.__lockCalls');
  for (let i = 0; i < 12; i++) { const st = await ev('(()=>({screen:__WMRS__.ui.screen,speaker:__WMRS__.ui.dialog&&__WMRS__.ui.dialog.speaker}))()'); if (st.screen === 'dialog' && st.speaker === '乙') break; await ev('window.__WMRS__.advanceDialog()'); await sleep(25); }
  await sleep(80);
  let ch = await ev('(()=>({screen:__WMRS__.ui.screen,speaker:__WMRS__.ui.dialog&&__WMRS__.ui.dialog.speaker,locked:__WMRS__.get3DInfo().pointerLocked,calls:window.__lockCalls,want:__WMRS__.runtime.wantResumeLock}))()');
  check(ch.screen === 'dialog' && ch.speaker === '乙' && !ch.locked && ch.calls === callsBeforeChain, '对话 onEnd 直接接下一段对话时不会中途抢锁或闪烁', ch);
  for (let i = 0; i < 12; i++) { if (await ev('window.__WMRS__.ui.screen !== "dialog"')) break; await ev('window.__WMRS__.advanceDialog()'); await sleep(25); }
  await sleep(140);
  let ch2 = await ev('(()=>({screen:__WMRS__.ui.screen,locked:__WMRS__.get3DInfo().pointerLocked,calls:window.__lockCalls,want:__WMRS__.runtime.wantResumeLock}))()');
  check(ch2.screen === 'playing' && ch2.locked === true && ch2.calls === callsBeforeChain + 1 && ch2.want === false, '连锁对话只在真正回到可操作状态时锁定一次', ch2);
  // 3) 手记等模态框关闭后同样自动恢复锁定
  const callsBeforeModal = await ev('window.__lockCalls');
  await ev('window.__WMRS__.openJournal()'); await sleep(110);
  let ml = await ev('(()=>({modal:!!__WMRS__.ui.modal,locked:__WMRS__.get3DInfo().pointerLocked,want:__WMRS__.runtime.wantResumeLock}))()');
  check(ml.modal && !ml.locked && ml.want === true, '打开手记：释放锁定并记住恢复意图', ml);
  await page.press('Escape', 'Escape'); await sleep(160);
  let mc = await ev('(()=>({modal:!!__WMRS__.ui.modal,locked:__WMRS__.get3DInfo().pointerLocked,calls:window.__lockCalls,want:__WMRS__.runtime.wantResumeLock,hintHidden:document.getElementById("fpMouseHint").classList.contains("hidden")}))()');
  check(!mc.modal && mc.locked === true && mc.calls === callsBeforeModal + 1 && mc.want === false && mc.hintHidden, '关闭手记后自动恢复鼠标锁定并隐藏点击提示', mc);
  // 4) 玩家主动退出锁定（Esc / exitPointerLock）后，不应被自动抢回；提示重新出现
  const callsBeforeManualExit = await ev('window.__lockCalls');
  await ev('document.exitPointerLock()'); await sleep(100);
  let me = await ev('(()=>({locked:__WMRS__.get3DInfo().pointerLocked,want:__WMRS__.runtime.wantResumeLock,calls:window.__lockCalls,hintHidden:document.getElementById("fpMouseHint").classList.contains("hidden")}))()');
  check(!me.locked && me.want === false && me.calls === callsBeforeManualExit && me.hintHidden, '主动释放锁定后不会被自动抢锁，也不会重复弹出首次引导大卡片（底栏仍常驻点击锁定提示）', me);
  // 里世界截图（隐藏提示用于展示；真实点击锁定后才隐藏）
  await ev('window.__WMRS__.teleport(860,4070,"apartment"); window.__WMRS__.setLook(-1.3,0.03); window.__WMRS__.runtime.invulnT=99999; document.getElementById("toasts").innerHTML=""; document.getElementById("zoneBanner").classList.remove("show"); document.getElementById("fpMouseHint").style.display="none";'); await sleep(600); await page.screenshot('fp-02-apartment-hall');
  await ev('window.__WMRS__.teleport(1176,3840,"apartment"); window.__WMRS__.setLook(0,0.22);'); await sleep(500); await page.screenshot('fp-03-stairs');
  check(page.errors.length === 0, '第一人称专项测试无运行时错误', page.errors.slice(0, 4));
} catch (e) { fail++; log('  ✗ 第一人称测试异常：' + (e && e.stack || e)); try { log('STATE ' + JSON.stringify(await ev('(()=>{const w=window.__WMRS__;return {map:w.state.map,p:w.state.player,info:w.get3DInfo(),modal:w.ui.modal&&w.ui.modal.type}})()'))); } catch (e2) {} try { log('ERRORS ' + JSON.stringify(page.errors.slice(0, 4))); } catch (e2) {} }
finally {
  log(`\n第一人称 3D 专项：${pass} 通过 / ${fail} 失败` + (page.errors.length ? ` / 运行时错误 ${page.errors.length}` : ''));
  fs.writeFileSync(path.join(ROOT, 'tests/firstperson-last.log'), lines.join('\n') + '\n' + (page.errors.length ? '\nERRORS:\n' + page.errors.join('\n') : ''), 'utf8');
  await page.close(); server.close();
  if (fail > 0 || page.errors.length > 0) process.exitCode = 1;
}
