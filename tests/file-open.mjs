// 验证无需服务器，直接 file:// 打开 index.html 也能运行（二号公寓）
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, launchPage, sleep } from './cdp.mjs';
const page = await launchPage(9337);
let ok = true;
async function wait(expr, t = 9000) { const s = Date.now(); while (Date.now() - s < t) { try { if (await page.eval(expr)) return true; } catch (e) { /* retry */ } await sleep(120); } return false; }
try {
  const fileUrl = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await page.goto(fileUrl); await sleep(700);
  const info = await page.eval(`(()=>({screen:window.__WMRS__&&window.__WMRS__.ui.screen, title:document.title, canvas:[document.getElementById('game').width,document.getElementById('game').height], logo:document.querySelector('.logo-sub')&&document.querySelector('.logo-sub').textContent.trim()}))()`);
  console.log('file:// 直接打开结果:', info);
  if (info.screen !== 'title' || !info.title.includes('一号公寓') || info.logo !== '一 号 公 寓') ok = false;
  // file:// 下也必须能用真实荷花少女 GLB（通过 manifest.js + embedded.js，避开本地 XHR 的 CORS 限制）
  const manifestOk = await page.eval('!!(window.AVATAR_MODELS && AVATAR_MODELS.nv2 && AVATAR_MODELS.nv2.ready === true)');
  console.log('file:// 模型清单 manifest.js:', manifestOk);
  if (!manifestOk) ok = false;
  await page.eval('document.querySelector(\'[data-action="title-avatar"]\').click()'); await sleep(300);
  await page.eval('document.querySelector(\'.avatar-card[data-avatar="nv2"]\').click()'); await sleep(180);
  await page.eval('document.querySelector(\'[data-action="avatar-preview-open"]\').click()');
  const pvOk = await wait('window.__AVATAR_PREVIEW__ && __AVATAR_PREVIEW__.mode === "glb" && __AVATAR_PREVIEW__.frames > 8', 12000);
  const pv = await page.eval('({mode:__AVATAR_PREVIEW__.mode,current:__AVATAR_PREVIEW__.current,clips:(__AVATAR_PREVIEW__.clips||[]).slice().sort(),frames:__AVATAR_PREVIEW__.frames})');
  console.log('file:// 试衣镜加载真实 GLB:', pv);
  if (!pvOk || pv.mode !== 'glb' || pv.clips.join(',') !== 'CrouchIdle,CrouchWalk,Idle,Jump,Run,Walk') ok = false;
  await page.eval('document.querySelector(\'[data-action="close-modal"]\').click()'); await sleep(250);
  await page.eval('document.querySelector(\'[data-action="title-avatar"]\').click()'); await sleep(250);
  await page.eval('document.querySelector(\'.avatar-card[data-avatar="nv2"]\').click()'); await sleep(150);
  await page.eval('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(280);
  await page.realClick('[data-action="start-new"]'); await sleep(280);
  const hasAvatar = await page.eval('!!(window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "avatar" && document.querySelector("[data-action=\\"avatar-confirm\\"]"))');
  if (hasAvatar) { await page.eval('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(280); }
  if (await page.eval('window.__WMRS__.ui.screen') !== 'intro') ok = false;
  await page.realClick('[data-action="intro-enter"]'); await sleep(700);
  const st = await page.eval(`(()=>({screen:window.__WMRS__.ui.screen, map:window.__WMRS__.state.map, saved:!!localStorage.getItem('wmrs_save_v2'), objective:window.__WMRS__.getObjective(), info:window.__WMRS__.get3DInfo(), scene3dVisible:!document.getElementById('scene3d').classList.contains('hidden')}))()`);
  console.log('开始游戏与本地存档:', st);
  if (st.screen !== 'playing' || st.map !== 'realworld' || !st.saved || !(st.info && st.info.use3D) || !st.scene3dVisible || !st.info.three || st.info.three.map !== 'realworld' || st.info.three.error) ok = false;
  // 房主直接 file:// 打开时，自己的第三人称模型也必须是真实荷花少女 GLB（此前会回退为内置低模，只有队友显示正确）
  await page.press('KeyV', 'v'); await sleep(500);
  const selfOk = await wait('(()=>{const g=Game3D.engine.selfLayer.children[0]; return !!(g && g.userData.modelAvatar === "nv2" && g.userData.modelStatus === "ready" && g.children.length);})()', 12000);
  const selfInfo = await page.eval('(()=>{const s=__WMRS__.state,g=Game3D.engine.selfLayer.children[0]; let skinned=0, bones=0; if(g) g.traverse(o=>{ if(o.isSkinnedMesh){ skinned++; bones=Math.max(bones, (o.skeleton && o.skeleton.bones && o.skeleton.bones.length)||0); } }); return {avatar:s.avatar,view:__WMRS__.runtime.viewMode,vis:g&&g.visible,modelAvatar:g&&g.userData.modelAvatar,status:g&&g.userData.modelStatus,skinned,bones,children:g&&g.children.length};})()');
  console.log('file:// 第三人称自己的模型:', selfInfo);
  if (!selfOk || selfInfo.avatar !== 'nv2' || !selfInfo.vis || selfInfo.modelAvatar !== 'nv2' || selfInfo.status !== 'ready' || selfInfo.skinned < 1) ok = false;
  await page.press('KeyV', 'v'); await sleep(350);
  // 通过 file:// 进入里世界 3D 场景
  await page.eval('window.__WMRS__.teleport(300,3830,"apartment"); window.__WMRS__.state.flags.visited_apt=true;'); await sleep(900);
  const apt = await page.eval('(()=>{const i=window.__WMRS__.get3DInfo();return {map:window.__WMRS__.state.map,info:i}})()');
  console.log('file:// 里世界 3D:', apt);
  if (apt.map !== 'apartment' || !apt.info.three || apt.info.three.map !== 'apartment' || apt.info.three.error || !apt.info.three.frames) ok = false;
  console.log('页面错误:', page.errors);
  if (page.errors.length) ok = false;
  await page.screenshot('file-open-realworld.png');
  console.log(ok ? 'file:// 验证通过' : 'file:// 验证失败');
  if (!ok) process.exitCode = 1;
} finally { await page.close(); }
