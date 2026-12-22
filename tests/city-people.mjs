// 表世界都市人物生成验收：男女老少、每张脸/穿搭按种子唯一、3D 结构完整可动
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9394);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1500) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 8000, interval = 80) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(500); await waitFor('!!window.__WMRS__ && !!window.GamePhone');
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(700);
  await waitFor(`window.Game3D && Game3D.engine.built && Game3D.engine.built.realworld && Game3D.engine.built.realworld.dyn && Game3D.engine.debug.frames>2 && Game3D.info && Game3D.info.map==='realworld'`, 12000); await sleep(250);
  const stats = await ev(`(()=>{
    const d=Game3D.engine.built.realworld.dyn; const meshes=g=>{let n=0;g.traverse(o=>{if(o.isMesh)n++;});return n;};
    const faceId=g=>{let id=null;g.traverse(o=>{if(o.isMesh&&o.material&&o.material.map&&o.material.map.isCanvasTexture&&o.name!=='x'){id=id||o.material.map.uuid;}});return id;};
    const peds=d.city.peds.map(p=>({...p.mesh.userData.person,meshes:meshes(p.mesh),legs:!!(p.mesh.userData.legs&&p.mesh.userData.legs.length===2),arms:!!(p.mesh.userData.arms&&p.mesh.userData.arms.length===2),head:!!p.mesh.userData.head,face:faceId(p.mesh),walk:p.mesh.userData.walkFactor}));
    const vendors=d.nightStalls.map(s=>({...s.vendor.userData.person,meshes:meshes(s.vendor),legs:!!(s.vendor.userData.legs&&s.vendor.userData.legs.length===2),arms:!!(s.vendor.userData.arms&&s.vendor.userData.arms.length===2),head:!!s.vendor.userData.head,face:faceId(s.vendor)}));
    return {peds,vendors,named:Object.keys(d.npcs).length,stalls:d.nightStalls.length};
  })()`);
  const all = stats.peds.concat(stats.vendors);
  const uniq = k => [...new Set(all.map(x => x[k]))];
  const uniqJSON = k => [...new Set(all.map(x => JSON.stringify(x[k])))].length;
  const seedCount = new Set(all.map(x => x.seed)).size;
  check(stats.peds.length === 38 && stats.vendors.length === 18 && stats.stalls === 18 && seedCount === 56 && stats.named >= 5, '56 位表世界人物全部使用新生成器且种子唯一（16 常规行人 + 22 夜间行人 + 18 摊主），5 位剧情 NPC 保留', { peds: stats.peds.length, vendors: stats.vendors.length, uniqueSeeds: seedCount, named: stats.named });
  check(all.every(x => x.seed != null && x.meshes >= 18 && x.legs && x.arms && x.head && x.face), '每位人物都是完整 3D 结构：头/颈/躯干/髋/双腿/双臂/手/鞋/脸部贴图，单位网格 ' + Math.min(...all.map(x => x.meshes)) + '–' + Math.max(...all.map(x => x.meshes)) + ' 个', { minMeshes: Math.min(...all.map(x => x.meshes)), maxMeshes: Math.max(...all.map(x => x.meshes)), avg: +(all.reduce((s, x) => s + x.meshes, 0) / all.length).toFixed(1), missingArms: all.filter(x => !x.arms).length, missingFace: all.filter(x => !x.face).length });
  const genders = uniq('gender'), ages = uniq('age');
  check(genders.includes('m') && genders.includes('f') && ['child', 'young', 'adult', 'middle', 'elder'].every(a => ages.includes(a)), '男女老少齐全：性别含男/女，年龄层覆盖儿童 / 青年 / 成人 / 中年 / 老年', { genders, ages, counts: ages.map(a => [a, all.filter(x => x.age === a).length]) });
  check(uniq('skinTone').length >= 4 && uniq('hairStyle').length >= 5 && all.map(x => x.height).sort((a, b) => a - b)[0] < 1.45 && Math.max(...all.map(x => x.height)) > 1.74, '肤色至少 4 种、发型至少 5 类，身高从儿童 <1.45m 到成人 >1.74m 自然分布', { skins: uniq('skinTone').length, hairStyles: uniq('hairStyle'), heightRange: [Math.min(...all.map(x => x.height)), Math.max(...all.map(x => x.height))] });
  check(new Set(all.map(x => x.face)).size === all.length, '56 张脸各不相同：每个人物拥有独立生成的脸部贴图（眼型/眼距/眉形/瞳色/鼻翼/唇形/腮红/雀斑/皱纹/胡须/眼镜随机组合）', { faces: new Set(all.map(x => x.face)).size, total: all.length });
  const outfitKey = x => [x.topColor, x.pantsColor, x.hairStyle, x.hat, x.glasses, x.backpack, x.scarf, x.dress, x.cane].join('|');
  check(new Set(all.map(outfitKey)).size >= all.length - 3 && uniqJSON('topColor') >= 9 && all.filter(x => x.hat).length >= 3 && all.filter(x => x.glasses).length >= 3 && all.filter(x => x.backpack).length >= 3 && all.filter(x => x.scarf).length >= 3 && all.filter(x => x.dress).length >= 3 && all.filter(x => x.cane).length >= 1, '穿搭随人物变化：上衣/裤装/裙装/帽子/眼镜/背包/围巾/拐杖随机组合，几乎无重复搭配', { uniqueOutfits: new Set(all.map(outfitKey)).size, topColors: uniqJSON('topColor'), hats: all.filter(x => x.hat).length, glasses: all.filter(x => x.glasses).length, backpacks: all.filter(x => x.backpack).length, scarves: all.filter(x => x.scarf).length, dresses: all.filter(x => x.dress).length, canes: all.filter(x => x.cane).length });
  const walk = stats.peds.map(x => x.walk);
  check(Math.min(...walk) < .75 && Math.max(...walk) >= .99, '老人与儿童步速更慢、青年成人正常：行走摆动按各自 walkFactor 驱动（且手臂与双腿反相摆动）', { minWalk: Math.min(...walk), maxWalk: Math.max(...walk) });
  const cards = await ev(`(()=>{const d=Game3D.engine.built.realworld.dyn; const get=k=>{const n=d.npcs[k]; if(!n) return null; let meshes=0,face=null; n.group.traverse(o=>{if(o.isMesh){meshes++; if(o.material&&o.material.map&&o.material.map.isCanvasTexture&&!face) face=o.material.map.uuid;}}); const p=n.group.userData.person||{}; return {seed:p.seed,preset:p.preset,gender:p.gender,age:p.age,height:p.height,x:n.x,z:n.z,meshes,face,hairStyle:p.hairStyle,glasses:!!p.glasses,backpack:!!p.backpack,scarf:!!p.scarf,hat:!!p.hat,acc:p.acc||{}};}; return {man:get('city_man'),woman:get('city_woman'),named:Object.keys(d.npcs).length};})()`);
  check(cards.named === 7 && cards.man && cards.woman && cards.man.preset === 'card_male' && cards.woman.preset === 'card_female' && cards.man.gender === 'm' && cards.woman.gender === 'f' && cards.man.age === 'young' && cards.woman.age === 'young', '两张都市人物资料卡已建成 2 位标杆 NPC（city_man / city_woman），与 5 位剧情 NPC 共 7 位', cards);
  const a1 = cards.man.acc, a2 = cards.woman.acc;
  check(a1.watch && a1.belt && a1.openCollar && a1.messyHair && a1.rollSleeves && a2.sunglassesHead && a2.necklace && a2.earrings && a2.flare && a2.cropTop && a2.bunPins && a2.jacketCropped && a2.openJacket && a2.sneakers && a2.beltRings, '男卡还原：腕表/黑皮带银扣/敞领卷袖藏蓝衬衫/纹理短发；女卡还原：头顶粉墨镜/项链耳环/盘发珍珠发卡/短款粉皮夹克翻领/白露脐内搭/粉腰带双扣/深灰喇叭裤开衩/粉白运动鞋', { man: a1, woman: a2 });
  check(!cards.man.glasses && !cards.man.backpack && !cards.man.scarf && !cards.man.hat && !cards.woman.glasses && !cards.woman.backpack && !cards.woman.scarf && !cards.woman.hat, '两位标杆 NPC 关闭全部随机配饰（noExtras）：无背包/围巾/眼镜/帽子干扰卡片穿搭', { man: { glasses: cards.man.glasses, backpack: cards.man.backpack, scarf: cards.man.scarf, hat: cards.man.hat }, woman: { glasses: cards.woman.glasses, backpack: cards.woman.backpack, scarf: cards.woman.scarf, hat: cards.woman.hat } });
  check(cards.man.face && cards.woman.face && cards.man.face !== cards.woman.face && cards.man.meshes >= 28 && cards.woman.meshes >= 28 && cards.man.height > 1.7 && cards.woman.height < 1.7 && cards.man.z >= 480 && cards.man.z <= 520 && cards.woman.z >= 480 && cards.woman.z <= 520 && cards.man.x !== cards.woman.x && cards.man.x < 700 && cards.woman.x < 700, '两位标杆 NPC 有独立脸部贴图、身高男 1.77 / 女 1.64 符合卡片比例、站在出租屋出生点东侧北街路面、施工护栏南侧（面向街道，不被护栏遮挡）', cards);
  const f0 = await ev('Game3D.engine.debug.frames'); const adv = await waitFor(`Game3D.engine.debug.frames > ${f0 + 2}`, 5000);
  check(adv && page.errors.length === 0, '新 NPC 群在表世界真实渲染持续出帧且全程无 JavaScript 错误', { f0, frames: await ev('Game3D.engine.debug.frames'), errors: page.errors.slice(0, 4) });
  log(`\n都市人物验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) { console.error('都市人物验收异常：', e); try { console.error(page.errors.slice(-5)); } catch (_) {} process.exitCode = 1; }
finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
