// 「荷花少女」用户骨骼动作版 GLB 接入验收：GLB 静态结构 / 试衣镜动作预览 / 联机队友实时骨骼动画（Idle/Walk/Run/Jump/CrouchIdle/CrouchWalk）
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const PORT = 8799, MP_URL = `http://127.0.0.1:${PORT}/index.html`;
const A = await launchPage(9451); let B = null;
const evA = e => A.eval(e);
async function wait(pg, expr, t = 8000, i = 100) { const s = Date.now(); while (Date.now() - s < t) { if (await pg.eval(expr)) return true; await sleep(i); } return false; }
try {
  log('=== 1. GLB 静态结构：用户绑定骨骼动作的 GLB → 游戏优化模型 ===');
  const glbPath = path.join(ROOT, 'game/assets/models/players/nv2.glb');
  check(fs.existsSync(glbPath), 'game/assets/models/players/nv2.glb 存在');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/assets/models/players/manifest.json'), 'utf8'));
  const mm = manifest.models && manifest.models.nv2;
  check(!!(mm && mm.ready === true && mm.file === 'nv2.glb' && mm.joints === 8 && /荷花少女已做骨骼和动作可复用\.zip/.test(mm.sourceZip || '')), 'manifest.json 登记 nv2=ready：指向游戏版 nv2.glb，来源为用户的「荷花少女已做骨骼和动作可复用.zip」', { joints: mm && mm.joints, source: mm && mm.sourceZip });
  check(fs.existsSync(path.join(ROOT, mm.sourceZip)), '用户提供的原始 zip 保留在工作区（未改动）');
  const data = fs.readFileSync(glbPath); const magic = data.slice(0, 4).toString(), version = data.readUInt32LE(4), total = data.readUInt32LE(8);
  let off = 12, json = null; const chunks = [];
  while (off < total) { const len = data.readUInt32LE(off), type = data.readUInt32LE(off + 4); chunks.push({ len, type }); if (type === 0x4E4F534A) json = JSON.parse(data.slice(off + 8, off + 8 + len).toString('utf8')); off += 8 + len; }
  const prim = json.meshes[0].primitives[0]; const tris = json.accessors[prim.indices].count / 3; const pos = json.accessors[prim.attributes.POSITION];
  const animNames = json.animations.map(a => a.name).sort(); const durOf = a => Math.max(...a.samplers.map(s => json.accessors[s.input].max[0]));
  check(magic === 'glTF' && version === 2 && chunks.some(c => c.type === 0x004E4942) && chunks.length === 2, '合法 glTF 2.0 二进制（JSON + BIN 两个块）', { magic, version, chunks: chunks.length });
  check(tris >= 18000 && tris <= 25000 && data.length < 3 * 1024 * 1024, '减面到游戏级：约 2.18 万三角面，整包 < 3MB（用户原 GLB 46.8MB / 约 99.7 万面）', { tris, bytes: data.length });
  check(data.length === mm.bytes, 'manifest.json 记录的字节数与实际 nv2.glb 一致', { manifest: mm.bytes, actual: data.length });
  check(prim.attributes.JOINTS_0 !== undefined && prim.attributes.WEIGHTS_0 !== undefined && prim.attributes.TEXCOORD_0 !== undefined && prim.attributes.NORMAL !== undefined, '网格带骨骼索引/权重/UV/法线（可蒙皮、可贴图）', Object.keys(prim.attributes));
  const joints = json.skins[0].joints.map(i => json.nodes[i].name); const expJoints = ['Hips', 'Spine', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L'];
  check(json.skins && json.skins.length === 1 && json.skins[0].joints.length === 8 && expJoints.every(n => joints.includes(n)), '保留用户原始 8 骨骼骨架：Hips / Spine / UpperLeg.R·LowerLeg.R·Foot.R / UpperLeg.L·LowerLeg.L·Foot.L', joints);
  const expDur = { Idle: 4.167, Walk: 0.75, Run: 0.5, Jump: 1.042, CrouchIdle: 2.083, CrouchWalk: 0.875 };
  const durOk = Object.keys(expDur).every(n => { const a = json.animations.find(a => a.name === n); return a && Math.abs(durOf(a) - expDur[n]) < 0.09; });
  check(['CrouchIdle', 'CrouchWalk', 'Idle', 'Jump', 'Run', 'Walk'].every(n => animNames.includes(n)) && json.animations.length === 6 && json.animations.every(a => a.channels.length >= 24) && durOk, '保留用户 6 组动作：Idle / Walk / Run / Jump / CrouchIdle / CrouchWalk，时长与原始一致（约 4.17 / 0.75 / 0.50 / 1.04 / 2.08 / 0.875 秒），位移+旋转完整通道', Object.fromEntries(json.animations.map(a => [a.name, +durOf(a).toFixed(2)])));
  check(!json.extensionsRequired && !json.extensionsUsed && json.images.length === 1 && json.images[0].mimeType === 'image/jpeg' && json.bufferViews[json.images[0].bufferView].byteLength < 500 * 1024, '无任何 glTF 扩展依赖；单张 1024 烘焙底色 JPEG（<500KB），可直接被本地 Three r128 GLTFLoader 加载', { ext: json.extensionsUsed || null, images: json.images.length });
  const extBone = json.nodes.filter(n => n.mesh !== undefined); const rootNode = json.nodes.find(n => (n.children || []).includes(extBone[0] && json.nodes.indexOf(extBone[0])));
  check(extBone.length === 1 && pos.max[1] > 1.5 && pos.max[1] < 1.7 && rootNode && rootNode.scale && Math.abs(rootNode.scale[0] - 1.327) < 0.02, '尺度归一为 1.58m（原模型 1.19m，骨架根节点统一缩放 1.327 倍，跳跃位移同步等比缩放），脚底 y≈0', { maxY: pos.max[1], scale: rootNode && rootNode.scale });

  log('\n=== 2. 动作试衣镜（单机也能看到真实模型和动作） ===');
  const { server, url } = await startServer();
  await A.goto(url); await sleep(400); await evA('localStorage.clear()'); await A.goto(url); await sleep(700);
  check(await evA('!!(window.AVATAR_MODELS && AVATAR_MODELS.nv2 && AVATAR_MODELS.nv2.ready) && AVATAR_MODELS.nv2.animations.join(",") === "Idle,Walk,Run,Jump,CrouchIdle,CrouchWalk"'), '页面经 http 启动后加载模型清单：nv2=ready，动作列表为新 6 组');
  await evA('document.querySelector(\'[data-action="title-avatar"]\').click()'); await sleep(500);
  const tags = await evA('Array.from(document.querySelectorAll(".avatar-model-tag")).map(e=>e.textContent)');
  check(tags[1] === '混元3D模型已接入' && tags[3] === '3D 模型已接入 · 静态' && tags[0].includes('初始内置模型') && tags[2].includes('初始内置模型'), '形象选择：荷花少女卡片显示「混元3D模型已接入」，星辉少年卡片显示已接入静态 3D 模型，未接入的两套仍诚实标注初始内置低模', tags);
  check(await evA('GameData.AVATARS.find(a=>a.id==="nv2").name === "荷花少女" && GameData.AVATARS.find(a=>a.id==="nv2").desc.includes("8 根骨骼")'), '荷花少女形象名称与描述更新为你的 8 骨骼 / 6 动作版本');
  await evA('document.querySelector(\'.avatar-card[data-avatar="nv2"]\').click()'); await sleep(180);
  await evA('document.querySelector(\'[data-action="avatar-preview-open"]\').click()'); await sleep(350);
  const gotGlb = await wait(A, 'window.__AVATAR_PREVIEW__ && __AVATAR_PREVIEW__.mode==="glb" && __AVATAR_PREVIEW__.frames>25', 12000);
  const pv0 = await evA('JSON.parse(JSON.stringify(__AVATAR_PREVIEW__))');
  check(gotGlb && pv0.clips.slice().sort().join(',') === 'CrouchIdle,CrouchWalk,Idle,Jump,Run,Walk' && pv0.current === 'Idle' && pv0.frames > 25, '打开「动作预览」：GLTFLoader 加载游戏版 nv2.glb，AnimationMixer 播放 Idle，新的 6 个片段全部就绪', { mode: pv0.mode, clips: pv0.clips, frames: pv0.frames });
  const btnInfo = await evA('Array.from(document.querySelectorAll(\'[data-action="avatar-preview-action"]\')).map(b=>b.dataset.clip)');
  check(btnInfo.join(',') === 'Idle,Walk,Run,Jump,CrouchIdle,CrouchWalk', '试衣镜六个动作按钮对应新片段（待机/行走/奔跑/跳跃/蹲下/蹲行），不再出现旧的屈膝礼/吹笛/转圈', btnInfo);
  await A.screenshot('hehua-preview-idle'); await sleep(200);
  // 软件 WebGL 在并行跑多个测试时帧率会波动：轮询等到帧数确实增长 5 帧以上，而不是固定 sleep 后硬比
  const f0 = await evA('__AVATAR_PREVIEW__.frames'); const framesGrew = await wait(A, `__AVATAR_PREVIEW__.frames > ${f0} + 5`, 6000, 120); const f1 = await evA('__AVATAR_PREVIEW__.frames');
  check(framesGrew && f1 > f0 + 5, '试衣镜渲染循环持续推进（真实 WebGL 帧计数增长）', { f0, f1 });
  await evA('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="Walk"]\').click()'); await sleep(550);
  const pvWalk = await evA('__AVATAR_PREVIEW__.current'); await A.screenshot('hehua-preview-walk');
  check(pvWalk === 'Walk', '点「行走」→ 预览切换到用户烘焙的 Walk 行走动画', pvWalk);
  await evA('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="Run"]\').click()'); await sleep(500);
  const pvRun = await evA('__AVATAR_PREVIEW__.current'); await A.screenshot('hehua-preview-run');
  check(pvRun === 'Run', '点「奔跑」→ 预览切换到用户烘焙的 Run 奔跑动画', pvRun);
  await evA('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="Jump"]\').click()'); await sleep(320);
  const pvJump = await evA('__AVATAR_PREVIEW__.current'); await A.screenshot('hehua-preview-jump');
  check(pvJump === 'Jump', '点「跳跃」→ 预览播放用户烘焙的 Jump 一次性动作（蓄力→腾空→落地）', pvJump);
  const returned = await wait(A, '__AVATAR_PREVIEW__.current === "Idle"', 3200, 100);
  check(returned, '一次性动作 Jump 播完后自动淡回 Idle 待机');
  await evA('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="CrouchIdle"]\').click()'); await sleep(550);
  const pvCrouch = await evA('__AVATAR_PREVIEW__.current'); await A.screenshot('hehua-preview-crouchidle');
  check(pvCrouch === 'CrouchIdle', '点「蹲下」→ 预览播放用户烘焙的 CrouchIdle 蹲姿', pvCrouch);
  await evA('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="CrouchWalk"]\').click()'); await sleep(550);
  const pvCrouchWalk = await evA('__AVATAR_PREVIEW__.current'); await A.screenshot('hehua-preview-crouchwalk');
  check(pvCrouchWalk === 'CrouchWalk', '点「蹲行」→ 预览播放用户烘焙的 CrouchWalk 蹲行动画', pvCrouchWalk);
  await evA('document.querySelector(\'[data-action="close-modal"]\').click()'); await sleep(350);
  const pvClosed = await evA('__AVATAR_PREVIEW__.mode');
  check(pvClosed === 'closed' && (await evA('__WMRS__.ui.modal')) === null, '关闭预览：独立 WebGL 渲染器与 AnimationMixer 停止并释放，无残留模态框', pvClosed);
  check(A.errors.length === 0, '单机试衣镜全程无 JavaScript 运行时错误', A.errors.slice(0, 5));

  log('\n=== 3. 联机实装：队友看到的是你绑定骨骼动作的荷花少女 GLB ===');
  const py = spawn('python', ['server.py', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore', env: Object.assign({}, process.env, { COOP_QUIET: '1' }) });
  globalThis.__py = py; globalThis.__srv = server;
  for (let i = 0; i < 40; i++) { await sleep(150); try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) break; } catch (e) { /* wait */ } }
  await A.goto(url); await sleep(300); await evA('localStorage.clear()'); await A.goto(MP_URL); await sleep(650);
  B = await launchPage(9452); const evB = e => B.eval(e);
  await B.goto(MP_URL); await sleep(500); await evB('localStorage.clear()'); await B.goto(MP_URL); await sleep(650);
  await evA('document.querySelector(\'[data-action="title-mp"]\').click()'); await sleep(300); await B.eval('document.querySelector(\'[data-action="title-mp"]\').click()'); await sleep(300);
  await evA('(()=>{const i=document.getElementById("mpNameInput"); i.value="荷花"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nv2"]\').click();})()');
  await evB('(()=>{const i=document.getElementById("mpNameInput"); i.value="阿夜"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nv1"]\').click();})()');
  await sleep(200); await evA('document.querySelector(\'[data-mp="create"]\').click()'); await wait(A, '!!GameMP.getState().room', 5000); await sleep(300);
  const room = await evA('GameMP.getState().room');
  await evB(`(()=>{const i=document.getElementById("mpRoomInput"); i.value=${JSON.stringify(room || '')}; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector('[data-mp="join"]').click();})()`);
  await wait(B, '!!GameMP.getState().room', 5000); await sleep(500); await evA('document.querySelector(\'[data-mp="start"]\').click()');
  await wait(A, '__WMRS__.ui.screen==="playing"', 7000); await wait(B, '__WMRS__.ui.screen==="playing"', 7000); await sleep(1300);
  const peerOk = await wait(B, '(()=>{const g=Game3D.engine.peerLayer&&Game3D.engine.peerLayer.children[0]; return !!(g&&g.userData.modelStatus==="ready"&&g.userData.mixer);})()', 12000, 150);
  const pinit = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; return {status:g.userData.modelStatus,avatar:g.userData.modelAvatar,actions:Object.keys(g.userData.actions||{}).sort(),clip:g.userData.activeClip,time:g.userData.mixer&&g.userData.mixer.time,tagY:g.userData.tag&&g.userData.tag.position.y};})()');
  check(peerOk && pinit.status === 'ready' && pinit.avatar === 'nv2' && pinit.actions.join(',') === 'CrouchIdle,CrouchWalk,Idle,Jump,Run,Walk' && pinit.clip === 'Idle', '队友客户端为荷花少女创建 SkeletonUtils 深克隆 + AnimationMixer：modelStatus=ready，你的 6 个动作已加载，默认播放 Idle', pinit);
  const mt0 = pinit.time; await sleep(800); const ptime = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; return {time:g.userData.mixer.time,tagY:g.userData.tag.position.y};})()');
  check(ptime.time > mt0 + 0.4 && ptime.tagY < 2.0, '队友端骨骼动画时钟持续推进（不是静态模型），名牌高度按 1.58m 身高下移到约 1.9m', { t0: mt0, t1: ptime.time, tagY: ptime.tagY });
  // 把两人放到 1044 客厅面对面，让 B 的镜头能看到 A
  await evA('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); w.teleport(255,3790,"apartment"); s.flags.visited_apt=true; w.runtime.invulnT=99999; w.setLook(-1.3,0); w.updateHUD(true);})()');
  await evB('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); w.teleport(345,3815,"apartment"); s.flags.visited_apt=true; w.runtime.invulnT=99999; w.setLook(1.30,0.02); w.updateHUD(true);})()');
  await sleep(1300); await evB('(()=>{const t=document.getElementById("toasts"); if(t)t.innerHTML=""; const h=document.getElementById("fpMouseHint"); if(h)h.style.display="none";})()'); await sleep(450);
  await B.screenshot('hehua-mp-idle');
  // 真实按键 空格：跳跃 Jump
  await A.press('Space', ' '); await wait(B, 'Game3D.engine.peerLayer.children[0].userData.activeClip === "Jump"', 2500, 80);
  const jstate = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; return {clip:g.userData.activeClip,peer:__WMRS__.runtime.peers[0]&&{emote:__WMRS__.runtime.peers[0].emote,seq:__WMRS__.runtime.peers[0].emoteSeq}};})()');
  check(jstate.clip === 'Jump' && jstate.peer.emote === 'Jump' && jstate.peer.seq >= 1, '玩家 A 按 空格 → 动作经 WebSocket 广播（emote=Jump, seq+1）→ 队友 B 端模型切到 Jump 跳跃', jstate);
  await sleep(180); await B.screenshot('hehua-mp-jump');
  const backIdle = await wait(B, 'Game3D.engine.peerLayer.children[0].userData.activeClip === "Idle"', 3600, 100);
  check(backIdle, 'Jump 一次性动作播完后，队友端自动回到 Idle');
  // 真实按键 C：蹲下 CrouchIdle
  await A.press('KeyC', 'c'); await wait(B, 'Game3D.engine.peerLayer.children[0].userData.activeClip === "CrouchIdle"', 2500, 80);
  const cstate = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; const p=__WMRS__.runtime.peers[0]; return {clip:g.userData.activeClip,peerCrouch:p&&p.crouch};})()');
  check(cstate.clip === 'CrouchIdle' && cstate.peerCrouch === true && (await evA('__WMRS__.state.crouch === true')), '玩家 A 按 C 切换蹲下 → 状态广播 crouch=true → 队友 B 端模型切到 CrouchIdle 蹲姿', cstate);
  await sleep(300); await B.screenshot('hehua-mp-crouchidle');
  // 蹲下 + 行走：CrouchWalk
  await A.key('KeyD', 'd'); await wait(B, 'Game3D.engine.peerLayer.children[0].userData.activeClip === "CrouchWalk"', 2500, 80); await sleep(300);
  const cwstate = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; const p=__WMRS__.runtime.peers[0]; return {clip:g.userData.activeClip,moving:p&&p.moving,running:p&&p.running,crouch:p&&p.crouch};})()');
  await B.screenshot('hehua-mp-crouchwalk');
  await A.key('KeyD', 'd', { up: true }); await sleep(500);
  const afterCrouchWalk = await evB('Game3D.engine.peerLayer.children[0].userData.activeClip');
  check(cwstate.clip === 'CrouchWalk' && cwstate.moving === true && cwstate.crouch === true && afterCrouchWalk === 'CrouchIdle', '玩家 A 蹲下时按住 D 移动 → 队友 B 端模型自动切换到 CrouchWalk 蹲行动画；松开后回到 CrouchIdle', { during: cwstate.clip, after: afterCrouchWalk });
  // 站起来，再走 / 跑
  await A.press('KeyC', 'c'); await wait(B, 'Game3D.engine.peerLayer.children[0].userData.activeClip === "Idle"', 2500, 80);
  check((await evB('__WMRS__.runtime.peers[0] && __WMRS__.runtime.peers[0].crouch === false')) === true, '玩家 A 再按 C 站起 → 队友端同步 crouch=false 并回到 Idle');
  await A.key('KeyD', 'd'); await sleep(450);
  const walk = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; const p=__WMRS__.runtime.peers[0]; return {clip:g.userData.activeClip,moving:p&&p.moving,running:p&&p.running};})()');
  check(walk.clip === 'Walk' && walk.moving === true && walk.running === false, '玩家 A 真实按住 D 移动（moving=true, running=false）→ 队友 B 端自动播放 Walk 行走动画', walk);
  await A.key('ShiftLeft', 'Shift'); await sleep(500);
  const run = await evB('(()=>{const g=Game3D.engine.peerLayer.children[0]; const p=__WMRS__.runtime.peers[0]; return {clip:g.userData.activeClip,moving:p&&p.moving,running:p&&p.running};})()');
  check(run.clip === 'Run' && run.running === true, '玩家 A 按住 Shift 奔跑 → 队友 B 端自动切到 Run 奔跑动画', run);
  await A.key('ShiftLeft', 'Shift', { up: true }); await A.key('KeyD', 'd', { up: true }); await sleep(500);
  const stop = await evB('Game3D.engine.peerLayer.children[0].userData.activeClip');
  check(stop === 'Idle', '玩家 A 停止移动 → 队友 B 端自动回到 Idle', stop);
  // 未接入 GLB 的形象仍走初始低模，不串模型
  const bAvatarStatus = await evA('(()=>{const g=Game3D.engine.peerLayer.children[0]; return {avatar:g.userData.modelAvatar,status:g.userData.modelStatus,mixer:!!g.userData.mixer};})()');
  check(bAvatarStatus.avatar === 'nv1' && bAvatarStatus.status === 'initial' && bAvatarStatus.mixer === false, '队友 B 的 nv1（尚未接入 GLB）仍由内置初始低模显示，不受 nv2 影响', bAvatarStatus);
  check(A.errors.length === 0 && B.errors.length === 0, '联机两端全程无 JavaScript 运行时错误', { A: A.errors.slice(0, 5), B: B.errors.slice(0, 5) });
} catch (e) {
  fail++; log('  ✗ 荷花少女人物验收异常：' + (e && e.stack || e));
  try { log('ERRORS A ' + JSON.stringify(A.errors.slice(0, 8)) + ' B ' + JSON.stringify(B ? B.errors.slice(0, 8) : [])); } catch (e2) { /* ignore */ }
} finally {
  log(`\n荷花少女模型与动作验收：${pass} 通过 / ${fail} 失败` + ((A.errors.length + (B ? B.errors.length : 0)) ? ` / 运行时错误 ${A.errors.length + (B ? B.errors.length : 0)}` : ''));
  const errs = A.errors.concat(B ? B.errors : []);
  fs.writeFileSync(path.join(ROOT, 'tests/hehua-avatar-last.log'), lines.join('\n') + '\n' + (errs.length ? '\nERRORS:\n' + errs.join('\n') : ''), 'utf8');
  try { if (B) await B.close(); } catch (e) { /* ignore */ }
  try { await A.close(); } catch (e) { /* ignore */ }
  try { if (globalThis.__srv) globalThis.__srv.close(); } catch (e) { /* ignore */ }
  try { if (globalThis.__py) globalThis.__py.kill(); } catch (e) { /* ignore */ }
  if (fail > 0 || errs.length > 0) process.exitCode = 1;
}
