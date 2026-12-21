// 验证无需服务器，直接 file:// 打开 index.html 也能运行（二号公寓）
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, launchPage, sleep } from './cdp.mjs';
const page = await launchPage(9337);
let ok = true;
try {
  const fileUrl = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await page.goto(fileUrl); await sleep(700);
  const info = await page.eval(`(()=>({screen:window.__WMRS__&&window.__WMRS__.ui.screen, title:document.title, canvas:[document.getElementById('game').width,document.getElementById('game').height], logo:document.querySelector('.logo-sub')&&document.querySelector('.logo-sub').textContent.trim()}))()`);
  console.log('file:// 直接打开结果:', info);
  if (info.screen !== 'title' || !info.title.includes('一号公寓') || info.logo !== '一 号 公 寓') ok = false;
  await page.realClick('[data-action="start-new"]'); await sleep(280);
  const hasAvatar = await page.eval('!!(window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "avatar" && document.querySelector("[data-action=\\"avatar-confirm\\"]"))');
  if (hasAvatar) { await page.eval('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(280); }
  if (await page.eval('window.__WMRS__.ui.screen') !== 'intro') ok = false;
  await page.realClick('[data-action="intro-enter"]'); await sleep(700);
  const st = await page.eval(`(()=>({screen:window.__WMRS__.ui.screen, map:window.__WMRS__.state.map, saved:!!localStorage.getItem('wmrs_save_v2'), objective:window.__WMRS__.getObjective(), info:window.__WMRS__.get3DInfo(), scene3dVisible:!document.getElementById('scene3d').classList.contains('hidden')}))()`);
  console.log('开始游戏与本地存档:', st);
  if (st.screen !== 'playing' || st.map !== 'realworld' || !st.saved || !(st.info && st.info.use3D) || !st.scene3dVisible || !st.info.three || st.info.three.map !== 'realworld' || st.info.three.error) ok = false;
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
