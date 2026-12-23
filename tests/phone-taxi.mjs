// BUILD 4.5 体验专项：智能手机 / 支付通余额 / 预约叫车 / 道路行驶 / 按里程计价 / 接送
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9397);
let pass = 0, fail = 0;
const log = (...a) => console.log(a.join(' '));
function check(c, m, x) { if (c) { pass++; log('  ✓ ' + m); } else { fail++; log('  ✗ ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 1400) : '')); } }
const ev = e => page.eval(e);
async function waitFor(expr, timeout = 5000, interval = 70) { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(expr)) return true; await sleep(interval); } return false; }
async function clickJS(sel) { return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window})); return true;})()`); }
async function setSelect(id, value) { return ev(`(()=>{const el=document.getElementById(${JSON.stringify(id)}); if(!el) return false; el.value=${JSON.stringify(value)}; el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()`); }
try {
  await page.goto(url); await ev('localStorage.clear()'); await page.goto(url); await sleep(500); await waitFor('!!window.__WMRS__ && !!window.GamePhone');
  await page.clickAction('start-new'); await sleep(150); await page.clickAction('avatar-confirm'); await sleep(150); await page.clickAction('intro-enter'); await sleep(500);
  await waitFor('Game3D.engine.debug.frames>1');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); if(w.ui.dialog)w.dismissDialog(); s.map='realworld'; s.player.x=235; s.player.y=560; s.career.cash=500; s.phone={taxi:null,ledger:[],lastRide:null,taskDone:false}; s.worldMinutes=10*60; w.updateHUD(true);})()`); await sleep(180);

  log('=== 1. 手机入口与支付通余额 ===');
  await page.press('KeyP', 'p'); await sleep(180);
  const phone0 = await ev(`(()=>{const w=__WMRS__; return {type:w.ui.modal&&w.ui.modal.type,shell:!!document.querySelector('.phone-shell'),tabs:[...document.querySelectorAll('.phone-tab')].map(b=>b.textContent),badge:document.getElementById('phoneBadge').classList.contains('hidden'),hud:document.getElementById('phoneBadge').parentElement.textContent};})()`);
  check(phone0.type === 'phone' && phone0.shell && phone0.tabs.some(t => t.includes('畅通导航')) && phone0.tabs.some(t => t.includes('支付通')) && phone0.tabs.some(t => t.includes('收起')), '按 P 打开手机：底部应用为畅通导航 / 支付通 / 收起，打车已收进畅通导航', phone0);
  await clickJS('[data-action="phone"][data-op="app"][data-app="pay"]'); await sleep(100);
  const pay0 = await ev(`(()=>{const w=__WMRS__; return {balance:document.querySelector('.phone-balance')?.textContent,sub:document.querySelector('.phone-balance-sub')?.textContent,empty:document.querySelector('.phone-empty')?.textContent||'',app:w.phone.view.app};})()`);
  check(pay0.balance.includes('500') && pay0.sub.includes('与游戏现金钱包同步') && pay0.empty.includes('暂无支付记录'), '支付通显示可用现金余额 ¥500，并说明与游戏现金钱包实时同步', pay0);

  log('\n=== 2. 畅通导航：搜索目的地 / 点击地图区域 / 路线与模式切换 ===');
  await clickJS('[data-action="phone"][data-op="app"][data-app="nav"]'); await sleep(120);
  const nav0 = await ev(`(()=>{const w=__WMRS__; return {app:w.phone.view.app,title:document.querySelector('.nav-title')?.textContent||'',search:!!document.getElementById('phoneNavSearch'),map:!!document.querySelector('.nav-map'),districts:[...document.querySelectorAll('.nav-district')].map(g=>g.dataset.area),roads:document.querySelectorAll('.nav-road').length,stops:document.querySelectorAll('.nav-map-stop').length,modes:[...document.querySelectorAll('.nav-mode')].map(b=>b.textContent.trim()),route:!!document.querySelector('.nav-route-line'),origin:document.querySelector('.nav-map-legend')?.textContent||'',hot:[...document.querySelectorAll('.nav-hot button')].map(b=>b.textContent)};})()`);
  check(nav0.app === 'nav' && nav0.title.includes('畅通导航') && nav0.search && nav0.map && nav0.districts.length === 5 && nav0.districts.includes('commercial') && nav0.districts.includes('public') && nav0.roads >= 8 && nav0.stops === 12 && nav0.route && nav0.modes.some(t => t.includes('驾车')) && nav0.modes.some(t => t.includes('打车')) && nav0.modes.some(t => t.includes('步行')), '畅通导航默认页：搜索框、五片区可点地图、8 条道路、12 个站点、路线高亮与「驾车/打车/步行」模式齐全', nav0);
  // 输入目的地名称 → 实时联想 → 点击结果设为目的地并规划路线
  const searchRes = await ev(`(()=>{const w=__WMRS__,inp=document.getElementById('phoneNavSearch'); inp.focus(); inp.value='医院'; inp.dispatchEvent(new Event('input',{bubbles:true})); const box=document.getElementById('navSuggest'); return {hidden:box.classList.contains('hidden'),items:[...box.querySelectorAll('.nav-suggest')].map(b=>({id:b.dataset.id,text:b.textContent})),focusStill:document.activeElement===inp};})()`);
  check(searchRes.hidden === false && searchRes.items.length >= 1 && searchRes.items[0].id === 'hospital' && searchRes.items[0].text.includes('社区医院') && searchRes.focusStill, '在搜索框输入「医院」即时联想出「社区医院」等结果，输入过程不丢焦点', searchRes);
  await clickJS('.nav-suggest[data-id="hospital"]'); await sleep(140);
  const searched = await ev(`(()=>{const w=__WMRS__; return {dest:w.phone.view.destId,area:w.phone.view.area,value:document.getElementById('phoneNavSearch')?.value,card:document.querySelector('.nav-route-card')?.textContent||'',legs:document.querySelector('.nav-route-line')?.getAttribute('points')||'',legend:document.querySelector('.nav-map-legend')?.textContent||'',hot:document.querySelector('.nav-area-card')?.textContent||''};})()`);
  check(searched.dest === 'hospital' && searched.area === 'public' && searched.value === '' && searched.card.includes('打车去') && searched.card.includes('社区医院') && searched.card.includes('打车前往') && searched.legs.split(' ').length >= 2 && searched.legend.includes('社区医院'), '点击搜索结果「社区医院」：设为目的地、路线重新规划，切换公共文化片区并显示打车入口/里程/车费', { dest: searched.dest, card: searched.card.slice(0, 220), pts: searched.legs.split(' ').length });
  // 另一个关键词验证多别名：便利店 / 夜宵
  const aliasSearch = await ev(`(()=>{const w=__WMRS__,inp=document.getElementById('phoneNavSearch'); inp.value='夜宵'; inp.dispatchEvent(new Event('input',{bubbles:true})); return [...document.querySelectorAll('#navSuggest .nav-suggest')].map(b=>b.dataset.id);})()`);
  check(aliasSearch.includes('convenience'), '支持店铺/生活关键词联想（输入「夜宵」命中便利店夜宵街）', aliasSearch);
  // 点击地图上的商业服务区域
  const areaBefore = await ev(`__WMRS__.phone.view.destId`);
  await clickJS('.nav-district[data-area="commercial"]'); await sleep(140);
  const areaClick = await ev(`(()=>{const w=__WMRS__; return {area:w.phone.view.area,dest:w.phone.view.destId,active:document.querySelector('.nav-district.active')?.dataset.area||'',areaCard:document.querySelector('.nav-area-card')?.textContent||'',destCard:document.querySelector('.nav-route-card')?.textContent||'',legs:document.querySelector('.nav-route-line')?.getAttribute('points')||''};})()`);
  check(areaClick.area === 'commercial' && ['market', 'convenience'].includes(areaClick.dest) && areaClick.active === 'commercial' && areaClick.areaCard.includes('商业服务') && areaClick.areaCard.includes('古玩旧货市场') && areaClick.areaCard.includes('便利店') && areaClick.destCard.includes('打车去') && areaClick.legs.split(' ').length >= 2, '直接点击地图上的「商业服务」区域：区域高亮并选中该片区店铺（古玩旧货市场/便利店夜宵街），路线和打车卡片同步更新', { areaBefore, ...areaClick, areaCard: areaClick.areaCard.slice(0, 180) });
  // 点击区域卡片里的另一个站点，确认可切换目的地
  await clickJS('.nav-area-stop[data-id="convenience"]'); await sleep(120);
  const chipPick = await ev(`({dest:__WMRS__.phone.view.destId,card:document.querySelector('.nav-route-card')?.textContent||''})`);
  check(chipPick.dest === 'convenience' && chipPick.card.includes('便利店夜宵街'), '区域卡片内列出的站点可直接点选切换目的地（如便利店夜宵街）', chipPick.dest);
  // 三种出行模式切换
  await clickJS('.nav-mode[data-mode="drive"]'); await sleep(100);
  const driveMode = await ev(`({mode:__WMRS__.phone.view.mode,text:document.querySelector('.nav-route-card')?.textContent||'',active:document.querySelector('.nav-mode.active')?.dataset.mode})`);
  await clickJS('.nav-mode[data-mode="walk"]'); await sleep(100);
  const walkMode = await ev(`({mode:__WMRS__.phone.view.mode,text:document.querySelector('.nav-route-card')?.textContent||'',active:document.querySelector('.nav-mode.active')?.dataset.mode})`);
  await clickJS('.nav-mode[data-mode="taxi"]'); await sleep(100);
  const taxiMode = await ev(`({mode:__WMRS__.phone.view.mode,text:document.querySelector('.nav-route-card')?.textContent||'',active:document.querySelector('.nav-mode.active')?.dataset.mode,btn:!!document.querySelector('[data-op="nav-book-open"]')})`);
  check(driveMode.mode === 'drive' && driveMode.text.includes('驾车前往') && driveMode.active === 'drive' && walkMode.mode === 'walk' && walkMode.text.includes('步行前往') && walkMode.active === 'walk' && taxiMode.mode === 'taxi' && taxiMode.text.includes('打车去') && taxiMode.active === 'taxi' && taxiMode.btn, '路线卡片可切换「驾车 / 打车 / 步行」：显示各自用时与路线说明，打车模式提供预约入口', { drive: driveMode.text.slice(0, 70), walk: walkMode.text.slice(0, 70), taxi: taxiMode.text.slice(0, 70) });
  // 点「打车前往 · 预约上车时间」进入原来的一键叫车表单
  await clickJS('[data-op="nav-book-open"]'); await sleep(140);
  const bookVisible = await ev(`({step:__WMRS__.phone.view.step,hasPickup:!!document.getElementById('phoneTaxiPickup'),hasDest:!!document.getElementById('phoneTaxiDest'),hasWhen:!!document.getElementById('phoneTaxiWhen'),hasBack:!!document.querySelector('[data-op="nav-back"]'),destValue:document.getElementById('phoneTaxiDest')?.value||''})`);
  check(bookVisible.step === 'book' && bookVisible.hasPickup && bookVisible.hasDest && bookVisible.hasWhen && bookVisible.hasBack && bookVisible.destValue === 'convenience', '从导航路线点「打车前往」进入预约表单：沿用已选目的地、约定上车点与 6 档时间，并可返回导航地图', bookVisible);

  log('\n=== 3. 打车表单：约定上车点、目的地、时间与按距离计价 ===');
  await setSelect('phoneTaxiPickup', 'home'); await setSelect('phoneTaxiDest', 'teahouse'); await setSelect('phoneTaxiWhen', '0'); await sleep(100);
  const form = await ev(`(()=>{const w=__WMRS__,p=w.phone; const q=(d)=>p.quote('home',d,0); const near=q('teahouse'),mid=q('market'),far=q('station'); const onRoad=(pt)=>GamePhone.LANES.some(l=>l.kind==='h'?Math.abs(pt.y-l.c)<.6&&pt.x>=l.min-.6&&pt.x<=l.max+.6:Math.abs(pt.x-l.c)<.6&&pt.y>=l.min-.6&&pt.y<=l.max+.6); return {pickupOptions:document.querySelectorAll('#phoneTaxiPickup option').length,destOptions:document.querySelectorAll('#phoneTaxiDest option').length,whenOptions:[...document.querySelectorAll('#phoneTaxiWhen option')].map(o=>o.textContent),near:{m:near.meters,f:near.fare},mid:{m:mid.meters,f:mid.fare},far:{m:far.meters,f:far.fare},farRoute:far.route.every(onRoad),farRoutePts:far.route.length,note:far.note,quoteText:document.querySelector('.phone-quote')?.textContent||'',btn:document.querySelector('[data-op="book"]')?.textContent||'',disabled:document.querySelector('[data-op="book"]')?.disabled};})()`);
  check(form.pickupOptions >= 10 && form.destOptions >= 10 && form.whenOptions.length >= 6 && form.whenOptions.some(t => t.includes('15 分钟后')) && form.near.m < form.mid.m && form.mid.m < form.far.m && form.near.f < form.mid.f && form.mid.f < form.far.f && form.near.f >= 10, '打车表单提供 12 个约定上车点/店铺区域与 6 档预约时间；同一起点下距离越远里程与车费越高', { near: form.near, mid: form.mid, far: form.far, when: form.whenOptions });
  check(form.farRoute && form.farRoutePts >= 2 && form.quoteText.includes('起步 ¥6'), '道路路径规划从起点沿真实道路到目的地，车费写明「起步 ¥6 + ¥0.32/米」', { farRoute: form.farRoute, pts: form.farRoutePts });

  log('\n=== 3. 预约打车：立即扣款、账单显示、车辆按约定时间到达约定位置 ===');
  await setSelect('phoneTaxiPickup', 'home'); await setSelect('phoneTaxiDest', 'station'); await setSelect('phoneTaxiWhen', '15'); await sleep(100);
  const beforeBook = await ev(`(()=>{const w=__WMRS__,q=w.phone.quote('home','station',15); return {cash:w.state.career.cash,fare:q.fare,meters:q.meters,eta:q.depotEtaMin,arrival:q.arrivalClock,exact:q.exactSchedule,note:q.note,btn:document.querySelector('[data-op="book"]')?.textContent};})()`);
  await clickJS('[data-op="book"]'); await sleep(180);
  const booked = await ev(`(()=>{const w=__WMRS__,s=w.state,o=s.phone.taxi; return {cash:s.career.cash,ledger:s.phone.ledger.slice(),order:o&&{phase:o.phase,f:o.fare,m:o.meters,eta:+o.depotEtaMin.toFixed(2),wait:+o.pickupInMin.toFixed(2),clock:o.scheduledClock,depot:o.depot,vehicle:o.vehicle,pickup:o.pickup},uiText:document.querySelector('.phone-order-head')?.textContent||'',ticket:document.querySelector('.phone-ticket')?.textContent||''};})()`);
  check(booked.cash === 500 - beforeBook.fare && booked.ledger.length === 1 && booked.ledger[0].amount === -beforeBook.fare && booked.ledger[0].balance === booked.cash && booked.ledger[0].label.includes('打车'), '确认叫车立即从支付通/现金扣款，账单写入「打车」记录且余额同步更新', { beforeBook, cash: booked.cash, ledger: booked.ledger });
  check(booked.order && booked.order.phase === 'scheduled' && booked.order.wait > 13.5 && booked.order.wait <= 15.01 && booked.order.clock === beforeBook.arrival && booked.order.f === beforeBook.fare, '选择 15 分钟后：生成预约订单，显示约定到达时钟，车辆尚未出发（司机在车行等待到刚好能按时抵达再出发）', { order: booked.order, beforeBook });
  await clickJS('[data-action="phone"][data-op="app"][data-app="pay"]'); await sleep(100);
  const pay1 = await ev(`({balance:document.querySelector('.phone-balance')?.textContent,ledger:document.querySelector('.phone-ledger')?.textContent||''})`);
  check(pay1.balance.includes(String(booked.cash)) && pay1.ledger.includes('打车') && pay1.ledger.includes('-¥' + beforeBook.fare) && pay1.ledger.includes('余额'), '支付通页面实时显示扣款后余额与打车账单（负数扣款、余额）', { balance: pay1.balance, ledger: pay1.ledger.slice(0, 160) });
  await clickJS('[data-action="phone"][data-op="app"][data-app="nav"]'); await sleep(100);
  const simWait = await ev(`(()=>{const w=__WMRS__,s=w.state; const snap=()=>{const o=s.phone.taxi; return {phase:o.phase,veh:{x:+o.vehicle.x.toFixed(1),y:+o.vehicle.y.toFixed(1)},wait:+o.pickupInMin.toFixed(2)};}; const before=snap(); for(let i=0;i<50;i++){s.worldMinutes=(s.worldMinutes+0.05*1.15)%1440; w.phone.tick(0.05,0);} const after3=snap(); let sim=2.5, arrivedAt=-1; for(let i=0;i<600;i++){s.worldMinutes=(s.worldMinutes+0.05*1.15)%1440; w.phone.tick(0.05,0); sim+=0.05; const o=s.phone.taxi; if(!o||o.phase==='waiting'){arrivedAt=sim; break;}} const end=s.phone.taxi?{phase:s.phone.taxi.phase,x:s.phone.taxi.vehicle.x,y:s.phone.taxi.vehicle.y,pickup:s.phone.taxi.pickup,depot:s.phone.taxi.depot}:null; return {before,after3,afterSim:sim,arrivedAt,end,domeText:document.querySelector('.phone-phase')?.textContent||''};})()`);
  check(simWait.before.phase === 'scheduled' && simWait.after3.phase === 'scheduled' && Math.abs(simWait.after3.veh.x - simWait.after3.veh.x) < 0.01 && simWait.after3.veh.x === simWait.before.veh.x, '预约等待期（模拟 3 秒 ≈3.45 游戏分钟）内车辆仍在待命点，不会提前出现在上车点', simWait.after3);
  check(simWait.end && simWait.end.phase === 'waiting' && Math.abs(simWait.end.x - simWait.end.pickup.x) < .5 && Math.abs(simWait.end.y - simWait.end.pickup.y) < .5 && simWait.arrivedAt >= 11.5 && simWait.arrivedAt <= 14.1 && simWait.domeText.includes('已到达'), '出租车在约定 15 游戏分钟（约 13.0 秒现实时间）到达约定上车点并停下等候，不会早到或瞬移', { arrivedAt: simWait.arrivedAt, end: simWait.end, dome: simWait.domeText });

  log('\n=== 4. 上车、沿马路真实行驶、到站自动下车 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state,o=s.phone.taxi; s.player.x=o.pickup.x; s.player.y=o.pickup.y; w.updateHUD(true); w.closeModal(true); w.openPhone();})()`); await sleep(150);
  const nearUI = await ev(`(()=>{const w=__WMRS__; return {boardLabel:document.querySelector('[data-op="board"]')?.textContent||'',disabled:document.querySelector('[data-op="board"]')?.disabled,prompt:w.phone.pickupPrompt(),modal:w.ui.modal&&w.ui.modal.type};})()`);
  check(nearUI.modal === 'phone' && nearUI.boardLabel.includes('出租车') && nearUI.disabled === false && nearUI.prompt.includes('按 E 上出租车'), '玩家走到约定上车点后，手机出现可点的「上出租车（E）」按钮，场景提示同步出现', nearUI);
  await page.press('Escape', 'Escape'); await sleep(140);
  await page.press('KeyE', 'e'); await sleep(180);
  const boarded = await ev(`(()=>{const w=__WMRS__,s=w.state,o=s.phone.taxi; return {modal:w.ui.modal&&w.ui.modal.type,phase:o&&o.phase,cash:s.career.cash,stage:document.getElementById('stage').classList.contains('taxi-riding'),hud:!document.getElementById('taxiHud').classList.contains('hidden'),dest:document.getElementById('taxiHudDest').textContent,fare:document.getElementById('taxiHudFare').textContent,speed:document.getElementById('taxiHudSpeed').textContent};})()`);
  check(boarded.modal === null && boarded.phase === 'riding' && boarded.stage && boarded.hud && boarded.dest.includes('公交总站') && boarded.fare.includes('¥') && parseFloat(boarded.speed) >= 40, '在约定位置按 E 上车：关闭手机、进入行程视角、显示出租车 HUD（目的地 / 已付车费 / 约 46 km/h 速度）', boarded);
  await sleep(320);
  const threeA = await ev(`(()=>{const w=__WMRS__,b=Game3D.engine.built.realworld,e=Game3D.engine,tm=b.dyn.city.taxiMesh,o=w.state.phone.taxi; return {map:Game3D.info.map,vis:!!(tm&&tm.visible),mesh:tm&&[tm.position.x,tm.position.z],cam:[e.camera.position.x,e.camera.position.y,e.camera.position.z],veh:o&&[o.vehicle.x,o.vehicle.y],frames:e.debug.frames};})()`);
  await sleep(320);
  const threeB = await ev(`(()=>{const w=__WMRS__,b=Game3D.engine.built.realworld,e=Game3D.engine,tm=b.dyn.city.taxiMesh,o=w.state.phone.taxi; const md=tm?Math.hypot(e.camera.position.x-tm.position.x,e.camera.position.z-tm.position.z):0; return {vis:!!(tm&&tm.visible),mesh:tm&&[+tm.position.x.toFixed(2),+tm.position.z.toFixed(2)],cam:[+e.camera.position.x.toFixed(2),+e.camera.position.y.toFixed(2),+e.camera.position.z.toFixed(2)],veh:o&&[+o.vehicle.x.toFixed(1),+o.vehicle.y.toFixed(1)],camDist:+md.toFixed(2),phase:o&&o.phase,frames:e.debug.frames};})()`);
  check(threeA.map === 'realworld' && threeA.vis && threeB.vis && threeB.phase === 'riding' && threeB.frames > threeA.frames && threeB.camDist > 4 && threeB.camDist < 12 && threeB.cam[1] > 2.8 && threeB.cam[1] < 4.0 && (Math.abs(threeB.mesh[0] - threeA.mesh[0]) > .01 || Math.abs(threeB.mesh[1] - threeA.mesh[1]) > .01), '3D 表世界真实渲染黄色出租车并沿路移动，追尾相机保持在后上方约 8 米处随车前进', { A: threeA, B: threeB });
  const ride = await ev(`(()=>{const w=__WMRS__,s=w.state; const o=s.phone.taxi; const start={x:s.player.x,y:s.player.y}; const onRoad=(x,y)=>GamePhone.LANES.some(l=>l.kind==='h'?Math.abs(y-l.c)<.75&&x>=l.min-.75&&x<=l.max+.75:Math.abs(x-l.c)<.75&&y>=l.min-.75&&y<=l.max+.75); let sim=0, allOnRoad=true, samples=0, off=null; for(let i=0;i<1400;i++){w.phone.tick(0.05,0); sim+=0.05; const cur=s.phone.taxi; if(!cur) break; if(i%4===0){samples++; if(!onRoad(cur.vehicle.x,cur.vehicle.y)){allOnRoad=false; off=off||[+cur.vehicle.x.toFixed(1),+cur.vehicle.y.toFixed(1)];}} } const last=s.phone.lastRide; return {sim,start,last,player:{x:s.player.x,y:s.player.y},taxiNull:s.phone.taxi===null,ledger:s.phone.ledger.slice(),cash:s.career.cash,meters:o.tripMeters,fare:o.fare,allOnRoad,samples,off,stageAfter:document.getElementById('stage').classList.contains('taxi-riding'),hudHidden:document.getElementById('taxiHud').classList.contains('hidden'),badgeHidden:document.getElementById('phoneBadge').classList.contains('hidden'),taskDone:s.phone.taskDone};})()`);
  const rideSpeed = ride.last ? (Math.hypot(ride.player.x - ride.start.x, ride.player.y - ride.start.y) / Math.max(.01, ride.sim)) : 0;
  check(ride.taxiNull && ride.last && ride.last.destinationName.includes('公交总站') && Math.abs(ride.player.x - 5190) < .5 && Math.abs(ride.player.y - 2860) < .5 && ride.stageAfter === false && ride.hudHidden && ride.badgeHidden && ride.taskDone === true, '出租车沿规划路线行驶到站：自动下车落在公交总站约定点、清除订单、完成出行任务并隐藏行程 HUD 与手机角标', ride.last);
  check(ride.allOnRoad && ride.samples > 10 && Math.abs(ride.sim - ride.meters / (320 * .04) / 1) < 22 && ride.fare >= 10, '全程采样点都落在真实道路中心线上（不穿楼/不瞬移），按约 320 像素/秒匀速行驶，到站用时与里程匹配', { allOnRoad: ride.allOnRoad, samples: ride.samples, off: ride.off, sim: ride.sim, meters: ride.meters });
  check(ride.cash === booked.cash && ride.ledger.length === 1 && ride.ledger[0].amount === -beforeBook.fare, '送达后不重复扣款：支付通只保留叫车时的一笔扣款，现金余额保持不变', { cash: ride.cash, ledger: ride.ledger });

  log('\n=== 5. 上车前取消全额退款 / 余额不足不可透支 ===');
  await ev(`(()=>{const w=__WMRS__,s=w.state; w.closeModal(true); w.phone.ensureView(s); w.phone.view.pickupId='market'; w.phone.view.destId='lab'; w.phone.view.when=0; s.career.cash=300; s.player.x=3285; s.player.y=1400; w.updateHUD(true); w.openPhone();})()`); await sleep(160);
  await clickJS('[data-op="book"]'); await sleep(160);
  const booked2 = await ev(`(()=>{const w=__WMRS__,s=w.state; return {cash:s.career.cash,ledger:s.phone.ledger.length,order:s.phone.taxi&&{phase:s.phone.taxi.phase,f:s.phone.taxi.fare},cancel:!!document.querySelector('[data-op="cancel"]'),button:document.querySelector('[data-op="cancel"]')?.textContent};})()`);
  await clickJS('[data-op="cancel"]'); await sleep(160);
  const cancelled = await ev(`(()=>{const w=__WMRS__,s=w.state; return {cash:s.career.cash,order:s.phone.taxi,lastLedger:s.phone.ledger[s.phone.ledger.length-1],ledgerLen:s.phone.ledger.length,badgeHidden:document.getElementById('phoneBadge').classList.contains('hidden'),bookBtn:!!document.querySelector('[data-op="book"]')};})()`);
  check(booked2.cash === 300 - booked2.order.f && booked2.cancel && booked2.button.includes('全额退款') && cancelled.cash === 300 && cancelled.order === null && cancelled.lastLedger.amount === booked2.order.f && cancelled.lastLedger.label.includes('退款') && cancelled.badgeHidden && cancelled.bookBtn, '上车前取消预约：全额原路退回支付通，账单新增正数退款记录，车辆订单清除', { booked2, cancelled });
  await ev(`__WMRS__.state.career.cash=5; __WMRS__.updateHUD(true);`); await sleep(140);
  await ev(`(()=>{const w=__WMRS__; w.closeModal(true); w.openPhone();})()`); await sleep(160);
  const poorUI = await ev(`({balance:document.querySelector('.phone-payline')?.textContent||'',disabled:document.querySelector('[data-op="book"]')?.disabled,note:document.querySelector('.phone-payline em')?.textContent||''})`);
  const poorBook = await ev(`(()=>{const w=__WMRS__; const r=w.phone.book(); return {ok:r.ok,reason:r.reason,cash:w.state.career.cash,order:w.state.phone.taxi};})()`);
  check(poorUI.disabled === true && poorUI.note.includes('余额不足') && poorUI.balance.includes('¥5') && poorBook.ok === false && poorBook.reason === 'cash' && poorBook.cash === 5 && poorBook.order === null, '支付通余额不足（¥5）时叫车按钮禁用，直接调用 book 也被拒绝：不透支、不生成订单', { poorUI, poorBook });
  // 回到支付通查看最终余额与退款流水
  await clickJS('[data-action="phone"][data-op="app"][data-app="pay"]'); await sleep(100);
  const pay2 = await ev(`({balance:document.querySelector('.phone-balance')?.textContent,ledger:document.querySelector('.phone-ledger')?.textContent||''})`);
  check(pay2.balance.includes('5') && pay2.ledger.includes('退款') && pay2.ledger.includes('打车'), '支付通页面显示最终现金余额 ¥5，并保留叫车扣款与取消退款两条流水', pay2);
  const errs = page.errors.filter(x => !/favicon|net::ERR_FILE_NOT_FOUND/i.test(x));
  check(errs.length === 0, '手机 / 出租车专项全程无 JavaScript 运行时错误', errs.slice(0, 5));
  log(`\n手机与打车专项验收：${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('手机与打车专项验收异常：', e); try { console.error('页面错误:', page.errors.slice(-8)); } catch (_) {}
  process.exitCode = 1;
} finally { try { await page.close(); } catch (e) {} try { server.close(); } catch (e) {} }
