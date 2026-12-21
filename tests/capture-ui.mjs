// 统一界面（UI Theme v4）的验收截图：标题页 / 游戏内 HUD。
// 用法：node tests/capture-ui.mjs   → 写入 docs/screenshots/ui-*.png
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';

const outDir = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });
const { server, url } = await startServer();
const page = await launchPage(9470);
const snap = async name => { const fp = await page.screenshot(name); fs.copyFileSync(fp, path.join(outDir, name)); console.log('capture:', name); };
const ev = e => page.eval(e);
const hideHudNoise = () => ev(`(()=>{const z=document.getElementById('zoneBanner'); if(z)z.classList.remove('show'); const t=document.getElementById('toasts'); if(t)t.innerHTML=''; const h=document.getElementById('fpMouseHint'); if(h)h.style.display='none';})()`);

try {
  // 1) 标题页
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

  console.log('errors:', page.errors.length, page.errors.slice(0, 5));
} catch (e) {
  console.log('CAPTURE UI ERR', e.stack || e);
  console.log('errors:', page.errors.slice(0, 5));
} finally {
  try { await page.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}
