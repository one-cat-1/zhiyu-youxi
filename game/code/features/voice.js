/* ============================================================
   完美人生：一号公寓 — 角色语音模块（MiMo 本地配音 + 浏览器语音降级）
   负责人：Voice / 与 game.js 的对话系统自动联动
   说明：
   - 首选：仓库内 assets/voice 下的 MiMo 配音（由 tools/voice_cast.mjs + tools/mimo_tts.py 离线预生成，
     每条台词一个 mp3，含角色专属音色与情绪表演，见 assets/voice/index.js 的 台词→文件 映射）。
     按台词原文逐字查表，命中就用 HTMLAudioElement 播放（file:// 直接打开也能播），一句只播一次。
   - 未命中（例如测试里的临时台词、数字超出台词表的变体）：回退到浏览器内置 Web Speech API，
     按角色切换音高、语速与音色。
   - 环境没有中文 TTS 语音时，再降级为 WebAudio 合成的“角色音色”（每个角色一组不同的音高/音型），
     由 game.js 的 updateDialog 在逐字显示时驱动，同样能听得出是谁在说话。
   - 设置持久化在 localStorage 的 wmrs_voice_v1 中；语速滑条同时作用于配音播放速度与 Web Speech。
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：249 行 · 分区 0 · 小节 0 · 函数 23
   ── 函数 ──────────────────────────────────────────────────────
   persist 45 · clamp 46 · profileKey 75 · profileFor 80 · refreshVoices 82 · zhVoices 88 · pickVoice 91
   cleanText 105 · lookupClip 116 · clipReady 123 · ensureAudio 124 · playClip 136 · stop 161 · fallbackSpeak 168
   isDialogueOnly 192 · isNarratorSilence 199 · speak 204 · blipFor 223 · toggle 224 · setEnabled 225 · setRate 226
   onUserGesture 231 · window.GameVoice 233
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/voice') : function () {};


  const KEY = 'wmrs_voice_v1';
  const CLIP_DIR = 'game/assets/voice/';
  let enabled = true, rate = 1;
  let spokenCount = 0, mode = 'idle', lastUtterance = '', currentSpeaker = '', activeUtt = null, speaking = false;
  let cachedVoices = [];
  // —— MiMo 本地配音索引（assets/voice/index.js，必须在 voice.js 之前加载；缺失时自动跳过） ——
  let clipIndex = (window.GameVoiceIndex && typeof window.GameVoiceIndex === 'object') ? window.GameVoiceIndex : null;
  let clipAudio = null, clipCount = 0, clipUrl = '', clipFailed = {}, clipMissed = [];

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) {
      if (typeof saved.enabled === 'boolean') enabled = saved.enabled;
      if (typeof saved.rate === 'number') rate = Math.max(0.6, Math.min(1.6, saved.rate));
    }
  } catch (e) { __wdbg(e); }

  function persist() { try { localStorage.setItem(KEY, JSON.stringify({ enabled, rate })); } catch (e) { __wdbg(e); } }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // —— 角色声线配置：pitch / rate 为 Web Speech 参数，blip 为降级音色 ——
  const PROFILES = {
    system: { label: '完美人生系统', gender: 'female', pitch: 1.05, rate: 1.02, blip: { base: 660, wave: 'sine', pattern: [0, 5, 7, 12], gap: .055, len: .05 } },
    narrator: { label: '旁白', gender: 'male', pitch: 0.92, rate: 0.96, blip: { base: 168, wave: 'triangle', pattern: [0, -2, 1, -4, 0], gap: .095, len: .075 } },
    hanfei: { label: '韩非', gender: 'male', pitch: 0.98, rate: 1.0, blip: { base: 196, wave: 'triangle', pattern: [0, 2, -1, 3], gap: .085, len: .07 } },
    meng: { label: '孟诗', gender: 'female', pitch: 0.82, rate: 0.84, blip: { base: 248, wave: 'sine', pattern: [0, -2, -4, -1], gap: .11, len: .085 } },
    xuqin: { label: '徐琴', gender: 'female', pitch: 1.38, rate: 0.9, blip: { base: 432, wave: 'sawtooth', pattern: [0, 5, 3, 8, 2], gap: .07, len: .07 } },
    lixue: { label: '厉雪', gender: 'female', pitch: 1.0, rate: 1.06, blip: { base: 356, wave: 'triangle', pattern: [0, 3, 1, 5], gap: .075, len: .06 } },
    huang: { label: '黄赢', gender: 'male', pitch: 1.16, rate: 1.17, blip: { base: 320, wave: 'square', pattern: [0, 4, 7, 4, 9], gap: .06, len: .05 } },
    jiang: { label: '姜义', gender: 'male', pitch: 0.78, rate: 1.0, blip: { base: 148, wave: 'sawtooth', pattern: [0, -1, -3, 0], gap: .1, len: .08 } },
    wei: { label: '魏有福的父亲', gender: 'male', pitch: 0.7, rate: 0.82, blip: { base: 128, wave: 'sine', pattern: [0, 2, -2, -4], gap: .13, len: .1 } },
    changshou: { label: '孟长寿', gender: 'male', pitch: 0.86, rate: 0.95, blip: { base: 154, wave: 'triangle', pattern: [0, -2, 1], gap: .1, len: .08 } },
    ying: { label: '应月', gender: 'female', pitch: 1.66, rate: 0.9, blip: { base: 540, wave: 'sine', pattern: [0, 3, 5, 3], gap: .1, len: .085 } },
    chen: { label: '晨晨', gender: 'female', pitch: 1.5, rate: 0.98, blip: { base: 470, wave: 'sine', pattern: [0, 4, 2, 5], gap: .075, len: .06 } },
    echo: { label: '回响', gender: 'female', pitch: 1.22, rate: 0.84, blip: { base: 392, wave: 'sine', pattern: [0, 7, -5, 4], gap: .12, len: .11 } },
    mirror: { label: '镜中人', gender: 'female', pitch: 1.25, rate: 0.8, blip: { base: 498, wave: 'sine', pattern: [0, 0, 5, 0, -3], gap: .13, len: .1 } },
    warden: { label: '楼长', gender: 'male', pitch: 0.68, rate: 0.85, blip: { base: 110, wave: 'triangle', pattern: [0, -3, 2, -5], gap: .12, len: .1 } }
  };
  const DEFAULT_PROFILE = PROFILES.narrator;

  const RULES = [
    [/徐琴/, 'xuqin'], [/孟诗/, 'meng'], [/厉雪/, 'lixue'], [/黄赢/, 'huang'], [/姜义|剧组/, 'jiang'],
    [/魏有福的父亲|魏父/, 'wei'], [/孟长寿/, 'changshou'], [/应月/, 'ying'], [/晨晨/, 'chen'],
    [/楼长|卖头盔的老人/, 'warden'], [/镜/, 'mirror'], [/系统/, 'system'], [/回响|短歌/, 'echo'],
    [/韩非/, 'hanfei'],
    [/^(10\d\d|六楼|九楼|一楼|四楼|五楼|七楼|八楼|三楼|二楼|44台|倒计时|血丝房间|老城区|片场|剧组|系统)/, 'narrator']
  ];
  function profileKey(speaker) {
    const s = String(speaker || '');
    for (const r of RULES) { if (r[0].test(s)) return r[1]; }
    return 'narrator';
  }
  function profileFor(speaker) { return PROFILES[profileKey(speaker)] || DEFAULT_PROFILE; }

  function refreshVoices() {
    try {
      if (window.speechSynthesis && typeof window.speechSynthesis.getVoices === 'function') cachedVoices = window.speechSynthesis.getVoices() || [];
    } catch (e) { cachedVoices = []; }
    return cachedVoices;
  }
  function zhVoices() { return cachedVoices.filter(v => /^zh|^cmn/i.test(String(v.lang || '')) || /chinese|中文|普通话/i.test(String(v.name || ''))); }
  const FEMALE_HINT = /huihui|xiaoxiao|xiaoyi|yaoyao|tingting|meijia|xiaohan|hanhan|female|女|hui|yao|曉|晓/i;
  const MALE_HINT = /kangkang|yunxi|yunjian|yunyang|zhihao|yunfeng|yunye|male|男/i;
  function pickVoice(gender) {
    if (!cachedVoices.length) refreshVoices();
    const zh = zhVoices();
    if (!zh.length) return null;
    const hinted = zh.find(v => gender === 'female' ? FEMALE_HINT.test(v.name) : MALE_HINT.test(v.name));
    return hinted || zh[0];
  }
  try {
    if (window.speechSynthesis) {
      refreshVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    }
  } catch (e) { __wdbg(e); }

  function cleanText(text) {
    return String(text == null ? '' : text)
      .replace(/——/g, '，')
      .replace(/[“”「」『』]/g, '')
      .replace(/\n+/g, '。')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 420);
  }

  // —— 本地配音：按台词原文查表（逐字一致），干净文本兜底 ——
  function lookupClip(raw) {
    if (!clipIndex) return null;
    let e = clipIndex[raw];
    if (!e) e = clipIndex[raw.trim()];
    if (!e) { const c = cleanText(raw); if (c) e = clipIndex[c]; }
    return (e && typeof e.f === 'string') ? e : null;
  }
  function clipReady() { return !!clipIndex && typeof window.Audio === 'function'; }
  function ensureAudio() {
    if (clipAudio) return clipAudio;
    if (typeof window.Audio !== 'function') return null;
    clipAudio = new window.Audio();
    clipAudio.preload = 'auto';
    clipAudio.volume = 0.95;
    try { clipAudio.playbackRate = clamp(rate, 0.6, 1.6); } catch (e) { __wdbg(e); }
    clipAudio.onended = function () { if (speaking && mode === 'clip') speaking = false; };
    clipAudio.onerror = function () { /* 文件缺失/解码失败：这一句就安静，下一句照常查表或回退 */ };
    return clipAudio;
  }
  // 播放本地配音：返回 true 表示已交给 audio（命中且文件不是已知坏文件）
  function playClip(entry, raw, p) {
    const a = ensureAudio();
    if (!a) return false;
    const url = CLIP_DIR + entry.f;
    if (clipFailed[url]) return false;
    try {
      clipUrl = url;
      if (a.src !== url && a.getAttribute('src') !== url) { a.setAttribute('src', url); a.load(); }
      else { try { a.currentTime = 0; } catch (e) { __wdbg(e); } }
      try { a.playbackRate = clamp(rate, 0.6, 1.6); } catch (e) { __wdbg(e); }
      activeUtt = null; speaking = true; mode = 'clip'; spokenCount++; clipCount++;
      const pr = a.play();
      if (pr && typeof pr.then === 'function') {
        pr.catch(function (err) {
          // 切句/暂停时浏览器可能以 AbortError 中断尚未完成的 play()：这是正常打断，不是坏文件。
          if (err && err.name === 'AbortError') return;
          // 自动播放策略拒绝或文件读取失败 → 这一句改走浏览器语音 / 逐字音色
          clipFailed[url] = true;
          if (mode === 'clip' && lastUtterance === cleanText(raw)) { speaking = false; fallbackSpeak(cleanText(raw), p); }
        });
      }
      return true;
    } catch (e) { return false; }
  }

  function stop() {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { __wdbg(e); }
    if (clipAudio) { try { clipAudio.pause(); clipAudio.currentTime = 0; } catch (e) { __wdbg(e); } }
    activeUtt = null; speaking = false;
  }

  // 浏览器 Web Speech：成功返回 'tts'，否则 'blip'
  function fallbackSpeak(clean, p) {
    if (!clean) { mode = 'off'; return 'off'; }
    if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' && zhVoices().length > 0) {
      try {
        const utt = new window.SpeechSynthesisUtterance(clean);
        utt.lang = 'zh-CN';
        utt.pitch = clamp(p.pitch, 0.1, 2);
        utt.rate = clamp(p.rate * rate, 0.5, 2);
        utt.volume = 0.95;
        const v = pickVoice(p.gender);
        if (v) utt.voice = v;
        utt.onstart = () => { if (activeUtt === utt) speaking = true; };
        utt.onend = () => { if (activeUtt === utt) { speaking = false; activeUtt = null; } };
        utt.onerror = () => { if (activeUtt === utt) { speaking = false; activeUtt = null; } };
        activeUtt = utt; speaking = true; mode = 'tts'; spokenCount++;
        window.speechSynthesis.speak(utt);
        return 'tts';
      } catch (e) { /* 降级到音色 */ }
    }
    speaking = false; mode = 'blip'; spokenCount++;
    return 'blip';
  }

  // —— 旁白不发声：narrator 台词只显示文字；整句都是引号里的人物台词时例外（那才是“人物要说的话”） ——
  function isDialogueOnly(text) {
    const t = String(text || '').trim();
    if (!/“[^”]*”/.test(t)) return false;
    const rest = t.replace(/“[^”]*”/g, '').replace(/[\s\u3000，。、；：！？…—·,.!?;:()（）【】「」『』"'\-]/g, '');
    return rest.length === 0;
  }
  // 角色取生成时写进索引的 role（准确），未命中台词表时退回按说话人规则推断
  function isNarratorSilence(raw, entry) {
    const role = (entry && entry.r) ? entry.r : profileKey(currentSpeaker);
    return role === 'narrator' && !isDialogueOnly(raw);
  }

  function speak(speaker, text) {
    stop();
    currentSpeaker = String(speaker || '');
    const p = profileFor(speaker);
    if (!enabled) { mode = 'off'; lastUtterance = ''; return 'off'; }
    const raw = String(text == null ? '' : text);
    const clean = cleanText(text);
    lastUtterance = clean;
    if (!clean || !raw.trim()) { mode = 'off'; return 'off'; }
    // 0) 旁白（叙述文字）静音：不出声，也不回退 Web Speech / 逐字音色
    const entry = lookupClip(raw);
    if (isNarratorSilence(raw, entry)) { mode = 'off'; return 'off'; }
    // 1) MiMo 本地配音（有就优先；缺失/坏文件则往下）
    if (entry && playClip(entry, raw, p)) return mode;
    if (!entry && clipIndex) { try { if (clipMissed.length < 30) clipMissed.push(raw.slice(0, 60)); } catch (e) { __wdbg(e); } }
    // 2) Web Speech → 3) 逐字音色
    return fallbackSpeak(clean, p);
  }

  function blipFor(speaker) { return profileFor(speaker).blip; }
  function toggle() { enabled = !enabled; if (!enabled) stop(); persist(); return enabled; }
  function setEnabled(on) { enabled = !!on; if (!enabled) stop(); persist(); return enabled; }
  function setRate(r) {
    rate = clamp(Number(r) || 1, 0.6, 1.6);
    if (clipAudio) { try { clipAudio.playbackRate = clamp(rate, 0.6, 1.6); } catch (e) { __wdbg(e); } }
    persist(); return rate;
  }
  function onUserGesture() { try { if (enabled && window.speechSynthesis && typeof window.speechSynthesis.resume === 'function') window.speechSynthesis.resume(); } catch (e) { __wdbg(e); } }

  window.GameVoice = {
    speak, stop, toggle, setEnabled, setRate, rate: () => rate, onUserGesture, refreshVoices,
    profileFor, profileKey, blipFor, cleanText, PROFILES,
    lookupClip, clipReady,
    get enabled() { return enabled; },
    getState() {
      refreshVoices();
      let voices = [], zh = [];
      try { voices = cachedVoices.map(v => ({ name: v.name, lang: v.lang })); zh = zhVoices().map(v => ({ name: v.name, lang: v.lang })); } catch (e) { __wdbg(e); }
      return {
        supported: !!(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'), enabled, rate, mode, speaking, spokenCount, lastUtterance, currentSpeaker, currentProfile: profileKey(currentSpeaker), voices, zhVoices: zh, ttsAvailable: zh.length > 0,
        clips: { available: clipReady(), size: clipIndex ? Object.keys(clipIndex).length : 0, played: clipCount, url: clipUrl, failed: Object.keys(clipFailed).length, missed: clipMissed.slice() }
      };
    }
  };
})();
