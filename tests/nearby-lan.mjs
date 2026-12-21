// 附近设备自动发现（LAN Discovery）与一键匹配验收：
// 两台各自运行 server.py 的电脑（本机用两个端口模拟）→ 发现附近设备 → 一键匹配直接进游戏；
// 也验证「只开房主服务器、客人直接打开房主网页」以及「手动房间可被附近设备一键加入」。
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { launchPage, sleep, ROOT } from './cdp.mjs';
const PA = 8811, PB = 8812, DISC = 8893;
const URL_A = `http://127.0.0.1:${PA}/index.html`, URL_B = `http://127.0.0.1:${PB}/index.html`;
let pass = 0, fail = 0; const lines = [];
function log(...a) { const s = a.join(' '); console.log(s); lines.push(s); }
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } }
const env = Object.assign({}, process.env, { COOP_QUIET: '1' });
const srvA = spawn('python', ['server.py', '--host', '0.0.0.0', '--port', String(PA), '--discover-port', String(DISC)], { cwd: ROOT, stdio: 'ignore', env });
const srvB = spawn('python', ['server.py', '--host', '0.0.0.0', '--port', String(PB), '--discover-port', String(DISC)], { cwd: ROOT, stdio: 'ignore', env });
const A = await launchPage(9471); const B = await launchPage(9472);
const evA = e => A.eval(e), evB = e => B.eval(e);
async function wait(pg, expr, t = 9000, i = 100) { const s = Date.now(); while (Date.now() - s < t) { try { if (await pg.eval(expr)) return true; } catch (e) { /* retry */ } await sleep(i); } return false; }
async function health(port) { for (let i = 0; i < 50; i++) { await sleep(150); try { const r = await fetch(`http://127.0.0.1:${port}/api/health`); if (r.ok) return true; } catch (e) { /* wait */ } } return false; }
async function openLobby(pg) { await pg.eval('document.querySelector(\'[data-action="title-mp"]\').click()'); await sleep(350); }
async function loadTitle(pg, url) { await pg.goto(url); await sleep(300); await wait(pg, '!!(window.__WMRS__ && __WMRS__.ui.screen === "title" && document.querySelector(\'[data-action="title-mp"]\'))', 8000, 120); await sleep(350); }
async function setupProfile(pg, name, avatar) {
  await pg.eval(`(()=>{const i=document.getElementById("mpNameInput"); i.value=${JSON.stringify(name)}; i.dispatchEvent(new Event("input",{bubbles:true})); const c=document.querySelector('.mp-avatar-card[data-id="${avatar}"]'); if(c) c.click();})()`);
  await sleep(220);
}
async function clickBtn(pg, sel) { return pg.eval(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}); if(!b) return false; b.click(); return true;})()`); }
try {
  check(await health(PA) && await health(PB), '两台模拟设备各自启动 server.py（HTTP 8811 / 8812，同一 UDP 发现端口 8893）');
  const discA = await (await fetch(`http://127.0.0.1:${PA}/api/discover`)).json();
  const discB = await (await fetch(`http://127.0.0.1:${PB}/api/discover`)).json();
  check(discA.ok && discA.devices.some(d => !d.self && d.port === PB) && discB.devices.some(d => !d.self && d.port === PA), 'UDP 局域网广播发现：设备 A 的 /api/discover 能找到 B，B 也能找到 A', { a: discA.devices.map(d => d.host + ':' + d.port + (d.self ? '*' : '')), b: discB.devices.map(d => d.host + ':' + d.port + (d.self ? '*' : '')) });

  log('\n=== 1. 两台各自运行服务器的电脑：自动发现附近设备并一键匹配 ===');
  await loadTitle(A, URL_A); await evA('localStorage.clear()'); await loadTitle(A, URL_A);
  await loadTitle(B, URL_B); await evB('localStorage.clear()'); await loadTitle(B, URL_B);
  await openLobby(A); await openLobby(B);
  const loadedA = await wait(A, 'GameMP.getState().nearbyLoaded && GameMP.getState().nearby.length >= 2', 9000);
  const loadedB = await wait(B, 'GameMP.getState().nearbyLoaded && GameMP.getState().nearby.length >= 2', 9000);
  const na = await evA('GameMP.getState().nearby.map(d=>({host:d.host,port:d.port,self:d.self,hosts:d.hosts.length,rooms:d.rooms.length}))');
  const nb = await evB('GameMP.getState().nearby.map(d=>({host:d.host,port:d.port,self:d.self,hosts:d.hosts.length,rooms:d.rooms.length}))');
  check(loadedA && loadedB && na.some(d => d.port === PB) && nb.some(d => d.port === PA), '打开「联机模式 · 双人」大厅后自动开始搜索：A 的列表出现 8812 端口设备，B 的列表出现 8811 端口设备', { a: na, b: nb });
  const uiA = await evA('({nearbyBox:!!document.querySelector(".mp-nearby-box"),rows:document.querySelectorAll("#mpNearbyBody .mp-device-row").length,status:document.querySelector(".mp-nearby-status")&&document.querySelector(".mp-nearby-status").textContent,manual:!!document.querySelector(".mp-manual summary")&&document.querySelector(".mp-manual summary").textContent,rescan:!!document.querySelector(\'[data-mp="rescan"]\'),pub:!!document.querySelector(\'[data-mp="publish"]\')})');
  check(uiA.nearbyBox && uiA.rows >= 2 && uiA.status.includes('附近发现') && uiA.rescan && uiA.pub && uiA.manual.includes('房间号'), '大厅新增「附近设备」面板：状态显示附近发现数量，每个设备一张卡片（图标/设备名/IP:端口/状态），提供「重新搜索」与「让附近设备找到我」，旧房间号联机收进折叠区仍可用', uiA);
  await A.screenshot('nearby-01-lobby');
  const idle = await evA('(()=>{const st=GameMP.getState(); const i=st.nearby.findIndex(d=>d.port===8812); const b=document.querySelector(\'[data-mp="match-device"][data-idx="\'+i+\'"]\'); const rows=Array.from(document.querySelectorAll("#mpNearbyBody .mp-device-row")).filter(r=>r.textContent.includes("未开启匹配")); return {hasButton:!!b,disabledRows:rows.length};})()');
  check(idle.hasButton === false && idle.disabledRows >= 1, '对方未开启匹配时，设备仍显示在列表里但按钮为禁用「未开启匹配」，不会误触发配对', idle);
  await setupProfile(A, '荷花主人', 'nv2'); await setupProfile(B, '附近阿夜', 'nan2');
  await clickBtn(A, '[data-mp="publish"]');
  const pubA = await wait(A, 'GameMP.getState().published === true && GameMP.getState().wsState === 1', 5000);
  const pubInfo = await evA('({st:GameMP.getState().published,btn:document.querySelector(\'[data-mp="unpublish"]\')&&document.querySelector(\'[data-mp="unpublish"]\').textContent,on:!!document.querySelector(".mp-publish-row.on"),text:document.querySelector(".mp-publish-row.on")&&document.querySelector(".mp-publish-row.on").textContent.slice(0,40)})');
  check(pubA && pubInfo.st && pubInfo.on && pubInfo.btn.includes('停止等待'), 'A 点「让附近设备找到我」→ 本机服务器登记发布，界面变为「你正在被附近设备发现」并出现「停止等待」', pubInfo);
  await clickBtn(B, '[data-mp="rescan"]');
  const seenB = await wait(B, 'GameMP.getState().nearby.some(d => d.port === 8811 && d.hosts.length === 1 && d.hosts[0].name === "荷花主人")', 6000);
  const bNear = await evB('(()=>{const st=GameMP.getState(); const d=st.nearby.find(x=>x.port===8811); const i=st.nearby.indexOf(d); const btn=document.querySelector(\'[data-mp="match-device"][data-idx="\'+i+\'"]\'); const row=Array.from(document.querySelectorAll("#mpNearbyBody .mp-device-row")).find(r=>r.textContent.includes("荷花主人")); return {device:d&&{host:d.host,port:d.port,hosts:d.hosts},btn:btn&&btn.textContent,row:row&&row.textContent.slice(0,80)};})()');
  check(seenB && bNear.btn && bNear.btn.includes('一键匹配') && bNear.row.includes('等待匹配') && bNear.row.includes('荷花主人'), 'B 重新搜索 → 列表里的 A 设备变为绿色「等待匹配 · 荷花主人」，并出现「⚡ 一键匹配」按钮（无需输入 IP、无需房间号）', bNear);
  await B.screenshot('nearby-02-ready');
  const clicked = await evB('(()=>{const st=GameMP.getState(); const i=st.nearby.findIndex(d=>d.port===8811 && d.hosts.length); const b=document.querySelector(\'[data-mp="match-device"][data-idx="\'+i+\'"]\'); if(!b) return false; b.click(); return true;})()');
  const bothPlaying = { a: await wait(A, '__WMRS__.ui.screen === "playing" && GameMP.getState().inGame === true', 8000, 120), b: await wait(B, '__WMRS__.ui.screen === "playing" && GameMP.getState().inGame === true', 8000, 120) };
  const matchA = await evA('(()=>{const st=GameMP.getState(),s=__WMRS__.state; return {room:st.room,inGame:st.inGame,lobby:st.lobbyOpen,published:st.published,players:st.players.map(p=>p.name+"/"+p.avatar),avatar:s.avatar,peer:st.peerProfile,peers:__WMRS__.runtime.peers.map(p=>p.name+"/"+p.avatar),screen:__WMRS__.ui.screen,titleHidden:document.getElementById("titleScreen").classList.contains("hidden")};})()');
  const matchB = await evB('(()=>{const st=GameMP.getState(),s=__WMRS__.state; return {room:st.room,inGame:st.inGame,lobby:st.lobbyOpen,players:st.players.map(p=>p.name+"/"+p.avatar),avatar:s.avatar,peer:st.peerProfile,ws:st.currentWsUrl,peers:__WMRS__.runtime.peers.map(p=>p.name+"/"+p.avatar),screen:__WMRS__.ui.screen};})()');
  check(clicked && bothPlaying.a && bothPlaying.b && matchA.inGame && matchB.inGame && matchA.screen === 'playing' && matchB.screen === 'playing' && matchA.room && matchA.room === matchB.room && matchA.players.join() === '荷花主人/nv2,附近阿夜/nan2', 'B 点「一键匹配」→ 服务器通过 quickJoin 直接把双方配进同一房间（4 位房间码一致），A 与 B 同时自动进入双人探索，无需房主再点开始', { a: matchA.room, b: matchB.room, playersA: matchA.players, playersB: matchB.players });
  check(matchA.avatar === 'nv2' && matchB.avatar === 'nan2' && matchA.peer.name === '附近阿夜' && matchA.peer.avatar === 'nan2' && matchB.peer.name === '荷花主人' && matchB.peer.avatar === 'nv2', '匹配后各自保留自己选择的形象：A 荷花少女(nv2) / B 银发白衣骑士(nan2)，互相看到对方正确昵称与形象');
  const connected = await wait(A, '__WMRS__.runtime.peers.length === 1 && __WMRS__.get3DInfo().three.thirdPerson === false', 4000);
  check(matchA.lobby === false && matchB.lobby === false && (matchB.ws || '').includes(':8811/ws') && matchA.published === false && connected, 'B 的 WebSocket 实际跨设备连到 A 的 8811 端口；双方大厅自动关闭、队友状态同步（runtime.peers=1），A 的发布状态自动清除', { wsB: matchB.ws, connected });

  log('\n=== 2. 只开房主服务器、附近电脑直接打开房主网页：也能发现房主并一键匹配 ===');
  await loadTitle(A, URL_A); await loadTitle(B, URL_A);
  await openLobby(A); await openLobby(B);
  check(await wait(A, 'GameMP.getState().nearbyLoaded', 8000) && await wait(B, 'GameMP.getState().nearbyLoaded', 8000), '房主 A 与访问房主网页的 B 都完成了附近设备扫描');
  await clickBtn(A, '[data-mp="publish"]'); await wait(A, 'GameMP.getState().published === true', 5000);
  await clickBtn(B, '[data-mp="rescan"]');
  const seenHostPage = await wait(B, 'GameMP.getState().nearby.some(d => d.hosts.length === 1 && d.hosts[0].name === "荷花主人")', 6000);
  const bBtn2 = await evB('(()=>{const st=GameMP.getState(); const i=st.nearby.findIndex(d=>d.hosts && d.hosts.length===1 && d.hosts[0].name==="荷花主人"); const b=document.querySelector(\'[data-mp="match-device"][data-idx="\'+i+\'"]\'); return {i,enabled:!!b,label:b&&b.textContent,self:st.nearby[i]&&st.nearby[i].self};})()');
  check(seenHostPage && bBtn2.enabled && bBtn2.label.includes('一键匹配'), '只运行房主服务器时：客人打开 http://房主IP:8787/ → 联机大厅 → 附近设备同样列出房主电脑并可点「一键匹配」（不会因为设备属于房主服务器而被当成自己禁用）', bBtn2);
  const clicked2 = await evB('(()=>{const st=GameMP.getState(); const i=st.nearby.findIndex(d=>d.hosts && d.hosts.length===1 && d.hosts[0].name==="荷花主人"); const b=document.querySelector(\'[data-mp="match-device"][data-idx="\'+i+\'"]\'); if(!b) return false; b.click(); return true;})()');
  const both2 = { a: await wait(A, '__WMRS__.ui.screen === "playing" && GameMP.getState().inGame === true', 8000, 120), b: await wait(B, '__WMRS__.ui.screen === "playing" && GameMP.getState().inGame === true', 8000, 120) };
  const r2a = await evA('GameMP.getState().room'), r2b = await evB('GameMP.getState().room');
  check(clicked2 && both2.a && both2.b && r2a && r2a === r2b, '客人 B 在房主网页上点一键匹配 → 同样直接与房主配对成功并同时进入游戏（房间 ' + (r2a || '?') + '）', { a: r2a, b: r2b });

  log('\n=== 3. 手动创建的房间可被附近设备发现并「一键加入」 ===');
  await loadTitle(A, URL_A); await loadTitle(B, URL_B);
  await openLobby(A); await openLobby(B);
  check(await wait(A, 'GameMP.getState().nearbyLoaded && GameMP.getState().nearby.length >= 2', 9000) && await wait(B, 'GameMP.getState().nearbyLoaded', 8000), 'A(8811) 与 B(8812) 再次进入大厅并完成相互发现');
  await evB('(()=>{const d=document.querySelector(".mp-manual"); if(d) d.open=true;})()'); await sleep(120);
  await clickBtn(B, '[data-mp="create"]');
  const roomB = await wait(B, '!!GameMP.getState().room', 5000).then(() => evB('GameMP.getState().room'));
  await clickBtn(A, '[data-mp="rescan"]');
  const roomSeen = await wait(A, `GameMP.getState().nearby.some(d => d.port === ${PB} && d.rooms.length === 1 && d.rooms[0].code === ${JSON.stringify(roomB)})`, 6000);
  const roomBtn = await evA(`(()=>{const st=GameMP.getState(); const i=st.nearby.findIndex(d=>d.port===${PB} && d.rooms.length===1); const b=document.querySelector('[data-mp="match-device"][data-idx="'+i+'"]'); return {enabled:!!b,label:b&&b.textContent,row:b&&b.closest('.mp-device-row')&&b.closest('.mp-device-row').textContent.slice(0,90)};})()`);
  check(roomSeen && roomBtn.enabled && roomBtn.label.includes('一键加入') && roomBtn.row.includes('房间等待加入'), 'B 用旧方式手动创建房间并停在等待界面 → A 的附近设备列表显示「房间等待加入 · 房主名 (1/2)」与「⚡ 一键加入」', { roomB, roomBtn });
  await evA(`(()=>{const i=GameMP.getState().nearby.findIndex(d=>d.port===${PB} && d.rooms.length===1); const b=document.querySelector('[data-mp="match-device"][data-idx="'+i+'"]'); if(b) b.click();})()`);
  const joinedRoom = await wait(A, `GameMP.getState().room === ${JSON.stringify(roomB)} && GameMP.getState().players.length === 2`, 6000);
  const bPlayers = await wait(B, 'GameMP.getState().players.length === 2', 4000).then(() => evB('GameMP.getState().players.map(p=>p.name+"/"+p.avatar)'));
  check(joinedRoom && bPlayers.length === 2 && bPlayers.includes('附近阿夜/nan2') && bPlayers.includes('荷花主人/nv2'), 'A 点「一键加入」→ 无需输入房间号直接进入 B 创建的房间，双方大厅都显示 2 名玩家', { roomB, bPlayers });
  await clickBtn(B, '[data-mp="start"]');
  const started = (await wait(A, 'GameMP.getState().inGame === true && __WMRS__.ui.screen === "playing"', 7000, 120)) && (await wait(B, 'GameMP.getState().inGame === true && __WMRS__.ui.screen === "playing"', 7000, 120));
  check(started, '房主 B 点开始双人探索 → 通过邻近加入的 A 与 B 一起进入游戏');
  check(A.errors.length === 0, '设备 A 浏览器全程无 JavaScript 运行时错误', A.errors.slice(0, 5));
  check(B.errors.length === 0, '设备 B 浏览器全程无 JavaScript 运行时错误', B.errors.slice(0, 5));
} catch (e) {
  fail++; log('  ✗ 附近设备自动发现验收异常：' + (e && e.stack || e));
  try { log('STATE A ' + JSON.stringify(await evA('(()=>{const st=GameMP.getState(); return {screen:__WMRS__.ui.screen,lobby:st.lobbyOpen,room:st.room,published:st.published,matching:st.matching,nearby:st.nearby.map(d=>d.host+":"+d.port+(d.self?"*":"")+" h"+d.hosts.length+" r"+d.rooms.length),err:st.nearbyError,lobbyErr:document.querySelector(".mp-error")&&document.querySelector(".mp-error").textContent};})()'))); } catch (e2) { /* ignore */ }
  try { log('STATE B ' + JSON.stringify(await evB('(()=>{const st=GameMP.getState(); return {screen:__WMRS__.ui.screen,lobby:st.lobbyOpen,room:st.room,published:st.published,matching:st.matching,nearby:st.nearby.map(d=>d.host+":"+d.port+(d.self?"*":"")+" h"+d.hosts.length+" r"+d.rooms.length),err:st.nearbyError,lobbyErr:document.querySelector(".mp-error")&&document.querySelector(".mp-error").textContent};})()'))); log('ERRORS A ' + JSON.stringify(A.errors.slice(0, 8)) + ' B ' + JSON.stringify(B.errors.slice(0, 8))); } catch (e2) { /* ignore */ }
} finally {
  log(`\n附近设备自动匹配验收：${pass} 通过 / ${fail} 失败` + ((A.errors.length + B.errors.length) ? ` / 运行时错误 ${A.errors.length + B.errors.length}` : ''));
  const errs = A.errors.concat(B.errors);
  fs.writeFileSync(path.join(ROOT, 'tests/nearby-lan-last.log'), lines.join('\n') + '\n' + (errs.length ? '\nERRORS:\n' + errs.join('\n') : ''), 'utf8');
  try { await A.close(); } catch (e) { /* ignore */ }
  try { await B.close(); } catch (e) { /* ignore */ }
  try { srvA.kill(); } catch (e) { /* ignore */ }
  try { srvB.kill(); } catch (e) { /* ignore */ }
  if (fail > 0 || errs.length > 0) process.exitCode = 1;
}
