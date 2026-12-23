#!/usr/bin/env node
/* ============================================================
   tools/code-map.mjs — 给运行时脚本生成「文件内导航索引」
   ------------------------------------------------------------
   为什么：game.js 有 3800+ 行、280+ 函数，而且函数顺序是
   按时间追加的（updatePlaying 在 900 行，它调用的 handleInteract
   在 2800 行）。找东西只能全文搜索。
   本工具在每个文件头（第一段注释之后）插入一段紧凑索引：
     分区（// ==== 标题 与 // ---- 小节）→ 行号
     顶层函数 → 行号
   索引用 CODE-MAP 起止标记包起来，可以重复运行，
   行号永远由当前文件重新计算（幂等）。

   用法：
     node tools/code-map.mjs            # 刷新全部目标文件
     node tools/code-map.mjs --check    # 只检查是否过期（过期退出码 1，供 CI/测试用）
   新增大文件时，把相对路径加进下面的 TARGETS。改完代码请重跑。
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const START = '/* >>CODE-MAP';
const END = '<<CODE-MAP */';

export const TARGETS = [
  'game/code/core/game.js',
  'game/code/core/data.js',
  'game/code/core/story.js',
  'game/code/core/fusion-rules.js',
  'game/code/core/state.js',
  'game/code/features/cinematics.js',
  'game/code/features/multiplayer.js',
  'game/code/features/combat.js',
  'game/code/features/fusion.js',
  'game/code/features/phone.js',
  'game/code/features/driving.js',
  'game/code/features/audio.js',
  'game/code/features/voice.js',
  'game/code/render/render3d.js',
  'game/code/render/render3d-apartment.js',
  'game/code/render/render3d-indoors.js',
  'game/code/render/render-2d-fallback.js',
  'game/code/render/render-2d-scenes.js',
  'game/code/render/render-2d-toolkit.js'
];

function strip(text) {
  const lines = text.split('\n');
  const a = lines.findIndex(l => l.includes(START));
  if (a < 0) return lines;
  const b = lines.findIndex((l, i) => i >= a && l.includes(END));
  if (b < 0) return lines;
  return lines.slice(0, a).concat(lines.slice(b + 1));
}

function insertIndex(lines) {
  // 插在第一段头部注释（以 */ 结束）之后；没有头部注释则插在最前
  for (let i = 0; i < Math.min(lines.length, 24); i++) {
    if (lines[i].includes('*/')) return i + 1;
  }
  return 0;
}

function scan(lines) {
  const sections = [], subs = [], funcs = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*\/\/\s*={5,}\s*$/.test(l) && i + 1 < lines.length) {
      const m = /^\s*\/\/\s*(\S.*?)\s*$/.exec(lines[i + 1]);
      if (m && !/^[=\-*]+$/.test(m[1])) { sections.push({ name: m[1], line: i + 2 }); continue; }
    }
    const m2 = /^\s*\/\/\s*-{5,}\s*(.+?)\s*(?:-{2,})?\s*$/.exec(l);
    if (m2) { subs.push({ name: m2[1].trim(), line: i + 1 }); continue; }
    const fm = /^\s{0,2}function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(l);
    if (fm) { funcs.push({ name: fm[1], line: i + 1 }); continue; }
    const wm = /^\s{0,2}(window\.[A-Za-z_$][\w$]*)\s*=\s*(?:\{|Object\.freeze\()/.exec(l);
    if (wm) funcs.push({ name: wm[1], line: i + 1 });
  }
  return { sections, subs, funcs };
}

function wrap(items, indent, width) {
  // items: [{text, line}] → 按宽度折行，返回行数组
  const out = [];
  let cur = '';
  for (const it of items) {
    const piece = it.text + ' ' + it.line;
    if (cur && (cur.length + piece.length + 3) > width) { out.push(cur); cur = ''; }
    cur += (cur ? ' · ' : '') + piece;
  }
  if (cur) out.push(cur);
  return out.map(s => indent + s);
}

function buildBlock(lines, indentIdx) {
  const { sections, subs, funcs } = scan(lines);
  const total = lines.length;
  const out = [];
  out.push('/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs');
  out.push('   行号：' + total + ' 行 · 分区 ' + sections.length + ' · 小节 ' + subs.length + ' · 函数 ' + funcs.length);
  if (sections.length) {
    out.push('   ── 分区 ──────────────────────────────────────────────────────');
    out.push(...wrap(sections.map(s => ({ text: s.name, line: s.line })), '   ', 112));
  }
  if (subs.length) {
    out.push('   ── 小节 ──────────────────────────────────────────────────────');
    out.push(...wrap(subs.map(s => ({ text: s.name, line: s.line })), '   ', 112));
  }
  if (funcs.length) {
    out.push('   ── 函数 ──────────────────────────────────────────────────────');
    out.push(...wrap(funcs.map(f => ({ text: f.name, line: f.line })), '   ', 112));
  }
  out.push('   <<CODE-MAP */');
  return out;
}

function build(file) {
  const abs = path.join(ROOT, file);
  const text = fs.readFileSync(abs, 'utf8');
  const lines = strip(text);
  const at = insertIndex(lines);
  const block = buildBlock(lines, at);
  // block 插入后，at 之后的元素行号统一后移 block.length（第 0–2 行是标题/计数行，不参与）
  const shift = block.length;
  const shifted = block.map((l, i) => (i < 3 ? l : l.replace(/ \d+(?= · |$)/g, (m) => {
    const n = parseInt(m, 10);
    return n >= at ? ' ' + (n + shift) : m;
  })));
  // 顶部「行号：N 行」也要算上块本身
  shifted[1] = shifted[1].replace(/行号：\d+ 行/, '行号：' + (lines.length + shift) + ' 行');
  const out = lines.slice(0, at).concat(shifted, lines.slice(at)).join('\n');
  return { abs, out, changed: out !== text };
}

const check = process.argv.includes('--check');
let stale = 0;
for (const file of TARGETS) {
  const { abs, out, changed } = build(file);
  if (check) {
    if (changed) { console.log('STALE ' + file); stale++; }
  } else if (changed) {
    fs.writeFileSync(abs, out);
    console.log('updated ' + file);
  }
}
if (check) { console.log(stale ? ('过期 ' + stale + ' 个文件，运行 node tools/code-map.mjs') : '索引全部最新'); process.exit(stale ? 1 : 0); }
