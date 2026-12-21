// 机制验收：真实走楼道 / 无面鬼追逐与被抓 / 精神耗竭 / 多结局与图鉴 / 旧存档兼容
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9353);
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const ev = e => page.eval(e);
const flags = () => ev('window.__WMRS__.state.flags');
async function waitFor(e, t = 5000, i = 80) { const s = Date.now(); while (Date.now() - s < t) { if (await ev(e)) return true; await sleep(i); } return false; }
async function clickSel(s) { await sleep(110); await page.realClick(s); await sleep(220); }
async function pressE() { await page.press('KeyE', 'e'); await sleep(200); }
async function advanceAll(n = 100) { for (let i = 0; i < n; i++) { if (await ev('window.__WMRS__.ui.screen!=="dialog"')) return; await page.press('KeyE', 'e'); await sleep(22); } }
async function keyDown(code, key, mod) { await page.key(code, key); }
async function hold(code, key, ms, mods) { await page.key(code, key, mods ? { modifiers: mods } : {}); await sleep(ms); await page.key(code, key, { up: true }); await sleep(90); }
async function holdUntil(code, key, expr, timeout = 5000, sprint = false) {
  if (sprint) await page.key('ShiftLeft', 'Shift', { modifiers: 8, noChar: true });
  await page.key(code, key);
  const t = Date.now();
  while (Date.now() - t < timeout) { await sleep(45); if (await ev(expr)) break; }
  await page.key(code, key, { up: true });
  if (sprint) await page.key('ShiftLeft', 'Shift', { up: true, modifiers: 8 });
  await sleep(150);
}
const px = () => ev('(()=>{const p=window.__WMRS__.state.player;return {x:p.x,y:p.y}})()');
async function newRun() {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(450);
  await clickSel('[data-action="start-new"]'); await sleep(220); await clickSel('[data-action="avatar-confirm"]'); await sleep(220); await clickSel('[data-action="intro-enter"]'); await sleep(350);
}

try {
  log('=== 1. 真实键盘走楼道：1044 → 走廊 → 楼梯井 → 五楼 → 1052 ===');
  await newRun();
  await ev('window.__WMRS__.teleport(170,440)'); await sleep(160); await pressE(); await sleep(300); await advanceAll();
  check((await ev('window.__WMRS__.state.map')) === 'apartment', '进入里世界 1044');
  // 从出生点走到门洞中线（需要 x∈[313,347]），再穿过门到四楼走廊
  await holdUntil('KeyD', 'd', 'window.__WMRS__.state.player.x >= 322', 2500); // 322 + 按键轮询过冲后仍落在门洞中线 [313,337]，不会擦到 1044 家具碰撞体
  let p = await px();
  check(p.x >= 313 && p.x <= 350, '右移后对准1044门洞中线', p);
  await holdUntil('KeyS', 's', 'window.__WMRS__.state.player.y >= 4055', 4500);
  p = await px();
  check(p.y > 4025 && p.x > 295 && p.x < 370, '键盘从1044走过门洞进入四楼走廊', p);
  // 沿走廊向右走到楼梯井
  await holdUntil('KeyD', 'd', 'window.__WMRS__.state.player.x >= 1145', 9000, true);
  p = await px();
  check(p.x > 1125 && p.y > 4020 && p.y < 4125, '键盘沿四楼走廊抵达楼梯井', p);
  // 沿楼梯井向上走到五楼平台
  await holdUntil('KeyW', 'w', 'window.__WMRS__.state.player.y <= 3465', 7500, true);
  p = await px();
  check(p.y < 3525 && p.y > 3418 && p.x > 1120, '键盘沿楼梯井从四楼走到五楼平台', p);
  // 沿五楼走廊向左走到门洞中线，再向上进入 1052
  await holdUntil('KeyA', 'a', 'window.__WMRS__.state.player.x <= 332', 9000, true);
  p = await px();
  check(p.x < 368 && p.x > 295 && p.y > 3418 && p.y < 3525, '键盘走到五楼门洞前', p);
  await holdUntil('KeyW', 'w', 'window.__WMRS__.state.player.y <= 3370', 3500);
  p = await px();
  check(p.y < 3400 && p.x > 295 && p.x < 370, '键盘穿过 1052 门洞进入徐琴的房间', p);

  log('\n=== 2. 无面鬼：出现、追逐、被抓后回到1044 ===');
  await ev('window.__WMRS__.state.sanity=100; window.__WMRS__.debugSetFlag("meng_truth",true)'); await sleep(200);
  check(await ev('window.__WMRS__.runtime.watchers.length') === 1, '孟诗坦白后无面鬼出现在楼梯间');
  await ev('window.__WMRS__.teleport(1176,3380)'); await sleep(150);
  const chased = await waitFor('window.__WMRS__.runtime.chase === true', 3500, 70);
  check(chased, '玩家暴露在手电与无面鬼视线中，触发追逐');
  check(await ev('!document.getElementById("chaseAlert").classList.contains("hidden")'), '追逐时显示无面鬼警示条');
  const caught = await waitFor('window.__WMRS__.state.stats.caught >= 1', 5500, 80);
  check(caught, '被无面鬼追上，计入 caught 次数');
  let st = await ev('(()=>{const s=window.__WMRS__.state,w=window.__WMRS__;return {map:s.map,x:s.player.x,y:s.player.y,sanity:s.sanity,caught:s.stats.caught,inv:w.runtime.invulnT,chase:w.runtime.chase}})()');
  check(st.map === 'apartment' && Math.abs(st.x - 300) < 5 && Math.abs(st.y - 3810) < 5, '被抓后在1044凶宅惊醒', st);
  check(st.sanity < 100 && st.chase === false && st.caught >= 1, '被抓扣除精神阈值并解除追逐', st);
  await sleep(400);
  await ev('window.__WMRS__.debugSetFlag("no_look_done", true)'); await sleep(400);
  check(await ev('window.__WMRS__.runtime.watchers.length') === 0, '「不要回头」完成后无面鬼不再刷新');

  log('\n=== 3. 精神耗竭与自动恢复 ===');
  await ev('window.__WMRS__.teleport(300,3830)'); await sleep(200);
  await ev('window.__WMRS__.state.sanity=0'); await sleep(500);
  st = await ev('window.__WMRS__.state');
  check(st.sanity === 50 && st.stats.collapses >= 1, '精神阈值耗尽后触发昏厥，在1044醒来并恢复至50', { sanity: st.sanity, collapses: st.stats.collapses });

  log('\n=== 4. 前半段负条件：未收网时“两面皆开”不可选；正面结局 ===');
  await ev('window.__WMRS__.state.flags.family_restored=true; window.__WMRS__.state.flags.warden_done=true; window.__WMRS__.state.flags.real_truth=false; window.__WMRS__.updateHUD(true);');
  await ev('window.__WMRS__.teleport(500,3920)'); await sleep(180); await pressE(); await sleep(220);
  let mi = await ev('(()=>{const m=window.__WMRS__.ui.modal;return m&&m.type==="choice"?{title:m.spec.title,choices:m.spec.choices.map(c=>({label:c.label,disabled:!!c.disabled}))}:null})()');
  check(mi && mi.title.includes('你要打开哪一面'), '黑盒最终选择打开');
  check(mi && mi.choices[2].disabled === true && mi.choices[2].label.includes('尚未满足条件'), '未完成现实收网时，“两面皆开”被锁定', mi && mi.choices[2]);
  check(mi && mi.choices.length === 4 && mi.choices[3].label.includes('收回手'), '提供“收回手”选项，不会误触结局');
  await clickSel('[data-action="choice-pick"][data-index="3"]'); await sleep(200);
  check((await ev('window.__WMRS__.ui.modal')) === null, '收回手后关闭黑盒选择');
  // 再次打开，选正面
  await pressE(); await sleep(200); await clickSel('[data-action="choice-pick"][data-index="0"]'); await sleep(400);
  check(await ev('window.__WMRS__.ui.screen') === 'ending', '选择「正面」进入结局');
  check(await ev('document.querySelector(".ending-title").textContent') === '醒来的演员', '正面结局标题：醒来的演员');
  check(await ev('window.__WMRS__.meta.endings.includes("front") && window.__WMRS__.meta.endings.includes("both")===false'), '结局图鉴记录正面结局');
  // 返回标题并续玩，选反面
  await ev('document.querySelector(\'[data-action="ending-title"]\').scrollIntoView({block:"center"})'); await sleep(200);
  await clickSel('[data-action="ending-title"]'); await sleep(300);
  check(await ev('window.__WMRS__.ui.screen') === 'title', '正面结局返回标题');
  check((await ev('document.getElementById("endingCount").textContent')).startsWith('1 / 3'), '图鉴计数 1 / 3');
  check(await ev('window.__WMRS__.meta.endings.length') === 1, '本页为清空后的独立环境：仅解锁 front');
  await page.press('Enter', 'Enter'); await sleep(450);
  check(await ev('window.__WMRS__.state.map') === 'apartment', '续玩回到1044（结局后仍可回看）');
  await ev('window.__WMRS__.teleport(500,3920)'); await sleep(180); await pressE(); await sleep(200);
  await clickSel('[data-action="choice-pick"][data-index="1"]'); await sleep(400);
  check(await ev('document.querySelector(".ending-title").textContent') === '第四十六次', '选择「反面」进入结局：第四十六次');
  check(await ev('window.__WMRS__.meta.endings.includes("back")'), '结局图鉴记录反面结局');
  await ev('document.querySelector(\'[data-action="ending-title"]\').scrollIntoView({block:"center"})'); await sleep(200);
  await clickSel('[data-action="ending-title"]'); await sleep(300);
  check((await ev('document.getElementById("endingCount").textContent')).startsWith('2 / 3'), '标题图鉴累计 2 / 3');

  log('\n=== 5. 结局回廊 / 帮助 / 重启确认框 / 旧存档兼容 ===');
  await clickSel('[data-action="title-endings"]'); await sleep(250);
  let g = await ev('(()=>{const m=window.__WMRS__.ui.modal;return {type:m&&m.type,cards:document.querySelectorAll(".gallery-card").length,unlocked:document.querySelectorAll(".gallery-card.unlocked").length}})()');
  check(g.type === 'gallery' && g.cards === 3 && g.unlocked === 2, '回廊显示 3 张结局卡，其中 2 张已解锁', g);
  await page.press('Escape', 'Escape'); await sleep(150);
  await clickSel('[data-action="title-help"]'); await sleep(200);
  check(await ev('document.querySelectorAll(".help-block").length === 10 && ["屏息", "我的邻居们 · N"].every(t => document.querySelector(".help-grid").textContent.includes(t))'), '帮助界面含 10 个说明块与夜探、邻居操作' );
  check(await ev('document.querySelector(".help-grid").textContent.includes("第一人称") && document.querySelector(".help-keys").textContent.includes("鼠标")'), '帮助界面列出鼠标环视与 3D 操作键位');
  await page.press('Escape', 'Escape'); await sleep(150);
  // 重启确认：有存档时点击开始新游戏 -> confirm
  await clickSel('[data-action="start-new"]'); await sleep(200);
  check((await ev('window.__WMRS__.ui.modal&&window.__WMRS__.ui.modal.type')) === 'confirm', '有存档时开始新游戏弹出确认框');
  await clickSel('[data-action="close-modal"]'); await sleep(180);
  check(await ev('window.__WMRS__.ui.screen') === 'title', '取消确认仍停留在标题');
  // 旧 v1 存档应被拒绝（不崩溃，不误读）
  await ev('localStorage.clear(); localStorage.setItem("wmrs_save_v1", JSON.stringify({v:1,state:{map:"overworld",flags:{}}})); localStorage.setItem("wmrs_save_v2", JSON.stringify({v:2,state:{v:1,map:"overworld"}}))');
  await page.goto(url); await sleep(400);
  check(await ev('window.__WMRS__.hasSave() === false'), 'v1 旧版存档不被误判为可继续');
  await page.press('Enter', 'Enter'); await sleep(250);
  if (await ev('window.__WMRS__.ui.modal && window.__WMRS__.ui.modal.type === "avatar"')) { await clickSel('[data-action="avatar-confirm"]'); await sleep(250); }
  check(await ev('window.__WMRS__.ui.screen') === 'intro', '无新存档时按 Enter 进入开场白');
  check(page.errors.length === 0, '机制测试无运行时错误', page.errors.slice(0, 5));
} catch (e) {
  fail++; log('  ✗ 机制测试异常：' + (e && e.stack || e));
  try { log('STATE ' + JSON.stringify(await ev('(()=>{const s=window.__WMRS__.state,w=window.__WMRS__;return {map:s.map,x:s.player.x,y:s.player.y,flags:s.flags,screen:w.ui.screen,modal:w.ui.modal&&w.ui.modal.type,chase:w.runtime.chase,watchers:w.runtime.watchers.length}})()'))); } catch (e2) { /* ignore */ }
  try { log('ERRORS ' + JSON.stringify(page.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n机制验收：${pass} 通过 / ${fail} 失败` + (page.errors.length ? ` / 运行时错误 ${page.errors.length}` : ''));
  const fs = await import('node:fs'); const path = await import('node:path'); const { ROOT } = await import('./cdp.mjs');
  fs.writeFileSync(path.join(ROOT, 'tests/mechanics-last.log'), lines.join('\n') + '\n' + (page.errors.length ? '\nERRORS:\n' + page.errors.join('\n') : ''), 'utf8');
  await page.close(); server.close();
  if (fail > 0 || page.errors.length > 0) process.exitCode = 1;
}
