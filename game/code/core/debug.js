/* ============================================================
   WMRSDebug — 统一调试开关与错误环形记录
   ------------------------------------------------------------
   为什么存在：全项目有上百处「故意忽略」的 try/catch
   （音频不可用、存档读不到、可选 DOM 不存在……）。
   静默失败会让排查变成猜谜：功能没反应时没有任何线索。
   现在这些 catch 统一写 catch (e) { __wdbg(e); }，
   由本文件决定「记下来」还是「同时打出来」。

   · 默认静默：只把错误写进内存环形缓冲（最多 200 条），不刷控制台。
   · 打开调试：在控制台执行  WMRSDebug.enable(true)
     或  localStorage.setItem('wmrs_debug','1')  后刷新页面。
     之后每条被忽略的错误都会 console.warn('[wmrs:<文件>]', err)。
   · 现场排查看：WMRSDebug.report()  打印最近 200 条；
     WMRSDebug.dump()                 返回原始数组。

   本文件必须最先加载（index.html 第一个 <script>），
   且不依赖任何其他模块；被 Node 直接 import 时也能安全运行。
   ============================================================ */
(function () {
  'use strict';
  const MAX = 200;
  const ring = [];
  let seq = 0;

  function debugOn() {
    try {
      if (window.WMRS_DEBUG === true) return true;
      const ls = window.localStorage;
      return !!(ls && ls.getItem('wmrs_debug') === '1');
    } catch (e) { return false; }
  }

  function summarize(err) {
    if (err == null) return '';
    if (typeof err === 'string') return err;
    if (err && err.message) return String(err.name || 'Error') + ': ' + err.message;
    try { return String(err); } catch (e) { return '[unprintable]'; }
  }

  function push(scope, err) {
    const item = { n: ++seq, scope: scope || '?', msg: summarize(err), stack: (err && err.stack) ? String(err.stack).split('\n').slice(0, 4).join('\n') : '' };
    ring.push(item);
    if (ring.length > MAX) ring.shift();
    if (debugOn()) { try { console.warn('[wmrs:' + item.scope + ']', err); } catch (e) { /* 控制台不可用 */ } }
    return item;
  }

  // 每个文件在 IIFE 顶部拿到一个 catcher：const __wdbg = WMRSDebug.catcher('game.js');
  function catcher(scope) {
    return function (err) { push(scope, err); };
  }

  function dump() { return ring.slice(); }

  function report() {
    try {
      console.group('[wmrs] 被忽略的错误 ' + ring.length + ' 条（最近 ' + MAX + ' 条上限）');
      for (const it of ring) console.log('#' + it.n, it.scope, it.msg, it.stack ? '\n' + it.stack : '');
      console.groupEnd();
    } catch (e) { /* 控制台不可用 */ }
    return ring.slice();
  }

  function enable(on) {
    window.WMRS_DEBUG = on !== false;
    try { window.localStorage && window.localStorage.setItem('wmrs_debug', window.WMRS_DEBUG ? '1' : '0'); } catch (e) { /* file:// 下可能不可写 */ }
    return window.WMRS_DEBUG;
  }

  function clear() { ring.length = 0; }

  window.WMRSDebug = Object.freeze({
    catcher: catcher, log: push, dump: dump, report: report, enable: enable, clear: clear,
    get enabled() { return debugOn(); }
  });
})();
