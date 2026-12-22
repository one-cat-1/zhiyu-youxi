/* ============================================================
   完美人生：一号公寓 — 游戏主逻辑与界面
   依据《我的治愈系游戏》第 1—100 章重构的同人互动作品
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：3910 行 · 分区 30 · 小节 8 · 函数 287
   ── 分区 ──────────────────────────────────────────────────────
   状态 101 · 存档 / 元数据 206 · 通用界面 235 · 画布与主循环 295 · 第一人称鼠标环视 / 指针锁定 / 准星与提示 333 · 移动、碰撞与镜头 425 · 无面鬼（楼梯间追逐） 483
   融合版：经营 / 时间 / 近战 / 驾驶（均由经典脚本全局对象提供） 487 · 危险临场系统：实时规则事件（自由移动 / 可主动退出 / 违规即死） 725 · 实时探索 1037 · 可交互物 1162
   数值、物品、提示 1286 · 精神伤害减免：护身（护身符主动）、镜神的祝福、孩子王、演技、脑力（解谜类）、体力（被追） 1288 · 成长：属性加点 / 技能升级与技能槽 / 主动技能 1562
   目标与 HUD 1674 · 对话系统 1813 · 模态框：选择 / 确认 / 暂停 / 手记 / 地图 / 帮助 / 回廊 / 商店 / 结局 1870 · 剧情场景：选择式规则怪谈 2272
   镜神的游戏（表情记忆） 2609 · 楼长的记忆（管理者任务 · 试炼） 2705 · 终章：人体拼图与黑盒 2767 · 互动分发 2838 · NPC 与试镜 / 现实调查 3056 · 结局 3233
   玩家形象选择（参考三视图；3D 模型由混元3D生成后放入 game/assets/models/players/） 3282 · 双人联机对接（GameMP 在 multiplayer.js） 3346
   开始 / 继续 / 切世界 3446 · 键盘与点击 3566 · 测试 / 调试接口 3838 · 启动 3885
   ── 小节 ──────────────────────────────────────────────────────
   视角切换：第一人称（默认）↔ 第三人称 1531 · 属性加点面板（H / HUD「属性」） 1984 · 手记 1995 · 背包 2198 · 444 号聊天室 2245 · 不要回头 2382 · 徐琴的饭局 2446
   1034 / 1021 拼图拾取 2559
   ── 函数 ──────────────────────────────────────────────────────
   clamp 95 · esc 96 · nl2br 97 · round 98 · getLookSens 123 · setLookSens 124 · calcLevel 132 · effectiveAttr 134
   maxSanity 135 · levelTitle 136 · skillDef 137 · skillLevel 138 · unlockSkill 143 · skillName 144 · skillCooldownMs 145
   cooldownLeft 150 · setCooldown 151 · charmDiscount 152 · charmHealBonus 153 · cookingHealBonus 154 · shopPrice 155
   buffActive 162 · buffLeft 163 · playLevelUpFx 164 · playItemFx 171 · playPulseFx 177 · stageShake 183
   playCine 184 · playCineOnce 185 · syncGrowth 186 · patchesCount 201 · patchById 202 · lightOn 203 · loadMeta 208
   saveMeta 216 · hasSave 217 · saveGame 218 · loadGame 224 · showToast 237 · showBanner 246
   showCaughtOverlay 256 · flashFade 263 · stairBlink 265 · formatTime 270 · formatClock 271 · locationInfo 273
   updateTitleMeta 284 · resizeCanvas 298 · loop 304 · draw 310 · isDockedModal 336 · modalBlocksWorld 337
   requestPointerLock 338 · releasePointerLock 346 · maybeResumePointerLock 351 · updatePointerHud 356
   applyMouseLook 371 · update 407 · clearKeys 422 · gateOpen 427 · collidesAt 428 · pointBlocked 429 · hasLOS 430
   computeThirdPersonCamera 432 · updateCamera 471 · isSprinting 480 · canOpenManagementPanel 490
   watcherActive 563 · createWatchers 568 · syncWatchers 574 · resetWatchers 587 · setChaseState 588
   chaseDrainMul 594 · childZoneMul 599 · updateWatchers 605 · tryButcherParry 677 · triggerCaught 690
   triggerCollapse 702 · respawnToHome 716 · normAngle 730 · yawToPoint 731 · roomInfoAt 732 · tvSeatCheck 740
   seatPlayerForTv 748 · startTvRitualLocal 753 · tvStage1Chosen 773 · triggerTvRiot 783 · cancelTvRitual 794
   completeTvRitual 799 · updateTvRitual 810 · startHideEvent 859 · openDoorDeath 870 · triggerBrutalDeath 881
   finishDeath 900 · triggerBlackboxPurge 919 · updateDangerEvents 946 · updateDangerPanel 986
   handleDangerAction 1011 · resetDangerRuntime 1025 · updatePlaying 1039 · echoRevealed 1164 · isActive 1172
   getLabel 1194 · isInteractableActiveById 1217 · nearestInteractable 1228 · interact 1255 · pickEcho 1275
   damageMul 1289 · damageSanity 1305 · healSanity 1316 · markDoc 1317 · grantPatch 1325 · collectPatch 1335
   itemDef 1343 · itemCount 1344 · ownedItemIds 1351 · isEquipped 1352 · nearestClosedGate 1353
   ringPulseInfo 1359 · toggleEquip 1383 · grantActingBonus 1396 · useItem 1402 · buyItem 1518
   toggleFlashlight 1526 · toggleCrouch 1530 · setViewMode 1532 · toggleViewMode 1546 · ringState 1550
   attrEffectSummary 1564 · allocateAttr 1571 · upgradeSkill 1584 · assignSkillSlot 1597 · useSkill 1614
   useSkillSlot 1665 · pendingReports 1676 · hasPendingReport 1685 · deepObjective 1686 · realObjective 1710
   getObjective 1721 · updateEquipHud 1723 · cycleWeapon 1737 · updateHUD 1746 · updateVoiceTag 1815
   speakDialogLine 1821 · lineOf 1827 · renderDialogLine 1828 · startDialog 1833 · updateDialog 1841
   advanceDialog 1850 · endDialog 1857 · openModal 1872 · closeModal 1891 · showChoice 1905 · updateEventChip 1909
   collapseChoice 1917 · restoreChoice 1926 · discardCollapsed 1934 · dismissDialog 1935 · openConfirm 1945
   modalHead 1947 · choiceHTML 1950 · confirmHTML 1955 · helpHTML 1958 · galleryHTML 1971 · pauseHTML 1977
   attrsHTML 1985 · questList 1996 · journalTasksHTML 2018 · journalProfileHTML 2023 · journalItemsHTML 2075
   journalEchoesHTML 2090 · journalCluesHTML 2098 · journalHTML 2104 · mapHTML 2111 · shopHTML 2114
   renderModal 2122 · openHelp 2178 · openGallery 2179 · openPause 2180 · openMap 2181 · openJournal 2182
   openShop 2183 · toggleBackpack 2184 · openBackpack 2188 · openPhone 2189 · openChatRoom 2195 · openMpLobby 2196
   backpackHTML 2199 · chatHTML 2246 · openTVScene 2274 · openTVScene2 2287 · finishTV 2298 · openKuScene 2320
   openKuScene2 2331 · finishKu 2343 · openMengTruthDialog 2364 · startNoLookEvent 2383 · openNoLookStep1 2392
   openNoLookStep2 2403 · openNoLookStep3 2414 · finishNoLook 2425 · openDinnerScene 2447 · finishDinner 2477
   talkXuqinDynamic 2494 · openDenScene 2506 · finishDen 2517 · openNeedleScene 2533 · finishNeedle 2544
   handleYingClue 2560 · openYingGiftScene 2577 · finishYing 2588 · genMirrorSeq 2618 · openMirrorGame 2619
   mirrorHTML 2623 · updateMirror 2632 · updateMirrorDom 2650 · mirrorPick 2659 · finishMirror 2686
   trialHTML 2713 · openTrialModal 2722 · trialPick 2726 · finishTrial 2740 · openFinaleScene 2769
   startXiaobaDuel 2781 · openFinaleScene2 2791 · finishFinale 2802 · openBlackBoxChoice 2823 · enterIndoor 2840
   exitIndoor 2858 · indoorAction 2869 · handleInteract 2898 · interactNpc 3058 · talkMeng 3067
   openActingScene 3082 · finishActing 3093 · talkJiangyi 3109 · talkWei 3116 · talkChangshou 3128 · talkHuang 3132
   talkLixue 3145 · chatLixueSmall 3162 · reportMeng 3170 · reportForest 3184 · reportYing 3199 · reportFinal 3215
   chooseEnding 3235 · showEnding 3241 · endingHTML 3256 · continueAfterEnding 3264 · closeEndingToTitle 3272
   avatarDef 3284 · getAvatar 3285 · avatarModelReady 3286 · avatarAnimated 3287 · openAvatarPicker 3288
   avatarHTML 3293 · avatarPreviewHTML 3300 · chooseAvatar 3320 · refreshAvatarDom 3332 · triggerPlayerEmote 3337
   mpBeginGame 3348 · mpCurrentEvent 3356 · mpAdvice 3366 · mpMergePeerFlags 3379 · mpTradable 3391
   mpStripItem 3394 · mpGrantItem 3410 · mpExecuteTrade 3426 · beginNewGame 3447 · startNewGame 3461
   enterWorldFromIntro 3465 · continueGame 3480 · returnToTitle 3495 · enterApartmentFromReal 3507
   exitToRealworld 3548 · handleModalKey 3649 · applyLookSensInput 3735 · toggleVoiceFromButton 3740
   handleEndingAction 3748 · handleModalAction 3753 · teleport 3840 · setLook 3853 · lookBy 3858
   completeRelic 3859 · getSaveInfo 3860 · window.__WMRS__ 3862 · boot 3887
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('core/game') : function () {};

  const D = window.GameData, R = window.GameRender, A = window.GameAudio;
  const SAVE_KEY = 'wmrs_save_v2', META_KEY = 'wmrs_meta_v2';
  const W = 1280, H = 720;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const stage = $('stage'), hud = $('hud'), titleScreen = $('titleScreen'), introScreen = $('introScreen');
  const modalLayer = $('modalLayer'), modalCard = $('modalCard'), dialogBox = $('dialogBox'), dialogText = $('dialogText'), dialogSpeaker = $('dialogSpeaker');
  const zoneBanner = $('zoneBanner'), caughtOverlay = $('caughtOverlay'), toastsEl = $('toasts'), fadeEl = $('fade'), chaseAlert = $('chaseAlert');
  const scene3d = $('scene3d'), fpCrosshair = $('fpCrosshair'), fpPrompt = $('fpPrompt'), fpPromptText = $('fpPromptText'), fpMouseHint = $('fpMouseHint');
  const SERIF = '"KaiTi","STKaiti","SimSun",serif';
  let use3D = false, pointerLocked = false, dragLook = null;
  const V = window.GameVoice || null;
  const { newState, normalizeState } = window.GameState;
  const { SKILL_FLAG_MAP, levelFromFlags, attrEffFor, maxSanityFor } = window.GameProgression;
  const world = window.GameWorld;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function round(n) { return Math.round(n); }

  // ============================================================
  // 状态
  // ============================================================
  let state = newState();
let runtime = { cam: { x: 0, y: 0 }, watchers: [], prompt: null, nearest: null, chase: false, invulnT: 0, collapseCd: 0, heartbeatT: 0, stepT: 0, hudT: 0, gateHintT: 0, lastFloor: 0, wasLightOn: false, wantResumeLock: false, buffs: {}, decoy: null, stunUntil: 0, parryReadyAt: 0, guardUntil: 0, revealUntil: 0, regenT: 0, ringPulse: null, chatNotified: false,
    // 危险临场系统状态
    tvRitual: null, tvGhost: null, hideEvent: null, dying: null, lastChaseAt: 0, eventGhost: null, noLook: null, dangerDirty: true, coopPeer: null, hidePoundT: 0, hideStayT: 0, deathCount: 0,
    // 视角与第三人称相机（cam3p 由 game.js 每帧计算：带墙体避障与高度限制）
    viewMode: 'first', cam3p: null, myRunning: false };
  let ui = { screen: 'title', modal: null, collapsed: null, dialog: null, ending: null, keys: {}, mirror: null, trial: null, bannerT: null, overlayT: null, journalTab: 'tasks', bpFilter: 'all', bpSel: 'candle', seenCine: {} };
  let meta = { endings: [], avatar: null, playerName: '' };
  let fusion = null, combat = null, driving = null, phone = null;

  // —— 鼠标灵敏度（第一/第三人称环视）：0.15×–2.5×；默认 0.45×，旧版默认 1.0× 存档读取时自动减半迁移 ——
  const LOOK_KEY = 'wmrs_look_v1', LOOK_SENS_MIN = 0.15, LOOK_SENS_MAX = 2.5, LOOK_SENS_DEFAULT = 0.45;
  let lookSens = LOOK_SENS_DEFAULT;
  try {
    const sv = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null');
    if (sv && typeof sv.sens === 'number' && isFinite(sv.sens)) {
      if (sv.v === 2) lookSens = clamp(sv.sens, LOOK_SENS_MIN, LOOK_SENS_MAX);
      else { lookSens = clamp(sv.sens * 0.5, LOOK_SENS_MIN, LOOK_SENS_MAX); try { localStorage.setItem(LOOK_KEY, JSON.stringify({ sens: lookSens, v: 2 })); } catch (e) { __wdbg(e); } }
    }
  } catch (e) { __wdbg(e); }
  function getLookSens() { return lookSens; }
  function setLookSens(v) {
    const n = Number(v);
    if (!isFinite(n)) return lookSens;
    lookSens = Math.round(clamp(n, LOOK_SENS_MIN, LOOK_SENS_MAX) * 100) / 100;
    try { localStorage.setItem(LOOK_KEY, JSON.stringify({ sens: lookSens, v: 2 })); } catch (e) { __wdbg(e); }
    return lookSens;
  }

  function calcLevel() { return levelFromFlags(state.flags); }
  // —— 成长：有效属性 / 精神上限 / 等级 ——
  function effectiveAttr(k) { return attrEffFor(state, k); }
  function maxSanity() { return maxSanityFor(state); }
  function levelTitle(lv) { const L = D.LEVELS.find(x => x.lv === lv); return L ? L.title : '初入完美人生'; }
  function skillDef(id) { return D.SKILLS.find(s => s.id === id); }
  function skillLevel(id) {
    const d = skillDef(id); if (!d) return 0;
    if (d.unlockFlag && !state.flags[d.unlockFlag]) return 0;
    const cur = Number(state.skills[id]); return Math.max(1, Math.min(d.levels.length, Number.isFinite(cur) ? Math.floor(cur) : 1));
  }
  function unlockSkill(id) { const d = skillDef(id); if (!d) return; if (d.unlockFlag && !state.flags[d.unlockFlag]) return; if (!(Number(state.skills[id]) >= 1)) state.skills[id] = 1; }
  function skillName(id) { const d = skillDef(id); const lv = skillLevel(id); return d && lv ? d.levels[lv - 1].name : (d ? d.name : ''); }
  function skillCooldownMs(id, overrideLv) {
    const lv = overrideLv || Math.max(1, skillLevel(id));
    const table = { acting: [60000, 52000, 45000], cooking: [40000, 36000, 32000], zhaohun: [150000, 135000, 120000], touch: [90000, 78000, 66000] }[id] || [30000, 30000, 30000];
    return Math.round((table[Math.min(2, lv - 1)] || 30000) * (calcLevel() >= 5 ? 0.9 : 1));
  }
  function cooldownLeft(key) { return Math.max(0, Math.ceil(((state.cooldowns[key] || 0) - Date.now()) / 1000)); }
  function setCooldown(key, ms) { state.cooldowns[key] = Date.now() + ms; }
  function charmDiscount() { return Math.max(0, Math.min(2, Math.floor((effectiveAttr('charm') + 10) / 6))); }
  function charmHealBonus() { return Math.max(0, Math.min(10, Math.floor((effectiveAttr('charm') + 10) / 2))); }
  function cookingHealBonus() { return (skillLevel('cooking') || 0) * 2; }
  function shopPrice(it) {
    const id = typeof it === 'string' ? it : (it && it.id);
    const base = D.SHOP_ITEMS.find(x => x.id === id); // 基础价永远取自灶台商品表（D.ITEMS 里没有 price 字段）
    let p = Number(base ? base.price : (it && it.price)) || 1;
    p -= charmDiscount(); if (state.flags.warden_title) p -= 1; if (state.equipped.trinket === 'cinema_pass') p -= 1;
    return Math.max(1, p);
  }
  function buffActive(name) { return !!(runtime.buffs && runtime.buffs[name] && runtime.buffs[name].until > Date.now()); }
  function buffLeft(name) { return runtime.buffs && runtime.buffs[name] ? Math.max(0, Math.ceil((runtime.buffs[name].until - Date.now()) / 1000)) : 0; }
  function playLevelUpFx(lv) {
    const el = $('fxLayer'); if (!el) return;
    const L = D.LEVELS.find(x => x.lv === lv) || D.LEVELS[0];
    const d = document.createElement('div'); d.className = 'fx-levelup';
    d.innerHTML = '<div class="lv-ring"></div><div class="lv-kicker">LEVEL UP · 等级提升</div><div class="lv-big">Lv.' + lv + '</div><div class="lv-title">' + esc(L.title) + '</div><div class="lv-sub">新特权：' + esc(L.unlock) + ' — ' + esc(L.desc) + '</div><div class="lv-gain">可分配属性点 +2 · 技能点 +1</div>';
    el.appendChild(d); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
  }
  function playItemFx(kind, glyph, text) {
    const el = $('fxLayer'); if (!el) return;
    const flash = document.createElement('div'); flash.className = 'fx-flash ' + (kind || 'teal'); el.appendChild(flash);
    const pop = document.createElement('div'); pop.className = 'fx-item-pop'; pop.innerHTML = '<span class="fip-glyph">' + esc(glyph || '✦') + '</span><span class="fip-text">' + esc(text || '') + '</span>'; el.appendChild(pop);
    setTimeout(() => { if (flash.parentNode) flash.parentNode.removeChild(flash); if (pop.parentNode) pop.parentNode.removeChild(pop); }, 1900);
  }
  function playPulseFx(kind, text) {
    const el = $('fxLayer'); if (!el) return;
    const ring = document.createElement('div'); ring.className = 'fx-pulse-ring ' + (kind || ''); el.appendChild(ring);
    const t = document.createElement('div'); t.className = 'fx-float-text'; t.textContent = text || ''; el.appendChild(t);
    setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring); if (t.parentNode) t.parentNode.removeChild(t); }, 1700);
  }
  function stageShake() { try { stage.classList.remove('stage-shake'); void stage.offsetWidth; stage.classList.add('stage-shake'); setTimeout(() => stage.classList.remove('stage-shake'), 440); } catch (e) { __wdbg(e); } }
  function playCine(id, opts) { try { if (window.GameCinematics) return window.GameCinematics.play(id, opts); } catch (e) { console.warn('过场动画播放失败', e); } return false; }
  function playCineOnce(id) { if (!Array.isArray(state.cineSeen)) state.cineSeen = []; if (state.cineSeen.includes(id)) return false; state.cineSeen.push(id); return playCine(id); }
  function syncGrowth() {
    if (!state.progress) state.progress = { levelSeen: 1, attrPoints: 0, skillPoints: 0 };
    const p = state.progress, lv = calcLevel();
    if (!Number.isFinite(p.levelSeen)) p.levelSeen = 1;
    while (p.levelSeen < lv) {
      p.levelSeen++;
      p.attrPoints += 2; p.skillPoints += 1;
      try { if (A.levelUp) A.levelUp(); } catch (e) { __wdbg(e); }
      const L = D.LEVELS.find(x => x.lv === p.levelSeen) || {};
      showToast('升级 Lv.' + p.levelSeen + ' · ' + (L.title || ''), 'gold', '可分配属性点 +2 · 技能点 +1 · ' + (L.unlock || ''));
      playLevelUpFx(p.levelSeen);
      try { saveGame(false); } catch (e) { __wdbg(e); }
    }
    if (p.levelSeen > lv) p.levelSeen = lv;
  }
  function patchesCount() { return world.patchesCount(state); }
  function patchById(id) { return D.PATCHES.find(p => p.id === id); }
  function lightOn() { return !!(state.flashlight && state.battery > 0); }

  // ============================================================
  // 存档 / 元数据
  // ============================================================
  function loadMeta() {
    try {
      const m = JSON.parse(localStorage.getItem(META_KEY) || 'null');
      if (m && Array.isArray(m.endings)) meta.endings = [...new Set(m.endings.filter(id => D.ENDINGS[id] || id === 'slaughter'))];
      if (m && typeof m.avatar === 'string' && D.AVATARS.some(a => a.id === m.avatar)) meta.avatar = m.avatar;
      if (m && typeof m.playerName === 'string') meta.playerName = m.playerName.slice(0, 16);
    } catch (e) { meta.endings = []; }
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { __wdbg(e); } }
  function hasSave() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!(d && d.state && d.state.v === 2); } catch (e) { return false; } }
  function saveGame(show) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, savedAt: Date.now(), state }));
      if (show) showToast('进度已保存', 'teal', '一号公寓 · 浏览器本地存档');
    } catch (e) { if (show) showToast('无法写入本地存档', 'red', '浏览器可能禁用了本地存储'); }
  }
  function loadGame() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!d || !d.state) return false;
      const s = normalizeState(d.state, meta);
      if (!s) return false;
      state = s; return true;
    } catch (e) { return false; }
  }

  // ============================================================
  // 通用界面
  // ============================================================
  function showToast(text, kind, sub) {
    if (!toastsEl) return;
    while (toastsEl.children.length >= 5) toastsEl.removeChild(toastsEl.firstChild);
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'teal');
    el.innerHTML = esc(text) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    toastsEl.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 4200);
  }
  function showBanner(name, sub, kicker) {
    if (!zoneBanner) return;
    const zk = zoneBanner.querySelector('.zb-kicker'), zn = zoneBanner.querySelector('.zb-name'), zs = zoneBanner.querySelector('.zb-sub');
    if (zk) zk.textContent = kicker || '里世界';
    if (zn) zn.textContent = name || '';
    if (zs) zs.textContent = sub || '';
    zoneBanner.classList.remove('show'); void zoneBanner.offsetWidth; zoneBanner.classList.add('show');
    clearTimeout(ui.bannerT);
    ui.bannerT = setTimeout(() => zoneBanner.classList.remove('show'), 3600);
  }
  function showCaughtOverlay(title, sub) {
    if (!caughtOverlay) return;
    $('caughtTitle').textContent = title; $('caughtSub').textContent = sub;
    caughtOverlay.classList.add('show');
    clearTimeout(ui.overlayT);
    ui.overlayT = setTimeout(() => caughtOverlay.classList.remove('show'), 2500);
  }
  function flashFade() { fadeEl.classList.add('instant'); void fadeEl.offsetWidth; fadeEl.classList.remove('instant'); }
  // 第一人称楼梯在每层边界会经“转弯平台”切换到上一层：用一个极短的黑闪遮住物理过渡，读起来像走过转角
  function stairBlink() {
    fadeEl.classList.add('stair', 'active');
    clearTimeout(runtime.stairFadeT);
    runtime.stairFadeT = setTimeout(() => { fadeEl.classList.remove('active'); setTimeout(() => fadeEl.classList.remove('stair'), 150); }, 75);
  }
  function formatTime(sec) { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
  function formatClock(minutes) { const total = ((Math.floor(minutes) % (24 * 60)) + 24 * 60) % (24 * 60); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }

  function locationInfo() {
    if (state.map === 'apartment') {
      const f = D.floorAtY(state.player.y), m = D.FLOOR_META[f];
      return { name: m.name, sub: m.sub, zone: 'inside', floor: f };
    }
    if (state.map === 'indoor') {
      const it = (D.INTERIORS && D.INTERIORS[state.indoorId]) || {};
      return { name: it.title || '表世界 · 室内', sub: it.sub || '推门可回到街区', zone: 'home', floor: 0 };
    }
    return { name: '表世界 · 新沪老城区', sub: '白天的真相，夜里的诡计', zone: 'home', floor: 0 };
  }
  function updateTitleMeta() {
    const count = meta.endings.filter(id => D.ENDINGS[id]).length;
    $('endingCount').textContent = `${count} / 3`;
    const dots = $('endingDots');
    if (dots) dots.innerHTML = D.ENDING_META.map(e => `<i class="${meta.endings.includes(e.id) ? 'on' : ''}"></i>`).join('');
    const cont = $('continueBtn');
    if (cont) { cont.classList.toggle('disabled', !hasSave()); cont.setAttribute('aria-disabled', hasSave() ? 'false' : 'true'); }
    const st = $('slaughterTag'); if (st) st.classList.toggle('on', meta.endings.includes('slaughter'));
  }

  // ============================================================
  // 画布与主循环
  // ============================================================
  let dpr = 1, lastFrame = performance.now(), animTime = 0, dtForRender = 0.016;
  function resizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  window.addEventListener('resize', resizeCanvas);
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now; animTime += dt;
    update(dt, now); draw(animTime);
    requestAnimationFrame(loop);
  }
  function draw(time) {
    const is2DTitle = (ui.screen === 'title' || ui.screen === 'intro') || !use3D;
    if (is2DTitle) {
      if (scene3d) scene3d.classList.add('hidden');
      if (!canvas.classList.contains('hidden')) { /* 2D 标题始终用原“一号公寓”插画与动效 */ }
      canvas.classList.remove('hidden');
      const sx = canvas.width / W, sy = canvas.height / H;
      ctx.setTransform(sx, 0, 0, sy, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (ui.screen === 'title' || ui.screen === 'intro') R.drawTitle(ctx, time);
      else R.drawWorld(ctx, state, runtime, time, dtForRender);
      ctx.restore();
    } else {
      canvas.classList.add('hidden');
      scene3d.classList.remove('hidden');
      runtime.peep = ui.keys.KeyP && ui.screen === 'playing' && !ui.modal && !ui.dialog && night.peephole(state);
      scene3d.classList.toggle('peephole', !!runtime.peep);
      if (window.Game3D) window.Game3D.render(state, runtime, time, dtForRender);
    }
    updatePointerHud();
  }

  // ============================================================
  // 第一人称鼠标环视 / 指针锁定 / 准星与提示
  // ============================================================
  { /* 以下辅助函数在 IIFE 内提升可用：停靠式选择面板不冻结世界，也不抢走全部输入 */ }
  function isDockedModal(m) { return !!m && m.type === 'choice'; }
  function modalBlocksWorld() { return !!ui.modal && !isDockedModal(ui.modal); }
  function requestPointerLock() {
    if (!use3D || pointerLocked || ui.ending || ui.dialog || modalBlocksWorld() || (ui.screen !== 'playing' && ui.screen !== 'dialog')) return;
    try {
      const pr = scene3d.requestPointerLock && scene3d.requestPointerLock();
      if (pr && typeof pr.then === 'function') pr.then(() => { /* 等待 pointerlockchange 确认后清除恢复标记 */ }, () => { runtime.wantResumeLock = false; });
      else setTimeout(() => { if (!pointerLocked) runtime.wantResumeLock = false; }, 700);
    } catch (e) { runtime.wantResumeLock = false; /* 浏览器拒绝锁定时仍可按住左键拖动环视 */ }
  }
  function releasePointerLock() {
    if (pointerLocked && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) { __wdbg(e); } }
  }
  // 对话/选择/手记等界面关闭后，如果进入界面前鼠标处于锁定状态，就自动把锁定接回来，
  // 不再让玩家每段对话后都重新点击一次画面。
  function maybeResumePointerLock() {
    if (!runtime.wantResumeLock) return;
    if (!use3D || pointerLocked || (ui.screen !== 'playing' && ui.screen !== 'dialog') || modalBlocksWorld() || ui.dialog) return;
    requestPointerLock();
  }
  function updatePointerHud() {
    const driveOn = !!(driving && driving.isActive && driving.isActive());
    const taxiOn = !!(phone && phone.isRiding && phone.isRiding());
    const playing = use3D && !driveOn && !taxiOn && (ui.screen === 'playing' || ui.screen === 'dialog') && !modalBlocksWorld();
    if (fpCrosshair) fpCrosshair.classList.toggle('hidden', !(playing && runtime.viewMode !== 'third'));
    if (fpPrompt) {
      let promptLabel = runtime.nearest && runtime.nearest.promptLabel;
      if (phone && phone.pickupPrompt) { const tp = phone.pickupPrompt(); if (tp) promptLabel = tp; }
      const show = playing && promptLabel;
      fpPrompt.classList.toggle('hidden', !show);
      if (show && fpPromptText) fpPromptText.textContent = promptLabel || '';
    }
    // 首次引导大卡片只在玩家还没成功锁定过鼠标时出现；之后对话/界面释放过鼠标，也不会反复弹“点击画面”
    if (fpMouseHint) fpMouseHint.classList.toggle('hidden', !(playing && !pointerLocked && !runtime.lockHintDone));
  }
  function applyMouseLook(dx, dy, kx, ky) {
    if ((ui.screen !== 'playing' && ui.screen !== 'dialog') || modalBlocksWorld() || !use3D) return;
    if (driving && driving.isActive && driving.isActive()) return;
    if (phone && phone.isRiding && phone.isRiding()) return;
    const p = state.player;
    const s = lookSens;
    p.yaw = (Number(p.yaw) || 0) - (Number(dx) || 0) * (kx || .0022) * s;
    const pitchLim = runtime.viewMode === 'third' ? [-0.98, 0.62] : [-1.15, 1.15];
    p.pitch = clamp((Number(p.pitch) || 0) - (Number(dy) || 0) * (ky || .0020) * s, pitchLim[0], pitchLim[1]);
    p.dirX = -Math.sin(p.yaw); p.dirY = -Math.cos(p.yaw);
  }
  document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === scene3d; if (pointerLocked) { dragLook = null; runtime.wantResumeLock = false; runtime.lockHintDone = true; } updatePointerHud(); });
  document.addEventListener('pointerlockerror', () => { pointerLocked = false; runtime.wantResumeLock = false; updatePointerHud(); });
  document.addEventListener('mousedown', e => {
    if (use3D && pointerLocked && ui.screen === 'playing' && !ui.modal && !ui.dialog && !runtime.dying) {
      if (e.button === 0) { if (combat) combat.input('light'); e.preventDefault(); return; }
      if (e.button === 2) { if (combat) combat.input('heavy'); return; }
      if (e.button === 1 || e.button === 3 || e.button === 4) { if (combat) combat.blockDown(); return; }
    }
    if (!use3D || pointerLocked || (ui.screen !== 'playing' && ui.screen !== 'dialog') || modalBlocksWorld()) return;
    if (e.target === scene3d) dragLook = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener('mouseup', e => {
    if (e && (e.button === 1 || e.button === 3 || e.button === 4) && combat) combat.blockUp();
    dragLook = null;
  });
  document.addEventListener('contextmenu', e => { if (use3D && (e.target === scene3d || e.target === canvas) && (ui.screen === 'playing' || ui.screen === 'dialog')) e.preventDefault(); });
  document.addEventListener('mousemove', e => {
    if (!use3D || (ui.screen !== 'playing' && ui.screen !== 'dialog') || modalBlocksWorld()) return;
    if (pointerLocked) { applyMouseLook(e.movementX || 0, e.movementY || 0, 0.0022, 0.0020); return; }
    // 指针锁定不可用时的回退：在 3D 画面上按住左键拖动，也能环视
    if (dragLook) {
      const dx = e.clientX - dragLook.x, dy = e.clientY - dragLook.y;
      if (Math.abs(dx) + Math.abs(dy) > 0) { dragLook.x = e.clientX; dragLook.y = e.clientY; applyMouseLook(dx, dy, 0.0036, 0.0030); }
    }
  });
  function update(dt, now) {
    dtForRender = dt;
    const time = now / 1000;
    // 危险事件计时（即使面板被收起/对话打开也要继续走）
    if (ui.screen === 'playing' || ui.screen === 'dialog' || ui.screen === 'ending') { try { updateDangerEvents(dt, now); } catch (e) { console.warn('危险事件更新出错', e); } }
    if (ui.modal) {
      if (ui.modal.type === 'driving') { if (driving) driving.update(dt); return; }
      if (ui.modal.type === 'mirror') { updateMirror(dt); return; }
      if (isDockedModal(ui.modal)) { if (ui.screen === 'dialog') updateDialog(dt); if (ui.screen === 'playing' || ui.screen === 'dialog') updatePlaying(dt, time); return; }
      return;
    }
    if (ui.screen === 'dialog') { updateDialog(dt); updatePlaying(dt, time); return; }
    if (ui.screen !== 'playing') return;
    updatePlaying(dt, time);
  }
  function clearKeys() { ui.keys = {}; }

  // ============================================================
  // 移动、碰撞与镜头
  // ============================================================
  function gateOpen(g) { return world.gateOpen(g, state); }
  function collidesAt(x, y, r, mapId) { return world.collidesAt(x, y, r, mapId, state); }
  function pointBlocked(x, y, mapId) { return world.pointBlocked(x, y, mapId, state); }
  function hasLOS(x1, y1, x2, y2, mapId) { return world.hasLOS(x1, y1, x2, y2, mapId, state); }
  // 第三人称相机：围绕角色后上方，水平方向沿后退射线做 2D 碰撞避障，垂直方向限制在楼板与天花板之间
  function computeThirdPersonCamera(dt, immediate) {
    const p = state.player, map = state.map, G3 = window.Game3D;
    if (!G3 || !p) { runtime.cam3p = null; return null; }
    const feet = G3.worldPos(map, p.x, p.y, 0);
    const yaw = Number(p.yaw) || 0;
    const pitch = clamp(Number(p.pitch) || 0, -0.98, 0.62);
    const armLen = (map === 'apartment' || map === 'indoor') ? 2.55 : 3.15;          // 期望镜头臂长（米）
    const targetH = 1.13;                                      // 看向角色上身/头部高度
    const tx = feet.x, ty = feet.y + targetH, tz = feet.z;
    const scale = (map === 'apartment' || map === 'indoor') ? 0.025 : 0.04;          // 世界像素 → 米
    const cp = Math.cos(pitch);
    const desiredH = Math.max(0.55, armLen * cp);              // 水平后退距离（米）
    const backX = Math.sin(yaw), backZ = Math.cos(yaw);        // 角色朝向 (yaw) 的反方向
    const maxPx = desiredH / scale, stepPx = 2, radPx = 6;
    let allowPx = 0;
    for (let d = 4; d <= maxPx; d += stepPx) {
      const cx = p.x + backX * d, cy = p.y + backZ * d;
      if (collidesAt(cx, cy, radPx, map)) break;
      allowPx = d;
    }
    // 关键：镜头臂不得被“最小距离”强行撑进墙里——允许距离小于 0.34m 时就让相机贴近角色（自模型会自动隐藏）
    let horiz = allowPx > 0 ? Math.min(desiredH, Math.max(0.05, allowPx * scale)) : 0.03;
    const prev = runtime.cam3p;
    if (prev && prev.avatarMap === map && !immediate) {
      if (horiz > prev.dist) horiz = prev.dist + (horiz - prev.dist) * (1 - Math.exp(-9 * (dt || 0.016)));
      // 被墙挡近时立刻缩短，避免镜头穿墙
    }
    let camY = ty + 0.34 - Math.sin(pitch) * armLen;
    const indoor = map === 'indoor';
    const minY = feet.y + (map === 'apartment' ? 0.28 : indoor ? 0.25 : 0.35);
    const maxY = feet.y + (map === 'apartment' ? 2.68 : indoor ? 2.86 : 3.8);
    camY = clamp(camY, minY, maxY);
    runtime.cam3p = {
      x: feet.x + backX * horiz, y: camY, z: feet.z + backZ * horiz,
      tx: tx, ty: ty, tz: tz, dist: horiz, desired: desiredH, armLen: armLen, pitch: pitch,
      px: p.x + backX * (horiz / scale), py: p.y + backZ * (horiz / scale), avatarMap: map
    };
    return runtime.cam3p;
  }
  function updateCamera(dt, immediate) {
    const m = D.MAPS[state.map], p = state.player;
    let tx, ty;
    if (state.map === 'apartment') { tx = clamp(p.x - W / 2, 0, m.w - W); ty = clamp(p.y - H / 2, -120, m.h - H); }
    else { tx = clamp(p.x - W / 2, 0, Math.max(0, m.w - W)); ty = clamp(p.y - H / 2, 0, Math.max(0, m.h - H)); }
    if (immediate) { runtime.cam.x = tx; runtime.cam.y = ty; }
    else { const k = 1 - Math.exp(-7 * dt); runtime.cam.x += (tx - runtime.cam.x) * k; runtime.cam.y += (ty - runtime.cam.y) * k; }
    if (runtime.viewMode === 'third') computeThirdPersonCamera(dt, immediate); else runtime.cam3p = null;
  }
  function isSprinting() { return !!(ui.keys.ShiftLeft || ui.keys.ShiftRight) && !state.crouch; }

  // ============================================================
  // 无面鬼（楼梯间追逐）
  // ============================================================
  const night = window.GameNight.create({ runtime, ui, toast: showToast, save: saveGame, audio: A, syncWatchers });
  // ============================================================
  // 融合版：经营 / 时间 / 近战 / 驾驶（均由经典脚本全局对象提供）
  // ============================================================
  const MANAGEMENT_PANELS = ['career', 'estate', 'vehicle', 'shop-store', 'research', 'archive', 'bestiary'];
  function canOpenManagementPanel(type) {
    if (!MANAGEMENT_PANELS.includes(type)) return true;
    if (!state || state.map !== 'indoor' || !state.indoorId) return false;
    const I = (D.INTERIORS || {})[state.indoorId];
    return !!(I && (I.hotspots || []).some(h => h.panel === type));
  }
  const fusionHost = {
    getState: () => state, getRuntime: () => runtime, getUi: () => ui,
    is3D: () => use3D, getRealDynamics: () => (window.Game3D && window.Game3D.getRealDynamics ? window.Game3D.getRealDynamics() : null),
    releasePointerLock, updateCamera, dismissDialog,
    toast: showToast, audio: A, save: saveGame, updateHUD, renderModal, closeModal, openModal, modalHead,
    getObjective, patchesCount, teleport,
    goToBuilding(buildingId, roomName) {
      if (!buildingId) return;
      if (ui.dialog) { try { dismissDialog(); } catch (e) { __wdbg(e); } }
      if (ui.modal) closeModal(true);
      if (state.map === 'apartment') { showToast('先回到表世界', 'amber', '里世界没有经营场所，请从 1044 头盔返回现实。'); return; }
      enterIndoor(buildingId);
      showToast('已到达 · ' + (roomName || '房屋室内'), 'teal', '走到柜台、展车、摄影机、终端或档案架旁按 E 打开对应业务。');
    },
    damageSanity, healSanity, maxSanity, effectiveAttr, skillLevel, buffActive, lightOn, collidesAt, hasLOS, stageShake,
    playItemFx, playPulseFx,
    hitFx(kind, text, crit) {
      if (kind === 'hurt') {
        playPulseFx('red', text);
        const vh = $('vitalHud'); if (vh) { vh.classList.remove('hit'); void vh.offsetWidth; vh.classList.add('hit'); setTimeout(() => vh.classList.remove('hit'), 420); }
        return;
      }
      playPulseFx(crit || kind === 'break' || kind === 'heavy' ? 'gold' : 'teal', text);
      if (crit || kind === 'break' || kind === 'heavy') stageShake();
    },
    startDriving() {
      if (!driving) { showToast('驾驶模块未加载', 'red'); return; }
      if (state.map === 'indoor') {
        if (ui.dialog) { try { dismissDialog(); } catch (e) { __wdbg(e); } }
        state.map = 'realworld'; state.indoorId = null; state.indoorReturn = null;
        if (window.Game3D && window.Game3D.enterIndoor) window.Game3D.enterIndoor('');
        runtime.invulnT = 1.2; clearKeys(); A.setZone('home');
      }
      return driving.start();
    },
    stopDriving() { if (driving) return driving.tryExit(); closeModal(true); },
    onTvWraithSlain(tw, res) {
      if (runtime.tvRitual) runtime.tvRitual.active = false;
      runtime.tvRitual = null; runtime.tvGhost = null; runtime.myTvSeated = false; runtime.tvWraith = null; runtime.dangerDirty = true; clearKeys();
      state.flags.tv_force_slain = true;
      if (!state.flags.tv_done) {
        state.flags.tv_done = true; state.flags.ring = true; state.flags.key = true; state.flags.human_pupa = true;
        state.inventory.pupa = (state.inventory.pupa || 0) + 1; if (!state.equipped.ring) state.equipped.ring = 'ring'; state.currency += 2;
      }
      if (window.GameFusionRules) window.GameFusionRules.syncStoryRewards(state);
      showToast('44 台 · 仪式被强行终止', 'gold', 'TV 怨灵被你击杀。跳过第二阶段，照常获得戒指、钥匙、小号人蛹与香火。');
      updateDangerPanel(); saveGame(false); updateHUD(true);
    },
    onNoLookBreak(res) {
      runtime.noLook = null; runtime.dangerDirty = true;
      if (ui.modal && ui.modal.type === 'choice') closeModal(true);
      if (ui.collapsed) ui.collapsed = null;
      updateDangerPanel(); updateHUD(true);
    },
    showSlaughterEnding(res) {
      setTimeout(() => {
        if ((ui.screen !== 'playing' && ui.screen !== 'dialog') || runtime.dying) return;
        if (ui.modal) closeModal(true);
        if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; ui.screen = 'playing'; }
        showEnding('slaughter');
      }, 420);
    }
  };
  fusion = window.GameFusion ? window.GameFusion.create(fusionHost) : null;
  combat = window.GameCombat ? window.GameCombat.create(fusionHost) : null;
  driving = window.GameDriving ? window.GameDriving.create(fusionHost) : null;
  phone = window.GamePhone ? window.GamePhone.create(fusionHost) : null;
  function watcherActive(def) {
    if (def.requiresFlag && !state.flags[def.requiresFlag]) return false;
    if (def.disableFlag && state.flags[def.disableFlag]) return false;
    return true;
  }
  function createWatchers(mapId) {
    return (D.WATCHERS[mapId] || []).filter(watcherActive).map(d => {
      const sp = d.path[d.startIdx || 0];
      return { id: d.id, kind: d.kind, path: d.path.map(p => p.slice()), target: ((d.startIdx || 0) + 1) % d.path.length, speed: d.speed, radius: d.radius, x: sp[0], y: sp[1], state: 'patrol', alertT: 0, anim: 0 };
    });
  }
  function syncWatchers() {
    if (state.map !== 'apartment') { if (runtime.watchers.length) { runtime.watchers = []; setChaseState(false); } return; }
    const defs = D.WATCHERS.apartment.filter(watcherActive);
    if (!defs.length && state.night.floor) defs.push(window.GameNight.patrol(state.night.floor));
    const keep = [];
    for (const d of defs) {
      const ex = runtime.watchers.find(w => w.id === d.id);
      if (ex) keep.push(ex);
      else { const sp = d.path[d.startIdx || 0]; keep.push({ id: d.id, kind: d.kind, path: d.path.map(p => p.slice()), target: ((d.startIdx || 0) + 1) % d.path.length, speed: d.speed, radius: d.radius, x: sp[0], y: sp[1], state: 'patrol', alertT: 0, anim: 0 }); }
    }
    if (keep.length !== runtime.watchers.length || keep.some((w, i) => w !== runtime.watchers[i])) runtime.watchers = keep;
    if (!defs.length && runtime.chase) setChaseState(false);
  }
  function resetWatchers(mapId) { runtime.watchers = createWatchers(mapId); }
  function setChaseState(chasing) {
    if (runtime.chase === chasing) return;
    runtime.chase = chasing;
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !chasing);
    A.setTension(chasing);
  }
  function chaseDrainMul() {
    let m = 1; const ml = skillLevel('mirror'); if (ml > 0) m *= Math.max(0.5, 1 - (0.08 + 0.05 * (ml - 1)));
    m *= Math.max(0.5, 1 - Math.max(0, effectiveAttr('body') - 4) * 0.02);
    return m;
  }
  function childZoneMul() {
    const ck = skillLevel('childking'); if (ck <= 0) return 1;
    const y = state.player.y;
    if ((y >= 1200 && y <= 1600) || (y >= 4180 && y <= 4600)) return Math.max(0.65, 0.75 - 0.05 * (ck - 1));
    return 1;
  }
  function updateWatchers(dt, time) {
    if (state.map !== 'apartment') return;
    // 危险临场事件期间：普通追逐 AI 让位于事件导演（躲藏时守在门外 / 看电视时不得干扰 / 不要回头时不能逃跑）
    if (runtime.hideEvent && runtime.hideEvent.active) {
      const h = runtime.hideEvent;
      for (const w of runtime.watchers) { w.state = 'patrol'; w.lured = false; w.x = h.door.x; w.y = h.door.y; }
      setChaseState(false); return;
    }
    if (runtime.tvRitual && runtime.tvRitual.active) { setChaseState(false); return; }
    if (runtime.noLook && runtime.noLook.active) { for (const w of runtime.watchers) w.state = 'patrol'; setChaseState(false); return; }
    if (runtime.dying) { setChaseState(false); return; }
    let anyChase = false; const p = state.player; const now = Date.now();
    const decoy = runtime.decoy && runtime.decoy.until > now ? runtime.decoy : null; if (!decoy) runtime.decoy = null;
    const stunned = !!(runtime.stunUntil && runtime.stunUntil > now);
    const hideLv = skillLevel('hide');
    const touchActive = buffActive('touch');
    const actingBuff = buffActive('acting') ? runtime.buffs.acting : null;
    for (const w of runtime.watchers) {
      const dx = p.x - w.x, dy = p.y - w.y, dist = Math.hypot(dx, dy);
      const los = dist < 1 ? true : hasLOS(w.x, w.y, p.x, p.y, 'apartment');
      let eff = w.radius;
      if (state.crouch) eff *= hideLv > 0 ? (0.40 - 0.06 * (hideLv - 1)) : 0.62; // 捉迷藏：蹲行更难被发现，随技能等级继续下降
      if (!lightOn()) eff *= 0.75;
      eff *= childZoneMul(); // 孩子王：在 1034 / 1084 更受孩子们照顾
      if (actingBuff) eff *= actingBuff.mult || 0.75; // 入戏：收住气息
      if (touchActive) eff = 0; // 触摸灵魂：鬼魂一时看不见你
      if (decoy) eff *= 0.45; // 以蛹为饵：血腥味盖过了你
      if (night.hidden) eff = night.holding ? 0 : 54;
      if (runtime.invulnT > 0 || touchActive) eff = 0;
      let speed = w.speed * 0.52;
      if (w.state === 'chase') {
        speed = w.speed * 1.38;
        if (!stunned && (!los || dist > eff * 1.9)) window.GameNight.investigate(w, w.lastSeen || w);
      } else if (!stunned && !decoy && !touchActive && dist < eff && los) {
        w.state = 'chase'; try { A.stinger(); } catch (e) { __wdbg(e); }
        showToast('身后传来了湿漉漉的脚步声', 'red', '它跟着你。关掉手电、蹲下潜行，离开它的视线。');
      }
      if (w.state === 'chase') {
        w.lastSeen = { x: p.x, y: p.y };
        if (night.hidden) night.reset();
      }
      w.alertT = Math.max(0, (w.alertT || 0) - dt);
      let vx = 0, vy = 0;
      if (decoy) {
        // 小号人蛹：无面鬼放弃追击，朝诱饵移动并围着它打转
        w.state = 'patrol'; w.lured = true;
        const ddx = decoy.x - w.x, ddy = decoy.y - w.y, dd = Math.hypot(ddx, ddy);
        if (dd > 16) { vx = ddx / dd * w.speed * 0.92; vy = ddy / dd * w.speed * 0.92; }
        else { vx = Math.cos(time * 2.2 + w.x) * 9; vy = Math.sin(time * 2.2 + w.y) * 9; }
      } else {
        w.lured = false;
        if (w.state === 'chase' && !stunned) {
          if (dist > 1) { vx = dx / dist * speed; vy = dy / dist * speed; }
        } else if (!stunned) {
          [vx, vy] = window.GameNight.steer(w, dt, state);
        }
      }
      const nx = w.x + vx * dt, ny = w.y + vy * dt;
      if (!collidesAt(nx, w.y, 11, 'apartment')) w.x = nx;
      if (!collidesAt(w.x, ny, 11, 'apartment')) w.y = ny;
      if (w.state === 'chase' && !stunned && !decoy) {
        anyChase = true;
        state.sanity = Math.max(0, state.sanity - dt * 3.0 * chaseDrainMul());
        runtime.heartbeatT -= dt;
        if (runtime.heartbeatT <= 0) { try { A.heartbeat(1); } catch (e) { __wdbg(e); } runtime.heartbeatT = 0.5; }
        if (dist < 27 && runtime.invulnT <= 0) { triggerCaught(); return; }
      }
      w.anim += dt;
    }
    if (anyChase && runtime.watchers[0]?.kind !== 'roamer') runtime.lastChaseAt = Date.now();
    setChaseState(anyChase);
  }
  function tryButcherParry() {
    const bl = skillLevel('butcher'); if (bl <= 0) return false;
    const now = Date.now();
    if ((runtime.parryReadyAt || 0) > now) return false;
    const chance = 35 + 10 * (bl - 1);
    if (Math.random() * 100 >= chance) return false;
    const stunMs = 7000 + (bl - 1) * 1500;
    runtime.parryReadyAt = now + 30000; runtime.stunUntil = now + stunMs; runtime.invulnT = 2.2;
    try { A.ui('power'); } catch (e) { __wdbg(e); }
    playItemFx('red', '屠', '午夜屠夫 · 反震');
    showToast('午夜屠夫 · 反震', 'gold', '无面鬼被你震退，眩晕 ' + Math.round(stunMs / 1000) + ' 秒。本次不扣精神。');
    return true;
  }
  function triggerCaught() {
    if (runtime.invulnT > 0) return;
    if (tryButcherParry()) return;
    state.stats.caught++;
    try { A.caught(); } catch (e) { __wdbg(e); }
    const dmg = Math.max(1, Math.round(16 * damageMul('ghost', 16)));
    state.sanity = clamp(state.sanity - dmg, 0, maxSanity());
    if (state.sanity <= 0) state.sanity = Math.min(maxSanity(), 48 + 2 * calcLevel());
    showCaughtOverlay('它在楼道里追上了你', '你在1044的旧床上惊醒。戒指冻得发疼——下次，关掉手电、蹲下，绕开它。');
    stageShake();
    respawnToHome();
  }
  function triggerCollapse() {
    state.stats.collapses++;
    runtime.tvRitual = null; runtime.tvGhost = null; runtime.hideEvent = null; runtime.noLook = null; runtime.eventGhost = null;
    const inApt = state.map === 'apartment';
    state.sanity = Math.min(maxSanity(), 48 + 2 * calcLevel()); // 回魂：等级越高，醒来时保留的精神越多（Lv.1 = 50）
    try { A.collapse(); } catch (e) { __wdbg(e); }
    showCaughtOverlay('你忘了自己是怎么回到这里的', '精神阈值耗尽。你在1044的旧床上醒来，手心全是掐痕。');
    stageShake();
    if (inApt) {
      if (fusion) fusion.onDeath(state, runtime, { collapse: true });
      respawnToHome();
    }
    else { state.sanity = Math.min(maxSanity(), 55); updateHUD(true); saveGame(false); }
  }
  function respawnToHome() {
    if (combat) combat.reset();
    night.reset();
    state.map = 'apartment'; state.player.x = D.APT_SPAWN.x; state.player.y = D.APT_SPAWN.y; state.player.moving = false; state.player.yaw = 0; state.player.pitch = 0; state.player.dirX = 0; state.player.dirY = -1;
    runtime.invulnT = 3.6; runtime.chase = false; runtime.stairFloor = null; runtime.decoy = null; runtime.regenT = 0; if (chaseAlert) chaseAlert.classList.add('hidden'); try { A.setTension(false); } catch (e) { __wdbg(e); } 
    resetWatchers('apartment'); updateCamera(0, true); updateHUD(true); saveGame(false);
  }

  // ============================================================
  // 危险临场系统：实时规则事件（自由移动 / 可主动退出 / 违规即死）
  // 看电视仪式（单人/双人）、被追后躲进房间（开门即死）、不要回头（转身即死）
  // ============================================================
  const TV_SEATS = [{ x: 248, y: 3742 }, { x: 330, y: 3742 }];
  const TV_VIEW = { x: 195, y: 3714 };
  function normAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function yawToPoint(from, to) { return Math.atan2(-(to.x - from.x), -(to.y - from.y)); }
  function roomInfoAt(px, py) {
    if (state.map !== 'apartment') return { kind: 'none' };
    const f = D.floorAtY(py), t = D.floorTop(f), ly = py - t;
    if (px >= 1120) return { kind: 'stairs', f, ly };
    if (px < 590 && ly < 390) return { kind: 'room', side: 'left', f, ly, label: D.FLOOR_META[f] ? D.FLOOR_META[f].left : '房间', door: { x: 330, y: t + 432 } };
    if (px >= 690 && px < 1100 && ly < 390) return { kind: 'room', side: 'right', f, ly, label: D.FLOOR_META[f] ? D.FLOOR_META[f].right : '房间', door: { x: 900, y: t + 432 } };
    return { kind: 'corridor', f, ly };
  }
  function tvSeatCheck(seatIdx) {
    const seat = TV_SEATS[seatIdx] || TV_SEATS[0], p = state.player;
    const dist = Math.hypot(p.x - seat.x, p.y - seat.y);
    const inSeat = dist <= 56;
    const targetYaw = yawToPoint(seat, TV_VIEW);
    const looking = Math.abs(normAngle((Number(p.yaw) || 0) - targetYaw)) <= 0.95;
    return { seated: inSeat && looking, inSeat, looking, dist, seat, targetYaw };
  }
  function seatPlayerForTv(seatIdx) {
    const st = TV_SEATS[seatIdx] || TV_SEATS[0], p = state.player;
    p.x = st.x; p.y = st.y; p.yaw = yawToPoint(st, TV_VIEW); p.pitch = 0; p.dirX = -Math.sin(p.yaw); p.dirY = -Math.cos(p.yaw); p.moving = false; state.crouch = false; clearKeys(); updateCamera(0, true);
  }
  // 开始看电视仪式：选择之后默认自动入座并开始观看；WASD 仍可随时起身离开，但那会激怒电视里的东西
  function startTvRitualLocal(opts) {
    opts = opts || {};
    if (state.flags.tv_done || runtime.dying) return false;
    if (runtime.tvRitual && runtime.tvRitual.active) return false;
    const mode = opts.mode === 'coop' ? 'coop' : 'single';
    const seat = mode === 'coop' ? (Number(opts.seat) ? 1 : 0) : 0;
    const duration = Number(opts.duration) > 2000 ? Number(opts.duration) : (mode === 'coop' ? 20000 : 16000);
    if (ui.modal && isDockedModal(ui.modal)) closeModal(true);
    discardCollapsed();
    seatPlayerForTv(seat);
    runtime.tvRitual = { active: true, mode, seat, startedAt: Date.now(), duration, outT: 0, progress: 0, rioting: false, riot: null, chainPeer: false, completed: false, lastWarn: 0, peerJoined: mode === 'single' ? true : opts.peerReady !== false, peerSeat: mode === 'coop' ? 1 - seat : -1 };
    runtime.tvGhost = { visible: true, x: TV_VIEW.x, y: TV_VIEW.y, scale: 0.25, rage: 0 };
    runtime.hideEvent = null; runtime.noLook = null; runtime.lastChaseAt = 0;
    try { A.startAmbient(); A.ui('open'); } catch (e) { __wdbg(e); }
    showToast(mode === 'coop' ? '双人观看 · 44 台' : '44 台 · 阴间小剧场', 'gold', mode === 'coop'
      ? '两个人都坐好了。保持坐在各自的沙发座位上、面向电视看完 ' + Math.round(duration / 1000) + ' 秒。一人离开或分神，诡异就会暴动——还会波及坐得不够远的队友。'
      : '你已自动坐到沙发上。看完 ' + Math.round(duration / 1000) + ' 秒即可——期间 WASD 可自由移动，但离开座位或移开视线超过 1.9 秒，电视里的东西会爬出来。');
    runtime.dangerDirty = true; updateDangerPanel();
    return true;
  }
  function tvStage1Chosen() {
    if (window.GameMP && window.GameMP.isOnline && window.GameMP.isOnline()) {
      closeModal(true);
      if (window.GameMP.inviteTvRitual) return window.GameMP.inviteTvRitual();
      showToast('需要两人一起观看', 'red', '联机模式下请等队友一起坐到沙发上。');
      return false;
    }
    closeModal(true);
    return startTvRitualLocal({ mode: 'single', seat: 0, duration: 16000 });
  }
  function triggerTvRiot(reason) {
    const r = runtime.tvRitual; if (!r || !r.active || r.rioting || runtime.dying) return;
    r.rioting = true; r.riot = { startedAt: Date.now(), reason: reason || '离开座位', lastSting: 0 };
    r.chainPeer = !!(r.mode === 'coop' && runtime.coopPeer && runtime.coopPeer.map === state.map && (Math.hypot(runtime.coopPeer.x - state.player.x, runtime.coopPeer.y - state.player.y) < 140 || runtime.coopPeer.tvSeated === false));
    if (runtime.tvGhost) { runtime.tvGhost.rage = 1; runtime.tvGhost.x = TV_VIEW.x; runtime.tvGhost.y = TV_VIEW.y; runtime.tvGhost.scale = 0.9; }
    try { A.stinger(); } catch (e) { __wdbg(e); }
    stageShake();
    showToast('诡异暴动 · 电视机里的东西爬出来了', 'red', '它正在变大、变快！快坐回沙发/逃远——被抓到会被拖回屏幕里。' + (r.chainPeer ? ' 队友离你太近，也可能被波及。' : ''));
    try { if (window.GameMP && window.GameMP.notifyTvViolation) window.GameMP.notifyTvViolation({ reason: r.riot.reason, chain: r.chainPeer }); } catch (e) { __wdbg(e); }
    runtime.dangerDirty = true; updateDangerPanel();
  }
  function cancelTvRitual(msg) {
    if (runtime.tvRitual) runtime.tvRitual.active = false;
    runtime.tvRitual = null; runtime.tvGhost = null; runtime.myTvSeated = false; clearKeys(); runtime.dangerDirty = true; updateDangerPanel();
    if (msg) showToast(msg, 'amber', '需要两个人都坐到沙发上，才能看这盘 44 台的录像。');
  }
  function completeTvRitual() {
    const r = runtime.tvRitual; if (!r || !r.active) return;
    r.active = false; r.completed = true;
    state.stats.tvRituals = (state.stats.tvRituals || 0) + 1;
    runtime.tvRitual = null; runtime.tvGhost = null; runtime.myTvSeated = false; clearKeys();
    try { A.ui('good'); } catch (e) { __wdbg(e); }
    showToast('44 台 · 你看完了', 'gold', r.mode === 'coop' ? '两个人都没有离开。电视里的手像潮水一样退回了屏幕深处。' : '屏幕里的手像潮水一样退回了最深处卧室。');
    try { if (window.GameMP && window.GameMP.onLocalTvComplete) window.GameMP.onLocalTvComplete(); } catch (e) { __wdbg(e); }
    runtime.dangerDirty = true; updateDangerPanel();
    setTimeout(() => { if (!state.flags.tv_done && ui.screen === 'playing') openTVScene2(); }, 420);
  }
  function updateTvRitual(dt, now) {
    const r = runtime.tvRitual; if (!r || !r.active) return;
    const ms = Date.now(), elapsed = (ms - r.startedAt) / 1000;
    if (!runtime.tvGhost) runtime.tvGhost = { visible: true, x: TV_VIEW.x, y: TV_VIEW.y, scale: 0.3, rage: 0 };
    const g = runtime.tvGhost; g.visible = true;
    runtime.myTvSeated = !r.rioting && tvSeatCheck(r.seat).seated; // 供联机把「我是否坐好」同步给队友
    const p = state.player;
    if (r.rioting) {
      const t = (ms - r.riot.startedAt) / 1000;
      const dx = p.x - g.x, dy = p.y - g.y, dist = Math.hypot(dx, dy) || 1;
      const spd = 135 + Math.min(1, t / 2.6) * 240; // 越来越快：0→2.6 秒内从 135 涨到 375 px/s
      const step = Math.min(spd * dt, dist);
      if (dist > 4) { const nx = g.x + dx / dist * step, ny = g.y + dy / dist * step; if (!collidesAt(nx, g.y, 11, 'apartment')) g.x = nx; if (!collidesAt(g.x, ny, 11, 'apartment')) g.y = ny; }
      g.scale = Math.min(2.25, 0.92 + t * 0.55); g.rage = Math.min(1, 0.45 + t * 0.35); // 体型急剧变大
      // 双人连坐：逃跑的玩家靠近队友时，会在“特定时候”把队友也波及进去
      if (r.mode === 'coop' && !r.chainPeer && runtime.coopPeer && runtime.coopPeer.map === state.map && Math.hypot(runtime.coopPeer.x - p.x, runtime.coopPeer.y - p.y) < 135) {
        r.chainPeer = true; showToast('怨灵盯上了你的队友', 'red', '你离队友太近了——诡异的气息已经卷到了他/她身上。');
      }
      if (dist < 30 || t > 6.4) { triggerBrutalDeath('tv', { chainPeer: r.chainPeer }); return; }
      if (t - (r.riot.lastSting || 0) > 0.75) { r.riot.lastSting = t; try { A.stinger(); } catch (e) { __wdbg(e); } showToast('它变大了！', 'red', '现在速度 ' + Math.round(spd) + ' px/s，体型 ×' + g.scale.toFixed(2) + '。跑回沙发或远离它！'); stageShake(); }
    } else {
      const rise = Math.min(1, elapsed / (r.duration / 1000) * 1.12);
      g.rage = 0; g.scale = 0.26 + rise * 0.62 + Math.sin(elapsed * 9) * 0.035; // 看电视时它就在屏幕前蠕动、缓慢成形
      g.x = TV_VIEW.x + Math.sin(elapsed * 2.3) * 14; g.y = TV_VIEW.y - rise * 10 + Math.cos(elapsed * 3.1) * 8;
      const c = tvSeatCheck(r.seat);
      const grace = r.mode === 'coop' ? 1.6 : 1.9;
      if (!c.seated) {
        r.outT += dt;
        if (r.outT > 0.28 && elapsed - (r.lastWarn || 0) > 0.9) {
          r.lastWarn = elapsed; try { A.ui('deny'); } catch (e) { __wdbg(e); }
          showToast(c.inSeat ? '别移开视线！' : '快回到沙发座位！', 'red', (c.inSeat ? '你的视线离开了电视。' : '你离开了座位。') + ' 还有 ' + Math.max(0, grace - r.outT).toFixed(1) + ' 秒，它就会爬出来！');
        }
        if (r.outT > grace) { triggerTvRiot(c.inSeat ? '移开视线' : '离开座位'); return; }
      } else r.outT = Math.max(0, r.outT - dt * 2.2);
      // 双人：必须两个人都坐在自己的座位上、都看着电视，计时才推进
      let peerOk = true;
      if (r.mode === 'coop') {
        peerOk = !!(r.peerJoined && runtime.coopPeer && runtime.coopPeer.map === 'apartment' && runtime.coopPeer.tvSeated !== false);
        if (c.seated && (!runtime.coopPeer || runtime.coopPeer.tvSeated === false)) {
          // 队友没坐好：原地等待（不算自己违规），并给出提示；久等可取消
          if (elapsed - (r.lastWarn || 0) > 2.6) { r.lastWarn = elapsed; showToast('等待队友坐好', 'amber', '两个人必须都坐在沙发上、看着 44 台，仪式才能继续。'); }
          r.waitPeerT = (r.waitPeerT || 0) + dt;
          if (r.waitPeerT > 25) { cancelTvRitual('队友迟迟没有坐下，44 台的信号断了'); return; }
        } else r.waitPeerT = 0;
      }
      if (peerOk) r.progress = (r.progress || 0) + dt;
      if ((r.progress || 0) >= r.duration / 1000) { completeTvRitual(); return; }
    }
  }
  function startHideEvent(room) {
    if (runtime.hideEvent || runtime.tvRitual || runtime.dying || (runtime.noLook && runtime.noLook.active)) return;
    const now = Date.now();
    runtime.hideEvent = { active: true, startedAt: now, safeAt: now + 12000, room: { f: room.f, side: room.side, label: room.label }, door: { x: room.door.x, y: room.door.y }, poundT: 0 };
    const w = runtime.watchers[0];
    if (w) { w.x = room.door.x; w.y = room.door.y; w.state = 'patrol'; w.lured = false; }
    runtime.lastChaseAt = 0; runtime.dangerDirty = true;
    try { A.heartbeat(1); A.stinger(); } catch (e) { __wdbg(e); }
    showToast('它就在门外！', 'red', '你被迫躲进了「' + room.label + '」。不要出声、不要开门，坚持 12 秒等它离开。（按 E / 点面板 / 直接走出房门 = 开门出去）');
    updateDangerPanel();
  }
  function openDoorDeath(reason) {
    if (runtime.dying) return;
    const h = runtime.hideEvent;
    if (h) {
      h.active = false;
      runtime.eventGhost = { kind: 'faceless', x: h.door.x, y: h.door.y, scale: 1.12, rage: 1, visible: true };
      runtime.eventGhostUntil = Date.now() + 9000;
      const w = runtime.watchers[0]; if (w) { w.x = h.door.x; w.y = h.door.y; w.state = 'chase'; }
    }
    triggerBrutalDeath('hide', { reason: reason || '你打开了房门' });
  }
  function triggerBrutalDeath(cause, opts) {
    if (runtime.dying) return false;
    opts = opts || {}; const now = Date.now();
    runtime.dying = { cause: cause || 'hide', startedAt: now, opts, resolved: false, filmStarted: false, sawFilm: false };
    clearKeys(); setChaseState(false); try { A.setTension(false); } catch (e) { __wdbg(e); }
    try { A.stinger(); } catch (e) { __wdbg(e); }
    stageShake();
    if (runtime.tvRitual) {
      runtime.tvRitual.rioting = true;
      if (!runtime.tvRitual.riot) runtime.tvRitual.riot = { startedAt: Date.now(), reason: '被队友的违规波及', lastSting: 0, remote: true };
      if (runtime.tvGhost) { runtime.tvGhost.rage = 1; runtime.tvGhost.scale = Math.max(1.3, runtime.tvGhost.scale || 0.9); }
    }
    const film = cause === 'tv' ? 'tvRiot' : cause === 'nolook' ? 'notLook' : 'doorDeath';
    runtime.dying.filmStarted = playCine(film, { onDone: () => { /* 由 updateDangerEvents 在影片结束时收尾，空格跳过同样触发 */ } });
    runtime.dying.sawFilm = runtime.dying.filmStarted;
    if (opts.chainPeer && window.GameMP && window.GameMP.notifyChainDeath) { try { window.GameMP.notifyChainDeath({ cause: cause }); } catch (e) { __wdbg(e); } }
    runtime.dangerDirty = true; updateDangerPanel();
    return true;
  }
  function finishDeath() {
    const d = runtime.dying; if (!d || d.resolved) return; d.resolved = true;
    const cause = d.cause;
    state.stats.deaths = (state.stats.deaths || 0) + 1;
    runtime.dying = null; runtime.tvRitual = null; runtime.tvGhost = null; runtime.hideEvent = null; runtime.eventGhost = null; runtime.eventGhostUntil = 0; runtime.noLook = null; runtime.lastChaseAt = 0; runtime.myTvSeated = false;
    state.sanity = Math.min(maxSanity(), 50); state.currency = Math.max(0, state.currency - 1);
    if (state.map === 'apartment' && fusion) fusion.onDeath(state, runtime, { cause: cause });
    if (ui.modal && isDockedModal(ui.modal)) closeModal(true); discardCollapsed();
    const msg = cause === 'tv' ? '你离开了 44 台的沙发。电视机里的怨灵从屏幕里爬出来，把你整个人拖回了雪花深处。'
      : cause === 'nolook' ? '你在楼梯间回头了。那张没有五官的脸，一直就贴在你的背后。'
        : '你打开了房门。它一直就站在门外，等着你自己把门打开。';
    respawnToHome();
    runtime.invulnT = Math.max(runtime.invulnT, 4.6);
    showCaughtOverlay('你死了 · 第 ' + state.stats.deaths + ' 次', msg + ' 你又一次在 1044 的旧床上醒来——死亡不是终点，但代价是真的。');
    showToast('死亡 · ' + (cause === 'tv' ? '44 台暴动' : cause === 'nolook' ? '不要回头' : '开门的代价'), 'red', msg);
    try { if (window.GameMP && window.GameMP.notifyDeath) window.GameMP.notifyDeath({ cause: cause }); } catch (e) { __wdbg(e); }
    discardCollapsed(); runtime.dangerDirty = true; updateDangerPanel();
    saveGame(false); updateHUD(true);
  }
  function triggerBlackboxPurge(mode) {
    if (runtime.dying) return;
    if (window.GameFusionRules) {
      const missed = mode === 'missed';
      const result = window.GameFusionRules.blackboxPurge(state, Math.random);
      if (window.GameCinematics) { try { window.GameCinematics.stop(); } catch (e) { __wdbg(e); } }
      resetDangerRuntime();
      if (window.Game3D && window.Game3D.enterIndoor) { try { window.Game3D.enterIndoor(''); } catch (e) { __wdbg(e); } }
      state.lastApt = state.lastApt || { x: D.APT_SPAWN.x, y: D.APT_SPAWN.y };
      state.map = 'realworld'; state.player.x = 235; state.player.y = 500; state.player.dirX = 0; state.player.dirY = -1; state.player.yaw = 0; state.player.pitch = 0; state.player.moving = false; state.crouch = false;
      state.indoorId = null; state.indoorReturn = null;
      runtime.invulnT = 1.2; runtime.watchers = []; runtime.enemies = []; setChaseState(false); clearKeys();
      updateCamera(0, true); A.setZone('home'); A.setTension(false); A.startAmbient();
      const loss = result.loss || {};
      if (missed) {
        showCaughtOverlay('黑盒侵蚀 · 拒绝赴约', '04:00 已过，你始终没有戴上头盔。黑盒开始向内侵蚀现实，你在出租屋惊醒。');
        showBanner('表世界 · 现实清晨', '拒绝赴约的代价，已经刻进现实。', '黑盒侵蚀');
        showToast('黑盒侵蚀 · 拒绝赴约 · 第 ' + state.stats.purges + ' 次', 'red', (loss.message || '永久代价已写入存档') + ' · 按 Y 查看损失清单');
      } else {
        showCaughtOverlay('黑盒抹杀', '04:00 已过，你仍滞留在里世界。黑盒收回了它的馈赠。');
        showBanner('表世界 · 现实清晨', '你在出租屋惊醒，身上少了几样东西。', '黑盒抹杀');
        showToast('黑盒抹杀 · 第 ' + state.stats.purges + ' 次', 'red', (loss.message || '永久代价已写入存档') + ' · 按 Y 查看损失清单');
      }
      try { if (window.GameMP && window.GameMP.notifyDeath) window.GameMP.notifyDeath({ cause: 'blackbox' }); } catch (e) { __wdbg(e); }
      saveGame(false); updateHUD(true);
    }
  }
  function updateDangerEvents(dt, now) {
    const ms = Date.now();
    if (runtime.dying) {
      const d = runtime.dying;
      const playing = !!(window.GameCinematics && window.GameCinematics.isPlaying && window.GameCinematics.isPlaying());
      if (d.filmStarted) { if (!playing && ms - d.startedAt > 180) finishDeath(); }
      else if (ms - d.startedAt > 650) finishDeath();
      return;
    }
    if (ui.screen === 'title' || ui.screen === 'intro') { return; }
    // 1) 被无面鬼追击后躲进房间：进入房间并甩开视线约半秒，就会进入「门外的它」躲藏事件
    if (state.map === 'apartment' && !runtime.hideEvent && !runtime.tvRitual && !(runtime.noLook && runtime.noLook.active) && runtime.invulnT <= 0 && runtime.lastChaseAt && ms - runtime.lastChaseAt < 2600 && !(ui.modal && !isDockedModal(ui.modal))) {
      const room = roomInfoAt(state.player.x, state.player.y);
      if (room.kind === 'room') startHideEvent(room);
    }
    // 2) 躲藏事件：不能离开房间；坚持到 safeAt 它才会走
    if (runtime.hideEvent && runtime.hideEvent.active) {
      const h = runtime.hideEvent, room = roomInfoAt(state.player.x, state.player.y);
      if (state.map !== 'apartment' || room.kind !== 'room' || room.f !== h.room.f || room.side !== h.room.side) { openDoorDeath('你打开门走了出去'); return; }
      if (ms >= h.safeAt) {
        h.active = false; runtime.hideEvent = null; state.stats.hidesSurvived = (state.stats.hidesSurvived || 0) + 1;
        showToast('门外的脚步声走远了…', 'teal', '你屏住呼吸，直到走廊彻底安静下来。它离开了。'); try { A.ui('chime'); } catch (e) { __wdbg(e); }
        runtime.dangerDirty = true; saveGame(false);
      } else {
        h.poundT = (h.poundT || 0) + dt;
        if (h.poundT > 1.5) { h.poundT = 0; try { A.heartbeat(0.55); } catch (e) { __wdbg(e); } stageShake(); }
      }
    }
    // 3) 不要回头：转身（视角水平偏离起点 > 约 100°）立刻触发死亡演出
    if (runtime.noLook && runtime.noLook.active) {
      if (state.map !== 'apartment') runtime.noLook = null;
      else if (Math.abs(normAngle((Number(state.player.yaw) || 0) - runtime.noLook.startYaw)) > 1.72) { triggerBrutalDeath('nolook', { reason: '你回头了' }); return; }
    }
    // 4) 看电视仪式
    if (runtime.tvRitual && runtime.tvRitual.active) updateTvRitual(dt, now);
    // 事件幽灵（非 3D watcher 的通用实体）过期
    if (runtime.eventGhost && runtime.eventGhostUntil && ms > runtime.eventGhostUntil) runtime.eventGhost = null;
    runtime.dangerT = (runtime.dangerT || 0) + dt;
    if (runtime.dangerT > 0.12 || runtime.dangerDirty) { runtime.dangerT = 0; runtime.dangerDirty = false; updateDangerPanel(); }
  }
  function updateDangerPanel() {
    const el = $('dangerPanel'); if (!el) return;
    if (ui.screen !== 'playing' && ui.screen !== 'dialog') { el.classList.add('hidden'); return; }
    let html = '';
    const ms = Date.now();
    if (runtime.tvRitual && runtime.tvRitual.active) {
      const r = runtime.tvRitual;
      if (r.rioting) {
        const t = r.riot ? (ms - r.riot.startedAt) / 1000 : 0;
        html = `<div class="dp-card riot"><div class="dp-kicker">规则破坏 · 诡异暴动</div><div class="dp-title">它从电视里爬出来了！</div><div class="dp-text"><b>它正在变大、变快、越来越凶。</b> 体型 ×${(runtime.tvGhost ? runtime.tvGhost.scale : 1).toFixed(2)} · 已暴动 ${t.toFixed(1)} 秒。<br>快用 WASD / Shift 逃跑或坐回沙发！被抓住会直接死亡并回到 1044 旧床。</div><div class="dp-meta"><span>${r.mode === 'coop' ? '双人 · 队友距离过近会被波及' : '单人 · 可选择主动离开，但后果自负'}</span><span>${r.chainPeer ? '⚠ 已波及队友' : ''}</span></div><div class="dp-hint">剧情动画将真实展示它从屏幕里爬出、成长、追猎并击杀你的过程。</div></div>`;
      } else {
        const leftMs = Math.max(0, r.duration - (r.progress || 0) * 1000), pct = Math.min(100, ((r.progress || 0) * 1000 / r.duration) * 100);
        const c = tvSeatCheck(r.seat), grace = r.mode === 'coop' ? 1.6 : 1.9, warn = r.outT > 0.25;
        html = `<div class="dp-card ${warn ? 'warn' : 'calm'}"><div class="dp-kicker">实时事件 · 44 台 · ${r.mode === 'coop' ? '双人同看' : '单人观看'}</div><div class="dp-title">${warn ? (c.inSeat ? '别移开视线！' : '快回到沙发上！') : '坐在沙发上看完它'}</div><div class="dp-text">${warn ? `<b>${(Math.max(0, grace - r.outT)).toFixed(1)} 秒后诡异暴动！</b> 回到座位并面向电视。` : '你已自动入座。保持坐在沙发上、面向电视；WASD 仍可自由移动。' + (r.mode === 'coop' ? '<br>两人都必须坐在自己的座位上看完，计时才会推进。' : '')}</div><div class="dp-bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="dp-meta"><span>${r.mode === 'coop' ? '座位 ' + (r.seat + 1) + '/2 · 队友' + (runtime.coopPeer && runtime.coopPeer.tvSeated !== false ? '已入座' : '未入座') + ' ' : ''}剩余 ${(leftMs / 1000).toFixed(1)} 秒</span><span>${r.outT > 0 ? '离座 ' + r.outT.toFixed(1) + 's' : '状态良好'}</span></div><div class="dp-actions"><button data-action="danger-reseat">回到座位</button><button class="danger" data-action="danger-tv-leave">主动离开（会暴动）</button></div><div class="dp-hint">WASD 自由移动 · 数字键用于事件面板 · X 收起事件面板（事件不暂停）</div></div>`;
      }
    } else if (runtime.hideEvent && runtime.hideEvent.active) {
      const h = runtime.hideEvent, left = Math.max(0, (h.safeAt - ms) / 1000), pct = Math.min(100, ((ms - h.startedAt) / (h.safeAt - h.startedAt)) * 100);
      html = `<div class="dp-card calm"><div class="dp-kicker">实时事件 · 躲进房间 · 门外有东西</div><div class="dp-title">它就在门外——不要开门</div><div class="dp-text">你被迫躲进了「${esc(h.room.label)}」。<b>不要出声，也不要出去。</b><br>只要坚持到它离开，你就安全了。现在打开门……门外等着你的就是它。</div><div class="dp-bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="dp-meta"><span>它离开还需 ${left.toFixed(1)} 秒</span><span>门：${h.room.f}F ${h.room.side === 'left' ? '左' : '右'}侧</span></div><div class="dp-actions"><button data-action="danger-hide-stay">屏住呼吸，继续躲藏</button><button class="danger" data-action="danger-open-door">打开门出去（打开即死）</button></div><div class="dp-hint">也可以走到门边按 E，或直接走出房间——都会开门。它真的会在门外等着你。</div></div>`;
    } else if (runtime.noLook && runtime.noLook.active) {
      const diff = Math.abs(normAngle((Number(state.player.yaw) || 0) - runtime.noLook.startYaw));
      html = `<div class="dp-card ${diff > 1.2 ? 'warn' : 'calm'}"><div class="dp-kicker">实时规则事件 · 4F—5F 楼梯转角</div><div class="dp-title">不要回头</div><div class="dp-text">它就在你身后。保持面向楼梯上方，<b>不要把视角转过 100°</b>，然后从右侧面板做出选择。<br>${diff > 1.2 ? '<b>你正在回头！立刻把视线转回来！</b>' : '当前视角偏离 ' + Math.round(diff * 180 / Math.PI) + '° / 98°'}</div><div class="dp-actions"><button data-action="danger-face-front">重新面向前方</button></div><div class="dp-hint">WASD 自由移动 · 数字键选择 · X 收起面板（事件继续）。回头 = 立刻触发死亡演出。</div></div>`;
    }
    if (!html) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden'); el.innerHTML = html;
  }
  function handleDangerAction(action) {
    if (action === 'danger-reseat') {
      if (runtime.tvRitual && runtime.tvRitual.active && !runtime.tvRitual.rioting) { seatPlayerForTv(runtime.tvRitual.seat); runtime.tvRitual.outT = 0; showToast('你坐回了沙发', 'teal', '保持面向电视，别再离开。'); }
    } else if (action === 'danger-tv-leave') {
      if (runtime.tvRitual && runtime.tvRitual.active && !runtime.tvRitual.rioting) { runtime.tvRitual.outT = 99; triggerTvRiot('主动离开座位'); }
    } else if (action === 'danger-hide-stay') {
      showToast('你屏住呼吸…', 'teal', '门外传来指甲刮过门板的沙沙声。它还在。');
    } else if (action === 'danger-open-door') {
      openDoorDeath('你选择打开房门');
    } else if (action === 'danger-face-front') {
      if (runtime.noLook && runtime.noLook.active) { state.player.yaw = runtime.noLook.startYaw; state.player.pitch = 0; state.player.dirX = -Math.sin(state.player.yaw); state.player.dirY = -Math.cos(state.player.yaw); showToast('你把视线死死钉回前方', 'teal', '不要回头。'); }
    }
    runtime.dangerDirty = true; updateDangerPanel();
  }
  function resetDangerRuntime() {
    night.reset();
    if (driving && driving.isActive && driving.isActive()) { try { driving.exit(true); } catch (e) { __wdbg(e); } }
    if (combat) combat.reset();
    if (fusion) fusion.refreshView();
    runtime.tvRitual = null; runtime.tvGhost = null; runtime.hideEvent = null; runtime.dying = null; runtime.eventGhost = null; runtime.eventGhostUntil = 0; runtime.noLook = null; runtime.lastChaseAt = 0; runtime.dangerDirty = true; runtime.myTvSeated = false; runtime.myEmote = null; runtime.cam3p = null; runtime.myRunning = false;
    ui.collapsed = null; const chip = $('eventChip'); if (chip) chip.classList.add('hidden');
    const dp = $('dangerPanel'); if (dp) { dp.classList.add('hidden'); dp.innerHTML = ''; }
    runtime.wantResumeLock = false;
  }

  // ============================================================
  // 实时探索
  // ============================================================
  function updatePlaying(dt, time) {
    const p = state.player;
    if (runtime.dying) { p.moving = false; runtime.myRunning = false; return; } // 死亡演出期间冻结操控，由 updateDangerEvents 收尾
    if (runtime.invulnT > 0) runtime.invulnT -= dt;
    if (runtime.collapseCd > 0) runtime.collapseCd -= dt;
    if (runtime.gateHintT > 0) runtime.gateHintT -= dt;
    state.playTime += dt;
    if (fusion) {
      const fev = fusion.tick(dt, time, state, runtime);
      if (fev && fev.purge) { triggerBlackboxPurge(fev.mode); return; }
    }
    // 手机叫车：即使手机界面打开，出租车仍按约定时间在表世界道路上赶往/等候上车点
    if (phone && !(driving && driving.isActive && driving.isActive()) && (!ui.modal || isDockedModal(ui.modal) || ui.modal.type === 'phone')) {
      try { phone.tick(dt, time); } catch (e) { console.warn('手机/出租车更新失败', e); }
    }
    if (ui.modal && !isDockedModal(ui.modal)) return;
    if (phone && phone.isRiding && phone.isRiding()) {
      runtime.hudT -= dt;
      if (runtime.hudT <= 0) { runtime.hudT = 0.1; updateHUD(); }
      return;
    }
    if (driving && driving.isActive && driving.isActive()) {
      driving.update(dt);
      runtime.hudT -= dt;
      if (runtime.hudT <= 0) { runtime.hudT = 0.1; updateHUD(); }
      return;
    }
    // 第一人称移动：W/S 沿视线前进后退，A/D 相对镜头横移；转向由鼠标（或 look API）完成
    const kk = night.hidden ? {} : ui.keys;
    const fwd = (kk.KeyW || kk.ArrowUp ? 1 : 0) - (kk.KeyS || kk.ArrowDown ? 1 : 0);
    const strafe = (kk.KeyD || kk.ArrowRight ? 1 : 0) - (kk.KeyA || kk.ArrowLeft ? 1 : 0);
    const moveMul = combat ? combat.moveMul() : 1;
    const moving = (fwd !== 0 || strafe !== 0) && moveMul > 0;
    p.moving = moving;
    runtime.myRunning = !!(moving && isSprinting());
    if (moving) {
    let speed = state.map === 'realworld' ? 132 : state.map === 'indoor' ? 138 : 165;
      // 属性与技能加成：体力提高移速；捉迷藏减轻蹲行惩罚；午夜屠夫提高奔跑速度；Lv.6 在公寓内更熟悉楼道
      speed *= 1 + Math.max(0, effectiveAttr('body') - 4) * 0.02;
      if (calcLevel() >= 6 && state.map === 'apartment') speed *= 1.10;
      const hideLvMove = skillLevel('hide');
      if (state.crouch) speed *= 0.52 + (hideLvMove > 0 ? 0.04 + 0.03 * (hideLvMove - 1) : 0);
      else if (isSprinting()) {
        speed *= 1.48;
        const butcherLv = skillLevel('butcher');
        if (butcherLv > 0) speed *= 1 + 0.12 + 0.05 * (butcherLv - 1);
      }
      const yaw = Number(p.yaw) || 0;
      const fx = -Math.sin(yaw), fy = -Math.cos(yaw), rx = Math.cos(yaw), ry = -Math.sin(yaw);
      let mx = fwd * fx + strafe * rx, my = fwd * fy + strafe * ry;
      const len = Math.hypot(mx, my) || 1; mx /= len; my /= len;
      const dx = mx * speed * dt, dy = my * speed * dt;
      if (!collidesAt(p.x + dx * moveMul, p.y, 13, state.map)) p.x += dx * moveMul;
      if (!collidesAt(p.x, p.y + dy * moveMul, 13, state.map)) p.y += dy * moveMul;
      p.dirX = fx; p.dirY = fy;
      p.anim += dt * (state.crouch ? 0.5 : isSprinting() ? 1.25 : 0.85);
      runtime.stepT -= dt;
      if (runtime.stepT <= 0) { runtime.stepT = state.crouch ? 0.68 : isSprinting() ? 0.27 : 0.4; A.step(state.crouch); state.stats.steps++;
        night.noise(state, state.crouch ? 32 : isSprinting() ? 550 : 175); }
    } else runtime.stepT = 0;
    // 楼梯井层界：短黑闪遮住“转角平台”的前后切换
    if (state.map === 'apartment' && p.x >= 1118) {
      const nf = D.floorAtY(p.y);
      if (runtime.stairFloor && runtime.stairFloor !== nf) stairBlink();
      runtime.stairFloor = nf;
    } else runtime.stairFloor = null;
    updateCamera(dt, false);
    syncWatchers();
    night.tick(state, dt);
    if (combat) combat.tick(dt, time);
    updateWatchers(dt, time);
    if (!((ui.screen === 'playing' || ui.screen === 'dialog') && (!ui.modal || isDockedModal(ui.modal)))) return;
    // 手电与烛光
    const wasOn = runtime.wasLightOn;
    if (lightOn()) {
      // 脑力提高手电续航；Lv.4 再省 10%
      let drainMul = Math.max(0.55, 1 - Math.max(0, effectiveAttr('brain') - 6) * 0.015);
      if (calcLevel() >= 4) drainMul *= 0.90;
      state.battery = Math.max(0, state.battery - dt * 0.32 * drainMul);
      if (state.battery <= 0) { state.flashlight = false; A.ui('off'); showToast('手电熄灭了', 'red', '按 1 用红烛接续火光，或去徐琴那里换红烛。'); }
    }
    runtime.wasLightOn = lightOn();
    if (runtime.chase) { /* 精神消耗在 updateWatchers 中处理 */ }
    // Lv.6 见习楼长：在公寓内非追逐时缓慢回神
    if (state.map === 'apartment' && calcLevel() >= 6 && !runtime.chase && state.sanity < maxSanity()) {
      runtime.regenT = (runtime.regenT || 0) + dt;
      if (runtime.regenT >= 12) { runtime.regenT = 0; state.sanity = Math.min(maxSanity(), state.sanity + 1); }
    } else runtime.regenT = 0;
    // 444 号聊天室：Lv.3 + 已结识黄赢，里世界凌晨 03:59–04:01 亮起
    if (state.map === 'apartment' && state.worldMinutes >= 239 && state.worldMinutes < 241 && calcLevel() >= 3 && state.flags.met_huang && !runtime.chatNotified) {
      runtime.chatNotified = true; try { A.ui('chime'); } catch (e) { __wdbg(e); }
      showToast('444 号聊天室亮起来了', 'teal', '按 T 进入聊天室——04:01 它就会灰掉。');
    } else if (runtime.chatNotified && (state.map !== 'apartment' || state.worldMinutes < 200 || state.worldMinutes >= 241)) runtime.chatNotified = false;
    if (state.sanity <= 0) { triggerCollapse(); return; }
    // 房间/对象
    runtime.nearest = nearestInteractable();
    runtime.prompt = runtime.nearest ? { x: runtime.nearest.x, y: runtime.nearest.y, label: runtime.nearest.promptLabel || runtime.nearest.label } : null;
    // 隐藏任务「不要回头」自动触发：四楼与五楼之间的楼梯井
    if (state.map === 'apartment' && state.flags.meng_truth && !state.flags.no_look_done && !runtime.tvRitual && !runtime.hideEvent && !runtime.dying) {
      const d = Math.hypot(p.x - 1176, p.y - 3720);
      if (d < 62) { startNoLookEvent(); return; }
    }
    // 闸门受阻提示
    if (runtime.gateHintT <= 0 && state.map === 'apartment') {
      for (const g of D.APT_GATES) {
        if (gateOpen(g)) continue;
        const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
        if (Math.hypot(p.x - cx, p.y - cy) < 96) {
          runtime.gateHintT = 4.2; showToast(g.hint, 'amber', '楼梯井被挡住了'); A.ui('deny'); break;
        }
      }
    }
    // 楼层变化提示
    if (state.map === 'apartment') {
      const f = D.floorAtY(p.y);
      if (runtime.lastFloor && runtime.lastFloor !== f && (f === 3 || f === 4 || f === 5 || f === 8)) { /* 轻提示保持安静 */ }
      runtime.lastFloor = f;
    }
    runtime.hudT -= dt;
    if (runtime.hudT <= 0) { runtime.hudT = 0.1; updateHUD(); }
  }

  // ============================================================
  // 可交互物
  // ============================================================
  function echoRevealed(e) {
    // 规则在 core/world.js（与 2D 回退共用）：等级 ≥3 射程 ×1.15；招魂/课后作业期间 500 内无条件显形
    return world.echoRevealed(state, e, {
      rangeMul: calcLevel() >= 3 ? 1.15 : 1,
      revealAll: !!(runtime.revealUntil && runtime.revealUntil > Date.now()),
      lightOn: lightOn()
    });
  }
  function isActive(it) {
    const f = state.flags;
    switch (it.id) {
      case 'fuse_1031': return !f.fuse_done;
      case 'ku_1034': return !!f.talisman_given && !f.chenchen_saved;
      case 'altar_1034': return !!f.chenchen_saved && !f.patch_p2;
      case 'blackbox_final': return !!f.family_restored;
      case 'xuqin': return !!f.no_look_done;
      case 'xuqin_kitchen': return !!f.xq_friend;
      case 'den_1064': return !!f.xq_friend && !f.six_1064_cleared;
      case 'needle_1062': return !!f.six_1064_cleared && !f.six_1062_cleared;
      case 'loot_1061': return !!f.six_1062_cleared && !f.six_explored;
      case 'ying_bed': return !f.ying_clues && !f.ying_bed_done;
      case 'ying_diary': return !f.ying_clues && !f.ying_diary_done;
      case 'ying_doll': return !f.ying_clues && !f.ying_doll_done;
      case 'trial_1091': return !f.warden_done;
      case 'wall_map': return !!f.warden_done && !f.map_unlocked;
      case 'desk_1101': return !!f.map_unlocked && !f.loot_1101;
      case 'patch_1021': return !f.patch_p1;
      default: return true;
    }
  }
  function getLabel(it) {
    const f = state.flags;
    switch (it.id) {
      case 'helmet_1044': return f.tv_done ? '退出游戏，回到表世界' : '查看游戏头盔（退出键目前是灰色的）';
      case 'headset_home': return f.visited_apt ? (f.family_restored && f.real_truth && !f.final_choice_done ? '戴上头盔，回1044打开黑盒' : '戴上头盔，回到一号公寓') : '戴上头盔，进入《完美人生》';
      case 'tv_1044': return f.tv_done ? '再看一眼44台' : '打开老式电视（44台）';
      case 'mirror_1044': return f.eight_song ? '再看一眼水雾镜' : '查看卫生间的水雾镜';
      case 'deep_1044': return f.family_restored ? '看向最深处卧室（家人们在里面）' : '查看最深处卧室的门';
      case 'bed_1044': return '在旧床上休息（存档）';
      case 'icebox_1031': return f.meng_truth ? '查看冰柜与烂书' : '查看上锁的卧室';
      case 'ying_gift': return (f.ying_clues && f.goldfish && !f.yingyue_done) ? '把生日礼物交给应月' : f.yingyue_done ? '看看应月和金鱼' : '查看空鱼缸';
      case 'xuqin': return f.xq_friend ? '和徐琴聊聊' : '和徐琴说话';
      case 'muppet_1094': return f.warden_done ? '看看戴面具的木偶' : '靠近戴面具的木偶';
      case 'lixue': return hasPendingReport() ? '和厉雪交谈（有新的发现）' : '和厉雪交谈';
      case 'huangying': return f.chat_444 ? '和黄赢聊聊444聊天室' : '和黄赢交谈';
      case 'jiangyi': return f.film_job ? '和姜义导演聊聊电影' : '和姜义导演交谈（试镜）';
      case 'wei_grandpa': return f.know_wei_wish ? '和魏有福的父亲聊聊' : '和魏有福的父亲交谈';
      case 'headset_home': return it.label;
      case 'mirror_1074': return f.mirror_done ? '再看一眼1074的镜子' : '触碰1074的等身镜';
      case 'eat_room_1051': return '靠近1051的黑暗';
      default: return it.label;
    }
  }
  function isInteractableActiveById(id) {
    if (!id) return false;
    if (state.map === 'indoor' && state.indoorId) {
      const h = ((D.INTERIORS[state.indoorId] || {}).hotspots || []).find(i => i.id === id); if (h) return true;
    }
    for (const map of ['apartment', 'realworld']) {
      const it = (D.INTERACTABLES[map] || []).find(i => i.id === id);
      if (it) return !!isActive(it);
    }
    return false;
  }
  function nearestInteractable() {
    const p = state.player; const cands = [];
    const indoorDef = state.map === 'indoor' && state.indoorId ? (D.INTERIORS[state.indoorId] || { hotspots: [] }) : null;
    const list = indoorDef ? indoorDef.hotspots.map(h => Object.assign({ kind: 'indoor', panel: h.panel, action: h.action, label: h.label }, h)) : (D.INTERACTABLES[state.map] || []);
    for (const it of list) {
      if (!isActive(it)) continue;
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d <= it.r) cands.push({ obj: Object.assign({}, it, { promptLabel: getLabel(it) }), d });
    }
    // echoRevealed 内部会判断手电/显形/招魂效果：被诅咒的课后作业与招魂可以在关灯时让回响显形
    for (const e of (indoorDef ? [] : D.ECHOES)) {
      if (!echoRevealed(e)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= 62) cands.push({ obj: { id: 'echo_' + e.id, kind: 'echo', echo: e, x: e.x, y: e.y, r: 62, promptLabel: '拾取回响 · ' + e.title }, d });
    }
    if (!cands.length) return null;
    // 第一人称：多个目标同时在范围内时，优先视线正前方的那一个；否则退回最近的一个。
    const fx = Number(p.dirX) || 0, fy = Number(p.dirY) || -1;
    let best = null, bs = Infinity;
    for (const c of cands) {
      const dx = c.obj.x - p.x, dy = c.obj.y - p.y, len = Math.hypot(dx, dy) || 1;
      const dot = (dx * fx + dy * fy) / len;
      const score = c.d - (dot > 0.15 ? 42 : 0);
      if (score < bs) { bs = score; best = c.obj; }
    }
    return best;
  }
  function interact() {
    if (ui.screen !== 'playing' || ui.modal || ui.dialog) return;
    if (runtime.dying) return;
    if (phone && phone.tryBoard && phone.tryBoard()) return;
    if (runtime.hideEvent && runtime.hideEvent.active) {
      // 躲藏中靠近房门按 E = 主动开门出去 → 门外的无面鬼会直接抓住你
      const h = runtime.hideEvent, d = Math.hypot(state.player.x - h.door.x, state.player.y - h.door.y);
      if (d < 64) { openDoorDeath('你走到门边，按下了门把'); return; }
      showToast('不要出声…', 'amber', '它就在门外。走到门边按 E / 点「打开门出去」会开门，但门外就是它。'); return;
    }
    if (runtime.tvRitual && runtime.tvRitual.active) {
      if (!runtime.tvRitual.rioting) showToast('你正在 44 台前', 'amber', '保持坐在沙发上、面向电视看完。WASD 可自由离开，但会激怒电视里的东西。');
      return;
    }
    if (runtime.noLook && runtime.noLook.active) return;
    const it = runtime.nearest || nearestInteractable();
    if (!it) return;
    runtime.prompt = null;
    handleInteract(it);
  }
  function pickEcho(echo) {
    if (state.echoes.includes(echo.id)) return;
    const evilBonus = Math.floor((state.attrs.evil || 0) / 3); // 恶念：每 3 点让拾取回响的香火 +1
    state.echoes.push(echo.id); state.currency += 1 + evilBonus; state.stats.echoesFound = state.echoes.length;
    A.ui('pickup');
    showToast('拾得回响 · ' + echo.title, 'teal', `香火 +${1 + evilBonus}${evilBonus ? '（恶念加成）' : ''} · 已收录 ${state.echoes.length}/${D.ECHOES.length} · ${echo.zone}`);
    saveGame(false); updateHUD(true);
    startDialog('回响 · ' + echo.title, [echo.text]);
  }

  // ============================================================
  // 数值、物品、提示
  // ============================================================
  // 精神伤害减免：护身（护身符主动）、镜神的祝福、孩子王、演技、脑力（解谜类）、体力（被追）
  function damageMul(kind, n) {
    kind = kind || 'ghost';
    let mul = 1; const now = Date.now();
    if (runtime.guardUntil && runtime.guardUntil > now) { mul *= 0.5; runtime.guardUntil = 0; showToast('护身符发烫，替你挡下了一半冲击', 'teal', '护身效果已消耗，可再次握紧护身符（冷却 25 秒）'); }
    const mirrorLv = skillLevel('mirror');
    if (mirrorLv > 0 && kind !== 'cosmic') mul *= Math.max(0.5, 1 - (0.10 + 0.05 * (mirrorLv - 1)));
    const childLv = skillLevel('childking');
    if (childLv > 0 && kind === 'child') mul *= Math.max(0.2, 1 - (0.45 + 0.10 * (childLv - 1)));
    const actLv = skillLevel('acting');
    if (actLv > 0 && kind === 'acting') mul *= Math.max(0.3, 1 - (0.15 + 0.10 * (actLv - 1)));
    if ((kind === 'mirror' || kind === 'trial') && n !== undefined) {
      const flat = Math.max(0, Math.floor((effectiveAttr('brain') - 6) / 2));
      return (Math.max(1, n - flat) * mul) / n;
    }
    return mul;
  }
  function damageSanity(n, kind) {
    kind = kind || 'ghost';
    const mul = damageMul(kind, n);
    const actual = Math.max(1, Math.round(n * mul * 10) / 10);
    state.sanity = clamp(state.sanity - actual, 0, maxSanity());
    try { A.ui('fail'); } catch (e) { __wdbg(e); }
    showToast(`精神阈值 -${round(actual)}`, 'red', `当前 ${round(state.sanity)} / ${maxSanity()}` + (mul < 0.999 ? ' · 减免生效' : ''));
    if (actual >= 4) { stageShake(); const el = $('fxLayer'); if (el) { const f = document.createElement('div'); f.className = 'fx-flash red'; el.appendChild(f); setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 1150); } }
    updateHUD(true);
    return actual;
  }
  function healSanity(n) { state.sanity = clamp(state.sanity + n, 0, maxSanity()); }
  function markDoc(id, silent) {
    const d = D.DOCS.find(x => x.id === id);
    if (!d) return;
    if (!state.flags[d.flag]) {
      state.flags[d.flag] = true;
      if (!silent) showToast('线索已记入手记', 'teal', d.title);
    }
  }
  function grantPatch(id, silent) {
    const p = patchById(id); if (!p || state.flags[p.flag]) return false;
    state.flags[p.flag] = true;
    if (!silent) {
      A.ui('pickup');
      showToast(`找回${p.name}`, 'gold', `拼图 ${patchesCount()} / 7 · 愿 ${p.victim} 的名字被记住`);
      saveGame(false); updateHUD(true);
    }
    return true;
  }
  function collectPatch(id, lines, onEnd) {
    const p = patchById(id); if (!p || state.flags[p.flag]) return;
    state.flags[p.flag] = true; state.currency += 1;
    A.ui('pickup');
    showToast(`找回${p.name}`, 'gold', `拼图 ${patchesCount()} / 7 · 香火 +1`);
    saveGame(false); updateHUD(true);
    startDialog('人体拼图 · ' + p.victim, lines || [p.desc, `（${p.age} · ${p.loc}）`], onEnd);
  }
  function itemDef(id) { return D.ITEMS[id] || D.SHOP_ITEMS.find(x => x.id === id); }
  function itemCount(id) {
    if (id === 'candle' || id === 'soup' || id === 'special' || id === 'pupa') return state.inventory[id] || 0;
    if (/^p[1-7]$/.test(id)) return state.flags['patch_' + id] ? 1 : 0;
    const f = state.flags;
    const owned = { ring: !!f.ring, key: !!f.key, talisman: !!f.talisman_given && !f.talisman_broken, cinema_pass: !!f.cinema_pass, teacher_pass: !!f.teacher_pass, cursed_photo: !!f.cursed_photo, cursed_homework: !!f.cursed_homework, goldfish: !!f.goldfish && !f.yingyue_done, film_script: !!f.film_job };
    return owned[id] ? 1 : 0;
  }
  function ownedItemIds() { return Object.keys(D.ITEMS).filter(id => itemCount(id) > 0); }
  function isEquipped(id) { const it = itemDef(id); return !!(it && it.slot && state.equipped[it.slot] === id); }
  function nearestClosedGate(range) {
    if (state.map !== 'apartment') return null;
    let best = null, bd = Infinity;
    for (const g of D.APT_GATES) { if (gateOpen(g)) continue; const cx = g.x + g.w / 2, cy = g.y + g.h / 2; const d = Math.hypot(cx - state.player.x, cy - state.player.y); if (d <= range && d < bd) { bd = d; best = g; } }
    return best;
  }
  function ringPulseInfo() {
    const p = state.player, yaw = Number(p.yaw) || 0;
    if (state.map === 'apartment' && runtime.watchers.length) {
      let best = null, bd = Infinity;
      for (const w of runtime.watchers) { const d = Math.hypot(w.x - p.x, w.y - p.y); if (d < bd) { bd = d; best = w; } }
      if (best) {
        const dx = best.x - p.x, dy = best.y - p.y;
        const fwd = dx * (-Math.sin(yaw)) + dy * (-Math.cos(yaw));
        const right = dx * Math.cos(yaw) + dy * (-Math.sin(yaw));
        const ang = Math.round(Math.atan2(right, fwd) * 180 / Math.PI);
        let dir = '正前方';
        if (ang > 25 && ang <= 70) dir = '右前方'; else if (ang > 70 && ang <= 115) dir = '正右方'; else if (ang > 115 && ang < 160) dir = '右后方'; else if (Math.abs(ang) >= 160) dir = '正后方';
        else if (ang < -25 && ang >= -70) dir = '左前方'; else if (ang < -70 && ang >= -115) dir = '正左方'; else if (ang < -115 && ang > -160) dir = '左后方';
        const stateTxt = best.state === 'chase' ? '正在追你' : (runtime.decoy ? '被血蛹分神' : (buffActive('touch') ? '被震慑' : '正在巡逻'));
        return { found: true, dist: bd * 0.025, angle: ang, text: `它在你的${dir} · 约 ${(bd * 0.025).toFixed(1)} 米 · ${stateTxt}（戒指：${ringState() || '微凉'}）` };
      }
    }
    if (state.map === 'apartment' && state.flags.tv_done && !state.flags.family_restored) {
      const d = Math.hypot(440 - p.x, 3695 - p.y);
      return { found: true, dist: d * 0.025, angle: 0, text: `最深处卧室传来针一样的寒意 · 直线约 ${(d * 0.025).toFixed(1)} 米` };
    }
    return { found: false, dist: 0, angle: 0, text: state.map === 'apartment' ? '楼道里没有鬼怪的回应——戒指只是微微发凉。' : '现实里没有鬼怪的回应——戒指只是微微发凉。' };
  }
  // 在背包或档案里切换三件饰品（天堂电影院工作证 / 教师工作证 / 被诅咒的合照）
  function toggleEquip(id, silent) {
    const it = itemDef(id); if (!it || !it.slot) return { ok: false };
    if (itemCount(id) <= 0) { A.ui('deny'); return { ok: false, reason: 'empty' }; }
    if (it.slot !== 'trinket') return { ok: false, reason: 'passive-slot' };
    if (calcLevel() < 2) { A.ui('deny'); if (!silent) showToast('装备栏尚未解锁', 'red', '完成「看电视」升到 Lv.2 后解锁。'); return { ok: false, reason: 'locked' }; }
    if (state.equipped.trinket === id) { state.equipped.trinket = null; if (!silent) { A.ui('click'); showToast('已卸下 ' + it.name, 'teal', '对应加成已失效'); } }
    else {
      state.equipped.trinket = id; if (!silent) { A.ui('pickup'); showToast('已佩戴 ' + it.name, 'gold', it.effect); playItemFx('gold', it.glyph, '佩戴 · ' + it.name); }
    }
    saveGame(false); updateHUD(true);
    return { ok: true, equipped: state.equipped.trinket === id };
  }
  // 天堂电影院工作证：入戏期间首次演出成功额外 +1 香火
  function grantActingBonus() {
    if (!state.flags.cinema_pass || state.equipped.trinket !== 'cinema_pass') return false;
    const b = runtime.buffs && runtime.buffs.acting; const now = Date.now();
    if (b && b.until > now && !b.passBonus) { b.passBonus = true; state.currency += 1; showToast('天堂电影院工作证 · 艺人加成', 'gold', '入戏期间首次演出成功 · 香火 +1'); return true; }
    return false;
  }
  function useItem(id, fromModal) {
    const it = itemDef(id); if (!it) return { ok: false, reason: 'unknown' };
    if (!it.usable) { A.ui('deny'); if (!fromModal) showToast(it.name + ' 不能直接使用', 'teal', it.effect); return { ok: false, reason: 'unusable' }; }
    if (itemCount(id) <= 0) { A.ui('deny'); if (!fromModal) showToast(`没有${it.name}了`, 'red', id === 'candle' || id === 'soup' || id === 'special' ? '可在 1052 徐琴的灶台用香火兑换。' : '先找到它再说。'); return { ok: false, reason: 'empty' }; }
    if (it.slot === 'trinket') return toggleEquip(id, fromModal);
    const now = Date.now(), cdKey = 'item:' + id, left = cooldownLeft(cdKey);
    if (left > 0) { A.ui('deny'); if (!fromModal) showToast(it.name + ' 仍在冷却', 'teal', `还需 ${left} 秒`); return { ok: false, reason: 'cooldown', left }; }
    const before = { sanity: state.sanity, battery: state.battery, currency: state.currency };
    let msgTitle = it.name, msgSub = '', kind = 'teal', fx = 'teal', consumed = false, ok = true;
    const lv = calcLevel();
    const ib = window.GameFusionRules ? window.GameFusionRules.itemEffectBonus(state) : 0;
    switch (id) {
      case 'candle': {
        const keep = Math.random() * 100 < effectiveAttr('luck'); // 幸运：概率触发“烛泪不灭”，不消耗
        if (!keep) { state.inventory.candle--; consumed = true; }
        state.battery = Math.min(state.batteryMax, state.battery + 80); state.flashlight = true;
        A.ui('power'); fx = 'gold'; kind = 'gold'; msgTitle = keep ? '烛泪不灭 · 红烛未烧尽' : '点燃了一支红烛';
        msgSub = `烛光 +${round(state.battery - before.battery)}（${round(state.battery)} / ${state.batteryMax}）` + (keep ? ` · 幸运 ${effectiveAttr('luck')}% 触发：本次不消耗` : '');
        break;
      }
      case 'soup': {
        state.inventory.soup--; consumed = true;
        const gain = Math.round((35 + cookingHealBonus() + charmHealBonus()) * (1 + ib)); state.sanity = Math.min(maxSanity(), state.sanity + gain);
        A.ui('pickup'); msgTitle = '喝下了安神汤'; msgSub = `精神阈值 +${round(state.sanity - before.sanity)}（${round(state.sanity)} / ${maxSanity()}）` + (gain > 35 ? ` · 厨艺/魅力加成 +${gain - 35}` : '');
        break;
      }
      case 'special': {
        state.inventory.special--; consumed = true;
        const gain = Math.round((60 + cookingHealBonus() + charmHealBonus()) * (1 + ib)); state.sanity = Math.min(maxSanity(), state.sanity + gain);
        let charmDown = false;
        if (!state.flags.ate_special) { state.attrs.charm = Math.max(-20, state.attrs.charm - 1); state.flags.ate_special = true; charmDown = true; }
        A.ui('pickup'); kind = 'gold'; fx = 'gold'; msgTitle = '吃下了徐琴的招牌菜';
        msgSub = `精神阈值 +${round(state.sanity - before.sanity)}` + (charmDown ? ` · 魅力 -1（当前 ${effectiveAttr('charm')}）` : '') + (gain > 60 ? ` · 加成 +${gain - 60}` : '');
        break;
      }
      case 'ring': {
        if (state.equipped.ring !== 'ring') state.equipped.ring = 'ring';
        setCooldown(cdKey, Math.round(20000 * (1 + ib)));
        let info; try { info = ringPulseInfo(); } catch (e) { info = { found: false, dist: 0, text: '戒指微微发凉。' }; }
        A.ui('power'); fx = 'teal'; msgTitle = '灵视脉冲'; msgSub = info.text;
        runtime.ringPulse = { until: now + 2600, info }; playPulseFx(info.found ? 'teal' : 'gold', info.text);
        break;
      }
      case 'key': {
        const gate = nearestClosedGate(170);
        if (gate) {
          state.gateForce[gate.id] = now + 30000; setCooldown(cdKey, 45000);
          A.ui('good'); kind = 'gold'; fx = 'gold'; msgTitle = '房东的钥匙 · 逐把试开了锁'; msgSub = '面前的楼梯闸门为你敞开 30 秒（只开门，不跳过剧情条件）。';
        } else {
          setCooldown(cdKey, 100000);
          const roll = Math.random() * 100, specialChance = Math.min(30, 10 + Math.max(0, effectiveAttr('luck')) * 0.3);
          const gift = roll < 50 ? 'candle' : (roll >= 100 - specialChance ? 'special' : 'soup');
          state.inventory[gift] = (state.inventory[gift] || 0) + 1;
          A.ui('pickup'); kind = 'gold'; fx = 'gold'; msgTitle = '房东的暗格'; msgSub = `附近没有上锁的闸门——你摸出一份「${itemDef(gift).name}」，已放入背包。`;
        }
        break;
      }
      case 'talisman': {
        if (state.equipped.amulet !== 'talisman') state.equipped.amulet = 'talisman';
        setCooldown(cdKey, Math.round(25000 * (1 + ib)));
        state.sanity = Math.min(maxSanity(), state.sanity + Math.round(8 * (1 + ib))); runtime.guardUntil = now + Math.round(20000 * (1 + ib));
        A.ui('chime'); fx = 'teal'; msgTitle = '握紧护身符';
        msgSub = `精神 +${round(state.sanity - before.sanity)}（${round(state.sanity)} / ${maxSanity()}）· 获得「护身」：20 秒内下一次精神伤害减半`;
        break;
      }
      case 'pupa': {
        if (state.map !== 'apartment' || !runtime.watchers || !runtime.watchers.length) {
          A.ui('deny'); if (!fromModal) showToast('楼道里没有东西被血腥味吸引', 'teal', '小号人蛹只对血和诅咒感兴趣——附近确实有鬼时再掷出，不会浪费。'); return { ok: false, reason: 'no-target' };
        }
        let tx = state.player.x + state.player.dirX * 150, ty = state.player.y + state.player.dirY * 150;
        for (const dd of [150, 110, 70, 35]) { const nx = state.player.x + state.player.dirX * dd, ny = state.player.y + state.player.dirY * dd; if (!pointBlocked(nx, ny, state.map) && !collidesAt(nx, ny, 4, state.map)) { tx = nx; ty = ny; break; } }
        state.inventory.pupa = Math.max(0, (state.inventory.pupa || 0) - 1); consumed = true;
        runtime.decoy = { x: tx, y: ty, until: now + 8000 }; setCooldown(cdKey, 6000);
        A.ui('pickup'); kind = 'gold'; fx = 'red'; msgTitle = '血蛹落地'; msgSub = '8 秒内无面鬼会被血腥味引走，对你的察觉范围 ×0.45。';
        break;
      }
      case 'cursed_photo': {
        state.sanity = clamp(state.sanity - 8, 0, maxSanity()); state.attrs.evil = Math.min(99, (state.attrs.evil || 0) + 1);
        state.currency += 3; setCooldown(cdKey, 45000);
        A.ui('fail'); kind = 'red'; fx = 'red'; msgTitle = '凝视被诅咒的合照';
        msgSub = `精神 -8（${round(state.sanity)} / ${maxSanity()}）· 恶念 +1（当前 ${state.attrs.evil}）· 香火 +3（${state.currency}）`;
        break;
      }
      case 'cursed_homework': {
        state.sanity = Math.max(0, state.sanity - 6); state.attrs.evil = Math.min(99, (state.attrs.evil || 0) + 1);
        runtime.revealUntil = now + 25000; setCooldown(cdKey, 60000);
        A.ui('pickup'); fx = 'violet'; kind = 'teal'; msgTitle = '写下了新的一页';
        msgSub = `精神 -6（${round(state.sanity)} / ${maxSanity()}）· 恶念 +1（当前 ${state.attrs.evil}）· 当前地图未拾取的回响全部显形 25 秒`;
        break;
      }
      case 'goldfish': {
        setCooldown(cdKey, Math.round(45000 * (1 + ib)));
        state.sanity = Math.min(maxSanity(), state.sanity + Math.round(10 * (1 + ib)));
        A.ui('chime'); fx = 'blue'; msgTitle = '看着金鱼游动';
        msgSub = `精神 +${round(state.sanity - before.sanity)}（${round(state.sanity)} / ${maxSanity()}）· 两条金鱼在玻璃缸里转了一圈，呼吸慢了下来`;
        break;
      }
      case 'film_script': {
        setCooldown(cdKey, Math.round(45000 * (1 + ib)));
        state.sanity = Math.min(maxSanity(), state.sanity + Math.round(4 * (1 + ib)));
        // 默戏只提供 ×0.75 的入戏；如果当前已有更强的入戏效果，则不被覆盖
        const curAct = runtime.buffs.acting;
        if (!curAct || curAct.until <= now || (curAct.mult || 1) > 0.75) runtime.buffs.acting = { until: now + Math.round(30000 * (1 + ib)), mult: 0.75, level: Math.max(1, skillLevel('acting')), source: 'script' };
        A.ui('chime'); kind = 'gold'; fx = 'violet'; msgTitle = '默戏 · 入戏 30 秒';
        msgSub = `精神 +${round(state.sanity - before.sanity)}（${round(state.sanity)} / ${maxSanity()}）· 无面鬼察觉范围 ×0.75（可与其他入戏效果覆盖）`;
        break;
      }
      default: { A.ui('deny'); return { ok: false, reason: 'no-effect' }; }
    }
    state.stats.itemsUsed = (state.stats.itemsUsed || 0) + 1;
    playItemFx(fx, it.glyph, msgTitle);
    showToast(msgTitle, kind, msgSub);
    if (ok) { runtime.heldVisual = id; runtime.heldVisualUntil = Date.now() + 7000; }
    saveGame(false); updateHUD(true);
    return { ok, id, message: msgTitle, detail: msgSub, consumed };
  }
  function buyItem(id) {
    const it = itemDef(id); if (!it) return;
    const price = shopPrice(it);
    if (state.currency < price) { A.ui('fail'); showToast('香火不够', 'red', `还差 ${price - state.currency} 点香火。楼道与房间里藏着发着微光的“回响”。`); return; }
    state.currency -= price; state.inventory[id] = (state.inventory[id] || 0) + 1;
    A.ui('buy'); showToast('换到了 ' + it.name, 'gold', `香火 -${price} · 现有 ${state.inventory[id]} 份` + (price < it.price ? ` · 已减免 ${it.price - price} 香火` : ''));
    saveGame(false); updateHUD(true);
  }
  function toggleFlashlight() {
    if (state.battery <= 0) { A.ui('deny'); showToast('手电没有电了', 'red', '按 1 用红烛接续火光，或去徐琴那里换红烛。'); return; }
    state.flashlight = !state.flashlight; A.ui(state.flashlight ? 'power' : 'off'); saveGame(false); updateHUD(true);
  }
  function toggleCrouch() { state.crouch = !state.crouch; A.ui('click'); updateHUD(true); }
  // ---------- 视角切换：第一人称（默认）↔ 第三人称 ----------
  function setViewMode(mode, opts) {
    if (!use3D) { if (!opts || !opts.silent) showToast('当前为 2D 回退渲染，无法切换 3D 视角', 'amber', ''); return; }
    const next = mode === 'third' ? 'third' : 'first';
    const changed = runtime.viewMode !== next;
    runtime.viewMode = next; runtime.cam3p = null; dragLook = null;
    if (state && state.player) state.player.pitch = next === 'third' ? clamp(Number(state.player.pitch) || 0, -0.98, 0.62) : clamp(Number(state.player.pitch) || 0, -1.15, 1.15);
    try { localStorage.setItem('wmrs_view_mode_v1', next); } catch (e) { __wdbg(e); }
    if (changed && (!opts || !opts.silent)) {
      const th = next === 'third';
      showToast(th ? '第三人称视角' : '第一人称视角', 'teal', th ? '现在能看到自己的形象与动作；鼠标环视 / WASD 移动照常，按 V 可切回第一人称。' : '回到第一人称探索。');
      try { A.ui('click'); } catch (e) { __wdbg(e); }
    }
    updateHUD(true); updatePointerHud();
  }
  function toggleViewMode() {
    if (!use3D) { setViewMode('first'); return; }
    setViewMode(runtime.viewMode === 'third' ? 'first' : 'third');
  }
  function ringState() {
    if (!state.flags.ring || state.equipped.ring !== 'ring') return null;
    const p = state.player;
    if (state.map !== 'apartment') return '温热';
    let minD = 9999;
    for (const w of runtime.watchers) { if (Math.abs(w.y - p.y) < 520) minD = Math.min(minD, Math.hypot(w.x - p.x, w.y - p.y)); }
    if (state.flags.tv_done && !state.flags.family_restored) minD = Math.min(minD, Math.hypot(440 - p.x, 3695 - p.y) * 1.35 + 70);
    if (minD < 155) return '冻痛'; if (minD < 290) return '刺骨'; if (minD < 510) return '发寒';
    return '微凉';
  }

  // ============================================================
  // 成长：属性加点 / 技能升级与技能槽 / 主动技能
  // ============================================================
  function attrEffectSummary(k) {
    const eff = effectiveAttr(k);
    if (k === 'body') return `最大精神阈值 ${maxSanity()} · 移动速度 +${round(Math.max(0, eff - 4) * 2)}% · 被追精神流失 -${round(Math.min(50, Math.max(0, eff - 4) * 2))}%`;
    if (k === 'brain') return `镜神展示时间 +${(Math.max(0, eff - 6) * 0.035).toFixed(3)} 秒 · 手电耗电 -${round(Math.min(45, Math.max(0, eff - 6) * 1.5))}% · 解谜失误减免 ${Math.max(0, Math.floor((eff - 6) / 2))} 点`;
    if (k === 'charm') return `灶台全品已减免 ${charmDiscount()} 香火 · 安神汤/招牌菜额外恢复 +${charmHealBonus()} 精神`;
    return `红烛不消耗概率 ${eff}% · 招魂成功率 +${eff}% · 钥匙暗格招牌菜概率 +${(Math.max(0, eff) * 0.3).toFixed(1)}%`;
  }
  function allocateAttr(k) {
    const def = D.ATTRS.find(a => a.id === k); if (!def) return { ok: false };
    if (calcLevel() < 2) { A.ui('deny'); showToast('属性加点尚未解锁', 'red', '完成「看电视」升到 Lv.2 后解锁。'); return { ok: false, reason: 'locked' }; }
    if ((state.progress.attrPoints || 0) < 1) { A.ui('deny'); showToast('没有可分配的属性点', 'red', '升级会获得属性点——分配后会立刻生效。'); return { ok: false, reason: 'points' }; }
    if (state.attrs[k] >= def.max) { A.ui('deny'); showToast(def.name + ' 已达上限', 'teal', ''); return { ok: false, reason: 'max' }; }
    state.attrs[k] = Math.min(def.max, state.attrs[k] + 1);
    state.progress.attrPoints--; state.stats.attrAllocated = (state.stats.attrAllocated || 0) + 1;
    A.ui('good'); playItemFx('gold', def.glyph, def.name + ' +1');
    const detail = (k === 'charm' ? `魅力 ${state.attrs.charm}（有效 ${effectiveAttr('charm')}）· ` : `${def.name} ${effectiveAttr(k)} · `) + attrEffectSummary(k);
    showToast(`${def.name} +1 → 立刻生效`, 'gold', detail);
    saveGame(false); updateHUD(true);
    return { ok: true, attr: k, value: state.attrs[k], effective: effectiveAttr(k), left: state.progress.attrPoints };
  }
  function upgradeSkill(id) {
    const def = skillDef(id); if (!def) return { ok: false };
    const cur = skillLevel(id);
    if (cur <= 0) { A.ui('deny'); showToast(def.name + ' 尚未解锁', 'red', '推进对应剧情后才能在技能面板中强化。'); return { ok: false, reason: 'locked' }; }
    if (cur >= def.levels.length) { A.ui('deny'); showToast(def.levels[cur - 1].name + ' 已满级', 'teal', ''); return { ok: false, reason: 'max' }; }
    const next = def.levels[cur]; const cost = Number(next.cost) || 1;
    if ((state.progress.skillPoints || 0) < cost) { A.ui('deny'); showToast('技能点不够', 'red', `升级「${next.name}」需要 ${cost} 点技能点（现有 ${state.progress.skillPoints}）`); return { ok: false, reason: 'points', cost }; }
    state.progress.skillPoints -= cost; state.skills[id] = cur + 1; state.stats.skillsUpgraded = (state.stats.skillsUpgraded || 0) + 1;
    A.ui('good'); playItemFx('teal', def.glyph, '技能升级 · ' + next.name);
    showToast(`技能升级：${next.name}`, 'gold', next.effect);
    saveGame(false); updateHUD(true);
    return { ok: true, skill: id, level: cur + 1, left: state.progress.skillPoints };
  }
  function assignSkillSlot(id, slot) {
    const def = skillDef(id); if (!def || def.kind !== 'active' || skillLevel(id) <= 0) return { ok: false };
    slot = Number(slot) === 1 ? 1 : 0;
    if (slot === 1 && calcLevel() < 4) { A.ui('deny'); showToast('第二技能槽尚未解锁', 'red', 'Lv.4「资深调查员」解锁 R 键技能槽。'); return { ok: false, reason: 'locked' }; }
    const slots = state.skillSlots.slice();
    if (slots[slot] === id) return { ok: true }; // 已在该槽
    const other = slots.indexOf(id);
    if (other >= 0) { slots[other] = slots[slot]; slots[slot] = id; }
    else {
      // 替换当前槽位；若另一槽位变成重复，则兜底放一个可用的基础技能
      slots[slot] = id;
      if (slots[0] === slots[1]) slots[1 - slot] = (id === 'acting' ? 'cooking' : 'acting');
    }
    state.skillSlots = slots; A.ui('click'); showToast(`${def.name} 已装入技能槽「${slot === 0 ? 'Q' : 'R'}」`, 'teal', '按对应按键释放主动技能；可在档案的技能面板随时更换。');
    saveGame(false); updateHUD(true);
    return { ok: true, slots };
  }
  function useSkill(id, opts) {
    opts = opts || {};
    const def = skillDef(id); if (!def || def.kind !== 'active') return { ok: false, reason: 'not-active' };
    const lv = skillLevel(id); if (lv <= 0) { A.ui('deny'); showToast(def.name + ' 尚未解锁', 'red', ''); return { ok: false, reason: 'locked' }; }
    const now = Date.now(), cdKey = 'skill:' + id, left = cooldownLeft(cdKey);
    if (left > 0) { if (!opts.silent) { A.ui('deny'); showToast(skillName(id) + ' 冷却中', 'teal', `还需 ${left} 秒`); } return { ok: false, reason: 'cooldown', left }; }
    const lvlNow = calcLevel();
    let title = '', sub = '', glyph = def.glyph, fx = 'teal', kind = 'teal';
    if (id === 'acting') {
      const dur = [20000, 25000, 30000][lv - 1], mult = [0.75, 0.60, 0.45][lv - 1];
      runtime.buffs.acting = { until: now + dur, mult, level: lv };
      setCooldown(cdKey, skillCooldownMs('acting', lv));
      A.ui('good'); fx = 'violet'; title = '入戏 · ' + skillName('acting');
      sub = `${dur / 1000} 秒内无面鬼察觉范围 ×${mult} · 演出/试镜失误伤害 -${[15, 25, 35][lv - 1]}% · 冷却 ${Math.round(skillCooldownMs('acting', lv) / 1000)} 秒`;
    } else if (id === 'cooking') {
      if (state.currency < 1) { A.ui('deny'); showToast('连 1 点香火都没有，生不了火', 'red', '拾取回响或完成任务可获得香火。'); return { ok: false, reason: 'no-currency' }; }
      state.currency -= 1; const gain = [16, 24, 34][lv - 1], b = state.sanity;
      state.sanity = Math.min(maxSanity(), state.sanity + gain); setCooldown(cdKey, skillCooldownMs('cooking', lv));
      A.ui('pickup'); title = '下厨 · ' + skillName('cooking');
      sub = `香火 -1（剩 ${state.currency}）· 精神 +${round(state.sanity - b)}（${round(state.sanity)} / ${maxSanity()}）· 安神汤/招牌菜额外 +${lv * 2}`;
    } else if (id === 'zhaohun') {
      const chance = Math.min(95, 45 + (lv - 1) * 10 + Math.max(0, effectiveAttr('luck')));
      const success = Math.random() * 100 < chance;
      setCooldown(cdKey, skillCooldownMs('zhaohun', lv));
      if (success) {
        const bonus = 2 + lvlNow + (lv >= 3 ? 2 : 0); state.currency += bonus;
        runtime.revealUntil = now + 20000; runtime.stunUntil = Math.max(runtime.stunUntil || 0, now + (lv >= 2 ? 8000 : 6000));
        try { A.relic(); } catch (e) { __wdbg(e); }
        fx = 'gold'; kind = 'gold'; title = '招魂 · 游魂应声而来';
        sub = `成功率 ${chance}% · 香火 +${bonus} · 本层回响显形 20 秒 · 震慑无面鬼 ${lv >= 2 ? 8 : 6} 秒`;
      } else {
        state.sanity = Math.max(0, state.sanity - 4);
        A.ui('fail'); fx = 'red'; kind = 'red'; title = '招魂 · 没有回应';
        sub = `成功率 ${chance}% · 精神 -4（${round(state.sanity)} / ${maxSanity()}）· 楼道里只有你自己的回声`;
      }
    } else if (id === 'touch') {
      const gain = [24, 32, 42][lv - 1], b = state.sanity;
      state.sanity = Math.min(maxSanity(), state.sanity + gain);
      runtime.stunUntil = Math.max(runtime.stunUntil || 0, now + [10000, 12000, 15000][lv - 1]);
      if (lv >= 3) state.currency += 1;
      setCooldown(cdKey, skillCooldownMs('touch', lv));
      try { A.relic(); } catch (e) { __wdbg(e); }
      fx = 'gold'; kind = 'gold'; title = '触摸灵魂深处的秘密';
      sub = `精神 +${round(state.sanity - b)}（${round(state.sanity)} / ${maxSanity()}）· 无面鬼被震慑 ${[10, 12, 15][lv - 1]} 秒` + (lv >= 3 ? ' · 香火 +1' : '') + ` · 当前目标：${getObjective()}`;
    } else return { ok: false, reason: 'unknown' };
    state.stats.skillsUsed = (state.stats.skillsUsed || 0) + 1;
    playItemFx(fx, glyph, title);
    showToast(title, kind, sub);
    saveGame(false); updateHUD(true);
    return { ok: true, skill: id, level: lv, message: title, detail: sub, cooldown: cooldownLeft(cdKey) };
  }
  function useSkillSlot(slot, force) {
    if (!force && (ui.screen !== 'playing' || ui.modal || ui.dialog)) return { ok: false, reason: 'busy' };
    slot = Number(slot) === 1 ? 1 : 0;
    if (slot === 1 && calcLevel() < 4) { A.ui('deny'); showToast('第二技能槽尚未解锁', 'red', 'Lv.4「资深调查员」解锁 R 键技能槽。'); return { ok: false, reason: 'locked' }; }
    const id = (state.skillSlots && state.skillSlots[slot]) || 'acting';
    return useSkill(id);
  }

  // ============================================================
  // 目标与 HUD
  // ============================================================
  function pendingReports() {
    const f = state.flags, out = [];
    const blocked = k => (window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, k) : '');
    if (f.meng_truth && !f.case_meng && !blocked('meng')) out.push('meng');
    if (f.eight_song && !f.case_forest && !blocked('forest')) out.push('forest');
    if (f.ying_clues && !f.goldfish && !blocked('ying')) out.push('ying');
    if (f.case_meng && f.case_forest && f.case_yingyue && !f.real_truth && !blocked('final')) out.push('final');
    return out;
  }
  function hasPendingReport() { return pendingReports().length > 0; }
  function deepObjective() {
    const f = state.flags, n = patchesCount();
    if (!f.tv_done) return f.know_wei_wish ? '在1044客厅，完成新手任务「看电视」' : '退出游戏，去北街21号院问问魏有福的父亲';
    if (!f.meng_truth) {
      if (!f.fuse_done) return '去三楼1031，帮孟诗换好保险丝';
      if (!f.talisman_given) return '再和1031的孟诗聊聊';
      if (!f.chenchen_saved) return '去对面1034，把晨晨找回来';
      return '回1031，听孟诗说出上锁卧室的秘密';
    }
    if (!f.no_look_done) return '往五楼走：四楼与五楼之间的楼梯转角……不要回头';
    if (!f.xq_friend) return '去1052，赴徐琴的饭局';
    if (!f.six_explored) return '探索六楼：清空1064与1062，再搜查1061/1063';
    if (!f.mirror_done) return '去七楼1074，触碰那面等身镜';
    if (!f.yingyue_done) {
      if (!f.ying_clues) return '去八楼1084，查清瞳屋的三条线索';
      if (!f.goldfish) return '退出游戏，把应月的线索告诉厉雪';
      return '带着鱼缸回1084，交给应月';
    }
    if (!f.warden_done) return n < 5 ? `找回散落的拼图（${n}/7）：六楼杂物柜、瞳屋……` : '去九楼1091，接受楼长的试炼';
    if (!f.map_unlocked) return '去十楼1101，看看楼长旧居';
    if (!f.family_restored) return n >= 7 ? '带着七块拼图，回到1044最深处卧室' : `找回剩余的拼图（${n}/7）`;
    if (!f.real_truth) return '退出游戏，回派出所找厉雪收网';
    return '回到1044，打开黑盒，做出最后的选择';
  }
  function realObjective() {
    const f = state.flags;
    if (!f.visited_apt) return f.know_wei_wish ? '回到出租屋，戴上头盔进入《完美人生》' : '去北街21号院，拜访魏有福的父亲（或回出租屋戴上头盔）';
    const r = pendingReports();
    if (r.length) {
      const map = { meng: '去幸福路派出所找厉雪：汇报孟诗的发现', forest: '去幸福路派出所找厉雪：汇报八号的短歌', ying: '去幸福路派出所找厉雪：汇报应月的线索', final: '去幸福路派出所找厉雪：收网 · 双生花' };
      return map[r[0]];
    }
    if (f.family_restored && f.real_truth) return '回到出租屋，戴上头盔，回1044打开黑盒';
    return '回到出租屋，戴上头盔，继续探索一号公寓';
  }
  function getObjective() { return state.map === 'apartment' ? deepObjective() : realObjective(); }

  function updateEquipHud() {
    const w = window.GameFusionRules ? window.GameFusionRules.getWeapon(state) : { id: 'bare', dur: 0, def: { name: '徒手', durability: 0 } };
    const nm = $('equipWeaponName'), du = $('equipWeaponDur');
    if (nm) nm.textContent = w.def ? w.def.name : '徒手';
    if (du) du.textContent = w.id === 'bare' ? '—' : (w.dur || 0) + '/' + (w.def.durability || 0);
    for (const id of ['candle', 'soup', 'special', 'ring', 'talisman']) { const el = $('equipCount_' + id); if (!el) continue; let n = state.inventory[id] || 0; if (id === 'ring') n = state.equipped.ring === 'ring' ? 1 : 0; if (id === 'talisman') n = (state.flags.talisman_given && !state.flags.talisman_broken && state.equipped.amulet === 'talisman') ? 1 : 0; el.textContent = String(n); }
    const pop = $('equipPop');
    if (pop && !pop.classList.contains('hidden')) {
      const defs = (D.WEAPONS || {});
      const items = [{ uid: '', name: '徒手', tierName: '初始', damage: 4, dur: 0, max: 0 }];
      for (const inst of state.weapons || []) { const def = defs[inst.id]; if (!def || !def.damage || def.kind === 'relic' || inst.dur <= 0) continue; items.push({ uid: inst.uid, name: def.name, tierName: def.tierName, damage: def.damage, dur: inst.dur, max: def.durability, tier: def.tier }); }
      pop.innerHTML = items.map(it => `<button class="equip-pick ${it.uid === (state.equipped.weapon || '') ? 'active' : ''} ${it.tier || ''}" data-action="equip-pick" data-uid="${esc(it.uid)}"><b>${esc(it.name)}</b><small>${esc(it.tierName || '')} · 伤害 ${it.damage}${it.max ? ' · 耐久 ' + it.dur + '/' + it.max : ''}</small></button>`).join('');
    }
  }
  function cycleWeapon(dir) {
    if (!combat || ui.modal || ui.dialog || (driving && driving.isActive && driving.isActive())) return;
    const defs = D.WEAPONS || {};
    const list = [''].concat((state.weapons || []).filter(w => defs[w.id] && defs[w.id].damage > 0 && defs[w.id].kind !== 'relic' && w.dur > 0).map(w => w.uid));
    if (list.length <= 1) { showToast('没有其他可用武器', 'teal', '在背包的武器栏中装备或修理武器。'); return; }
    const cur = list.indexOf(state.equipped.weapon || ''); const next = list[(cur + (dir < 0 ? list.length - 1 : 1)) % list.length];
    combat.equipWeapon(next); updateEquipHud();
  }

  function updateHUD(force) {
    if ((ui.screen !== 'playing' && ui.screen !== 'dialog') && !force) return;
    try { syncGrowth(); } catch (e) { console.warn('成长同步失败', e); }
    const loc = locationInfo();
    const kicker = hud.querySelector('.hud-kicker'); if (kicker) kicker.textContent = state.map === 'apartment' ? '里世界 · 当前楼层' : '表世界 · 新沪老城区';
    $('zoneName').textContent = loc.name; $('zoneSub').textContent = loc.sub; $('clock').textContent = formatClock(state.worldMinutes);
    $('objectiveText').textContent = getObjective();
    const objSmall = hud.querySelector('.hud-objective small'); if (objSmall) objSmall.textContent = '当前目标';
    $('sanityNum').textContent = String(round(state.sanity)); $('batteryNum').textContent = String(round(state.battery));
    $('sanityFill').style.width = clamp(state.sanity / maxSanity() * 100, 0, 100) + '%'; $('batteryFill').style.width = clamp(state.battery / state.batteryMax * 100, 0, 100) + '%';
    const pips = D.PATCHES.map(p => state.flags[p.flag] ? '◆' : '◇').join(' ');
    const pi = $('relicPips'); pi.textContent = pips; pi.title = `人体拼图 ${patchesCount()} / 7`;
    $('currencyText').textContent = `现金 ¥${Math.floor((state.career && state.career.cash) || 0).toLocaleString('zh-CN')} · 香火 ${state.currency}`;
    // 成长信息：等级 / 可分配点数 / 技能栏
    const lvNow = calcLevel();
    const hl = $('hudLevel'); if (hl) hl.textContent = `Lv.${lvNow} ${levelTitle(lvNow)}`;
    const hp = $('hudPoints'); if (hp) { hp.textContent = `属性点 ${state.progress.attrPoints || 0} · 技能点 ${state.progress.skillPoints || 0}`; hp.style.color = (state.progress.attrPoints || state.progress.skillPoints) > 0 ? '#ffe0a6' : ''; }
    { const ab = $('hudAttrBadge'); if (ab) { const n = state.progress.attrPoints || 0; ab.textContent = n > 0 ? String(n) : ''; ab.classList.toggle('hidden', n <= 0); } }
    ['skillSlot0', 'skillSlot1'].forEach((id, slot) => {
      const el = $(id); if (!el) return;
      const btn = el.parentElement; if (btn) btn.classList.remove('cooling', 'buff');
      if (slot === 1 && lvNow < 4) { el.textContent = 'Lv.4 解锁技能槽'; if (btn) { btn.classList.add('locked'); btn.classList.remove('locked-on'); } return; }
      if (btn) btn.classList.remove('locked');
      const sid = state.skillSlots[slot]; const sx = skillDef(sid); if (!sx) { el.textContent = '—'; return; }
      const left = cooldownLeft('skill:' + sid);
      el.textContent = sx.name + (left > 0 ? ` · ${left}s` : '');
      if (btn && left > 0) btn.classList.add('cooling');
      if (btn && buffActive('acting') && sid === 'acting') btn.classList.add('buff');
    });
    const ls = $('lightState'); ls.textContent = lightOn() ? '手电 开' : '手电 关'; ls.classList.toggle('on', lightOn());
    const hideLvNow = skillLevel('hide');
    $('stealthState').textContent = state.crouch ? (hideLvNow > 0 ? `捉迷藏 Lv.${hideLvNow} · 潜行` : '潜行') : '站立';
    { const vs = $('viewState'); if (vs) { vs.textContent = runtime.viewMode === 'third' ? '第三人称' : '第一人称'; vs.classList.toggle('on', runtime.viewMode === 'third'); vs.title = '按 V 切换第一 / 第三人称视角'; } }
    const cs = $('charmState'); const rr = ringState();
    if (rr) { cs.textContent = `戒指 · ${rr}`; cs.classList.remove('hidden'); cs.classList.toggle('cold', rr === '冻痛' || rr === '刺骨'); }
    else if (state.flags.talisman_given && !state.flags.talisman_broken && state.equipped.amulet === 'talisman') { cs.textContent = '护身符 · 在身'; cs.classList.remove('hidden', 'cold'); }
    else cs.classList.add('hidden');
    // 增益状态胶囊
    const bs = $('buffState');
    if (bs) {
      let bt = '';
      const nowMs = Date.now();
      if (runtime.guardUntil > nowMs) bt = `护身 ${Math.ceil((runtime.guardUntil - nowMs) / 1000)}s`;
      else if (buffActive('acting')) bt = `入戏 ${buffLeft('acting')}s`;
      else if (buffActive('touch')) bt = `触摸灵魂 ${buffLeft('touch')}s`;
      else if (runtime.revealUntil > nowMs) bt = `回响显形 ${Math.ceil((runtime.revealUntil - nowMs) / 1000)}s`;
      else if (runtime.stunUntil > nowMs) bt = `震慑 ${Math.ceil((runtime.stunUntil - nowMs) / 1000)}s`;
      else if (runtime.decoy && runtime.decoy.until > nowMs) bt = `血蛹诱饵 ${Math.ceil((runtime.decoy.until - nowMs) / 1000)}s`;
      if (bt) { bs.textContent = bt; bs.classList.remove('hidden'); bs.classList.add('on'); } else bs.classList.add('hidden');
    }
    updateVoiceTag();
    if (chaseAlert) chaseAlert.classList.toggle('hidden', !runtime.chase);
    // 玩家生命条：始终可见（不依赖是否进入战斗）
    const msNow = maxSanity(), sanNow = Math.max(0, Math.min(msNow, state.sanity || 0));
    const vf = $('vitalFill'), vn = $('vitalNum'), vh = $('vitalHud');
    if (vf) vf.style.width = (msNow > 0 ? sanNow / msNow * 100 : 0).toFixed(1) + '%';
    if (vn) vn.textContent = Math.round(sanNow) + ' / ' + Math.round(msNow);
    if (vh) { vh.classList.toggle('low', sanNow / Math.max(1, msNow) < .3); vh.classList.toggle('driving-vital', !!(driving && driving.isActive && driving.isActive())); }
    updateEquipHud();
    if (fusion) { try { fusion.updateHUD(state, runtime); } catch (e) { console.warn('融合版 HUD 更新失败', e); } }
    if (combat) { try { combat.updateHUD(); } catch (e) { console.warn('战斗 HUD 更新失败', e); } }
    if (phone) { try { phone.updateHUD(state); } catch (e) { console.warn('手机 HUD 更新失败', e); } }
    if (stage) stage.classList.toggle('skin-real', state.map === 'realworld' || state.map === 'indoor');
    if (ui.screen === 'playing' || ui.screen === 'dialog') hud.classList.remove('hidden'); else hud.classList.add('hidden');
  }

  // ============================================================
  // 对话系统
  // ============================================================
  function updateVoiceTag() {
    const el = $('dialogVoice'); if (!el) return;
    const on = !!(V && V.enabled);
    el.textContent = '语音 · ' + (on ? '开' : '关');
    el.classList.toggle('off', !on);
  }
  function speakDialogLine(d) {
    if (!V || !d) return;
    const l = lineOf(d);
    try { d.voiceMode = V.speak(l.s, l.t) || 'off'; } catch (e) { d.voiceMode = 'off'; }
    d.blipT = 0; updateVoiceTag();
  }
  function lineOf(d) { const l = d.lines[d.index]; return typeof l === 'string' ? { s: d.speaker, t: l } : { s: l.s || d.speaker, t: l.t || '' }; }
  function renderDialogLine() {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d); dialogSpeaker.textContent = l.s; dialogText.textContent = l.t.slice(0, Math.floor(d.shown));
    const btn = $('dialogNext'); if (btn) btn.style.opacity = d.shown >= l.t.length ? '1' : '0.35';
  }
  function startDialog(speaker, lines, onEnd) {
    if (pointerLocked && use3D && ui.screen === 'playing') runtime.wantResumeLock = true;
    releasePointerLock();
    const ls = (lines || []).map(x => typeof x === 'string' ? { s: speaker, t: x } : x);
    ui.dialog = { speaker, lines: ls.length ? ls : [{ s: speaker, t: '' }], index: 0, shown: 0, onEnd: onEnd || null, voiceMode: 'off', blipT: 0 };
    ui.screen = 'dialog'; clearKeys(); runtime.prompt = null;
    dialogBox.classList.remove('hidden'); renderDialogLine(); speakDialogLine(ui.dialog); A.ui('open');
  }
  function updateDialog(dt) {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d);
    if (d.shown < l.t.length) {
      d.shown = Math.min(l.t.length, d.shown + dt * 58); renderDialogLine();
      // 没有中文 TTS 时的降级：逐字显示过程中按角色音色发出短音
      if (d.voiceMode === 'blip') { d.blipT = (d.blipT || 0) - dt; if (d.blipT <= 0) { d.blipT = 0.085; try { if (V && A.blip) A.blip(V.blipFor(l.s)); } catch (e) { __wdbg(e); } } }
    }
  }
  function advanceDialog() {
    const d = ui.dialog; if (!d) return;
    const l = lineOf(d);
    if (d.shown < l.t.length) { d.shown = l.t.length; renderDialogLine(); return; }
    if (d.index + 1 < d.lines.length) { d.index++; d.shown = 0; A.ui('click'); renderDialogLine(); speakDialogLine(d); return; }
    endDialog();
  }
  function endDialog() {
    const d = ui.dialog; if (!d) return;
    try { if (V) V.stop(); } catch (e) { __wdbg(e); }
    dialogBox.classList.add('hidden'); dialogText.textContent = ''; ui.dialog = null;
    if (ui.screen === 'dialog') ui.screen = 'playing';
    A.ui('close'); clearKeys();
    if (d.onEnd) { try { d.onEnd(); } catch (e) { console.error('对话回调出错', e); showToast('剧情回调出错：' + e.message, 'red'); } }
    updateHUD(true);
    // 若对话回调又打开了下一段对话或选择框，这里会自动跳过；等真正回到可操作状态时再接回鼠标锁定
    maybeResumePointerLock();
  }

  // ============================================================
  // 模态框：选择 / 确认 / 暂停 / 手记 / 地图 / 帮助 / 回廊 / 商店 / 结局
  // ============================================================
  function openModal(obj) {
    if (obj && MANAGEMENT_PANELS.includes(obj.type) && state && !canOpenManagementPanel(obj.type)) {
      try { A.ui('deny'); } catch (e) { __wdbg(e); }
      showToast('这里不能办理该业务', 'amber', '请先前往对应房屋（例如小剧场/车行/研发楼/旧书店/出租屋等），进入 3D 室内后走到柜台、设备或档案架旁按 E 办理。今日待办里只显示状态与「前往」按钮。');
      return;
    }
    if ((obj.type === 'dayplan' || obj.type === 'prep') && state && state.fusion) state.fusion.strictCycle = true;
    if (pointerLocked && use3D && ui.screen === 'playing') runtime.wantResumeLock = true;
    releasePointerLock();
    if (obj.type === 'choice') ui.collapsed = null;
    ui.modal = Object.assign({}, obj);
    clearKeys(); runtime.prompt = null; runtime.nearest = null;
    renderModal(); modalLayer.classList.remove('hidden');
    modalLayer.classList.toggle('docked', isDockedModal(ui.modal));
    { const mpDock = document.getElementById('mpDock'); if (mpDock) mpDock.style.display = isDockedModal(ui.modal) ? 'none' : ''; }
    document.body.classList.toggle('mp-event-open', isDockedModal(ui.modal));
    updateEventChip();
    if (!obj.silent) A.ui('open');
  }
  function closeModal(silent) {
    if (!ui.modal) return;
    const m = ui.modal; ui.modal = null;
    if (m.type === 'mirror') ui.mirror = null;
    if (m.type === 'trial') ui.trial = null;
    modalLayer.classList.add('hidden'); modalLayer.classList.remove('docked'); modalCard.innerHTML = ''; modalCard.className = 'modal-card'; clearKeys();
    { const mpDock = document.getElementById('mpDock'); if (mpDock) mpDock.style.display = ''; }
    document.body.classList.remove('mp-event-open');
    if (m.type === 'avatarPreview') { try { if (window.GameAvatarPreview) window.GameAvatarPreview.stop(); } catch (e) { __wdbg(e); } }
    if (m.type === 'choice') updateEventChip();
    if (!silent) A.ui('close'); runtime.hudT = 0; updateHUD(true);
    // 延迟到当前事件处理结束：选择框关闭后常会紧接着进入下一段对话或另一个模态框，避免闪烁式抢锁
    setTimeout(maybeResumePointerLock, 0);
  }
  function showChoice(spec) {
    openModal({ type: 'choice', spec, silent: !!ui.modal && ui.modal.type === 'choice' });
  }
  // —— 非阻塞事件面板：收起后事件仍在进行，可按 X 重新展开；对话同理可收起 ——
  function updateEventChip() {
    const chip = $('eventChip'); if (!chip) return;
    if (ui.collapsed && ui.collapsed.type === 'choice') {
      const s = ui.collapsed.spec || {};
      chip.textContent = '待处理事件：' + (s.title || s.kicker || '选择') + ' · 按 X 展开';
      chip.classList.remove('hidden');
    } else chip.classList.add('hidden');
  }
  function collapseChoice() {
    if (!ui.modal || !isDockedModal(ui.modal)) return;
    ui.collapsed = ui.modal; ui.modal = null;
    modalLayer.classList.add('hidden'); modalLayer.classList.remove('docked');
    modalCard.innerHTML = ''; modalCard.className = 'modal-card'; clearKeys();
    try { A.ui('close'); } catch (e) { __wdbg(e); }
    runtime.hudT = 0; updateEventChip(); updateHUD(true);
    showToast('事件面板已收起', 'teal', '你仍然可以自由行动；按 X 或点顶部提示可重新展开，事件不会自动消失。');
  }
  function restoreChoice() {
    if (ui.modal || !ui.collapsed) return;
    if (ui.screen === 'dialog' || ui.screen === 'ending' || ui.screen === 'title' || ui.screen === 'intro') return;
    ui.modal = ui.collapsed; ui.collapsed = null;
    renderModal(); modalLayer.classList.remove('hidden'); modalLayer.classList.add('docked'); updateEventChip();
    try { A.ui('open'); } catch (e) { __wdbg(e); }
    updateHUD(true);
  }
  function discardCollapsed() { ui.collapsed = null; updateEventChip(); }
  function dismissDialog() {
    const d = ui.dialog; if (!d) return;
    try { if (V) V.stop(); } catch (e) { __wdbg(e); }
    dialogBox.classList.add('hidden'); dialogText.textContent = ''; ui.dialog = null; ui.keys = {};
    if (ui.screen === 'dialog') ui.screen = 'playing';
    try { A.ui('close'); } catch (e) { __wdbg(e); }
    const cb = d.onEnd;
    if (cb) { try { cb(); } catch (e) { console.error('对话回调出错', e); } }
    updateHUD(true); maybeResumePointerLock();
  }
  function openConfirm(opts) { openModal({ type: 'confirm', title: opts.title, body: opts.body, confirmLabel: opts.confirmLabel || '确定', danger: !!opts.danger, confirmAction: opts.confirmAction || '', onConfirm: opts.onConfirm || null }); }

  function modalHead(kicker, title, sub, closable) {
    return `<div class="modal-head"><div><div class="mh-kicker">${esc(kicker || '')}</div><h2>${esc(title || '')}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${closable === false ? '' : '<button class="modal-x" data-action="close-modal" aria-label="关闭">×</button>'}</div>`;
  }
  function choiceHTML(m) {
    const s = m.spec;
    const opts = s.choices.map((c, i) => `<button class="choice-btn ${c.true ? 'true-choice' : ''}" data-action="choice-pick" data-index="${i}" ${c.disabled ? 'disabled' : ''}><span class="choice-num">${i + 1}</span><span class="choice-body"><strong>${esc(c.label)}</strong>${c.desc ? `<em>${esc(c.desc)}</em>` : ''}</span></button>`).join('');
    return modalHead(s.kicker || '选择', s.title || '', s.sub || '', !s.lockClose) + `<div class="modal-body"><div class="choice-text">${nl2br(s.body || '')}</div><div class="choice-list">${opts}</div><div class="choice-dock-note"><span>${s.lockClose ? '事件进行中：世界没有暂停，WASD 可自由移动' : '世界没有暂停，可自由移动'} · 数字键选择</span><span class="choice-dock-btns"><button data-mp-action="help" title="联机模式下向队友求援并共享画面">🆘 求援</button><button data-action="collapse-choice">收起（X）</button></span></div></div>${s.foot ? `<div class="modal-foot"><span class="foot-note">${esc(s.foot)}</span></div>` : ''}`;
  }
  function confirmHTML(m) {
    return modalHead('请确认', m.title || '确认', '', true) + `<div class="modal-body"><div class="confirm-body">${nl2br(m.body || '')}</div></div><div class="modal-foot"><span class="foot-note">此操作不会影响结局图鉴</span><div class="foot-actions"><button class="ghost-btn" data-action="close-modal">取消</button><button class="solid-btn ${m.danger ? 'danger' : ''}" data-action="confirm-accept">${esc(m.confirmLabel)}</button></div></div>`;
  }
  function helpHTML() {
    return modalHead('Perfect Life · 一号公寓', '生存须知', '《我的治愈系游戏》前一百章 · 非商业同人互动作品', true) + `<div class="modal-body"><div class="help-grid">
      <div class="help-block"><h4>我的邻居们 · N</h4><p>搜索得零件，搜索或夜间异常后按 N 看便条。每晚可送礼、交委托各一次，信任满 20 可求助一次。1044 床边按 N 修门轴、台灯、抽屉或制作安神汤。离开公寓时结算，关系和修缮随个人存档保留。</p><p>3D 房内关门后按住 P 看猫眼。1044 床头柜前 K 拉开或关闭抽屉，O 拾取或检视照片，床右黑盒前 K 解锁。</p></div>
      <div class="help-block"><h4>活着的公寓</h4><p>靠近房间南侧衣柜或 1044 床按 Z，静止翻找两秒，搜刮会惊动巡夜者。H 躲入或离开，按住 L 屏息最多六秒。门边 G 开关门，C 蹲下可轻推；远离门按 G 向前投瓶。雨夜降低声响，回声放大声响，鬼吹灯后可按 F 重开。剧情危险时以事件面板为准。</p></div>
      <div class="help-block"><h4>继续游戏</h4><p>读档按存档中的闸门状态检查站位，位置被阻挡时返回该地图出生点。</p></div><div class="help-block"><h4>第一人称 3D 大世界</h4><p><b>点击画面锁定鼠标</b>：移动鼠标环视，<b>W/S</b> 前进/后退，<b>A/D</b> 横移，<b>Shift</b> 奔跑，<b>C</b> 蹲下。准星朝向目标按 <b>E</b> 交互。打开手记、地图、背包或对话时鼠标自动释放，关闭后自动重新锁定；若浏览器拒绝锁定，可按住左键拖动环视（暂停菜单可按 0.30×–2.50× 调鼠标灵敏度）。<b>X</b> 可收起事件面板或对话（顶部会出现提示条，世界不暂停、仍可 <b>WASD</b> 移动，再按 X 展开）；右侧停靠的选择面板可直接用鼠标或数字键 1–9 决定。按 <b>V</b>（或暂停菜单）可切换 <b>第一人称 / 第三人称</b>：第三人称下镜头位于角色后上方并自动避让墙体/家具，能看到自己当前选择的形象（荷花少女会播放真实骨骼动画）与动作，适合看角色与走位。</p></div>
      <div class="help-block"><h4>背包与全部道具</h4><p>按 <b>B</b>（或点 HUD 上的「背包」）打开背包：消耗品、装备、奇物、拼图分栏陈列。红烛、安神汤、招牌菜仍可按 <b>1/2/3</b> 快捷使用；<b>4</b> 释放戒指的「灵视脉冲」，<b>5</b> 握紧护身符。房东的戒指/钥匙、人蛹、护身符、工作证、合照、鱼缸、课后作业、剧本都有实际效果：读冷却、看方位、临时开闸门、掷饵引鬼、增伤减伤、换取香火等。</p></div>
      <div class="help-block"><h4>等级与可分配属性点</h4><p>完成六个主线里程碑依次升到 <b>Lv.1–7</b>，每次升级立刻获得 <b>2 点可分配属性点 + 1 点技能点</b>。在 <b>Tab 手记 → 档案</b> 里加点：<b>体力</b>提高精神上限、移速与抗追逐；<b>脑力</b>延长镜神展示时间、省电、减少解谜失误；<b>魅力</b>降低灶台价格、提高餐食恢复；<b>幸运</b>提高额外香火、红烛不消耗与招魂成功率。等级还会真实解锁：Lv.2 装备栏与加点、Lv.3 444 聊天室与回响感知 +15%、Lv.4 第二技能槽与省电、Lv.5 精神上限 +10 与冷却 -10%、Lv.6 公寓缓慢回神与移速、Lv.7 全属性 +2。</p></div>
      <div class="help-block"><h4>四项主动 / 被动技能</h4><p>按 <b>Q</b> 释放技能槽一，达到 Lv.4 后按 <b>R</b> 释放技能槽二；可在档案的「技能」面板用技能点把演技、厨艺、捉迷藏、镜神的祝福、孩子王、招魂、触摸灵魂、午夜屠夫从 Lv.1 强化到 Lv.3，并把主动技能装进 Q/R 槽。演技=入戏降察觉；厨艺=耗 1 香火回精神；招魂=概率得香火、显形回响、震慑无面鬼；触摸灵魂=回精神并震慑；午夜屠夫=加速与被抓时反震。</p></div>
      <div class="help-block"><h4>手电、戒指与追逐</h4><p><b>F</b> 开关手电；只有手电锥光能照出「回响」，按 <b>E</b> 拾取。离鬼怪越近，房东的戒指越冷（微凉→发寒→刺骨→冻痛）。按 <b>1</b> 红烛续灯，按 <b>4</b> 灵视脉冲可直接读出鬼的方位、距离与状态。奔跑更响更快，蹲下与「入戏」能缩小察觉范围；被追上会在 1044 旧床惊醒并扣精神。<br><b>危险临场规则：</b>①看电视必须坐回 1044 沙发、面向电视看完（单人 16 秒 / 双人 20 秒；中途离座约 1.9 秒宽限后怨灵暴动，变大变快必杀）；②被追时躲进左侧或右侧房间会触发「它就在门外」——禁止开门、禁止走出房间，坚守 12 秒等它离开即可，按 E/点开门/踏出房门都会死；③「不要回头」中点击回头即死。死亡会播放专属过场、记入死亡次数，并在 1044 旧床以 50 精神醒来，可继续重试。<br><b>双人联机：</b>先运行「开始联机.bat」。打开标题界面「联机模式 · 双人」会自动搜索同一局域网里运行本游戏的附近设备：一方点「让附近设备找到我」，另一方在「附近设备」列表点「⚡ 一键匹配」即直接配对并一起进入游戏；也可仍用「4 位房间号」手动创建/加入（手动创建的房间也会出现在附近设备的「一键加入」里）。游戏内 <b>U</b> 打开聊天、<b>L</b> 发布位置；右侧面板可「求援」（队友接收后实时看到你的画面并高亮建议，最终仍由你选择）、「交换」（面对面约 3 米内，双方报价并都确认后结算）。44 台双人观看需两人各坐一侧沙发一起计时，有人离座触发暴动且靠近队友会连坐。共享进度同步，物品各归各的。玩家形象在开局与暂停/标题可换；<b>荷花少女（nv2）已接入你绑定骨骼与动作的 3D 模型</b>（8 根骨骼），在「玩家形象设置 → 动作预览」可查看待机/行走/奔跑/跳跃/蹲下/蹲行 6 组动作；游戏内 <b>空格</b> 跳跃、<b>C</b> 蹲下（移动时自动蹲行），第三人称按 <b>V</b> 可直接看到自己，联机时队友实时可见（仅表演）。</p></div>
      <div class="help-block"><h4>剧情演出与角色语音</h4><p>关键剧情不再是纯文字：看电视、护身符碎裂、八号短歌、不要回头、徐琴的餐桌、六楼诱饵、镜神、瞳屋、楼长记忆、合魂终章、试镜、收网与三个结局都有专属 <b>Canvas 过场动画</b>（按 <b>空格</b> 跳过，结束后自动淡出）。所有对话都带 <b>角色语音</b>：全量台词由 MiMo 语音合成预先配音、随仓库离线打包（每个角色有专属音色与情绪表演，听得出是谁在说、也听得出他在怕还是在疼）；<b>旁白（叙述文字）只显示不出声</b>，只给人物要说的话配音（整句都是引号对白的人物原话仍会播）。台词表以外的句子回退到浏览器内置中文语音合成，再没有就降级为每个角色不同的程序化音色。可在暂停菜单或对话框右上角开关语音、调整语速。</p></div>
      <div class="help-block"><h4>七块拼图与 444 聊天室</h4><p>七块残躯散落在 2F、3F、6F、8F、9F，可在背包的「拼图」页逐一阅读被害人姓名与故事。升到 <b>Lv.3</b> 并结识黄赢后，里世界凌晨 <b>03:59–04:01</b>（HUD 时钟）按 <b>T</b> 可进入 <b>444 号聊天室</b>；不在时段可在聊天室界面选择「等到凌晨」。真结局需要完成现实调查，并在终章同时打开黑盒的两面。</p></div>
    </div><div class="help-fusion"><h4>融合版 · 室内 / 战斗 / 管理 / 昼夜</h4><p>点击「打车」直达畅通导航，默认选择最近上车点，确认目的地和费用后叫车。车辆遇到前方行人会自动制动，请在路旁候车。</p><p><b>近战与装备栏：</b>屏幕左下常驻生命值（受击扣精神，归零昏厥）；底部装备栏可点击武器槽切换已有武器，也可按 <kbd>[</kbd>/<kbd>]</kbd> 或滚轮切换；<kbd>1</kbd>–<kbd>5</kbd> 快捷使用红烛/安神汤/招牌菜/戒指/护身符。装备武器或使用物品时，第一/第三人称右手会出现对应模型并随轻击、重击、格挡、闪避真实摆动。蹲行未被察觉时从背后偷袭伤害 ×2。怪物头顶常驻姓名、血条与护盾条，并在血条下方显示“剩余 / 上限”精确血量；玩家攻击时会弹出伤害跳字（暴击/重击/偷袭更大更醒目，护盾吸收另显示蓝字）；所有外来畸变主动游荡、攻击并可通过楼梯跨楼层追击，剧情友善 BOSS 在交谈阶段保持可交流，进入屠戮路线或被攻击后开战。攻击悲剧亡魂会永久毁坏对应物证并走屠戮专属结局。</p><p><b>经营必须亲自到房屋室内（Y 只做总览）：</b>按 Y 打开今日待办只查看状态与入夜准备；点“演员事业/居所/车库/店铺/研发/档案/图鉴”只会把你送到对应房屋。必须在 3D 室内走到柜台、展车、摄影机、终端或档案架旁按 E 打开业务面板，才能试镜、买家具/房产/车辆、开店、雇人、立项、研发或归档——在大厅待办点文字或在错误房屋直接派发动作都会被拒绝。按 U 打开独立属性加点面板，把升级获得的点数真实加进体力/脑力/魅力/幸运；按 B 打开背包，背包与 HUD 都会显示当前现金和香火；按 P（或 HUD「手机」）打开手机，打车已收进「畅通导航」：可输入地点/店铺/区域名联想搜索，也可以直接点五片区地图上的区域或站点选目的地，查看路线与「驾车/打车/步行」用时后再点「打车前往」预约；车费按实际道路里程计算并立即从支付通扣款，出租车会按约定时钟沿马路开来接你，走到车旁按 E 上车并在到站后自动下车；「支付通」页随时显示当前现金余额和扣款/退款账单。夜里有路灯、建筑窗灯和月亮照亮街道，18:00–22:00 夜市摊位和人群最热闹，22:00 后逐渐收摊散场。</p><p><b>昼夜、室内与死亡：</b>游戏内时钟 1 秒 = 1.15 游戏分钟，表世界走完整 24 小时：06:00 日出、12:00 蓝天正午、18:00 日落，黄昏/月夜/清晨之间天色、太阳月亮、光照、雾与街灯连续变化；HUD 显示 24 小时制时间与时段。白昼 06:00–23:59，午夜 00:00–04:00 黑盒窗口开启。完成看电视后严格生效，无需先打开今日待办：白昼戴头盔会被拒绝；午夜后仍在现实会在画面顶部显示侵蚀倒计时，到 04:00 仍未赴约触发「黑盒侵蚀」；若在里世界，04:00 仍滞留触发「黑盒抹杀」。两者都会造成永久属性/物品损失并强制回现实清晨。死亡会随机丢失 2–4 件物品、扣 1–2 项属性并加恶念；拼图、文书与剧情信物不掉。五片区 3D 城区每栋房屋与玩家出租屋都有可步行进入的 3D 室内，走到柜台、设备、终端、病床、档案架或游戏头盔旁按 E 直接使用对应玩法或回到街上；驾驶：购车后从车库亲自驾驶同一 3D 世界中的车辆，W/S 油门刹车、A/D 转向、空格手刹漂移、C 视角、H 低速下车。</p></div><div class="help-keys"><span><kbd>鼠标</kbd>第一人称环视（点击画面锁定）</span><span><kbd>WASD</kbd>前进 / 后退 / 横移</span><span><kbd>E</kbd>交互 / 对话 / 进入室内或使用热点</span><span><kbd>F</kbd>手电</span><span><kbd>C</kbd>潜行 / 蹲下</span><span><kbd>空格</kbd>探索时跳跃（镜头或角色起伏）</span><span><kbd>Shift</kbd>奔跑</span><span><kbd>B</kbd>背包</span><span><kbd>P</kbd>手机 / 打车</span><span><kbd>U</kbd>属性加点</span><span><kbd>Q</kbd>/<kbd>R</kbd>主动技能</span><span><kbd>[</kbd>/<kbd>]</kbd>或滚轮 切换武器</span><span><kbd>T</kbd>444 聊天室</span><span><kbd>M</kbd>地图</span><span><kbd>Tab / J</kbd>手记</span><span><kbd>1</kbd>红烛</span><span><kbd>2</kbd>安神汤</span><span><kbd>3</kbd>招牌菜</span><span><kbd>4</kbd>灵视脉冲</span><span><kbd>5</kbd>护身符</span><span><kbd>空格</kbd>跳过过场</span><span><kbd>X</kbd>收起/展开事件或对话</span><span><kbd>U</kbd>联机聊天</span><span><kbd>L</kbd>分享位置</span><span><kbd>V</kbd>第一/第三人称</span><span><kbd>Esc</kbd>暂停</span></div></div>`;
  }
  function galleryHTML() {
    const cards = D.ENDING_META.map(e => { const un = meta.endings.includes(e.id); return `<div class="gallery-card ${un ? 'unlocked' : 'locked'}"><div class="gallery-no">${esc(e.no)}</div><h3>${un ? esc(e.name) : '？？？'}</h3><p>${un ? esc(e.desc) : '尚未抵达的结局。'}</p></div>`; }).join('');
    const su = meta.endings.includes('slaughter');
    const sc = `<div class="gallery-slaughter-card ${su ? 'unlocked' : 'locked'}"><div class="gallery-no">屠戮结局</div><h3>${su ? esc(D.SLAUGHTER_ENDING.title) : '？？？'}</h3><p>${su ? esc(D.SLAUGHTER_ENDING.desc) : '以杀证道，亲手斩断七魂后解锁；与真结局并列收录。'}</p></div>`;
    return modalHead('结局回廊', '你留下了什么？', `原主线结局 ${meta.endings.filter(id => D.ENDINGS[id]).length} / 3 · 屠戮结局 ${su ? '已解锁' : '未解锁'}`, true) + `<div class="modal-body"><div class="gallery-grid">${cards}</div>${sc}<div class="save-line" style="margin-top:18px"><span class="save-dot"></span><span>结局图鉴会随本地存档保留。重新开始不会清空它。</span></div></div>`;
  }
  function pauseHTML() {
    const au = A.getState();
    const vo = V ? V.getState() : { enabled: false, rate: 1, zhVoices: [], ttsAvailable: false };
    const voiceMode = (vo.clips && vo.clips.available) ? `MiMo 本地配音 · ${vo.clips.size} 条` : (vo.ttsAvailable ? `浏览器中文语音 · ${vo.zhVoices.length} 个` : '程序化角色音色（未找到中文 TTS）');
    return modalHead('暂停', '一号公寓 · 静谧时刻', state.map === 'apartment' ? `里世界 · ${formatClock(state.worldMinutes)} · 停留 ${formatTime(state.playTime)}` : `表世界 · ${formatClock(state.worldMinutes)} · 已游戏 ${formatTime(state.playTime)}`, true) + `<div class="modal-body"><div class="pause-grid"><div class="pause-menu"><button class="ghost-btn" data-action="resume">继续探索</button><button class="ghost-btn" data-action="open-dayplan-from-pause">休整 · 经营 · 待办（Y）</button><button class="ghost-btn" data-action="open-attrs">属性加点（U）</button><button class="ghost-btn" data-action="open-phone">手机 · 支付通 / 打车（P）</button><button class="ghost-btn" data-action="toggle-view">切换视角（当前：${runtime.viewMode === 'third' ? '第三人称' : '第一人称'}）</button><button class="ghost-btn" data-action="open-journal-from-pause">打开手记</button><button class="ghost-btn" data-action="open-backpack-from-pause">打开背包</button><button class="ghost-btn" data-action="open-map-from-pause">查看地图</button><button class="ghost-btn" data-action="open-avatar-from-pause">更换玩家形象</button><button class="ghost-btn" data-action="open-help-from-pause">生存须知</button><button class="ghost-btn" data-action="save-now">保存进度</button><button class="ghost-btn" data-action="return-title">保存并回到标题</button><button class="ghost-btn" data-action="restart">重新开始游戏</button></div><div class="settings-box"><h3>声音 · 语音 · 操作手感</h3><div class="setting-row"><span>环境音量</span><input id="volSlider" type="range" min="0" max="100" value="${Math.round((au.volume || 0.6) * 100)}"></div><div class="setting-row"><span>程序化环境音</span><button class="ghost-btn small" data-action="toggle-sound">${au.muted ? '已静音 · 点击恢复' : '已开启 · 点击静音'}</button></div><div class="setting-row"><span>角色语音</span><button class="ghost-btn small" id="voiceToggleBtn" data-action="toggle-voice">${vo.enabled ? '已开启 · 点击关闭' : '已关闭 · 点击开启'}</button></div><div class="setting-row"><span>角色语速</span><input id="voiceRateSlider" type="range" min="70" max="150" value="${Math.round((vo.rate || 1) * 100)}"></div><div class="setting-row"><span>视角灵敏度 <b id="lookSensVal">${lookSens.toFixed(2)}×</b></span><input id="lookSensSlider" type="range" min="${Math.round(LOOK_SENS_MIN * 100)}" max="${Math.round(LOOK_SENS_MAX * 100)}" step="5" value="${Math.round(lookSens * 100)}"></div><div class="look-presets"><span>快速预设</span><button class="ghost-btn small" data-action="look-preset" data-sens="0.25">很稳 0.25×</button><button class="ghost-btn small" data-action="look-preset" data-sens="0.45">默认 0.45×</button><button class="ghost-btn small" data-action="look-preset" data-sens="0.75">灵活 0.75×</button><button class="ghost-btn small" data-action="look-preset" data-sens="1.2">快速 1.2×</button></div><p class="setting-note">环境音、心跳与脚步由 WebAudio 程序化生成。角色语音优先使用随游戏打包的 MiMo 配音（离线可用、带情绪与角色声线），<b>旁白只显示文字、不出声</b>，只给人物台词配音；未命中时回退到浏览器内置中文语音，再没有则切换为每个角色不同的程序化音色。当前：${esc(voiceMode)}。建议佩戴耳机。<br><b>视角灵敏度默认 0.45×（已比旧版 1.00× 降低一半以上）</b>，同时作用于指针锁定环视、按住左键拖动回退与第三人称镜头；若仍觉得转太快可调到 0.15×。实时生效并立即保存；也可以点上方预设按钮。</p><div class="save-line"><span class="save-dot"></span><span>${hasSave() ? '本地存档可用' : '尚未写入存档'}</span></div></div></div></div>`;
  }

  // ---------- 属性加点面板（H / HUD「属性」） ----------
  function attrsHTML() {
    const lv = calcLevel(), p = state.progress || {}, pts = p.attrPoints || 0;
    const rows = D.ATTRS.map(a => {
      const base = state.attrs[a.id], cur = effectiveAttr(a.id), bonus = cur - base, maxed = base >= a.max, dis = pts < 1 || maxed;
      return `<div class="attrs-row"><div class="alloc-glyph">${a.glyph}</div><div class="attrs-info"><strong>${esc(a.name)} <b>${cur}</b><small>基础 ${base}${bonus ? ' · 加成 +' + bonus : ''} · 上限 ${a.max}${maxed ? ' · 已满' : ''}</small></strong><p>${esc(attrEffectSummary(a.id))}</p></div><button class="attr-plus" data-action="attr-plus" data-attr="${a.id}" ${dis ? 'disabled' : ''} title="消耗 1 点可分配属性点：${esc(a.desc)}">+1</button></div>`;
    }).join('');
    return modalHead('成长 · 属性加点', '韩非 · 身体与意识', `Lv.${lv} ${levelTitle(lv)} · 可分配属性点 ${pts} · 已分配 ${state.stats.attrAllocated || 0} 点 · 每次升级 +2 属性点`, true) +
      `<div class="modal-body attrs-panel"><div class="attrs-hero"><b>剩余属性点</b><em id="attrsLeft">${pts}</em><small>${lv < 2 ? '完成「看电视」升到 Lv.2 后可获得首批 2 点属性点。' : (pts > 0 ? '点右侧 +1 会立刻扣除 1 点并永久提升对应属性，自动写入存档。' : '属性点已分配完。继续推进剧情升级（每次升级 +2 属性点）会获得新的点数；已加属性已经生效。')} 体力影响最大精神/移动速度/被追减伤；脑力影响手电续航/解谜；魅力影响灶台折扣/恢复；幸运影响暴击/掉落/保留物品。</small></div><div class="attrs-list">${rows}</div><div class="attrs-foot"><span>技能点：<b>${p.skillPoints || 0}</b> · 技能树与等级特权可在手记 → 档案中查看。</span><button class="ghost-btn small" data-action="open-journal-from-pause">打开手记</button><button class="solid-btn small" data-action="resume">完成，继续探索</button></div></div>`;
  }

  // ---------- 手记 ----------
  function questList() {
    const f = state.flags;
    return [
      { name: '现实 · 魏有福的未了心愿', zone: '表世界 · 北街21号院', desc: '在戴上头盔之前或第一次任务卡住时，去拜访魏有福的父亲。你想演好一个死者，至少要先知道他挂念什么。', clue: '补办婚礼、听阿美说话、抓住凶手。', done: !!f.know_wei_wish },
      { name: 'G级新手任务 · 看电视', zone: '四楼 1044', desc: '关上灯，打开老式电视，调到 44 台。看满三十分钟，不要随意把视线离开屏幕。', clue: f.tv_done ? '已完成。奖励：房东的戒指、房东的钥匙、小号人蛹。' : '用魏有福的口吻安抚屏幕里的脸；门外那位“邻居”，也可以请进来。', done: !!f.tv_done },
      { name: '四楼 044 · 水雾镜', zone: '1044 卫生间', desc: '完成看电视任务后，看看卫生间的水雾镜。七张脸、一个无名女孩，还有一首断断续续的短歌。', clue: f.eight_song ? '已记下《八号的短歌》。把森林、黑房子、新衣服和翅膀告诉厉雪。' : '先完成看电视任务。', done: !!f.eight_song },
      { name: '三楼 · 孟诗的保险丝', zone: '1031 孟诗家', desc: '阿婆请你吃饺子，可客厅的灯坏了。帮她把墙上的保险丝换好。', clue: f.fuse_done ? '灯亮了。可阿婆说，最好还是点着红烛。' : '保险丝盒在 1031 左侧墙上。', done: !!f.fuse_done },
      { name: 'G级普通任务 · 倾听和陪伴', zone: '1031 → 1034', desc: '接过孟诗母亲留下的护身符，去对面 1034 把晨晨带回来。', clue: f.meng_truth ? '孟诗已把冰柜里的秘密告诉你。' : f.chenchen_saved ? '晨晨救回来了。回1031听孟诗说上锁卧室里的事。' : f.talisman_given ? '护身符握在手里。对面 1034 满地符纸，一个矮小黑影在灵坛上。' : '换好保险丝后，再找孟诗聊聊。', done: !!f.meng_truth },
      { name: 'G级隐藏任务 · 不要回头', zone: '4F—5F 楼梯转角', desc: '深夜的楼梯间里，有人用“老朋友”的声音在背后叫你的名字。十五分钟内，不要下楼，不要回头。', clue: f.no_look_done ? '完成度超过100%。隐藏职业「午夜屠夫」资格已开启。' : f.meng_truth ? '去四楼与五楼之间的楼梯井。听到声音后——别回头。' : '先从孟诗那里问出楼里的规矩。', done: !!f.no_look_done },
      { name: '五楼 · 徐琴的饭局', zone: '1052 徐琴的房间', desc: '“请吃饭的漂亮姐姐？”红眼睛、红嘴唇、满桌刀叉。她是疯子，也是楼里少数愿意护着你的人。', clue: f.xq_friend ? '她最近叫徐琴。灶台解锁，六楼的楼梯口不再被外来者堵死。' : '完成「不要回头」后，她会开门请你吃饭。', done: !!f.xq_friend },
      { name: 'G级主线 · 探索六楼', zone: '六楼 1064 / 1062 / 1061 / 1063', desc: '徐琴回来之前，六个外来者把这里当成了猎场。用饵把虫楼和瘦疤男引到楼梯口，再收拾针筒男，最后搜干净两间杂物房。', clue: f.six_explored ? '六楼清空。天堂电影院工作证、被诅咒的合照、血袋与第三块拼图已到手。' : f.six_1062_cleared ? '只剩搜 1061/1063 的杂物柜了。' : f.six_1064_cleared ? '1064 已清空。去1062看看那个拿针筒的人。' : '先去1064敲门，用那枚人蛹把它们引下去。', done: !!f.six_explored },
      { name: 'G级隐藏任务 · 镜神的游戏', zone: '七楼 1074 镜屋', desc: '你哭它也哭，你笑它也笑。照不出人的等身镜要求你按顺序做表情，坚持两轮，再做一个它学不会的表情。', clue: f.mirror_done ? '镜神的祝福：镜子类诅咒物品抗性 +30。七至八楼的台阶通了。' : '看清算式的先后顺序，按部就班地模仿；最后想想什么表情它学不会。', done: !!f.mirror_done },
      { name: 'G级隐藏任务 · 瞳屋', zone: '八楼 1084 眼中屋', desc: '到处都是眼睛的房子。床底的抓痕、画册与日记、头发编成的娃娃——查清应月是谁，再把父母留下的“生日礼物”交给她。', clue: f.yingyue_done ? '应月安静下来。获得「孩子王」与第四、第五块拼图。' : f.ying_clues ? (f.goldfish ? '带上金鱼鱼缸，回到1084交给应月。' : '把应月的线索告诉厉雪，她能查到“生日礼物”是什么。') : '找到三条线索：床底、日记、头发娃娃。', done: !!f.yingyue_done },
      { name: 'F级管理者任务 · 楼长', zone: '九楼 1091', desc: '杀死这个房间里所有的鬼，并救下所有的人。进入上任楼长的记忆，死亡会带走记忆；记住你的名字，记住你为什么来。', clue: f.warden_done ? `你死了 ${state.stats.trialDeaths || 45} 次，又站了起来。F级称号「楼长」、天赋「招魂」，以及九楼最后两块拼图。` : '至少五块拼图才能顶住九楼的怨气。', done: !!f.warden_done },
      { name: '十楼 · 1101 的遗产', zone: '十楼 1101 楼长旧居', desc: '墙上有一幅手绘地图，红笔圈起了益民私立学院和远处一个红问号：出口？', clue: f.map_unlocked ? '游戏地图已解锁。书桌上的遗物还等着你。' : '完成楼长试炼后，十楼的台阶才会放你上去。', done: !!f.map_unlocked },
      { name: 'F级血色任务 · 人体拼图', zone: '各楼层 → 1044 最深处卧室', desc: '三天内集齐散落在七个房间的七块拼图。可最后一晚你才明白：第八位死者不是碎片，而是一个完整的人。', clue: `当前拼图 ${patchesCount()} / 7。` + (f.family_restored ? '七人已经找回自己的名字。系统认定：你们是家人。' : patchesCount() >= 7 ? '七块拼图已齐。回1044最深处卧室。' : '低层三块（2F/3F/6F），八楼两块（瞳屋），九楼两块（楼长试炼）。'), done: !!f.family_restored },
      { name: '现实 · 三段真相与收网', zone: '幸福路派出所 · 厉雪', desc: '孟诗的冰柜、八号的短歌、应月的生日礼物。把游戏里看到的一切告诉厉雪，让现实的法律给出它的结局。', clue: `${f.case_meng ? '✓' : '○'} 孟诗冰柜　${f.case_forest ? '✓' : '○'} 八号短歌　${f.case_yingyue ? '✓' : '○'} 应月线索　${f.real_truth ? '✓' : '○'} 收网《双生花》`, done: !!f.real_truth },
      { name: '终章 · 黑盒的两面', zone: '四楼 1044 客厅', desc: '上任楼长选了反面，失败了。黑盒里还有一只黑盒。每提升一级管理者，就能打开一层。', clue: f.family_restored ? (f.real_truth ? '回到1044，打开黑盒。两面都已备好答案。' : '先回表世界完成厉雪的收网，再回1044打开黑盒。') : '先找回七位家人。', done: !!f.final_choice_done },
      { name: '系统 · 成长之路', zone: 'Tab 手记 → 档案', desc: '等级不是装饰：每次升级都会发放可分配属性点与技能点。把点数真正加进属性、强化技能并装入 Q/R 技能槽，让它们改变移动、探索、战斗与商店。', clue: `当前 Lv.${calcLevel()}「${levelTitle(calcLevel())}」· 待分配属性点 ${state.progress.attrPoints || 0} · 技能点 ${state.progress.skillPoints || 0} · 已分配 ${state.stats.attrAllocated || 0} 点 / 已强化技能 ${state.stats.skillsUpgraded || 0} 次`, done: (state.stats.attrAllocated || 0) + (state.stats.skillsUpgraded || 0) > 0 },
      { name: '隐藏 · 444 号聊天室', zone: '里世界 · 凌晨 03:59–04:01', desc: '黄赢说凌晨三点五十九，444 号聊天室会亮起来，四分零一就灰掉。升到 Lv.3 并结识他之后，在里世界等到这个时间，按 T 进去看看还有谁没睡。', clue: f.chat_444 ? '你已进入过 444 号聊天室。那些“未登记账号”的话，已记入手记的线索页。' : (calcLevel() >= 3 && f.met_huang ? '已解锁。在里世界等到 03:59（HUD 时钟），按 T 进入；也可在聊天室界面选择挂机等待。' : '需要 Lv.3，并向深空科技体验馆的黄赢打听“444 号聊天室”。'), done: !!f.chat_444 }
    ];
  }
  function journalTasksHTML() {
    const qs = questList();
    const cards = qs.map(q => `<div class="quest-card ${q.done ? 'done' : ''}"><div class="quest-icon">${q.done ? '✓' : '◇'}</div><div class="quest-body"><div class="quest-top"><span class="quest-name">${esc(q.name)}</span><span class="quest-zone">${esc(q.zone)}</span><span class="quest-status">${q.done ? '已完成' : '进行中'}</span></div><div class="quest-desc">${esc(q.desc)}</div><div class="quest-clue">${q.clue}</div></div></div>`).join('');
    return `<h3 class="jc-title">一号公寓 · 住户手记</h3><p class="jc-sub">主线与调查会自动记在这里。没有固定的顺序，但有些门，需要你先在另一层楼敲响。</p><div class="jc-section"><h4>任务 ${qs.filter(q => q.done).length} / ${qs.length}</h4>${cards}</div>`;
  }
  function journalProfileHTML() {
    const f = state.flags, lv = calcLevel(), p = state.progress;
    const attrs = [['等级', lv], ['权限编号', '00000'], ['职业', skillLevel('butcher') > 0 ? '午夜屠夫' : (f.film_job ? '演员' : '无')], ['体力', effectiveAttr('body')], ['脑力', effectiveAttr('brain')], ['魅力', effectiveAttr('charm')], ['幸运', effectiveAttr('luck')], ['恶念', state.attrs.evil || 0], ['精神阈值', round(state.sanity) + ' / ' + maxSanity()]];
    const attrHTML = attrs.map(a => `<div class="attr-card"><span>${esc(a[0])}</span><b>${esc(a[1])}</b></div>`).join('');
    const talents = [`回魂（随等级成长 · 惊醒/昏厥后保留精神 ${Math.min(maxSanity(), 48 + 2 * lv)}，旧床休息恢复 ${lv >= 7 ? 40 : 20}）`];
    if (f.skill_hide) talents.push('捉迷藏（被动 · 蹲行更难被无面鬼发现，可强化至 Lv.3）');
    if (f.midnight_butcher) talents.push('隐藏职业资格 · 午夜屠夫（奔跑加速 · 被追上时概率反震无面鬼）');
    if (f.skill_mirror_bless) talents.push('镜神的祝福（被动 · 鬼怪/镜类精神伤害与追逐流失减免，可强化）');
    if (f.skill_childking) talents.push('孩子王（被动 · 1034/1084 孩子事件失误减免与察觉下降，可强化）');
    if (f.warden_title) talents.push('F级管理者称号 · 楼长（灶台全品价格 -1 香火，最低 1）');
    if (f.skill_zhaohun) talents.push('招魂（主动 · 概率获得香火、显形回响、震慑无面鬼；可装入技能槽）');
    if (f.skill_touch) talents.push('触摸灵魂深处的秘密（主动 · 恢复精神、震慑无面鬼并读出目标；可装入技能槽）');
    if (f.film_upgraded || f.real_truth) talents.push('高级演技 · 《双生花》一人分饰孟长喜与孟长安');
    const nei = [];
    if (f.met_meng || f.fuse_done) nei.push(['孟诗（稍许遗憾）', '老人有一颗善良的心。她觉得自己亏欠这个世界，亏欠了很多人——奉献型人格。']);
    if (f.chenchen_saved) nei.push(['贺雨槐（哭）', '1034 的瘦小黑影。他喜欢捉迷藏，讨厌自己的名字被父亲提起。你答应过陪他玩。']);
    if (f.xq_friend) nei.push(['徐琴（诅咒聚合体）', '原有人格已崩坏，认知错乱，处在危险状态，不断追求极致味道。她把名字借给了你。']);
    if (f.ying_clues || f.yingyue_done) nei.push(['应月（瞳屋）', f.yingyue_done ? '穿红裙、有先天眼疾的小女孩。她抱着金鱼缸，把明美纸人收在枕边，安静地等你兑现承诺。' : '到处都是她的眼睛。她要的不是复仇，是有人记起她的生日。']);
    const fam = f.family_restored ? ['魏有福', '阿美', '崔天赐', '崔彩依', '肖晴', '张灵梵', '谷烨', '小八（八号）'] : [];
    // —— 成长面板：属性点分配 ——
    const allocRows = D.ATTRS.map(a => {
      const cur = effectiveAttr(a.id);
      const bonus = cur - state.attrs[a.id];
      return `<div class="alloc-row"><div class="alloc-glyph">${a.glyph}</div><div class="alloc-info"><strong>${a.name}<b>${cur}</b>${bonus ? `<small style="display:inline;margin-left:4px;color:var(--amber)">(基础 ${state.attrs[a.id]} +${bonus})</small>` : ''}</strong><small>${esc(attrEffectSummary(a.id))}</small></div><button class="attr-plus" data-action="attr-plus" data-attr="${a.id}" ${(p.attrPoints || 0) < 1 ? 'disabled' : ''} title="消耗 1 点可分配属性点（${esc(a.desc)}）">+</button></div>`;
    }).join('');
    const perks = D.LEVELS.map(L => `<div class="perk-item ${lv >= L.lv ? 'on' : ''}"><span class="pk-lv">Lv.${L.lv}</span><span class="pk-txt"><b>${esc(L.unlock)}</b>${esc(L.desc)}</span></div>`).join('');
    // —— 成长面板：技能树 ——
    const unlockHints = { skill_hide: '完成 1034《寻找晨晨》', skill_mirror_bless: '完成 1074《镜神的游戏》', skill_childking: '完成 1084《瞳屋》', skill_zhaohun: '完成 1091《楼长》试炼', skill_touch: '完成 1044 终章《人体拼图》', midnight_butcher: '完成 4F—5F 隐藏任务《不要回头》' };
    const skillCards = D.SKILLS.map(def => {
      const sl = skillLevel(def.id), unlocked = sl > 0, cur = unlocked ? def.levels[sl - 1] : null, next = unlocked ? def.levels[sl] : null;
      const inSlot = state.skillSlots.indexOf(def.id), eq = def.kind === 'active' && inSlot >= 0 && (inSlot === 0 || lv >= 4);
      let actions = '';
      if (def.kind === 'active' && unlocked) {
        actions += `<button class="skill-slot-btn" data-action="skill-slot" data-skill="${def.id}" data-slot="0" ${inSlot === 0 ? 'disabled' : ''}>${inSlot === 0 ? '已装 Q 槽' : '装入 Q 槽'}</button>`;
        actions += lv >= 4 ? `<button class="skill-slot-btn" data-action="skill-slot" data-skill="${def.id}" data-slot="1" ${inSlot === 1 ? 'disabled' : ''}>${inSlot === 1 ? '已装 R 槽' : '装入 R 槽'}</button>` : '<button class="skill-slot-btn" data-action="skill-slot" data-skill="' + def.id + '" data-slot="1" disabled>R 槽 Lv.4 解锁</button>';
      }
      if (next) actions += `<button class="skill-up" data-action="skill-up" data-skill="${def.id}" ${(p.skillPoints || 0) < (Number(next.cost) || 1) ? 'disabled' : ''}>升级 · ${Number(next.cost) || 1} 技能点</button>`;
      else if (unlocked) actions += '<button class="skill-up" disabled>已满级</button>';
      const desc = unlocked ? (cur.effect + (next ? '　下一级「' + next.name + '」：' + next.effect : '')) : ('解锁条件：' + (def.unlockFlag ? (unlockHints[def.unlockFlag] || '推进对应剧情') : '初始'));
      return `<div class="skill-card ${unlocked ? '' : 'locked'} ${eq ? 'equipped' : ''}"><div class="skill-glyph">${def.glyph}</div><div class="skill-info"><strong>${esc(unlocked ? cur.name : def.name)} ${unlocked ? `<small>Lv.${sl}/${def.levels.length}</small>` : '<small>未解锁</small>'}${eq ? `<small>已装备 ${inSlot === 0 ? 'Q' : 'R'}</small>` : ''}</strong><p>${esc(desc)}</p></div><div class="skill-actions">${actions || '<span style="font-size:10px;color:rgba(180,200,205,.5)">被动生效</span>'}</div></div>`;
    }).join('');
    return `<h3 class="jc-title">韩非 · 游戏档案</h3><p class="jc-sub">“编号0000，权限等级00000。初代管理员账号已激活。”——你一直没弄清楚，为什么选中你。</p><div class="attr-grid">${attrHTML}</div>
      <div class="jc-section"><h4>成长 · 等级特权与属性加点</h4>
        <div class="growth-box"><div class="growth-head"><span><b>Lv.${lv} ${esc(levelTitle(lv))}</b>可分配属性点 <em id="attrPtsLeft">${p.attrPoints || 0}</em> · 技能点 <em id="skillPtsLeft">${p.skillPoints || 0}</em></span><span style="font-size:11px;color:rgba(185,204,208,.55)">每次升级 +2 属性点 · +1 技能点</span></div>
        <div class="alloc-grid">${allocRows}</div>
        <div class="perk-list">${perks}</div></div></div>
      <div class="jc-section"><h4>技能 · Q / R 主动技能槽</h4><div class="growth-box" style="margin-top:0"><div class="growth-head"><span>技能点 <em>${p.skillPoints || 0}</em> · 槽一 <b style="font-size:15px">Q · ${esc(skillName(state.skillSlots[0]) || '—')}</b>  槽二 <b style="font-size:15px">R · ${lv >= 4 ? esc(skillName(state.skillSlots[1]) || '—') : 'Lv.4 解锁'}</b></span></div><div class="skill-grid">${skillCards}</div></div></div>
      <div class="jc-section"><h4>天赋与称号</h4><div class="tag-wrap">${talents.map(s => `<span class="tag teal">${esc(s)}</span>`).join('')}</div></div>
      <div class="jc-section"><h4>人生图谱 · 邻居</h4>${nei.length ? nei.map(n => `<div class="kin-card"><b>${esc(n[0])}</b><p>${esc(n[1])}</p></div>`).join('') : '<p class="jc-empty">邻居栏还是空的。系统说，和睦的邻里关系是完美人生的第一步。</p>'}</div>
      <div class="jc-section"><h4>人生图谱 · 家人</h4>${fam.length ? `<div class="tag-wrap">${fam.map(n => `<span class="tag family">${esc(n)}</span>`).join('')}</div><p class="kin-note">“原来在这个世界，我也有家人了。”</p>` : '<p class="jc-empty">家人栏：空。你已经很久没有想起这个词了。</p>'}</div>
      <div class="jc-section"><h4>黑盒</h4><div class="kin-card"><b>${f.warden_done ? '盒中盒 · 已打开两层' : '仍在意识的最深处'}</b><p>${f.warden_done ? '上任楼长把黑盒放进你的心口。每提升一级管理者，就能打开一层。走到最后的人，才知道里面藏着什么。' : '只有最不幸的人，才会拥有黑盒。'}</p></div></div>`;
  }
  function journalItemsHTML() {
    const f = state.flags;
    const consum = D.SHOP_ITEMS.map(it => { const n = state.inventory[it.id] || 0; const price = shopPrice(it); return `<div class="item-card"><div class="item-glyph">${it.glyph}</div><div class="item-info"><div class="item-name">${esc(it.name)}<b>×${n}</b></div><div class="item-desc">${esc(D.ITEMS[it.id] ? D.ITEMS[it.id].effect : it.desc)}</div></div><button class="item-use" data-action="use-item" data-item="${it.id}" ${n <= 0 ? 'disabled' : ''}>使用</button></div>`; }).join('');
    const keys = [];
    // 全部可持有道具都从物品图鉴生成，显示数量、是否已佩戴与实际效果
    ['pupa', 'ring', 'key', 'talisman', 'cinema_pass', 'teacher_pass', 'cursed_photo', 'cursed_homework', 'goldfish', 'film_script'].forEach(id => {
      if (id === 'talisman' && f.talisman_broken) { keys.push({ id: 'talisman_broken', glyph: '玉', name: '孟诗的护身符（已碎裂）', effect: '它替你挡下了孩子们的指甲——或许还有那只无面鬼的一只手。已经无法再使用。', count: 0, usable: false }); return; }
      const n = itemCount(id); if (n <= 0) return;
      const it = itemDef(id);
      keys.push({ id, glyph: it.glyph, name: it.name + (it.slot === 'trinket' ? (isEquipped(id) ? ' · 已佩戴' : '') : '') + ((id === 'pupa' || (id === 'ring' && false)) ? ' ×' + n : ''), effect: it.effect, count: n, usable: it.usable && it.slot !== 'trinket' });
    });
    if (patchesCount() > 0) keys.push({ id: 'patches', glyph: '拼', name: `拼图碎片 × ${patchesCount()} / 7`, effect: D.PATCHES.filter(p => f[p.flag]).map(p => `${p.victim}（${p.age}）`).join('、') + '。每一块都带着体温。', count: patchesCount(), usable: false });
    const keyHTML = keys.map(k => `<div class="item-card"><div class="item-glyph">${k.glyph}</div><div class="item-info"><div class="item-name">${esc(k.name)}</div><div class="item-desc">${esc(k.effect)}</div></div>${k.usable ? `<button class="item-use" data-action="use-item" data-item="${k.id}">${k.id === 'pupa' ? '掷出' : (k.id === 'cinema_pass' || k.id === 'teacher_pass') ? '佩戴' : '使用'}</button>` : ''}</div>`).join('');
    return `<h3 class="jc-title">随身物品</h3><p class="jc-sub">“所有任务奖励，都优先存放入物品栏。”按 <b>B</b> 打开完整背包（可使用、佩戴、查看冷却与详细效果）；按 1 / 2 / 3 快捷使用红烛、安神汤、招牌菜，按 4 灵视脉冲、5 握紧护身符。</p><div class="jc-section" style="display:flex;justify-content:flex-end;margin-top:0"><button class="solid-btn" style="padding:8px 20px;font-size:13px" data-action="open-backpack">打开背包（B）</button></div><div class="jc-section"><h4>徐琴的灶台 · 消耗品</h4><div class="item-grid">${consum}</div></div><div class="jc-section"><h4>遗物与奇物（${keys.length}）</h4>${keys.length ? `<div class="item-grid">${keyHTML}</div>` : '<p class="jc-empty">还没有找到任何东西。1044的客厅里有一台老电视。</p>'}</div>`;
  }
  function journalEchoesHTML() {
    const found = state.echoes.length;
    const cards = D.ECHOES.map((e, i) => {
      const on = state.echoes.includes(e.id);
      return `<div class="echo-card ${on ? 'found' : 'locked'}"><div class="echo-head"><span class="echo-zone">${esc(e.zone)}</span><span class="echo-title">${on ? esc(e.title) : '？？？'}</span><span class="echo-num">${String(i + 1).padStart(2, '0')} / ${D.ECHOES.length}</span></div><div class="echo-text">${on ? esc(e.text) : '打开手电（F），让光落在这处角落。'}</div></div>`;
    }).join('');
    return `<h3 class="jc-title">回响</h3><p class="jc-sub">楼道与房间里残留着死者、住户、旁观者的声音。手电照到它们时，会显出一小团微光。拾取后获得 1 点香火。已收录 ${found} / ${D.ECHOES.length}。</p><div class="echo-list">${cards}</div>`;
  }
  function journalCluesHTML() {
    const docs = D.DOCS.map(d => { const on = !!state.flags[d.flag]; return `<div class="doc-card ${on ? '' : 'locked'}"><div class="doc-title"><span>${on ? '◆' : '◇'}</span>${on ? esc(d.title) : '尚未发现'}<small style="margin-left:auto;color:rgba(180,200,205,.45);font-size:10px">${on ? esc(d.from) : ''}</small></div><div class="doc-text">${on ? esc(d.text) : '继续向里走，或者去问问活人。'}</div></div>`; }).join('');
    const h = state.flags.met_huang ? `<div class="doc-card"><div class="doc-title"><span>◆</span>黄赢的“黑盒”传闻</div><div class="doc-text">${esc('老董事长在第一次内测后病逝。遗嘱里说，世上有一只黑色的箱子，装着人世间的遗憾、怨念、仇恨与恶意。\n三条提示：\n· 它在世界的最深处。\n· 它在脑海的最深处。\n· 它在人心的最深处。\n黄赢当笑话讲给你听。可你听完，后背全是冷汗。')}</div></div>` : '';
    const chat = state.flags.chat_444 ? `<div class="doc-card"><div class="doc-title"><span>◆</span>444 号聊天室的记录<small style="margin-left:auto;color:rgba(180,200,205,.45);font-size:10px">里世界 · 03:59–04:01</small></div><div class="doc-text">${esc('黄赢、匿名 0998、一个自称“？？？”的账号，还有一个叫他“哥哥”的小女孩。\n“每升一级管理者，黑盒就会多开一层。别把属性点都点在地上。”\n“检测到未登记账号「00000」。权限核对中……”\n“哥哥，帮我找找我的生日礼物，好不好？”')}</div></div>` : '';
    return `<h3 class="jc-title">线索与文书</h3><p class="jc-sub">游戏里看到的、现实里查到的，都属于证据。已解锁 ${D.DOCS.filter(d => state.flags[d.flag]).length + (state.flags.met_huang ? 1 : 0) + (state.flags.chat_444 ? 1 : 0)} 份。</p>${h}${chat}${docs}`;
  }
  function journalHTML() {
    const tab = ui.journalTab || 'tasks';
    let body = '';
    if (tab === 'tasks') body = journalTasksHTML(); else if (tab === 'profile') body = journalProfileHTML(); else if (tab === 'items') body = journalItemsHTML(); else if (tab === 'echoes') body = journalEchoesHTML(); else body = journalCluesHTML();
    const tabs = [['tasks', '任务', questList().filter(q => !q.done).length], ['profile', '档案', `Lv.${calcLevel()}`], ['items', '物品', Object.values(state.inventory).reduce((a, b) => a + b, 0)], ['echoes', '回响', `${state.echoes.length}/${D.ECHOES.length}`], ['clues', '线索', D.DOCS.filter(d => state.flags[d.flag]).length]];
    return modalHead('手记 · 韩非', '一号公寓住户记录', `${state.map === 'apartment' ? '里世界' : '表世界'} · ${formatTime(state.playTime)} · 自动存档`, true) + `<div class="journal-layout"><div class="journal-nav">${tabs.map(t => `<button class="journal-tab ${tab === t[0] ? 'active' : ''}" data-action="journal-tab" data-tab="${t[0]}">${t[1]}<small>${t[2]}</small></button>`).join('')}<div class="journal-nav-foot">每个门牌背后，<br>都住着一个回不来的人。<br><br>Tab / J 合上</div></div><div class="journal-content">${body}</div></div>`;
  }
  function mapHTML() {
    return modalHead('手绘地图', state.flags.map_unlocked ? '已探索区域 · 幸福小区一号公寓' : '楼道草图', state.flags.map_unlocked ? '1101 墙上的手绘地图已经记在你脑子里' : '尚未找到 1101 的手绘地图，红圈与问号仍藏在十楼', true) + `<div class="modal-body"><div class="map-frame"><canvas id="mapCanvas" width="880" height="560"></canvas></div><p class="save-line" style="margin-top:10px"><span class="save-dot"></span><span>左侧为里世界十层公寓，右侧为表世界五片区 3D 城区总图（老城核心 / 住宅邻里 / 商业服务 / 公共文化 / 产业城郊）。发光圆点是当前所在位置，街道与建筑轮廓与 3D 世界共用同一坐标。</span></p></div>`;
  }
  function shopHTML() {
    const items = D.SHOP_ITEMS.map(it => { const price = shopPrice(it); const disc = price < it.price; return `<div class="shop-item"><div class="shop-art">${it.glyph}</div><div class="shop-name">${esc(it.name)}</div><div class="shop-desc">${esc(D.ITEMS[it.id] ? D.ITEMS[it.id].effect : it.desc)}</div><div class="shop-price">香火 ${price}${disc ? ` <s style="opacity:.5;font-size:11px">${it.price}</s>` : ''}</div><button class="ghost-btn" data-action="buy-item" data-item="${it.id}" ${state.currency < price ? 'disabled' : ''}>${
      state.currency < price ? '香火不够' : '换一份'
    }</button><div class="shop-owned">已有 ${state.inventory[it.id] || 0}</div></div>`; }).join('');
    const discounts = []; if (charmDiscount() > 0) discounts.push(`魅力折扣 -${charmDiscount()}`); if (state.flags.warden_title) discounts.push('楼长称号 -1'); if (state.equipped.trinket === 'cinema_pass') discounts.push('电影院工作证 -1');
    return modalHead('五楼 1052 · 徐琴的灶台', '今晚想吃什么？', '“姐姐做的菜，可不许剩。”——徐琴', true) + `<div class="modal-body"><div class="shop-balance"><span>“不要钱。拿你路上捡的香火来换就行。”${discounts.length ? '　<em style="color:var(--amber-soft);font-style:normal">' + esc(discounts.join(' · ')) + '</em>' : ''}</span><strong>香火 ${state.currency}</strong></div><div class="shop-grid">${items}</div><p class="save-line" style="margin-top:16px"><span class="save-dot"></span><span>红烛：+80 烛光 / 安神汤：+35 精神 / 招牌菜：+60 精神，但首次永久 -1 魅力。厨艺与魅力会额外提高餐食恢复量。</span></p></div>`;
  }

  function renderModal() {
    const m = ui.modal; if (!m) return;
    let cls = 'modal-card', html = '';
    switch (m.type) {
      case 'confirm': cls = 'modal-card small'; html = confirmHTML(m); break;
      case 'print':
        html = modalHead('1044 / 遗落物 01', '最后一班车', 'Esc 收起 · O 再次检视', true) + `
          <div class="print-view"><div class="old-print" style="transform:rotate(${m.angle}deg) scale(${m.zoom ? 1.32 : 1})">
          ${m.back ? '<b>床右边的小黑盒</b><br>先数亮着的窗，再数熄灭的。<br>末两位，是末班车的分钟数。' :
          '<div class="night-windows">■ ■ □ ■<br>□ ■ ■ □</div>末班车　23 : 47'}
          </div></div><center><button data-action="flip">翻面</button> <button data-action="turn">旋转</button> <button data-action="zoom">${m.zoom ? '缩小' : '放大'}</button></center>`;
        break;
      case 'lock':
        html = modalHead('1044 / 床右侧', '黄铜搭扣的黑盒', 'Esc 离开', true) + (state.neighbors.caseOpen ?
          '<p>盒底的字条：末班车早停了。每晚留一盏灯，是怕你找不到家。</p><p>已取走维修零件 × 3</p>' :
          `<center>${m.error ? '搭扣纹丝不动，请重试' : '四位密码 · 线索在床头柜'}<h2>${m.digits.padEnd(4,'·')}</h2></center>
          <div class="case-pad">${[...'123456789','清空','0','开锁'].map(k => `<button data-action="pad" data-digit="${k}">${k}</button>`).join('')}</div>`);
        break;
      case 'neighbors': cls = 'modal-card large'; html = modalHead('1044 · 门缝来信', '我的邻居们', '随身查看便条 · 按 N 关闭', true) + window.GameNeighbors.html(state, maxSanity()); break;
      case 'help': cls = 'modal-card large'; html = helpHTML(); break;
      case 'gallery': cls = 'modal-card large'; html = galleryHTML(); break;
      case 'pause': cls = 'modal-card medium'; html = pauseHTML(); break;
      case 'journal': cls = 'modal-card wide'; html = journalHTML(); break;
      case 'map': cls = 'modal-card map-card'; html = mapHTML(); break;
      case 'shop': cls = 'modal-card large'; html = shopHTML(); break;
      case 'choice': cls = 'modal-card finale-card'; html = choiceHTML(m); break;
      case 'mirror': cls = 'modal-card medium'; html = mirrorHTML(); break;
      case 'trial': cls = 'modal-card medium'; html = trialHTML(); break;
      case 'ending': cls = 'modal-card ending-card'; html = endingHTML(m.ending); break;
      case 'backpack': cls = 'modal-card large'; html = backpackHTML(); break;
      case 'attrs': cls = 'modal-card large'; html = attrsHTML(); break;
      case 'phone': cls = 'modal-card medium phone-modal-card'; html = phone ? phone.html(m) : ''; break;
      case 'chat': cls = 'modal-card large'; html = chatHTML(); break;
      case 'avatar': cls = 'modal-card wide'; html = avatarHTML(m); break;
      case 'avatarPreview': cls = 'modal-card wide'; html = avatarPreviewHTML(m); break;
      default:
        if (m.type === 'driving' && driving) { cls = 'modal-card wide fusion-modal driving-modal'; html = driving.modalHTML(m); }
        else if (fusion && window.GameFusion && window.GameFusion.MODALS.includes(m.type)) { cls = 'modal-card wide fusion-modal'; html = fusion.modalHTML(m, state); }
        else html = '';
    }
    modalCard.className = cls; modalCard.innerHTML = html;
    if (m.type === 'choice' && ui.mpAdvice) {
      const b = modalCard.querySelector('.choice-btn[data-index="' + Number(ui.mpAdvice.index) + '"]');
      if (b) {
        b.classList.add('mp-advised');
        const banner = document.createElement('div'); banner.className = 'mp-advice-banner';
        banner.textContent = '💡 ' + (ui.mpAdvice.fromName || '队友') + ' 建议选择 ' + (Number(ui.mpAdvice.index) + 1) + '：' + (ui.mpAdvice.label || '') + ' —— 仅供参考，最终由你决定';
        const body = modalCard.querySelector('.modal-body'); if (body) body.insertBefore(banner, body.firstChild);
      }
    }
    if (m.type === 'map') { const cv = $('mapCanvas'); if (cv) R.drawMap(cv, state); }
    if (m.type === 'mirror') updateMirrorDom();
    if (m.type === 'driving' && driving) { try { driving.mount(); } catch (e) { console.warn('驾驶初始化失败', e); } }
    if (m.type === 'avatarPreview') { try { if (window.GameAvatarPreview) window.GameAvatarPreview.mount($('avatarPreviewCanvas'), m.avatar || 'nv1'); } catch (e) { console.warn('动作预览初始化失败', e); } }
  }

  function openHelp() { openModal({ type: 'help' }); }
  function openGallery() { openModal({ type: 'gallery' }); }
  function openPause() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'pause' }); }
  function openMap() { if ((ui.screen === 'playing') && !ui.modal) openModal({ type: 'map' }); }
  function openJournal() { if ((ui.screen === 'playing') && !ui.modal) { ui.journalTab = 'tasks'; openModal({ type: 'journal', tab: ui.journalTab }); } }
  function openShop() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'shop' }); }
  function toggleBackpack() {
    if (ui.modal) { if (ui.modal.type === 'backpack') closeModal(); return; }
    if (ui.screen === 'playing') openBackpack();
  }
  function openBackpack() { if (ui.screen === 'playing' && !ui.modal) { if (!itemDef(ui.bpSel) || itemCount(ui.bpSel) <= 0) ui.bpSel = ownedItemIds()[0] || 'candle'; openModal({ type: 'backpack' }); } }
  function openPhone(taxi=false) {
    if (!phone) return;
    if (phone.isRiding && phone.isRiding()) { showToast('正在乘出租车', 'teal', '到站后会自动下车，手机可在到站后再次使用。'); return; }
    if (ui.screen !== 'playing' || ui.dialog || ui.modal || (driving && driving.isActive && driving.isActive())) return;
    phone.open(taxi===true);
  }
  function openChatRoom() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'chat' }); }
  function openMpLobby() { if (window.GameMP) { try { window.GameMP.openLobby(); } catch (e) { showToast('联机模块未就绪', 'red', String(e && e.message || e)); } } else showToast('联机模块未加载', 'red', '请刷新页面重试'); }

  // ---------- 背包 ----------
  function backpackHTML() {
    const lv = calcLevel(), all = ownedItemIds();
    const cashNow = Math.floor((state.career && state.career.cash) || 0);
    const filters = [['all', '全部'], ['consumable', '消耗品'], ['equip', '装备'], ['tool', '奇物'], ['patch', '拼图']];
    const active = ui.bpFilter || 'all';
    const list = all.filter(id => active === 'all' || (itemDef(id) || {}).category === active);
    if (!list.includes(ui.bpSel)) ui.bpSel = list[0] || all[0] || 'candle';
    const cards = list.map(id => {
      const it = itemDef(id), n = itemCount(id), eq = isEquipped(id);
      const cd = id === 'pupa' ? 0 : cooldownLeft('item:' + id);
      return `<button class="bp-card ${id === ui.bpSel ? 'active' : ''} ${eq ? 'equipped' : ''}" data-action="bp-select" data-item="${id}"><span class="bp-glyph">${it.glyph}</span><span class="bp-info"><span class="bp-name">${esc(it.name)}<b>×${n}</b></span><span class="bp-meta"><span class="bp-grade">${esc(it.grade || '')}</span>${eq ? '<span style="color:var(--teal)">已佩戴</span>' : ''}${cd > 0 ? `<span style="color:var(--amber)">冷却 ${cd}s</span>` : ''}</span></span></button>`;
    }).join('');
    const sel = itemDef(ui.bpSel) || itemDef('candle');
    const selId = sel.id, selN = itemCount(selId), selCd = selId === 'pupa' ? 0 : cooldownLeft('item:' + selId);
    const isTrinket = sel.slot === 'trinket'; const equippedNow = isEquipped(selId);
    let actionLabel = '使用', canUse = sel.usable && selN > 0;
    if (sel.category === 'patch') { actionLabel = '不可使用'; canUse = false; }
    else if (isTrinket) { actionLabel = equippedNow ? '卸下' : '佩戴'; if (calcLevel() < 2) { canUse = false; actionLabel = 'Lv.2 解锁装备栏'; } }
    else if (selId === 'pupa') { actionLabel = selN > 0 ? `掷出血蛹（×${selN}）` : '已用完'; }
    else if (selCd > 0) { actionLabel = `冷却中 · ${selCd} 秒`; canUse = false; }
    else if (selId === 'key') actionLabel = '使用钥匙';
    else if (selId === 'talisman') actionLabel = '握紧护身符';
    else if (selId === 'ring') actionLabel = '释放灵视脉冲';
    else if (selId === 'goldfish') actionLabel = '看着金鱼';
    else if (selId === 'film_script') actionLabel = '默戏';
    else if (selId === 'cursed_homework') actionLabel = '写下一页';
    else if (selId === 'cursed_photo') actionLabel = '凝视合照';
    const eqSlots = ['ring', 'amulet', 'trinket'].map(sl => { const nm = { ring: '戒指', amulet: '护身符', trinket: '饰品' }[sl]; const id = state.equipped[sl]; return `${nm}：${id ? itemDef(id).name : '空'}`; }).join(' · ');
    const wDefs = window.GameData.WEAPONS || {};
    const curW = window.GameFusionRules ? window.GameFusionRules.getWeapon(state) : null;
    const wChips = (state.weapons || []).filter(w => (wDefs[w.id] || {}).kind !== 'relic').map(w => {
      const wd = wDefs[w.id] || {}; const on = state.equipped.weapon === w.uid;
      return `<button class="weapon-chip ${on ? 'active' : ''} ${wd.tier || ''}" data-action="equip-weapon" data-uid="${esc(w.uid)}"><b>${esc(wd.name || w.id)}</b><small>${esc(wd.tierName || '')} · 伤害 ${wd.damage || 0} · 耐久 ${w.dur}/${wd.durability || 0}${wd.curse ? ' · 诅咒' : ''}</small></button>`;
    }).join('');
    const relicChips = (state.weapons || []).filter(w => (wDefs[w.id] || {}).kind === 'relic').map(w => {
      const wd = wDefs[w.id] || {};
      return `<span class="weapon-chip relic"><b>${esc(wd.name || w.id)}</b><small>${esc(wd.tierName || '')} · 被动生效</small></span>`;
    }).join('');
    return modalHead('系统 · 物品栏', '背包', `Lv.${lv} ${levelTitle(lv)} · 现金 ¥${cashNow.toLocaleString('zh-CN')} · 香火 ${state.currency} · 已使用道具 ${state.stats.itemsUsed || 0} 次 · 装备槽：${eqSlots}`, true) +
      `<div class="bp-layout"><div class="bp-main"><div class="bp-filters">${filters.map(f => `<button class="bp-filter ${active === f[0] ? 'active' : ''}" data-action="bp-filter" data-filter="${f[0]}">${f[1]} <small style="opacity:.6">${f[0] === 'all' ? all.length : all.filter(id => (itemDef(id) || {}).category === f[0]).length}</small></button>`).join('')}</div>
      <div class="bp-wallet"><span>现金 <b id="bpCash">¥${cashNow.toLocaleString('zh-CN')}</b></span><span>香火 <b>${state.currency}</b></span><span>待分配属性点 <b>${state.progress.attrPoints || 0}</b></span><span>技能点 <b>${state.progress.skillPoints || 0}</b></span></div>
      <div class="bp-weapons"><span class="bp-weapons-label">近战武器（左键轻击 / 右键重击 / 侧键或中键格挡 / Shift 短按闪避）</span><button class="weapon-chip ${(!curW || curW.id === 'bare') ? 'active' : ''}" data-action="equip-weapon" data-uid=""><b>徒手</b><small>伤害 4 · 无耐久</small></button>${wChips || '<span class="bp-weapons-empty">尚无制式武器；完成「看电视」后可在门后找到封门短棍。</span>'}${relicChips}</div>
      <div class="bp-grid">${cards || '<div class="bp-empty">这个分类里还是空的。继续探索一号公寓，任务奖励会自动放进背包。</div>'}</div><div class="bp-quick">快捷栏：<span><kbd>1</kbd> 红烛</span><span><kbd>2</kbd> 安神汤</span><span><kbd>3</kbd> 招牌菜</span><span><kbd>4</kbd> 灵视脉冲</span><span><kbd>5</kbd> 护身符</span><span><kbd>Q</kbd>/<kbd>R</kbd> 主动技能</span></div></div>
      <aside class="bp-detail"><div class="bp-detail-glyph">${sel.glyph}</div><div class="bp-detail-name">${esc(sel.name)}</div><div class="bp-detail-sub">${esc(sel.grade || '')} · ${sel.category === 'equip' ? '可佩戴装备' : sel.category === 'consumable' ? '消耗品' : sel.category === 'patch' ? '拼图 / 剧情道具' : '奇物 / 主动道具'} · 持有 ×${selN}${equippedNow ? ' · 佩戴中' : ''}</div><p class="bp-detail-desc">${esc(sel.desc)}</p><div class="bp-effect">${esc(sel.effect)}</div><button class="bp-action ${sel.category === 'equip' ? 'equip' : ''}" data-action="use-item" data-item="${selId}" ${canUse ? '' : 'disabled'}>${esc(actionLabel)}</button>${selCd > 0 ? `<div class="bp-cd-note">冷却剩余 ${selCd} 秒（继续探索或整理装备时计时）</div>` : ''}${sel.category === 'equip' && sel.slot === 'trinket' ? '<div class="bp-cd-note" style="color:rgba(180,204,208,.55)">同时只能佩戴一件饰品，切换会立刻改变加成。</div>' : ''}</aside></div>`;
  }

  // ---------- 444 号聊天室 ----------
  function chatHTML() {
    const f = state.flags, lv = calcLevel(), mins = state.worldMinutes;
    let status = '', cls = 'chat-wrap', content = '', foot = '';
    const inWindow = state.map === 'apartment' && mins >= 239 && mins < 241;
    if (!f.met_huang) { status = '未知频道'; content = '<div class="chat-wait"><strong>444 号聊天室</strong><p>你还没听说过这个频道。去表世界的深空科技体验馆找黄赢聊聊，他会不经意地提到“凌晨三点五十九”。</p></div>'; }
    else if (lv < 3) { status = '功能未解锁'; content = `<div class="chat-wait"><strong>聊天室功能尚未解锁</strong><p>系统提示：“聊天室功能将在 Lv.3 解锁。”当前 Lv.${lv} —— 完成更多主线里程碑（救出晨晨可升至 Lv.3）。</p></div>`; }
    else if (state.map !== 'apartment') { status = '无信号'; content = `<div class="chat-wait"><strong>表世界没有这个频道</strong><p>手机信号格是满的，可 444 这个房间只在《完美人生》的夜里亮起。戴上头盔，在里世界等到凌晨 03:59–04:01 再按 T。</p></div>`; }
    else if (inWindow) {
      if (!f.chat_444) {
        f.chat_444 = true; state.currency += 2;
        try { A.ui('chime'); } catch (e) { __wdbg(e); }
        showToast('444 号聊天室 · 首次进入', 'gold', '香火 +2 · 聊天记录已记入手记的线索页');
        saveGame(false);
      }
      status = '在线 · 04:01 关闭'; cls += ' open';
      content = `<div class="chat-list">${D.CHAT_444.map((m, i) => `<div class="chat-msg ${m.sys ? 'sys' : ''} ${m.eerie ? 'eerie' : ''}" style="animation-delay:${(i * 0.08).toFixed(2)}s"><span class="ct">${esc(m.t)}</span><span class="cw">${esc(m.who)}</span><span class="ctx">${esc(m.text)}</span></div>`).join('')}</div>`;
      foot = f.chat_444 ? '聊天记录已经记入手记 · 线索。' : '首次进入奖励：香火 +2 · 聊天记录已记入手记线索页。';
    } else {
      const diff = mins < 239 ? Math.ceil((239 - mins) / 1.15) : -1;
      status = '离线';
      content = `<div class="chat-wait"><strong>${mins >= 241 ? '444 号聊天室已经灰了' : '房间还没亮'}</strong><p>${mins >= 241 ? '现在已经是 ' + formatClock(mins) + '。凌晨 04:01 之后，这个房间会自动消失。摘下头盔再进入里世界，夜晚会重新从 00:12 开始。' : '现在的里世界时间是 <b>' + formatClock(mins) + '</b>。444 号聊天室只在凌晨 <b>03:59–04:01</b> 亮起，大约还要等 <b>' + diff + ' 秒</b>。'}<br>黄赢说：“凌晨三点五十九，四分零一就灰了，跟灰姑娘似的。”</p>${mins < 239 ? '<button class="solid-btn" data-action="chat-wait">在公寓里等到 03:58</button>' : ''}</div>`;
    }
    return modalHead('系统 · 社交', '444 号聊天室', `Lv.3 解锁 · 里世界 03:59–04:01 · 当前 ${formatClock(mins)}`, true) + `<div class="modal-body"><div class="${cls}"><div class="chat-topbar"><span>房号 444 · <em>${esc(status)}</em></span><span class="chat-online">${inWindow ? '11 人在线' : '信号中断'}</span></div>${content}</div>${foot ? `<p class="save-line"><span class="save-dot"></span><span>${esc(foot)}</span></p>` : ''}</div>`;
  }

  // ============================================================
  // 剧情场景：选择式规则怪谈
  // ============================================================
  function openTVScene(note) {
    if (state.flags.tv_done) return;
    if (!note) playCineOnce('tv44');
    showChoice({
      kicker: 'G级新手任务 · 看电视', title: '44 台 · 阴间小剧场', lockClose: true,
      body: '你关掉屋里所有的灯，把电视调到 44 台。\n屏幕里，一个身体残缺的小人一次次从黑色房子里逃出来，又一次次被无形的手拖回去，失去身体的一部分。\n身后传来锈门轴的响声。一只惨白的手搭上你的肩，屏幕里那团血肉上，浮出几张痛苦的脸——其中一张，是魏有福。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '用魏有福的口吻，说出他的愧疚与承诺', desc: '“我不是怕死。我是怕阿美一直等不到我……我答应过她，要补办一场婚礼。”', true: true, onPick: tvStage1Chosen },
        { label: '大喊：“我不是魏有福！别过来！”', desc: '你试图用声音把它吓退。', onPick: () => { damageSanity(6); openTVScene('你的声音在客厅里反弹回来。屏幕上的脸一齐转向你，屋里的温度又降了几分。'); } },
        { label: '回头看清身后站着什么', desc: '你握紧遥控器。', onPick: () => { damageSanity(8); openTVScene('你刚偏过头，冰冷的手指就扣住了你的后颈。你只好假装只是换了个坐姿。'); } }
      ]
    });
  }
  function openTVScene2() {
    showChoice({
      kicker: '44 台 · 阴间小剧场', title: '相亲相爱一家人', lockClose: true,
      body: '魏有福和阿美的脸慢慢平静下来。可其余五张脸猛地扑上来，撕咬着他们。你听见自己的肩膀在电视里发出同样的骨裂声。\n与此同时，防盗门外的声音停了。猫眼里只能看见一张惨白的脸贴在死角，手里握着尖刀。\n“系统提示：观看时长，还剩二十分钟。”',
      choices: [
        { label: '打开门，把持刀的“邻居”拽进来', desc: '“欢迎加入幸福温暖大家庭。”', true: true, onPick: finishTV },
        { label: '躲进卧室，等三十分钟自己过去', desc: '你缩回被子里，只留一条缝。', onPick: () => { damageSanity(6); openTVScene2('刚退半步，电视柜后的那双腿就伸了出来。你只能重新坐回沙发上。'); } },
        { label: '按下退出键', desc: '系统不会允许的。', onPick: () => { damageSanity(4); openTVScene2('退出键是灰色的。屏幕上显示：你还没有完成任何任务。'); } }
      ]
    });
  }
  function finishTV() {
    closeModal(true);
    const f = state.flags;
    f.tv_done = true; f.ring = true; f.key = true; f.human_pupa = true;
    state.inventory.pupa = (state.inventory.pupa || 0) + 1;
    if (!state.equipped.ring) state.equipped.ring = 'ring';
    state.currency += 2; A.ui('good');
    if (window.GameFusionRules) { const sr = window.GameFusionRules.syncStoryRewards(state); if (sr.granted.length) showToast('武器与素材已入账', 'teal', sr.msgs.join(' · ')); }
    startDialog('系统 / 44台', [
      '“G级新手任务——看电视，已完成。”',
      '“升级奖励：可分配属性点 +2、技能点 +1。物品「房东的戒指」「房东的钥匙」「小号人蛹」已放入背包——按 B 打开背包，装备戒指或使用道具。”',
      '“编号0000玩家，当前等级：2。”',
      '你松开沙发扶手。电视里的小人已经不动了，屏幕只剩雪花。身后的惨白手臂和电视柜后的腿，像潮水一样退回了最深处卧室。',
      '你把六楼那个持刀邻居拽进客厅，反手关上门。他瞪着你，还没骂出口，黑暗里就伸出无数只手，把他拖进了最深处那扇卧室门。惨叫声很快停了。',
      '你在他落下的旧衣里摸到一枚拇指大的硬壳虫蛹——布满血丝，像在呼吸。',
      '最后，雪花屏幕上浮出一行反着的字。你辨认了很久：“帮帮她。”'
    ], () => {
      A.ui('chime'); showToast('获得：房东的戒指 / 房东的钥匙 / 小号人蛹', 'gold', '按 B 打开背包；按 4 释放灵视脉冲；去手记档案分配新获得的 2 点属性与 1 点技能点');
      saveGame(false); updateHUD(true);
    });
  }

  function openKuScene(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 寻找晨晨', title: '1034 · 蒙眼布', lockClose: true,
      body: '门在你身后自己合上。屋里到处是符纸、白米和碎纸人，每一张纸人的背面都有名字。\n衣柜、电视后、沙发后、鞋柜、窗帘、被子里……许多惨白、只有眼白的小孩爬了出来，围着你说：“该你当鬼了。”\n一个孩子把蒙眼的布条递到你面前。角落里，一道矮矮的黑影正看着你。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '不接眼罩，盯着角落里那个矮小黑影', desc: '“我不是来当鬼的。我是来找一个叫晨晨的孩子。”', true: true, onPick: () => openKuScene2(false) },
        { label: '接过眼罩，先按他们说的做', desc: '护身符在胸口贴着皮肤，还是温的。', onPick: () => { damageSanity(12, 'child'); state.flags.talisman_broken = true; openKuScene2(true); } },
        { label: '转身砸门冲出去', desc: '门没有上锁，却纹丝不动。', onPick: () => { damageSanity(8, 'child'); openKuScene('门把手空转着。你听见背后的小孩在笑，笑声越来越近。你只能转回身，面对那一屋子的眼睛。'); } }
      ]
    });
  }
  function openKuScene2(bruised, note) {
    showChoice({
      kicker: '1034 · 捉迷藏', title: '不如换个玩法', lockClose: true,
      body: (bruised ? '眼罩蒙上的一瞬间，尖指甲就刺向你的眼睛。胸前的护身符发出“喀”的一声脆响，化作阴寒的白光，把面前的孩子震倒——布条掉在地上，你趁势退到墙边。\n' : '你没有接那块布。一个孩子尖叫着扑上来，指甲直取你的眼睛——护身符骤然发烫，爆发出一圈刺骨的寒光。孩子们的哭声一下低了下去。\n') +
        '矮小黑影从灵坛上站起来。它没有手臂，身影也淡得几乎看不见，可满屋的小鬼都在等它一句话。\n你只有一次机会，让它相信：你比它更不好惹。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '装出比鬼更兴奋的笑，反向下注', desc: '“一小时，你们来抓我。抓到了，这条命归你；抓不到——你替我办三件事。”', true: true, onPick: finishKu },
        { label: '蹲下来说：“别哭别哭，我陪你玩。”', desc: '你想对它温柔一点。', onPick: () => { damageSanity(5, 'child'); openKuScene2(bruised, '你越温柔，那些孩子靠得越近。黑影慢慢抬起手——现在还不是心软的时候。你必须让它相信，你比它更恶。'); } },
        { label: '趁它发呆，直接冲出房间', desc: '你摸到了门边。', onPick: () => { damageSanity(8, 'child'); openKuScene2(bruised, '门缝里灌进来的只有更深的黑。你被一股力气推回屋子中央，只能重新面对它。'); } }
      ]
    });
  }
  function finishKu() {
    closeModal(true);
    const f = state.flags;
    f.chenchen_saved = true; f.skill_hide = true; f.talisman_broken = true;
    unlockSkill('hide'); if (state.equipped.amulet === 'talisman') state.equipped.amulet = null;
    state.sanity = clamp(state.sanity + 8, 0, maxSanity()); A.ui('good');
    playCineOnce('talisman');
    startDialog('1034 · 散去的纸人', [
      '你蹲下来，看进那两点白得发冷的眼睛：“别哭，别哭。到底发生什么事了？”',
      '黑影怔在原地。它身后那些惨白的小孩像被风吹散的纸人，一个接一个地不见了。',
      '你在翻倒的床铺旁找到了晨晨，还有昏迷的孟诗。晨晨攥着你的衣角，小声说：“它今天没有赢。”',
      '“G级隐藏任务——寻找晨晨，已完成。”',
      '“完成度：超过100%。追加双倍经验，唯一性奖励：专属被动技能「捉迷藏」。”',
      '“孟诗友善度 +30。编号0000玩家，当前等级：3。聊天室功能已解锁。”',
      '你抱起晨晨，扶着孟诗回到1031。关上门、打开灯的那一瞬，你第一次在这栋楼里听见了人的呼吸声。'
    ], () => {
      A.ui('pickup'); showToast('孟诗的护身符已经碎裂', 'red', '它替你挡下了致命的一击。获得被动「捉迷藏」——蹲行更难被发现，可在档案中用技能点强化');
      saveGame(false); updateHUD(true);
    });
  }

  function openMengTruthDialog() {
    startDialog('孟诗', [
      '“老三小时候，总爱一个人蹲在院子里看蚂蚁。后来……他开始烧它们，看它们挣扎。”',
      '“他总说，自己脑子里有一只蝴蝶。翅膀一扇，他就控制不住想伤害什么。”',
      '她领你进了那间上锁的卧室，掀开冰柜上蒙着的厚黑布。冷气扑面而来：一摞烂书下面，冻着一张人脸。',
      '“那天晚上，我跟着他到了郊外的废弃别墅。我看见了……三个儿子围着一具尸体，扭打在一起。”',
      '“老三说，是有人诱导他杀人的。他不能说出那个人的名字，只说，老城区很快会有很多人死。”',
      '你想起那个爱用双手捧着咖啡杯的导演、那个总在镜头前微笑的永生制药高管——孟长安。',
      '“孩子，你认识信得过的警察吗？……阿婆不想再替他了。阿婆只是怕。”',
      '你答应她，现实里的事交给你。她抓着你的手，把《公寓楼生存守则》一字一句说给你听。',
      '“五楼住着个叫徐琴的姑娘。别人都说她是疯子……可她把晨晨送回来过。你要是能跟她说上话，也许能多一个朋友。”'
    ], () => {
      state.flags.meng_truth = true; markDoc('rules', true); markDoc('meng', true);
      A.ui('chime'); showToast('获得线索：公寓楼生存守则 / 冰柜里的秘密', 'teal', '去表世界把孟诗的话告诉厉雪；五楼似乎有谁在等你');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 不要回头 ----------
  function startNoLookEvent() {
    if (state.flags.no_look_done) return;
    if (runtime.dying || (runtime.noLook && runtime.noLook.active)) return;
    runtime.noLook = { active: true, startYaw: Number(state.player.yaw) || 0, startedAt: Date.now() };
    A.stinger();
    showToast('不要回头', 'red', '它就在你身后。保持视线朝前（不要把视角大幅转开），从右侧面板做出选择；回头会立刻触发死亡演出。');
    runtime.dangerDirty = true; updateDangerPanel();
    openNoLookStep1('');
  }
  function openNoLookStep1(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '四楼与五楼之间', lockClose: true,
      body: '凌晨三点零四分。\n你刚走到四楼与五楼的楼梯转角，身后的声控灯忽然亮了。\n“韩非……”\n那个声音无比熟悉、无比亲切，像是某个多年不见的老朋友在笑着叫你的名字。黏稠的液体滴在你的后颈上。\n“系统提示：十五分钟内，不论发生什么，不要下楼，不要回头。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '不回头，假装熟络地跟它寒暄', desc: '“居然能在这儿碰见你——最近过得怎么样？”', true: true, onPick: () => openNoLookStep2('你一边跟它闲聊，一边冷静下来：你从来没有过什么朋友。你甚至没有一个可以一起去吃火锅的人。\n它叫出的名字，是从你脑子里偷来的。') },
        { label: '回头看清它到底是谁', desc: '只看一眼。', onPick: () => { triggerBrutalDeath('nolook', { reason: '你回头了' }); } },
        { label: '转身往楼下跑', desc: '离开这个楼梯间。', onPick: () => { damageSanity(8); openNoLookStep1('楼下传来铁链落地的声音，黑暗像涨潮一样漫上来，堵死了退路。你只能退回楼梯转角。'); } }
      ]
    });
  }
  function openNoLookStep2(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '1051 的门开着', lockClose: true,
      body: '寒暄没能拖住它。\n十根苍白的手指像鱼钩一样扣进你的肩膀，戒指冷得几乎粘在皮肤上。\n“砰。”1044的门在身后自己合上了。退路断绝。\n面前的楼道里，只有1051的门敞着一道缝。里面比楼道更黑，像一张等着进食的嘴——黑暗深处，两点猩红慢慢睁开。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '退进1051，把身后这只“礼物”送过去', desc: '“姐姐，我给你背了个鬼过来。”', true: true, onPick: () => openNoLookStep3('你背对着身后的东西，朝那片更深的黑暗笑着说：“你饿了吧？今天给你带了个大的。”\n黑暗似乎听懂了，从门内伸出无数条黏稠的触须，缠住了你身后那东西的手臂。') },
        { label: '拍打1052的门，喊徐琴救命', desc: '也许她会开门。', onPick: () => openNoLookStep3('“徐琴！开门！”你用力拍打1052。门没有开，整条楼道的门把手却一个接一个响了起来。\n身后的鬼分神了一瞬。1051的黑暗顺着门缝漫出来，把它往里拖——你只能退进旁边那间开着的屋子。') },
        { label: '转身和它拼刀', desc: '你手里至少还有一把厨房菜刀。', onPick: () => { damageSanity(10); openNoLookStep2('你刚摸到腰间，就被它整个按在墙上。刀掉在地上，它冷冰冰地问：“你还是人吗？”……你只能重新往1051退。'); } }
      ]
    });
  }
  function openNoLookStep3(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 不要回头', title: '最后三分钟', lockClose: true,
      body: '1051的黑暗活了过来。它像一张嘴，咬住那只鬼的手臂，把它一点点拖进屋子。\n鬼疯狂挣扎，一只血淋淋的手还掐在你的脖子上。它尖叫着：“带我一起走！”\n你的手已经摸到了门把。任务倒计时在视野角落无声地跳动着。\n身后，全楼的门都关紧了。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '假装要拉它，趁它钻出门缝时猛地关门', desc: '它舍了大半个身子要挤出来。你咬紧牙，把门狠狠推回去。', true: true, onPick: finishNoLook },
        { label: '真的伸手拉它一把', desc: '也许可以合谋。', onPick: () => { damageSanity(10); openNoLookStep3('你伸出手。它却借力缠住了你的手臂，要把你一起拖进黑暗里。你拼命挣开，重新扶住门把——不能信它。'); } },
        { label: '松手，向楼下逃', desc: '完成任务的最后机会，你不想再赌了。', onPick: () => { damageSanity(8); openNoLookStep3('你刚退半步，黑暗就缠住了脚踝。1051不要你走——它还饿着。你被拽回门边。'); } }
      ]
    });
  }
  function finishNoLook() {
    closeModal(true);
    runtime.noLook = null; runtime.dangerDirty = true;
    const f = state.flags; f.no_look_done = true; f.midnight_butcher = true; unlockSkill('butcher'); state.currency += 2;
    A.setTension(false); A.ui('good');
    playCineOnce('nolook');
    startDialog('倒计时结束 / 你第一次回头', [
      '“铛——”1051的门在你身后猛地合上，夹住了那只鬼的手。',
      '系统提示在视野里亮起：“G级隐藏任务——不要回头，已完成。”',
      '“完成度：超过100%。追加双倍经验。唯一性奖励：隐藏职业「午夜屠夫」的开启资格。”',
      '你第一次回头。\n那是一个和你一模一样高矮、同样穿着深蓝外套的人形。它没有脸，一把尖刀从空白的面孔里贯穿出来，垂落在外的指尖像鱼钩。',
      '“咔。”\n另一把刀从它的面门里补了进去。红眼女人不知何时站在了门前，惨白的手指握住刀柄，轻轻一挑。',
      '无面鬼软倒在地。她把它残缺的头颅抱进怀里，拍了拍，声音又轻又甜：“宝宝，该吃饭了。”',
      '她歪过头看你，红唇向上弯了一下：“吓着你了吗？……做得不错。姐姐很满意。”',
      '她随手推开1052的门，烛光漏出来，桌上一盘盘菜正冒着热气。\n“进来吧。先吃饭。”'
    ], () => {
      A.ui('chime'); showToast('徐琴友善度 +20 · 香火 +2 · 隐藏职业资格「午夜屠夫」', 'gold', '无面鬼已经被解决了。徐琴在1052等你——去赴她的饭局');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 徐琴的饭局 ----------
  function openDinnerScene(note, step) {
    if (step !== 2) playCineOnce('dinner');
    if (step === 2) {
      showChoice({
        kicker: '五楼 1052 · 徐琴', title: '你叫什么名字？', lockClose: true,
        body: '被诅咒的菜让舌根发麻，脑子却奇异地安静下来。\n徐琴坐在对面，双手托腮看你，猩红的眼睛一眨不眨：“姐姐的手艺怎么样？”\n“你叫什么名字？”' + (note ? '\n\n' + note : ''),
        choices: [
          { label: '“韩非。韩国的韩，非常的非。”', desc: '你放下筷子，认真地看着她。', true: true, onPick: finishDinner },
          { label: '“那你呢？你叫什么？”', desc: '你想先知道她的名字。', true: true, onPick: finishDinner },
          { label: '随便编一个假名', desc: '出门在外，总得留个心眼。', onPick: () => { damageSanity(8); openDinnerScene('她笑了，刀背贴上你的下巴：“说谎的时候，眼睛别往左看。姐姐最讨厌别人骗我。”', 2); } }
        ]
      });
      return;
    }
    showChoice({
      kicker: '五楼 1052 · 请吃饭的漂亮姐姐？', title: '餐盘里的“猪心”', lockClose: true,
      body: '桌上铺着暗红的桌布，摆满人偶、被涂花的照片和纠缠的头发。徐琴把那颗还在冒着热气的猪心推到你面前，又把无面鬼的头提进了厨房。\n她坐在对面，咬破自己的小指，把血珠卷进嘴里，眼睛却亮亮地看着你。\n“宝宝，吃吧。看看姐姐的手艺。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '夹起一块吃下去，认真夸她手艺', desc: '你赌这桌菜里，至少没有活人的肉。', onPick: () => {
          if (!state.flags.ate_pig_heart) {
            state.flags.ate_pig_heart = true; state.attrs.charm = Math.max(-20, state.attrs.charm - 1); healSanity(35); A.ui('pickup');
            showToast('你吃下了被诅咒的猪心', 'teal', '随机属性点落在了魅力上：魅力 -1 · 精神阈值 +35');
          }
          openDinnerScene('你把盘子吃得干干净净，连汤都喝了。徐琴托着腮看你，嘴角慢慢翘起来：“好吃吗？”', 2);
        } },
        { label: '夸她手艺好，但礼貌地没有动筷', desc: '实在下不去口。', onPick: () => openDinnerScene('徐琴看着你，把刀轻轻放回桌上，笑容没有变：“不喜欢？”\n你连忙说闻着就很香，只是还不饿。她盯了你几秒，忽然又笑了：“真会说话。”', 2) },
        { label: '问她：“这……是人肉吗？”', desc: '话一出口你就后悔了。', onPick: () => { damageSanity(10); openDinnerScene('“笃”的一声，刀尖钉在你耳边的桌面上，刀身还在嗡嗡发抖。\n“姐姐从不拿人肉招待客人。”徐琴把刀拔出来，脸上的笑容淡了，“再问一遍试试？”', 1); } }
      ]
    });
  }
  function finishDinner() {
    closeModal(true);
    const f = state.flags; f.xq_friend = true; f.explore5_done = true; A.ui('good');
    startDialog('徐琴', [
      '“徐琴。”她舔掉指尖的血珠，“……最近叫这个名字。”她没有再多说，眼里那点柔软很快被血色盖了过去。',
      '你叫了一声“徐琴姐”。她愣了一下，像是很久很久没人这样叫过自己，然后别过头去，给你又盛了一碗汤。',
      '“楼长以前也常来吃饭。后来他上了九楼，就再没下来。”她拨弄着桌角的一只人偶，“备用钥匙被人偷了。一群闻着血腥味的外来者混进六楼，个个身上带着黑线。”',
      '“想上去，就带点礼物。1051那孩子胃口大，最喜欢吃鬼；至于六楼——我这两天没空，你先别去送死。”',
      '“八楼是禁区，九楼别靠近。……除非，你想去送死。”',
      '“徐琴友善度达到标准。恭喜你获得徐琴的友谊。”系统提示音在你们两个之间响了一下。',
      '你抬头看见灶台上摞着红烛和药材，还有一只被擦得发亮的小砂锅。也许路上捡来的香火，在她这里能换到些保命的东西。'
    ], () => {
      showToast('解锁：徐琴的餐桌 · 六楼楼梯口放开了', 'gold', '在1052的灶台可用香火换红烛、安神汤与招牌菜');
      saveGame(false); updateHUD(true);
    });
  }

  function talkXuqinDynamic() {
    const f = state.flags;
    let lines;
    if (!f.six_explored) lines = ['徐琴把一把餐刀插在桌面上：“六楼那几只老鼠还没清干净？带点礼物上去，别硬拼。”', '“他们喜欢有血的蛹。你把那东西晃一晃，他们就会追着你跑。”她眯起眼睛笑了，“往五楼跑快点，别跑错门。”'];
    else if (!f.mirror_done) lines = ['“七楼有一面镜子，照不出人。那是同类的味道。”徐琴用指甲刮着桌面，“听姐姐的，别砸它。它做什么，你就跟着做什么……总会有它学不会的东西。”'];
    else if (!f.yingyue_done) lines = ['“八楼有间全是眼睛的屋子。那孩子可怜，比姐姐还可怜。”她用袖口擦了擦一把小刀，“别怕她。她只是想要回自己的生日礼物。”'];
    else if (!f.warden_done) lines = ['“九楼的楼梯，姐姐也上不去。”徐琴咬破了下唇，又舔掉，“你如果真要去……记住自己是谁。别把名字忘了。”', '“你要是死在上面，我就把你的那份也吃了。”她顿了顿，“……别死。”'];
    else if (!f.family_restored) lines = ['“七个拼图？都是些苦命人。”徐琴把一只空盘转了个方向，“还差几块，就再看看低层。……你看着我做什么？”', '“想请姐姐出去帮你打架？先把你家里那几口人拼完整再说。”'];
    else lines = ['“今天不吃猪心？也行。”徐琴多摆了一副碗筷，又想了想，起身去拿第八副，“你家人真多。……以后他们要是都来吃饭，得换张大桌子。”', '“别急着谢我。”她拎起刀看了看寒光，“九楼和十楼的门已经开了。那面墙上的地图，姐姐看不懂。你去看看。”'];
    startDialog('徐琴', lines);
  }

  function openDenScene(note) {
    showChoice({
      kicker: '六楼 1064 · 外来者巢穴', title: '以蛹为饵', lockClose: true,
      body: '你敲响1064的门，把那枚布满血丝的小号人蛹举到猫眼前晃了晃。\n门里传来粗重的喘息。一个枯瘦的疤脸男人拉开门，视线死死黏在虫蛹上；卫生间深处，还藏着一道近两米高的阴影，声音却阴柔得像女人。\n“兄弟，哪儿来的好东西？”瘦男人舔了舔唇，慢慢把背在身后的手挪到身前。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '转身把虫蛹往五楼方向一抛，拔腿就跑', desc: '徐琴的双刀和1051的黑手，早就等在楼梯口了。', true: true, onPick: finishDen },
        { label: '冲进去先解决瘦疤男', desc: '你只有一个人。', onPick: () => { damageSanity(10); openDenScene('你刚迈进门，虫楼的手就从卫生间里伸了出来。你连滚带爬地退出来，把虫蛹护在怀里——别硬拼，引它们下来。'); } },
        { label: '把虫蛹交给它们，换一条命', desc: '它们会放你走吗？', onPick: () => { damageSanity(6); openDenScene('瘦疤男接过虫蛹，裂开嘴笑了。下一秒，他就举起了刀——你只能掉头逃命。'); } }
      ]
    });
  }
  function finishDen() {
    closeModal(true);
    const f = state.flags; f.six_1064_cleared = true; A.ui('good');
    playCineOnce('bait6');
    startDialog('六楼 · 楼梯口', [
      '你转身往五楼跑。身后脚步声越来越近，直到徐琴从1052的门边探出半个身子，双刀在烛光里亮了一下。',
      '“跑什么？”她抬手把刀尖朝楼梯口一点，“姐姐刚好还没买菜。”',
      '瘦疤男被两把餐刀钉在楼道里；虫楼退到1051门口，被从门内伸出的无数只黑手捂住了嘴。五分钟过去，楼道里那阵“咚咚”的脚步才渐渐远去。',
      '你喘着气从地上捡起虫楼掉落的旧衣。内袋里有两样东西：一张天堂电影院工作证，一张被诅咒的十七人合照。',
      '“别在这儿发呆。”徐琴甩了甩刀上的血，“1062那个拿针筒的还没死。他听见动静了。”'
    ], () => {
      f.cinema_pass = true; f.cursed_photo = true; A.ui('pickup');
      showToast('获得：天堂电影院工作证 / 被诅咒的十七人合照', 'gold', '1062 的门缝里，似乎有人在偷看');
      saveGame(false); updateHUD(true);
    });
  }
  function openNeedleScene(note) {
    showChoice({
      kicker: '六楼 1062 · 门缝里的半张脸', title: '演技', lockClose: true,
      body: '1062的门缝里探出半张阴柔的脸，一支细长的针筒正对着你。他显然也听见了楼道的动静，指节绷得发白。\n“谁？”门里的人压低声音问。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '模仿虫楼那副阴柔的嗓音：“是我。开门。”', desc: '你垂下眼，把声音放软——这是你第一次觉得演技真的能救命。', true: true, onPick: finishNeedle },
        { label: '直接踹门进去', desc: '先发制人。', onPick: () => { damageSanity(8, 'acting'); openNeedleScene('门后的人早有防备，一针擦着你的胳膊扎在门框上。你疼得退了半步，只好换一种办法。'); } },
        { label: '下楼找徐琴帮忙', desc: '现在走，他可能会转移。', onPick: () => { damageSanity(4, 'acting'); openNeedleScene('你刚转身，身后就传来一阵冷笑。他以为你在诈他，把门缝合上了一半——你只好重新站到门前。'); } }
      ]
    });
  }
  function finishNeedle() {
    closeModal(true);
    const f = state.flags; f.six_1062_cleared = true; A.ui('good');
    grantActingBonus();
    startDialog('六楼 1062', [
      '门开了条缝。你模仿虫楼的声音又说了半句，他迟疑着把门拉开——你一拳砸偏他的下颌。',
      '还没等他倒下，走廊尽头就传来拖鞋踩过血水的声音。徐琴提着空血袋和几瓶药剂走过来，看看地上的人，又看看你：“还行，没给姐姐丢人。”',
      '“药和血袋归我，那些破罐子归你。1061和1063的储物柜也去搜搜吧——好像还有东西没搜干净。”',
      '她弯下腰，从针筒男的口袋里摸出一串钥匙，随手抛给你。'
    ], () => {
      showToast('六楼的两个麻烦都解决了', 'teal', '搜一搜 1061/1063 的杂物柜，拿回第三块拼图');
      saveGame(false); updateHUD(true);
    });
  }

  // ---------- 1034 / 1021 拼图拾取 ----------
  function handleYingClue(clue) {
    const f = state.flags;
    const map = {
      bed: { flag: 'ying_bed_done', label: '床底的抓痕', lines: ['你趴进公主床底，手电的光落在床板上。密密麻麻的抓痕里，反复刻着同一句话：“它正在看着我！”', '下面还有一行更小的字：“闭上眼也没用。”\n这间屋子的前一个住户，曾被无处不在的眼睛逼到发疯。'] },
      diary: { flag: 'ying_diary_done', label: '画册与日记', lines: ['画册上，一个看不见的小女孩总是被另一个女孩抢走娃娃、抢走爸爸妈妈。字迹歪歪扭扭：“只要我不说话，她就不知道是我。”', '日记里，一个温柔的女人每天记录着“今天又拿了点什么”：头发、耳塞、门锁、拖鞋……', '你意识到：这里住过的不止三口人。还有一个看不见的女孩——应月。'] },
      doll: { flag: 'ying_doll_done', label: '头发人偶', lines: ['娃娃堆最底下，压着一只拇指大的布偶。它是用女孩的头发编的，背后贴着姓名和生日：应月。', '布偶被一根生锈的铁钉钉在地上。你的指尖刚碰到它，就听见许多恶毒的声音——“你为什么还不死？”“这里没人爱你。”', '你拔出铁钉，把发偶收进口袋。身后传来极轻的呼吸声。\n一个穿红裙的小女孩不知何时站在了娃娃堆旁。她的眼睛是两个空洞的黑。'] }
    }[clue];
    if (!map || f[map.flag]) return;
    f[map.flag] = true;
    startDialog('1084 · ' + map.label, map.lines, () => {
      const n = ['ying_bed_done', 'ying_diary_done', 'ying_doll_done'].filter(k => f[k]).length;
      if (n >= 3 && !f.ying_clues) {
        f.ying_clues = true; A.ui('chime'); showToast('瞳屋的三条线索已齐', 'teal', '去表世界找厉雪，问问“应月的生日礼物”');
        saveGame(false); updateHUD(true);
      } else { showToast(`线索 ${n} / 3`, 'teal', '再找找 1084 里剩下的东西'); updateHUD(true); }
    });
  }
  function openYingGiftScene(note) {
    showChoice({
      kicker: 'G级隐藏任务 · 瞳屋', title: '生日礼物', lockClose: true,
      body: '你把鱼缸轻轻放在应月面前。两条金鱼摆着尾巴，在小小的玻璃缸里转了一圈。\n“我的生日礼物呢？”应月蜷在毛绒玩具堆里，声音又细又空，“爸爸妈妈说，会给我留一份生日礼物……”\n她的眼眶里，无数只眼睛正在睁开。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '把鱼缸推近她：“这是你妈妈留给你的眼睛。他们一直看着你。”', desc: '你想起厉雪查到的角膜保存瓶，和那两条被养在鱼缸里的金鱼。', true: true, onPick: finishYing },
        { label: '把明美纸人递给她：“欺负你的人，我替你记着。”', desc: '先给她一点复仇的甜头。', onPick: () => { damageSanity(8, 'child'); openYingGiftScene('应月盯着纸人看了很久，碎骨却从她身后猛地刺出来，扎进你的手腕。她尖叫着：“不是这个！不是这个！”\n她想要的不是复仇。'); } },
        { label: '什么也不说，伸手去抱她', desc: '你想像抱一个普通孩子那样抱住她。', onPick: () => { damageSanity(8, 'child'); openYingGiftScene('满屋的眼睛同时睁开，血泪从墙缝、水龙头、娃娃的玻璃珠里流下来。你被一股无形的力量推出几步，只能先稳住自己。'); } }
      ]
    });
  }
  function finishYing() {
    closeModal(true);
    const f = state.flags; f.yingyue_done = true; f.skill_childking = true; A.ui('good');
    unlockSkill('childking');
    grantPatch('p4', true); grantPatch('p5', true);
    playCineOnce('eyesClose');
    startDialog('1084 · 应月', [
      '金鱼摆着尾巴，游到鱼缸靠近她的那一边。应月伸出苍白的小手，贴在玻璃上。',
      '“妈妈的眼睛……”她轻轻地说。满墙的眼睛一只接一只闭上，像被安抚的孩子。黑骨与黑影缩回穿红裙的小小身体里。',
      '你把鱼缸搬到她的公主床旁。应月低头看着手心里皱巴巴的明美纸人，点了点头：“那……等你把欺负我的人带来，我就原谅她。”',
      '“G级隐藏任务——瞳屋，已完成。”',
      '“完成度：超过90%。唯一性奖励：专属被动「孩子王」。应月友善度 +25。”',
      '娃娃堆滚出两件被布条裹着的东西：两块拼图——张灵梵与阿美。你把它们收好，回头看了一眼。\n应月抱着鱼缸，安静地坐在床上，像一个终于等到有人来接她放学的孩子。',
      '你答应她：以后我来做你的家人。'
    ], () => {
      A.ui('pickup'); showToast('获得专属被动：孩子王', 'teal', '应月安静下来了 · 找回拼图 x2（5/7）· 孩子王已在档案中生效并可用技能点强化');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 镜神的游戏（表情记忆）
  // ============================================================
  const MIRROR_FACES = [
    { key: 'cry', name: '哭', glyph: '哭', hint: '眉尖拧起，眼眶泛红' },
    { key: 'laugh', name: '笑', glyph: '笑', hint: '嘴角上扬，眼睛弯起' },
    { key: 'anger', name: '怒', glyph: '怒', hint: '咬紧牙关，目光变硬' },
    { key: 'fear', name: '惧', glyph: '惧', hint: '瞳孔收缩，嘴唇发白' },
    { key: 'mercy', name: '悯', glyph: '悯', hint: '眉头轻蹙，眼底是温柔的难过' }
  ];
  function genMirrorSeq(len) { const arr = []; for (let i = 0; i < len; i++) arr.push(Math.floor(Math.random() * 4)); return arr; }
  function openMirrorGame() {
    ui.mirror = { round: 0, phase: 'show', seq: genMirrorSeq(3), showIdx: -1, showTimer: 0, inputIdx: 0, strikes: 0, msg: '先看它做。看清楚顺序。', lengths: [3, 4] };
    openModal({ type: 'mirror', lockClose: false });
  }
  function mirrorHTML() {
    const mg = ui.mirror; if (!mg) return '';
    const roundText = mg.phase === 'mercy' ? '最后一场 · 它学不会的表情' : `第 ${mg.round + 1} / ${mg.lengths.length} 轮 · 模仿`;
    return modalHead('G级隐藏任务 · 镜神的游戏', '你哭它也哭，你笑它也笑', '1074 等身镜 · 擅动者死', true) +
      `<div class="modal-body"><div class="mirror-wrap"><div class="mirror-stage"><div class="mirror-glass" id="mirrorGlass"><span class="mirror-title">${esc(roundText)}</span><div class="mirror-face-big" id="mirrorBig">？</div><div class="mirror-status" id="mirrorStatus">${esc(mg.msg)}</div></div><div class="mirror-sync"><span>模仿同步</span><div class="mirror-sync-track"><i id="mirrorSyncFill" style="width:${Math.round((mg.round / (mg.lengths.length + 1)) * 100)}%"></i></div><span id="mirrorStrikes">${'●'.repeat(mg.strikes)}${'○'.repeat(Math.max(0, 3 - mg.strikes))}</span></div></div>
      <div class="mirror-rules">${mg.phase === 'mercy' ? '镜中人已经学会了你教给它的全部表情。现在，做出一个它学不会的表情。' : '镜中人会先做一遍表情，然后轮到你。<br>按顺序做出同样的表情，不要做错，也不要太久。'}</div>
      <div class="mirror-faces">${MIRROR_FACES.map((f, i) => `<button class="mirror-face ${mg.phase === 'mercy' ? '' : i === 4 ? 'dim' : ''}" data-action="mirror-face" data-face="${i}" ${mg.phase === 'show' ? 'disabled' : ''}><span class="mf-glyph">${f.glyph}</span><span class="mf-name">${f.name}</span><span class="mf-hint">${f.hint}</span></button>`).join('')}</div>
      <p class="mirror-foot-note">看它做 → 轮到你。两轮不死板地模仿之后，它会等你做一个新的表情。</p></div></div>`;
  }
  function updateMirror(dt) {
    const mg = ui.mirror; if (!mg) return;
    if (mg.phase === 'show') {
      mg.showTimer += dt;
      // 脑力属性：每高于 6 的 1 点，表情展示时间 +0.035 秒（上限 1.05 秒）
      const showWindow = Math.min(1.05, 0.58 + Math.max(0, effectiveAttr('brain') - 6) * 0.035);
      if (mg.showIdx < 0) {
        if (mg.showTimer >= 0.7) { mg.showTimer = 0; mg.showIdx = 0; updateMirrorDom(); }
      } else if (mg.showTimer >= showWindow) {
        mg.showTimer = 0; mg.showIdx++;
        if (mg.showIdx >= mg.seq.length) {
          mg.phase = 'input'; mg.inputIdx = 0; mg.msg = '轮到你了。按刚才的顺序，一个一个做给它看。';
          renderModal(); return;
        }
        updateMirrorDom();
      }
    }
  }
  function updateMirrorDom() {
    const mg = ui.mirror; if (!mg) return;
    const active = (mg.phase === 'show' && mg.showIdx >= 0 && mg.showIdx < mg.seq.length) ? mg.seq[mg.showIdx] : -1;
    document.querySelectorAll('.mirror-face').forEach(el => { const i = Number(el.dataset.face); el.classList.toggle('lit', i === active); el.classList.toggle('done-face', mg.phase === 'mercy' && i === 4); el.disabled = mg.phase === 'show'; });
    const big = $('mirrorBig'); if (big) { big.textContent = active >= 0 ? MIRROR_FACES[active].glyph : (mg.phase === 'input' ? '？' : mg.phase === 'mercy' ? '…' : '·'); big.className = 'mirror-face-big' + (active >= 0 ? ' lit' : ''); }
    const st = $('mirrorStatus'); if (st) st.textContent = mg.msg;
    const fill = $('mirrorSyncFill'); if (fill) fill.style.width = Math.round(((mg.round + (mg.phase === 'input' ? 0.5 : 0)) / (mg.lengths.length + 1)) * 100) + '%';
    const strikes = $('mirrorStrikes'); if (strikes) strikes.textContent = '●'.repeat(mg.strikes) + '○'.repeat(Math.max(0, 3 - mg.strikes));
  }
  function mirrorPick(i) {
    const mg = ui.mirror; if (!mg || mg.phase === 'show') return;
    if (mg.phase === 'mercy') {
      if (i === 4) { finishMirror(); return; }
      mg.strikes++; damageSanity(4, 'mirror');
      mg.msg = '镜中人完美地模仿了。' + (mg.strikes >= 3 ? '\n它学得越来越像，灰手已经搭上了你的脚踝。冷静——哪一种表情，是只有真正想救人的时候才做得出来的？' : '\n不对。再想想：它学不会的，不是哭、笑、怒或惧。');
      if (mg.strikes >= 3) { mg.strikes = 0; damageSanity(4, 'mirror'); }
      renderModal(); return;
    }
    if (i === mg.seq[mg.inputIdx]) {
      mg.inputIdx++; A.ui('click');
      if (mg.inputIdx >= mg.seq.length) {
        mg.round++;
        if (mg.round >= mg.lengths.length) {
          mg.phase = 'mercy'; mg.msg = '它学会了你的全部表情。可它的眼睛里，始终少了一点什么。'; mg.strikes = 0; renderModal();
        } else {
          mg.seq = genMirrorSeq(mg.lengths[mg.round]); mg.phase = 'show'; mg.showIdx = -1; mg.showTimer = 0; mg.inputIdx = 0;
          mg.msg = '你全部跟上了。镜中人更清晰了一点——它又多做了一步。'; renderModal();
        }
      } else updateMirrorDom();
    } else {
      mg.strikes++; mg.inputIdx = 0; damageSanity(4, 'mirror');
      mg.msg = '做错了。镜中的灰手从镜面里伸了出来……再看清楚一点，慢一点。';
      if (mg.strikes >= 3) { mg.strikes = 0; damageSanity(4, 'mirror'); mg.phase = 'show'; mg.showIdx = -1; mg.showTimer = 0; mg.msg = '灰手把你按在镜前。它不急——再来一次。先看它做。'; }
      renderModal();
    }
  }
  function finishMirror() {
    ui.mirror = null; closeModal(true);
    const f = state.flags; f.mirror_done = true; f.skill_mirror_bless = true; A.ui('good');
    unlockSkill('mirror'); playCineOnce('mirrorGod');
    startDialog('1074 · 镜屋', [
      '你做出“怜悯”的表情。眉头轻轻蹙起，眼底泛起一点潮意——那不是演出来的。',
      '镜中人试着模仿，却怎么都学不像。它的嘴角抽动着，第一次露出了困惑，像一面终于照到光的镜子。',
      '“G级隐藏任务——镜神的游戏，已完成。”',
      '“自由技能点 +1。唯一性奖励：专属被动「镜神的祝福」——镜子类诅咒物品抗性 +30。”',
      '“编号0000玩家，当前等级：5。”',
      '你一边继续做表情麻痹它，一边慢慢退向门口。直到镜鬼被又一个“怜悯”难住，你才猛地拉开门冲出去。',
      '身后传来灰手拍打门板的闷响。等它安静下来，你靠着墙喘气，听见楼梯间里拖沓的脚步声已经走远。\n七楼到八楼的台阶，通了。'
    ], () => {
      A.ui('chime'); showToast('获得：镜神的祝福 · 八楼台阶已放行', 'gold', '镜类抗性 +30：镜子里的东西，从此不那么容易伤到你');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 楼长的记忆（管理者任务 · 试炼）
  // ============================================================
  const TRIAL_STAGES = [
    { title: '第一幕 · 门框上的头颅', body: '你推开 1091 的门。门框上方悬着一颗女孩的头颅，湿发扫过你的额头，正等着在你进门的一瞬咬断你的脖子。\n屋里传出剁骨头的声音，还有小孩在玩具堆里哭。', options: [ { t: '抄起门边的火盆扣在头上，侧身撞进屋里', ok: true }, { t: '用菜刀砍向那颗头颅', ok: false, bad: '刀砍进头颅，它却像活物一样顺着刀柄爬上来，咬住了你的手腕。' }, { t: '退回楼梯，等天亮再进来', ok: false, bad: '身后的楼梯已经被黑暗吞没。你退了一步，就像掉进冰水里。' } ], okNote: '火盆挡住了那张嘴。你撞进客厅，身后的门“砰”地自己关上。' },
    { title: '第二幕 · 厨房里的母亲', body: '厨房里，一个女人背对着你，正在砧板上剁着什么。腐烂的肉末溅到她褪色的围裙上。\n主卧的门锁着，钥匙应该在她身上。而沙发旁，一个穿病号服的男孩被绑在床腿上，昏迷不醒。', options: [ { t: '先摸清冰箱和卫生间里有什么', ok: false, bad: '冰箱里冻着一具无头的童尸，它抓住你的手腕，把你拖了进去。' }, { t: '抢下菜刀，从她围裙口袋里摸出主卧钥匙', ok: true }, { t: '躲进卫生间，反锁门喘口气', ok: false, bad: '水龙头里涌出的黑发缠住你的脚踝，把你拖进了洗手池。' } ], okNote: '你夺下菜刀，从她围裙口袋里摸出一把还带着体温的钥匙。' },
    { title: '第三幕 · 谁是真的弟弟？', body: '你开了主卧的门。病床上的哥哥仍在昏睡，床边散落着病历与出院证明。\n倒退着回到次卧，玩具堆里坐着一个满脸疤痕的孩子，正哭着叫“哥哥”。\n可你低头时，看见床底下还趴着另一个同样毁容的孩子，正死死捂着嘴，浑身发抖。', options: [ { t: '玩具堆里那个，正冲你伸出手', ok: false, bad: '你蹲下去，它忽然笑了：“嘻嘻。”一把藏着的刀刺穿了你的手掌。' }, { t: '床底下那个，一直沉默的孩子', ok: true }, { t: '分不清哪个是真的，干脆都不管', ok: false, bad: '你犹豫的两秒，门后的细长手臂已经勒住了你的脖子。这里不允许出错。' } ], okNote: '你掀开玩具堆，把那个笑着的孩子引到门边；真正的弟弟从床底爬出来，抓住了你的衣角。' },
    { title: '第四幕 · 最后的鬼', body: '黑发缠死了假弟弟，血衣在厨房的火里烧成灰，吊死鬼与桌下的阴魂都被清理干净。\n满屋的血腥味渐渐散去。病床上的哥哥眼皮动了动。\n“杀死这个房间里所有的鬼，并救下所有的人。”\n现在，只剩下最后一个了。\n它在哪里？', options: [ { t: '是厨房里那个还在剁肉的女人', ok: false, bad: '你走回厨房。她只是抱着菜刀，对着墙上的全家福流泪。她不是鬼，她也是被留在这段记忆里的人。' }, { t: '是卫生间镜子里那个没有脸的女人', ok: false, bad: '你砸碎了镜边，里面伸出无数只手。镜子里的女人只是替哥哥害怕另一个自己。' }, { t: '是此刻握着刀、站在屋子中央的你', ok: true } ], okNote: '你终于明白了——在这个家里，在哥哥的记忆里，那个最可怕的“鬼”，是举着刀的陌生人。' }
  ];
  function trialHTML() {
    const tr = ui.trial; if (!tr) return '';
    const st = TRIAL_STAGES[tr.stage]; if (!st) return '';
    return modalHead('F级管理者任务 · 楼长', '1091 · 十六岁的家', `记忆轮回 · 此前的死亡不计入惩罚，但会带走记忆`, false) +
      `<div class="modal-body"><div class="trial-wrap"><div class="trial-top"><div class="trial-death"><span>死亡计数</span><b>${tr.deaths}</b></div><div class="trial-arm"><span>手臂上的刻痕</span><strong>韩非 · 记住自己</strong></div><div class="trial-tag">管理者任务中 · 无法退出</div></div>
      <div class="trial-stage"><div class="trial-title">${esc(st.title)}</div><div class="trial-body">${nl2br(st.body)}</div>${tr.msg ? `<div class="trial-msg">${nl2br(tr.msg)}</div>` : ''}</div>
      <div class="trial-options">${st.options.map((o, i) => `<button class="choice-btn" data-action="trial-option" data-index="${i}"><span class="choice-num">${i + 1}</span><span class="choice-body"><strong>${esc(o.t)}</strong></span></button>`).join('')}</div>
      <p class="mirror-foot-note">死亡会磨掉记忆，也会磨掉人性。刻在身上的姓名与计数，是你唯一能带过轮回的东西。</p></div></div>`;
  }
  function openTrialModal() {
    ui.trial = { stage: 0, deaths: 45, msg: '……你又在血泊里醒来了。手臂上刻着“韩非”，还有四十五道旧痕。\n这一次，一定要记住自己。' };
    openModal({ type: 'trial', lockClose: true });
  }
  function trialPick(i) {
    const tr = ui.trial; if (!tr) return;
    const st = TRIAL_STAGES[tr.stage]; if (!st) return;
    const o = st.options[i]; if (!o) return;
    if (o.ok) {
      A.ui('click'); tr.stage++; tr.msg = st.okNote || '';
      if (tr.stage >= TRIAL_STAGES.length) { finishTrial(); return; }
      renderModal();
    } else {
      tr.deaths++; damageSanity(6, 'trial');
      tr.msg = '你在血泊里猛地睁开眼——手臂上又添了一道血痕。\n“刚才那一次死了。你忘了一部分自己，但还记得自己叫韩非。”\n\n' + (o.bad || '');
      renderModal();
    }
  }
  function finishTrial() {
    const deaths = ui.trial ? ui.trial.deaths : 45;
    state.stats.trialDeaths = deaths; ui.trial = null; closeModal(true);
    const f = state.flags; f.warden_done = true; f.warden_title = true; f.skill_zhaohun = true;
    unlockSkill('zhaohun');
    grantPatch('p6', true); grantPatch('p7', true);
    A.ui('good');
    playCineOnce('wardenMemory');
    startDialog('血丝房间 / 卖头盔的老人', [
      '刀尖转向自己的一刻，整间屋子安静了。束缚着徐琴和木偶的血丝一根根断裂。',
      '病床上的男孩走下来。每走一步，他就老去一岁。走到你面前时，已经成了那个在来生旧货店把头盔卖给她的白发老人。',
      '“你还记得自己叫什么吗？”\n“韩非。”\n“那你记得，自己一共死了多少次吗？”\n“' + deaths + '次。”',
      '“你刚才经历的，是我小时候的记忆。只有最不幸的人才会拥有黑盒。它选择了我，我又选择了你。”',
      '“打开反面的盖子，可以彻底毁掉这个充满灾厄、不幸的世界。打开正面，能找到离开的路，救赎这里。我选了反面，失败了。”',
      '“我想救赎这个世界。但我也觉得，有些东西应该被毁掉。”\n你双手抓住黑盒上下两面，同时掀开。',
      '盒子里没有异变——里面还是黑盒。\n“每提升一级管理者，就能打开一层。走到最后的人，才知道里面藏着什么。”\n老人把黑盒放进你的心口，消失前的最后一句话是：“加快探索吧。在我当年找到的答案出现之前。”',
      '“编号0000玩家，你已越阶完成F级管理者任务——楼长。”\n“获得F级管理者称号「楼长」。获得可成长F级管理者天赋「招魂」。当前等级：6。”',
      '“招魂：有一定概率将拥有撞灵体质的玩家，以某种形式呼唤到身前。每个夜晚只能使用一次。”',
      '徐琴就坐在你身边，餐刀上的血越擦越多。你如实告诉她：我是为了找你，才上的九楼，在那个梦里死了' + deaths + '次。\n她擦刀的手停了一下，没抬头，只轻轻“嗯”了一声。\n“徐琴友善度 +20。你和徐琴的邻里关系，升至友好。”',
      '她告诉你，1094那个戴着面具的木偶是从游乐园逃出来的；最后两块拼图，就藏在九楼的角落。\n而十楼，那扇一直紧闭的门，终于为你打开了。'
    ], () => {
      A.ui('chime'); showToast('获得：F级称号「楼长」 / 天赋「招魂」 / 九楼拼图 x2（7/7）', 'gold', '十楼已开放。去1101看看楼长留下的东西，然后回1044完成拼图');
      saveGame(false); updateHUD(true);
    });
  }

  // ============================================================
  // 终章：人体拼图与黑盒
  // ============================================================
  function openFinaleScene(note) {
    showChoice({
      kicker: 'F级血色任务 · 人体拼图', title: '最后一块拼图', lockClose: true,
      body: '你把七块残躯带回最深处卧室，按记忆里的位置，一块一块拼回魏有福的身上。可刚拼好，黑红的血就从缝隙里渗了出来——里面传来一个小女孩的哭声。\n七具躯体猛地暴起，黑线把它们绞成一团巨大的怪物。怪物的心口，浮出一张干净、无暇的脸。\n八号。\n最后一块拼图，不是碎片，而是一个完整的人。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '一手拽出女孩，一手把拼图填回怪物胸口', desc: '第七块嵌进缺口，怪物的形状终于完整了。', true: true, onPick: openFinaleScene2 },
        { label: '先把七块拼图拼回魏有福', desc: '你想先让那个总挡在别人前面的男人完整起来。', onPick: () => { damageSanity(8); openFinaleScene('血肉不肯融合。黑线从缺口里伸出来，把拼图又吐回了地上。先救那个女孩——她才是关键。'); } },
        { label: '退出去，叫徐琴来帮忙', desc: '这张脸才是症结。', onPick: () => { damageSanity(6); openFinaleScene('你刚退到门口，房门就消失在墙里。七道痛苦的视线一齐落在你身上——这里没有退路。'); } },
        { label: '以杀证道：不碰拼图，直接拔刀屠戮七魂', desc: '跳过合魂剧情，开启终章 BOSS 战。击杀小八后，拼图物证全部永久灰化，只能走向屠戮结局。', onPick: startXiaobaDuel }
      ]
    });
  }
  function startXiaobaDuel() {
    closeModal(true);
    runtime.wantResumeLock = true;
    if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; ui.screen = 'playing'; }
    const e = combat ? combat.spawnEnemy('xiaoba', 430, D.floorTop(4) + 140, { uid: 'duel:xiaoba:d' + state.fusion.day + ':' + Date.now(), awake: true }) : null;
    if (e) { e.alerted = true; e.dormantBoss = false; e.state = 'chase'; }
    runtime.invulnT = Math.max(runtime.invulnT || 0, 1.2);
    showToast('以杀证道 · 终章 BOSS 战', 'red', '小八与七魂护卫显形。靠近它并出手；死亡会留下永久代价，拼图物证也会在你胜利时全部灰化。');
    A.stinger(); updateHUD(true);
  }
  function openFinaleScene2(note) {
    showChoice({
      kicker: 'F级血色任务 · 人体拼图', title: '唯一的家人', lockClose: true,
      body: '怪物完整了。可它没有平静下来，反而发出比刚才更响的哀鸣，屋里的寒意几乎把你的脚冻在地上。\n小八赤着脚，被黑线拖在半空。她没有看你，只是望着那团由七个人组成的怪物。\n她的眼睛那么干净。' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '让女孩自己去拥抱他们', desc: '她轻轻说：“这是我的家人。我唯一的家人。”', true: true, onPick: finishFinale },
        { label: '冲上去把她从黑线里拽回来', desc: '你怕她再被吞进去。', onPick: () => { damageSanity(8); openFinaleScene2('黑线像有生命一样缠住你的手臂。小八回头看了你一眼，摇了摇头。\n她还想回到他们身边去。'); } },
        { label: '举刀去砍那些黑线', desc: '蛮力解不开这些怨恨。', onPick: () => { damageSanity(8); openFinaleScene2('刀砍在黑线上，震得你虎口发麻，黑线却一根也没断。\n你想起上次碰到它时的绝望——得换个办法。'); } }
      ]
    });
  }
  function finishFinale() {
    closeModal(true);
    const f = state.flags; f.family_restored = true; f.skill_touch = true;
    unlockSkill('touch');
    state.sanity = clamp(state.sanity + 30, 0, maxSanity()); A.ui('good');
    playCineOnce('reunion');
    startDialog('1044 · 最深处卧室', [
      '小八赤脚走过去，张开短短的手臂，抱住了那个比她高大许多的怪物。',
      '怨气像被戳破的气球，一点点瘪了下去。黑线寸寸断裂，怪物裂开——七个人按着死亡的时间，一个接一个从里面爬出来。',
      '魏有福第一个站起来。他的身体好完整，阴冷的气息却比从前更淡了。他看向你，苍白嘴唇抖了很久，说出两个字：“谢谢。”',
      '“F级血色任务——人体拼图，已完成。”\n“三倍经验结算。自由技能点 +1。魏有福等八名受害者友善度 +10。”',
      '“由于你亲自把死者的灵魂拼完整，获得稀有奖励：F级能力「触摸灵魂深处的秘密」。编号0000玩家，当前等级：7。”',
      '“已获得魏有福的认可。你们的关系被定义为——家人。”',
      '人生图谱的「家人」栏里，第一次出现了一串名字：魏有福、阿美、崔天赐、崔彩依、肖晴、张灵梵、谷烨，还有小八。',
      '客厅的电视还开着。今晚的44台没有雪花，也没有阴间动画，只是一段很普通的家庭录像：好多人围着一桌热饭，笑得很吵。',
      '你转过头，擦了擦脸。\n“原来这就是……有家人的感觉。”'
    ], () => {
      A.ui('chime'); showToast('F级任务「人体拼图」完成 · 获得「触摸灵魂深处的秘密」', 'gold', f.real_truth ? '回到1044客厅，打开黑盒，做出最后的选择' : '去表世界找厉雪收网，再回1044打开黑盒');
      saveGame(false); updateHUD(true);
    });
  }
  function openBlackBoxChoice() {
    const ready = !!state.flags.real_truth;
    showChoice({
      kicker: '终章 · 黑盒的两面', title: '你要打开哪一面？', lockClose: true,
      body: '黑盒握在手里，比想象中要轻。\n上任楼长选了反面，失败了。他说，正面、反面的力量可能都想杀你。\n“我没有信心。但这和做选择又有什么关系？”\n\n' + (ready ? '（现实里，厉雪已经收网。三段真相、双生花的结局，都已经有了着落。）' : '（现实调查尚未完成。若能先把三段真相交给厉雪，或许你能同时打开两面。）'),
      choices: [
        { label: '正面 · 找到离开的路，救赎这个世界', desc: '更温和的一条路。你会醒来，但有些东西可能永远留在1044。', onPick: () => chooseEnding('front') },
        { label: '反面 · 彻底毁掉这个充满灾厄的世界', desc: '和上任楼长一样的选择。没有人知道尽头是什么。', onPick: () => chooseEnding('back') },
        ready ? { label: '两面皆开 · 救赎该救的，毁掉该毁的', desc: '“我想救赎这个世界。但我也觉得，有些东西应该被毁掉。”', true: true, onPick: () => chooseEnding('both') } : { label: '两面皆开（尚未满足条件）', desc: '先把现实里的三段真相交给厉雪，完成收网。', disabled: true },
        { label: '收回手，先不打开', desc: '黑盒不会跑。也许还有没做完的事。', onPick: () => closeModal() }
      ]
    });
  }

  // ============================================================
  // 互动分发
  // ============================================================
  function enterIndoor(buildingId) {
    const cfg = D.INTERIORS && D.INTERIORS[buildingId];
    if (!cfg || state.map === 'apartment' || (state.map === 'indoor' && state.indoorId === buildingId)) return;
    if (state.map === 'realworld') state.indoorReturn = { x: state.player.x, y: state.player.y, yaw: Number(state.player.yaw) || 0, pitch: Number(state.player.pitch) || 0 };
    if (driving && driving.isActive && driving.isActive()) return;
    if (pointerLocked) releasePointerLock();
    clearKeys();
    state.map = 'indoor'; state.indoorId = buildingId;
    const sp = cfg.spawn || D.INTERIOR_SPAWN;
    state.player.x = sp.x; state.player.y = sp.y; state.player.yaw = Number(sp.yaw) || 0; state.player.pitch = 0;
    state.player.dirX = -Math.sin(state.player.yaw); state.player.dirY = -Math.cos(state.player.yaw); state.player.moving = false; state.crouch = false;
    runtime.invulnT = 1.2; runtime.chase = false; runtime.nearest = null; runtime.prompt = null; runtime.watchers = []; runtime.lastFloor = 0; runtime.stairFloor = null; runtime.dangerDirty = true; runtime.hudT = 0;
    if (window.Game3D && window.Game3D.enterIndoor) window.Game3D.enterIndoor(buildingId);
    try { A.ui('open'); } catch (e) { __wdbg(e); }
    A.setZone('home'); A.setTension(false); flashFade();
    updateCamera(0, true); updateHUD(true); saveGame(false);
    showBanner(cfg.title || '室内', cfg.sub || '推门可回到街区', '表世界 · 室内');
  }
  function exitIndoor() {
    if (state.map !== 'indoor') return;
    const ret = state.indoorReturn || { x: 235, y: 560, yaw: 0, pitch: 0 };
    state.map = 'realworld'; state.indoorId = null; state.indoorReturn = null;
    state.player.x = ret.x; state.player.y = ret.y; state.player.yaw = Number(ret.yaw) || 0; state.player.pitch = Number(ret.pitch) || 0;
    state.player.dirX = -Math.sin(state.player.yaw); state.player.dirY = -Math.cos(state.player.yaw); state.player.moving = false; state.crouch = false;
    runtime.invulnT = 1.2; runtime.nearest = null; runtime.prompt = null; runtime.chase = false; clearKeys();
    if (window.Game3D) { if (window.Game3D.enterIndoor) window.Game3D.enterIndoor(''); }
    try { A.ui('close'); } catch (e) { __wdbg(e); }
    A.setZone('home'); flashFade(); updateCamera(0, true); updateHUD(true); saveGame(false);
  }
  function indoorAction(it) {
    switch (it.action) {
      case 'exit': exitIndoor(); return;
      case 'panel': if (it.panel) { try { A.ui('open'); } catch (e) { __wdbg(e); } openModal({ type: it.panel }); } return;
      case 'open_backpack': openBackpack(); return;
      case 'enter_apartment': {
        const gate = window.GameFusionRules ? window.GameFusionRules.canEnterApartment(state) : { ok: true };
        if (!gate.ok) { A.ui('deny'); startDialog('出租屋 · 游戏头盔', ['“' + gate.reason + '。”', '黑盒只在午夜零点到凌晨四点打开通道。现在 ' + formatClock(state.worldMinutes) + '，先按 Y 处理现实事务，或休整到 23:55 等待午夜窗口。']); }
        else enterApartmentFromReal();
        return;
      }
      case 'rest': {
        state.sanity = Math.min(maxSanity(), state.sanity + 20);
        state.worldMinutes = (state.worldMinutes + 30) % 1440; state.gameHour = Math.floor(state.worldMinutes / 60) % 24;
        try { A.ui('chime'); } catch (e) { __wdbg(e); }
        showToast('休息了片刻', 'teal', `精神 +20 · 当前 ${Math.round(state.sanity)} / ${maxSanity()} · 时间 +30 分钟`);
        saveGame(false); updateHUD(true); return;
      }
      case 'heal': {
        if (state.sanity >= maxSanity()) { showToast('状态良好', 'teal', '精神已满，不需要诊疗。'); return; }
        if ((state.career.cash || 0) < 80) { A.ui('deny'); showToast('现金不足', 'amber', '诊疗需要 80 现金；可先通过试镜或经营获得片酬。'); return; }
        state.career.cash -= 80; state.sanity = maxSanity();
        try { A.ui('good'); } catch (e) { __wdbg(e); }
        showToast('诊疗完成', 'teal', '精神回满 · 现金 -80'); saveGame(false); updateHUD(true); return;
      }
      default: return;
    }
  }

  function handleInteract(it) {
    const f = state.flags;
    switch (it.kind) {
      case 'city': {
        enterIndoor(it.buildingId);
        break;
      }
      case 'indoor': {
        indoorAction(it); break;
      }
      case 'object': {
        const d = D.DIALOGUES[it.dialog]; if (!d) break;
        startDialog(d.speaker, d.lines); break;
      }
      case 'echo': pickEcho(it.echo); break;
      case 'npc': interactNpc(it.npc); break;
      case 'patch': {
        const pid = it.patchId, p = patchById(pid), lines = {
          p1: ['你翻开储物间最底下的纸箱。童装的吊牌下面，压着一块已经发凉的指骨，还有半枚童模的纽扣。', '“第一块拼图。”\n你想不起这个孩子的名字，可电视上那张模糊的脸，忽然清晰了一瞬。'],
          p2: ['灵坛已经碎了，白米和香灰下露出一个暗格。里面躺着一块裹着符纸的残躯，和一只睫毛上沾着纸灰的眼睛。', '“第二块拼图。”\n角落的纸人轻轻晃了晃，像是在说谢谢。'],
          p3: ['杂物柜里堆着发臭的血袋和针管。你把它们拨开，摸出一个用黑布包着的小盒子。', '盒子里是一截腕骨。黑布背面绣着一个名字：肖晴。她本该站在讲台上的。']
        }[pid] || [p.desc];
        collectPatch(pid, lines, pid === 'p3' ? () => { f.six_explored = true; f.six_cleared = true; state.currency += 2; A.ui('good'); showToast('G级主线任务「探索六楼」已完成', 'teal', '六楼清空 · 香火 +2'); saveGame(false); updateHUD(true); } : null);
        break;
      }
      case 'fuse': {
        f.fuse_done = true; f.met_meng = true; state.currency += 1; A.ui('power');
        startDialog('1031 · 保险丝盒', ['你拉下总闸，把烧断的保险丝换好。客厅的灯闪了两下，亮了起来。', '“好孩子，先别开灯。”孟诗从厨房探出头，手里端着一盘刚包好的饺子，“……阿婆眼神不好。过来，先吃口热的。”'], () => { showToast('孟诗友善度 +5', 'teal', '再和孟诗说说话，问问对面那扇贴满符纸的门'); saveGame(false); updateHUD(true); });
        break;
      }
      case 'icebox': {
        if (!f.meng_truth) startDialog('上锁的卧室', ['门上挂着一把老式铜锁。孟诗说，那是她孩子的房间，谁也不能进。', '门缝里渗出一点冰冷的白气，像是有台老冰柜在昼夜不停地响。']);
        else startDialog('冰柜与烂书', ['你掀开黑布。冰柜里仍是一摞冻得发硬的烂书，书下露出那张陌生人的脸。', '最上面那本叫《灵魂的蝴蝶》，封面印着一行字：神经灰质的花园里，灵魂像蝴蝶一样振翅。', '“我会让老三伏法的。”你在心里说。']);
        break;
      }
      case 'ku': openKuScene(''); break;
      case 'tv': {
        if (f.tv_done) { startDialog('44台', ['电视还在放。雪花里偶尔掠过一桌人吃饭的影子，碗筷碰在一起，热闹得像真的一样。', '你伸手拍了拍机壳。屏幕闪了一下，那些影子没有消失。']); break; }
        if (!f.know_wei_wish) { startDialog('1044 · 老式电视', ['你在客厅找到一台老式方箱电视，调到 44 台时，雪花里传出一个男人的声音，断断续续地念着：“拆解、化蛹、解脱、美……”', '你忽然意识到：你连魏有福是谁、他想要什么都不知道。这样坐下去，只会被那张脸拖进屏幕里。', '该先醒过来，去现实里的北街21号院问问他的父亲。\n（也可以按 E 查看1044客厅里的头盔，退出游戏。）']); break; }
        openTVScene(''); break;
      }
      case 'bathmirror': {
        if (!f.tv_done) { startDialog('水雾镜', ['卫生间的镜子蒙着厚厚的水雾。你伸手抹了一下，雾气又慢慢合拢。', '水声从身后传来。你决定先完成客厅里那件新手任务。']); break; }
        if (!f.eight_song) {
          playCineOnce('song');
          startDialog('1044 · 水雾镜', [
            '镜子里的雾气忽然自己散开了。七道残缺的人影被黑线拆开、拉长，又缝成一个巨大的怪物。',
            '怪物的胸口浮出一张陌生女孩的脸——十三四岁，赤裸着肩膀，一根黑线贯穿她的身体。她睁开了眼睛。',
            '她不会说话，只看着电视里的画面，断断续续地哼起一首短歌：\n“爸爸把妈妈的长发，缝成我的新衣裳。\n乖孩子有糖吃，坏孩子要去食堂。\n哥哥姐姐去了远方，弟弟妹妹越来越少。\n爸爸说我缺一双翅膀——”',
            '你看见水汽上浮现一行反字。辨认了很久：“那个孩子马上就要出现了。帮帮她。”',
            '你用力记住歌里的词：森林、黑房子、新衣裳、翅膀。\n也许现实里的警察，能听懂这首歌。'
          ], () => {
            f.eight_song = true; state.currency += 1; markDoc('song', true); A.ui('chime');
            showToast('获得线索：八号的短歌', 'teal', '把森林、黑房子、新衣服和翅膀告诉厉雪 · 香火 +1');
            saveGame(false); updateHUD(true);
          });
        } else { startDialog('水雾镜', ['镜子里的雾气不再写字。', '可你每次经过，总觉得有一双干净的眼睛，在水汽后面安静地看着你。']); }
        break;
      }
      case 'deep': {
        if (f.family_restored) { startDialog('最深处卧室', ['七个人并排坐在床边，小八夹在中间，脚够不到地面。魏有福抬头看见你，朝旁边挪了挪，给你留出一个位置。', '阿美把手里的梳子递给你，崔彩依和崔天赐在抢一只玩具熊，肖晴在讲一个只有大学生才听得懂的笑话。', '“今晚的电视演什么？”魏有福问。', '你坐下来，第一次觉得，44 台的信号似乎也没那么差了。']); break; }
        if (f.warden_done && patchesCount() >= 7 && !(state.fusion && state.fusion.xiaobaSlain)) { openFinaleScene(''); break; }
        startDialog('最深处卧室的门', ['门缝里透出针一样的冷气。七道背影并排坐在床边，老式电视的声音从门板里渗出来。', '你下意识摸了摸口袋：拼图 ' + patchesCount() + ' / 7。' + (patchesCount() >= 7 ? '\n七块都齐了，可你总觉得还少一个关键。也许要先弄清楚楼长的事。' : '\n还不到时候。先把七块拼图找齐，再去会一会楼上的东西。')]);
        break;
      }
      case 'bed': {
        const before = state.sanity, heal = calcLevel() >= 7 ? 40 : 20; // Lv.7「家人」：在 1044 旧床休息恢复翻倍
        state.sanity = Math.min(maxSanity(), state.sanity + heal); A.ui('chime'); saveGame(false); updateHUD(true);
        showToast('你在旧床上躺了一会儿', 'gold', `精神阈值 +${round(state.sanity - before)}${calcLevel() >= 7 ? '（家人特权：恢复翻倍）' : ''} · 进度已保存`);
        break;
      }
      case 'headset': {
        const gate = window.GameFusionRules ? window.GameFusionRules.canEnterApartment(state) : { ok: true };
        if (!gate.ok) {
          A.ui('deny');
          startDialog('出租屋 · 游戏头盔', ['“' + gate.reason + '。”', '黑盒只在午夜零点到凌晨四点打开通道。现在是 ' + formatClock(state.worldMinutes) + '（' + (window.GameFusionRules ? window.GameFusionRules.timePhase(state.worldMinutes) : '') + '）。\n先按 Y 打开今日待办，处理现实经营；在出租屋休整到 23:55，等午夜窗口开启后再戴上头盔。']);
          break;
        }
        enterApartmentFromReal(); break;
      }
      case 'helmet': {
        if (!f.tv_done) {
          if (!f.know_wei_wish) { startDialog('游戏头盔 / 系统', ['退出键是灰色的。\n“游戏时长超过三小时，并且至少完成一件任务后，才可以退出游戏。”', '你低头看着手里那枚冰凉的头盔，忽然想起：你甚至不知道魏有福是谁，不知道他想要什么。', '先回现实，去北街21号院问问他的父亲吧。\n（你摘下头盔，把连接线一根根拔掉。）'], () => exitToRealworld()); }
          else startDialog('游戏头盔 / 系统', ['退出键是灰色的。\n“游戏时长超过三小时，并且至少完成一件任务后，才可以退出游戏。”', '客厅里的44台还亮着。先去把那个“看电视”的新手任务完成。']);
          break;
        }
        exitToRealworld(); break;
      }
      case 'blackbox': openBlackBoxChoice(); break;
      case 'npcspecial': interactNpc(it.npc); break;
      case 'kitchen': { if (state.flags.xq_slain) { startDialog('1052 · 熄灭的灶台', ['灶台已经冷了。徐琴不在了，砂锅里只余一层发黑的药渣。', '这里再也没有人能换给你红烛和安神汤。']); break; } openShop(); break; }
      case 'eatroom': {
        if (!f.no_look_done) startDialog('1051 · 吃人的房间', ['1051的门虚掩着。里面比楼道还要黑，像整间屋子的光都被吞干净了。', '黑暗深处，慢慢睁开两只猩红的眼睛。鼻尖同时涌来一股停尸房般的恶臭。', '你的戒指冻得发痛。你本能地退后——现在，最好别进去。']);
        else startDialog('1051 · 吃人的房间', ['黑暗里的两点猩红慢慢眯了起来，像吃饱了的猫。', '它伸出一缕黑雾，把门边一只空盘子卷了回去。“咀嚼”声很轻，听着竟有点心满意足。', '你悄悄把1051的门掩上。至少今晚，它不会再饿了。']);
        break;
      }
      case 'den': openDenScene(''); break;
      case 'needle': {
        if (!f.six_1064_cleared) { startDialog('1062 · 门缝', ['1062的门缝里夹着一支用过的针筒，针尖还挂着血珠。', '窗户后面有道人影一闪而过。你听见1064那边传来粗重的呼吸声——现在过去，你可能会被两面夹击。']); break; }
        openNeedleScene(''); break;
      }
      case 'loot6': {
        if (!f.six_explored) {
          collectPatch('p3', [
            '1061和1063的杂物柜里塞满了血袋、针管和几件撕破的囚服。你把它们一件件拨开，摸出一个用黑布包着的小盒子。',
            '盒子里是一截腕骨，黑布背面绣着一个名字：肖晴。',
            '她二十岁，是女大学生，也是兼职家教。她本该站在讲台上，把粉笔字写得工工整整。',
            '“第三块拼图。”你把盒子收进怀里。六楼的四间房，终于都搜干净了。'
          ], () => {
            f.six_explored = true; f.six_cleared = true; state.currency += 2; A.ui('good');
            showToast('G级主线任务「探索六楼」已完成', 'teal', '六楼清空 · 香火 +2');
            saveGame(false); updateHUD(true);
          });
        }
        break;
      }
      case 'mirror': {
        if (f.mirror_done) { startDialog('1074 · 镜屋', ['镜中人比上次更像你了。它冲你缓慢地笑了一下，像是在问：今天，还要玩吗？', '你答应过它，要回来告诉它什么叫真正的救赎。\n不是现在。但你会回来的。']); break; }
        startDialog('1074 · 镜屋', ['1074的门锁早就被人弄坏了。你推门进去，客厅正中央立着一面等身镜，正对着门口。', '镜子里照不出你的人影，只有一行用血写下的字：擅动者死。', '身后传来沉重的脚步声——那些追你的东西，也上楼了。你的后背碰到了冰凉的镜面。', '系统提示音在耳边响起：“G级隐藏任务——镜神的游戏，已触发。”'], () => openMirrorGame());
        break;
      }
      case 'yingclue': handleYingClue(it.clue); break;
      case 'yinggift': {
        if (!f.ying_clues) { startDialog('1084 · 空鱼缸', ['一个小小的鱼缸架在客厅角落，水已经干了，只剩几粒彩色石子。', '娃娃堆里传出很轻的声音：“我的生日礼物呢……”\n你应该先查清这间屋子的三条线索。']); break; }
        if (!f.goldfish) { startDialog('1084 · 空鱼缸', ['空鱼缸。应月一直念着“生日礼物”。', '也许现实里的厉雪能查到那是什么。先把在这里看到的线索告诉她。']); break; }
        if (f.yingyue_done) { startDialog('1084 · 应月', ['应月抱着鱼缸坐在床沿，两条金鱼在她指间游来游去。', '她抬起头，小声问：“你明天还会来吗？”\n“会。”你说。']); break; }
        openYingGiftScene(''); break;
      }
      case 'trial': {
        if (f.warden_done) { startDialog('1091 · 楼长的记忆', ['1091又变回了普普通通的旧居。遗照上的脸不见了，火盆里的灰也冷透了。', '门后只剩下一条被血丝勒出的浅痕。你知道，前任楼长已经魂飞魄散。']); break; }
        if (patchesCount() < 5) { startDialog('九楼 · 1091', ['九楼的楼道竟然异常普通。没有血，没有臭味，安静得像没人住过。', '你走到1091门前，戒指却忽然冷得发痛。门缝里传来许多声音：剁骨头的声音、小孩的哭声、头发摩擦瓷砖的沙沙声。', '你低头看口袋：拼图只有 ' + patchesCount() + ' / 7。\n至少得找回五块，才有资格推开这扇门。']); break; }
        openConfirm({ title: 'F级管理者任务 · 楼长', body: '1091门后有楼长小时候的记忆，也是每任楼长都要走一遍的轮回。\n\n· 建议等级：Lv.6「见习楼长」；你当前 Lv.' + calcLevel() + (calcLevel() < 6 ? '，属于越阶挑战。' : '，已达标。') + '\n· 脑力属性与知识类技能会降低试炼失误时的精神损失（每 2 点脑力 -1，最低 1）。\n· 在记忆里死亡没有通常的死亡惩罚，但每次都会失去一部分记忆。\n· 进入后无法退出，直至通关。\n\n你要推开这扇门吗？', confirmLabel: '推开它', onConfirm: openTrialModal }); break;
      }
      case 'muppet': {
        if (!f.warden_done) { startDialog('1094 · 门缝', ['1094的门缝里，立着一只比人还高的木偶。它脸上的彩绘面具正对着门，胸口敞开着，堆着几颗早已腐烂的心脏。', '你的戒指冷得发烫。它似乎受了很重的伤，可你仍能听见胸腔里传来极轻的“咚、咚”。', '现在，最好不要靠近。']); break; }
        startDialog('1094 · 戴面具的木偶', ['那只木偶靠在墙角，木制的关节上还缠着断裂的血丝。它脸上的面具摘不下来，面具后面没有五官。', '“它十几年前从附近的游乐园逃出来，被楼长收留了。”徐琴的声音从门口传来，“面具才是它的本体。以前楼长就是靠它巡楼的——那阵蹦蹦跳跳的脚步声，就是它。”', '你蹲下来，对木偶说：“等你好了，带我去那个游乐园看看。有人告诉我，迷宫最深处有一扇门。”', '木偶没有回答。它胸口的心脏轻轻跳了一下。']);
        break;
      }
      case 'wallmap': {
        startDialog('1101 · 墙上的手绘地图', ['1101干净得不像话。没有灰尘、霉味，也没有血。墙上挂着一幅手绘地图，用红笔圈起了周边好几栋建筑。', '最远的一角，画着一个歪歪扭扭的红问号：出口？\n地图西侧，一所学校被红笔反复圈了三遍——益民私立学院。', '你逐条把路线背下来。手指抚过墙面时，系统提示音响起：“已记录：已探索区域——幸福小区一号公寓。地图功能已解锁。”', '“每个提升一级管理者，就能打开一层。”\n你摸了摸心口。那里住着一只黑盒，还有下一只。'], () => {
          f.map_unlocked = true; A.ui('chime'); showToast('地图已解锁：幸福小区一号公寓', 'teal', '书桌上好像还放着前任楼长的遗物');
          saveGame(false); updateHUD(true);
        });
        break;
      }
      case 'desk1101': {
        startDialog('1101 · 书桌', ['书桌上摆着一张教师工作证，和一本封皮发黑的习题册。', '“益民私立学院 · 教师工作证”——G级血色物品。佩戴可自由进入学院。地图上，它被红笔圈了三遍。', '那本习题册叫《被诅咒的课后作业》。每一页都写着新的题目，旧题被墨水涂掉，墨迹里隐约透出孩子的脸。', '你把它们收进怀里。系统提示：“这两件遗物已经跟随你。前任楼长把记忆撕成碎片，藏在了红圈标注的每一栋建筑里。”'], () => {
          f.loot_1101 = true; f.teacher_pass = true; f.cursed_homework = true; A.ui('pickup');
          showToast('获得：益民私立学院教师工作证 / 被诅咒的课后作业', 'gold', '这些是前一百章留下的线头——益民私立学院、游乐园与「出口？」');
          saveGame(false); updateHUD(true);
        });
        break;
      }
      default: break;
    }
  }

  // ============================================================
  // NPC 与试镜 / 现实调查
  // ============================================================
  function interactNpc(id) {
    if (id === 'meng') talkMeng();
    else if (id === 'xuqin') { if (!state.flags.no_look_done) { showToast('1052没有回应', 'red', '门板上写满了“死”字。先完成楼梯间的考验。'); return; } if (!state.flags.xq_friend) openDinnerScene('', 1); else talkXuqinDynamic(); }
    else if (id === 'lixue') talkLixue();
    else if (id === 'huangying') talkHuang();
    else if (id === 'jiangyi') talkJiangyi();
    else if (id === 'wei') talkWei();
    else if (id === 'changshou') talkChangshou();
  }
  function talkMeng() {
    const f = state.flags;
    if (!f.fuse_done) { startDialog('孟诗', ['“新搬来的？住 1044 吧……那屋子有些年头了，夜里别总开着灯。”', '她指了指客厅墙上的电闸盒，有些不好意思地笑了笑：“阿婆正想包点饺子，可家里的保险丝断了。”', '“你要是不嫌弃，帮阿婆看看？换好了，阿婆请你吃饺子。”']); return; }
    if (!f.talisman_given) {
      startDialog('孟诗', ['“亮堂多了。谢谢你，孩子。”孟诗端出一盘热腾腾的饺子，却没怎么动筷。', '“你住的那间屋子对面——1034，门上贴着符纸。那间屋子，以前总丢孩子。”', '“晨晨是阿婆的孙子。他总说，有个叫‘哭’的朋友在等他。昨天他又跑出去，到现在还没回来……”', '她从贴身的衣袋里取出一枚斑驳的玉坠，郑重地给你戴上：“这是阿婆的母亲留下的。夜里走道黑，戴着它，心里踏实。”', '“拿着。对面的门，开电灯是看不清的。要是遇见那些孩子……护身符会替你挡一下。就一下。”'], () => {
        f.talisman_given = true; f.met_meng = true; A.ui('pickup'); showToast('获得物品：孟诗的护身符', 'gold', '去三楼对面的 1034，把晨晨带回来');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (!f.chenchen_saved) { startDialog('孟诗', ['“晨晨还在 1034……那扇门后有很多孩子，阿婆腿脚不好，进去只会添乱。”', '她替你理了理衣领，握住那枚玉坠：“握紧它。别怕，但也别逞强。”']); return; }
    if (!f.meng_truth) { openMengTruthDialog(); return; }
    if (f.family_restored) { startDialog('孟诗', ['“阿婆听见你屋里有人笑了。还有个小姑娘，在唱歌。”', '她把饺子往你面前推了推，眼角弯起来：“快趁热吃。吃完了，就回家。”']); return; }
    if (!f.case_meng) { startDialog('孟诗', ['“老三的事……阿婆已经告诉你了。可阿婆不知道，还能信任谁。”', '她看着你：“你如果认得信得过的警察，就告诉他们吧。十年了，该有个结局了。别学阿婆，一直等。”']); return; }
    startDialog('孟诗', ['“那间屋子的事，你已经知道了。阿婆守着那个秘密十年，总怕说出口，就真的再也等不到他回来。”', '“可守着尸体等来的，不是孩子。”她抬起头，眼里很平静，“你忙你的去吧。这栋楼还有很多人，在等人把他们的结局写完。”']);
  }
  function openActingScene(note) {
    showChoice({
      kicker: '老城区 · 北街15号院《恶之花》片场', title: '试镜 · 第二受害人魏有福', lockClose: false,
      body: '姜义把剧本卷成一个筒，指了指楼道。“别演鬼。鬼人人都怕——我要你演一个人。”\n“魏有福，二十六岁，普通上班族，常年加班。那天深夜，他走在回家的楼道里，忽然觉得……身后有人。”\n“来，给我一段。”' + (note ? '\n\n' + note : ''),
      choices: [
        { label: '瞪大眼睛，尖叫着抱头乱跑', desc: '把恐惧全都摆在脸上。', onPick: () => openActingScene('姜义捏了捏眉心：“跑龙套的都比你像样。我让你演恐惧——不是让你扮演滑稽。”\n再想想：你刚才在楼下见过真正的六楼邻居。他害怕的时候，脸上是什么样子？') },
        { label: '表情平静，手指却攥紧公文包，瞳孔慢慢收缩', desc: '恐惧不在大喊大叫里。它藏在那些忍着不发出声音的小动作里。', true: true, onPick: finishActing },
        { label: '抱歉，我演不了，先走了', desc: '现在就离开片场。', onPick: () => closeModal() }
      ]
    });
  }
  function finishActing() {
    closeModal(true);
    const f = state.flags;
    playCineOnce('audition'); grantActingBonus();
    startDialog('姜义 / 剧组', [
      '你没有嚎叫，也没有跑。灯很亮，楼道里挤满人，你却像真的看见了什么——嘴角的肌肉先抽了一下，手指慢慢收紧，呼吸变浅，视线却死死定在半空。',
      '片场安静了几秒。',
      '“好。”姜义把卷成筒的剧本在手心一拍，“就你了。魏有福，你演。”',
      '“别怪我把话说在前头：后面有场戏，家属要到场。他们不是来看我们怎么死的，是来看我们怎么活着的。”',
      '你接过剧本。封面四个字，墨迹未干：《恶之花》。'
    ], () => {
      f.film_job = true; state.currency += 1; A.ui('chime');
      showToast('获得演出机会：《恶之花》魏有福', 'gold', '姜义认可了你的演技 · 香火 +1。记得常回片场看看');
      saveGame(false); updateHUD(true);
    });
  }
  function talkJiangyi() {
    const f = state.flags;
    if (!f.film_job) { openActingScene(''); return; }
    if (f.real_truth) { startDialog('姜义', ['“《双生花》定下来了。投资方看完剧本，一个字没改。”姜义把一沓新剧本拍在你怀里，封面上两个背靠背的背影：一个在阴影里，一个在阳光下。', '“孟长喜、孟长安，都给你演。”他说完，又补了一句，“演好点。别让那两个孩子，白来这世上一回。”', '“海报已经印了。你的名字，写在最上面。”']); return; }
    if (f.case_meng) { startDialog('姜义', ['“剧本我看了，现实你比我会查。”姜义把原剧本翻到结局，“可你让我怎么拍？用凶手撒的谎，给观众一个假结局吗？”', '他把纸往桌上一拍：“先等警察有结论。你要真能把孟家那两个孩子演活，我让你一个人分饰两角。听见没有？”', '远处，原定的男主角还在抱着剧本等电话。姜义没再看他一眼。']); return; }
    startDialog('姜义', ['“你来了。正好，我正想给魏有福加两场戏。”姜义指了指对面的摄影棚，“家属闹得厉害。我们拍的是人，不是血浆。”', '“你现在只是个镜头不多的配角，可戏不在多。”他递给你一瓶水，“去准备吧。下一场，是你从门外离开。”']);
  }
  function talkWei() {
    const f = state.flags;
    if (!f.met_wei) {
      startDialog('魏有福的父亲', ['老人正坐在北街21号院的台阶上，手里攥着一张旧照片。听见脚步，他慢慢抬起头。', '“你是……韩非？电视上那个，老姜剧组里的年轻人。”他笑了笑，眼角的皱纹像晒干的水渍，“我认得你。你那天，一直在看有福的照片。”', '“十年了。有福最大的心愿，就是给阿美一个家。他总说要补办一场婚礼，偷偷攒钱，连戒指都买好了……他还想抓住那个凶手。”', '老人把照片翻过来，背面是一对年轻夫妻憨厚又温柔的笑。', '“你要是真在查，就去查吧。有福……他嘴上不说，心里一直盼着有人替他讨个公道。”'], () => {
        f.know_wei_wish = true; f.met_wei = true; A.ui('chime'); showToast('获得线索：魏有福的未了心愿', 'teal', '给阿美一个家 · 补办婚礼 · 抓住凶手。回里世界 1044 看 44 台吧');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (f.family_restored) { startDialog('魏有福的父亲', ['“昨天晚上，我梦见有福了。”老人把旧照片贴在胸口，“他穿着结婚时的西装，牵着阿美，说他们办过婚礼了，让我别担心。”', '“我知道是梦。可那孩子笑得真高兴啊。”', '他抬头看你，眼睛红红的：“韩非，谢谢你。”']); return; }
    if (f.meng_truth || f.case_meng) { startDialog('魏有福的父亲', ['“听说案子有眉目了？”老人递给你一杯晾温的白开水，“厉警官前几天来过，什么也没说，只让我好好吃药、等消息。”', '“我不急。有福等了十年，我也等了十年。”他把桌上那三支没点的烟理了理，“总该有个能去告诉他好消息的日子。”']); return; }
    startDialog('魏有福的父亲', ['“有福爱拼乐高，也爱拼图。他说，再乱的东西，只要一块块对齐了，总能拼回原样。”', '“可人不是拼图，缺了哪一块，就再也回不来了。”', '老人看着墙上那张合影，不再说话。']);
  }
  function talkChangshou() {
    if (state.flags.real_truth) { startDialog('孟长寿', ['孟长寿坐在院里，低着头，手里捏着一张皱巴巴的传票。', '“老三不是一开始就坏的。他小时候只是……总被爸打。后来爸走了，他就更沉默了。”', '“妈说，哥要照顾弟弟。可我没照顾好他。”他抬起头，眼里布满血丝，“我有错，我知道。可妈和晨晨……那不是我。那真的不是我。”']); return; }
    startDialog('孟长寿', ['“你找我妈？她早就不在了。”男人掐灭烟头，望向三楼，“这院子是她的。她说我们三个都忙，不用常回来。可后来她就再也没回来。”', '“老二自从妈走后就不见了。老三……老三在永生制药上班，很出息。”他说到“很出息”三个字时，手指不自觉地抖了一下。', '“你认识老三？”']);
  }
  function talkHuang() {
    const f = state.flags;
    if (!f.met_huang) {
      startDialog('黄赢', ['“你也在玩《完美人生》？”穿白西装的男人自来熟地拍了拍你的肩，笑得露出一口白牙，“我叫黄赢，新沪男科医院副院长。其实我最讨厌正装，可家里非逼我来——这不，溜出来看看这款游戏。”', '“我是第六次内测的特邀测试员，编号 0999，刚十四级。”他凑近了些，“我们的游戏可好玩了，每天去医院实习、查房、追护士……深度世界？哈哈，那是谣言，开发方都辟谣了。”', '你问起“黑盒”。他眨了眨眼，压低声音：“你也听过那个彩蛋？老董事长的遗嘱里说，这世上有一只黑箱，装满了人世间的遗憾、怨念、仇恨和恶意。”', '“三条提示：它在世界的最深处、脑海的最深处、人心的最深处。”他摊了摊手，“可惜第三次内测以后，老董事长设计的剧情全被删了。没人找得到。”', '“对了，”他忽然想起来似的，“凌晨三点五十九，444号聊天室。我在那儿等你。嘘，别告诉别人。”'], () => {
        f.met_huang = true; f.chat_444_hint = true; A.ui('chime'); showToast('获得线索：黑盒的三条提示', 'teal', '凌晨 03:59–04:01，444号聊天室（先完成新手任务、把等级升到3）');
        saveGame(false); updateHUD(true);
      }); return;
    }
    if (!f.chat_444) { startDialog('黄赢', ['“444号聊天室啊。凌晨三点五十九，四分零一就灰了，跟灰姑娘似的。”', '“我每晚都去冒个泡，从没见过什么鬼。”他笑得很开心，“倒是你，叫什么？公测之后，咱们一起做任务啊。”']); return; }
    startDialog('黄赢', ['“昨天凌晨你是不是去过444？”黄赢的眼睛亮了一下，“我就说那间房有点怪！别人都说我话多，只有你肯听。”', '“你说，会不会真有另一种完美人生？……算了。现在这样就挺好。”', '他拍了拍你的肩：“等公测，我带你去论坛里传的那几个隐藏任务。报酬最高的那种。”', '你看着他真诚的脸，忽然不知道，该羡慕他，还是该替他担心。']);
  }

  // —— 厉雪：三段真相与收网 ——
  function talkLixue() {
    const f = state.flags;
    const reports = pendingReports();
    const opts = [];
    const reportLabels = { meng: ['汇报：孟诗上锁卧室里的冰柜', '三个养子、一个流浪汉、一只脑中的“蝴蝶”，以及冬花造冰厂。', reportMeng], forest: ['汇报：八号的短歌', '森林、黑房子、新衣裳、翅膀。而韩非本人，也来自幸福福利院。', reportForest], ying: ['汇报：应月的三条线索', '发偶、画册、床底刻痕。她一直在等一份“生日礼物”。', reportYing], final: ['收网：把三段真相串起来', '孟家三兄弟、应青梅一家，还有那个叫“蝴蝶”的东西。', reportFinal] };
    for (const k of ['meng', 'forest', 'ying', 'final']) {
      const r = reportLabels[k], block = window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, k) : '';
      if (reports.includes(k)) opts.push({ label: r[0], desc: r[1], true: true, onPick: r[2] });
      else if (block && ((k === 'meng' && f.meng_truth && !f.case_meng) || (k === 'forest' && f.eight_song && !f.case_forest) || (k === 'ying' && f.ying_clues && !f.goldfish) || (k === 'final' && f.case_meng && f.case_forest && f.case_yingyue && !f.real_truth))) opts.push({ label: '线索缺失 · ' + r[0].slice(3), desc: block, disabled: true });
    }
    opts.push({ label: '聊聊近况', desc: '案子之外，她也关心你最近有没有好好吃饭。', onPick: () => { closeModal(true); chatLixueSmall(); } });
    opts.push({ label: '我先走了', desc: '合上手记，离开派出所门前。', onPick: () => closeModal() });
    const body = reports.length
      ? '厉雪把摩托车停在路灯下，摘了头盔看你。“又梦见了什么？”她掏出小本子，语气半信半疑，手却已经准备记了。\n\n她相信你——至少，相信你每次说出口的，都不是胡话。'
      : '厉雪正低头整理案卷。“有新进展我会告诉你。别一个人去招惹那些凶手，听见没有？”她抬眼看你，“你脸色不好。又熬夜了？”\n\n目前没有需要汇报的新线索。去游戏里再看看吧。';
    showChoice({ kicker: '表世界 · 幸福路派出所', title: '厉雪', body, choices: opts });
  }
  function chatLixueSmall() {
    const f = state.flags;
    let lines;
    if (f.real_truth) lines = ['“孟家三兄弟都控制住了。应青梅母女在押，她丈夫的通缉令也发出去了。”厉雪把一杯热水塞给你，“舆论很大，电影那边，姜义已经去找资方了。”', '“至于‘蝴蝶’……还没有下落。但这次，我们不会再等十年。”', '她顿了顿，别开脸：“你是第一个让我觉得，演员也能救人的人。”'];
    else if (f.case_meng || f.case_forest || f.case_yingyue) lines = ['“你提供的线索还在查。老师那边也盯得很紧。”厉雪把摩托车钥匙在手里转了一圈，“我知道你急。但证据是一点点长出来的，不能像演戏一样跳着来。”', '“别再去那些危险的地方一个人扛了。”她看了你一眼，“……至少，把我当成你的人。能帮上忙的人。”'];
    else lines = ['“你最近怎么总往老城区跑？脸色越来越差。”厉雪把一瓶水递给你，“再这样下去，不等凶手找你，你自己先倒下了。”', '“有事就给我打电话。”她别过头，声音低了一点，“别总是一个人。”'];
    startDialog('厉雪', lines);
  }
  function reportMeng() {
    const b = window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, 'meng') : ''; if (b) { startDialog('厉雪', [b]); return; }
    closeModal(true);
    startDialog('厉雪', [
      '“你是说……孟诗家冰柜里藏着一具男尸？而且是她的小儿子孟长安杀的？”厉雪飞快地记着，笔尖几乎戳破纸面。',
      '“孟长安，永生制药临床研究高管。贺守业，北街福利院院长，十一年前就死了。孟长喜，失踪……还有那只‘蝴蝶’。”',
      '她合上本子，抬头看你：“我老师一直保存着当年原始案宗。冬花造冰厂，我今晚就带人去查。”',
      '“你回到游戏里，再帮我问问孟诗——孟长安小时候是什么样子。一个人不会一夜之间变成凶手。”'
    ], () => {
      state.flags.case_meng = true; markDoc('meng_case', true); A.ui('good');
      showToast('现实调查进展：冬花造冰厂', 'teal', '已记入线索 · 离开派出所前，如果有新发现，随时可以再找厉雪');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportForest() {
    const b = window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, 'forest') : ''; if (b) { startDialog('厉雪', [b]); return; }
    closeModal(true);
    startDialog('厉雪', [
      '“八号？那个身份查不到的女孩？”厉雪的表情一下严肃起来，“短歌里的森林、黑房子、新衣服、翅膀……”',
      '“十年前案子刚发的时候，有人在郊区烂尾楼里发现过一个流浪汉。他叫江将，智力有些缺陷，总在拼图店门口转悠。后来他死了——是冰箱藏尸案的第一位死者。”',
      '“他留下一幅画：黑色的树，黑色的房子，周围全是没有头的小人。当时没人能看懂，只当他心理阴暗。”',
      '“还有，魏有福的二手车里有块带泥的童装碎布，和北街福利院一个失踪孩子当天穿的一样。”她抬眼，“福利院的院长叫贺守业。还有，韩非，你自己也是孤儿吧？幸福福利院？”',
      '“……别紧张。”她把水递给你，“你告诉我们的是线索，不是自首。”'
    ], () => {
      state.flags.case_forest = true; state.flags.heart_foster = true; markDoc('forest', true); A.ui('good');
      showToast('现实调查进展：黑色森林与童装', 'teal', '已记入线索 · 继续寻找下一段真相');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportYing() {
    const b = window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, 'ying') : ''; if (b) { startDialog('厉雪', [b]); return; }
    closeModal(true);
    startDialog('厉雪', [
      '“应月，七岁，红裙，眼疾，老城区北街失踪。”厉雪很快调出了寻人启事，“发布人叫应青梅——是她姨母。”',
      '“画册、日记、头发人偶、床底刻痕……这些已经够立案了。我马上联系辖区把人控制住。”',
      '过了十几分钟，她的手机震了震。厉雪看完，很久没有说话。',
      '“应月的父母去世前签了器官捐献，把角膜留给女儿。应青梅一直拖着不让她手术。”她的声音有点哑，“角膜失效以后，医生偷偷把保存瓶送还给了应月。”',
      '“可应青梅的女儿明美，把瓶子里的营养液倒进了鱼缸，又灌了鱼缸的水回去。”',
      '“应月一直在等的那份‘生日礼物’，就是那两条被养在鱼缸里的金鱼。”她拿出一个用布包好的小玻璃缸，递给你，“我请示过了。这案子需要‘亲眼确认’——你带它回去吧。”'
    ], () => {
      state.flags.case_yingyue = true; state.flags.goldfish = true; markDoc('ying', true); A.ui('pickup');
      showToast('获得物品：装着金鱼的鱼缸 · 现实调查进展：应月案', 'gold', '回里世界 1084，把生日礼物交给应月');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }
  function reportFinal() {
    const b = window.GameFusionRules ? window.GameFusionRules.blockReasonForReport(state, 'final') : ''; if (b) { startDialog('厉雪', [b]); return; }
    closeModal(true);
    playCineOnce('raid');
    startDialog('厉雪', [
      '“孟长寿、孟长喜、孟长安，都已经控制住了。”厉雪把三份讯问笔录摆在桌上，神情疲惫又掩不住激动，“他们在生态保护林最深处挖出了一间‘伊甸之屋’。下面埋着的孩子，终于都有名字了。”',
      '“孟长喜把‘蝴蝶’的事直播了出去。现在全网都在问，那到底是什么。”',
      '“应青梅母女已被批捕，她丈夫还在追捕。‘蝴蝶’——我们还在找。但这次，不会再让任何人等十年。”',
      '她拿起手机，拨通了姜义的电话。“嗯……他就在我旁边。改名字，改剧本，海报重印。”她把手机递给你，“姜导说，他要让你一个人演孟长喜和孟长安。一个人，两辈子。”',
      '“你是第一个让我觉得，演员也能救人的人。”厉雪把一本新的笔录推到你面前，最下面签着她的名字，“剩下的，交给法律。”'
    ], () => {
      state.flags.real_truth = true; state.flags.film_upgraded = true; markDoc('truth', true); state.currency += 3; A.ui('chime');
      showToast('现实调查 · 收网完成', 'gold', '电影《双生花》定档 · 已具备同时打开黑盒两面的资格 · 香火 +3');
      saveGame(false); updateHUD(true); talkLixue();
    });
  }

  // ============================================================
  // 结局
  // ============================================================
  function chooseEnding(id) {
    if (!D.ENDINGS[id]) return;
    if (id === 'both' && !state.flags.real_truth) { A.ui('deny'); showToast('还差现实里的三段真相', 'red', '先把孟诗的冰柜、八号的短歌与应月的线索交给厉雪并收网。'); return; }
    state.flags.final_choice_done = true;
    showEnding(id);
  }
  function showEnding(id) {
    const entry = id === 'slaughter' ? D.SLAUGHTER_ENDING : D.ENDINGS[id];
    if (!entry) return;
    resetDangerRuntime();
    ui.ending = id; state.flags.final_choice_done = true;
    playCine(id === 'slaughter' ? 'ending_back' : 'ending_' + id);
    runtime.wantResumeLock = false;
    if (!meta.endings.includes(id)) { meta.endings.push(id); saveMeta(); }
    if (ui.modal) { modalLayer.classList.add('hidden'); modalCard.innerHTML = ''; ui.modal = null; }
    if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    ui.screen = 'ending'; clearKeys(); setChaseState(false); A.ending(id === 'both' ? 'truth' : id === 'front' ? 'stay' : id === 'slaughter' ? 'other' : 'other');
    hud.classList.add('hidden'); chaseAlert.classList.add('hidden');
    saveGame(false);
    openModal({ type: 'ending', ending: id });
  }
  function endingHTML(id) {
    const e = id === 'slaughter' ? D.SLAUGHTER_ENDING : D.ENDINGS[id]; if (!e) return '';
    const had = meta.endings.includes(id);
    const paras = e.paragraphs.map(p => { const em = p.startsWith('!') || p.startsWith('！'); return `<p class="${em ? 'em' : ''}">${esc(em ? p.slice(1) : p).replace(/\n/g, '<br>')}</p>`; }).join('');
    const stats = [['等级', 'Lv.' + calcLevel()], ['拼图', patchesCount() + ' / 7'], ['回响', state.echoes.length + ' / ' + D.ECHOES.length], [id === 'back' ? '抉择' : id === 'slaughter' ? '屠戮' : '轮回死亡', id === 'back' ? '反面' : id === 'slaughter' ? (state.stats.kills || 0) + ' 杀' : (state.stats.trialDeaths || 45)]];
    return `<div class="ending-body"><div class="ending-kicker">阶段结局 · ${esc(e.kicker)}</div><h2 class="ending-title">${esc(e.title)}</h2><div class="ending-sub">${esc(e.sub)}</div><div class="ending-text">${paras}</div><div class="ending-stats">${stats.map(s => `<div class="ending-stat"><b>${esc(s[1])}</b><span>${esc(s[0])}</span></div>`).join('')}</div><div class="ending-tbc"><strong>未完待续</strong><span>第一阶段的故事到这里暂告一段落。《完美人生：一号公寓》仍在持续更新中——这不是整个游戏的终点，你不必急着离开。黑盒已经合上，走廊里的灯还亮着。</span></div><div class="ending-actions"><button class="solid-btn" data-action="ending-continue">继续探索这一夜</button><button class="ghost-btn" data-action="ending-title">回到标题</button><button class="ghost-btn" data-action="ending-restart">重新开始</button></div></div>`;
  }
  // 打开黑盒后不再直接“游戏结束”：提示未完待续，并可立刻回到当前存档继续探索
  function continueAfterEnding() {
    const id = ui.ending;
    closeModal(true); ui.ending = null; ui.screen = 'playing'; runtime.wantResumeLock = false; runtime.invulnT = 2.5;
    try { if (window.GameCinematics) window.GameCinematics.stop(); } catch (e) { __wdbg(e); }
    clearKeys(); hud.classList.remove('hidden'); chaseAlert.classList.add('hidden');
    updateCamera(0, true); updateHUD(true); saveGame(false);
    showToast('未完待续', 'gold', '第一阶段结束 · 游戏持续更新中 · 你仍可继续探索一号公寓与北街' + (id === 'both' ? '（真实结局线已记录）' : ''));
  }
  function closeEndingToTitle() {
    closeModal(true); ui.screen = 'title'; ui.ending = null;
    try { if (window.GameCinematics) window.GameCinematics.stop(); if (V) V.stop(); } catch (e) { __wdbg(e); }
    runtime.wantResumeLock = false;
    titleScreen.classList.remove('hidden'); introScreen.classList.add('hidden'); hud.classList.add('hidden'); dialogBox.classList.add('hidden');
    A.setTension(false); A.setZone('home'); A.startAmbient();
    updateTitleMeta();
  }

  // ============================================================
  // 玩家形象选择（参考三视图；3D 模型由混元3D生成后放入 game/assets/models/players/）
  // ============================================================
  function avatarDef(id) { return D.AVATARS.find(a => a.id === id) || D.AVATARS[0]; }
  function getAvatar() { return (state && state.avatar) || meta.avatar || null; }
  function avatarModelReady(id) { try { return !!(window.AVATAR_MODELS && window.AVATAR_MODELS[id] && window.AVATAR_MODELS[id].ready); } catch (e) { return false; } }
  function avatarAnimated(id) { try { const mo = window.AVATAR_MODELS && window.AVATAR_MODELS[id]; return !!(mo && Array.isArray(mo.animations) && mo.animations.length > 0); } catch (e) { return false; } }
  function openAvatarPicker(mode) {
    ui.avatarPickMode = mode || 'settings';
    ui.avatarPick = (meta.avatar && D.AVATARS.some(a => a.id === meta.avatar)) ? meta.avatar : 'nv1';
    openModal({ type: 'avatar', mode: mode || 'settings' });
  }
  function avatarHTML(m) {
    const sel = ui.avatarPick || 'nv1';
    const cards = D.AVATARS.map(a => `<button class="avatar-card ${a.id === sel ? 'selected' : ''}" data-action="avatar-pick" data-avatar="${a.id}"><div class="avatar-portrait"><img src="${encodeURI(a.ref)}" alt="${esc(a.name)}" draggable="false"></div><strong>${esc(a.name)}</strong><small>${esc(a.gender)} · ${esc(a.desc)}</small><em class="avatar-model-tag ${avatarModelReady(a.id) ? 'ready' : ''}">${avatarModelReady(a.id) ? (avatarAnimated(a.id) ? '混元3D模型已接入' : '3D 模型已接入 · 静态') : '当前：初始内置模型 · 混元3D可升级'}</em></button>`).join('');
    const isStart = m.mode === 'start';
    return modalHead('玩家形象 · 镜像', isStart ? '选择你的形象，开始今夜的调查' : '设置你的玩家形象', '形象会写进存档与联机档案；联机队友会在 3D 场景里看到你的形象名牌与模型。', true) +
      `<div class="modal-body"><div class="avatar-grid">${cards}</div><div class="avatar-note">这 4 套形象来自工作台提供的三视图参考。<b>荷花少女（nv2）</b>：你提供并绑定骨骼动作的带动画 3D 模型（8 根骨骼、6 组动作：待机 / 行走 / 奔跑 / 跳跃 / 蹲下 / 蹲行）。<b>星辉少年（nan2）</b>：你新增的高精 FBX 3D 模型已实装（24,000 三角面、1.72m、1024 底色 + 法线贴图；为静态网格，无骨骼动画，游戏内用程序化步伐 / 蹲姿 / 跳跃驱动）。白裙小提琴手与紫衣长发客暂用游戏内置初始人物低模代用。点「动作预览」可实时查看所选形象。你之后仍可在标题界面「玩家形象设置」或暂停菜单里更换。</div><div class="foot-actions avatar-actions"><button class="ghost-btn" data-action="avatar-preview-open">动作预览</button><button class="ghost-btn" data-action="close-modal">取消</button><button class="solid-btn" data-action="avatar-confirm">${isStart ? '确认形象并开始' : '保存形象'}</button></div></div>`;
  }
  function avatarPreviewHTML(m) {
    const a = avatarDef(m.avatar); const ready = avatarModelReady(m.avatar);
    const order = [['Idle', '待机'], ['Walk', '行走'], ['Run', '奔跑'], ['Jump', '跳跃'], ['CrouchIdle', '蹲下'], ['CrouchWalk', '蹲行']];
    const meta = (window.AVATAR_MODELS && window.AVATAR_MODELS[m.avatar]) || null;
    const animated = !!(ready && meta && Array.isArray(meta.animations) && meta.animations.length > 0);
    const allowed = animated ? meta.animations : null;
    const actions = (allowed ? order.filter(([id]) => allowed.includes(id)) : order);
    const list = actions.length ? actions : order;
    const subtitle = animated ? '带动画的 3D 模型已接入 · 六组骨骼动画可切换' : (ready ? '静态高精 3D 模型已接入 · 六组程序化动作预览（无骨骼动画）' : '该形象暂用初始内置低模 · 模型待接入');
    let sourceText;
    if (animated) sourceText = '模型来源：你提供并绑定骨骼动作的荷花少女 GLB → 游戏优化（约 ' + (Number(meta.tris) / 10000).toFixed(2) + ' 万三角面 · ' + meta.joints + ' 根骨骼 · ' + meta.animations.length + ' 组动作 · 1024 烘焙底色）';
    else if (ready) sourceText = '模型来源：你新增的「' + esc(meta.model || a.name) + '」（原始 FBX → 游戏优化：' + Number(meta.tris || 0).toLocaleString('en-US') + ' 三角面 · ' + (meta.height || 1.72) + ' m · 1024 底色 + 1024 法线 · ' + (meta.bytes || 0).toLocaleString('en-US') + ' 字节）。原始 FBX 只有静态网格，无骨骼、无 AnimationStack。';
    else sourceText = '模型来源：游戏内置初始人物低模（等待对应 GLB 接入）';
    const note = animated
      ? '动作来自你绑定的骨架（Hips / Spine / 左右大腿·小腿·脚，共 8 根骨骼）：<b>待机 Idle</b>（呼吸）、<b>行走 Walk</b>（左右迈步）、<b>奔跑 Run</b>、<b>跳跃 Jump</b>（蓄力→腾空→落地，单次）、<b>蹲下 CrouchIdle</b>、<b>蹲行 CrouchWalk</b>。游戏中：<b>空格</b> 触发跳跃、<b>C</b> 切换蹲下 / 蹲行（移动时自动播放），第三人称按 <b>V</b> 可直接看到自己；联机时队友实时可见。动作仅影响表演，不改变碰撞或判定。'
      : (ready ? '该模型只有静态网格（原始 FBX 未包含骨骼与 AnimationStack）：预览里的六组按钮用程序化姿态模拟——<b>待机</b> 呼吸微晃、<b>行走 / 奔跑</b> 起伏与前倾、<b>跳跃</b> 腾空落地、<b>蹲下 / 蹲行</b> 压低身形。游戏中同样以这套程序化步伐驱动：<b>空格</b> 跳跃、<b>C</b> 蹲下、第三人称按 <b>V</b> 看到自己、联机时队友可见。若之后提供带骨骼动作的版本，可直接替换为真实骨骼动画。'
      : '该形象尚未接入 3D GLB；这里显示游戏内置初始低模，按钮仅切换姿态示意（对应同样的 6 组动作）。');
    return modalHead('玩家形象 · 动作试衣镜', a.name + ' · 3D 动作预览', subtitle, true) +
      `<div class="modal-body"><div class="avatar-preview-grid"><div class="avatar-preview-stage"><canvas id="avatarPreviewCanvas" width="420" height="520"></canvas></div><div class="avatar-preview-side"><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p><p class="avatar-preview-status ${ready ? 'ready' : ''}">${sourceText}</p><div class="avatar-preview-actions">${list.map(([id, label]) => `<button class="ghost-btn small ${id === 'Idle' ? 'active' : ''}" data-action="avatar-preview-action" data-clip="${id}">${label}</button>`).join('')}</div><p class="avatar-note">${note}</p></div></div><div class="foot-actions"><button class="ghost-btn" data-action="avatar-preview-back">返回形象选择</button><button class="solid-btn" data-action="avatar-preview-use">使用此形象</button><button class="ghost-btn" data-action="close-modal">关闭</button></div></div>`;
  }
  function chooseAvatar(id, mode) {
    if (!D.AVATARS.some(a => a.id === id)) return;
    meta.avatar = id; saveMeta();
    if (state) state.avatar = id;
    if (window.GameMP && window.GameMP.setAvatar) { try { window.GameMP.setAvatar(id); } catch (e) { __wdbg(e); } }
    closeModal(true);
    const a = avatarDef(id);
    if (mode === 'start') { beginNewGame(); return; }
    updateTitleMeta();
    if (ui.screen === 'playing') { saveGame(false); updateHUD(true); }
    showToast('玩家形象已保存：' + a.name, 'gold', avatarModelReady(id) ? (avatarAnimated(id) ? '带动画的模型已就绪（8 骨骼 / 6 组动作）；空格跳跃、C 蹲下，联机中队友可见。' : '3D 模型已就绪（静态高精网格，无骨骼动画）；游戏内以程序化步伐 / 蹲姿 / 跳跃驱动，按 V 切换第三人称查看，联机中队友可见。') : '当前使用游戏内置初始人物低模显示；3D 模型就绪后会自动替换。');
  }
  function refreshAvatarDom() {
    // 可选的界面徽标（标题/暂停），不存在则忽略
    const el = $('currentAvatarName'); if (el) { const a = getAvatar() ? avatarDef(getAvatar()) : null; el.textContent = a ? a.name : '未选择'; }
  }
  const EMOTE_DEFS = { Jump: { label: '跳跃', dur: 1.07 } };
  function triggerPlayerEmote(name) {
    const info = EMOTE_DEFS[name]; if (!info) return;
    const start = Date.now();
    runtime.myEmote = { name: name, start, until: start + info.dur * 1000 };
    runtime.myEmoteSeq = (runtime.myEmoteSeq || 0) + 1;
    if (window.GameMP && window.GameMP.playEmote) { try { window.GameMP.playEmote(name, info.label); return; } catch (e) { /* fallthrough */ } }
    showToast('动作：' + info.label, 'teal', '联机时队友会在 3D 场景里看到你的动作。');
  }
  // ============================================================
  // 双人联机对接（GameMP 在 multiplayer.js）
  // ============================================================
  function mpBeginGame(profile) {
    profile = profile || {};
    if (profile.avatar && D.AVATARS.some(a => a.id === profile.avatar)) { meta.avatar = profile.avatar; saveMeta(); }
    if (profile.name) meta.playerName = String(profile.name).slice(0, 16);
    beginNewGame();
    enterWorldFromIntro();
    if (!meta.avatar) { meta.avatar = 'nv1'; saveMeta(); }
  }
  function mpCurrentEvent() {
    try {
      const m = (ui.modal && ui.modal.type === 'choice') ? ui.modal : ((ui.collapsed && ui.collapsed.type === 'choice') ? ui.collapsed : null);
      if (m && m.spec) return { kind: 'choice', title: m.spec.title || m.spec.kicker || '选择', body: m.spec.body || '', choices: (m.spec.choices || []).map((c, i) => ({ index: i, label: c.label, desc: c.desc || '', disabled: !!c.disabled })) };
      if (runtime.hideEvent && runtime.hideEvent.active) return { kind: 'hide', title: '它就在门外——不要开门', body: '队友躲进了「' + runtime.hideEvent.room.label + '」，门外守着无面鬼。', choices: [{ index: 0, label: '屏住呼吸，继续躲藏' }, { index: 1, label: '打开门出去（会死）' }] };
      if (runtime.tvRitual && runtime.tvRitual.active && !runtime.tvRitual.rioting) return { kind: 'tv', title: '44 台 · 双人观看仪式', body: '必须坐在沙发上、面向电视一起看完 20 秒；离开座位/移开视线会触发诡异暴动。', choices: [] };
      if (runtime.noLook && runtime.noLook.active) return { kind: 'nolook', title: '不要回头', body: '它就在你身后。保持视线朝前，做出选择。', choices: [] };
    } catch (e) { __wdbg(e); }
    return { kind: 'none', title: '探索中', body: '', choices: [] };
  }
  function mpAdvice(index, label, fromName) {
    ui.mpAdvice = { index: Number(index), label: label || '', fromName: fromName || '队友', at: Date.now() };
    const box = $('modalCard'); if (box && ui.modal && ui.modal.type === 'choice') {
      box.querySelectorAll('.choice-btn.mp-advised').forEach(b => b.classList.remove('mp-advised'));
      const b = box.querySelector('.choice-btn[data-index="' + Number(index) + '"'); if (b) b.classList.add('mp-advised');
      let banner = box.querySelector('.mp-advice-banner');
      if (!banner) { banner = document.createElement('div'); banner.className = 'mp-advice-banner'; const body = box.querySelector('.modal-body'); if (body) body.insertBefore(banner, body.firstChild); }
      banner.textContent = '💡 ' + (fromName || '队友') + ' 建议选择 ' + (Number(index) + 1) + '：' + (label || '') + ' —— 仅供参考，最终由你决定';
    }
    const rb = $('dangerPanel'); // 危险实时面板中给出文字提示（不替玩家执行）
    showToast('队友建议：选项 ' + (Number(index) + 1) + ' · ' + (label || ''), 'teal', '来自 ' + (fromName || '队友') + ' · 只是建议，最终选择权只在你手里。');
  }
  const COOP_SHARED_FLAGS = ['visited_apt', 'eight_song', 'fuse_done', 'met_meng', 'chenchen_saved', 'skill_hide', 'meng_truth', 'no_look_done', 'midnight_butcher', 'xq_friend', 'ate_pig_heart', 'six_1064_cleared', 'six_1062_cleared', 'six_explored', 'mirror_done', 'skill_mirror_bless', 'ying_clues', 'ying_bed_done', 'ying_diary_done', 'ying_doll_done', 'yingyue_done', 'skill_childking', 'warden_done', 'warden_title', 'skill_zhaohun', 'map_unlocked', 'family_restored', 'skill_touch', 'real_truth', 'film_upgraded', 'case_meng', 'case_forest', 'case_yingyue', 'final_choice_done', 'met_huang', 'met_wei', 'know_wei_wish', 'film_job'];
  function mpMergePeerFlags(peerFlags) {
    if (!peerFlags || typeof peerFlags !== 'object') return [];
    const newly = []; let changed = false;
    COOP_SHARED_FLAGS.forEach(k => { if (peerFlags[k] && !state.flags[k]) { state.flags[k] = true; newly.push(k); changed = true; } });
    if (changed) {
      SKILL_FLAG_MAP.forEach(([fl, id]) => { if (state.flags[fl]) unlockSkill(id); });
      syncGrowth(); syncWatchers(); saveGame(false); updateHUD(true);
      if (newly.length) showToast('队友推进了游戏进度', 'teal', '已同步：' + newly.slice(0, 4).join('、') + (newly.length > 4 ? ' 等 ' + newly.length + ' 项' : ''));
    }
    return newly;
  }
  const MP_COUNTABLE = ['candle', 'soup', 'special', 'pupa'];
  function mpTradable() {
    return ownedItemIds().filter(id => !/^p[1-7]$/.test(id)).map(id => { const it = itemDef(id); return { id: id, name: it.name, glyph: it.glyph, count: itemCount(id), unique: MP_COUNTABLE.indexOf(id) < 0 }; });
  }
  function mpStripItem(id, count) {
    if (MP_COUNTABLE.indexOf(id) >= 0) { if ((state.inventory[id] || 0) < count) return false; state.inventory[id] -= count; return true; }
    if (count !== 1 || itemCount(id) < 1) return false;
    const f = state.flags;
    if (id === 'ring') { f.ring = false; if (state.equipped.ring === 'ring') state.equipped.ring = null; }
    else if (id === 'key') f.key = false;
    else if (id === 'talisman') { f.talisman_given = false; if (state.equipped.amulet === 'talisman') state.equipped.amulet = null; }
    else if (id === 'cinema_pass') { f.cinema_pass = false; if (state.equipped.trinket === 'cinema_pass') state.equipped.trinket = null; }
    else if (id === 'teacher_pass') { f.teacher_pass = false; if (state.equipped.trinket === 'teacher_pass') state.equipped.trinket = null; }
    else if (id === 'cursed_photo') f.cursed_photo = false;
    else if (id === 'cursed_homework') f.cursed_homework = false;
    else if (id === 'goldfish') f.goldfish = false;
    else if (id === 'film_script') f.film_job = false;
    else return false;
    return true;
  }
  function mpGrantItem(id, count) {
    if (MP_COUNTABLE.indexOf(id) >= 0) { state.inventory[id] = (state.inventory[id] || 0) + count; if (id === 'pupa') state.flags.human_pupa = true; return true; }
    if (count !== 1) return false;
    const f = state.flags;
    if (id === 'ring') { f.ring = true; if (!state.equipped.ring) state.equipped.ring = 'ring'; }
    else if (id === 'key') f.key = true;
    else if (id === 'talisman') { if (f.talisman_broken) return false; f.talisman_given = true; if (!state.equipped.amulet) state.equipped.amulet = 'talisman'; }
    else if (id === 'cinema_pass') f.cinema_pass = true;
    else if (id === 'teacher_pass') f.teacher_pass = true;
    else if (id === 'cursed_photo') f.cursed_photo = true;
    else if (id === 'cursed_homework') f.cursed_homework = true;
    else if (id === 'goldfish') { if (f.yingyue_done) return false; f.goldfish = true; }
    else if (id === 'film_script') f.film_job = true;
    else return false;
    return true;
  }
  function mpExecuteTrade(give, receive) {
    give = Array.isArray(give) ? give : []; receive = Array.isArray(receive) ? receive : [];
    const clean = arr => arr.map(o => ({ id: String(o && o.id || ''), count: Math.floor(Number(o && o.count) || 0) })).filter(o => o.id && o.count > 0);
    give = clean(give); receive = clean(receive);
    const bad = give.find(o => /^p[1-7]$/.test(o.id) || MP_COUNTABLE.indexOf(o.id) < 0 && (o.count !== 1 || itemCount(o.id) < 1) || MP_COUNTABLE.indexOf(o.id) >= 0 && (state.inventory[o.id] || 0) < o.count);
    if (bad) return { ok: false, error: '你的背包里没有足够的「' + bad.id + '」' };
    // 先校验接收项是否合法（不含拼图、已碎裂护身符等）
    for (const o of receive) { if (/^p[1-7]$/.test(o.id)) return { ok: false, error: '拼图不能交易' }; if (MP_COUNTABLE.indexOf(o.id) < 0 && o.count !== 1) return { ok: false, error: '唯一物品只能按 1 件交易' }; if (o.id === 'talisman' && state.flags.talisman_broken) return { ok: false, error: '护身符已碎裂，无法接收' }; if (o.id === 'goldfish' && state.flags.yingyue_done) return { ok: false, error: '鱼缸已赠予应月，无法再接收' }; }
    // 防止同一件唯一物品同时给和收
    const gIds = give.map(o => o.id), rIds = receive.map(o => o.id);
    if (gIds.some(id => rIds.indexOf(id) >= 0 && !MP_COUNTABLE.includes(id))) return { ok: false, error: '同一件唯一物品不能同时交换给自己' };
    for (const o of give) { if (!mpStripItem(o.id, o.count)) return { ok: false, error: '扣除物品失败：' + (itemDef(o.id) || {}).name }; }
    for (const o of receive) { if (!mpGrantItem(o.id, o.count)) { showToast('接收物品失败', 'red', (itemDef(o.id) || {}).name || o.id); } }
    state.stats.trades = (state.stats.trades || 0) + 1;
    saveGame(false); updateHUD(true);
    if (ui.modal && (ui.modal.type === 'backpack' || ui.modal.type === 'journal')) renderModal();
    return { ok: true };
  }

  // ============================================================
  // 开始 / 继续 / 切世界
  function beginNewGame() {
    closeModal(true); dialogBox.classList.add('hidden'); ui.dialog = null;
    try { if (window.GameCinematics) window.GameCinematics.stop(); if (V) V.stop(); } catch (e) { __wdbg(e); }
    resetDangerRuntime();
    runtime.wantResumeLock = false;
    runtime.lockHintDone = false;
    state = newState(); state.avatar = meta.avatar || null; runtime.watchers = []; runtime.chase = false; runtime.prompt = null; runtime.nearest = null; runtime.invulnT = 0; runtime.lastFloor = 0; runtime.stairFloor = null;
    if (combat) combat.reset(); if (fusion) fusion.refreshView();
    runtime.buffs = {}; runtime.decoy = null; runtime.stunUntil = 0; runtime.guardUntil = 0; runtime.revealUntil = 0; runtime.regenT = 0; runtime.ringPulse = null; runtime.chatNotified = false;
    chaseAlert.classList.add('hidden'); clearKeys();
    titleScreen.classList.add('hidden'); hud.classList.add('hidden');
    ui.screen = 'intro'; introScreen.classList.remove('hidden');
    A.startAmbient(); A.setZone('home'); A.setTension(false);
  }
  function startNewGame() {
    if (hasSave()) { openConfirm({ title: '开始新的夜晚？', body: '已有的进度会被新的游戏覆盖。结局图鉴会保留。下一步先选择你的玩家形象。', confirmLabel: '开始新的夜晚', danger: true, confirmAction: 'begin-new' }); return; }
    openAvatarPicker('start');
  }
  function enterWorldFromIntro() {
    introScreen.classList.add('hidden');
    runtime.wantResumeLock = false;
    runtime.lockHintDone = false;
    ui.screen = 'playing'; runtime.invulnT = 1.0; runtime.lastFloor = 0; runtime.stairFloor = null;
    state = newState(); state.avatar = meta.avatar || state.avatar || null;
    resetDangerRuntime();
    if (combat) combat.reset(); if (fusion) fusion.refreshView();
    if (meta.avatar && state) state.avatar = meta.avatar;
    runtime.buffs = {}; runtime.decoy = null; runtime.stunUntil = 0; runtime.guardUntil = 0; runtime.revealUntil = 0; runtime.regenT = 0; runtime.ringPulse = null; runtime.chatNotified = false;
    runtime.watchers = []; updateCamera(0, true); updateHUD(true); saveGame(false);
    A.startAmbient(); A.setZone('home');
    showBanner('表世界 · 新沪老城区', '12月31日 · 零点之前，先去见一个人', '表世界');
    showToast('欢迎来到《完美人生》· 第六次内测前夜', 'gold', 'WASD 移动 · E 交互 · B 背包 · Tab 手记（等级/属性/技能）· 去北街21号院拜访魏有福的父亲');
  }
  function continueGame() {
    if (!hasSave()) { A.ui('deny'); showToast('没有可以继续的存档', 'red', '先开始一段新的夜晚。'); return; }
    if (!loadGame()) { A.ui('deny'); showToast('旧存档无法读取', 'red', '它可能属于上一版《里世界》。开始新的夜晚吧。'); return; }
    closeModal(true); modalLayer.classList.add('hidden'); titleScreen.classList.add('hidden'); introScreen.classList.add('hidden'); dialogBox.classList.add('hidden'); ui.dialog = null;
    resetDangerRuntime();
    if (combat) combat.reset();
    runtime.wantResumeLock = false;
    ui.screen = 'playing'; clearKeys(); runtime.invulnT = 1.8; runtime.chase = false; chaseAlert.classList.add('hidden'); runtime.prompt = null; runtime.nearest = null; runtime.lastFloor = 0; runtime.stairFloor = null;
    if (meta.avatar && state) state.avatar = meta.avatar;
    runtime.buffs = {}; runtime.decoy = null; runtime.stunUntil = 0; runtime.guardUntil = 0; runtime.revealUntil = 0; runtime.regenT = 0; runtime.ringPulse = null; runtime.chatNotified = false; try { syncGrowth(); } catch (e) { __wdbg(e); }
    runtime.watchers = []; syncWatchers(); updateCamera(0, true); updateHUD(true);
    hud.classList.remove('hidden'); A.startAmbient(); A.setZone(state.map === 'apartment' ? 'inside' : 'home'); A.setTension(false);
    const loc = locationInfo(); showBanner(loc.name, loc.sub, state.map === 'apartment' ? '继续 · 里世界' : '继续 · 表世界');
    showToast('夜晚已接续', 'teal', `${loc.name} · 已停留 ${formatTime(state.playTime)}`);
  }
  function returnToTitle() {
    if (ui.screen === 'playing' || ui.screen === 'dialog') saveGame(false);
    closeModal(true); if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    try { if (window.GameCinematics) window.GameCinematics.stop(); if (V) V.stop(); } catch (e) { __wdbg(e); }
    resetDangerRuntime();
    runtime.wantResumeLock = false;
    ui.screen = 'title'; ui.ending = null; clearKeys(); runtime.chase = false; runtime.prompt = null; runtime.nearest = null;
    A.setTension(false); A.setZone('home'); A.startAmbient();
    hud.classList.add('hidden'); introScreen.classList.add('hidden'); titleScreen.classList.remove('hidden');
    clearTimeout(ui.bannerT); clearTimeout(ui.overlayT); zoneBanner.classList.remove('show'); caughtOverlay.classList.remove('show'); toastsEl.innerHTML = ''; chaseAlert.classList.add('hidden');
    updateTitleMeta();
  }
  function enterApartmentFromReal(opts) {
    opts = opts || {};
    const gate = window.GameFusionRules ? window.GameFusionRules.canEnterApartment(state) : { ok: true };
    if (!gate.ok && !opts.force) {
      A.ui('deny');
      showToast(gate.reason, 'amber', '按 Y 打开今日待办，在出租屋休整至 23:55，等午夜窗口开启后再戴头盔。');
      return false;
    }
    if (ui.modal) closeModal(true);
    flashFade(); A.ui('open');
    resetDangerRuntime();
    const first = !state.flags.visited_apt;
    state.night = { doors: {}, searched: {}, bottles: state.night.bottles };
    window.GameNeighbors.start(state);
    if (fusion) fusion.onEnterApartment(state, runtime);
    state.map = 'apartment'; state.indoorId = null; state.indoorReturn = null;
    if (first || !state.lastApt || collidesAt(state.lastApt.x, state.lastApt.y, 13, 'apartment')) { state.player.x = D.APT_SPAWN.x; state.player.y = D.APT_SPAWN.y; }
    else { state.player.x = state.lastApt.x; state.player.y = state.lastApt.y; }
    state.player.dirX = 0; state.player.dirY = -1; state.player.yaw = 0; state.player.pitch = 0; state.player.moving = false; state.crouch = false; state.flashlight = true;
    state.worldMinutes = 0.2; runtime.invulnT = 2.0; runtime.lastFloor = 0; runtime.stairFloor = null; clearKeys(); runtime.watchers = []; syncWatchers(); setChaseState(false);
    if (combat) { combat.reset(); combat.syncEntities(true); }
    runtime.chatNotified = false; runtime.regenT = 0; runtime.decoy = null; runtime.stunUntil = 0;
    updateCamera(0, true); A.setZone('inside');
    if (first) state.flags.visited_apt = true;
    updateHUD(true); saveGame(false);
    showBanner('幸福小区一号公寓', '欢迎来到完美人生', '里世界');
    if (first) {
      startDialog('系统', [
        '“欢迎来到完美人生，现在你可以选择属于自己的完美人生了。”',
        '“生物文件、记忆文件上传成功。神经连接成功。初代管理员账号已激活。权限编号：00000。”',
        '你在1044的客厅里睁开眼睛。墙壁泛黄，地板裂开，一台老式方箱电视横在沙发旁。窗外是永远不会亮起来的夜。',
        '系统提示你是一名“编号0000玩家”。目前等级 1，可用技能只有演戏与厨艺。',
        '“新手任务已发布：看电视。关闭屋内所有灯光，打开电视，观看任意频道满三十分钟。”',
        state.flags.know_wei_wish ? '你想起魏有福父亲那双手。你知道该用什么话，去安抚屏幕里的那张脸。' : '只是你还不知道，该拿什么去安抚屏幕里的东西。也许该先退出游戏，去问问魏有福的父亲。'
      ], () => { saveGame(false); updateHUD(true); });
    } else {
      const t = state.flags.family_restored ? '欢迎回家。' : '欢迎回来。';
      showToast('你戴上头盔，画面被血色吞没', 'red', t + ' 1044的电视还亮着');
    }
    return true;
  }
  function exitToRealworld(opts) {
    opts = opts || {};
    if (ui.modal) closeModal(true); if (ui.dialog) { dialogBox.classList.add('hidden'); ui.dialog = null; }
    resetDangerRuntime();
    flashFade(); A.ui('close');
    state.lastApt = { x: state.player.x, y: state.player.y };
    let settlement = null;
    if (fusion) settlement = fusion.onExitApartment(state, runtime, opts);
    else state.worldMinutes = 18 * 60 + 10;
    state.map = 'realworld'; state.indoorId = null; state.indoorReturn = null; state.player.x = 235; state.player.y = 500; state.player.dirX = 0; state.player.dirY = -1; state.player.yaw = 0; state.player.pitch = 0; state.player.moving = false; state.crouch = false;
    runtime.invulnT = 1.2; runtime.lastFloor = 0; runtime.stairFloor = null; runtime.watchers = []; runtime.enemies = []; setChaseState(false); clearKeys(); updateCamera(0, true);
    A.setZone('home'); updateHUD(true); saveGame(false);
    showBanner('表世界 · 新沪老城区', '你摘下头盔。街灯刚刚亮起来。', '表世界');
    showToast('已退出游戏 · 今夜结算', 'teal', window.GameNeighbors.report(state));
    return settlement;
  }

  // ============================================================
  // 键盘与点击
  // ============================================================
  window.addEventListener('keydown', e => {
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    const MOVE_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
    if (ui.modal) {
      if (isDockedModal(ui.modal)) {
        // 停靠式事件面板：WASD/Shift 仍然驱动角色，数字键选择，X/Esc 收起面板（事件继续）
        if (MOVE_CODES.includes(code)) ui.keys[code] = true;
        if (code === 'KeyX' && !e.repeat) { collapseChoice(); return; }
      }
      if (ui.modal.type === 'driving' && driving) {
        if (driving.key(e)) return;
        e.preventDefault(); return;
      }
      handleModalKey(e); return;
    }
    if (ui.screen === 'ending') { handleModalKey(e); return; }
    if (ui.screen === 'dialog') {
      if (MOVE_CODES.includes(code)) ui.keys[code] = true; // 对话不再冻结世界：可以边听边走动，危险也会真的追上你
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') { if (!e.repeat) advanceDialog(); }
      else if (code === 'KeyX') { if (!e.repeat) dismissDialog(); }
      else if (code === 'KeyV') { if (!e.repeat) toggleViewMode(); }
      else if (code === 'Escape') { if (!e.repeat) { const d = ui.dialog; if (d) { const l = lineOf(d); d.shown = l.t.length; renderDialogLine(); } } }
      return;
    }
    if (ui.screen === 'title') { if (code === 'Enter' && !e.repeat) { if (hasSave()) continueGame(); else startNewGame(); } return; }
    if (ui.screen === 'intro') { if ((code === 'Enter' || code === 'Space') && !e.repeat) enterWorldFromIntro(); return; }
    if (ui.screen !== 'playing') return;
    ui.keys[code] = true;
    if (e.repeat) return;
    if (driving && driving.isActive && driving.isActive()) { driving.key(e); return; }
    if (code === 'KeyP' && !(night.peephole && night.peephole(state))) { e.preventDefault(); openPhone(); return; }
    if (['KeyG', 'KeyH', 'KeyZ'].includes(code)) { night.action(state, code); return; }
    if (night.hidden && code !== 'Escape') return;
    if ((code === 'KeyK' || code === 'KeyO') && night.canVisit(state)) {
      const place = night.fixture(state), home = state.neighbors;
      if (code === 'KeyO') {
        if (!home.photo) {
          if (place !== 'drawer' || !runtime.drawerOut) return showToast('1044 床头柜里似乎夹着什么…');
          home.photo = true; saveGame(false);
        }
        openModal({ type: 'print', angle: 0 });
      } else if (place === 'drawer') {
        runtime.drawerOut = !runtime.drawerOut;
        night.noise(state, state.crouch ? 45 : 160); A.ui('click');
      } else if (place === 'case') openModal({ type: 'lock', digits: '' });
      else showToast('靠近 1044 床头柜或床右侧黑盒');
      return;
    }
    if (code === 'KeyN' && night.canVisit(state)) openModal({ type: 'neighbors' });
    else if (code === 'KeyE') interact();
    else if (code === 'KeyF') toggleFlashlight();
    else if (code === 'KeyC') toggleCrouch();
    else if (code === 'Space') triggerPlayerEmote('Jump');
    else if (code === 'KeyV') toggleViewMode();
    else if (code === 'KeyB' || code === 'KeyI') { e.preventDefault(); toggleBackpack(); }
    else if (code === 'KeyU') { e.preventDefault(); openModal({ type: 'attrs' }); }
    else if (code === 'KeyQ') useSkillSlot(0);
    else if (code === 'KeyR') useSkillSlot(1);
    else if (code === 'KeyT') openChatRoom();
    else if (code === 'KeyM') openMap();
    else if (code === 'Tab' || code === 'KeyJ') { e.preventDefault(); openJournal(); }
    else if (code === 'KeyX') { if (ui.collapsed) restoreChoice(); }
    else if (code === 'KeyY') openModal({ type: 'dayplan' });
    else if (code === 'BracketLeft') cycleWeapon(-1);
    else if (code === 'BracketRight') cycleWeapon(1);
    else if (code === 'Escape') openPause();
    else if (code === 'Digit1' || code === 'Numpad1') useItem('candle', false);
    else if (code === 'Digit2' || code === 'Numpad2') useItem('soup', false);
    else if (code === 'Digit3' || code === 'Numpad3') useItem('special', false);
    else if (code === 'Digit4' || code === 'Numpad4') useItem('ring', false);
    else if (code === 'Digit5' || code === 'Numpad5') useItem('talisman', false);
  });
  window.addEventListener('keyup', e => { ui.keys[e.code] = false; if (driving) { try { driving.keyUp(e.code); } catch (e) { __wdbg(e); } } });
  window.addEventListener('wheel', e => {
    if (!use3D || ui.modal || ui.dialog || ui.screen !== 'playing' || (driving && driving.isActive && driving.isActive())) return;
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault(); cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  window.addEventListener('blur', clearKeys);

  function handleModalKey(e) {
    const code = e.code, m = ui.modal; if (!m) return;
    if (m.type === 'ending') return;
    if (m.type === 'choice') {
      if (e.repeat) return;
      if (code === 'Escape') collapseChoice(); // Esc = 主动退出面板（事件保留，世界继续），不会不解自决
      else if (/^[1-9]$/.test(e.key)) { const i = Number(e.key) - 1; if (m.spec.choices[i] && !m.spec.choices[i].disabled) handleModalAction('choice-pick', { dataset: { index: String(i) } }); }
      return;
    }
    if (m.type === 'mirror') {
      if (code === 'Escape') { closeModal(); return; }
      if (e.repeat) return;
      if (/^[1-5]$/.test(e.key)) mirrorPick(Number(e.key) - 1);
      return;
    }
    if (m.type === 'trial') {
      if (e.repeat) return;
      if (/^[1-9]$/.test(e.key)) trialPick(Number(e.key) - 1);
      return;
    }
    if (m.type === 'backpack') {
      if (code === 'Escape' || code === 'KeyB' || code === 'KeyI') { if (!e.repeat) closeModal(); }
      return;
    }
    if (m.type === 'chat') {
      if (code === 'Escape' || code === 'KeyT') { if (!e.repeat) closeModal(); }
      return;
    }
    if (m.type === 'phone') {
      if (code === 'Escape' || code === 'KeyP') { if (!e.repeat) closeModal(); }
      return;
    }
    if (code === 'Escape' || (code === 'KeyN' && m.type === 'neighbors') || (code === 'Tab' && m.type === 'journal')) { if (!e.repeat) closeModal(); }
  }

  stage.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    A.startAmbient();
    try { if (V && V.onUserGesture) V.onUserGesture(); } catch (e) { __wdbg(e); }
    if (!btn) { if (use3D && (ui.screen === 'playing' || ui.screen === 'dialog') && (!ui.modal || isDockedModal(ui.modal)) && (e.target === scene3d || e.target === canvas)) requestPointerLock(); return; }
    const action = btn.dataset.action;
    if (action === 'dialog-next') { advanceDialog(); return; }
    if (action.indexOf('danger-') === 0) { handleDangerAction(action, btn); return; }
    if (ui.screen === 'ending') { handleEndingAction(action, btn); return; }
    if (ui.modal) { handleModalAction(action, btn); return; }
    switch (action) {
      case 'start-new': startNewGame(); break;
      case 'continue-game': continueGame(); break;
      case 'title-help': openHelp(); break;
      case 'title-endings': openGallery(); break;
      case 'title-avatar': openAvatarPicker('settings'); break;
      case 'title-mp': openMpLobby(); break;
      case 'intro-enter': enterWorldFromIntro(); break;
      case 'close-modal': closeModal(); break;
      case 'dialog-dismiss': dismissDialog(); break;
      case 'collapse-choice': collapseChoice(); break;
      case 'restore-choice': restoreChoice(); break;
      case 'open-dayplan': if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'dayplan' }); break;
      case 'open-last-loss': if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'deathLoss', loss: state.fusion.lastLoss }); break;
      case 'drive-exit': if (driving) driving.tryExit(); break;
      case 'equip-open': { const p = $('equipPop'); if (p) { p.classList.toggle('hidden'); updateEquipHud(); } break; }
      case 'equip-pick': { if (combat) combat.equipWeapon(btn.dataset.uid || ''); const p = $('equipPop'); if (p) p.classList.add('hidden'); updateHUD(true); break; }
      case 'quick-item': useItem(btn.dataset.item); break;
      case 'open-backpack': openBackpack(); break;
      case 'open-attrs': if (ui.screen === 'playing' && !ui.modal && !ui.dialog) openModal({ type: 'attrs' }); break;
      case 'open-taxi': openPhone(true); break;
      case 'open-phone': openPhone(); break;
      case 'use-skill': useSkillSlot(Number(btn.dataset.slot)); break;
      case 'toggle-voice': toggleVoiceFromButton(); break;
      default: break;
    }
  });
  modalCard.addEventListener('input', e => {
    if (!e.target) return;
    if (e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100);
    else if (e.target.id === 'voiceRateSlider' && V) V.setRate(Number(e.target.value) / 100);
    else if (e.target.id === 'lookSensSlider') applyLookSensInput(e.target);
    else if (e.target.id === 'phoneNavSearch' && phone) phone.handleInput(e);
  });
  modalCard.addEventListener('change', e => {
    if (!e.target) return;
    if (e.target.id === 'volSlider') A.setVolume(Number(e.target.value) / 100);
    else if (e.target.id === 'voiceRateSlider' && V) V.setRate(Number(e.target.value) / 100);
    else if (e.target.id === 'lookSensSlider') applyLookSensInput(e.target);
    else if (/^phoneTaxi/.test(e.target.id || '') && phone) phone.handleChange(e);
  });
  function applyLookSensInput(el) {
    const v = setLookSens(Number(el.value) / 100);
    const out = document.getElementById('lookSensVal');
    if (out) out.textContent = v.toFixed(2) + '×';
  }
  function toggleVoiceFromButton() {
    if (!V) return;
    const now = V.toggle(); if (!now) V.stop();
    A.ui('click'); updateVoiceTag();
    showToast('角色语音已' + (now ? '开启' : '关闭'), 'teal', now ? ((V.getState().clips || {}).available ? '播放随游戏打包的 MiMo 配音（人物台词；旁白只显示文字）' : (V.getState().ttsAvailable ? '使用浏览器内置中文语音合成，按角色切换声线（旁白不出声）' : '当前没有可用中文 TTS，已切换为程序化角色音色')) : '对话将只显示文字');
    if (ui.modal) renderModal(); else if (ui.dialog && now) speakDialogLine(ui.dialog);
  }

  function handleEndingAction(action) {
    if (action === 'ending-continue') continueAfterEnding();
    else if (action === 'ending-title') closeEndingToTitle();
    else if (action === 'ending-restart') { closeModal(true); ui.ending = null; ui.screen = 'title'; openAvatarPicker('start'); }
  }
  function handleModalAction(action, btn) {
    const m = ui.modal; if (!m) return;
    if (action === 'fusion') { if (fusion) fusion.handleAction(btn, m); return; }
    if (action === 'phone') { if (phone) phone.handleAction(btn, m); return; }
    if (action === 'equip-weapon') { if (combat) combat.equipWeapon(btn.dataset.uid || ''); renderModal(); return; }
    if (action === 'close-modal') { closeModal(); return; }
    if (m.type === 'print') {
      if (action === 'turn') m.angle = (m.angle + 90) % 360;
      if (action === 'flip') m.back = !m.back;
      if (action === 'zoom') m.zoom = !m.zoom;
      renderModal(); return;
    }
    if (m.type === 'lock' && action === 'pad' && !state.neighbors.caseOpen) {
      const k = btn.dataset.digit;
      m.error = false;
      if (k === '开锁') {
        if (m.digits === '5347' && night.fixture(state) === 'case') {
          state.neighbors.caseOpen = true; state.neighbors.scraps += 3;
          saveGame(false); updateHUD(true);
        } else { m.error = true; m.digits = ''; }
      } else if (k === '清空') m.digits = '';
      else if (m.digits.length < 4) m.digits += k;
      A.ui(m.error ? 'deny' : 'click'); renderModal(); return;
    }
    if (m.type === 'neighbors') {
      if (action !== 'neighbor' || !night.canVisit(state)) return;
      const op = window.GameNeighbors.options(state, maxSanity()).find(a => a.id === btn.dataset.op);
      if (op?.enabled) { op.run(); A.ui('click'); saveGame(false); updateHUD(true); renderModal(); }
      return;
    }
    if (action === 'collapse-choice') { collapseChoice(); return; }
    if (action === 'dialog-dismiss') { dismissDialog(); return; }
    if (m.type === 'choice') {
      if (action === 'choice-pick') { const i = Number(btn.dataset.index), c = m.spec.choices[i]; if (!c) return; if (c.disabled) { A.ui('deny'); return; } A.ui('click'); try { if (window.GameMP && window.GameMP.notifyChoiceMade) window.GameMP.notifyChoiceMade(c.label); } catch (e) { __wdbg(e); } try { c.onPick(); } catch (e) { console.error('选择回调出错', e); showToast('剧情回调出错：' + e.message, 'red'); } }
      return;
    }
    if (m.type === 'mirror') { if (action === 'mirror-face') mirrorPick(Number(btn.dataset.face)); return; }
    if (m.type === 'trial') { if (action === 'trial-option') trialPick(Number(btn.dataset.index)); return; }
    switch (action) {
      case 'confirm-accept': { const fn = m.onConfirm, act = m.confirmAction; closeModal(true); if (typeof fn === 'function') fn(); else if (act === 'begin-new' || act === 'restart') openAvatarPicker('start'); break; }
      case 'resume': closeModal(); break;
      case 'open-dayplan-from-pause': closeModal(true); openModal({ type: 'dayplan' }); break;
      case 'toggle-view': toggleViewMode(); if (ui.modal && ui.modal.type === 'pause') renderModal(); break;
      case 'journal-tab': ui.journalTab = btn.dataset.tab || 'tasks'; if (m) m.tab = ui.journalTab; renderModal(); break;
      case 'use-item': useItem(btn.dataset.item, true); renderModal(); break;
      case 'buy-item': buyItem(btn.dataset.item); renderModal(); break;
      case 'toggle-sound': A.toggleMuted(); renderModal(); break;
      case 'toggle-voice': toggleVoiceFromButton(); break;
      case 'look-preset': setLookSens(Number(btn.dataset.sens)); renderModal(); break;
      case 'open-attrs': closeModal(true); openModal({ type: 'attrs' }); break;
      case 'open-phone': closeModal(true); openPhone(); break;
      case 'save-now': saveGame(true); renderModal(); break;
      case 'open-journal-from-pause': closeModal(true); openJournal(); break;
      case 'open-backpack': closeModal(true); openBackpack(); break;
      case 'open-backpack-from-pause': closeModal(true); openBackpack(); break;
      case 'open-map-from-pause': closeModal(true); openMap(); break;
      case 'open-help-from-pause': closeModal(true); openHelp(); break;
      case 'open-avatar-from-pause': closeModal(true); openAvatarPicker('settings'); break;
      case 'avatar-pick': ui.avatarPick = btn.dataset.avatar || 'nv1'; renderModal(); break;
      case 'avatar-confirm': chooseAvatar(ui.avatarPick || 'nv1', m.mode || 'settings'); break;
      case 'avatar-preview-open': openModal({ type: 'avatarPreview', avatar: ui.avatarPick || 'nv1' }); break;
      case 'avatar-preview-back': openModal({ type: 'avatar', mode: ui.avatarPickMode || 'settings' }); break;
      case 'avatar-preview-use': chooseAvatar(m.avatar || ui.avatarPick || 'nv1', ui.avatarPickMode || 'settings'); break;
      case 'avatar-preview-action': {
        const clip = btn.dataset.clip || 'Idle';
        try { if (window.GameAvatarPreview) window.GameAvatarPreview.play(clip); } catch (e) { __wdbg(e); }
        modalCard.querySelectorAll('[data-action="avatar-preview-action"]').forEach(b => b.classList.toggle('active', b === btn));
        break;
      }
      case 'bp-filter': ui.bpFilter = btn.dataset.filter || 'all'; renderModal(); break;
      case 'bp-select': ui.bpSel = btn.dataset.item || ui.bpSel; renderModal(); break;
      case 'attr-plus': allocateAttr(btn.dataset.attr); renderModal(); break;
      case 'skill-up': upgradeSkill(btn.dataset.skill); renderModal(); break;
      case 'skill-slot': assignSkillSlot(btn.dataset.skill, Number(btn.dataset.slot)); renderModal(); break;
      case 'chat-wait': state.worldMinutes = 238.6; runtime.chatNotified = false; A.ui('click'); closeModal(true); showToast('你在公寓里等到凌晨', 'teal', '时钟跳到了 03:58。继续等待，03:59 会响起提示音。'); saveGame(false); updateHUD(true); break;
      case 'return-title': returnToTitle(); break;
      case 'restart': openConfirm({ title: '重新开始？', body: '当前这一夜的进度会被覆盖。结局图鉴仍会保留。', confirmLabel: '重新开始', confirmAction: 'restart', danger: true }); break;
      case 'ending-title': closeEndingToTitle(); break;
      case 'ending-continue': continueAfterEnding(); break;
      case 'ending-restart': closeModal(true); ui.ending = null; ui.screen = 'title'; openAvatarPicker('start'); break;
      default: break;
    }
  }

  // ============================================================
  // 测试 / 调试接口
  // ============================================================
  function teleport(x, y, mapId) {
    if (mapId && D.MAPS[mapId]) {
      if (mapId === 'indoor' && !state.indoorId) state.indoorId = 'home';
      if (mapId !== 'indoor') { state.indoorId = null; state.indoorReturn = null; if (window.Game3D && window.Game3D.enterIndoor) window.Game3D.enterIndoor(''); }
      if (state.map === 'apartment') state.lastApt = { x: state.player.x, y: state.player.y };
      state.map = mapId; runtime.invulnT = 1.2; runtime.chase = false; chaseAlert.classList.add('hidden'); A.setTension(false); runtime.prompt = null; runtime.nearest = null; runtime.lastFloor = 0; runtime.stairFloor = null;
      runtime.watchers = []; syncWatchers();
      if (mapId === 'apartment') { state.worldMinutes = 0.2; if (state.flags.visited_apt) { /* leave flags untouched */ } }
      A.setZone(mapId === 'apartment' ? 'inside' : 'home');
    }
    state.player.x = x; state.player.y = y; state.player.moving = false; state.player.yaw = 0; state.player.pitch = 0; state.player.dirX = 0; state.player.dirY = -1;
    updateCamera(0, true); updateHUD(true);
  }
  function setLook(yaw, pitch) {
    const p = state.player; const lim = runtime.viewMode === 'third' ? [-0.98, 0.62] : [-1.15, 1.15];
    p.yaw = Number.isFinite(Number(yaw)) ? Number(yaw) : 0; p.pitch = Number.isFinite(Number(pitch)) ? clamp(Number(pitch), lim[0], lim[1]) : 0;
    p.dirX = -Math.sin(p.yaw); p.dirY = -Math.cos(p.yaw); updatePointerHud();
  }
  function lookBy(dYaw, dPitch) { setLook((Number(state.player.yaw) || 0) + (Number(dYaw) || 0), (Number(state.player.pitch) || 0) + (Number(dPitch) || 0)); }
  function completeRelic(id) { /* 兼容旧测试名：映射到新逻辑中的元素 */ if (id === 'all') { D.PATCHES.forEach(p => grantPatch(p.id, true)); } }
  function getSaveInfo() { return { has: hasSave(), version: 2 }; }

  window.__WMRS__ = {
    get state() { return state; }, get ui() { return ui; }, get runtime() { return runtime; }, get meta() { return meta; },
    get fusion() { return fusion; }, get combat() { return combat; }, get driving() { return driving; }, get phone() { return phone; }, get rules() { return window.GameFusionRules; },
    enterIndoor, exitIndoor, openPhone,
    teleport, interact, enterApartmentFromReal: () => enterApartmentFromReal({ force: true }), enterApartmentStrict: () => enterApartmentFromReal({ force: false }), exitToRealworld, exitToOverworld: exitToRealworld, startDialog, advanceDialog, openMap, openJournal, openPause, openHelp, openShop, openGallery,
    openDayPlan() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'dayplan' }); }, openFusionModal(type) { if (ui.screen === 'playing' && !ui.modal) openModal({ type }); }, openAttrs() { if (ui.screen === 'playing' && !ui.modal) openModal({ type: 'attrs' }); },
    spawnEnemy(id, x, y, opts) { return combat ? combat.spawnEnemy(id, x, y, opts) : null; }, startXiaobaDuel, triggerBlackboxPurge,
    openBackpack, toggleBackpack, closeModal, openChatRoom, allocateAttr, upgradeSkill, assignSkillSlot, useSkill, useSkillSlot, toggleEquip, itemCount, itemDef, ownedItemIds,
    maxSanity, effectiveAttr, skillLevel, skillName, shopPrice, syncGrowth, playCine, playCineOnce, ringPulseInfo,
    damageSanity, damageMul, chaseDrainMul, cooldownLeft, setCooldown, isEquipped, toggleVoice: toggleVoiceFromButton,
    showChoice, collapseChoice, restoreChoice, dismissDialog, handleEndingAction, continueAfterEnding,
    startTvRitualLocal, tvStage1Chosen, triggerTvRiot, cancelTvRitual, completeTvRitual, triggerBrutalDeath, finishDeath, openDoorDeath, startHideEvent,
    updateDangerEvents, updateDangerPanel, handleDangerAction, resetDangerRuntime, startNoLookEvent, openTVScene2,
    showToast, openAvatarPicker, chooseAvatar, getAvatar, avatarModelReady, avatarDef, avatarPreviewHTML, triggerPlayerEmote, toggleViewMode, setViewMode, computeThirdPersonCamera, mpBeginGame, mpCurrentEvent, mpAdvice, mpMergePeerFlags, mpTradable, mpExecuteTrade, openMpLobby, refreshAvatarDom,
    completeRelic, saveGame, loadGame, nearestInteractable, interactNpc, toggleFlashlight, handleModalAction, chooseEnding, showEnding,
    collidesAt, hasSave, patchesCount, updateHUD, getObjective, calcLevel, mirrorPick, trialPick, buyItem, useItem, getSaveInfo,
    flags() { return state.flags; }, debugSetFlag(k, v) { state.flags[k] = v === undefined ? true : v; syncWatchers(); updateHUD(true); }, syncWatchers,
    isInteractableActive: isInteractableActiveById, setLook, lookBy, requestPointerLock, releasePointerLock,
    getLookSens, setLookSens,
    get3DInfo() { return { use3D, pointerLocked, viewMode: runtime.viewMode, three: window.Game3D ? window.Game3D.info : null }; }
  };

  // ============================================================
  // 启动
  // ============================================================
  function boot() {
    resizeCanvas(); loadMeta(); updateTitleMeta();
    try { runtime.viewMode = (localStorage.getItem('wmrs_view_mode_v1') === 'third') ? 'third' : 'first'; } catch (e) { runtime.viewMode = 'first'; }
    runtime.cam3p = null; runtime.myRunning = false;
    // 混元3D 玩家模型清单：file:// 下 fetch 会被浏览器 CORS 拦截并报错，因此只在 http(s) 服务下探测；file:// 单机按“模型未接入”处理
    try { window.AVATAR_MODELS = window.AVATAR_MODELS || {}; if (location.protocol === 'http:' || location.protocol === 'https:') fetch('game/assets/models/players/manifest.json', { cache: 'no-store' }).then(r => r && r.ok ? r.json() : null).then(j => { if (j && j.models) window.AVATAR_MODELS = j.models; }).catch(() => { /* 按未接入处理 */ }); } catch (e) { __wdbg(e); }
    try { if (window.GameCinematics) window.GameCinematics.init(document.getElementById('cineCanvas')); } catch (e) { console.warn('过场动画初始化失败', e); }
    try { R.init(); } catch (e) {
      console.error('渲染初始化失败', e);
      const eh = document.createElement('div');
      eh.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#d35d57;background:#05080d;z-index:99;font-size:20px;text-align:center;padding:30px;';
      eh.textContent = '渲染初始化失败：' + (e && e.message ? e.message : e);
      stage.appendChild(eh); return;
    }
    if (window.Game3D) {
      try { window.Game3D.init(scene3d); use3D = true; }
      catch (e) { console.error('3D 渲染初始化失败，将回退到 2D 俯视模式', e); use3D = false; if (scene3d) scene3d.classList.add('hidden'); }
    }
    A.resume(); ui.screen = 'title'; updateVoiceTag(); requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
