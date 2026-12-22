/* ============================================================
   完美人生：一号公寓 — 双人联机模块（零依赖 WebSocket 客户端）
   功能：房间（2 人）/ 状态同步与共享进度 / 局内聊天 / 位置共享 /
         求援（实时画面共享 + 队友建议，最终选择权仍归本人）/
         面对面物品交换 / 双人看电视仪式与连坐 / 队友状态展示。
   服务器：server.py（Python 3 标准库，http://<host>:8787/）
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：765 行 · 分区 0 · 小节 14 · 函数 68
   ── 小节 ──────────────────────────────────────────────────────
   DOM 86 · 初始化 106 · 连接 / 房间 134 · 附近设备自动发现（局域网上所有运行 server.py 的电脑） 167 · 进入游戏 309 · 消息处理 341 · 聊天 470 · 位置共享 492
   求援 + 画面共享 501 · 物品交换 538 · 弹窗（求援 / 交换请求 / 看电视邀请 / 等待） 614 · 面板渲染 643 · 事件 657 · 给游戏主逻辑的钩子 725
   ── 函数 ──────────────────────────────────────────────────────
   toast 48 · online 49 · send 50 · wsUrl 51 · discoveryEndpoint 61 · avatarName 67 · zoneOf 68 · peerZone 74
   distToPeer 79 · fmtDist 84 · ensureRoot 87 · isTyping 104 · init 107 · onGlobalKey 123 · connect 135
   clearPeerRuntime 151 · stopTimers 155 · leaveRoom 156 · stopNearbyPolling 168 · startNearbyPolling 169
   nearbyHTML 206 · updateNearbyDom 236 · publishNearby 237 · unpublishNearby 243 · matchDevice 247 · openLobby 266
   closeLobby 274 · renderLobby 280 · isOnlineNow 307 · enterSession 310 · sendStateTick 325 · handle 342
   addChat 471 · toggleChat 472 · sendChat 477 · renderChat 482 · shareLocation 493 · requestHelp 502
   startSharing 513 · stopSharing 536 · tradable 539 · itemName 540 · offerSummary 541 · normalizeOffer 542
   requestTrade 543 · updateTradeQty 551 · tradeSendRequest 559 · tradeOpenFromIncoming 567 · tradeToggleLock 572
   maybeCommitTrade 579 · applyLocalTrade 589 · tradeCancel 596 · renderTrade 599 · renderPopups 615
   renderHelpViewer 635 · renderDock 644 · onClick 658 · el_advice_mark 717 · onInput 718 · inviteTvRitual 726
   notifyTvViolation 736 · notifyChainDeath 737 · notifyDeath 738 · onLocalTvComplete 739 · notifyChoiceMade 740
   setAvatar 744 · playEmote 745 · window.GameMP 757
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/multiplayer') : function () {};

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const api = () => window.__WMRS__ || null;
  const D = () => window.GameData || {};

  const M = {
    ws: null, room: null, me: null, slot: 0, players: [], peerProfile: {}, peerState: null, peerLoc: null, myLoc: null,
    chat: [], unread: 0, chatOpen: false, inGame: false, lobbyOpen: false, connecting: false, lobbyError: '', profile: { name: '', avatar: 'nv1' },
    incomingHelp: null, help: null, helpViewer: null, incomingTrade: null, trade: null,
    incomingTvInvite: null, tvOutgoing: null, tvTimer: null, tickTimer: null, sharing: null, seq: 0, lastDockT: 0, locTimer: null, advice: null,
    // 附近设备自动发现 / 一键匹配
    nearby: [], nearbyError: '', nearbyScanning: false, nearbyLoaded: false, lastScan: 0, lobbyTimer: null, currentWsUrl: null,
    published: false, publishing: false, publishId: null, matching: false, matchTimer: null
  };

  function toast(text, kind, sub) { try { if (api() && api().showToast) api().showToast(text, kind || 'teal', sub || ''); } catch (e) { __wdbg(e); } }
  function online() { return !!(M.ws && M.ws.readyState === 1 && M.room && M.me); }
  function send(obj) { if (M.ws && M.ws.readyState === 1) { try { M.ws.send(JSON.stringify(obj)); return true; } catch (e) { __wdbg(e); } } return false; }
  function wsUrl(target) {
    if (target && target.host) {
      const scheme = (location.protocol === 'https:' && target.secure) ? 'wss://' : 'ws://';
      return scheme + target.host + ':' + target.port + '/ws';
    }
    try {
      if (location.protocol === 'http:' || location.protocol === 'https:') return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    } catch (e) { __wdbg(e); }
    return 'ws://127.0.0.1:8787/ws';
  }
  function discoveryEndpoint() {
    try {
      if (location.protocol === 'http:' || location.protocol === 'https:') return location.origin + '/api/discover';
    } catch (e) { __wdbg(e); }
    return 'http://127.0.0.1:8787/api/discover';
  }
  function avatarName(id) { try { const a = (D().AVATARS || []).find(x => x.id === id); return a ? a.name : (id || '未选形象'); } catch (e) { return id || '未选形象'; } }
  function zoneOf(map, floor, x, y) {
    try {
      if (map === 'apartment') { const f = GameData.floorAtY(y); const m = GameData.FLOOR_META[f]; const left = x < 640; return f + 'F · ' + (m ? (left ? m.left : m.right) : ''); }
      return '表世界 · 新沪老城区';
    } catch (e) { return map || '未知'; }
  }
  function peerZone() {
    const p = M.peerState; if (!p) return '';
    if (p.map === 'apartment') { const f = p.floor || 1; const m = GameData.FLOOR_META[f]; return f + 'F · ' + (m ? m.name : ''); }
    return '表世界 · 老城区北街';
  }
  function distToPeer() {
    const a = api(), p = M.peerState; if (!a || !p) return null;
    if (a.state.map !== p.map) return null;
    return Math.hypot(a.state.player.x - p.x, a.state.player.y - p.y);
  }
  function fmtDist(px, map) { return px == null ? '不同世界' : (px * (map === 'apartment' ? 0.025 : 0.04)).toFixed(1) + ' m'; }

  // ---------- DOM ----------
  function ensureRoot() {
    let root = $('mpLayer'); if (!root) { root = document.createElement('div'); root.id = 'mpLayer'; root.className = 'mp-layer'; const stage = $('stage') || document.body; stage.appendChild(root); }
    if (!root.dataset.built) {
      root.innerHTML = '<div id="mpDock" class="mp-dock hidden"></div><div id="mpChat" class="mp-chat hidden"></div><div id="mpPopups" class="mp-popups"></div><div id="mpLobby" class="mp-overlay hidden"></div><div id="mpHelp" class="mp-helper hidden"></div><div id="mpTrade" class="mp-trade-panel hidden"></div><div id="mpToast2" class="mp-mini-toast"></div>';
      root.dataset.built = '1';
      root.addEventListener('click', onClick);
      root.addEventListener('input', onInput);
      root.addEventListener('change', onInput);
      root.addEventListener('keydown', e => {
        if (e.target && e.target.id === 'mpChatInput') {
          if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
          else if (e.key === 'Escape') { e.preventDefault(); toggleChat(false); }
        }
      });
    }
    return root;
  }
  function isTyping() { const el = document.activeElement; return !!(el && el.offsetParent !== null && el.closest && el.closest('#mpLayer') && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')); }

  // ---------- 初始化 ----------
  function init() {
    ensureRoot();
    try {
      M.profile.name = localStorage.getItem('wmrs_mp_name') || ('玩家' + Math.floor(100 + Math.random() * 900));
      M.profile.avatar = localStorage.getItem('wmrs_mp_avatar') || (window.__WMRS__ && __WMRS__.getAvatar && __WMRS__.getAvatar()) || 'nv1';
    } catch (e) { M.profile.name = '玩家'; M.profile.avatar = 'nv1'; }
    window.addEventListener('keydown', onGlobalKey, true);
    window.addEventListener('beforeunload', () => { try { if (M.ws) M.ws.close(); } catch (e) { __wdbg(e); } });
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('[data-mp-action]') : null; if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const act = b.dataset.mpAction;
      if (act === 'help') requestHelp();
    }, true);
    renderDock();
  }
  function onGlobalKey(e) {
    if (isTyping()) {
      // 聊天输入时不触发游戏的移动/交互/选择键；Enter/Esc 由输入框自身处理
      if (e.code !== 'Enter' && e.code !== 'Escape') { e.stopImmediatePropagation(); }
      return;
    }
    const a = api(); if (!a || !M.inGame || !online()) return;
    if (e.code === 'KeyU' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); toggleChat(); }
    else if (e.code === 'KeyL' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); shareLocation(); }
  }

  // ---------- 连接 / 房间 ----------
  function connect(then, target) {
    const want = wsUrl(target);
    if (M.ws && M.ws.readyState === 1 && M.currentWsUrl === want) { then && then(); return; }
    if (M.connecting) return;
    M.connecting = true; M.lobbyError = '';
    try { if (M.ws) { M.ws.onclose = null; M.ws.onerror = null; M.ws.close(); } } catch (e) { __wdbg(e); }
    M.ws = null; M.currentWsUrl = want;
    let ws;
    try { ws = new WebSocket(want); } catch (e) { M.connecting = false; M.lobbyError = '无法连接联机服务器。请先运行 开始联机.bat（或 python server.py），然后刷新页面。'; renderLobby(); return; }
    M.ws = ws;
    const openTimer = setTimeout(() => { if (M.ws === ws && ws.readyState !== 1) { M.connecting = false; M.lobbyError = '连接联机服务器超时：请确认对方电脑仍在等待匹配、并在同一个局域网。'; try { ws.close(); } catch (e) { __wdbg(e); } M.matching = false; renderLobby(); } }, 4500);
    ws.onopen = () => { if (M.ws !== ws) return; clearTimeout(openTimer); M.connecting = false; M.lobbyError = ''; then && then(); };
    ws.onerror = () => { if (M.ws !== ws) return; clearTimeout(openTimer); M.connecting = false; if (!M.room) { M.lobbyError = '无法连接对方电脑。请确认对方仍在等待匹配、并关闭了防火墙拦截。'; M.matching = false; M.publishing = false; renderLobby(); } };
    ws.onclose = () => { clearTimeout(openTimer); if (M.ws !== ws) return; const wasInGame = M.inGame; M.connecting = false; M.inGame = false; M.room = null; M.me = null; M.published = false; M.publishing = false; M.publishId = null; M.matching = false; M.currentWsUrl = null; M.peerState = null; M.players = []; clearPeerRuntime(); stopSharing(); stopTimers(); if (wasInGame) toast('与联机服务器断开', 'red', '已切换回单人继续当前存档。'); renderDock(); renderLobby(); };
    ws.onmessage = ev => { let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; } handle(msg); };
  }
  function clearPeerRuntime() {
    const a = api(); if (!a) return;
    try { a.runtime.coopPeer = null; a.runtime.peers = []; } catch (e) { __wdbg(e); }
  }
  function stopTimers() { if (M.tickTimer) { clearInterval(M.tickTimer); M.tickTimer = null; } if (M.tvTimer) { clearTimeout(M.tvTimer); M.tvTimer = null; } if (M.locTimer) { clearInterval(M.locTimer); M.locTimer = null; } }
  function leaveRoom() {
    stopSharing(); stopTimers(); stopNearbyPolling();
    if (M.matchTimer) { clearTimeout(M.matchTimer); M.matchTimer = null; }
    M.published = false; M.publishing = false; M.publishId = null; M.matching = false;
    M.inGame = false; M.room = null; M.me = null; M.players = []; M.peerState = null; M.peerProfile = {}; M.chat = []; M.incomingHelp = null; M.help = null; M.helpViewer = null; M.incomingTrade = null; M.trade = null; M.incomingTvInvite = null; M.tvOutgoing = null; M.peerLoc = null; M.myLoc = null;
    clearPeerRuntime();
    try { if (M.ws) { M.ws.onclose = null; M.ws.close(); } } catch (e) { __wdbg(e); }
    M.ws = null; M.currentWsUrl = null; renderDock(); renderLobby(); renderPopups(); renderHelpViewer(); renderTrade();
    if (M.lobbyOpen) { scanNearby(); startNearbyPolling(); }
  }

  // ---------- 附近设备自动发现（局域网上所有运行 server.py 的电脑） ----------
  function stopNearbyPolling() { if (M.lobbyTimer) { clearInterval(M.lobbyTimer); M.lobbyTimer = null; } }
  function startNearbyPolling() {
    stopNearbyPolling();
    if (!M.lobbyOpen || M.inGame || M.room) return;
    M.lobbyTimer = setInterval(() => {
      if (!M.lobbyOpen || M.inGame || M.room) { stopNearbyPolling(); return; }
      scanNearby(false);
    }, 3200);
  }
  async function scanNearby(manual) {
    if (M.nearbyScanning) return;
    M.nearbyScanning = true; if (manual) M.nearbyError = '';
    if (M.lobbyOpen) updateNearbyDom();
    let timer = null;
    try {
      let signal;
      if (typeof AbortController !== 'undefined') { const ctrl = new AbortController(); signal = ctrl.signal; timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { __wdbg(e); } }, 3600); }
      const res = await fetch(discoveryEndpoint(), { cache: 'no-store', signal: signal });
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || !data.ok || !Array.isArray(data.devices)) throw new Error('bad discovery payload');
      M.nearby = data.devices.slice().sort((a, b) => {
        const ah = a.hosts && a.hosts.length ? 1 : 0, bh = b.hosts && b.hosts.length ? 1 : 0;
        if (ah !== bh) return bh - ah;
        const ar = a.rooms && a.rooms.length ? 1 : 0, br = b.rooms && b.rooms.length ? 1 : 0;
        if (ar !== br) return br - ar;
        return (a.self ? 1 : 0) - (b.self ? 1 : 0);
      });
      M.nearbyLoaded = true; M.nearbyError = ''; M.lastScan = Date.now();
    } catch (e) {
      if (timer) clearTimeout(timer);
      M.nearbyError = '未找到本机的联机服务。请确认已运行 开始联机.bat（或 python server.py），并通过 http://127.0.0.1:8787/ 或局域网地址打开游戏。';
      if (manual) M.nearby = [];
    }
    M.nearbyScanning = false;
    if (M.lobbyOpen && !M.inGame && !M.room) updateNearbyDom();
  }
  function nearbyHTML() {
    const devs = M.nearby || [];
    let status = '';
    if (M.nearbyScanning && !M.nearbyLoaded) status = '<div class="mp-nearby-status scanning">📡 正在搜索附近的设备…</div>';
    else if (M.nearbyError) status = '<div class="mp-nearby-status err">⚠ ' + esc(M.nearbyError) + '</div>';
    else if (!devs.length) status = '<div class="mp-nearby-status">附近没有搜索到其它设备。请确认其它电脑也运行了「开始联机.bat」并连接同一个局域网；同一台电脑双开时请用 InPrivate 窗口。</div>';
    else status = '<div class="mp-nearby-status">📡 附近发现 <b>' + devs.length + '</b> 台设备 · ' + (M.nearbyScanning ? '正在刷新…' : '最近搜索 ' + new Date(M.lastScan || Date.now()).toLocaleTimeString().slice(0, 8)) + '</div>';
    const rows = devs.map((d, i) => {
      const hosts = d.hosts || [], rooms = d.rooms || [];
      let detail = '', btn = '';
      const blockedSelf = !!(d.self && M.published);
      if (hosts.length) {
        const h = hosts[0];
        detail = '🟢 等待匹配 · ' + esc(h.name) + '（' + esc(avatarName(h.avatar)) + '）' + (hosts.length > 1 ? ' 等 ' + hosts.length + ' 人' : '');
        btn = blockedSelf ? '<span class="mp-device-self">（就是你）</span>' : '<button class="solid-btn small" data-mp="match-device" data-idx="' + i + '">⚡ 一键匹配</button>';
      } else if (rooms.length) {
        const r = rooms[0];
        detail = '🟢 房间等待加入 · ' + esc(r.hostName || '房主') + '（' + Number(r.players || 1) + '/2）';
        btn = blockedSelf ? '<span class="mp-device-self">（就是你）</span>' : '<button class="solid-btn small" data-mp="match-device" data-idx="' + i + '">⚡ 一键加入</button>';
      } else {
        detail = '⚪ 在线 · 暂无等待中的玩家';
        btn = '<button class="ghost-btn small" disabled>未开启匹配</button>';
      }
      return '<div class="mp-device-row ' + ((hosts.length || rooms.length) ? 'ready' : '') + '"><span class="mp-device-icon">🖥</span><div class="mp-device-info"><strong>' + esc(d.device || '附近设备') + '</strong><span>' + esc(d.host || '') + ':' + esc(d.port || '') + '</span><em>' + detail + '</em></div>' + btn + '</div>';
    }).join('');
    const pub = M.published
      ? '<div class="mp-publish-row on"><div><strong>📡 你正在被附近设备发现</strong><span>' + esc(M.profile.name) + ' · ' + esc(avatarName(M.profile.avatar)) + ' · 等待匹配中。附近电脑点「一键匹配」后，双方直接进入游戏。</span></div><button class="ghost-btn small" data-mp="unpublish">停止等待</button></div>'
      : '<div class="mp-publish-row"><div><strong>让附近设备找到我</strong><span>点右侧按钮发布你的电脑；同局域网其它电脑会自动发现这台设备，点「一键匹配」即可，不必输入 IP 或房间号。</span></div><button class="solid-btn small" data-mp="publish" ' + (M.publishing ? 'disabled' : '') + '>📡 让附近设备找到我</button></div>';
    return status + '<div class="mp-device-list">' + rows + '</div>' + pub;
  }
  function updateNearbyDom() { const el = $('mpNearbyBody'); if (el) el.innerHTML = nearbyHTML(); }
  function publishNearby() {
    if (M.inGame || M.published || M.publishing) return;
    M.publishing = true; M.lobbyError = ''; renderLobby();
    connect(() => { send({ type: 'publish', name: M.profile.name, avatar: M.profile.avatar }); }, null);
    setTimeout(() => { if (M.publishing && !M.published) { M.publishing = false; M.lobbyError = '发布附近匹配超时，请确认服务器正在运行后重试。'; renderLobby(); } }, 6000);
  }
  function unpublishNearby() {
    if (M.ws && M.ws.readyState === 1 && !M.room) { try { send({ type: 'unpublish' }); } catch (e) { __wdbg(e); } }
    if (!M.room) leaveRoom(); else { M.published = false; M.publishing = false; M.publishId = null; renderLobby(); }
  }
  function matchDevice(idx) {
    if (M.matching) return;
    const d = M.nearby[idx]; if (!d) return;
    const hosts = d.hosts || [], rooms = d.rooms || [];
    if (!hosts.length && !rooms.length) return;
    if (d.self && M.published) return;
    M.matching = true; M.lobbyError = ''; renderLobby();
    const target = { host: d.host, port: Number(d.port) || 8787 };
    const hostId = hosts.length ? hosts[0].id : '';
    const roomCode = rooms.length ? rooms[0].code : '';
    M.published = false; M.publishing = false; M.publishId = null;
    connect(() => {
      if (hostId) send({ type: 'quickJoin', name: M.profile.name, avatar: M.profile.avatar, targetId: hostId });
      else send({ type: 'join', room: roomCode, name: M.profile.name, avatar: M.profile.avatar });
    }, target);
    if (M.matchTimer) clearTimeout(M.matchTimer);
    M.matchTimer = setTimeout(() => { if (M.matching && !M.room) { M.matching = false; M.lobbyError = '附近设备没有回应。请确认对方大厅仍显示「你正在被附近设备发现」，然后重试。'; renderLobby(); } }, 6500);
  }

  function openLobby() {
    ensureRoot(); M.lobbyOpen = true; M.lobbyError = '';
    const l = $('mpLobby'); if (l) l.classList.remove('hidden');
    renderLobby();
    if (M.ws && !M.published && !M.room && M.ws.readyState !== 1) { M.ws = null; M.currentWsUrl = null; }
    scanNearby(false);
    if (!M.lobbyTimer) startNearbyPolling();
  }
  function closeLobby() {
    M.lobbyOpen = false; stopNearbyPolling(); const l = $('mpLobby'); if (l) l.classList.add('hidden');
    if (!M.inGame && !M.room) {
      if (M.ws) leaveRoom(); else { M.published = false; M.publishing = false; M.matching = false; }
    }
  }
  function renderLobby() {
    const root = $('mpLobby'); if (!root) return;
    if (!M.lobbyOpen) { root.classList.add('hidden'); return; }
    root.classList.remove('hidden');
    const avs = (D().AVATARS || []);
    const inRoom = !!(M.room && M.me);
    const avail = avs.map(a => `<button class="mp-avatar-card ${M.profile.avatar === a.id ? 'selected' : ''}" data-mp="pick-avatar" data-id="${a.id}"><img src="${encodeURI(a.ref)}" alt="${esc(a.name)}" draggable="false"><strong>${esc(a.name)}</strong><small>${esc(a.gender)} · ${esc(a.dir)}</small></button>`).join('');
    const players = M.players.map(p => `<div class="mp-player-row"><span class="mp-badge">${p.id === (M.me && M.me.id) ? '你' : '队友'}</span><strong>${esc(p.name)}</strong>${p.slot === 0 ? '<em>房主</em>' : ''}${p.id === (M.me && M.me.id) ? `<small>${esc((avs.find(a => a.id === M.profile.avatar) || {}).name || '')}</small>` : (M.peerProfile && M.peerProfile.avatar ? `<small>${esc((avs.find(a => a.id === M.peerProfile.avatar) || {}).name || '')}</small>` : '')}</div>`).join('');
    let body = '';
    if (!inRoom) {
      body = `<div class="mp-lobby-form"><label class="mp-field"><span>你的称呼</span><input id="mpNameInput" maxlength="12" value="${esc(M.profile.name)}" placeholder="输入昵称"></label>
        <div class="mp-avatar-grid">${avail}</div>
        <div class="mp-nearby-box"><div class="mp-nearby-head"><div><div class="mp-kicker">LAN DISCOVERY · 附近设备</div><h3>自动搜索同一局域网里运行本游戏的电脑</h3></div><button class="ghost-btn small" data-mp="rescan" ${M.nearbyScanning ? 'disabled' : ''}>${M.nearbyScanning ? '搜索中…' : '🔄 重新搜索'}</button></div><div id="mpNearbyBody">${nearbyHTML()}</div>
          <p class="mp-note">用法：电脑 A 点「让附近设备找到我」；电脑 B 等 1–3 秒就会在上方看到 A 的设备，点「⚡ 一键匹配」后双方直接进入双人游戏。每台电脑都要先运行 <b>开始联机.bat</b>（或 python server.py），并连接同一个 Wi-Fi / 路由器（不能开访客隔离）。</p></div>
        ${M.lobbyError ? `<div class="mp-error">⚠ ${esc(M.lobbyError)}</div>` : ''}
        <details class="mp-manual"><summary>通过 4 位房间号联机（手动方式）</summary><div class="mp-lobby-actions"><button class="solid-btn" data-mp="create">创建双人房间</button><span class="mp-join"><input id="mpRoomInput" maxlength="4" placeholder="4 位房间号" autocomplete="off"><button class="ghost-btn amber" data-mp="join">加入房间</button></span></div><p class="mp-note">同一台电脑测试也可以用这个方式：一个普通窗口点创建，一个 InPrivate 窗口输入房间号加入。通过房间号创建的房间也会出现在附近设备的「房间等待加入」里。</p></details></div>`;
    } else {
      const enough = M.players.length >= 2;
      body = `<div class="mp-room-box"><div class="mp-room-code">房间号 <b>${esc(M.room)}</b><button class="ghost-btn small" data-mp="copy-room">复制</button></div><p class="mp-note">把房间号和服务器地址告诉队友；对方打开同一页面 →「联机模式 · 双人」→ 输入房间号加入。若你创建房间后保持等待，附近运行本游戏的电脑也会在「附近设备」里看到这个房间并可一键加入。</p>
        <div class="mp-player-list">${players || ''}${enough ? '' : '<div class="mp-player-row waiting"><span class="mp-badge">…</span><strong>等待队友加入房间…</strong></div>'}</div>
        <div class="mp-lobby-actions">${M.slot === 0 ? `<button class="solid-btn" data-mp="start" ${enough ? '' : 'disabled'}>开始双人探索</button>` : `<span class="mp-waiting">等待房主开始…</span>`}<button class="ghost-btn danger" data-mp="leave-room">离开房间</button></div>
        ${M.lobbyError ? `<div class="mp-error">⚠ ${esc(M.lobbyError)}</div>` : ''}
        <p class="mp-note">建议两名玩家都选择好形象。进入游戏后：U 聊天、L 分享位置、右侧联机面板可求援 / 交换物品。</p></div>`;
    }
    root.innerHTML = `<div class="mp-lobby-card"><div class="mp-lobby-head"><div><div class="mp-kicker">CO-OP · 双人联机</div><h2>同一栋公寓，两个人一起活下来</h2></div><button class="modal-x" data-mp="close-lobby" aria-label="关闭">×</button></div><div class="mp-lobby-body">${body}</div></div>`;
  }

  function isOnlineNow() { return online(); }

  // ---------- 进入游戏 ----------
  function enterSession() {
    if (!online()) return;
    stopNearbyPolling(); M.matching = false; M.published = false; M.publishing = false; M.publishId = null;
    if (M.matchTimer) { clearTimeout(M.matchTimer); M.matchTimer = null; }
    M.inGame = true; closeLobby();
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { __wdbg(e); }
    try { localStorage.setItem('wmrs_mp_name', M.profile.name); localStorage.setItem('wmrs_mp_avatar', M.profile.avatar); } catch (e) { __wdbg(e); }
    try { if (api() && api().mpBeginGame) api().mpBeginGame({ name: M.profile.name, avatar: M.profile.avatar }); } catch (e) { toast('开始联机游戏失败：' + e.message, 'red', ''); }
    send({ type: 'profile', name: M.profile.name, avatar: M.profile.avatar });
    M.chat = [{ sys: true, text: '已进入双人探索。按 U 打开聊天、L 分享位置；右侧面板可求援 / 面对面交换物品。', t: Date.now() }];
    stopTimers();
    M.tickTimer = setInterval(sendStateTick, 160);
    M.locTimer = setInterval(() => { if (M.peerLoc && Date.now() - M.peerLoc.at > 45000) M.peerLoc = null; if (M.myLoc && Date.now() - M.myLoc.at > 45000) M.myLoc = null; renderDock(); }, 1000);
    sendStateTick(); renderDock(); renderChat(); toast('双人联机已开始', 'teal', '队友：' + (M.peerProfile.name || '等待同步…') + ' · 房间 ' + M.room);
  }
  function sendStateTick() {
    const a = api(); if (!a || !online() || !M.inGame) return;
    try {
      const s = a.state, rt = a.runtime;
      const payload = {
        name: M.profile.name, avatar: M.profile.avatar, map: s.map, x: Math.round(s.player.x * 10) / 10, y: Math.round(s.player.y * 10) / 10, yaw: Math.round((s.player.yaw || 0) * 100) / 100, moving: !!s.player.moving,
        running: !!(s.player.moving && a.ui && a.ui.keys && (a.ui.keys.ShiftLeft || a.ui.keys.ShiftRight) && !s.crouch),
        crouch: !!s.crouch,
        emote: (rt.myEmote && Date.now() < rt.myEmote.until) ? rt.myEmote.name : '', emoteSeq: rt.myEmoteSeq || 0,
        floor: s.map === 'apartment' ? GameData.floorAtY(s.player.y) : 0, sanity: Math.round(s.sanity), level: a.calcLevel(), flags: s.flags,
        tvSeated: !!rt.myTvSeated, ts: Date.now()
      };
      send({ type: 'state', payload: payload });
    } catch (e) { __wdbg(e); }
  }

  // ---------- 消息处理 ----------
  function handle(msg) {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case 'joined':
        M.room = msg.room; M.me = { id: msg.id, name: msg.name, slot: msg.slot }; M.slot = msg.slot; M.lobbyError = '';
        stopNearbyPolling(); M.published = false; M.publishing = false; M.publishId = null; M.matching = false;
        if (M.matchTimer) { clearTimeout(M.matchTimer); M.matchTimer = null; }
        send({ type: 'profile', name: M.profile.name, avatar: M.profile.avatar });
        renderLobby(); renderDock();
        break;
      case 'published':
        M.publishing = false; M.published = true; M.publishId = msg.id || null; M.lobbyError = '';
        renderLobby(); toast('已开启附近匹配', 'teal', '附近电脑会在「联机模式 · 双人」的附近设备列表里看到你；对方点「一键匹配」后双方直接进入游戏。');
        break;
      case 'unpublished':
        M.publishing = false; M.published = false; M.publishId = null; renderLobby();
        break;
      case 'quickMatched':
        // 双方（发布等待的主机 + 附近请求匹配的客人）已由服务器直接配进同一房间，立即一起进入游戏
        M.matching = false; M.publishing = false; M.published = false;
        if (M.matchTimer) { clearTimeout(M.matchTimer); M.matchTimer = null; }
        enterSession();
        toast('附近设备匹配成功', 'gold', '已通过局域网直接匹配 · 房间 ' + M.room + ' · 开始双人探索');
        break;
      case 'room':
        M.players = msg.players || [];
        if (M.me) { const mine = M.players.find(p => p.id === M.me.id); if (mine) { M.slot = mine.slot; M.me.name = mine.name; } }
        renderLobby(); renderDock();
        break;
      case 'profile':
        M.peerProfile = { name: msg.name || msg.fromName || '队友', avatar: msg.avatar || M.peerProfile.avatar || 'nv1' };
        renderLobby(); renderDock(); renderPopups();
        break;
      case 'error':
        M.lobbyError = msg.message || '联机出错'; M.matching = false; M.publishing = false;
        if (M.matchTimer) { clearTimeout(M.matchTimer); M.matchTimer = null; }
        renderLobby(); toast('联机提示', 'red', M.lobbyError);
        break;
      case 'start':
        // 房主发起的开始：客机进入游戏（使用自己的形象）
        M.inGame = true; enterSession();
        break;
      case 'state': {
        const p = msg.payload || {}; M.peerState = p; if (p.name) M.peerProfile.name = p.name; if (p.avatar) M.peerProfile.avatar = p.avatar;
        const a = api(); if (a) { try { a.runtime.coopPeer = { map: p.map, x: p.x, y: p.y, yaw: p.yaw, tvSeated: p.tvSeated !== false, name: p.name || M.peerProfile.name, avatar: p.avatar || M.peerProfile.avatar, emote: p.emote || '', emoteSeq: p.emoteSeq || 0, crouch: !!p.crouch }; a.runtime.peers = [{ id: msg.from || 'peer', name: p.name || M.peerProfile.name || '队友', avatar: p.avatar || M.peerProfile.avatar || 'nv1', map: p.map, x: p.x, y: p.y, yaw: p.yaw || 0, moving: !!p.moving, running: !!p.running, crouch: !!p.crouch, emote: p.emote || '', emoteSeq: p.emoteSeq || 0 }]; } catch (e) { __wdbg(e); } if (p.flags && a.mpMergePeerFlags) { try { a.mpMergePeerFlags(p.flags); } catch (e) { __wdbg(e); } } }
        if (Date.now() - M.lastDockT > 260) renderDock();
        break;
      }
      case 'chat':
        addChat({ peer: true, name: msg.fromName || M.peerProfile.name || '队友', text: msg.text || '', t: msg.serverTs || Date.now() });
        M.unread++; renderChat(); renderDock(); break;
      case 'loc': {
        const nowD = Date.now(); M.peerLoc = { map: msg.map, x: msg.x, y: msg.y, floor: msg.floor, zone: msg.zone || '未知位置', at: nowD, name: msg.fromName || M.peerProfile.name || '队友' };
        addChat({ sys: true, text: '📍 ' + (msg.fromName || '队友') + ' 分享了位置：' + (msg.zone || '') + '（' + fmtDist(distToPeer(), msg.map) + '）', t: nowD });
        toast('队友分享了位置', 'teal', (msg.fromName || '队友') + '：' + (msg.zone || '') + ' · ' + fmtDist(distToPeer(), msg.map)); renderChat(); renderPopups(); renderDock(); break;
      }
      case 'helpRequest': M.incomingHelp = msg; renderPopups(); break;
      case 'helpResponse':
        if (M.help && M.help.requestId === msg.requestId) {
          if (msg.accept) { M.help.accepted = true; startSharing(); toast('队友接受了求援', 'teal', '你的画面正在实时共享给队友；对方只能给建议，最终选择权仍然只属于你。'); addChat({ sys: true, text: '🤝 ' + (msg.fromName || '队友') + ' 接受了你的求援，正在共享你的画面（对方仅可建议）。', t: Date.now() }); renderChat(); }
          else { M.help = null; toast('队友婉拒了求援', 'amber', '你仍然可以自己做出选择。'); addChat({ sys: true, text: '队友婉拒了这次求援。', t: Date.now() }); renderChat(); }
        }
        break;
      case 'screen':
        if (M.helpViewer && M.helpViewer.requestId === msg.requestId && msg.img) { M.helpViewer.img = msg.img; const im = $('mpHelpImg'); if (im) { im.style.display = 'block'; im.src = msg.img; } const ts = $('mpHelpTime'); if (ts) ts.textContent = '实时画面 · ' + new Date().toLocaleTimeString(); }
        break;
      case 'advice':
        if (M.help && M.help.requestId === msg.requestId) { const a = api(); if (a && a.mpAdvice) a.mpAdvice(msg.index, msg.label || '', msg.fromName || '队友'); addChat({ sys: true, text: '💡 ' + (msg.fromName || '队友') + ' 建议选择：' + (msg.index >= 0 ? '选项 ' + (msg.index + 1) + ' · ' : '') + (msg.label || ''), t: Date.now() }); renderChat(); }
        break;
      case 'helpEnd':
        if (M.helpViewer && (!msg.requestId || M.helpViewer.requestId === msg.requestId)) { M.helpViewer = null; renderHelpViewer(); toast('求援结束', 'teal', msg.reason || '队友结束了画面共享。'); }
        if (M.help && msg.requestId === M.help.requestId) { stopSharing(); M.help = null; }
        break;
      case 'tradeRequest': M.incomingTrade = msg; renderPopups(); break;
      case 'tradeAccept':
        if (M.trade && M.trade.id === msg.id) { M.trade.phase = 'open'; M.trade.peerOffer = Array.isArray(msg.offer) ? msg.offer : []; addChat({ sys: true, text: '🎁 ' + (msg.fromName || '队友') + ' 接受了交换请求，请双方填写报价并分别确认。', t: Date.now() }); renderChat(); renderTrade(); }
        break;
      case 'tradeDecline':
        if (M.trade && M.trade.id === msg.id) { M.trade = null; renderTrade(); toast('队友拒绝了交换请求', 'amber', ''); M.incomingTrade = null; renderPopups(); }
        break;
      case 'tradeUpdate': if (M.trade && M.trade.id === msg.id && !M.trade.peerLocked) { M.trade.peerOffer = Array.isArray(msg.offer) ? msg.offer : []; renderTrade(); } break;
      case 'tradeLock': if (M.trade && M.trade.id === msg.id) { M.trade.peerOffer = Array.isArray(msg.offer) ? msg.offer : M.trade.peerOffer; M.trade.peerLocked = true; maybeCommitTrade(); renderTrade(); } break;
      case 'tradeCommit': if (M.trade && M.trade.id === msg.id && M.trade.role === 'b') { applyLocalTrade(M.trade.myOffer, msg.aOffer || []); M.trade = null; renderTrade(); } break;
      case 'tradeCancel': if (M.trade && M.trade.id === msg.id) { M.trade = null; renderTrade(); toast('交换已取消', 'amber', msg.reason || '队友取消了这次交换。'); } M.incomingTrade = null; renderPopups(); break;
      case 'tvInvite': M.incomingTvInvite = msg; renderPopups(); break;
      case 'tvDecline':
        if (M.tvOutgoing && M.tvOutgoing.id === msg.id) { clearTimeout(M.tvTimer); M.tvOutgoing = null; renderPopups(); toast('队友婉拒了一起看 44 台', 'amber', '联机模式下必须两个人都坐下来一起观看，才能完成新手任务。'); }
        break;
      case 'tvAccept':
        if (M.tvOutgoing && M.tvOutgoing.id === msg.id) {
          const duration = M.tvOutgoing.duration || 20000; clearTimeout(M.tvTimer); M.tvOutgoing = null;
          send({ type: 'tvStart', id: msg.id, duration: duration, ts: Date.now() });
          const a = api(); if (a) a.startTvRitualLocal({ mode: 'coop', seat: 0, duration: duration, peerReady: true });
          renderPopups();
        }
        break;
      case 'tvStart': {
        if (M.incomingTvInvite && M.incomingTvInvite.id === msg.id) M.incomingTvInvite = null; renderPopups();
        const a = api(); if (a) a.startTvRitualLocal({ mode: 'coop', seat: 1, duration: msg.duration || 20000, peerReady: true });
        break;
      }
      case 'tvViolation': {
        const a = api(); if (!a) break; const rt = a.runtime;
        toast('队友违规 · 诡异暴动！', 'red', msg.chain ? '队友离你太近 / 你也没坐好——怨灵已经朝你扑来，你被波及了！' : '队友离开了座位。保持坐在自己的座位上不要动！');
        if (msg.chain) { if (rt.tvRitual) rt.tvRitual.remoteChain = true; setTimeout(() => { const r2 = api().runtime; if (!r2.dying) api().triggerBrutalDeath('tv', { fromPeer: true, chainPeer: false }); }, 500); }
        else { setTimeout(() => { const r2 = api().runtime; if (r2.tvRitual && r2.tvRitual.active) api().cancelTvRitual('队友在 44 台的暴动中倒下了，单人无法继续观看'); }, 1500); }
        break;
      }
      case 'tvComplete': {
        if (M.incomingTvInvite) { M.incomingTvInvite = null; renderPopups(); }
        // 队友先一步看完了：自己还在仪式中且没有暴动，则同步完成（两人都坐满全程才会走到这里）
        const a = api();
        if (a && a.runtime.tvRitual && a.runtime.tvRitual.active && !a.runtime.tvRitual.rioting) { try { a.completeTvRitual(); } catch (e) { __wdbg(e); } }
        break;
      }
      case 'chainDeath': {
        const a = api(); if (a && !a.runtime.dying) { addChat({ sys: true, text: '💀 队友的违规波及到了你！', t: Date.now() }); renderChat(); a.triggerBrutalDeath(msg.cause === 'tv' ? 'tv' : msg.cause === 'nolook' ? 'nolook' : 'hide', { fromPeer: true }); }
        break;
      }
      case 'death': addChat({ sys: true, text: '💀 队友死了（' + (msg.cause || '') + '），在旧床上醒来后可以继续。', t: Date.now() }); M.unread++; renderChat(); renderDock(); toast('队友死亡', 'red', '他/她会在 1044 旧床醒来，你可以继续探索或等他/她回来。'); break;
      case 'peerLeft':
        M.peerState = null; M.peerProfile = {}; clearPeerRuntime(); stopSharing(); M.help = null; M.helpViewer = null; M.incomingHelp = null; M.trade = null; M.incomingTrade = null; M.incomingTvInvite = null; M.tvOutgoing = null;
        addChat({ sys: true, text: '队友离开了房间。', t: Date.now() });
        toast('队友离开了房间', 'amber', '你可以回到标题重新联机，或继续单人探索当前存档。'); renderChat(); renderDock(); renderPopups(); renderHelpViewer(); renderTrade(); break;
      default: break;
    }
  }

  // ---------- 聊天 ----------
  function addChat(m) { M.chat.push(Object.assign({ t: Date.now() }, m)); if (M.chat.length > 120) M.chat.shift(); }
  function toggleChat(force) {
    const want = typeof force === 'boolean' ? force : !M.chatOpen; M.chatOpen = want;
    if (want) M.unread = 0; renderChat(); renderDock();
    if (want) { const inp = $('mpChatInput'); if (inp) { setTimeout(() => { try { inp.focus(); } catch (e) { __wdbg(e); } }, 30); } }
  }
  function sendChat() {
    const inp = $('mpChatInput'); if (!inp) return; const text = String(inp.value || '').trim(); if (!text) return;
    if (!online()) { toast('联机未连接', 'red', '无法发送聊天消息。'); return; }
    if (send({ type: 'chat', text: text })) { addChat({ me: true, name: M.profile.name, text: text, t: Date.now() }); inp.value = ''; renderChat(); }
  }
  function renderChat() {
    const el = $('mpChat'); if (!el) return;
    if (!M.chatOpen || !M.inGame) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const msgs = M.chat.map(m => m.sys ? `<div class="mpc-sys">${esc(m.text)}</div>` : `<div class="mpc-msg ${m.me ? 'me' : 'peer'}"><span class="mpc-who">${esc(m.me ? '你' : m.name || '队友')}</span><span class="mpc-text">${esc(m.text)}</span><span class="mpc-time">${new Date(m.t).toLocaleTimeString().slice(0, 5)}</span></div>`).join('');
    const prev = $('mpChatList'); const keepScroll = prev ? (prev.scrollTop + prev.clientHeight >= prev.scrollHeight - 24) : true;
    el.innerHTML = `<div class="mpc-head"><strong>💬 队伍聊天</strong><span>Enter 发送 · Esc 关闭 · U 开关</span><button class="modal-x" data-mp="chat-close">×</button></div><div class="mpc-list" id="mpChatList">${msgs || '<div class="mpc-empty">还没有消息。告诉队友你在哪、看到了什么，或者聊聊下一步。</div>'}</div><div class="mpc-input"><input id="mpChatInput" maxlength="200" placeholder="输入消息，Enter 发送…" autocomplete="off"><button class="solid-btn small" data-mp="chat-send">发送</button></div>`;
    const list = $('mpChatList'); if (list && keepScroll) list.scrollTop = list.scrollHeight;
  }

  // ---------- 位置共享 ----------
  function shareLocation() {
    if (!online()) { toast('联机未连接', 'red', '请先通过「联机模式 · 双人」加入房间。'); return; }
    const a = api(); if (!a) return; const s = a.state;
    const zone = zoneOf(s.map, 0, s.player.x, s.player.y);
    const msg = { type: 'loc', map: s.map, x: Math.round(s.player.x), y: Math.round(s.player.y), floor: s.map === 'apartment' ? GameData.floorAtY(s.player.y) : 0, zone: zone };
    if (send(msg)) { M.myLoc = { map: s.map, x: msg.x, y: msg.y, zone: zone, at: Date.now() }; addChat({ sys: true, text: '📍 你分享了位置：' + zone + '（双方都能看到）', t: Date.now() }); toast('已发布你的位置', 'teal', zone + ' · 队友和你都能在联机面板里看到这个位置标记'); renderChat(); renderPopups(); renderDock(); }
  }

  // ---------- 求援 + 画面共享 ----------
  function requestHelp() {
    if (!online()) { toast('需要联机模式', 'red', '先通过标题界面的「联机模式 · 双人」与队友会合，才能发送求援。'); return; }
    const a = api(); const ev = a && a.mpCurrentEvent ? a.mpCurrentEvent() : null;
    const requestId = 'h' + (++M.seq) + Date.now().toString(36);
    const choices = ev && Array.isArray(ev.choices) ? ev.choices.map(c => ({ index: c.index, label: c.label, disabled: !!c.disabled })) : [];
    M.help = { requestId: requestId, title: ev ? ev.title : '我需要帮助', summary: ev ? ev.body : '', choices: choices, accepted: false };
    if (send({ type: 'helpRequest', requestId: requestId, title: M.help.title, summary: String(M.help.summary || '').slice(0, 800), choices: choices })) {
      toast('已向队友发出求援', 'gold', '队友会收到一个小弹窗；接受后可以实时看到你的画面并给你建议——最终选择权始终只在你手里。');
      addChat({ sys: true, text: '🆘 你向队友发出了求援：' + M.help.title, t: Date.now() }); renderChat();
    }
  }
  function startSharing() {
    if (M.sharing) return;
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const ctx = cv.getContext('2d');
    M.sharing = { cv, ctx, timer: null, requestId: M.help ? M.help.requestId : null };
    M.sharing.timer = setInterval(() => {
      const sh = M.sharing; if (!sh || !online()) return;
      try {
        const g = sh.ctx; g.fillStyle = '#05070b'; g.fillRect(0, 0, 640, 360);
        const sc = $('scene3d');
        if (sc && !sc.classList.contains('hidden')) {
          // 渲染器已关 preserveDrawingBuffer：优先让 3D 层同步渲染一帧再拷画布，拿不到才退回直接 drawImage
          const cap = window.Game3D && window.Game3D.captureShare;
          try { if (!(cap && cap(g, 0, 0, 640, 360))) g.drawImage(sc, 0, 0, 640, 360); } catch (e) { __wdbg(e); }
        }
        const a = api(); const ev = a && a.mpCurrentEvent ? a.mpCurrentEvent() : null;
        g.fillStyle = 'rgba(4,7,11,.72)'; g.fillRect(0, 288, 640, 72);
        g.fillStyle = '#dfb573'; g.font = '700 15px "Microsoft YaHei",sans-serif'; g.fillText((a && a.state && a.state.avatar ? '' : '') + '队友 ' + (M.profile.name || '') + ' 的实时画面 · ' + new Date().toLocaleTimeString(), 14, 311);
        g.fillStyle = '#e9e2d4'; g.font = '500 15px "Microsoft YaHei",sans-serif'; g.fillText(String(ev && ev.title ? '事件：' + ev.title : '正在探索 / 移动中').slice(0, 42), 14, 337);
        g.fillStyle = '#8ea1a9'; g.font = '12px "Microsoft YaHei",sans-serif'; g.fillText('画面仅供队友参考，不能替你操作', 14, 354);
        send({ type: 'screen', requestId: sh.requestId, img: sh.cv.toDataURL('image/jpeg', 0.55) });
      } catch (e) { __wdbg(e); }
    }, 260);
  }
  function stopSharing() { if (M.sharing) { clearInterval(M.sharing.timer); M.sharing = null; } }

  // ---------- 物品交换 ----------
  function tradable() { const a = api(); if (a && a.mpTradable) { try { return a.mpTradable(); } catch (e) { __wdbg(e); } } return []; }
  function itemName(id) { const d = D().ITEMS && D().ITEMS[id]; return d ? d.name : id; }
  function offerSummary(offer) { if (!offer || !offer.length) return '（空报价）'; return offer.map(o => itemName(o.id) + ' ×' + o.count).join('、'); }
  function normalizeOffer(offer) { const out = []; (offer || []).forEach(o => { const c = Math.floor(Number(o.count)); if (o && o.id && c > 0) out.push({ id: String(o.id), count: c }); }); return out; }
  function requestTrade() {
    if (!online()) { toast('需要联机模式', 'red', '先通过「联机模式 · 双人」与队友会合，才能交换物品。'); return; }
    const a = api(); if (!a) return; const p = M.peerState;
    if (!p) { toast('队友状态尚未同步', 'amber', '稍等一下再发起交换。'); return; }
    if (a.state.map !== p.map || Math.hypot(a.state.player.x - p.x, a.state.player.y - p.y) > 130) { toast('需要面对面才能交换', 'red', '走到队友身边（约 3 米内，同一场景）再发起物品交换请求。'); return; }
    M.trade = { id: 't' + Date.now().toString(36) + (++M.seq), role: 'a', phase: 'builder', myOffer: [], peerOffer: [], myLocked: false, peerLocked: false, error: '' };
    renderTrade();
  }
  function updateTradeQty(id, val) {
    const t = M.trade; if (!t || t.myLocked) return;
    const list = tradable(); const it = list.find(x => x.id === id); if (!it) return;
    let n = clamp(parseInt(val, 10) || 0, 0, it.count);
    const ex = t.myOffer.find(o => o.id === id);
    if (ex) { ex.count = n; if (n <= 0) t.myOffer = t.myOffer.filter(o => o.id !== id); } else if (n > 0) t.myOffer.push({ id, count: n });
    if (t.phase === 'open') send({ type: 'tradeUpdate', id: t.id, offer: t.myOffer });
  }
  function tradeSendRequest() {
    const t = M.trade; if (!t || t.phase !== 'builder') return;
    t.myOffer = normalizeOffer(t.myOffer);
    if (!t.myOffer.length) { t.error = '请至少选择一件要给出的物品。'; renderTrade(); return; }
    t.error = ''; t.phase = 'waiting';
    if (!send({ type: 'tradeRequest', id: t.id, offer: t.myOffer })) { t.phase = 'builder'; t.error = '发送失败：联机已断开。'; renderTrade(); return; }
    renderTrade();
  }
  function tradeOpenFromIncoming(msg) {
    M.incomingTrade = null; renderPopups();
    M.trade = { id: msg.id, role: 'b', phase: 'open', myOffer: [], peerOffer: normalizeOffer(msg.offer || []), myLocked: false, peerLocked: false, error: '' };
    send({ type: 'tradeAccept', id: msg.id, offer: [] }); renderTrade();
  }
  function tradeToggleLock() {
    const t = M.trade; if (!t || t.phase !== 'open' || t.myLocked) return;
    if (!t.myOffer.length && !t.peerOffer.length) { t.error = '两边都没有给出物品。'; renderTrade(); return; }
    t.myOffer = normalizeOffer(t.myOffer); t.myLocked = true; t.error = '';
    send({ type: 'tradeLock', id: t.id, offer: t.myOffer });
    maybeCommitTrade(); renderTrade();
  }
  function maybeCommitTrade() {
    const t = M.trade; if (!t || t.phase !== 'open' || !t.myLocked || !t.peerLocked || t.committing) return;
    if (t.role !== 'a') return; // 客机等待房主发出的 tradeCommit
    t.committing = true;
    const aOffer = t.myOffer, bOffer = t.peerOffer || [];
    const res = applyLocalTrade(aOffer, bOffer);
    if (!res.ok) { send({ type: 'tradeCancel', id: t.id, reason: res.error || '物品校验失败' }); t.committing = false; t.myLocked = false; t.error = res.error || '交换失败'; renderTrade(); return; }
    send({ type: 'tradeCommit', id: t.id, aOffer: aOffer, bOffer: bOffer });
    M.trade = null; renderTrade();
  }
  function applyLocalTrade(give, receive) {
    const a = api(); if (!a || !a.mpExecuteTrade) return { ok: false, error: '交易接口不可用' };
    let res; try { res = a.mpExecuteTrade(normalizeOffer(give), normalizeOffer(receive)); } catch (e) { res = { ok: false, error: e.message }; }
    if (res && res.ok) { toast('物品交换成功', 'gold', '给出：' + offerSummary(give) + '　收到：' + offerSummary(receive)); addChat({ sys: true, text: '🎁 交换成功！给出：' + offerSummary(give) + '；收到：' + offerSummary(receive), t: Date.now() }); renderChat(); }
    else toast('物品交换失败', 'red', (res && res.error) || '背包校验未通过');
    return res || { ok: false };
  }
  function tradeCancel(sendMsg) {
    const t = M.trade; if (!t) return; if (sendMsg) send({ type: 'tradeCancel', id: t.id, reason: '对方取消了交换' }); M.trade = null; renderTrade();
  }
  function renderTrade() {
    const el = $('mpTrade'); if (!el) return;
    const t = M.trade; if (!t || !M.inGame) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    const items = tradable();
    const qtyOf = id => { const o = (t.myOffer || []).find(x => x.id === id); return o ? o.count : 0; };
    const ownRows = items.length ? items.map(it => `<div class="mpt-item ${qtyOf(it.id) > 0 ? 'on' : ''}"><span class="mpt-glyph">${esc(it.glyph || '◆')}</span><span class="mpt-name">${esc(it.name)}<small>持有 ×${it.count}</small></span><input type="number" min="0" max="${it.count}" step="1" value="${qtyOf(it.id)}" data-trade-qty="${it.id}" ${t.myLocked ? 'disabled' : ''}><span class="mpt-unit">${it.unique ? '件' : '个'}</span></div>`).join('') : '<div class="mpt-empty">背包里没有可交换的道具。</div>';
    const myOfferTxt = offerSummary(t.myOffer), peerTxt = offerSummary(t.peerOffer);
    let actions = '', status = '';
    if (t.phase === 'builder') { status = '选择你要给队友的东西，然后发起请求。'; actions = `<button class="solid-btn" data-mp="trade-send">发起交换请求</button><button class="ghost-btn" data-mp="trade-cancel-btn">取消</button>`; }
    else if (t.phase === 'waiting') { status = '已向队友发出请求，等待对方接受…'; actions = `<button class="ghost-btn danger" data-mp="trade-cancel-btn">取消请求</button>`; }
    else { status = t.myLocked && t.peerLocked ? '双方均已确认，正在结算…' : '双方可以各自填写 / 修改自己的报价；都点「确认交换」后立刻结算。'; actions = `<button class="solid-btn" data-mp="trade-lock" ${t.myLocked ? 'disabled' : ''}>${t.myLocked ? '已确认我的报价' : '确认交换'}</button><button class="ghost-btn danger" data-mp="trade-cancel-btn">取消</button>`; }
    el.innerHTML = `<div class="mp-trade-card"><div class="mp-lobby-head"><div><div class="mp-kicker">面对面交换 · ${esc(M.peerProfile.name || '队友')}</div><h2>物品交换</h2></div><button class="modal-x" data-mp="trade-cancel-btn" aria-label="关闭">×</button></div><div class="mp-trade-body"><p class="mp-note">${esc(status)}</p><div class="mpt-cols"><div class="mpt-col"><h4>我的报价</h4><div class="mpt-offer">${t.phase === 'builder' || !t.myLocked ? ownRows : '<div class="mpt-fixed">' + esc(myOfferTxt) + '</div>'}</div></div><div class="mpt-col"><h4>队友的报价 ${t.peerLocked ? '· 已确认' : ''}</h4><div class="mpt-fixed">${esc(peerTxt)}</div><p class="mp-note">对方可在自己的窗口里修改报价；确认前请核对双方物品与数量。</p></div></div>${t.error ? `<div class="mp-error">⚠ ${esc(t.error)}</div>` : ''}<div class="mp-lobby-actions">${actions}</div></div></div>`;
  }

  // ---------- 弹窗（求援 / 交换请求 / 看电视邀请 / 等待） ----------
  function renderPopups() {
    const el = $('mpPopups'); if (!el) return;
    let html = '';
    if (M.incomingHelp) {
      const h = M.incomingHelp;
      html += `<div class="mp-pop"><div class="mp-pop-kicker">🆘 求援 · ${esc(h.fromName || M.peerProfile.name || '队友')}</div><strong>${esc(h.title || '队友遇到了事件')}</strong><p>${esc(String(h.summary || '').slice(0, 180))}</p><small>接受后你将实时看到对方的画面，可以给出选择建议；最终选择权始终在对方手里。</small><div class="mp-pop-actions"><button class="solid-btn small" data-mp="help-accept">接受并查看画面</button><button class="ghost-btn small" data-mp="help-decline">婉拒</button></div></div>`;
    }
    if (M.incomingTrade) {
      const t = M.incomingTrade;
      html += `<div class="mp-pop"><div class="mp-pop-kicker">🎁 交换物品 · ${esc(t.fromName || M.peerProfile.name || '队友')}</div><strong>想和你交换物品</strong><p>对方给出：${esc(offerSummary(t.offer))}</p><small>接受后进入面对面交换界面，双方各自填写报价、都确认后才会结算。</small><div class="mp-pop-actions"><button class="solid-btn small" data-mp="trade-accept">接受</button><button class="ghost-btn small" data-mp="trade-decline">拒绝</button></div></div>`;
    }
    if (M.incomingTvInvite) {
      const t = M.incomingTvInvite;
      html += `<div class="mp-pop danger"><div class="mp-pop-kicker">📺 44 台 · 双人观看邀请 · ${esc(t.fromName || M.peerProfile.name || '队友')}</div><strong>队友邀请你一起坐到沙发上看电视</strong><p>接受后会立刻开始 20 秒的观看：你必须坐在 1044 沙发右侧座位并面向电视。中途离开 / 移开视线会让电视怨灵暴动，把乱动的人直接拖进屏幕——靠得太近还会波及另一个人。</p><div class="mp-pop-actions"><button class="solid-btn small" data-mp="tv-accept">接受并立即入座</button><button class="ghost-btn small" data-mp="tv-decline">婉拒</button></div></div>`;
    }
    if (M.tvOutgoing) {
      html += `<div class="mp-pop wait"><div class="mp-pop-kicker">📺 44 台 · 双人观看邀请</div><strong>已邀请 ${esc(M.peerProfile.name || '队友')} 一起看 44 台…</strong><p>等待对方接受。只有两个人都坐到沙发上、都面向电视，仪式才会开始计时。</p></div>`;
    }
    el.innerHTML = html;
  }
  function renderHelpViewer() {
    const el = $('mpHelp'); if (!el) return;
    const v = M.helpViewer; if (!v || !M.inGame) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    const btns = (v.choices || []).map(c => `<button class="mp-advice-btn" data-mp="advise" data-index="${c.index}" data-label="${esc(c.label)}" ${c.disabled ? 'disabled' : ''}>建议选 ${c.index + 1}：${esc(c.label)}</button>`).join('');
    el.innerHTML = `<div class="mp-help-card"><div class="mp-lobby-head"><div><div class="mp-kicker">🆘 求援画面 · ${esc(v.name || '队友')}</div><h2>${esc(v.title || '队友遇到了事件')}</h2></div><button class="modal-x" data-mp="help-end" aria-label="结束查看">×</button></div><div class="mp-help-body"><p class="mp-note">${esc(String(v.summary || '').slice(0, 300))}</p><div class="mp-screen-frame"><img id="mpHelpImg" alt="队友的实时画面" ${v.img ? 'src="' + v.img + '"' : 'style="display:none"'}><div id="mpHelpTime" class="mp-screen-time">${v.img ? '实时画面' : '等待队友画面…'}</div></div><div class="mp-advice-list">${btns || '<span class="mp-note">队友当前没有待决定的选择，可以继续通过聊天给出建议。</span>'}</div><p class="mp-note">你只能给出建议，不能替对方点击。对方会看到「队友建议」，但最终选择权始终在本人。</p><div class="mp-pop-actions"><button class="ghost-btn small" data-mp="help-end">结束查看</button></div></div></div>`;
  }

  // ---------- 面板渲染 ----------
  function renderDock() {
    const el = $('mpDock'); if (!el) return;
    if (!M.inGame) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    M.lastDockT = Date.now();
    el.classList.remove('hidden');
    const p = M.peerState, d = distToPeer();
    const peerTxt = p ? `${esc(M.peerProfile.name || '队友')} · ${esc(peerZone())} · ${fmtDist(d, p.map)}` : (M.players.length >= 2 ? '同步队友状态中…' : '等待队友加入房间…');
    const loc1 = M.myLoc ? `<div class="mp-loc own">📍 你分享的位置：${esc(M.myLoc.zone)}</div>` : '';
    const loc2 = M.peerLoc ? `<div class="mp-loc peer">📍 ${esc(M.peerLoc.name)} 分享的位置：${esc(M.peerLoc.zone)} · ${fmtDist(d, M.peerLoc.map)}</div>` : '';
    const statusLine = M.help ? (M.help.accepted ? '🆘 队友正在看你的画面（仅可建议）' : '🆘 已求援，等待队友接受…') : (M.helpViewer ? '🆘 你正在查看队友的求援画面' : '');
    el.innerHTML = `<div class="mp-dock-head"><span class="mp-room-pill">房间 ${esc(M.room || '—')}</span><span class="mp-peer-line">${peerTxt}</span></div><div class="mp-dock-chips">${loc1}${loc2}${statusLine ? `<div class="mp-loc help">${esc(statusLine)}</div>` : ''}</div><div class="mp-dock-btns"><button data-mp="chat" title="U">💬 聊天${M.unread ? ' <b>' + M.unread + '</b>' : ''}</button><button data-mp="loc" title="L">📍 分享位置</button><button data-mp="help" title="求援并实时共享画面">🆘 求援</button><button data-mp="trade" title="面对面交换物品">🎁 交换</button><button data-mp="leave-game" title="断开联机">断开</button></div>`;
  }

  // ---------- 事件 ----------
  function onClick(e) {
    const btn = e.target.closest('[data-mp]'); if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    const act = btn.dataset.mp;
    if (act === 'close-lobby') { closeLobby(); return; }
    if (act === 'pick-avatar') { M.profile.avatar = btn.dataset.id; try { localStorage.setItem('wmrs_mp_avatar', M.profile.avatar); } catch (e) { __wdbg(e); } if (M.published && M.ws && M.ws.readyState === 1) send({ type: 'publish', name: M.profile.name, avatar: M.profile.avatar }); renderLobby(); return; }
    if (act === 'rescan') { M.nearbyError = ''; renderLobby(); scanNearby(true); return; }
    if (act === 'publish') { publishNearby(); return; }
    if (act === 'unpublish') { unpublishNearby(); return; }
    if (act === 'match-device') { matchDevice(Number(btn.dataset.idx)); return; }
    if (act === 'copy-room') { try { navigator.clipboard && navigator.clipboard.writeText(M.room); } catch (e) { __wdbg(e); } toast('已复制房间号', 'teal', M.room); return; }
    if (act === 'leave-room') { leaveRoom(); return; }
    if (act === 'create') {
      M.published = false; M.publishing = false; M.publishId = null; M.matching = false;
      connect(() => { send({ type: 'create', name: M.profile.name, avatar: M.profile.avatar }); });
      return;
    }
    if (act === 'join') {
      const inp = $('mpRoomInput'); const code = String(inp && inp.value || '').trim().toUpperCase();
      if (code.length !== 4) { M.lobbyError = '请输入 4 位房间号（创建房间后显示在房主界面上）。'; renderLobby(); return; }
      M.published = false; M.publishing = false; M.publishId = null; M.matching = false;
      connect(() => { send({ type: 'join', room: code, name: M.profile.name, avatar: M.profile.avatar }); });
      return;
    }
    if (act === 'start') { if (M.slot === 0 && M.players.length >= 2) { send({ type: 'start', avatar: M.profile.avatar }); enterSession(); } return; }
    if (act === 'chat') { toggleChat(); return; }
    if (act === 'chat-close') { toggleChat(false); return; }
    if (act === 'chat-send') { sendChat(); return; }
    if (act === 'loc') { shareLocation(); return; }
    if (act === 'help') { requestHelp(); return; }
    if (act === 'leave-game') { leaveRoom(); toast('已断开联机', 'teal', '当前进度保留，可继续单人游玩。'); return; }
    if (act === 'help-accept') {
      const h = M.incomingHelp; if (!h) return; send({ type: 'helpResponse', requestId: h.requestId, accept: true });
      M.helpViewer = { requestId: h.requestId, title: h.title, summary: h.summary, choices: h.choices || [], name: h.fromName || M.peerProfile.name || '队友', img: null };
      M.incomingHelp = null; renderPopups(); renderHelpViewer();
      addChat({ sys: true, text: '🤝 你接受了 ' + (h.fromName || '队友') + ' 的求援，正在查看实时画面（只能建议）。', t: Date.now() }); renderChat();
      return;
    }
    if (act === 'help-decline') { const h = M.incomingHelp; if (h) send({ type: 'helpResponse', requestId: h.requestId, accept: false }); M.incomingHelp = null; renderPopups(); return; }
    if (act === 'advise') {
      const v = M.helpViewer; if (!v) return; const idx = Number(btn.dataset.index), label = btn.dataset.label || '';
      send({ type: 'advice', requestId: v.requestId, index: idx, label: label });
      el_advice_mark(btn); toast('建议已发给队友', 'teal', '选择权在对方手里——他/她会看到「队友建议：选项 ' + (idx + 1) + '」。'); return;
    }
    if (act === 'help-end') { const v = M.helpViewer; if (v) send({ type: 'helpEnd', requestId: v.requestId, reason: '队友结束了画面查看' }); M.helpViewer = null; renderHelpViewer(); return; }
    if (act === 'trade') { requestTrade(); return; }
    if (act === 'trade-accept') { if (M.incomingTrade) tradeOpenFromIncoming(M.incomingTrade); return; }
    if (act === 'trade-decline') { if (M.incomingTrade) send({ type: 'tradeDecline', id: M.incomingTrade.id }); M.incomingTrade = null; renderPopups(); return; }
    if (act === 'trade-send') { tradeSendRequest(); return; }
    if (act === 'trade-lock') { tradeToggleLock(); return; }
    if (act === 'trade-cancel-btn') { const t = M.trade; if (t && t.phase !== 'builder') tradeCancel(true); else { M.trade = null; renderTrade(); } return; }
    if (act === 'tv-accept') {
      const inv = M.incomingTvInvite; if (!inv) return;
      send({ type: 'tvAccept', id: inv.id });
      M.incomingTvInvite = null; renderPopups();
      return;
    }
    if (act === 'tv-decline') { const inv = M.incomingTvInvite; if (inv) send({ type: 'tvDecline', id: inv.id }); M.incomingTvInvite = null; renderPopups(); return; }
  }
  function el_advice_mark(btn) { try { btn.classList.add('chosen'); btn.disabled = true; } catch (e) { __wdbg(e); } }
  function onInput(e) {
    const t = e.target; if (!t) return;
    if (t.id === 'mpNameInput') { M.profile.name = String(t.value || '').slice(0, 12) || '玩家'; try { localStorage.setItem('wmrs_mp_name', M.profile.name); } catch (e) { __wdbg(e); } if (M.published && M.ws && M.ws.readyState === 1) send({ type: 'publish', name: M.profile.name, avatar: M.profile.avatar }); const lbl = $('mpPublishName'); if (lbl) lbl.textContent = M.profile.name + ' · ' + avatarName(M.profile.avatar); return; }
    if (t.id === 'mpRoomInput') { t.value = String(t.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); return; }
    if (t.dataset && t.dataset.tradeQty) { updateTradeQty(t.dataset.tradeQty, t.value); }
  }

  // ---------- 给游戏主逻辑的钩子 ----------
  function inviteTvRitual() {
    if (!online()) { toast('需要联机模式', 'red', ''); return false; }
    if (M.tvOutgoing) { toast('已发出邀请，等待队友回应…', 'amber', ''); return false; }
    const id = 'tv' + Date.now().toString(36) + (++M.seq);
    M.tvOutgoing = { id: id, duration: 20000 }; renderPopups();
    if (!send({ type: 'tvInvite', id: id, duration: 20000 })) { M.tvOutgoing = null; renderPopups(); return false; }
    toast('已邀请队友一起看 44 台', 'gold', '联机模式下必须两个人都坐到沙发上、一起看完 20 秒。等待队友接受…');
    clearTimeout(M.tvTimer); M.tvTimer = setTimeout(() => { if (M.tvOutgoing && M.tvOutgoing.id === id) { M.tvOutgoing = null; renderPopups(); toast('队友没有回应共同观看邀请', 'amber', '44 台的新手任务需要两个人坐下来一起完成；可以稍后再试。'); const a = api(); if (a && a.cancelTvRitual) a.cancelTvRitual(''); } }, 18000);
    return true;
  }
  function notifyTvViolation(info) { if (!online()) return; send({ type: 'tvViolation', reason: (info && info.reason) || '离开座位', chain: !!(info && info.chain) }); addChat({ sys: true, text: '⚠ 你触发了 44 台诡异暴动（' + ((info && info.reason) || '违反观看规则') + '）' + (info && info.chain ? '，并波及了队友！' : ''), t: Date.now() }); renderChat(); }
  function notifyChainDeath(info) { if (!online()) return; send({ type: 'chainDeath', cause: (info && info.cause) || 'hide' }); addChat({ sys: true, text: '💀 你的违规/开门把队友也连累了。', t: Date.now() }); renderChat(); }
  function notifyDeath(info) { if (!online()) return; send({ type: 'death', cause: (info && info.cause) || '' }); }
  function onLocalTvComplete() { if (online()) send({ type: 'tvComplete' }); if (M.incomingTvInvite) { M.incomingTvInvite = null; renderPopups(); } }
  function notifyChoiceMade(label) {
    if (M.help) { send({ type: 'helpEnd', requestId: M.help.requestId, reason: '对方已做出选择：' + (label || '') }); stopSharing(); M.help = null; }
    M.advice = null; renderDock();
  }
  function setAvatar(id) { if (!id) return; M.profile.avatar = id; try { localStorage.setItem('wmrs_mp_avatar', id); } catch (e) { __wdbg(e); } if (online()) send({ type: 'profile', name: M.profile.name, avatar: id }); }
  function playEmote(name, label) {
    if (!M.inGame) return;
    if (online()) {
      sendStateTick();
      addChat({ sys: true, text: '🎭 你做出动作：' + (label || name) + '（队友可见）', t: Date.now() }); if (M.chatOpen) renderChat();
      toast('动作：' + (label || name), 'teal', '队友会在 3D 场景里看到你的动作；按 空格 跳跃、C 蹲下 / 蹲行。');
    } else {
      const a = api();
      toast('动作：' + (label || name), 'teal', (a && a.runtime.viewMode === 'third') ? '第三人称下能从背后看到自己的动作；按 V 可切换视角。' : '按 V 切换到第三人称即可看到自己做出动作，或在「玩家形象设置 → 动作预览」里查看。');
    }
  }

  window.GameMP = {
    init, openLobby, closeLobby, scanNearby, publishNearby, unpublishNearby, matchDevice, isOnline: isOnlineNow, requestHelp, requestTrade, shareLocation, toggleChat, inviteTvRitual,
    notifyTvViolation, notifyChainDeath, notifyDeath, onLocalTvComplete, notifyChoiceMade, setAvatar, playEmote,
    getState() { return { room: M.room, me: M.me, slot: M.slot, players: M.players.slice(), peerProfile: Object.assign({}, M.peerProfile), peerState: M.peerState, inGame: M.inGame, chat: M.chat.slice(), chatOpen: M.chatOpen, unread: M.unread, lobbyOpen: M.lobbyOpen, profile: Object.assign({}, M.profile), online: online(), nearby: M.nearby.map(d => ({ device: d.device, id: d.id, host: d.host, port: d.port, self: !!d.self, hosts: (d.hosts || []).slice(), rooms: (d.rooms || []).slice() })), nearbyError: M.nearbyError, nearbyScanning: M.nearbyScanning, nearbyLoaded: M.nearbyLoaded, lastScan: M.lastScan, published: M.published, publishing: M.publishing, publishId: M.publishId, matching: M.matching, currentWsUrl: M.currentWsUrl, wsState: M.ws ? M.ws.readyState : -1, trade: M.trade ? { id: M.trade.id, phase: M.trade.phase, role: M.trade.role, myOffer: M.trade.myOffer.slice(), peerOffer: M.trade.peerOffer.slice(), myLocked: M.trade.myLocked, peerLocked: M.trade.peerLocked } : null, help: M.help, helpViewer: M.helpViewer ? { requestId: M.helpViewer.requestId, title: M.helpViewer.title, hasImg: !!M.helpViewer.img } : null, tvOutgoing: M.tvOutgoing, incomingTvInvite: M.incomingTvInvite, incomingHelp: M.incomingHelp, incomingTrade: M.incomingTrade, peerLoc: M.peerLoc, myLoc: M.myLoc }; },
    debugSend(msg) { return send(msg); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
