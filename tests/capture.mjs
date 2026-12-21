// 生成 docs/screenshots/ 中的 20 张 BUILD 3.0 精选画面：标题仍为原 2D 主视觉，游戏内全部为真实 WebGL 第一人称 3D 场景 + DOM 界面。
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, launchPage, sleep } from './cdp.mjs';
const outDir = path.join(ROOT, 'docs', 'screenshots'); fs.mkdirSync(outDir, { recursive: true });
const { server, url } = await startServer();
const page = await launchPage(9338);
const ev = e => page.eval(e);
const snap = async name => { const fp = await page.screenshot(name); fs.copyFileSync(fp, path.join(outDir, name)); console.log('capture:', name); };
const hideOverlays = () => ev(`(()=>{const z=document.getElementById('zoneBanner'); if(z)z.classList.remove('show'); const t=document.getElementById('toasts'); if(t)t.innerHTML=''; const fx=document.getElementById('fxLayer'); if(fx)fx.innerHTML=''; if(window.GameCinematics)GameCinematics.stop(); const c=document.getElementById('caughtOverlay'); if(c)c.classList.remove('show'); const a=document.getElementById('chaseAlert'); if(a)a.classList.add('hidden'); const h=document.getElementById('fpMouseHint'); if(h)h.style.display='none';})()`);
const setFlags = async obj => { await ev(`(()=>{Object.assign(window.__WMRS__.state.flags, ${JSON.stringify(obj)}); window.__WMRS__.syncWatchers(); window.__WMRS__.updateHUD(true);})()`); await sleep(120); };
const go = async (x, y, mapId, yaw = 0, pitch = 0) => {
  await ev(`(()=>{const w=__WMRS__; w.teleport(${x},${y}${mapId ? ',' + JSON.stringify(mapId) : ''}); w.state.flashlight=true; w.state.battery=100; w.state.crouch=false; w.runtime.invulnT=99999; w.state.sanity=Math.max(62, w.state.sanity); w.setLook(${yaw},${pitch}); w.updateHUD(true);})()`);
  await hideOverlays(); await sleep(520); await hideOverlays(); await sleep(100);
};
async function pressE() { await page.press('KeyE', 'e'); await sleep(240); }
async function advanceAll(max = 120) { for (let i = 0; i < max; i++) { if (await ev('window.__WMRS__.ui.screen!=="dialog"')) return; await page.press('KeyE', 'e'); await sleep(20); } }
async function clickSel(sel) { await sleep(140); const ok = await ev(`!!document.querySelector(${JSON.stringify(sel)})`); if (!ok) throw new Error('元素不存在: ' + sel); await page.realClick(sel); await sleep(240); }
try {
  await page.goto(url); await sleep(700);
  await snap('01-title.png');
  await page.realClick('[data-action="start-new"]'); await sleep(350); await snap('02-avatar-picker.png'); await ev('(()=>{const b=document.querySelector(\'[data-action="avatar-confirm"]\'); if(b) b.click();})()'); await sleep(300); await snap('02-intro.png');
  await page.realClick('[data-action="intro-enter"]'); await sleep(1000); await ev('__WMRS__.runtime.invulnT=99999'); await hideOverlays();
  // 表世界：站在北街中央，面向深空科技体验馆与北街 15 号院
  await go(1040, 615, 'realworld', -0.62, 0.11); await snap('03-realworld-street.png');
  await go(1495, 600, 'realworld', 0.1, 0.135); await snap('04-film-set.png');
  // 里世界：1044 凶宅
  await setFlags({ visited_apt: true, tv_done: true, ring: true, key: true, human_pupa: true, eight_song: true, read_song: true });
  await go(330, 3845, 'apartment', 0.15, 0.05); await snap('05-home-1044.png');
  // 三楼：孟诗与晨晨（饺子桌）、1034 哭的房间
  await setFlags({ fuse_done: true, talisman_given: true, chenchen_saved: true, skill_hide: true, met_meng: true, patch_p2: true, read_rules: true, read_meng: true, meng_truth: true });
  await go(520, 4512, 'apartment', 1.0, 0.015); await snap('06-floor3-mengshi.png');
  await setFlags({ chenchen_saved: false, patch_p2: false });
  await go(872, 4452, 'apartment', 0.14, 0.035); await snap('07-floor3-1034.png');
  await setFlags({ chenchen_saved: true, patch_p2: true });
  // 五楼：徐琴的晚餐、1051 吃人的房间
  await setFlags({ no_look_done: true, xq_friend: true, explore5_done: true, midnight_butcher: true, ate_pig_heart: true });
  await go(475, 3370, 'apartment', 0.34, 0.02); await snap('08-floor5-xuqin.png');
  await go(905, 3388, 'apartment', 0.02, 0.045); await snap('09-floor5-1051.png');
  // 六楼：外来者巢穴（虫楼还在门洞里）、药与蛹
  await setFlags({ six_1064_cleared: false, six_1062_cleared: false, six_explored: false, mirror_done: false });
  await go(352, 2748, 'apartment', -0.43, 0.025); await snap('10-floor6-outsiders.png');
  // 七楼：镜屋
  await go(368, 2094, 'apartment', 0.0, 0.045); await snap('11-floor7-mirror-room.png');
  // 镜神的游戏（真实交互进入）
  await go(360, 2025); await pressE(); await sleep(200); await advanceAll(); await sleep(200);
  await sleep(160);
  const mstate = await ev('(()=>{const u=window.__WMRS__.ui;return u.modal&&u.modal.type==="mirror"?{phase:u.mirror.phase,show:u.mirror.showIdx}:null})()');
  if (mstate && mstate.phase === 'show' && mstate.show < 0) await sleep(720);
  await snap('15-mirror-game.png');
  await page.press('Escape', 'Escape'); await sleep(260);
  // 八楼：瞳屋与应月（三种线索已齐、满屋眼睛睁开）
  await setFlags({ mirror_done: true, skill_mirror_bless: true, ying_bed_done: true, ying_diary_done: true, ying_doll_done: true, ying_clues: true, doll_clue: true, goldfish: true, yingyue_done: false });
  await go(452, 1548, 'apartment', 1.02, 0.015); await snap('12-floor8-yingyue.png');
  // 九楼：楼长试炼（真实弹窗）与 1094 木偶
  await setFlags({ six_1064_cleared: true, six_1062_cleared: true, six_explored: true, patch_p3: true, yingyue_done: true, skill_childking: true, patch_p1: true, patch_p2: true, patch_p4: true, patch_p5: true, patch_p6: false, patch_p7: false, warden_done: false, warden_title: false, skill_zhaohun: false });
  await go(340, 900); await pressE(); await sleep(240); await clickSel('[data-action="confirm-accept"]'); await sleep(300);
  await snap('16-trial.png');
  for (const idx of [0, 1, 1, 2]) { await clickSel(`[data-action="trial-option"][data-index="${idx}"]`); await sleep(260); }
  await advanceAll(); await sleep(280);
  await setFlags({ skill_mirror_bless: true });
  await go(762, 932, 'apartment', -0.88, 0.085); await snap('13-floor9-puppet.png');
  // 十楼：1101 手绘地图
  await go(330, 192); await pressE(); await sleep(220); await advanceAll(); await sleep(240);
  await go(330, 300, 'apartment', 0.0, 0.085); await snap('14-floor10-map-room.png');
  // 档案、地图、商店、结局
  await setFlags({ yingyue_done: true, skill_childking: true, family_restored: true, skill_touch: true, real_truth: true, film_upgraded: true, film_job: true, case_meng: true, case_forest: true, case_yingyue: true, read_truth: true, read_forest: true, read_ying: true, read_meng_case: true, warden_done: true, warden_title: true, skill_zhaohun: true, patch_p6: true, patch_p7: true, map_unlocked: true, loot_1101: true, teacher_pass: true, cursed_homework: true, met_huang: true, chat_444: true, cinema_pass: true, cursed_photo: true });
  await ev('window.__WMRS__.state.currency = 18; window.__WMRS__.state.sanity=86; window.__WMRS__.state.battery=74; window.__WMRS__.state.worldMinutes=196; window.__WMRS__.updateHUD(true)');
  await go(300, 3835);
  await ev('__WMRS__.openJournal()'); await sleep(280); await clickSel('[data-action="journal-tab"][data-tab="profile"]'); await hideOverlays(); await snap('17-journal-profile.png');
  await page.press('Escape', 'Escape'); await sleep(220);
  await ev('__WMRS__.openMap()'); await sleep(380); await hideOverlays(); await snap('18-map-unlocked.png');
  await page.press('Escape', 'Escape'); await sleep(240);
  await go(215, 3345); await pressE(); await sleep(220); await hideOverlays(); await snap('19-xuqin-shop.png');
  await page.press('Escape', 'Escape'); await sleep(240);
  await ev('window.__WMRS__.chooseEnding("both")'); await sleep(480);
  await ev('document.querySelector(".ending-body").scrollTop = 0'); await sleep(120);
  await snap('20-ending-true.png');
  console.log('页面错误:', page.errors.length, page.errors.slice(0, 3));
  if (page.errors.length) process.exitCode = 1;
} catch (e) { console.error('CAPTURE FAIL', e); console.error('errors:', page.errors.slice(0, 4)); process.exitCode = 1; }
finally { await page.close(); server.close(); }
