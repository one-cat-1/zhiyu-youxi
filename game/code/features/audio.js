/* ============================================================
   完美人生：里世界 — WebAudio 程序化音效
   无外部音频文件，全部由振荡器与噪声实时合成
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：338 行 · 分区 0 · 小节 0 · 函数 25
   ── 函数 ──────────────────────────────────────────────────────
   persist 35 · init 39 · resume 67 · setVolume 72 · setMuted 78 · toggleMuted 84 · startAmbient 89
   setTension 162 · setZone 176 · applyZone 181 · tone 192 · noiseBurst 205 · step 220 · heartbeat 226 · ui 233
   relic 252 · stinger 262 · caught 271 · collapse 278 · carouselTick 285 · ending 292 · blip 300 · levelUp 310
   cin 319 · window.GameAudio 332
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/audio') : function () {};


  const STORAGE_KEY = 'wmrs_audio_v1';
  let ac = null, master = null, ambientBus = null, sfxBus = null, noiseBuffer = null;
  let layers = null;
  let started = false;
  let tension = false;
  let volume = 0.72, muted = false;
  let zone = 'home';

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      if (typeof saved.volume === 'number') volume = Math.max(0, Math.min(1, saved.volume));
      if (typeof saved.muted === 'boolean') muted = saved.muted;
    }
  } catch (e) { __wdbg(e); }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ volume, muted })); } catch (e) { __wdbg(e); }
  }

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ac.destination);
      ambientBus = ac.createGain();
      ambientBus.gain.value = 0.82;
      ambientBus.connect(master);
      sfxBus = ac.createGain();
      sfxBus.gain.value = 0.9;
      sfxBus.connect(master);

      // 2 秒噪声缓冲
      const len = ac.sampleRate * 2;
      noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      ac = null;
      return false;
    }
  }

  function resume() {
    if (!init()) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.08);
    persist();
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.08);
    persist();
  }

  function toggleMuted() {
    setMuted(!muted);
    return muted;
  }

  function startAmbient() {
    if (!init()) return;
    resume();
    if (started) return;
    started = true;
    const t = ac.currentTime;

    // —— 风声：带通噪声 + 低频起伏 ——
    const wind = ac.createBufferSource();
    wind.buffer = noiseBuffer; wind.loop = true;
    const windFilter = ac.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 320; windFilter.Q.value = 0.65;
    const windGain = ac.createGain(); windGain.gain.value = 0.055;
    wind.connect(windFilter).connect(windGain).connect(ambientBus);
    wind.start(t);
    const windLfo = ac.createOscillator();
    windLfo.frequency.value = 0.071;
    const windLfoGain = ac.createGain(); windLfoGain.gain.value = 0.028;
    windLfo.connect(windLfoGain).connect(windGain.gain);
    windLfo.start(t);

    // —— 低频底噪：两把略微失谐的弦乐式长音 ——
    const droneGain = ac.createGain(); droneGain.gain.value = 0.07;
    const droneFilter = ac.createBiquadFilter();
    droneFilter.type = 'lowpass'; droneFilter.frequency.value = 360; droneFilter.Q.value = 1.5;
    droneFilter.connect(droneGain).connect(ambientBus);
    const droneDefs = [
      { type: 'sine', freq: 55, gain: 0.34 },
      { type: 'triangle', freq: 82.41, gain: 0.2, detune: 7 },
      { type: 'sine', freq: 110.2, gain: 0.11, detune: -5 }
    ];
    const droneOscs = [];
    droneDefs.forEach(d => {
      const o = ac.createOscillator(); o.type = d.type; o.frequency.value = d.freq; o.detune.value = d.detune || 0;
      const g = ac.createGain(); g.gain.value = d.gain;
      o.connect(g).connect(droneFilter);
      o.start(t); droneOscs.push(o);
    });
    const droneLfo = ac.createOscillator(); droneLfo.frequency.value = 0.055;
    const droneLfoGain = ac.createGain(); droneLfoGain.gain.value = 0.022;
    droneLfo.connect(droneLfoGain).connect(droneGain.gain);
    droneLfo.start(t);

    // —— 区域长音：随所在区域微微改变音高 ——
    const zoneOsc = ac.createOscillator(); zoneOsc.type = 'triangle'; zoneOsc.frequency.value = 146.8;
    const zoneGain = ac.createGain(); zoneGain.gain.value = 0.016;
    const zoneFilter = ac.createBiquadFilter(); zoneFilter.type = 'lowpass'; zoneFilter.frequency.value = 700;
    zoneOsc.connect(zoneFilter).connect(zoneGain).connect(ambientBus);
    zoneOsc.start(t);

    // —— 高频“耳鸣”细线 ——
    const high = ac.createOscillator(); high.type = 'sine'; high.frequency.value = 1860;
    const highGain = ac.createGain(); highGain.gain.value = 0.0016;
    const highLfo = ac.createOscillator(); highLfo.frequency.value = 0.13;
    const highLfoGain = ac.createGain(); highLfoGain.gain.value = 0.0012;
    highLfo.connect(highLfoGain).connect(highGain.gain);
    high.connect(highGain).connect(ambientBus);
    high.start(t); highLfo.start(t);

    // —— 紧张层：不协和小二度，追赶时淡入 ——
    const tenseGain = ac.createGain(); tenseGain.gain.value = 0;
    const tenseFilter = ac.createBiquadFilter(); tenseFilter.type = 'lowpass'; tenseFilter.frequency.value = 520;
    tenseFilter.connect(tenseGain).connect(ambientBus);
    [146.83, 155.56, 233.08].forEach((f, i) => {
      const o = ac.createOscillator(); o.type = i === 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      const g = ac.createGain(); g.gain.value = i === 2 ? 0.08 : 0.17;
      o.connect(g).connect(tenseFilter); o.start(t);
    });

    layers = { windFilter, windGain, droneGain, droneFilter, droneOscs, zoneOsc, zoneFilter, highGain, tenseGain, tenseFilter };
    applyZone(true);
  }

  function setTension(on) {
    on = !!on;
    if (tension === on) return;
    tension = on;
    if (!ac || !layers) return;
    const t = ac.currentTime;
    layers.tenseGain.gain.cancelScheduledValues(t);
    layers.tenseGain.gain.setTargetAtTime(on ? 0.22 : 0, t, on ? 0.25 : 0.7);
    layers.windGain.gain.setTargetAtTime(on ? 0.09 : 0.055, t, 0.4);
    layers.highGain.gain.setTargetAtTime(on ? 0.004 : 0.0016, t, 0.4);
  }

  const ZONE_FREQS = { home: 146.83, street: 164.81, school: 130.81, park: 174.61, factory: 98.0, inside: 138.59 };

  function setZone(id) {
    zone = ZONE_FREQS[id] ? id : 'inside';
    if (layers) applyZone(false);
  }

  function applyZone(immediate) {
    if (!ac || !layers) return;
    const f = ZONE_FREQS[zone] || ZONE_FREQS.inside;
    const t = ac.currentTime;
    layers.zoneOsc.frequency.cancelScheduledValues(t);
    layers.zoneOsc.frequency.setTargetAtTime(f, t, immediate ? 0.01 : 0.9);
    const bright = zone === 'park' ? 1100 : zone === 'factory' ? 430 : 760;
    layers.zoneFilter.frequency.setTargetAtTime(bright, t, immediate ? 0.01 : 0.9);
  }

  // —— 基础音色工具 ——
  function tone(freq, type, dur, vol, slideTo, delay, bus) {
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.08), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(bus || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.04);
  }

  function noiseBurst(dur, freq, q, vol, type, delay, slideTo) {
    if (!ac || !noiseBuffer) return;
    const t0 = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuffer;
    const filt = ac.createBiquadFilter(); filt.type = type || 'bandpass'; filt.frequency.setValueAtTime(freq, t0); filt.Q.value = q || 1;
    if (slideTo) filt.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.05), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt).connect(g).connect(sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  // —— 音效接口 ——
  function step(crouch) {
    if (!ac) return;
    noiseBurst(0.06, 240 + Math.random() * 80, 1.2, crouch ? 0.018 : 0.05, 'lowpass');
    tone(72 + Math.random() * 10, 'sine', 0.055, crouch ? 0.012 : 0.03, 52);
  }

  function heartbeat(intensity) {
    if (!ac) return;
    const v = 0.11 * (intensity || 1);
    tone(68, 'sine', 0.15, v, 42);
    tone(62, 'sine', 0.12, v * 0.72, 38, 0.16);
  }

  function ui(kind) {
    if (!ac) return;
    switch (kind) {
      case 'click': tone(620, 'sine', 0.06, 0.035, 680); break;
      case 'open': tone(360, 'triangle', 0.1, 0.035, 480); tone(540, 'sine', 0.12, 0.03, 620, 0.05); break;
      case 'close': tone(440, 'triangle', 0.09, 0.03, 320); break;
      case 'pickup': tone(660, 'sine', 0.12, 0.06); tone(990, 'sine', 0.2, 0.05, null, 0.07); break;
      case 'chime': tone(523.25, 'sine', 0.5, 0.045); tone(783.99, 'sine', 0.6, 0.035, null, 0.1); break;
      case 'digits': tone(880, 'square', 0.035, 0.025); break;
      case 'fail': tone(190, 'sawtooth', 0.22, 0.045, 110); noiseBurst(0.12, 180, 0.8, 0.03, 'lowpass'); break;
      case 'good': tone(523.25, 'sine', 0.16, 0.05); tone(659.25, 'sine', 0.18, 0.05, null, 0.09); tone(783.99, 'sine', 0.3, 0.055, null, 0.18); break;
      case 'buy': tone(740, 'triangle', 0.09, 0.045); tone(988, 'triangle', 0.16, 0.045, null, 0.07); break;
      case 'power': tone(240, 'sawtooth', 0.08, 0.04, 520); noiseBurst(0.07, 1800, 2, 0.02, 'bandpass'); break;
      case 'off': tone(480, 'sawtooth', 0.08, 0.035, 150); break;
      case 'deny': tone(160, 'triangle', 0.12, 0.04, 120); break;
      default: break;
    }
  }

  function relic() {
    if (!ac) return;
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      tone(n, 'sine', 0.9, 0.055, null, i * 0.11);
      tone(n * 2, 'sine', 0.5, 0.018, null, i * 0.11);
    });
    noiseBurst(1.0, 5200, 0.8, 0.014, 'highpass', 0.05);
  }

  function stinger() {
    if (!ac) return;
    tone(185, 'sawtooth', 0.9, 0.055, 92);
    tone(196, 'sawtooth', 0.85, 0.045, 98);
    tone(277.2, 'triangle', 0.7, 0.04, 138, 0.04);
    noiseBurst(0.6, 900, 0.7, 0.06, 'bandpass', 0, 160);
    tone(1480, 'sine', 0.45, 0.028, null, 0.06);
  }

  function caught() {
    if (!ac) return;
    noiseBurst(0.9, 700, 0.6, 0.09, 'lowpass', 0, 90);
    tone(110, 'sawtooth', 1.1, 0.06, 42);
    tone(116.5, 'sawtooth', 1.1, 0.05, 45, 0.02);
  }

  function collapse() {
    if (!ac) return;
    tone(330, 'sine', 1.4, 0.05, 55);
    tone(220, 'triangle', 1.6, 0.04, 48, 0.12);
    noiseBurst(1.2, 420, 0.5, 0.045, 'lowpass', 0.1, 80);
  }

  function carouselTick(n) {
    if (!ac) return;
    const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99];
    tone(scale[n % 8], 'sine', 0.16, 0.035);
    tone(scale[n % 8] * 2, 'sine', 0.1, 0.012);
  }

  function ending(id) {
    if (!ac) return;
    const seq = id === 'truth' ? [261.63, 329.63, 392, 523.25, 659.25, 783.99] : id === 'stay' ? [220, 261.63, 329.63, 293.66, 220] : [329.63, 392, 493.88, 523.25];
    seq.forEach((n, i) => tone(n, 'sine', 1.3, 0.05, null, i * 0.22));
  }

  // —— 角色语音降级音色：浏览器没有中文 TTS 时，用一串带音高变化的短音模拟每个角色的“嗓音” ——
  let _blipIdx = 0;
  function blip(prof) {
    if (!ac || !prof) return;
    const base = prof.base || 220, len = prof.len || .06;
    const pat = Array.isArray(prof.pattern) && prof.pattern.length ? prof.pattern : [0, 2, -1, 3];
    const step = pat[(_blipIdx++) % pat.length];
    const f = base * Math.pow(2, step / 12);
    tone(f, prof.wave || 'triangle', len, 0.028);
    if (prof.wave === 'square' || prof.wave === 'sawtooth') tone(f * 0.5, 'sine', len * 0.8, 0.012);
  }

  function levelUp() {
    if (!ac) return;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      tone(n, 'triangle', 0.42, 0.055, null, i * 0.085);
      tone(n * 2, 'sine', 0.3, 0.018, null, i * 0.085 + 0.02);
    });
    noiseBurst(0.7, 5200, 0.8, 0.012, 'highpass', 0.02);
  }

  function cin(id) {
    if (!ac) return;
    switch (id) {
      case 'tv': tone(98, 'sawtooth', 1.2, 0.04, 60); noiseBurst(1.1, 2400, 0.7, 0.028, 'bandpass', 0, 900); break;
      case 'glass': tone(1760, 'sine', 0.16, 0.05, 880); noiseBurst(0.34, 5200, 3, 0.045, 'highpass', 0.02, 2400); tone(1180, 'triangle', 0.9, 0.035, 520, 0.05); break;
      case 'mirror': tone(440, 'sine', 0.8, 0.03, 392); tone(466.16, 'sine', 0.8, 0.028, 415, 0.1); noiseBurst(1.2, 6000, 2, 0.016, 'highpass', 0.2); break;
      case 'stab': noiseBurst(0.16, 900, 0.8, 0.09, 'bandpass'); tone(140, 'sawtooth', 0.22, 0.055, 70); break;
      case 'reunion': [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => tone(n, 'sine', 1.4, 0.045, null, i * 0.16)); break;
      case 'heart': tone(64, 'sine', 0.16, 0.1, 40); tone(60, 'sine', 0.14, 0.075, 38, 0.2); break;
      default: tone(180, 'triangle', 0.7, 0.03, 120); break;
    }
  }

  window.GameAudio = {
    resume, startAmbient, setTension, setZone, step, heartbeat, ui, relic, stinger, caught, collapse, carouselTick, ending, blip, levelUp, cin,
    setVolume, setMuted, toggleMuted,
    getState() { return { volume, muted, ready: !!ac, state: ac ? ac.state : 'none', tension, started }; }
  };
})();
