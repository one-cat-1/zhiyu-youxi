import assert from 'node:assert/strict';
import { startServer, launchPage, sleep } from './cdp.mjs';
const { server, url } = await startServer();
const page = await launchPage(9377);
const ev = expr => page.eval(`(()=>{const w=__WMRS__,s=w.state,n=s.night,r=w.runtime;return ${expr}})()`);
async function wait(expr) {
  for (let i=0;i<100;i++) { if (await ev(expr)) return; await sleep(95); }
  throw Error(expr + ' ' + await ev('nightSense.textContent') + page.errors);
}
const key = k => page.press('Key'+k,k.toLowerCase());
try {
  await page.goto(url); await sleep(500);
  for (const a of ['start-new','avatar-confirm','intro-enter']) { await page.realClick(`[data-action="${a}"]`); await sleep(400); }
  await ev('(()=>{const w=__WMRS__,s=w.state; s.flags.visited_apt=true; s.flags.tv_done=true; s.worldMinutes=13*60; w.closeModal(true); w.enterApartmentFromReal(); w.teleport(330,3950,"apartment"); return 1;})()');
  // BUILD 4.10：进入里世界时房间门默认关闭，玩家在 1044 屋内安全；G 先开门再关门验证手感/碰撞
  await wait('nightSense.textContent.includes("开门")');
  await wait('!!n.doors["4:330"] && GameWorld.collidesAt(330,4000,13,s.map,s) && !GameWorld.hasLOS(330,3950,330,4060,s.map,s)');
  await key('G');
  await wait('!n.doors["4:330"] && !GameWorld.collidesAt(330,4000,13,s.map,s)');
  await key('G');
  await wait('n.doors["4:330"] && GameWorld.collidesAt(330,4000,13,s.map,s) && !GameWorld.hasLOS(330,3950,330,4060,s.map,s)');
  await page.key('KeyP','p'); await wait('r.peep?.x===330 && !!document.querySelector(".peephole")');
  await page.key('KeyP','p',{up:true}); await wait('!r.peep');
  await ev('w.teleport(335,3950)'); await key('K'); await wait('r.drawerOut'); await key('O');
  await wait('s.neighbors.photo');
  for(const a of ['turn','zoom','flip']) await page.click(`[data-action="${a}"]`);
  await wait('document.querySelector(".old-print").textContent.includes("末班车的分钟")');
  await page.press('Escape','Escape'); await ev('w.teleport(515,3950)'); await key('K');
  const before = await ev('s.neighbors.scraps');
  for(const d of ['0','开锁','5','3','4','7','开锁']) await page.click(`[data-digit="${d}"]`);
  await wait('GameState.normalizeState(JSON.parse(localStorage.wmrs_save_v2).state).neighbors.caseOpen');
  assert.equal(await ev('s.neighbors.scraps'),before+3);
  await page.press('Escape','Escape');
  await ev('(w.teleport(330,3950))');
  await key('G'); await wait('!GameWorld.collidesAt(330,4000,13,s.map,s)');
  await ev('w.teleport(410,3950)'); await key('Z');
  await wait('n.searched.bed && n.bottles===1 && r.watchers[0]?.state==="investigate"');
  await key('H'); await page.key('KeyL','l');
  await wait('nightSense.textContent.includes("屏息中")');
  await page.key('KeyL','l',{up:true}); await key('H');
  await ev('(w.teleport(460,4060),w.setLook(-Math.PI/2,0))'); await key('G');
  await wait('n.bottles===0 && r.watchers[0].goal.x>700');
  const x=await ev('r.watchers[0].x'); await wait(`r.watchers[0].x>${x}+20`);
  await ev('(w.teleport(410,3950),s.neighbors.scraps+=3,Object.assign(n.visit,{who:0,task:0}),s.battery=30)');
  await key('N');
  await wait('document.querySelector(`[data-op="job"]`) !== null');
  for (const id of ['job','candle','aid']) await page.click(`[data-op="${id}"]`);
  await wait('n.visit.helped && s.neighbors.people[0].trust===40 && s.neighbors.scraps===8');
  await page.click('[data-op="lamp"]');
  assert.equal(await ev('GameState.normalizeState(JSON.parse(localStorage.wmrs_save_v2).state).neighbors.lamp'), true);
  await key('N');
  await ev('(w.exitToOverworld(),w.enterApartmentFromReal())');
  await wait('s.neighbors.photo && s.neighbors.caseOpen && !s.night.visit.gifted && s.neighbors.people[0].trust===40 && s.neighbors.lamp');
  console.log('邻居通过：委托、送礼、求助、修缮、读档、跨夜');
  assert.deepEqual(page.errors, []); console.log('夜探通过：门与视线、床边搜索、调查、屏息、投瓶转向');
} finally { await page.close(); server.close(); }
