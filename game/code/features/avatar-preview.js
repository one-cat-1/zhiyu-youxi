/* ============================================================
   GameAvatarPreview · 玩家形象 3D 动作试衣镜
   在「玩家形象 → 动作预览」模态框中用独立的小型 Three.js 舞台展示所选形象：
   - 带动画 GLB（manifest ready）→ GLTFLoader + AnimationMixer，可切换 Idle / Walk / Run / Jump / CrouchIdle / CrouchWalk
   - 尚未接入 GLB 的形象 → 游戏内置初始人物低模（makePerson）+ 简单的程序化姿态
   ============================================================ */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/avatar-preview') : function () {};

  let renderer = null, scene = null, camera = null, canvasEl = null, clock = null;
  let mixer = null, clips = [], actions = {}, currentAction = null, activeName = '';
  let current = null, mode = 'none', avatarId = null, raf = 0, generation = 0, builtinT = 0, onResize = null;
  const CLIP_LABELS = { Idle: '待机', Walk: '行走', Run: '奔跑', Jump: '跳跃', CrouchIdle: '蹲下', CrouchWalk: '蹲行' };
  const isOneShot = name => name === 'Jump' || name === 'Greet' || name === 'Twirl';

  function publish(extra) {
    const base = { mode: mode, avatarId: avatarId, frames: (window.__AVATAR_PREVIEW__ && window.__AVATAR_PREVIEW__.frames) || 0, clips: clips.map(c => c.name), current: activeName, hasModel: !!current };
    window.__AVATAR_PREVIEW__ = Object.assign(base, extra || {});
    window.__AVATAR_PREVIEW__.frames = base.frames;
  }
  function bumpFrames() { if (window.__AVATAR_PREVIEW__) window.__AVATAR_PREVIEW__.frames = (window.__AVATAR_PREVIEW__.frames || 0) + 1; }
  function highlight(name) {
    try { document.querySelectorAll('[data-action="avatar-preview-action"]').forEach(b => b.classList.toggle('active', b.dataset.clip === name)); } catch (e) { __wdbg(e); }
  }
  function stop() {
    generation++;
    if (raf) { try { cancelAnimationFrame(raf); } catch (e) { __wdbg(e); } }
    raf = 0;
    if (onResize) { try { window.removeEventListener('resize', onResize); } catch (e) { __wdbg(e); } onResize = null; }
    if (mixer) { try { mixer.stopAllAction(); } catch (e) { __wdbg(e); } }
    mixer = null; clips = []; actions = {}; currentAction = null; activeName = ''; current = null; mode = 'none';
    if (renderer) { try { renderer.dispose(); } catch (e) { __wdbg(e); } }
    renderer = null; scene = null; camera = null; canvasEl = null; clock = null; avatarId = null;
    window.__AVATAR_PREVIEW__ = { mode: 'closed', frames: 0, clips: [], current: '', avatarId: null };
  }
  function resize() {
    if (!renderer || !canvasEl) return;
    const w = canvasEl.clientWidth || 420, h = canvasEl.clientHeight || 520;
    renderer.setSize(w, h, false);
    if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }
  function buildScene(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(0x08141d, 1);
    if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
    camera.position.set(0.42, 1.22, 3.35); camera.lookAt(0, 0.86, 0);
    scene.add(new THREE.HemisphereLight(0xd6e8ff, 0x2a2230, 1.08));
    const key = new THREE.DirectionalLight(0xfff0d8, 1.12); key.position.set(1.8, 3.2, 2.8); scene.add(key);
    const fill = new THREE.DirectionalLight(0x8fc8ff, 0.52); fill.position.set(-2.2, 1.6, -1.6); scene.add(fill);
    const rim = new THREE.PointLight(0x7fd0c0, 0.9, 7, 2); rim.position.set(-1.4, 1.9, -1.0); scene.add(rim);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ color: 0x12323a, transparent: true, opacity: 0.62, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.004; scene.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.60, 0.625, 48), new THREE.MeshBasicMaterial({ color: 0x7fd0c0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.008; scene.add(ring);
    clock = new THREE.Clock();
    resize();
    onResize = () => resize(); window.addEventListener('resize', onResize);
  }
  function makeFallback() {
    mode = 'builtin'; clips = []; mixer = null; currentAction = null; activeName = 'Idle';
    let g = null;
    try { if (window.Game3DKit && window.Game3DKit.makePerson) g = window.Game3DKit.makePerson('player_' + avatarId); } catch (e) { g = null; }
    if (g) { g.position.set(0, 0, 0); scene.add(g); current = g; }
    publish({ fallback: true });
    highlight('Idle');
  }
  function mount(canvas, id) {
    stop();
    if (!canvas || !window.THREE) return;
    avatarId = id; const myGen = ++generation;
    canvasEl = canvas;
    try { buildScene(canvas); } catch (e) { console.warn('动作预览 WebGL 初始化失败', e); publish({ error: String(e && e.message || e) }); return; }
    mode = 'loading'; publish({});
    const def = (window.GameData && window.GameData.AVATARS || []).find(a => a.id === id);
    const ready = !!(window.AVATAR_MODELS && window.AVATAR_MODELS[id] && window.AVATAR_MODELS[id].ready);
    if (ready && def && THREE.GLTFLoader) {
      try {
        const onGltf = gltf => {
          if (myGen !== generation || !renderer) return;
          try {
            const root = gltf.scene || gltf.scenes[0];
            const box = new THREE.Box3().setFromObject(root); const size = box.getSize(new THREE.Vector3());
            if (size.y < 1.3 || size.y > 1.9) root.scale.setScalar(1.58 / Math.max(0.001, size.y));
            const nb = new THREE.Box3().setFromObject(root); const ctr = nb.getCenter(new THREE.Vector3()); root.position.x -= ctr.x; root.position.z -= ctr.z; root.position.y -= nb.min.y;
            scene.add(root); current = root; mode = 'glb'; clips = gltf.animations || [];
            mixer = new THREE.AnimationMixer(root); actions = {};
            clips.forEach(cl => { const a = mixer.clipAction(cl); actions[cl.name] = a; });
            if (mixer && mixer.addEventListener) mixer.addEventListener('finished', ev => { if (isOneShot(activeName)) { if (play('Idle')) highlight('Idle'); } });
            publish({ ready: true, animationNames: clips.map(c => c.name + ':' + c.duration.toFixed(2)) });
            // 没有骨骼动画片段的静态 GLB（例如用户新增的星辉少年）：保留真实网格，用程序化姿态预览六组动作示意
            if (!play('Idle')) { mode = 'builtin'; activeName = 'Idle'; builtinT = 0; publish({ ready: true, staticModel: true, procedural: true, animationNames: [] }); highlight('Idle'); }
          } catch (e) { console.warn('动作预览加载模型失败', e); makeFallback(); }
        };
        const onErr = err => { if (myGen === generation && renderer) { console.warn('动作预览 GLB 加载失败，回退内置模型', err); makeFallback(); } };
        // 与游戏内共用加载器：http 下直接加载 .glb；file:// 下自动改用 .embedded.js（避开本地 XHR 的 CORS 限制）
        if (window.Game3D && window.Game3D.loadAvatarGltf) window.Game3D.loadAvatarGltf(avatarId, onGltf, onErr);
        else new THREE.GLTFLoader().load(encodeURI(def.model), onGltf, undefined, onErr);
      } catch (e) { makeFallback(); }
    } else { makeFallback(); }
    animate();
  }
  function play(name) {
    if (mode === 'glb' && mixer) {
      const clip = clips.find(c => c.name === name); if (!clip) return false;
      const next = actions[name]; if (!next) return false;
      if (currentAction && currentAction !== next) currentAction.fadeOut(0.16);
      next.reset(); next.enabled = true; next.setEffectiveTimeScale(1); next.setEffectiveWeight(1);
      const once = isOneShot(name);
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); next.clampWhenFinished = once;
      next.fadeIn(0.14).play(); currentAction = next; activeName = name; if (window.__AVATAR_PREVIEW__) window.__AVATAR_PREVIEW__.current = name;
      return true;
    }
    if (mode === 'builtin' && current) { activeName = name; builtinT = 0; if (window.__AVATAR_PREVIEW__) window.__AVATAR_PREVIEW__.current = name; return true; }
    return false;
  }
  function animateBuiltin(dt) {
    if (!current) return; builtinT += dt;
    current.rotation.set(0, 0, 0); current.position.set(0, 0, 0);
    current.scale.set(1, 1, 1);
    if (activeName === 'Jump') {
      if (builtinT > 1.07) { activeName = 'Idle'; builtinT = 0; if (window.__AVATAR_PREVIEW__) window.__AVATAR_PREVIEW__.current = 'Idle'; highlight('Idle'); }
      else { const p = Math.min(1, builtinT / 1.07); const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, p / 0.88))); current.position.y = hop * 0.34; current.rotation.x = -0.06 * (1 - hop); current.rotation.z = Math.sin(p * Math.PI * 2) * 0.04; current.scale.set(1 - 0.04 * (1 - hop), 1 + 0.02 * (1 - hop), 1 - 0.04 * (1 - hop)); return; }
    }
    if (activeName === 'CrouchIdle') { current.position.y = -0.20; current.rotation.x = 0.06; current.rotation.z = Math.sin(builtinT * 1.6) * 0.03; current.rotation.y = Math.sin(builtinT * 0.7) * 0.10; }
    else if (activeName === 'CrouchWalk') { const sp = 6.2; current.position.y = -0.20 + Math.abs(Math.sin(builtinT * sp)) * 0.018; current.rotation.x = 0.06; current.rotation.z = Math.sin(builtinT * sp) * 0.05; current.rotation.y = Math.sin(builtinT * 0.8) * 0.22; }
    else if (activeName === 'Walk' || activeName === 'Run') { const sp = activeName === 'Run' ? 12 : 6.5; current.position.y = Math.abs(Math.sin(builtinT * sp)) * (activeName === 'Run' ? 0.04 : 0.025); current.rotation.z = Math.sin(builtinT * sp) * 0.05; current.rotation.y = Math.sin(builtinT * 0.8) * 0.22; }
    else { current.rotation.y = Math.sin(builtinT * 0.8) * 0.24; current.position.y = Math.sin(builtinT * 1.8) * 0.006; }
  }
  function animate() {
    if (!renderer) return;
    raf = requestAnimationFrame(animate);
    try {
      const dt = Math.min(0.05, clock ? clock.getDelta() : 0.016);
      if (mode === 'glb' && mixer) mixer.update(dt);
      else if (mode === 'builtin') animateBuiltin(dt);
      renderer.render(scene, camera); bumpFrames();
    } catch (e) { /* 保持预览循环，不把异常抛给主游戏 */ }
  }
  window.GameAvatarPreview = { mount: mount, play: play, stop: stop, resize: resize, labels: CLIP_LABELS, getState() { return window.__AVATAR_PREVIEW__ ? Object.assign({}, window.__AVATAR_PREVIEW__) : { mode: 'none' }; } };
})();
