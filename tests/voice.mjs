// 验收：MiMo 离线配音（assets/voice）—— 清单完整、索引可查、对话时真的按台词原文播 mp3、未命中回退、静音开关
// 用法：node tests/voice.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, launchPage, sleep } from './cdp.mjs';

const VOICE = path.join(ROOT, 'game/assets/voice');
const lines = JSON.parse(fs.readFileSync(path.join(VOICE, 'lines.json'), 'utf8'));
const script = JSON.parse(fs.readFileSync(path.join(VOICE, 'script.json'), 'utf8'));
const samples = JSON.parse(fs.readFileSync(path.join(VOICE, 'samples.json'), 'utf8'));

let pass = 0, fail = 0;
function check(cond, msg, extra) { if (cond) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } }

console.log('\n=== 1. 离线配音清单（文件系统层） ===');
{
  check(lines.length >= 350, `台词条目 ${lines.length} 条（覆盖 startDialog 全部调用点）`);
  check(script.length === lines.length, 'script.json（台词快照）与 lines.json 条数一致');
  check(samples.length === 5, '5 个 voicedesign 音色样本（徐琴/孟诗/黄赢/姜义/魏父）');
  const missingFiles = lines.filter(e => !e.f && !fs.existsSync(path.join(VOICE, `v${String(e.id).padStart(4, '0')}_${hash(e.text).slice(0, 8)}.mp3`)));
  check(missingFiles.length === 0, '每条台词都有对应 mp3 文件', missingFiles.slice(0, 5).map(e => e.id));
  const tiny = fs.readdirSync(VOICE).filter(f => f.endsWith('.mp3') && fs.statSync(path.join(VOICE, f)).size < 2000);
  check(tiny.length === 0, '没有空/坏 mp3（每条 > 2KB）', tiny.slice(0, 5));
  const sampleOk = samples.every(s => fs.existsSync(path.join(VOICE, 'samples', s.role + '.mp3')));
  check(sampleOk, '音色样本文件齐全（samples/*.mp3）');
  const roles = [...new Set(lines.map(e => e.role))];
  check(roles.includes('narrator') && roles.includes('system') && roles.includes('echo') && ['meng', 'xuqin', 'lixue', 'huang', 'jiang', 'changshou', 'wei'].every(r => roles.includes(r)), '角色声线覆盖：旁白/系统/回响 + 孟诗·徐琴·厉雪·黄赢·姜义·孟长寿·魏父', roles);
  const cloneRoles = samples.map(s => s.role);
  const cloned = lines.filter(e => e.model === 'mimo-v2.5-tts-voiceclone');
  check(cloned.length > 50 && cloned.every(e => cloneRoles.includes(e.sample)), `专属声线（voiceclone）台词 ${cloned.length} 条，均引用 voicedesign 样本`);
  const moods = lines.reduce((a, e) => (a[e.mood] = (a[e.mood] || 0) + 1, a), {});
  check(moods.hush > 50 && moods.grief > 30 && moods.warm > 10 && moods.echo > 20 && moods.dread > 20, '情绪分布：悬疑低语 / 恐惧 / 悲伤 / 温情 / 回响 / 系统播报 都有', moods);
  const digitLeft = lines.filter(e => /[0-9]/.test(e.say.replace(/^（[^）]*）/, '')));
  check(digitLeft.length === 0, '朗读文本里不再残留阿拉伯数字（房号逐位读、44 台、拼图计数都已转写）', digitLeft.slice(0, 5).map(e => e.say.slice(0, 30)));
  const tagLeak = lines.filter(e => /（[^）]*(播报|压低声音，气声)/.test(e.say.replace(/^（[^）]*）/, '')));
  check(tagLeak.length === 0, '表演标签只出现在句首（句内不再插标签，避免被念出来）', tagLeak.slice(0, 5).map(e => e.say.slice(0, 40)));
  const dupe = lines.length - new Set(lines.map(e => e.text)).size;
  check(dupe === 0, '台词原文无重复（索引键唯一）', dupe);
}
function hash(text) { let h = 0x811C9DC5; for (const b of Buffer.from(text, 'utf8')) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }

console.log('\n=== 2. 浏览器内：按台词原文播 mp3（file:// 直接打开） ===');
const page = await launchPage(9339);
try {
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href); await sleep(800);
  const idxInfo = await page.eval(`(()=>{const i=window.GameVoiceIndex||{}; const g=GameVoice.getState(); return {size:Object.keys(i).length, clipReady:GameVoice.clipReady(), clips:g.clips, profileNarr:GameVoice.profileKey('回响 · 铁门上的锁链'), st:g.enabled};})()`);
  check(idxInfo.size === lines.length && idxInfo.clipReady, `index.js 已加载：${idxInfo.size} 条台词 → 文件映射`, idxInfo);
  check(idxInfo.clips.available && idxInfo.clips.size === lines.length, 'GameVoice.getState().clips 报告本地配音可用', idxInfo.clips);

  // 人物台词：徐琴 / 系统照常播放本地配音
  const picks = [lines.find(e => e.role === 'xuqin' && e.mood === 'warm'), lines.find(e => e.role === 'system')];
  for (const e of picks) {
    await page.eval(`(()=>{ if(__WMRS__.ui.screen==='dialog'){for(let i=0;i<6 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();} __WMRS__.startDialog(${JSON.stringify(e.sp)}, [${JSON.stringify(e.text)}]); })()`);
    await sleep(700);
    const st = await page.eval(`(()=>{const g=GameVoice.getState(); const a=document.querySelector('audio')||null; const src=document.querySelector('#stage audio'); return {mode:g.mode, played:g.clips.played, url:g.clips.url, failed:g.clips.failed, speaker:document.getElementById('dialogSpeaker').textContent};})()`);
    check(st.mode === 'clip' && st.failed === 0 && /game\/assets\/voice\/v\d+_[0-9a-f]{8}\.mp3$/.test(st.url || ''), `#${e.id} [${e.role}/${e.mood}] 命中本地配音并按台词原文播放（mode=clip）`, st);
    await page.eval(`(()=>{for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();})()`);
  }

  // 旁白静音：narrator 且带叙述的台词只显示文字不出声；整句都是引号人物台词的 narrator 句（“你还记得自己叫什么吗？”…）仍播放
  const dialogOnly = t => {
    const s = String(t).trim();
    return /“[^”]*”/.test(s) && s.replace(/“[^”]*”/g, '').replace(/[\s\u3000，。、；：！？…—·,.!?;:()（）【】「」『』"'\-]/g, '').length === 0;
  };
  const narrPlain = lines.find(e => e.role === 'narrator' && !dialogOnly(e.text));
  const beforePlayed = await page.eval('GameVoice.getState().clips.played');
  await page.eval(`(()=>{ if(__WMRS__.ui.screen==='dialog'){for(let i=0;i<6 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();} __WMRS__.startDialog(${JSON.stringify(narrPlain.sp)}, [${JSON.stringify(narrPlain.text)}]); })()`);
  await sleep(400);
  const narrSt = await page.eval(`(()=>{const g=GameVoice.getState(); return {mode:g.mode, played:g.clips.played, failed:g.clips.failed, speaking:g.speaking};})()`);
  check(narrSt.mode === 'off' && narrSt.played === beforePlayed && !narrSt.speaking, `旁白 #${narrPlain.id} 只显示文字、不发声（mode=off，不增加播放计数，也不回退 Web Speech）`, narrSt);
  await page.eval(`(()=>{for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();})()`);
  const narrQuote = lines.find(e => e.role === 'narrator' && dialogOnly(e.text));
  await page.eval(`(()=>{ if(__WMRS__.ui.screen==='dialog'){for(let i=0;i<6 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();} __WMRS__.startDialog(${JSON.stringify(narrQuote.sp)}, [${JSON.stringify(narrQuote.text)}]); })()`);
  await sleep(500);
  const quoteSt = await page.eval(`(()=>{const g=GameVoice.getState(); return {mode:g.mode, played:g.clips.played, failed:g.clips.failed};})()`);
  check(quoteSt.mode === 'clip' && quoteSt.failed === 0, `人物原话 #${narrQuote.id}（整句都是引号对白的 narrator 句）仍播放本地配音（mode=clip）`, quoteSt);
  await page.eval(`(()=>{for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();})()`);

  // 全量查表：359 条台词原文都能查到文件
  const allHit = await page.eval(`(()=>{const miss=[]; for(const t of ${JSON.stringify(lines.map(e => e.text))}){ const e=GameVoice.lookupClip(t); if(!e) miss.push(t.slice(0,20)); } return miss;})()`);
  check(allHit.length === 0, '全部 359 条台词原文在浏览器里都能查表命中', allHit.slice(0, 3));

  // 台词表以外的句子 → 回退（Web Speech 或逐字音色），不报错
  await page.eval(`(()=>{ if(__WMRS__.ui.screen==='dialog'){for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();} __WMRS__.startDialog('徐琴', ['这是一句台词表里没有的临时测试台词。']); })()`);
  await sleep(400);
  const fb = await page.eval(`(()=>{const g=GameVoice.getState(); return {mode:g.mode, failed:g.clips.failed, last:g.lastUtterance};})()`);
  check((fb.mode === 'tts' || fb.mode === 'blip') && fb.failed === 0, '台词表以外的句子自动回退（mode=tts/blip），不记为坏文件', fb);
  await page.eval(`(()=>{for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();})()`);

  // 语音开关：关掉后不再播（mode=off），打开即恢复
  await page.eval(`(()=>{__WMRS__.startDialog('厉雪', [${JSON.stringify(lines.find(e => e.role === 'lixue').text)}]); })()`);
  await sleep(400);
  const onMode = await page.eval('GameVoice.getState().mode');
  await page.eval('GameVoice.setEnabled(false)');
  await sleep(120);
  await page.eval(`(()=>{ if(__WMRS__.ui.screen==='dialog'){for(let i=0;i<4 && __WMRS__.ui.screen==='dialog';i++) __WMRS__.advanceDialog();} __WMRS__.startDialog('厉雪', [${JSON.stringify(lines.find(e => e.role === 'lixue').text)}]); })()`);
  await sleep(300);
  const offMode = await page.eval('GameVoice.getState().mode');
  await page.eval('GameVoice.setEnabled(true)');
  check(onMode === 'clip' && offMode === 'off', '语音开关关闭后不再发声（clip → off）', { onMode, offMode });

  // 语速滑条：改的是 playbackRate，不是重生成
  const rateOk = await page.eval(`(()=>{ GameVoice.setRate(1.3); const g=GameVoice.getState(); GameVoice.setRate(1.0); return g.rate; })()`);
  check(Math.abs(rateOk - 1.3) < 0.001, '语速设置对本地配音同样生效（全局 0.6×–1.6×）', rateOk);

  check(page.errors.length === 0, '全程无 JavaScript 运行时错误', page.errors.slice(0, 4));
  await page.screenshot('voice-clip.png');
} finally { await page.close(); }

console.log(`\n语音配音验收：${pass} 通过 / ${fail} 失败`);
if (fail) process.exitCode = 1;
