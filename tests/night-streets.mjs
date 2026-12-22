// BUILD 4.6.1 恢复验收：表世界夜晚恢复为加入夜市/增亮改造前的原始光景（仅保留昼夜 24h 与出租车/导航）
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9398);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1300) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 6000, interval = 80) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(500); await waitFor('!!window.__WMRS__ && !!window.GamePhone');
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(600);
  await waitFor(`window.Game3D && Game3D.engine.built && Game3D.engine.built.realworld && Game3D.engine.built.realworld.dyn && Game3D.engine.debug.frames>2 && Game3D.info && Game3D.info.map==='realworld'`, 10000); await sleep(250);
  const base = await ev(`(()=>{const b=Game3D.engine.built.realworld,d=b.dyn; let pointLights=0, totalMeshes=0; b.group.traverse(o=>{if(o.isPointLight) pointLights++; if(o.isMesh) totalMeshes++;}); return {nightStalls:typeof d.nightStalls,lightPools:typeof d.lightPools,windowMats:typeof d.windowMats,streetLights:typeof d.streetLights,hasPoolTex:!!d.poolTex,pointLights,totalMeshes,peds:d.city.peds.length,nightPeds:d.city.peds.filter(p=>p.nightOnly).length,glows:d.glows.length,taxiMesh:!!(d.city.taxiMesh),sun:!!d.sunGroup,moon:!!d.moonGroup,daySky:!!d.daySky};})()`);
  check(base.nightStalls === 'undefined' && base.lightPools === 'undefined' && base.windowMats === 'undefined' && base.streetLights === 'undefined' && base.peds === 16 && base.nightPeds === 0 && base.pointLights === 8 && base.taxiMesh && base.sun && base.moon && base.daySky, '夜市/窗灯/地池/新增路灯/夜间行人已全部移除：表世界恢复 16 位常规行人、8 盏真实点光源与原版场景网格，出租车与 24h 日月仍保留', base);
  const sky = await ev(`(()=>{const w=__WMRS__,s=w.state,b=Game3D.engine.built.realworld,e=Game3D.engine,d=b.dyn; const at=(h)=>{s.worldMinutes=h*60; b.update(s, performance.now()/1000, w.runtime, e); return {hour:h,peds:d.city.peds.filter(p=>p.mesh.visible).length,dynPeds:b.getDynamics().peds.length,hemi:+d.lights.hemi.intensity.toFixed(3),amb:+d.lights.amb.intensity.toFixed(3),moonI:+d.lights.moon.intensity.toFixed(3),moonVisible:d.moonGroup.visible,moonCore:+d.moonGroup.children[1].scale.x.toFixed(1),moonOuter:+d.moonGroup.children[0].scale.x.toFixed(1),sunVisible:d.sunGroup.visible,fog:+e.scene.fog.density.toFixed(5),skyMul:+d.sky.material.color.r.toFixed(3),daySkyOp:+d.daySky.material.opacity.toFixed(3),lampGlow:+d.glows[d.glows.length-1].sp.material.opacity.toFixed(3),glows:d.glows.length};}; return {noon:at(12),evening:at(20.5),night:at(23),dawn:at(6)};})()`);
  check(Math.abs(sky.night.hemi - 0.24) < .005 && Math.abs(sky.night.amb - 0.085) < .005 && Math.abs(sky.night.moonI - .40) < .01 && sky.night.moonVisible && Math.abs(sky.night.moonCore - 20) < .05 && Math.abs(sky.night.moonOuter - 58) < .05 && Math.abs(sky.night.fog - .0088) < .0002 && Math.abs(sky.night.skyMul - .68) < .005, '23:00 夜晚光照恢复原值：半球光 0.24、环境光 0.085、月光 0.40、月亮核心 20/光晕 58、夜雾 0.0088、夜空压暗系数 0.68', sky.night);
  check(sky.evening.peds === 16 && sky.evening.glows === sky.noon.glows && sky.evening.moonVisible && Math.abs(sky.evening.hemi - .24) < .01 && sky.night.lampGlow > .2 && Math.abs(sky.evening.lampGlow - sky.night.lampGlow) < .25, '20:30 晚上不再出现夜市摊位/夜间人群/亮窗：街上只有原版 16 位行人，路灯与原版灯光光晕照常呼吸', { evening: sky.evening, nightGlow: sky.night.lampGlow });
  check(Math.abs(sky.noon.hemi - 1.2) < .01 && Math.abs(sky.noon.fog - .003) < .0002 && Math.abs(sky.noon.daySkyOp - .96) < .01 && sky.noon.sunVisible && !sky.noon.moonVisible && sky.noon.peds === 16 && sky.night.peds === 16 && sky.night.dynPeds === 16, '12:00 白天与原版一致（半球光 1.2、雾 0.003、蓝天太阳），白天与夜晚都保持 16 位常规行人，无隐藏夜间行人残留', { noon: sky.noon, nightPeds: sky.night.peds });
  await ev(`(()=>{const w=__WMRS__; w.state.worldMinutes=23*60; w.updateHUD(true);})()`); await sleep(200);
  const f0 = await ev('Game3D.engine.debug.frames'); const advanced = await waitFor(`Game3D.engine.debug.frames > ${f0 + 2}`, 5000);
  check(advanced && page.errors.length === 0, '恢复后的夜晚表世界真实渲染持续出帧且无 JavaScript 错误（原版夜景可正常查看）', { f0, frames: await ev('Game3D.engine.debug.frames'), errors: page.errors.slice(0, 3) });
  log(`\n原版夜晚光景恢复验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('原版夜晚恢复验收异常：', e); try { console.error('页面错误:', page.errors.slice(-8)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
