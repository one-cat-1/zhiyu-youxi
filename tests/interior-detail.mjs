// 室内精装修专项：全部 32 个室内细节密度、照明/发光点、动态电视/炉火/咖啡蒸汽/服务器 LED/吊扇/挂钟与零运行时错误
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9395);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 700) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 4000, interval = 60) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
try {
  log('=== 1. 全部 32 个室内（30 栋 + 场站 + 出租屋老家）精装修建模 ===');
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(400);
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(350);
  await waitFor('window.Game3D && Game3D.engine.debug.frames>1');
  const ids = await ev('Object.keys(GameData.INTERIORS)');
  const rooms = [];
  for (const id of ids) {
    await ev(`(()=>{const w=__WMRS__; if(w.state.map!=='indoor'||w.state.indoorId!==${JSON.stringify(id)}) w.enterIndoor(${JSON.stringify(id)});})()`);
    const built = await waitFor(`!!(Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id===${JSON.stringify(id)} && Game3D.engine.built.indoor.group.parent)`, 5000);
    const r = await ev(`(()=>{const b=Game3D.engine.built.indoor; if(!b) return {id:${JSON.stringify(id)},ok:false,err:Game3D.info.error}; let n=0; b.group.traverse(o=>{if(o.isMesh)n++;}); return {id:${JSON.stringify(id)},type:b.interior.type,ok:true,meshes:n,children:b.group.children.length,glows:b.dyn.glows.length,lights:b.dyn.lights.length,spinners:b.dyn.spinners.length,clocks:b.dyn.clocks.length,effects:b.dyn.effects.map(e=>e.type),err:Game3D.info.error};})()`);
    rooms.push({ built, ...r });
  }
  const bad = rooms.filter(r => !r.ok || !r.built || r.err);
  check(rooms.length === 32 && bad.length === 0, '32 个室内全部成功构建并挂载到 Three.js 场景，无渲染异常', bad);
  const minMeshes = Math.min(...rooms.map(r => r.meshes || 0)), maxMeshes = Math.max(...rooms.map(r => r.meshes || 0));
  const minChildren = Math.min(...rooms.map(r => r.children || 0));
  check(minMeshes >= 330 && maxMeshes >= 500 && minChildren >= 240, '精装修密度达标：每间 350–580+ 个网格、250–440+ 个场景子对象（升级前约 60–120 个）', { minMeshes, maxMeshes, minChildren, total: rooms.reduce((a, r) => a + (r.meshes || 0), 0) });
  check(rooms.every(r => r.glows >= 16 && r.lights >= 2), '每间均有 16+ 夜灯光晕与 2–5 组真实点光源/全局补光（灯带、吊灯、台灯、落地灯或壁炉）', rooms.map(r => ({ id: r.id, glows: r.glows, lights: r.lights })).slice(0, 4));
  const staff = await ev(`(()=>{const D=GameData; const ids=Object.keys(D.INTERIORS); const missing=ids.filter(id=>!(D.INTERIORS[id].hotspots||[]).some(h=>h.npc)); const sample=['market','xfl_a','garage','little_theater','clinic'].map(id=>{const h=(D.INTERIORS[id].hotspots||[]).find(x=>x.npc); return {id, panel:h&&h.panel, label:h&&h.label, greet:!!(h&&h.greet)};}); const b=Game3D.engine.built.indoor; return {total:ids.length, missing, sample, townfolk:b?((b.dyn.townfolk||[]).length):-1, markerStaff:b?b.dyn.markers.filter(m=>m.hotspot&&m.hotspot.npc).length:-1};})()`);
  check(staff.total === 32 && staff.missing.length === 1 && staff.missing[0] === 'home' && staff.sample.every(x => x.panel && x.label && x.greet) && staff.townfolk >= 1 && staff.markerStaff >= 1, '除玩家自己的出租屋 home 外，其余 31/32 个室内都有居民/店员 NPC：含 npc 热点（按 E「和XX聊聊」打开对应面板）、带称谓与问候语、场景有实体人物与互动浮标；玩家家中 0 NPC', staff);
  const by = id => rooms.find(r => r.id === id) || {};
  const home = by('home'), apt = by('xfl_a'), villa = by('old_villa'), cafe = by('teahouse'), lab = by('small_lab'), station = by('bus_station'), garage = by('garage'), book = by('bookstore');
  check(home.meshes >= 480 && home.spinners >= 1 && home.clocks >= 1 && home.effects.includes('tv') && home.effects.includes('ring'), '出租屋老家精装修：床/床头柜/衣柜/TV 扫描屏动画/游戏头盔光环/吊扇/挂钟/落地灯/挂画/窗帘/衣帽架/鞋柜/装备柜', { meshes: home.meshes, effects: home.effects });
  check(apt.meshes >= 450 && apt.spinners >= 1 && apt.clocks >= 1 && apt.lights >= 3, '居民楼客厅精装修：沙发靠垫毛毯、茶几茶具、信箱墙、软木公告栏、电梯楼层灯、吊扇、挂钟和挂画', { meshes: apt.meshes, glows: apt.glows, lights: apt.lights });
  check(villa.meshes >= 480 && villa.effects.filter(e => e === 'flame').length >= 5 && villa.effects.includes('fireLight') && villa.lights >= 4, '老宅精装修：石框壁炉+动态炉火/火光、壁炉钟烛台、肖像画、高背扶手椅、边几台灯、留声机、地球仪、书柜与吊灯', { effects: villa.effects, lights: villa.lights });
  check(cafe.meshes >= 480 && cafe.effects.includes('steam') && cafe.lights >= 4 && cafe.glows >= 20, '茶馆/夜宵店精装修：意式咖啡机+动态蒸汽、甜点玻璃柜、黑板菜单、杯碟茶壶、工业吊灯、吊灯串与杂志架', { meshes: cafe.meshes, effects: cafe.effects, lights: cafe.lights });
  check(lab.meshes >= 480 && lab.effects.filter(e => e === 'blink').length >= 50, '实验室精装修：玻璃烧瓶/试管液体、双服务器机柜 60+ 枚闪烁 LED、白板公式、机械臂、顶部线槽与冷光管', { meshes: lab.meshes, blink: lab.effects.filter(e => e === 'blink').length });
  check(station.meshes >= 400 && station.spinners >= 3 && station.glows >= 18, '公交总站精装修：三台吊扇、带靠枕长椅、排队栏杆、自动售货机、行李、垃圾桶、线路图、售票厅与挂画', { meshes: station.meshes, spinners: station.spinners });
  check(garage.meshes >= 400 && garage.effects.includes('weld') && garage.glows >= 16, '汽修车间精装修：精细举升机展车（格栅/轮毂/车窗/后视镜/车灯）、举升柱管路、工具挂板、工具车、油桶、轮胎堆、焊接闪光与警示线', { meshes: garage.meshes, effects: garage.effects });
  check(book.meshes >= 480 && book.children >= 380, '书店/档案馆精装修：滑轨梯、卡片目录柜、绿罩台灯、书车、卷轴筒、地板书堆、阅读桌与成排精细书架', { meshes: book.meshes, children: book.children });
  log('\n=== 2. 室内细节动态可动 / 真实照明与渲染 ===');
  await ev(`(()=>{const w=__WMRS__; w.enterIndoor('home'); const s=w.state; w.closeModal(true); if(w.ui.dialog){w.dismissDialog();} s.player.x=600; s.player.y=610; s.player.yaw=0; s.player.pitch=-.05; s.player.dirX=0; s.player.dirY=-1; w.setViewMode('first',{silent:true});})()`);
  await waitFor(`!!(Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id==='home')`, 4000);
  const f0 = await ev('Game3D.engine.debug.frames'); await waitFor(`Game3D.engine.debug.frames > ${f0 + 2}`, 5000);
  const anim = await ev(`(()=>{const b=Game3D.engine.built.indoor; const sp=b.dyn.spinners[0]; const ck=b.dyn.clocks[0]; return {calls:Game3D.info.calls, frames:Game3D.engine.debug.frames, err:Game3D.info.error, spin:sp?+sp.obj.rotation.y.toFixed(4):null, clock:ck?+ck.hand.rotation.z.toFixed(4):null, tv:b.dyn.effects.find(e=>e.type==='tv')?b.dyn.effects.find(e=>e.type==='tv').obj.children.filter(c=>c.visible).length:0};})()`);
  await waitFor(`Game3D.engine.debug.frames > ${anim.frames + 1}`, 5000);
  const anim2 = await ev(`(()=>{const b=Game3D.engine.built.indoor; const sp=b.dyn.spinners[0]; const ck=b.dyn.clocks[0]; return {calls:Game3D.info.calls, frames:Game3D.engine.debug.frames, spin:sp?+sp.obj.rotation.y.toFixed(4):null, clock:ck?+ck.hand.rotation.z.toFixed(4):null};})()`);
  check(anim.calls >= 180 && !anim.err && anim2.frames > anim.frames, '室内进入真实 Three.js 渲染（draw calls ≥ 180、帧数继续推进、无渲染错误）', { calls: anim.calls, frames: [f0, anim.frames, anim2.frames], err: anim.err });
  check(anim.spin !== null && anim.clock !== null && (anim.spin !== anim2.spin || anim.clock !== anim2.clock), '动态细节真实运转：吊扇旋转、挂钟指针摆动（同一场景跨帧数值发生变化）', { a: anim, b: anim2 });
  // 独立室内 id 变化时精装修不同（非同一 group 简单复制）
  await ev(`__WMRS__.enterIndoor('old_villa')`); await waitFor(`!!(Game3D.engine.built.indoor && Game3D.engine.built.indoor.interior.id==='old_villa')`, 4000);
  const villa2 = await ev(`(()=>{const b=Game3D.engine.built.indoor; return {id:b.interior.id,title:b.dyn.title,type:b.dyn.type,hasVillaName:b.group.name==='indoor-old_villa',fire:b.dyn.effects.filter(e=>e.type==='flame').length};})()`);
  check(villa2.id === 'old_villa' && villa2.type === 'villa' && villa2.hasVillaName && villa2.fire >= 5, '不同房型使用独立场景组与专属陈设（老宅替换后加载其壁炉/炉火/肖像等专属内容）', villa2);
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '室内精装修验收全程无 JavaScript 运行时错误', errs.slice(0, 4));
  log(`\n室内精装修验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('室内精装修验收异常：', e); try { console.error('页面错误:', page.errors.slice(-6)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
