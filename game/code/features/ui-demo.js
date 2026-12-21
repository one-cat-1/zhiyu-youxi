/* ============================================================================
   ui-demo.js — 界面视觉体系演示页的交互（不依赖游戏脚本，单独可用）
   data-demo 动作：打开/关闭示例弹窗、提示条、升级/道具/脉冲/闪光特效、HUD 数值条。
   ============================================================================ */
(function () {
  'use strict';

  var modal = document.getElementById('demoModal');
  var fxStage = document.getElementById('demoFx');
  var toastCol = document.querySelector('.demo-toast-col');

  /* —— 示例弹窗 —— */
  function openModal() { if (modal) modal.classList.remove('hidden'); }
  function closeModal() { if (modal) modal.classList.add('hidden'); }

  /* —— 特效（片段与 js/game.js 里注入的结构一致，样式来自 style.css） —— */
  var FX = {
    levelup: '<div class="fx-levelup"><span class="lv-ring"></span><div class="lv-kicker">等级提升</div><div class="lv-big">Lv.4</div><div class="lv-title">入戏</div><div class="lv-sub">精神上限 +8，解锁新的技能槽。</div><span class="lv-gain">获得 1 点属性点 · 1 点技能点</span></div>',
    item: '<div class="fx-item-pop"><span class="fip-glyph">◈</span><span class="fip-text">获得 · 红烛 ×1</span></div>',
    pulse: '<div class="fx-pulse-ring"></div>',
    'flash-red': '<div class="fx-flash red"></div>',
    'flash-teal': '<div class="fx-flash teal"></div>',
    'flash-gold': '<div class="fx-flash gold"></div>'
  };
  var FX_MS = { levelup: 2700, item: 1900, pulse: 1500, 'flash-red': 1200, 'flash-teal': 1200, 'flash-gold': 1200 };
  var fxTimer = 0;
  function playFx(kind) {
    if (!fxStage || !FX[kind]) return;
    clearTimeout(fxTimer);
    fxStage.innerHTML = FX[kind];
    fxTimer = setTimeout(function () { fxStage.innerHTML = ''; }, FX_MS[kind] || 1800);
  }

  /* —— 提示条 —— */
  var TOAST = {
    teal: '<div class="toast">已拾取：红烛 ×1<small>背包里多了一点亮。</small></div>',
    gold: '<div class="toast gold">等级提升 · Lv.4 入戏<small>获得 1 点属性点、1 点技能点。</small></div>',
    red: '<div class="toast red">精神阈值过低<small>回到 1044 的床上，关掉手电。</small></div>'
  };
  function playToast(kind) {
    if (!toastCol || !TOAST[kind]) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = TOAST[kind];
    var node = wrap.firstChild;
    toastCol.insertBefore(node, toastCol.firstChild);
    setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 4200);
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-demo]') : null;
    if (!el) return;
    var act = el.getAttribute('data-demo');
    if (act === 'open-modal') openModal();
    else if (act === 'close-modal') closeModal();
    else if (act === 'toast-teal') playToast('teal');
    else if (act === 'toast-gold') playToast('gold');
    else if (act === 'toast-red') playToast('red');
    else if (act === 'fx-clear') { clearTimeout(fxTimer); if (fxStage) fxStage.innerHTML = ''; }
    else if (act.indexOf('fx-') === 0) playFx(act.slice(3));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) closeModal();
  });
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

  /* —— HUD 数值条 —— */
  var BARS = {
    sanity: { bar: 'demoSanityBar', fill: 'demoSanityFill', num: 'demoSanityNum', echo: 'demoSanityEcho' },
    battery: { bar: 'demoBatteryBar', fill: 'demoBatteryFill', num: 'demoBatteryNum', echo: 'demoBatteryEcho' }
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-bar]'), function (input) {
    input.addEventListener('input', function () {
      var key = input.getAttribute('data-bar');
      var cfg = BARS[key]; if (!cfg) return;
      var v = Math.max(0, Math.min(100, Number(input.value) || 0));
      var bar = document.getElementById(cfg.bar), fill = document.getElementById(cfg.fill);
      var num = document.getElementById(cfg.num), echo = document.getElementById(cfg.echo);
      if (fill) fill.style.width = v + '%';
      if (num) num.textContent = String(v);
      if (echo) echo.textContent = String(v);
      if (bar) bar.classList.toggle('low', v < 25);
    });
  });
})();
