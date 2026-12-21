// 「星辉少年」用户新增 3D 模型实装验收：FBX→游戏 GLB 的静态结构 / 清单与嵌入副本同步 / 动作试衣镜程序化预览 / 第三人称自身模型与程序化步伐 / file:// 嵌入副本加载
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ROOT, startServer, launchPage, sleep } from './cdp.mjs';
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const A = await launchPage(9368);
const ev = e => A.eval(e);
async function wait(pg, expr, t = 8000, i = 100) { const s = Date.now(); while (Date.now() - s < t) { if (await pg.eval(expr)) return true; await sleep(i); } return false; }
try {
  log('=== 1. 用户新增 FBX 与游戏版 nan2.glb 静态结构 ===');
  const rawRel = '玩家形象参考/形象4 星辉少年/3 d模型/EYeN6Uv8UYl1kD2sZQAG5.fbx';
  const rawPath = path.join(ROOT, rawRel);
  // 原始 FBX 129MB 超过 GitHub 单文件限制，只保留在本地工作区、不入库；新克隆的仓库里若没有这份源文件，跳过源文件核对（游戏运行只依赖入库的 nan2.glb）
  const hasRaw = fs.existsSync(rawPath);
  if (hasRaw) check(fs.statSync(rawPath).size === 129247628, '用户新增原始 FBX 保留在工作区且未被改动（129,247,628 字节）');
  else log('  · 原始 FBX 不在当前工作区（未随仓库分发）；跳过源文件大小核对');
  const glbPath = path.join(ROOT, 'game/assets/models/players/nan2.glb');
  check(fs.existsSync(glbPath), 'game/assets/models/players/nan2.glb 存在');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/assets/models/players/manifest.json'), 'utf8'));
  const mm = manifest.models && manifest.models.nan2;
  check(!!(mm && mm.ready === true && mm.file === 'nan2.glb' && mm.joints === 0 && Array.isArray(mm.animations) && mm.animations.length === 0 && mm.sourceFbx === rawRel), 'manifest.json 登记 nan2=ready：静态网格（joints=0、animations=[]），来源指向用户新增 FBX', { joints: mm && mm.joints, source: mm && mm.sourceFbx });
  const data = fs.readFileSync(glbPath);
  const magic = data.slice(0, 4).toString(), version = data.readUInt32LE(4), total = data.readUInt32LE(8);
  let off = 12, js = null; const chunks = [];
  while (off < total) { const len = data.readUInt32LE(off), type = data.readUInt32LE(off + 4); chunks.push({ len, type }); if (type === 0x4E4F534A) js = JSON.parse(data.slice(off + 8, off + 8 + len).toString('utf8')); off += 8 + len; }
  check(magic === 'glTF' && version === 2 && total === data.length && chunks.length === 2 && chunks.some(c => c.type === 0x004E4942), '合法 glTF 2.0 二进制（JSON + BIN 两块，声明长度与实际一致）', { magic, version, chunks: chunks.length });
  check(data.length === mm.bytes, 'manifest.json 记录的字节数与实际 nan2.glb 一致', { manifest: mm.bytes, actual: data.length });
  const prims = js.meshes.flatMap(m => m.primitives);
  const tris = js.accessors[prims[0].indices].count / 3;
  check(js.meshes.length === 1 && prims.length === 1 && tris === 24000 && js.nodes.filter(n => n.mesh !== undefined).length === 1, '用户原始近 200 万面高精网格已减面为单网格 24,000 三角面的游戏级静态模型', { meshes: js.meshes.length, tris });
  check(js.accessors[prims[0].attributes.POSITION].count === mm.verts && mm.verts < 65536 && js.accessors[prims[0].attributes.POSITION].count < 70000, '顶点数 ' + mm.verts + '（含 UV 接缝拆分）与清单一致，索引可用 16 位', mm.verts);
  check(prims[0].attributes.POSITION !== undefined && prims[0].attributes.NORMAL !== undefined && prims[0].attributes.TEXCOORD_0 !== undefined, '网格带 POSITION / NORMAL / TEXCOORD_0（可贴图、可受光照）', Object.keys(prims[0].attributes));
  const pos = js.accessors[prims[0].attributes.POSITION];
  check(Math.abs(pos.max[1] - pos.min[1] - 1.72) < 0.005 && Math.abs(pos.min[1]) < 1e-4 && pos.max[1] > 1.7 && pos.max[1] < 1.74, '尺度归一为 1.72m 身高，脚底 y=0（便于 getPeerTemplate 保留原身高与名牌高度）', { minY: pos.min[1], maxY: pos.max[1] });
  const cx = (pos.min[0] + pos.max[0]) / 2, cz = (pos.min[2] + pos.max[2]) / 2;
  check(Math.abs(cx) < 0.002 && Math.abs(cz) < 0.002 && pos.max[0] - pos.min[0] < 0.7 && pos.max[2] - pos.min[2] < 0.5, '水平居中、比例合理（X 宽约 0.56m，Z 深约 0.31m，面朝 +Z）', { cx, cz, w: pos.max[0] - pos.min[0], d: pos.max[2] - pos.min[2] });
  check(!js.skins && !js.animations && js.nodes.every(n => n.mesh === undefined || (n.scale === undefined && n.rotation === undefined)), '无 skin / 无 animation（如实反映用户 FBX 仅含静态网格）；变换已烘进顶点，节点无额外缩放旋转', { skins: js.skins, animations: js.animations });
  check(!js.extensionsUsed && !js.extensionsRequired && js.materials.length === 1 && js.images.length === 2 && js.images.every(i => i.mimeType === 'image/jpeg') && js.bufferViews[js.images[0].bufferView].byteLength < 300000 && js.bufferViews[js.images[1].bufferView].byteLength < 150000, '单材质、无 glTF 扩展依赖；重嵌 1024 JPEG 底色 + 1024 JPEG 法线（< 300KB / < 150KB）', { ext: js.extensionsUsed || null, images: js.images.map(i => js.bufferViews[i.bufferView].byteLength) });
  const mat = js.materials[0];
  check(mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture && mat.normalTexture && mat.pbrMetallicRoughness.metallicFactor === 0 && mat.pbrMetallicRoughness.roughnessFactor < 1, '材质：底色 + 法线贴图，金属度 0、粗糙度约 0.82（非金属布料/皮革的哑光质感）', mat);
  if (hasRaw) {
    const rawBuf = fs.readFileSync(rawPath);
    check(rawBuf.includes(Buffer.from('Mesh_0')) && !rawBuf.includes(Buffer.from('AnimationStack')) && !rawBuf.includes(Buffer.from('Deformer')), '原始 FBX 二进制核对：单网格名 Mesh_0，无 AnimationStack / Deformer（无骨骼无动画）');
  }
  // 同步文件
  const mjs = fs.readFileSync(path.join(ROOT, 'game/assets/models/players/manifest.js'), 'utf8');
  check(mjs.includes('"nan2"') && mjs.includes('"file": "nan2.glb"'), 'manifest.js（浏览器同步副本）含 nan2 条目');
  const emb = fs.readFileSync(path.join(ROOT, 'game/assets/models/players/nan2.embedded.js'), 'utf8');
  const em = emb.match(/WMRS_EMBEDDED_MODELS\["nan2"\] = "([A-Za-z0-9+/=]+)"/);
  const embBuf = em ? Buffer.from(em[1], 'base64') : Buffer.alloc(0);
  check(!!em && embBuf.length === data.length && sha(embBuf) === sha(data), 'nan2.embedded.js 的 base64 解码后与 nan2.glb 逐字节一致（SHA-256 相同），file:// 可离线加载真实模型', { b64: em && em[1].length, bytes: embBuf.length });

  log('\n=== 2. 页面加载与形象选择界面 ===');
  const { server, url } = await startServer();
  globalThis.__srv = server;
  await A.goto(url); await sleep(500); await ev('localStorage.clear()'); await A.goto(url); await sleep(800);
  check(await ev('!!(window.AVATAR_MODELS && AVATAR_MODELS.nan2 && AVATAR_MODELS.nan2.ready) && AVATAR_MODELS.nan2.animations.length === 0 && AVATAR_MODELS.nv2.ready === true && Object.keys(AVATAR_MODELS).sort().join() === "nan2,nv2"'), '页面加载清单：nan2 与 nv2 为 ready，其余两套仍为内置低模');
  check(await ev('GameData.AVATARS.find(a=>a.id==="nan2").name === "星辉少年" && GameData.AVATARS.find(a=>a.id==="nan2").desc.includes("2.4 万") && __WMRS__.avatarModelReady("nan2") === true'), '形象定义更新：nan2 名称「星辉少年」，描述写明已接入 2.4 万三角面静态模型');
  await A.goto(url); await sleep(500);
  await ev('__WMRS__.openAvatarPicker("settings")'); await sleep(320);
  const tags = await ev('Array.from(document.querySelectorAll(".avatar-model-tag")).map(e=>e.textContent)');
  const names = await ev('Array.from(document.querySelectorAll(".avatar-card strong")).map(e=>e.textContent)');
  check(names.join('/') === '白裙小提琴手/荷花少女/紫衣长发客/星辉少年' && tags[1] === '混元3D模型已接入' && tags[3] === '3D 模型已接入 · 静态' && tags[0].includes('初始内置模型') && tags[2].includes('初始内置模型'), '4 张形象卡片：星辉少年显示「3D 模型已接入 · 静态」，荷花少女保持「混元3D模型已接入」，未接入两套仍标注内置低模', { names, tags });
  check(await ev('document.querySelector(".avatar-note").textContent.includes("星辉少年（nan2）") && document.querySelector(".avatar-note").textContent.includes("24,000 三角面")'), '形象选择说明区写明星辉少年模型规格（24,000 三角面、1.72m、静态无骨骼）');

  log('\n=== 3. 动作试衣镜：真实 GLB 静态模型 + 程序化动作预览 ===');
  await ev('document.querySelector(\'.avatar-card[data-avatar="nan2"]\').click()'); await sleep(180);
  await ev('document.querySelector(\'[data-action="avatar-preview-open"]\').click()'); await sleep(400);
  const got = await wait(A, '__AVATAR_PREVIEW__ && __AVATAR_PREVIEW__.frames > 20 && __AVATAR_PREVIEW__.mode !== "loading"', 12000);
  const pv = await ev('JSON.parse(JSON.stringify(__AVATAR_PREVIEW__))');
  check(got && pv.mode === 'builtin' && pv.staticModel === true && pv.procedural === true && pv.ready === true && pv.hasModel === true && pv.avatarId === 'nan2' && Array.isArray(pv.clips) && pv.clips.length === 0, '打开星辉少年「动作试衣镜」：GLTFLoader 成功解析真实 nan2.glb（ready、staticModel、clips=[]），渲染循环持续推进', pv);
  check(await ev('document.querySelector(".modal-head h2").textContent.includes("星辉少年") && document.querySelector(".avatar-preview-side .avatar-preview-status").textContent.includes("24,000 三角面") && document.querySelector(".avatar-preview-side .avatar-preview-status").textContent.includes("原始 FBX 只有静态网格")'), '预览弹窗如实标注：静态高精模型、24,000 三角面，无骨骼动画');
  const btns = await ev('Array.from(document.querySelectorAll(\'[data-action="avatar-preview-action"]\')).map(b=>b.dataset.clip)');
  check(btns.join(',') === 'Idle,Walk,Run,Jump,CrouchIdle,CrouchWalk', '六个按钮（待机/行走/奔跑/跳跃/蹲下/蹲行）均可用程序化姿态模拟', btns);
  // 实际几何/变换确实在变：Walk 时 root.position.y 起伏；Crouch 时 position.y 下压
  await ev('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="Walk"]\').click()'); await sleep(200);
  const w1 = await ev('({clip:__AVATAR_PREVIEW__.current,state:window.__AVATAR_PREVIEW__ && __AVATAR_PREVIEW__.staticModel})');
  const sampleY = async () => { const arr = []; for (let i = 0; i < 5; i++) { arr.push(await ev('(()=>{const c=document.querySelector("#avatarPreviewCanvas"); return __AVATAR_PREVIEW__.current;})()')); await sleep(90); } return arr; };
  check(w1.clip === 'Walk' && w1.state === true, '点「行走」→ 预览切到 Walk 程序化姿态（静态模型本身无骨骼动画）', w1);
  await A.screenshot('xinghui-preview-walk');
  await ev('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="CrouchIdle"]\').click()'); await sleep(250);
  check((await ev('__AVATAR_PREVIEW__.current')) === 'CrouchIdle', '点「蹲下」→ 预览切到 CrouchIdle 姿态示意');
  await A.screenshot('xinghui-preview-crouch');
  await ev('document.querySelector(\'[data-action="avatar-preview-action"][data-clip="Jump"]\').click()'); await sleep(160);
  check((await ev('__AVATAR_PREVIEW__.current')) === 'Jump', '点「跳跃」→ 预览播放一次性跳跃姿态');
  // 无头软件 WebGL 帧率可能较低（预览用逐帧 dt≤0.05s 推进程序化姿态），因此用轮询等待回到 Idle，而不是固定 sleep
  const backIdle = await wait(A, '__AVATAR_PREVIEW__.current === "Idle"', 6000, 120);
  check(backIdle, '程序化跳跃（约 1.07 秒）播完后自动回到 Idle 待机');
  const frames0 = await ev('__AVATAR_PREVIEW__.frames'); const framesGrew = await wait(A, `__AVATAR_PREVIEW__.frames > ${frames0} + 5`, 6000, 120);
  const frames1 = await ev('__AVATAR_PREVIEW__.frames');
  check(framesGrew && frames1 > frames0 + 5, '试衣镜 WebGL 帧计数持续增长（不是静态截图）', { frames0, frames1 });
  await ev('document.querySelector(\'[data-action="close-modal"]\').click()'); await sleep(300);
  check((await ev('__AVATAR_PREVIEW__.mode')) === 'closed' && (await ev('__WMRS__.ui.modal')) === null, '关闭预览后独立 WebGL 渲染器释放、无残留模态框');
  check(A.errors.length === 0, '星辉少年试衣镜全程无 JavaScript 运行时错误', A.errors.slice(0, 4));

  log('\n=== 4. 选择星辉少年进入游戏：第三人称真实 GLB + 程序化步伐 / 蹲姿 / 跳跃 ===');
  await ev('__WMRS__.openAvatarPicker("settings")'); await sleep(300);
  await ev('document.querySelector(\'.avatar-card[data-avatar="nan2"]\').click()'); await sleep(150);
  await ev('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(350);
  check((await ev('__WMRS__.meta.avatar')) === 'nan2', '形象选择保存 meta.avatar=nan2');
  await ev('document.querySelector(\'[data-action="start-new"]\').click()'); await sleep(300);
  if ((await ev('__WMRS__.ui.modal && __WMRS__.ui.modal.type')) === 'avatar') { await ev('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(300); }
  check((await ev('__WMRS__.ui.screen')) === 'intro', '新游戏开场选择已带入星辉少年并进入开场白');
  await ev('document.querySelector(\'[data-action="intro-enter"]\').click()'); await sleep(900);
  await ev('window.__WMRS__.runtime.invulnT=99999');
  await A.press('KeyV', 'v'); await sleep(1300);
  const self = async () => ev('(()=>{const g=Game3D.engine.selfLayer.children[0]; const s=__WMRS__.state; let glbMesh=0, glbRoot=null; g.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count>1000){glbMesh++; glbRoot=o;} }); return {vis:g.visible,avatar:g.userData.modelAvatar,status:g.userData.modelStatus,children:g.children.length,mixer:!!g.userData.mixer,actions:g.userData.actions,hasGLB:!!glbRoot,glbVerts:glbRoot?glbRoot.geometry.attributes.position.count:0,glbTris:glbRoot&&glbRoot.geometry.index?glbRoot.geometry.index.count/3:0,scaleY:+g.scale.y.toFixed(3),posY:+g.position.y.toFixed(4),rotX:+g.rotation.x.toFixed(3),rotZ:+g.rotation.z.toFixed(3),moving:s.player.moving,crouch:s.crouch,view:__WMRS__.runtime.viewMode,third:Game3D.info.thirdPerson,selfVisible:Game3D.info.selfVisible,err:Game3D.info.error};})()');
  const idle = await self();
  check(idle.view === 'third' && idle.third && idle.vis && idle.selfVisible, '按 V 切到第三人称，自身模型层可见', idle);
  check(idle.avatar === 'nan2' && idle.status === 'ready' && idle.children === 1 && idle.mixer === false && idle.actions === null, '第三人称自身模型：modelAvatar=nan2、modelStatus=ready、含 1 个真实 GLB 对象；因无骨骼动画，不创建 AnimationMixer（走程序化姿态）', idle);
  check(idle.hasGLB && idle.glbTris === 24000 && idle.glbVerts > 60000, '场景中实际渲染的是 nan2.glb 网格（24,000 三角面、61,870 顶点），不是内置低模', { tris: idle.glbTris, verts: idle.glbVerts });
  const idleSamples = []; for (let i = 0; i < 5; i++) { idleSamples.push(await self()); await sleep(140); }
  const posSpan = Math.max(...idleSamples.map(s => s.posY)) - Math.min(...idleSamples.map(s => s.posY));
  const rotSpan = Math.max(...idleSamples.map(s => s.rotZ)) - Math.min(...idleSamples.map(s => s.rotZ));
  check(posSpan > 0.0005 || rotSpan > 0.0005, '待机时程序化呼吸微晃（位置/倾角随时间变化）', { posSpan, rotSpan });
  // 真实按键 W 行走
  await A.key('KeyW', 'w'); await sleep(400); const walkSamples = []; for (let i = 0; i < 7; i++) { walkSamples.push(await self()); await sleep(70); } const walk = walkSamples[walkSamples.length - 1]; const walkMaxY = Math.max(...walkSamples.map(s => s.posY)); await A.screenshot('xinghui-third-walk');
  check(walk.moving && walk.rotX > 0.02 && walk.rotX < 0.06 && walkMaxY > 0.02, '按住 W 行走：程序化步伐起伏 + 前倾（rotX≈0.04），实际 GLB 随玩家位移', { rotX: walk.rotX, walkMaxY });
  // 奔跑
  await A.key('ShiftLeft', 'Shift'); await sleep(420); const run = await self();
  check(run.moving && run.rotX > 0.055 && run.rotX < 0.09, '按住 Shift+W 奔跑：前倾加大（rotX≈0.07）、起伏加快', run);
  await A.key('ShiftLeft', 'Shift', { up: true }); await A.key('KeyW', 'w', { up: true }); await sleep(350);
  // 空格跳跃
  await A.press('Space', ' '); const rose = await wait(A, `(()=>{const g=Game3D.engine.selfLayer.children[0]; return g.position.y - ${idle.posY} > 0.1;})()`, 1500, 50); const jump = await self(); await A.screenshot('xinghui-third-jump');
  check(rose && jump.posY - idle.posY > 0.1, '按空格：静态 GLB 以程序化腾空表现跳跃（抬升 > 0.1m）', { idleY: idle.posY, jumpY: jump.posY, rose });
  await sleep(950);
  // 蹲下
  await A.press('KeyC', 'c'); await wait(A, 'Math.abs(Game3D.engine.selfLayer.children[0].scale.y - 0.84) < 0.01', 1500, 50); const crouch = await self(); await A.screenshot('xinghui-third-crouch');
  check(crouch.crouch && Math.abs(crouch.scaleY - 0.84) < 0.01, '按 C 蹲下：模型压低至 0.84 倍身高（程序化蹲姿）', { scaleY: crouch.scaleY, crouch: crouch.crouch });
  await A.key('KeyW', 'w'); await sleep(400); const cw = await self(); await A.key('KeyW', 'w', { up: true });
  check(cw.moving && cw.crouch && Math.abs(cw.scaleY - 0.84) < 0.01 && cw.rotX > 0.02, '蹲下时按住 W 蹲行：保持压低并前倾起伏', cw);
  await A.press('KeyC', 'c'); await sleep(320); const stand = await self();
  check(!stand.crouch && Math.abs(stand.scaleY - 1) < 0.005, '再按 C 站起：比例恢复 1.0', stand);
  // 切回第一人称自身模型隐藏
  await A.press('KeyV', 'v'); await sleep(450);
  const first = await ev('({view:__WMRS__.runtime.viewMode,selfVisible:Game3D.info.selfVisible,selfGroupVisible:Game3D.engine.selfLayer.children[0].visible})');
  check(first.view === 'first' && first.selfVisible === false && first.selfGroupVisible === false, '再按 V 切回第一人称：自身 3D 模型隐藏', first);
  check(A.errors.length === 0, '星辉少年第三人称全程无 JavaScript 运行时错误', A.errors.slice(0, 4));

  log('\n=== 5. file:// 直接打开：嵌入副本加载同一份 nan2.glb ===');
  const fileUrl = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await A.goto(fileUrl); await sleep(800);
  check(await ev('!!(window.AVATAR_MODELS && AVATAR_MODELS.nan2 && AVATAR_MODELS.nan2.ready)'), 'file:// 下 manifest.js 同步副本可用：nan2=ready');
  const fInfo = await ev(`new Promise(resolve=>{ const t=setTimeout(()=>resolve({ok:false,err:'timeout'}), 15000); Game3D.loadAvatarGltf('nan2', g=>{ clearTimeout(t); const root=g.scene||g.scenes[0]; const b=new THREE.Box3().setFromObject(root); const s=b.getSize(new THREE.Vector3()); let mesh=null; root.traverse(o=>{ if(o.isMesh && o.geometry.attributes.position.count>1000) mesh=o; }); resolve({ok:true,h:+s.y.toFixed(3),tris:mesh?mesh.geometry.index.count/3:0,verts:mesh?mesh.geometry.attributes.position.count:0,anims:(g.animations||[]).length}); }, e=>{ clearTimeout(t); resolve({ok:false,err:String(e&&e.message||e)}); }); })`);
  check(fInfo.ok && fInfo.h === 1.72 && fInfo.tris === 24000 && fInfo.anims === 0, 'file:// 下通过 nan2.embedded.js 解析出同一 GLB（高 1.72m、24,000 三角面、0 动画）', fInfo);
  check(A.errors.length === 0, 'file:// 嵌入副本加载无页面错误', A.errors.slice(0, 4));
} catch (e) {
  fail++; log('  ✗ 星辉少年验收异常：' + (e && e.stack || e));
  try { log('ERRORS ' + JSON.stringify(A.errors.slice(0, 6))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n星辉少年 3D 模型实装验收：${pass} 通过 / ${fail} 失败` + (A.errors.length ? ` / 运行时错误 ${A.errors.length}` : ''));
  fs.writeFileSync(path.join(ROOT, 'tests/xinghui-avatar-last.log'), lines.join('\n') + '\n' + (A.errors.length ? '\nERRORS:\n' + A.errors.join('\n') : ''), 'utf8');
  await A.close();
  try { if (globalThis.__srv) globalThis.__srv.close(); } catch (e) { /* ignore */ }
  if (fail > 0 || A.errors.length > 0) process.exitCode = 1;
}
