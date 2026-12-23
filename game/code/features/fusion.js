/* ============================================================
   融合版 · 休整 / 经营 / 研发 / 档案 / 图鉴 / 时间界面
   只负责 DOM 模板、按钮分发与主循环挂接；纯数值规则在 core/fusion-rules.js
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：512 行 · 分区 1 · 小节 0 · 函数 10
   ── 分区 ──────────────────────────────────────────────────────
   模态模板 188
   ── 函数 ──────────────────────────────────────────────────────
   esc 19 · nl2br 20 · panelAllowedHere 40 · fmt 44 · bar 45 · resBox 49 · nav 52 · lockNote 60 · create 62
   window.GameFusion 510
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('features/fusion') : function () {};

  const D = window.GameData, R = window.GameFusionRules;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  const MODALS = ['dayplan', 'prep', 'settlement', 'deathLoss', 'career', 'estate', 'vehicle', 'shop-store', 'research', 'archive', 'bestiary'];
  const TITLES = {
    dayplan: ['现实休整', '今日待办'], prep: ['入夜准备', '黑盒开启之前'], settlement: ['夜晚结算', '回到现实'], deathLoss: ['黑盒的代价', '损失清单'],
    career: ['现实经营', '演员事业'], estate: ['现实经营', '置业与装修'], vehicle: ['现实经营', '车库与出行'], 'shop-store': ['现实经营', '店铺与公司'],
    research: ['现实经营', '研发树'], archive: ['调查卷宗', '档案墙'], bestiary: ['调查卷宗', '怪物图鉴']
  };
  // 经营/调查必须到对应房屋的 3D 室内办理；总览待办只显示状态与“前往”引导
  const GUIDE_BUILDINGS = {
    dayplan: ['home', '出租屋 · 韩非的家'], career: ['little_theater', '小剧场'], estate: ['home', '出租屋 · 韩非的家'], vehicle: ['garage', '幸福车行·汽修'],
    'shop-store': ['market', '古玩旧货市场'], research: ['research_tower', '深空联合研发楼'], archive: ['bookstore', '旧书店'], bestiary: ['school_old', '益民私立学院旧址']
  };
  // 「前往」→ 畅通导航里对应片区的下车点（BUILD 4.9：取消一键传送，改为自己走过去或打车）
  const GUIDE_STOP = { dayplan: 'home', career: 'civic', estate: 'home', vehicle: 'market', 'shop-store': 'market', research: 'lab', archive: 'clinic', bestiary: 'school' };
  const OP_PANEL = {
    audition: 'career', 'buy-furniture': 'estate', 'buy-home': 'estate', 'rental-upgrade': 'estate', 'secret-room': 'estate',
    'buy-vehicle': 'vehicle', 'vehicle-mod': 'vehicle', 'vehicle-service': 'vehicle', commute: 'vehicle', 'drive-start': 'vehicle',
    'open-store': 'shop-store', 'upgrade-store': 'shop-store', 'register-company': 'shop-store', 'add-dept': 'shop-store', hire: 'shop-store', dismiss: 'shop-store', 'start-project': 'shop-store', 'upgrade-company': 'shop-store',
    'start-research': 'research', 'start-research-resent': 'research', 'file-evidence': 'archive'
  };
  function panelAllowedHere(panelId, s) {
    if (!s || s.map !== 'indoor' || !s.indoorId) return false;
    const I = (D.INTERIORS || {})[s.indoorId]; return !!(I && (I.hotspots || []).some(h => h.panel === panelId));
  }
  function fmt(n) { return Number(n || 0).toLocaleString('zh-CN'); }
  function bar(label, value, max, cls) {
    const pct = Math.max(0, Math.min(100, max > 0 ? value / max * 100 : 0));
    return `<div class="fu-bar-row"><span>${esc(label)}</span><div class="fu-bar ${cls || ''}"><i style="width:${pct.toFixed(1)}%"></i></div><b>${Math.round(value)}${max ? ' / ' + Math.round(max) : ''}</b></div>`;
  }
  function resBox(s) {
    return `<div class="fu-resbar"><span>现金 <b>${fmt(s.career.cash)}</b></span><span>现实精神 <b>${s.career.sp}/${s.career.spMax}</b></span><span>口碑 <b>${s.career.rep}</b></span><span>公众形象 <b>${s.career.pub}</b></span><span>警戒 <b>${s.career.alert}</b></span><span>温情碎片 <b>${s.career.warm}</b></span><span>怨念残响 <b>${s.career.resent}</b></span><span>卷宗情报 <b>${s.career.intel}</b></span></div>`;
  }
  function nav(active, state) {
    const tabs = [['dayplan', '待办'], ['career', '事业'], ['estate', '居所'], ['vehicle', '车库'], ['shop-store', '店铺'], ['research', '研发'], ['archive', '档案'], ['bestiary', '图鉴']];
    return `<div class="fu-nav">${tabs.map(([id, label]) => {
      if (id === active) return `<span class="fu-tab active" aria-current="page">${label}</span>`;
      const gd = GUIDE_BUILDINGS[id], inApt = state.map === 'apartment';
      return `<button class="fu-tab guide" data-action="fusion" data-op="guide" data-modal="${id}" ${inApt ? 'disabled title="先回到表世界，再去对应房屋"' : 'title="在畅通导航中标出位置，需自己走过去或打车前往"'}>${label}${gd ? ' · ' + esc(gd[1].split(' · ')[0]) : ''}</button>`;
    }).join('')}<button class="fu-tab" data-action="fusion" data-op="close">返回探索</button></div>`;
  }
  function lockNote(reason) { return `<p class="fu-note warn">${esc(reason)}</p>`; }

  function create(host) {
    const view = { careerRole: 'extra', bestiaryId: '' };
    let rewardT = 0, backlashT = 0, lastPrepToastDay = 0;

    function syncRewards(s, silent) {
      const r = R.syncStoryRewards(s);
      if (r.granted.length && !silent) {
        host.toast('成长回馈 · 现实素材与遗物', 'gold', r.msgs.join(' · '));
        host.save(false);
      }
      return r;
    }

    function tick(dt, time, s, runtime) {
      runtime = runtime || {};
      const out = { purge: false, events: [] };
      if (!s) return out;
      rewardT -= dt;
      if (rewardT <= 0) { rewardT = 1.5; if (R.syncStoryRewards(s).granted.length && host && host.toast) host.toast('故事回馈已发放', 'teal', '温情碎片、武器或传世遗物已记入档案'); }
      const ev = R.advanceClock(s, dt);
      if (ev.crossedPrep) {
        s.fusion.prepWarned = true;
        if (s.fusion.timeUnlocked && host.toast) host.toast('距黑盒开启还有约 30 游戏分钟', 'amber', '按 Y 打开今日待办，检查消耗品、装备耐久与护身遗物');
        if (s.fusion.timeUnlocked && host.openModal && host.getUi && host.getUi().screen === 'playing' && !host.getUi().modal && !host.getUi().dialog) host.openModal({ type: 'prep' });
        out.events.push('prep');
      }
      if (ev.crossedMidnight && s.fusion.timeUnlocked) {
        s.fusion.windowCountdownActive = true; s.fusion.windowVisited = false; s.blackboxWarnStage = 0;
        if (host.toast) host.toast('午夜窗口已开启 · 黑盒正在等待赴约', 'red', '04:00 前从出租屋戴上头盔进入一号公寓；拒绝赴约将触发黑盒侵蚀与永久惩罚。');
        if (host.audio && host.audio.stinger) { try { host.audio.stinger(); } catch (e) { __wdbg(e); } }
        out.events.push('midnight');
      }
      const minsNow = R.normMinutes(s.worldMinutes);
      if (s.fusion.timeUnlocked && s.map !== 'apartment' && minsNow < 240 && !s.fusion.windowCountdownActive) {
        s.fusion.windowCountdownActive = true; s.fusion.windowVisited = false; s.blackboxWarnStage = 0;
        if (host.toast) host.toast('黑盒通道已开启 · 请立即赴约', 'red', '04:00 前仍未进入一号公寓，黑盒将向内侵蚀现实：恶念暴涨、永久属性/物品损失并冲击现实经营。');
      }
      // 倒计时警告档位（23:30 / 03:30 / 03:45）
      const m = minsNow, inWindowDanger = s.fusion.timeUnlocked && (s.map === 'apartment' || (s.map !== 'apartment' && s.fusion.windowCountdownActive && !s.fusion.windowVisited));
      if (inWindowDanger) {
        let stage = 0;
        if (m >= 225) stage = 3; else if (m >= 210) stage = 2; else if (m >= 180) stage = 1;
        if (stage > (s.blackboxWarnStage || 0)) {
          s.blackboxWarnStage = stage;
          if (stage === 2 && host.toast) host.toast(s.map === 'apartment' ? '距 04:00 强制撤离只剩 30 分钟' : '距 04:00 只剩 30 分钟 · 仍未赴约', 'amber', s.map === 'apartment' ? '灯光开始发红，黑盒正在收紧；准备回到 1044 的头盔。' : '现在进入出租屋戴上头盔还来得及，否则黑盒将侵蚀现实。');
          if (stage === 3 && host.toast) host.toast('最后 15 分钟 · 立即行动', 'red', s.map === 'apartment' ? '再滞留，黑盒将把你当作违约者抹杀。' : '再不进入里世界，黑盒将判定你拒绝赴约并降下侵蚀惩罚。');
          if (host.audio && stage >= 2 && host.audio.stinger) { try { host.audio.stinger(); } catch (e) { __wdbg(e); } }
        }
        if (s.map === 'apartment' && m >= 240 && !s.blackboxMissPenaltyTriggered && !runtime.dying) { out.purge = true; out.mode = 'overstay'; }
        if (s.map !== 'apartment' && m >= 240 && s.fusion.windowCountdownActive && !s.fusion.windowVisited) {
          s.fusion.windowCountdownActive = false; s.fusion.windowVisited = true;
          out.purge = true; out.mode = 'missed';
        }
      }
      // 灵性家具反向侵蚀（仅当灵性度高于阈值；研发可降低概率；密室可提高阈值）
      backlashT += dt;
      if (backlashT >= 35) {
        backlashT = 0;
        const hs = R.housingScores(s), rb = R.researchBonuses(s);
        const p = hs.backlashRisk * (1 - rb.backlashReduce) * (1 - (s.realEstate.secretRoom || 0) * 0.15);
        if (p > 0 && Math.random() < p && host.damageSanity) {
          host.damageSanity(1 + (hs.spiritual > hs.backlashThreshold + 20 ? 1 : 0), 'cosmic');
          if (host.toast) host.toast('居所里的旧物在半夜挪了位置', 'amber', '灵性度过高触发反噬：幻觉加重，精神流失。增加密室、安防或研发残响过滤。');
        }
      }
      return out;
    }

    function updateHUD(s, runtime) {
      const info = R.clockInfo(s);
      const fc = document.getElementById('fusionClock');
      if (fc) { fc.textContent = info.hourPhase + ' ' + info.text + ' · ' + info.countdownText; fc.title = '表世界 24 小时制：06:00 日出、18:00 日落，天色与街灯随游戏内时间来去'; fc.classList.toggle('warn', info.warn); fc.classList.toggle('urgent', info.urgent); }
      const bc = document.getElementById('blackboxCountdown');
      if (bc) {
        if (s.map === 'apartment' && s.fusion.timeUnlocked) {
          bc.classList.remove('hidden');
          bc.textContent = '黑盒撤离 ' + R.fmtMinutes(Math.max(0, 240 - R.normMinutes(s.worldMinutes)));
          bc.classList.toggle('warn', info.warn && !info.urgent); bc.classList.toggle('urgent', info.urgent);
        } else bc.classList.add('hidden');
      }
      const wa = document.getElementById('windowAlert');
      if (wa) {
        const mNow = R.normMinutes(s.worldMinutes);
        if (info.missedPending) {
          wa.classList.remove('hidden');
          wa.classList.toggle('urgent', info.warn || info.urgent);
          wa.textContent = info.urgent ? `黑盒通道即将关闭！未赴约将在 ${R.fmtMinutes(Math.max(0, 240 - mNow))} 后触发侵蚀` : `午夜黑盒窗口已开启 · 仍未进入里世界（04:00 前未赴约将触发侵蚀与永久惩罚，剩余 ${R.fmtMinutes(Math.max(0, 240 - mNow))}）`;
        } else wa.classList.add('hidden');
      }
      const dp = document.getElementById('dayPlanBtn');
      if (dp) dp.classList.toggle('hidden', !(s.map === 'realworld' || s.map === 'apartment' || s.map === 'indoor'));
      const lossBtn = document.getElementById('lossChip');
      if (lossBtn) {
        const show = !!(s.fusion.lastLoss && Math.abs((s.fusion.lastLoss.day || 0) - s.fusion.day) <= 1);
        lossBtn.classList.toggle('hidden', !show);
        lossBtn.textContent = show ? '查看损失' : '';
      }
    }

    function onEnterApartment(s, runtime) {
      R.syncStoryRewards(s);
      R.enterNight(s);
      backlashT = 0;
      if (runtime) { runtime.fusionPurged = false; }
    }
    function onExitApartment(s, runtime, opts) {
      const settlement = R.finishNightSettlement(s, opts || {});
      if (runtime) runtime.fusionPurged = false;
      if (host.toast) {
        const g = settlement.gains, brief = [];
        if (g.currency) brief.push('香火 +' + g.currency);
        if (g.warm) brief.push('温情碎片 +' + g.warm);
        if (g.resent) brief.push('怨念残响 +' + g.resent);
        if (g.kills) brief.push('击杀 ' + g.kills);
        if (!brief.length) brief.push('活着带回了一段记忆');
        host.toast('已回到现实 · 今夜结算', 'teal', brief.join(' · ') + ' · 按 Y 查看完整结算');
      }
      return settlement;
    }
    function onDeath(s, runtime, opts) {
      const loss = R.applyDeathPenalty(s, opts || {});
      if (host.toast) host.toast(opts && opts.blackbox ? '黑盒抹杀 · 代价结算' : '里世界死亡 · 永久代价', 'red', loss.message + ' · 按 Y 查看损失清单');
      return loss;
    }

    // ============================================================
    // 模态模板
    // ============================================================
    function dayplanHTML(m, s) {
      const f = s.flags, info = R.clockInfo(s), ch = R.chapterOf(s), hs = R.housingScores(s);
      const obj = host.getObjective ? host.getObjective() : '';
      const settlement = s.fusion.recentSettlement;
      const inApt = s.map === 'apartment';
      const mgr = (id, title, desc) => `<button class="fu-card-btn" data-action="fusion" data-op="guide" data-modal="${id}" ${inApt ? 'disabled' : ''}><strong>${title}</strong><span>${esc(desc)}</span><em>${inApt ? '先回到表世界，再去对应房屋' : '在畅通导航中查看「' + esc((GUIDE_BUILDINGS[id] || ['', '对应房屋'])[1]) + '」所在位置 →'}</em></button>`;
      const weapon = R.getWeapon(s);
      const lostList = s.fusion.lastLoss ? `最近损失：${esc(s.fusion.lastLoss.message)}` : '今晚暂无死亡损失记录。';
      return host.modalHead('第 ' + s.fusion.day + ' 日 · ' + info.phase + ' ' + info.text, '现实休整 · 今日待办', '昼夜窗口：06:00–23:59 白昼 / 00:00–04:00 午夜黑盒 · 按 Y 随时回看', true) +
        `<div class="modal-body fu-body">${nav('dayplan', s)}${resBox(s)}
        <p class="fu-guide-note"><b>这里只查看状态与今日待办，不能直接办理经营。</b> 事业、置业、车库、店铺、研发与档案都必须先走到对应房屋门口按 E 进入 3D 室内，再到柜台、展车、摄影机、终端或档案架旁按 E 办理；点下面的按钮只会在畅通导航里标出那栋房子所在的位置，不会直接传送；请自己沿路线走过去或预约打车。</p>
        <div class="fu-three">
          <section class="fu-panel"><h4>主线目标</h4><p class="fu-main-obj">${esc(obj)}</p><p class="fu-small">第 ${ch} 章 · 已找回拼图 ${host.patchesCount()} / 7 · 里世界死亡 ${s.nightDeathCount || 0} 次</p>
            <div class="fu-actions"><button class="ghost-btn small" data-action="fusion" data-op="guide" data-modal="archive" ${inApt ? 'disabled' : ''}>前往旧书店 · 整理档案（${R.archiveComplete(s)}%）</button><button class="ghost-btn small" data-action="fusion" data-op="guide" data-modal="bestiary" ${inApt ? 'disabled' : ''}>前往旧校舍 · 怪物图鉴</button></div>
            ${settlement ? `<button class="solid-btn small" data-action="fusion" data-op="open-settlement">查看最近结算 · 第 ${settlement.day} 夜</button>` : ''}
            ${s.fusion.lastLoss ? `<button class="ghost-btn small" data-action="fusion" data-op="open-loss">查看最近损失清单</button>` : ''}
          </section>
          <section class="fu-panel"><h4>经营地点（需亲自前往对应房屋）</h4><div class="fu-stack">
            ${mgr('career', '演员事业', '演技造诣 ' + R.actingGrade(s) + ' · 温情 ' + s.career.warm + ' / 残响 ' + s.career.resent)}
            ${mgr('estate', '置业与装修', hs.homeName + ' · 舒适 ' + hs.comfort + ' / 安防 ' + hs.security + ' / 灵性 ' + hs.spiritual)}
            ${mgr('vehicle', '车库与出行', s.vehicle.owned ? '车辆：' + ((D.VEHICLES.find(x => x.id === s.vehicle.owned) || {}).name || '') : '尚未购车')}
            ${mgr('shop-store', '店铺与公司', (s.company.registered ? '公司 Lv.' + s.company.level : s.company.stores.length ? '店铺 ' + s.company.stores.length + ' 家' : '尚未创业'))}
            ${mgr('research', '四系研发', '已解锁 ' + Object.values(s.research.levels || {}).reduce((a, b) => a + b, 0) + ' 级科技')}
          </div></section>
          <section class="fu-panel"><h4>入夜准备</h4>
            <ul class="fu-checklist">
              <li class="${(s.inventory.candle || 0) + (s.inventory.soup || 0) > 0 ? 'ok' : 'bad'}">消耗品：红烛 ×${s.inventory.candle || 0} · 安神汤 ×${s.inventory.soup || 0} · 招牌菜 ×${s.inventory.special || 0}</li>
              <li class="${weapon.id !== 'bare' ? 'ok' : 'bad'}">武器：${esc(weapon.def.name)} ${weapon.id !== 'bare' ? '· 耐久 ' + weapon.dur + ' / ' + weapon.def.durability : '· 徒手无武器'}</li>
              <li class="${R.hasRelic(s, 'residual_guard') || (s.flags.talisman_given && !s.flags.talisman_broken) ? 'ok' : 'bad'}">护身：${R.hasRelic(s, 'residual_guard') ? '残念守护' : (s.flags.talisman_given && !s.flags.talisman_broken) ? '孟诗的护身符' : '无'} · 烛光 ${Math.round(s.battery)}</li>
              <li class="${s.career.sp >= 30 ? 'ok' : 'bad'}">现实精神 ${s.career.sp} / ${s.career.spMax} · 恶念 ${s.attrs.evil} · 怨念活跃度 ${s.fusion.resentActivity}</li>
            </ul>
            <p class="fu-small">当前：${esc(info.countdownText)} · 黑盒窗口 24:00–04:00；滞留到 04:00 会被抹杀。</p>
            ${inApt ? '<p class="fu-note">你正在里世界。关闭面板继续探索；回 1044 按 E 使用头盔撤离。</p>' : `<div class="fu-actions"><button class="solid-btn small" data-action="fusion" data-op="wait-night">在出租屋休整至 23:55</button><button class="ghost-btn small" data-action="fusion" data-op="open" data-modal="prep">入夜准备清单</button></div>`}
            <p class="fu-small">${lostList}</p>
          </section>
        </div></div>`;
    }
    function prepHTML(s) {
      const weapon = R.getWeapon(s), info = R.clockInfo(s);
      return host.modalHead('入夜提醒 · ' + info.text, '黑盒开启之前', '23:30 自动提醒一次；缺项标红，但不阻止你出发。', true) +
        `<div class="modal-body fu-body"><div class="fu-prep-grid">
          <div class="fu-prep-card ${s.inventory.candle > 0 ? 'ok' : 'bad'}"><b>消耗品</b><span>红烛 ×${s.inventory.candle || 0} · 安神汤 ×${s.inventory.soup || 0} · 招牌菜 ×${s.inventory.special || 0} · 玻璃瓶 ${s.night.bottles}/9</span></div>
          <div class="fu-prep-card ${weapon.id !== 'bare' && weapon.dur > 0 ? 'ok' : 'bad'}"><b>装备耐久</b><span>${esc(weapon.def.name)} ${weapon.id !== 'bare' ? '· 耐久 ' + weapon.dur + '/' + weapon.def.durability : '· 未装备近战武器'}</span></div>
          <div class="fu-prep-card ${s.flags.talisman_given && !s.flags.talisman_broken ? 'ok' : 'bad'}"><b>护身道具</b><span>${s.flags.talisman_given && !s.flags.talisman_broken ? '孟诗的护身符在身' : '没有护身符'} · 手电烛光 ${Math.round(s.battery)}</span></div>
          <div class="fu-prep-card ${R.hasRelic(s, 'residual_guard') ? 'ok' : 'bad'}"><b>死亡保护</b><span>${R.hasRelic(s, 'residual_guard') ? '残念守护：少丢 1 件，属性扣减减半' : '无传世守护；死亡将丢失 2–4 件物品并扣 1–2 项属性'}</span></div>
        </div><p class="fu-note">${s.fusion.timeUnlocked ? '午夜窗口 00:00–04:00 开启；04:00 前必须从 1044 的头盔返回现实。' : '完成「看电视」并从里世界返回后，将解锁完整昼夜循环。'}</p><div class="fu-actions"><button class="solid-btn" data-action="fusion" data-op="close">准备好了，继续</button><button class="ghost-btn" data-action="fusion" data-op="open" data-modal="dayplan">打开今日待办</button></div></div>`;
    }
    function settlementHTML(m, s) {
      const st = m.settlement || s.fusion.recentSettlement;
      if (!st) return host.modalHead('夜晚结算', '还没有可查看的结算', '从一号公寓安全返回后，这里会生成一份完整结算。', true) + `<div class="modal-body fu-body"><button class="solid-btn" data-action="fusion" data-op="open" data-modal="dayplan">返回待办</button></div>`;
      const g = st.gains || {}, l = st.losses || {}, b = st.business;
      const permNames = { strBonus: '体力', mindBonus: '脑力', charmBonus: '魅力', luckBonus: '幸运' };
      return host.modalHead('第 ' + st.day + ' 夜 · 返回现实', st.blackbox ? '黑盒抹杀 · 强制结算' : '夜晚结算', '成功撤离回到现实时自动存档；永久后果不会回滚。', true) +
        `<div class="modal-body fu-body"><div class="fu-settlement">
          <section class="fu-panel gain"><h4>本次获得</h4><div class="fu-kv"><span>香火</span><b>+${g.currency || 0}</b><span>回响</span><b>+${g.echoes || 0}</b><span>温情碎片</span><b>+${g.warm || 0}</b><span>怨念残响</span><b>+${g.resent || 0}</b><span>击杀</span><b>${g.kills || 0}</b><span>死亡</span><b>${st.nightDeaths || 0}</b></div>
            ${(g.permanent || []).length ? `<p class="fu-small">带回现实的超凡属性：${g.permanent.map(x => esc(permNames[x.key] || x.key) + ' +' + x.amount).join('、')}</p>` : '<p class="fu-small">本次没有带回新的超凡属性。击杀精英、屠戮亡魂或完成高难度救赎可获取。</p>'}</section>
          <section class="fu-panel loss"><h4>本次损失</h4>${(l.items || []).length ? '<p class="fu-small">遗失物品：' + l.items.map(x => esc(x.label)).join('、') + '</p>' : '<p class="fu-small">无遗失物品。</p>'}${(l.attrs || []).length ? '<p class="fu-small">属性扣减：' + l.attrs.map(x => esc(x.name) + ' -' + x.amount).join('、') + '</p>' : '<p class="fu-small">无属性扣减。</p>'}${l.evilDelta ? `<p class="fu-small">恶念 +${l.evilDelta}</p>` : ''}${st.spLoss || st.twistedDrain ? `<p class="fu-small">现实精神损耗 -${st.spLoss || 0}${st.twistedDrain ? ' · 扭曲研发词条 -' + st.twistedDrain : ''}</p>` : ''}${(st.ephemeralDestroyed || []).length ? '<p class="fu-small">离开里世界销毁：' + st.ephemeralDestroyed.map(x => esc(x.name)).join('、') + '（蓝 / 紫诅咒武器不可带出）</p>' : ''}</section>
          <section class="fu-panel"><h4>现实变化与经营结算</h4>${(st.realChanges || []).map(x => `<p class="fu-small">${esc(x)}</p>`).join('')}${st.research ? `<p class="fu-small">研发：${st.research.active ? esc(st.research.name) + ' 还剩 ' + st.research.left + ' 夜' : esc(st.research.name) + ' 完成 → Lv.' + st.research.level + (st.research.twisted ? '（扭曲词条：每夜现实精神 -2）' : '')}</p>` : ''}${b ? `<div class="fu-business-lines">${(b.lines || []).map(x => `<span>${esc(x)}</span>`).join('')}${(b.events || []).map(x => `<span class="bad">${esc(x)}</span>`).join('')}${b.net !== undefined ? `<b>经营净现金流 ${b.net >= 0 ? '+' : ''}${fmt(b.net)}</b>` : ''}</div>` : ''}</section>
        </div><div class="fu-actions"><button class="solid-btn" data-action="fusion" data-op="open" data-modal="dayplan">开始新一天 · 今日待办</button><button class="ghost-btn" data-action="fusion" data-op="open" data-modal="bestiary">查看图鉴 / 战报</button><button class="ghost-btn" data-action="fusion" data-op="close">继续探索</button></div></div>`;
    }
    function deathLossHTML(m, s) {
      const loss = m.loss || s.fusion.lastLoss;
      if (!loss) return host.modalHead('黑盒的代价', '暂无损失记录', '里世界的死亡会留下永久代价，但不会清空主线进度。', true) + `<div class="modal-body fu-body"><button class="solid-btn" data-action="fusion" data-op="open" data-modal="dayplan">返回待办</button></div>`;
      return host.modalHead('永久后果 · 已写入存档', loss.blackbox ? '黑盒抹杀损失清单' : '里世界死亡损失清单', loss.message || '', true) +
        `<div class="modal-body fu-body"><div class="fu-panel loss"><h4>遗失物品（${(loss.itemsLost || []).length}）</h4>${(loss.itemsLost || []).length ? `<ul class="fu-checklist">${loss.itemsLost.map(x => `<li class="bad">${esc(x.label)}</li>`).join('')}</ul>` : '<p class="fu-small">没有遗失物品。</p>'}<h4>永久属性扣减</h4>${(loss.attrsLost || []).length ? `<ul class="fu-checklist">${loss.attrsLost.map(x => `<li class="bad">${esc(x.name)} -${x.amount}（${x.before} → ${x.after}）</li>`).join('')}</ul>` : '<p class="fu-small">没有属性被扣减。</p>'}<p class="fu-small">恶念 +${loss.evilGain || 0}。拼图、主线文书与剧情信物不会被随机掉落。</p>${(loss.permanent || []).length ? `<h4>现实连锁</h4><ul class="fu-checklist">${loss.permanent.map(x => `<li class="bad">${esc(x)}</li>`).join('')}</ul>` : ''}</div><div class="fu-actions"><button class="solid-btn" data-action="fusion" data-op="open" data-modal="dayplan">返回今日待办</button><button class="ghost-btn" data-action="fusion" data-op="close">继续探索</button></div></div>`;
    }
    function careerHTML(m, s) {
      const grade = R.actingGrade(s), roleId = view.careerRole || 'extra';
      const rolesHTML = D.CAREER_ROLES.map(role => {
        const st = R.roleStatus(s, role.id);
        return `<button class="fu-role ${role.id === roleId ? 'active' : ''}" data-action="fusion" data-op="career-role" data-role="${role.id}"><strong>${esc(role.name)}</strong><small>造诣 ≥${role.threshold} · 口碑 ≥${role.repReq}</small><small>片酬 ${fmt(role.pay[0])}–${fmt(role.pay[1])} C${role.materialCost ? ' · 素材 ×' + role.materialCost : ''}</small><em class="${st.ok ? 'ok' : 'bad'}">${st.ok ? '可试镜' : esc(st.reason)}</em></button>`;
      }).join('');
      const exps = D.CAREER_EXPRESSIONS.map(ex => {
        const pv = R.auditionPreview(s, roleId, ex.id);
        const role = D.CAREER_ROLES.find(r => r.id === roleId);
        const evil = ex.genre === 'villain';
        const enough = role.materialCost === 0 || (evil ? s.career.resent : s.career.warm) >= role.materialCost;
        const blocked = R.roleStatus(s, roleId).ok;
        return `<button class="fu-exp ${evil ? 'villain' : ''}" data-action="fusion" data-op="audition" data-role="${roleId}" data-expr="${ex.id}" ${(!blocked || !enough) ? 'disabled' : ''}><strong>${esc(ex.name)} <small>${evil ? '消耗怨念残响' : '消耗温情 / 不收素材'}</small></strong><span>${esc(ex.desc)}</span><em>预估成功度 ${pv.score} · ${esc(pv.result)}</em></button>`;
      }).join('');
      const last = s.career.lastResult;
      return host.modalHead('现实经营 · 第 ' + s.fusion.day + ' 日', '演员事业', '把里世界的情绪经历变成演技资本；每天只能试镜一次。', true) +
        `<div class="modal-body fu-body">${nav('career', s)}${resBox(s)}<div class="fu-career">
          <section class="fu-panel"><h4>演技造诣 ${grade} · 口碑 ${s.career.rep} · 公众形象 ${s.career.pub}</h4><div class="fu-role-list">${rolesHTML}</div></section>
          <section class="fu-panel"><h4>选择情绪表达 · ${esc((D.CAREER_ROLES.find(r => r.id === roleId) || {}).name || '')}</h4><div class="fu-exp-list">${exps}</div>
            <p class="fu-small">${s.career.pub < 0 ? '公众形象为负：温情 / 正剧剧本已拒绝邀约，只能接反派类角色。' : '温情正剧可缓慢抬升口碑与公众形象；反派急涨演技但持续压低公众形象、提高警戒。'}</p>
            <p class="fu-small">连续 3 次使用怨念残响演戏会触发舆论风波（公众形象 -8、口碑 -3、警戒 +5）。已连续：${s.career.resentUses || 0} / 3 · 舆论风波 ${s.career.scandal || 0} 次。</p>
            ${last ? `<div class="fu-result"><b>上一次：${esc(last.roleName)} · ${esc(last.expression)} · ${esc(last.grade)}</b><span>${esc(last.text)} · 成功度 ${last.score}</span></div>` : ''}
          </section></div></div>`;
    }
    function estateHTML(s) {
      const hs = R.housingScores(s), re = s.realEstate, ch = R.chapterOf(s);
      const homes = Object.entries(D.HOMES).filter(([id]) => id !== 'rental').map(([id, h]) => {
        const owned = re.home === id, can = ch >= 2 && s.career.cash >= h.cost && !owned;
        return `<div class="fu-item-card ${owned ? 'owned' : ''}"><div class="fu-card-head"><b>${esc(h.name)}</b><span>${fmt(h.cost)} 现金</span></div><p>${esc(h.desc)}</p><small>舒适 ${h.comfort} · 安防 ${h.security} · 灵性 ${h.spiritual} · 第 ${h.chapter} 章起</small><button class="ghost-btn small" data-action="fusion" data-op="buy-home" data-id="${id}" ${can ? '' : 'disabled'}>${owned ? '当前居所' : ch < 2 ? '第二章开放' : can ? '购入并搬入' : '现金不足'}</button></div>`;
      }).join('');
      const furn = Object.entries(D.FURNITURE).map(([id, f]) => {
        const n = re.furniture[id] || 0, can = n < f.cap && s.career.cash >= f.cost;
        return `<div class="fu-item-card"><div class="fu-card-head"><b>${f.glyph} ${esc(f.name)}</b><span>${fmt(f.cost)} 现金</span></div><p>${esc(f.effect)}</p><small>已摆放 ${n} / ${f.cap}</small><button class="ghost-btn small" data-action="fusion" data-op="buy-furniture" data-cat="${id}" ${can ? '' : 'disabled'}>${n >= f.cap ? '已达上限' : can ? '购入摆放' : '现金不足'}</button></div>`;
      }).join('');
      const rentNext = (re.rentalTier || 0) + 1, rentCost = [0, 300, 500, 700][rentNext];
      const rent = re.home === 'rental' ? `<div class="fu-panel"><h4>出租屋基础改造 · 第 ${re.rentalTier || 0} / 3 档</h4><p class="fu-small">每档舒适 +2、安防 +1，三档累计投入 1500 现金。改造后舒适度达到 10 左右，可开始获得开局精神上限加成。</p><button class="ghost-btn small" data-action="fusion" data-op="rental-upgrade" ${rentNext <= 3 && s.career.cash >= rentCost ? '' : 'disabled'}>${rentNext > 3 ? '已完成全部基础改造' : '下一档 · ' + rentCost + ' 现金'}</button></div>` : '';
      const secNext = (re.secretRoom || 0) + 1, secCost = secNext === 1 ? 1500 : 3000;
      return host.modalHead('现实经营 · 居所', '置业与装修', '舒适 / 安防 / 灵性互相牵制；灵性过高会看到幻影，需要密室与安防平衡。', true) +
        `<div class="modal-body fu-body">${nav('estate', s)}${resBox(s)}<div class="fu-two">
          <section class="fu-panel"><h4>居室三维评分 · ${esc(hs.homeName)}</h4>${bar('舒适度', hs.comfort, 100, 'warm')}${bar('安防度', Math.min(100, hs.security), 100, 'cold')}${bar('灵性度', hs.spiritual, 100, 'wraith')}
          <p class="fu-small">开局精神上限加成：+${hs.comfortBonus}（上限 15）· 道具效果增幅：+${Math.round(hs.itemBonus * 100)}% · 灵性反噬阈值：${hs.backlashThreshold} · 档案洞察：${R.insightValue(s)}（${R.insightTier(s).label}）</p>${rent}
          <div class="fu-panel inner"><h4>私人密室 · Lv.${re.secretRoom || 0} / 2</h4><p class="fu-small">${re.home === 'rental' ? '租房无法建造密室。购入商品房或老宅后可建，用来存放危险记忆物证、提高灵性反噬阈值与洞察。' : '每级提高灵性反噬阈值 +5、洞察 +3，并降低反噬概率 15%。'}</p><button class="ghost-btn small" data-action="fusion" data-op="secret-room" ${re.home !== 'rental' && secNext <= 2 && s.career.cash >= secCost ? '' : 'disabled'}>${secNext > 2 ? '已满级' : re.home === 'rental' ? '需要先购房' : '建造 Lv.' + secNext + ' · ' + secCost + ' 现金'}</button></div>
          </section>
          <section class="fu-panel"><h4>家具配置</h4><div class="fu-card-grid">${furn}</div><p class="fu-note">安防上限可被研发「居所加固」提高；怨念 / 血色残响不可用于家居摆件。</p></section>
        </div><section class="fu-panel"><h4>房产方案</h4><div class="fu-card-grid">${homes}</div>${ch < 2 ? lockNote('第二章后才开放购房（完成「看电视」并解锁昼夜循环）') : ''}</section></div>`;
    }
    function vehicleHTML(s) {
      const v = s.vehicle, ownedDef = D.VEHICLES.find(x => x.id === v.owned), vs = R.vehicleScore(s), ch = R.chapterOf(s);
      const buyCards = D.VEHICLES.map((def, i) => {
        const need = def.id === 'commuter' ? 2 : def.id === 'safe' ? 3 : 4;
        const owned = v.owned === def.id, can = ch >= need && s.career.cash >= def.cost && !owned;
        return `<div class="fu-item-card ${owned ? 'owned' : ''}"><div class="fu-card-head"><b>${esc(def.name)}</b><span>${fmt(def.cost)} 现金</span></div><p>${esc(def.desc)}</p><small>极速 ${def.stats.speed} · 加速 ${def.stats.accel} · 操控 ${def.stats.handling} · 隐蔽 ${def.stats.stealth} · 防护 ${def.stats.protection}</small><button class="ghost-btn small" data-action="fusion" data-op="buy-vehicle" data-id="${def.id}" ${can ? '' : 'disabled'}>${owned ? '当前座驾' : ch < need ? '第 ' + need + ' 章开放' : can ? '购车' : '现金不足'}</button></div>`;
      }).join('');
      const mods = D.VEHICLE_MODS.map(mod => {
        const lv = v.mods[mod.id] || 0, cost = mod.cost * (lv + 1), can = v.owned && lv < 3 && s.career.cash >= cost;
        return `<div class="fu-item-card"><div class="fu-card-head"><b>${esc(mod.name)} · Lv.${lv}/3</b><span>${fmt(cost)} 现金</span></div><p>${esc(mod.effect)}</p><button class="ghost-btn small" data-action="fusion" data-op="vehicle-mod" data-mod="${mod.id}" ${can ? '' : 'disabled'}>${!v.owned ? '需要先购车' : lv >= 3 ? '已满级' : can ? '改装升级' : '现金不足'}</button></div>`;
      }).join('');
      const destinations = Object.entries(R.COMMUTE_SPOTS).map(([id, d]) => `<button class="ghost-btn small" data-action="fusion" data-op="commute" data-dest="${id}" ${v.owned ? '' : 'disabled'}>${esc(d.name)}</button>`).join('');
      const districts = D.DISTRICTS.map(d => `<div class="fu-item-card ${ch >= d.chapter ? 'owned' : ''}"><div class="fu-card-head"><b>${esc(d.name)}</b><span>${ch >= d.chapter ? '已开放' : '第 ' + d.chapter + ' 章开放'}</span></div><p>${esc(d.desc)}</p></div>`).join('');
      const owned = v.owned ? `<section class="fu-panel"><h4>${esc(ownedDef.name)} · 耐久 ${v.condition}% · 燃油 ${v.fuel}%</h4>${bar('极速 / 加速', (v.mods.engine || 0) * 15 + (ownedDef.id === 'performance' ? 70 : ownedDef.id === 'safe' ? 42 : 28), 100, 'warm')}${bar('隐蔽 / 防护', vs.stealth + vs.protection, 100, 'cold')}
        <div class="fu-actions"><button class="ghost-btn small" data-action="fusion" data-op="vehicle-service" data-mode="fuel" ${v.fuel >= 100 ? 'disabled' : ''}>加油 · 80 现金</button><button class="ghost-btn small" data-action="fusion" data-op="vehicle-service" data-mode="repair" ${v.condition >= 100 ? 'disabled' : ''}>保养 · 200 现金</button><button class="solid-btn small" data-action="fusion" data-op="drive-start" ${v.fuel >= 5 && v.condition > 0 ? '' : 'disabled'}>亲自驾驶（3D 城区试驾）</button></div>
        <h4 style="margin-top:12px">城区出行 · 畅通导航 / 亲自驾驶</h4><div class="fu-actions">${destinations}</div><p class="fu-note">不再一键传送：点地点只会打开畅通导航标出它所在的位置，可叫车或按路线走过去；也可以在街道上使用驾驶模式亲自开车前往。车辆只服务现实通勤、撤离与物证转运，不直接换算成里世界战斗属性。</p></section>` : '<section class="fu-panel"><h4>还没有车辆</h4><p class="fu-small">购车后可在城区道路上驾驶：油门 / 转向 / 刹车 / 手刹漂移；也可以随时打开手机畅通导航叫车或查看步行路线。</p></section>';
      return host.modalHead('现实经营 · 车库', '车辆与城区出行', '通勤代步车第 2 章开放；改装安全车第 3 章；高性能车第 4 章。', true) +
        `<div class="modal-body fu-body">${nav('vehicle', s)}${resBox(s)}${owned}<section class="fu-panel"><h4>在售车型</h4><div class="fu-card-grid">${buyCards}</div>${ch < 2 ? lockNote('购车与出行在第 2 章开放。') : ''}</section><section class="fu-panel"><h4>改装件</h4><div class="fu-card-grid">${mods}</div></section><section class="fu-panel"><h4>城区片区开放</h4><div class="fu-card-grid">${districts}</div><p class="fu-note">五片区已按同一 6000×3000 路网建成 3D 城区：购车后点「亲自驾驶」直接进入同一 Three.js 世界（北街、邻里大道、文化大道、城郊环路与四条纵路均可行驶）。仅当 WebGL 不可用时才回退到 Canvas 2D 俯视驾驶。跨区出行会消耗燃油与游戏时间。</p></section></div>`;
    }
    function shopStoreHTML(s) {
      const c = s.company, cfg = R.companyLevelConfig(s), ch = R.chapterOf(s);
      const stores = D.STORES.map(def => {
        const st = c.stores.find(x => x.id === def.id);
        if (st) return `<div class="fu-item-card owned"><div class="fu-card-head"><b>${esc(def.name)} · Lv.${st.level}</b><span>基础营收 ${def.baseRevenue}/夜</span></div><p>${esc(def.desc)}</p><small>运营成本 ${def.operating}/夜 · 风险 ${def.risk}</small><button class="ghost-btn small" data-action="fusion" data-op="upgrade-store" data-id="${def.id}" ${st.level >= 3 ? 'disabled' : ''}>${st.level >= 3 ? '最高规模' : '扩店升级'}</button></div>`;
        const can = ch >= 4 && s.career.cash >= def.cost;
        return `<div class="fu-item-card"><div class="fu-card-head"><b>${esc(def.name)}</b><span>启动 ${fmt(def.cost)} 现金</span></div><p>${esc(def.desc)}</p><small>基础营收 ${def.baseRevenue}/夜 · 运营 ${def.operating}/夜 · 风险 ${def.risk}</small><button class="ghost-btn small" data-action="fusion" data-op="open-store" data-id="${def.id}" ${can ? '' : 'disabled'}>${ch < 4 ? '第 4 章开放' : can ? '投入开张' : '启动资金不足'}</button></div>`;
      }).join('');
      const reg = c.registered
        ? `<span class="fu-badge ok">${esc(cfg.name)} · 部门位 ${cfg.deptSlots} · 雇员 ${c.employees.length}/${cfg.employeeCap} · 项目并行 ${cfg.projectSlots} · 研发系数 ×${cfg.researchMul}</span><button class="ghost-btn small" data-action="fusion" data-op="upgrade-company" ${R.companyUpgradeStatus(s).ok ? '' : 'disabled'}>${R.companyUpgradeStatus(s).ok ? '升级公司 → ' + R.companyUpgradeStatus(s).nextName : '升级条件不足'}</button>`
        : `<button class="solid-btn small" data-action="fusion" data-op="register-company" ${ch >= 4 && c.stores.length && s.career.cash >= 5000 ? '' : 'disabled'}>注册公司 · 5000 现金</button>`;
      const depts = D.DEPARTMENTS.map(d => {
        const on = c.departments.includes(d.id), can = c.registered && !on && c.departments.length < cfg.deptSlots && s.career.cash >= 500;
        return `<button class="fu-dept ${on ? 'on' : ''}" data-action="fusion" data-op="add-dept" data-dept="${d.id}" ${can ? '' : 'disabled'}><strong>${esc(d.name)}</strong><small>${esc(d.desc)}</small><em>${on ? '已设立' : '筹备 500 现金'}</em></button>`;
      }).join('');
      const emps = D.EMPLOYEES.map(def => {
        const can = c.stores.length && s.career.cash >= def.hire && c.employees.length < R.employeeCap(s) && (def.role !== 'researcher' || c.registered);
        return `<button class="fu-dept" data-action="fusion" data-op="hire" data-role="${def.role}" ${can ? '' : 'disabled'}><strong>${esc(def.name)} · 每夜薪资 ${def.salary}</strong><small>${esc(def.desc)}</small><em>${!c.stores.length ? '先开店' : def.role === 'researcher' && !c.registered ? '需公司平台' : c.employees.length >= R.employeeCap(s) ? '雇员已满' : can ? '招聘培训 ' + def.hire + ' 现金' : '现金不足'}</em></button>`;
      }).join('');
      const empList = c.employees.map(e => `<div class="fu-row"><span>${esc(e.name)} · 技能 ${e.skill} · 忠诚 ${e.loyalty}</span><button class="tiny-btn" data-action="fusion" data-op="dismiss" data-uid="${e.uid}">解雇</button></div>`).join('') || '<p class="fu-small">还没有雇员。</p>';
      const projects = D.PROJECTS.map(def => {
        const can = c.registered && c.projects.length < cfg.projectSlots && s.career.cash >= def.cost;
        return `<button class="ghost-btn small" data-action="fusion" data-op="start-project" data-id="${def.id}" ${can ? '' : 'disabled'}>${def.name} · 垫资 ${def.cost} · ${def.nights} 夜 · 基础营收 ${def.base}</button>`;
      }).join('');
      const projList = c.projects.map(p => `<div class="fu-row"><span>${esc(p.name)} · 还剩 ${p.nightsLeft} 夜 · 基础营收 ${p.base}</span></div>`).join('') || '<p class="fu-small">无在研项目。</p>';
      const last = c.lastReport;
      return host.modalHead('现实经营 · 店铺与公司', '创业、雇员与项目流水线', '开店不是挂机躺赚：需应对风险事件、薪资、失窃与破产。', true) +
        `<div class="modal-body fu-body">${nav('shop-store', s)}${resBox(s)}
        <section class="fu-panel"><h4>公司状态</h4><div class="fu-actions">${reg}</div>${ch < 4 ? lockNote('开店创业在第 4 章开放（完成镜神的游戏 / 探索六楼后）。') : ''}<p class="fu-small">月营收 ${fmt(c.monthRevenue)} · 累计营收 ${fmt(c.totalRevenue)} · 连续负现金流 ${c.negativeNights || 0} / 3 夜 · 破产次数 ${c.bankruptcies || 0}</p>${!c.registered && R.companyUpgradeStatus(s).reason ? `<p class="fu-small">${esc(R.companyUpgradeStatus(s).reason)}</p>` : ''}</section>
        <section class="fu-panel"><h4>店铺方向</h4><div class="fu-card-grid">${stores}</div></section>
        <div class="fu-two"><section class="fu-panel"><h4>部门 · ${c.departments.length}/${cfg.deptSlots}</h4><div class="fu-dept-grid">${depts}</div></section>
        <section class="fu-panel"><h4>雇员 · ${c.employees.length}/${R.employeeCap(s)}</h4><div class="fu-dept-grid">${emps}</div><div class="fu-rows">${empList}</div></section></div>
        <section class="fu-panel"><h4>项目流水线 · ${c.projects.length}/${cfg.projectSlots}</h4><div class="fu-actions">${projects}</div><div class="fu-rows">${projList}</div></section>
        ${last ? `<section class="fu-panel"><h4>最近经营结算 · 净 ${last.net >= 0 ? '+' : ''}${fmt(last.net)}</h4>${(last.lines || []).map(x => `<p class="fu-small">${esc(x)}</p>`).join('')}${(last.events || []).map(x => `<p class="fu-small bad">${esc(x)}</p>`).join('')}</section>` : ''}
        </div>`;
    }
    function researchHTML(s) {
      const active = s.research.active, activeDef = active ? D.RESEARCH.find(r => r.id === active.id) : null;
      const rb = R.researchBonuses(s);
      const series = [...new Set(D.RESEARCH.map(r => r.series))];
      const cols = series.map(se => `<section class="fu-panel fu-research-col"><h4>${esc(se)}</h4>${D.RESEARCH.filter(r => r.series === se).map(def => {
        const st = R.researchStatus(s, def.id), lv = R.researchLevel(s, def.id), maxed = lv >= def.max;
        return `<div class="fu-tech ${maxed ? 'done' : st.ok ? 'can' : 'locked'}"><div class="fu-card-head"><b>${def.id} ${esc(def.name)}</b><span>Lv.${lv}/${def.max}</span></div><p>${esc(def.effect)}</p><small>${fmt(def.cash)} 现金 · ${def.intel} 情报 · ${def.nights} 夜${def.prereq ? ' · 前置 ' + def.prereq : ''}</small><div class="fu-tech-actions">${maxed ? '<em class="ok">已完成</em>' : `<button class="tiny-btn" data-action="fusion" data-op="start-research" data-id="${def.id}" ${st.ok ? '' : 'disabled'}>${st.ok ? '开始研发' : '条件不足'}</button><button class="tiny-btn" data-action="fusion" data-op="start-research-resent" data-id="${def.id}" ${st.ok && s.career.resent >= 3 ? '' : 'disabled'}>残响加速（-1 夜，风险）</button>`}</div>${!maxed && !st.ok ? `<em class="fu-tech-reason">${esc(st.reason)}</em>` : ''}</div>`;
      }).join('')}</section>`).join('');
      return host.modalHead('现实经营 · 研发', '四系科技树', '成果在下次进入里世界时生效；不能凭空生成橙装，只强化已获得的力量。', true) +
        `<div class="modal-body fu-body">${nav('research', s)}${resBox(s)}
        <section class="fu-panel"><h4>在研项目</h4>${active ? `<p><b>${esc(activeDef.name)}</b> · 还需 ${active.left} 夜${active.twisted ? ' · <span class="bad">扭曲词条：每夜现实精神 -2</span>' : ''}</p>` : '<p class="fu-small">暂无在研项目。每完成一个里世界夜晚，项目推进 1 夜；研发部与研发员可加快进度。</p>'}
        <p class="fu-small">当前研发加成：武器伤害 +${Math.round(rb.engDamage * 100)}% · 耐久损耗 ×${rb.durabilitySave.toFixed(2)} · 道具效果 +${Math.round(rb.itemBonus * 100)}% · 开局精神 +${rb.extraSanity} · 洞察 +${rb.insightBonus}${rb.scan ? '（生物扫描）' : ''} · 反跟踪 -${Math.round(rb.riskReduce * 100)}%</p></section>
        <div class="fu-research-grid">${cols}</div></div>`;
    }
    function archiveHTML(s) {
      const items = R.archiveItems(s), pct = R.archiveComplete(s), tier = R.archiveTier(pct), insight = R.insightTier(s);
      const group = kind => items.filter(x => x.kind === kind).map(x => {
        const stateTag = x.destroyed ? '物证已毁坏' : !x.discovered ? '尚未发现' : x.filed ? '已归档' : '待归档';
        const cls = x.destroyed ? 'destroyed' : x.filed ? 'filed' : x.discovered ? 'pending' : 'hidden';
        return `<div class="fu-evidence ${cls}"><div><strong>${x.discovered || x.destroyed ? esc(x.title) : '？？？'}</strong><small>${esc(x.from)} · ${stateTag}</small>${x.destroyed ? '<em>关键物证已被毁坏，部分真相永远遗失</em>' : ''}</div>${x.discovered && !x.destroyed && !x.filed ? `<button class="solid-btn small" data-action="fusion" data-op="file-evidence" data-key="${x.key}">手动归档</button>` : x.filed ? '<span class="fu-badge ok">已入柜</span>' : ''}</div>`;
      }).join('');
      return host.modalHead('调查卷宗 · 档案库', '档案墙 · ' + tier, '不提供一键自动整理：每份物证、回响与拼图都要你亲手归档。', true) +
        `<div class="modal-body fu-body">${nav('archive', s)}<section class="fu-panel"><h4>卷宗完整度 ${pct}% · ${tier} · 洞察 ${insight.value}（${insight.label}）</h4>${bar('档案完整度', pct, 100, 'warm')}<p class="fu-small">${esc(insight.desc)} 当前证据 ${items.filter(x => x.discovered).length}/${items.length} 发现 · ${items.filter(x => x.filed).length} 归档 · ${items.filter(x => x.destroyed).length} 已毁坏。</p></section>
        <section class="fu-panel"><h4>证据与文书</h4><div class="fu-evidence-list">${group('doc')}</div></section>
        <section class="fu-panel"><h4>拼图物证</h4><div class="fu-evidence-list">${group('patch')}</div></section>
        <section class="fu-panel"><h4>回响录音</h4><div class="fu-evidence-list compact">${group('echo')}</div></section></div>`;
    }
    function bestiaryHTML(s) {
      const b = s.bestiary || {}, ins = R.insightTier(s);
      if (!view.bestiaryId) view.bestiaryId = (D.ENEMIES.find(e => b[e.id] && b[e.id].unlocked) || D.ENEMIES[0]).id;
      const sel = D.ENEMY_MAP[view.bestiaryId] || D.ENEMIES[0], sb = b[sel.id];
      const detail = sb && sb.unlocked
        ? `<div class="fu-card-head"><h4>${sel.no}. ${esc(sel.name)} <small>${esc(sel.level)} · ${esc(sel.tier)} · ${sel.category === 'specter' ? '悲剧亡魂' : '外来畸变'}</small></h4><span>${sb.kills} 击杀 / 遭遇 ${sb.seen}</span></div><p>${esc(sel.desc)}</p><div class="fu-two inner"><div><b>机制</b><ul>${sel.mechanics.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div><b>弱点与情报</b><p>${esc(sel.weakness)}</p><p class="fu-small">耐久 ${sel.hp} · 精神伤害 ${sel.baseDmg} · 防御 ${sel.defCoeff} · 护盾 ${sel.shieldDurability || 0}</p><p class="fu-small">分布楼层：${sel.floor.join('、')}F · 解锁：${esc(sel.unlock)}</p></div></div>`
        : `<div class="fu-card-head"><h4>未知异常</h4><span>尚未获得足够情报</span></div><p>${sb ? '已遭遇 ' + sb.seen + ' 次，但图鉴尚未解锁：' : '还未遭遇过这只怪物。'}${esc(sel.unlock || '继续探索')}</p><p class="fu-small">当前洞察：${ins.value}（${ins.label}）· ${esc(ins.desc)}</p>`;
      const cards = D.ENEMIES.map(e => {
        const x = b[e.id], on = x && x.unlocked;
        return `<button class="fu-beast ${view.bestiaryId === e.id ? 'active' : ''} ${on ? 'unlocked' : 'unknown'}" data-action="fusion" data-op="bestiary-select" data-id="${e.id}"><span class="fu-beast-no">${String(e.no).padStart(2, '0')}</span><strong>${on ? esc(e.name) : '？？？'}</strong><small>${esc(e.tier)} · ${esc(e.level)}</small><em>${on ? '已解锁' : x ? '遭遇 ' + x.seen + ' 次' : '未知'}</em></button>`;
      }).join('');
      return host.modalHead('调查卷宗 · 怪物图鉴', '已识别 ' + D.ENEMIES.filter(e => b[e.id] && b[e.id].unlocked).length + ' / ' + D.ENEMIES.length, '遭遇后可在战场头顶看到姓名、血条与护盾；完整数值与弱点仅收录在图鉴中。', true) +
        `<div class="modal-body fu-body">${nav('bestiary', s)}<section class="fu-panel fu-beast-detail">${detail}</section><div class="fu-beast-grid">${cards}</div>
        <section class="fu-panel"><h4>最近战报</h4>${(s.killedEnemyIds || []).length ? `<p class="fu-small">已记录击杀 ${s.killedEnemyIds.length} 条 · 击杀总数 ${s.stats.kills || 0} · 精英 ${s.stats.elites || 0} · BOSS ${s.stats.bosses || 0} · 屠戮 ${s.stats.slaughters || 0}</p><p class="fu-small">最近记录：${esc(s.killedEnemyIds.slice(-3).join(' / '))}</p>` : '<p class="fu-small">尚无战报。第一次挥刀之前，先看清楚它是什么。</p>'}</section></div>`;
    }

    function modalHTML(m, s) {
      if (!m) return '';
      switch (m.type) {
        case 'dayplan': return dayplanHTML(m, s);
        case 'prep': return prepHTML(s);
        case 'settlement': return settlementHTML(m, s);
        case 'deathLoss': return deathLossHTML(m, s);
        case 'career': return careerHTML(m, s);
        case 'estate': return estateHTML(s);
        case 'vehicle': return vehicleHTML(s);
        case 'shop-store': return shopStoreHTML(s);
        case 'research': return researchHTML(s);
        case 'archive': return archiveHTML(s);
        case 'bestiary': return bestiaryHTML(s);
        default: return '';
      }
    }

    function handleAction(btn, m) {
      const s = host.getState(), ui = host.getUi(), op = btn.dataset.op || '';
      const done = (res, okKind) => {
        if (!res) return;
        if (res.ok === false) { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast(res.reason || '无法执行', 'red'); }
        else { host.audio && host.audio.ui && host.audio.ui(okKind || 'click'); if (res.text || res.message) host.toast(res.text || res.message, okKind || 'teal', ''); host.save(false); }
        host.updateHUD(true);
        if (ui.modal) host.renderModal();
      };
      if (op === 'close') { host.closeModal(); return; }
      // 所有经营/归档“办理”动作：必须身处提供该功能的房屋室内（大厅待办点文字不再直接完成任何经营）
      const needPanel = OP_PANEL[op];
      if (needPanel && !panelAllowedHere(needPanel, s)) {
        const gd = GUIDE_BUILDINGS[needPanel] || ['', '对应房屋'];
        host.audio && host.audio.ui && host.audio.ui('deny');
        host.toast('这里不能办理 · 请前往对应房屋室内', 'amber', '请到「' + gd[1] + '」室内，走到柜台/展车/摄影机/终端/档案架旁按 E 办理。');
        return;
      }
      if (op === 'guide') {
        const target = btn.dataset.modal, gd = GUIDE_BUILDINGS[target];
        if (!gd) { host.toast('无法定位该地点', 'red'); return; }
        if (s.map === 'apartment') { host.toast('这里去不了', 'amber', '先从里世界回到表世界，再去对应房屋。'); return; }
        // BUILD 4.9：不再直接传送到室内——打开畅通导航指出位置，走路或打车前往
        if (host.openNavTo && GUIDE_STOP[target]) { host.openNavTo(GUIDE_STOP[target], gd[1]); return; }
        host.toast('地点：' + gd[1], 'teal', '打开手机畅通导航可查看路线，走过去或打车前往。'); return;
      }
      if (op === 'open') {
        const target = btn.dataset.modal;
        const overview = ['dayplan', 'prep', 'settlement', 'deathLoss'].includes(target);
        if (!overview && !panelAllowedHere(target, s)) { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast('需要前往对应房屋室内', 'amber', '从待办/面板上方点「前往 · 地点」，或走到对应房屋门口按 E 进入室内后再办理。'); return; }
        host.openModal({ type: target }); return;
      }
      if (op === 'open-settlement') { host.openModal({ type: 'settlement', settlement: s.fusion.recentSettlement }); return; }
      if (op === 'open-loss') { host.openModal({ type: 'deathLoss', loss: s.fusion.lastLoss }); return; }
      if (op === 'wait-night') {
        const res = R.waitForNight(s);
        if (res.ok) { host.toast('已休整至 23:55', 'teal', '距午夜黑盒开启还有 5 分钟。按 Y 检查入夜准备。'); host.save(false); host.updateHUD(true); host.closeModal(); }
        else { host.toast(res.reason, 'amber'); }
        return;
      }
      if (op === 'career-role') { view.careerRole = btn.dataset.role || 'extra'; host.renderModal(); return; }
      if (op === 'audition') {
        const res = R.performAudition(s, btn.dataset.role, btn.dataset.expr);
        if (res.ok) { host.audio && host.audio.ui && host.audio.ui(res.grade === '失败' ? 'fail' : 'good'); host.toast(res.grade + ' · ' + res.roleName, res.grade === '失败' ? 'red' : res.grade === '勉强过关' ? 'amber' : 'gold', res.text); host.save(false); host.updateHUD(true); host.renderModal(); }
        else { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast(res.reason, 'red'); }
        return;
      }
      if (op === 'buy-furniture') { done(R.buyFurniture(s, btn.dataset.cat), 'good'); return; }
      if (op === 'buy-home') { done(R.buyHome(s, btn.dataset.id), 'good'); return; }
      if (op === 'rental-upgrade') { done(R.upgradeRental(s), 'good'); return; }
      if (op === 'secret-room') { done(R.buildSecretRoom(s), 'good'); return; }
      if (op === 'buy-vehicle') { done(R.buyVehicle(s, btn.dataset.id), 'good'); return; }
      if (op === 'vehicle-mod') { done(R.upgradeVehicleMod(s, btn.dataset.mod), 'good'); return; }
      if (op === 'vehicle-service') { done(R.serviceVehicle(s, btn.dataset.mode), 'good'); return; }
      if (op === 'commute') {
        // BUILD 4.9：不再一键传送/扣油扣时；改为打开畅通导航标出地标所在片区，由玩家打车或亲自走过去
        const dest = R.COMMUTE_SPOTS[btn.dataset.dest]; if (!dest) { host.toast('未知目的地', 'red'); return; }
        if (host.openNavTo) { host.openNavTo('home', dest.name); return; }
        host.toast('地点：' + dest.name, 'teal', '请沿北街步行或打车前往。'); return;
      }
      if (op === 'drive-start') { host.closeModal(true); if (host.startDriving) host.startDriving(); else host.toast('驾驶模块未加载', 'red'); return; }
      if (op === 'drive-exit') { if (host.stopDriving) host.stopDriving(); else host.closeModal(); return; }
      if (op === 'open-store') { done(R.openStore(s, btn.dataset.id), 'good'); return; }
      if (op === 'upgrade-store') { done(R.upgradeStore(s, btn.dataset.id), 'good'); return; }
      if (op === 'register-company') { done(R.registerCompany(s), 'gold'); return; }
      if (op === 'add-dept') { done(R.addDepartment(s, btn.dataset.dept), 'good'); return; }
      if (op === 'hire') { done(R.hireEmployee(s, btn.dataset.role), 'good'); return; }
      if (op === 'dismiss') { done(R.dismissEmployee(s, btn.dataset.uid), 'click'); return; }
      if (op === 'start-project') { done(R.startProject(s, btn.dataset.id), 'good'); return; }
      if (op === 'upgrade-company') { done(R.upgradeCompany(s), 'gold'); return; }
      if (op === 'start-research' || op === 'start-research-resent') {
        const res = R.startResearch(s, btn.dataset.id, { useResent: op === 'start-research-resent' });
        if (res.ok) { host.toast('研发立项', res.twisted ? 'amber' : 'teal', res.text); host.save(false); host.updateHUD(true); host.renderModal(); }
        else { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast(res.reason, 'red'); }
        return;
      }
      if (op === 'file-evidence') {
        const res = R.fileEvidence(s, btn.dataset.key);
        if (res.ok) { host.audio && host.audio.ui && host.audio.ui('pickup'); host.toast('已归档 · 完整度 ' + res.complete + '%', 'teal', ''); host.save(false); host.updateHUD(true); host.renderModal(); }
        else { host.audio && host.audio.ui && host.audio.ui('deny'); host.toast(res.reason, 'red'); }
        return;
      }
      if (op === 'bestiary-select') { view.bestiaryId = btn.dataset.id; host.renderModal(); return; }
    }

    function open(type) { host.openModal({ type }); }
    return {
      MODALS, TITLES, tick, updateHUD, modalHTML, handleAction, open, view,
      onEnterApartment, onExitApartment, onDeath, syncRewards,
      refreshView() { view.careerRole = 'extra'; view.bestiaryId = ''; }
    };
  }
  window.GameFusion = { create, MODALS, TITLES };
})();
