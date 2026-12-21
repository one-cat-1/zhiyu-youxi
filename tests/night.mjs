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
  await ev('w.teleport(330,3950,"apartment")');
  await wait('nightSense.textContent.includes("关门")');
  await key('G');
  await wait('n.doors["4:330"] && GameWorld.collidesAt(330,4000,13,s.map,s) && !GameWorld.hasLOS(330,3950,330,4060,s.map,s)');
  await key('G'); await wait('!GameWorld.collidesAt(330,4000,13,s.map,s)');
  await ev('w.teleport(410,3950)'); await key('Z');
  await wait('n.searched.bed && n.bottles===1 && r.watchers[0]?.state==="investigate"');
  await key('H'); await page.key('KeyL','l');
  await wait('nightSense.textContent.includes("屏息中")');
  await page.key('KeyL','l',{up:true}); await key('H');
  await ev('(w.teleport(460,4060),w.setLook(-Math.PI/2,0))'); await key('G');
  await wait('n.bottles===0 && r.watchers[0].goal.x>700');
  const x=await ev('r.watchers[0].x'); await wait(`r.watchers[0].x>${x}+20`);
  assert.deepEqual(page.errors, []); console.log('夜探通过：门与视线、床边搜索、调查、屏息、投瓶转向');
} finally { await page.close(); server.close(); }
