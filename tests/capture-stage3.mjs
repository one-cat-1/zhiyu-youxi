// 第三阶段关键界面截图（玩家形象 / 实时看电视 / 不要回头 / 未完待续 / 联机大厅 / 聊天 / 求援画面 / 建议 / 交易）
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startServer, launchPage, sleep, ROOT } from './cdp.mjs';
const outDir = path.join(ROOT, 'docs', 'screenshots'); fs.mkdirSync(outDir, { recursive: true });
const PORT = 8796, MP_URL = `http://127.0.0.1:${PORT}/index.html`;
const { server, url } = await startServer();
const py = spawn('python', ['server.py', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore', env: Object.assign({}, process.env, { COOP_QUIET: '1' }) });
const A = await launchPage(9431); let B = null;
const evA = e => A.eval(e);
const waitFor = async (pg, expr, t = 6000, i = 80) => { const s = Date.now(); while (Date.now() - s < t) { if (await pg.eval(expr)) return true; await sleep(i); } return false; };
async function snap(pg, name) { const fp = await pg.screenshot(name); fs.copyFileSync(fp, path.join(outDir, name)); console.log('capture:', name); }
const hideA = () => evA(`(()=>{const z=document.getElementById('zoneBanner'); if(z)z.classList.remove('show'); const t=document.getElementById('toasts'); if(t)t.innerHTML=''; const fx=document.getElementById('fxLayer'); if(fx)fx.innerHTML=''; const c=document.getElementById('caughtOverlay'); if(c)c.classList.remove('show'); const h=document.getElementById('fpMouseHint'); if(h)h.style.display='none';})()`);
try {
  for (let i = 0; i < 40; i++) { await sleep(150); try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) break; } catch (e) { /* wait */ } }
  await A.goto(url); await sleep(450); await evA('localStorage.clear()'); await A.goto(url); await sleep(550); await hideA(); await sleep(400);
  await snap(A, 's3-title.png');
  // 1. 玩家形象选择
  await A.eval('document.querySelector(\'[data-action="title-avatar"]\').click()'); await sleep(700);
  await snap(A, 's3-avatar-picker.png');
  await A.eval('document.querySelector(\'.avatar-card[data-avatar="nv2"]\').click()'); await sleep(150);
  await A.eval('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(250);
  await A.eval('document.querySelector(\'[data-action="start-new"]\').click()'); await sleep(350); await A.eval('document.querySelector(\'[data-action="avatar-confirm"]\').click()'); await sleep(350);
  await A.eval('document.querySelector(\'[data-action="intro-enter"]\').click()'); await sleep(1200);
  // 2. 单人：44 台实时观看（坐好、怨灵在电视前成形、左侧倒计时面板、停靠选择面板已消失）
  await evA('(()=>{const w=__WMRS__,s=w.state,f=s.flags; f.visited_apt=true; f.know_wei_wish=true; w.teleport(195,3760,"apartment"); w.runtime.invulnT=99999;})()'); await sleep(650);
  await evA('__WMRS__.interact()'); await sleep(500); await hideA(); await sleep(150);
  if (await evA('!!(window.GameCinematics && GameCinematics.current())')) { await A.press('Space', ' '); await sleep(450); }
  await hideA(); await sleep(250);
  await snap(A, 's3-tv-choice-docked.png');
  await evA('__WMRS__.handleModalAction("choice-pick",{dataset:{index:"0"}})'); await sleep(3600); await hideA(); await sleep(250);
  await snap(A, 's3-tv-seated.png');
  // 3. 不要回头 死亡演出中段
  await evA('__WMRS__.cancelTvRitual(""); __WMRS__.resetDangerRuntime(); __WMRS__.state.flags.know_wei_wish=false;'); await sleep(250);
  await evA('__WMRS__.playCine("notLook")'); await sleep(2300);
  await snap(A, 's3-cine-notlook.png');
  await evA('GameCinematics.stop();'); await sleep(250);
  // 4. 未完待续结局卡
  await evA('(()=>{const w=__WMRS__,s=w.state; s.flags.family_restored=true; s.flags.real_truth=true; w.showEnding("both");})()'); await sleep(450); await evA('try{GameCinematics.stop();}catch(e){}'); await sleep(300);
  await snap(A, 's3-ending-tbc.png');
  await evA('__WMRS__.continueAfterEnding()'); await sleep(250);

  // 5. 双人联机
  await A.goto(MP_URL); await sleep(400); await evA('localStorage.clear()'); await A.goto(MP_URL); await sleep(500);
  B = await launchPage(9432); const evB = e => B.eval(e);
  await B.goto(MP_URL); await sleep(450); await evB('localStorage.clear()'); await B.goto(MP_URL); await sleep(500);
  await A.eval('document.querySelector(\'[data-action="title-mp"]\').click()'); await sleep(350); await B.eval('document.querySelector(\'[data-action="title-mp"]\').click()'); await sleep(350);
  await evA('(()=>{const i=document.getElementById("mpNameInput"); i.value="阿夜"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nv1"]\').click();})()');
  await evB('(()=>{const i=document.getElementById("mpNameInput"); i.value="小七"; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'.mp-avatar-card[data-id="nan2"]\').click();})()');
  await sleep(500); await snap(A, 's3-mp-lobby.png');
  await evA('document.querySelector(\'[data-mp="create"]\').click()'); await waitFor(A, '!!GameMP.getState().room', 5000); await sleep(300);
  const room = await evA('GameMP.getState().room');
  await evB(`(()=>{const i=document.getElementById("mpRoomInput"); i.value=${JSON.stringify(room || '')}; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector('[data-mp="join"]').click();})()`);
  await waitFor(B, '!!GameMP.getState().room', 5000); await sleep(600); await snap(A, 's3-mp-room.png');
  await evA('document.querySelector(\'[data-mp="start"]\').click()'); await waitFor(A, '__WMRS__.ui.screen==="playing"', 7000); await waitFor(B, '__WMRS__.ui.screen==="playing"', 7000); await sleep(1500);
  // 让两人站在表世界街上可见彼此（初始同点），隐藏首次提示
  await evA('(()=>{const t=document.getElementById("toasts"); if(t) t.innerHTML="";})()');
  await evA('GameMP.toggleChat(true)'); await sleep(200);
  await evA('(()=>{const i=document.getElementById("mpChatInput"); i.value="小七，一起去1044看看？"; document.querySelector(\'[data-mp="chat-send"]\').click();})()');
  await waitFor(B, 'GameMP.getState().chat.some(m=>m.text&&m.text.includes("1044"))', 3500);
  await evA('(()=>{const i=document.getElementById("mpChatInput"); i.value="好，你跟紧我。"; document.querySelector(\'[data-mp="chat-send"]\').click();})()'); await sleep(500);
  await evA('GameMP.shareLocation()'); await sleep(650);
  await snap(A, 's3-mp-ingame-chat.png');
  // 求援
  await evA('GameMP.toggleChat(false)'); await sleep(180);
  await evA('__WMRS__.showChoice({title:"门外的呼吸声", sub:"队友正在赶来 · 联机求援演示", body:"走廊尽头的门缝下透出一点湿冷的风。外面那个东西停了很久，它在等你先动。", choices:[{label:"屏住呼吸，继续躲着", desc:"不开门——它也许会自己离开", onPick:()=>{__WMRS__.closeModal(true);}},{label:"立刻推门冲出去", desc:"外面也许什么都没有", onPick:()=>{__WMRS__.closeModal(true);}}]})'); await sleep(400);
  await evA('document.querySelector(\'[data-mp-action="help"]\').click()'); await waitFor(B, '!!GameMP.getState().incomingHelp', 3500); await sleep(300);
  await snap(B, 's3-mp-help-popup.png');
  await B.eval('document.querySelector(\'[data-mp="help-accept"]\').click()'); await waitFor(B, 'GameMP.getState().helpViewer && GameMP.getState().helpViewer.hasImg', 5000, 100); await sleep(1100);
  await snap(B, 's3-mp-help-viewer.png');
  await B.eval('document.querySelector(\'.mp-advice-btn[data-index="0"]\').click()'); await sleep(600);
  await snap(A, 's3-mp-advice.png');
  await A.eval('document.querySelector(\'.choice-btn[data-index="0"]\').click()'); await sleep(400);
  // 交易
  await evA('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); s.inventory.candle=2; s.inventory.soup=0; s.inventory.special=1; w.teleport(255,3790,"apartment"); w.runtime.invulnT=99999; w.setLook(-1.30,0.03); w.updateHUD(true);})()');
  await evB('(()=>{const w=__WMRS__,s=w.state; w.resetDangerRuntime(); s.inventory.candle=0; s.inventory.soup=2; s.inventory.special=0; w.teleport(345,3815,"apartment"); w.runtime.invulnT=99999; w.setLook(1.30,0.03); w.updateHUD(true);})()');
  await waitFor(A, 'GameMP.getState().peerState && GameMP.getState().peerState.map==="apartment" && Math.hypot(__WMRS__.state.player.x-GameMP.getState().peerState.x,__WMRS__.state.player.y-GameMP.getState().peerState.y)<100', 5000);
  await waitFor(B, 'GameMP.getState().peerState && GameMP.getState().peerState.map==="apartment" && Math.hypot(__WMRS__.state.player.x-GameMP.getState().peerState.x,__WMRS__.state.player.y-GameMP.getState().peerState.y)<100', 5000);
  await sleep(900); await evA('(()=>{const t=document.getElementById("toasts"); if(t)t.innerHTML=""; const h=document.getElementById("fpMouseHint"); if(h)h.style.display="none";})()'); await sleep(350);
  await snap(A, 's3-mp-peer.png');
  await evA('GameMP.requestTrade()'); await sleep(300);
  await evA('(()=>{const i=document.querySelector(\'[data-trade-qty="candle"]\'); i.value=1; i.dispatchEvent(new Event("input",{bubbles:true})); document.querySelector(\'[data-mp="trade-send"]\').click();})()');
  await waitFor(B, '!!GameMP.getState().incomingTrade', 3500); await B.eval('document.querySelector(\'[data-mp="trade-accept"]\').click()'); await sleep(500);
  await evB('(()=>{const i=document.querySelector(\'[data-trade-qty="soup"]\'); i.value=1; i.dispatchEvent(new Event("input",{bubbles:true}));})()'); await sleep(450);
  await evA('(()=>{const t=document.getElementById("toasts"); if(t) t.innerHTML="";})()'); await sleep(200);
  await snap(A, 's3-mp-trade.png');
  await evA('(()=>{const b=document.querySelector(\'[data-mp="trade-cancel-btn"]\'); if(b) b.click();})()'); await sleep(200);
  console.log('errors A', A.errors.length, 'B', B.errors.length);
} catch (e) { console.log('CAPTURE ERR', e.stack || e); try { console.log('errorsA', A.errors.slice(0, 4)); if (B) console.log('errorsB', B.errors.slice(0, 4)); } catch (e2) { /* ignore */ } }
finally { try { if (B) await B.close(); } catch (e) { /* ignore */ } try { await A.close(); } catch (e) { /* ignore */ } try { server.close(); } catch (e) { /* ignore */ } try { py.kill(); } catch (e) { /* ignore */ } }
