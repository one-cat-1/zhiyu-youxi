// BUILD 4.6 夜间街道体验专项：路灯/月照/窗灯、夜市摊位与人群、22:00 后逐渐稀疏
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
  await waitFor('window.Game3D && Game3D.engine.built && Game3D.engine.built.realworld && Game3D.engine.debug.frames>1', 8000);
  const lampStats = await ev(`(()=>{const b=Game3D.engine.built.realworld,d=b.dyn; let winMeshes=0, pointLights=0; b.group.traverse(o=>{if(o.isPointLight) pointLights++; if(o.isMesh&&o.material&&(o.material===d.windowMats[0].mat||o.material===d.windowMats[1].mat)) winMeshes++;}); return {lamps:d.lightPools.length,streetLights:d.streetLights.length,pointLights,glows:d.glows.length,stalls:d.nightStalls.length,windowMeshes:winMeshes,windowMats:d.windowMats.length,peds:d.city.peds.length,nightPeds:d.city.peds.filter(p=>p.nightOnly).length,traffic:d.city.traffic.length};})()`);
  check(lampStats.lamps >= 50 && lampStats.streetLights === 0 && lampStats.pointLights === 8 && lampStats.stalls === 18 && lampStats.windowMeshes >= 120 && lampStats.windowMats === 2 && lampStats.nightPeds === 22 && lampStats.peds === 38 && lampStats.traffic >= 12, '3D 表世界新增全城路灯（≥50 根带加法混合地面光池与灯头光晕，场景真实点光源保持原有的 8 盏，不新增以免撑爆显卡 uniform）、18 个夜市摊位、120+ 扇可亮窗灯、22 个夜间行人', lampStats);

  const sky = await ev(`(()=>{const w=__WMRS__,s=w.state,b=Game3D.engine.built.realworld,e=Game3D.engine,d=b.dyn; const at=(h)=>{s.worldMinutes=h*60; b.update(s, performance.now()/1000, w.runtime, e); const visStalls=d.nightStalls.filter(x=>x.group.visible).length, np=d.city.peds.filter(p=>p.nightOnly&&p.mesh.visible).length, bp=d.city.peds.filter(p=>!p.nightOnly&&p.mesh.visible).length; return {hour:h,stalls:visStalls,nightPeds:np,basePeds:bp,totalPeds:np+bp,visiblePeds:d.city.peds.filter(p=>p.mesh.visible).length,dynPeds:b.getDynamics().peds.length,hemi:+d.lights.hemi.intensity.toFixed(3),amb:+d.lights.amb.intensity.toFixed(3),moonI:+d.lights.moon.intensity.toFixed(3),moonVisible:d.moonGroup.visible,moonScale:+d.moonGroup.children[1].scale.x.toFixed(1),fog:+e.scene.fog.density.toFixed(5),windowOp:+d.windowMats[0].mat.opacity.toFixed(3),coolOp:+d.windowMats[1].mat.opacity.toFixed(3),poolOp:+d.lightPools[0].mat.opacity.toFixed(3),lightI:d.streetLights.length?+d.streetLights[0].pl.intensity.toFixed(3):0,glowOp:+d.glows[d.glows.length-1].sp.material.opacity.toFixed(3),stallGlow:+d.nightStalls[0].glow.material.opacity.toFixed(3),background:e.scene.background.getHex?e.scene.background.getHex():0};}; return {noon:at(12),dusk:at(17.5),peak:at(20.5),late22:at(22.5),late23:at(23),late2330:at(23.5),deep:at(2)};})()`);
  check(sky.peak.moonVisible && sky.peak.moonI > 1.0 && sky.peak.hemi >= 0.42 && sky.peak.amb >= 0.16 && sky.peak.moonScale >= 25, '20:30 夜晚不再漆黑：月亮可见且方向光 >1.0、半球环境光 >=0.42、环境补光 >=0.16，月面加亮到 32 单位核心 + 105 光晕', { hemi: sky.peak.hemi, amb: sky.peak.amb, moonI: sky.peak.moonI, moonVisible: sky.peak.moonVisible, moonScale: sky.peak.moonScale });
  check(sky.peak.lightI === 0 && sky.peak.poolOp > 0.35 && sky.peak.glowOp > 0.35, '夜晚路灯全亮：不使用新增真实点光源，改为提亮路面暖色光池与灯头光晕（无着色器 uniform 压力，街道被照亮）', { extraPointLights: sky.peak.lightI, pool: sky.peak.poolOp, glow: sky.peak.glowOp });
  check(sky.peak.windowOp > 0.55 && sky.peak.coolOp > 0.35 && sky.noon.windowOp < 0.02, '入夜后屋里的灯亮起：建筑暖黄窗灯与冷白窗灯亮起且白天自动熄灭', { peakWarm: sky.peak.windowOp, peakCool: sky.peak.coolOp, noon: sky.noon.windowOp });
  check(sky.peak.stalls === 18 && sky.peak.nightPeds === 22 && sky.peak.basePeds === 16 && sky.peak.visiblePeds === 38 && sky.peak.dynPeds === 38 && sky.peak.stallGlow > 0.4, '20:30（22 点前）夜市热闹：18 个摊位全部出摊并亮灯、22 个夜间逛街人 + 16 个常规行人全部可见（共 38 人）', { stalls: sky.peak.stalls, nightPeds: sky.peak.nightPeds, basePeds: sky.peak.basePeds, visible: sky.peak.visiblePeds, dyn: sky.peak.dynPeds });
  check(sky.late22.stalls < 18 && sky.late22.stalls >= 14 && sky.late23.stalls < sky.late22.stalls && sky.late2330.stalls < 5 && sky.late23.nightPeds < sky.late22.nightPeds && sky.late2330.nightPeds <= 5 && sky.late2330.totalPeds < 12, '22:00 后逐渐收摊散场：22:30 仍大部分在营业，23:00 明显减少（约一半），23:30 只剩个别摊位与少量行人', { late22: sky.late22, late23: sky.late23, late2330: sky.late2330 });
  check(sky.noon.stalls === 0 && sky.noon.nightPeds === 0 && sky.noon.basePeds === 16 && sky.noon.lightI < 0.3 && sky.noon.windowOp < 0.02 && sky.noon.moonVisible === false, '中午 12:00 白天状态正常：夜市收摊、夜间行人隐藏、常规行人 16 人仍在、路灯与窗灯熄灭', { noon: { stalls: sky.noon.stalls, nightPeds: sky.noon.nightPeds, base: sky.noon.basePeds, lightI: sky.noon.lightI, window: sky.noon.windowOp, moon: sky.noon.moonVisible } });
  check(sky.dusk.stalls > 0 && sky.dusk.stalls < 18 && sky.dusk.nightPeds > 0 && sky.dusk.windowOp > 0.2 && sky.deep.stalls === 0 && sky.deep.nightPeds === 0 && sky.deep.totalPeds === 0 && sky.deep.moonVisible, '17:30 傍晚摊位与人群开始聚集、窗灯亮起；02:00 深夜收摊后街道安静但路灯/月光仍照着街道', { dusk: { stalls: sky.dusk.stalls, peds: sky.dusk.nightPeds, window: sky.dusk.windowOp }, deep: { stalls: sky.deep.stalls, peds: sky.deep.totalPeds, lightI: sky.deep.lightI, moon: sky.deep.moonVisible } });
  // 渲染帧稳定性：夜间大量灯光/摊位下渲染器仍持续出帧且无报错
  await ev(`(()=>{const w=__WMRS__; w.state.worldMinutes=20.5*60; w.updateHUD(true);})()`); await sleep(160);
  const f0 = await ev('Game3D.engine.debug.frames'); const advanced = await waitFor(`Game3D.engine.debug.frames > ${f0 + 2}`, 5000);
  const renderInfo = await ev(`({frames:Game3D.engine.debug.frames,errors:(window.__renderErrors||[]).length})`);
  check(advanced && renderInfo.frames > f0 + 2 && page.errors.length === 0, '20:30 夜间街景真实渲染持续出帧（含 38 个行人、18 个摊位、路灯与窗灯），全程无 JavaScript 错误', { f0, ...renderInfo, pageErrors: page.errors.slice(0, 3) });
  log(`\n夜间街道专项验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('夜间街道专项验收异常：', e); try { console.error('页面错误:', page.errors.slice(-8)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
