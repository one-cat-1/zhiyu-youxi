/* ============================================================
   完美人生：一号公寓 — 角色语音模块（离线浏览器语音合成）
   负责人：Voice / 与 game.js 的对话系统自动联动
   说明：
   - 优先使用浏览器内置 Web Speech API（Windows Edge 自带 Microsoft Huihui 等中文语音），
     按角色切换音高、语速与音色，不需要联网、不需要额外音频文件。
   - 浏览器没有可用中文语音时，自动降级为 WebAudio 合成的“角色音色”（每个角色一组不同的音高/音型），
     由 game.js 的 updateDialog 在逐字显示时驱动，同样能听出是谁在说话。
   - 设置持久化在 localStorage 的 wmrs_voice_v1 中。
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'wmrs_voice_v1';
  let enabled = true, rate = 1;
  let spokenCount = 0, mode = 'idle', lastUtterance = '', currentSpeaker = '', activeUtt = null, speaking = false;
  let cachedVoices = [];

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) {
      if (typeof saved.enabled === 'boolean') enabled = saved.enabled;
      if (typeof saved.rate === 'number') rate = Math.max(0.6, Math.min(1.6, saved.rate));
    }
  } catch (e) { /* ignore */ }

  function persist() { try { localStorage.setItem(KEY, JSON.stringify({ enabled, rate })); } catch (e) { /* ignore */ } }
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
  } catch (e) { /* ignore */ }

  function cleanText(text) {
    return String(text == null ? '' : text)
      .replace(/——/g, '，')
      .replace(/[“”「」『』]/g, '')
      .replace(/\n+/g, '。')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 420);
  }

  function stop() {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    activeUtt = null; speaking = false;
  }

  function speak(speaker, text) {
    stop();
    currentSpeaker = String(speaker || '');
    const p = profileFor(speaker);
    if (!enabled) { mode = 'off'; lastUtterance = ''; return 'off'; }
    const clean = cleanText(text);
    lastUtterance = clean;
    if (!clean) { mode = 'off'; return 'off'; }
    // 只有确实存在中文语音时才交给 Web Speech，否则走逐字音色降级，避免无声卡死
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

  function blipFor(speaker) { return profileFor(speaker).blip; }
  function toggle() { enabled = !enabled; if (!enabled) stop(); persist(); return enabled; }
  function setEnabled(on) { enabled = !!on; if (!enabled) stop(); persist(); return enabled; }
  function setRate(r) { rate = clamp(Number(r) || 1, 0.6, 1.6); persist(); return rate; }
  function onUserGesture() { try { if (enabled && window.speechSynthesis && typeof window.speechSynthesis.resume === 'function') window.speechSynthesis.resume(); } catch (e) { /* ignore */ } }

  window.GameVoice = {
    speak, stop, toggle, setEnabled, setRate, rate: () => rate, onUserGesture, refreshVoices,
    profileFor, profileKey, blipFor, cleanText, PROFILES,
    get enabled() { return enabled; },
    getState() {
      refreshVoices();
      let voices = [], zh = [];
      try { voices = cachedVoices.map(v => ({ name: v.name, lang: v.lang })); zh = zhVoices().map(v => ({ name: v.name, lang: v.lang })); } catch (e) { /* ignore */ }
      return { supported: !!(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'), enabled, rate, mode, speaking, spokenCount, lastUtterance, currentSpeaker, currentProfile: profileKey(currentSpeaker), voices, zhVoices: zh, ttsAvailable: zh.length > 0 };
    }
  };
})();
