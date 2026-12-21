// 统一界面（UI Theme v4）与本轮演示页的验收截图：标题页 / 游戏内 HUD / ui-demo.html 各章节。
// 用法：node tests/capture-ui.mjs   → 写入 docs/screenshots/ui-*.png
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';

const outDir = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });
const { server, url } = await startServer();
const page = await launchPage(9470);
const demoUrl = url.replace(/index\.html$/, 'ui-demo.html');
const snap = async name => { const fp = await page.screenshot(name); fs.copyFileSync(fp, path.join(outDir, name)); console.log('capture:', name); };
const ev = e => page.eval(e);
const hideHudNoise = () => ev(`(()=>{const z=document.getElementById('zoneBanner'); if(z)z.classList.remove('show'); const t=document.getElementById('toasts'); if(t)t.innerHTML=''; const h=document.getElementById('fpMouseHint'); if(h)h.style.display='none';})()`);

try {
  // 1) 标题页（含「界面风格演示」入口）
  await page.goto(url); await sleep(400); await ev('localStorage.clear()'); await page.goto(url); await sleep(600);
  await hideHudNoise(); await sleep(300);
  await snap('ui-title.png');

  // 2) 游戏内 HUD
  await ev('document.querySelector(\'[data-action="start-new"]\').click()'); await sleep(350);
  const pick = await ev('!!document.querySelector(\'[data-action="avatar-confirm"]\')');
  if (pick) { await ev('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(350); }
  await ev('document.querySelector(\'[data-action="intro-enter"]\').click()'); await sleep(1300);
  await ev('(()=>{const w=__WMRS__; w.teleport(195,3760,"apartment"); w.runtime.invulnT=99999; })()'); await sleep(900);
  await hideHudNoise(); await sleep(400);
  await snap('ui-ingame-hud.png');

  // 3) 演示页
  await page.goto(demoUrl); await sleep(600);
  await snap('ui-demo-01-hero.png');
  for (const [id, name] of [['t03', 'ui-demo-03-panels.png'], ['t04', 'ui-demo-04-buttons.png'], ['t05', 'ui-demo-05-hud.png'], ['t06', 'ui-demo-06-cards.png'], ['t07', 'ui-demo-07-feedback.png'], ['t08', 'ui-demo-08-motion.png']]) {
    await ev(`document.getElementById(${JSON.stringify(id)}).scrollIntoView({block:'start'})`); await sleep(350);
    await snap(name);
  }
  // 4) 演示页交互：升级特效 + 示例弹窗 + HUD 数值条
  await ev('document.querySelector(\'#t08 [data-demo="fx-levelup"]\').click()'); await sleep(700);
  await snap('ui-demo-09-fx.png');
  await sleep(2200);
  await ev('document.querySelector(\'#t08 [data-demo="open-modal"]\').click()'); await sleep(500);
  await snap('ui-demo-10-modal.png');
  await ev('document.getElementById("demoModal").classList.add("hidden")');
  await ev('(()=>{const i=document.querySelector(\'[data-bar="sanity"]\'); i.value=18; i.dispatchEvent(new Event("input",{bubbles:true})); document.getElementById("t05").scrollIntoView({block:"start"});})()'); await sleep(400);
  await snap('ui-demo-11-hud-low.png');
  console.log('errors:', page.errors.length, page.errors.slice(0, 5));
} catch (e) {
  console.log('CAPTURE UI ERR', e.stack || e);
  console.log('errors:', page.errors.slice(0, 5));
} finally {
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}
