(function () {
  'use strict';
  const names = ['点灯人', '缝衣婆婆', '收音师'];
  const gifts = { candle: '红烛', soup: '安神汤', bottle: '玻璃瓶' };
  const likes = Object.keys(gifts);
  const upgrades = { hinge: '给门轴上油 · 1044 开关门声减半', lamp: '修好台灯 · 床边自动充电', drawer: '修好抽屉 · 每晚领取一支红烛' };
  function start(s) {
    s.night.visit = { who: Math.floor(Math.random()*3), task: Math.floor(Math.random()*3), deaths: s.stats.deaths, gain: 0 };
  }
  function near(s) {
    return s.player.y < 3990 && Math.hypot(s.player.x-410, s.player.y-3890) <= 120;
  }
  function tick(s, dt, toast) {
    if (!s.night.visit) start(s);
    const v = s.night.visit;
    if (!v.arrived && (Object.keys(s.night.searched).length || s.night.event)) {
      v.arrived = true;
      toast(names[v.who] + '来过 1044', 'teal', '门缝里有张便条 · N 查看');
    }
    if (s.neighbors.lamp && near(s)) s.battery = Math.min(s.batteryMax, s.battery + dt*6);
  }
  function options(s, maxSanity) {
    const h = s.neighbors, n = s.night, v = n.visit, p = h.people[v.who], inv = s.inventory;
    const actions = [];
    function add(id, label, enabled, run) { actions.push({id, label, enabled, run}); }
    function trust(amount) {
      const gain = Math.min(100-p.trust, amount);
      p.trust += gain; v.gain += gain;
    }
    if (v.arrived) {
      const keys = Object.keys(n.searched);
      const [request, ready] = [
        ['找回枕下的旧信 · 搜索 1044 床底', n.searched.bed],
        ['找一枚纽扣 · 搜索任意衣柜', keys.some(k=>k!=='bed')],
        ['核对旧住址 · 搜索两处家具', keys.length >= 2]
      ][v.task];
      add('job', v.done ? '委托已交付' : request+' → 信任 +20，零件 +1', !v.done && ready, ()=>{
        v.done = true; p.jobs++; trust(20); h.scraps++;
      });
      if (!v.gifted) for (const id of likes) {
        const gain = likes[v.who] === id ? 20 : 5;
        add(id, `送${gifts[id]} · 信任 +${gain}`, (id==='bottle' ? n.bottles : inv[id]) > 0, ()=>{
          if (id==='bottle') n.bottles--; else inv[id]--;
          p.last = id; p.gifts++; v.gifted = true; trust(gain);
        });
      }
      const aid = [
        ['补满手电', s.battery < s.batteryMax, ()=>{ s.battery = s.batteryMax; }],
        ['恢复 30 精神', s.sanity < maxSanity, ()=>{ s.sanity = Math.min(maxSanity,s.sanity+30); }],
        ['送来两个诱饵瓶', n.bottles < 9, ()=>{ n.bottles = Math.min(9,n.bottles+2); }]
      ][v.who];
      add('aid', v.helped ? '今晚已求助' : '求助 · '+aid[0]+'（信任 ≥20）', !v.helped && p.trust>=20 && aid[1], ()=>{ aid[2](); v.helped = true; });
    }
    if (near(s)) {
      for (const [id,label] of Object.entries(upgrades)) add(id, label+(h[id]?' · 已修好':' · 3 零件'), !h[id] && h.scraps>=3, ()=>{ h.scraps-=3; h[id]=true; });
      if (h.drawer && !v.stocked) add('stock','取出红烛',true,()=>{ v.stocked=true; inv.candle++; });
      add('brew','调配安神汤 · 2 零件 + 1 玻璃瓶',h.scraps>=2 && n.bottles>0,()=>{ h.scraps-=2; n.bottles--; inv.soup++; });
      // 融合版：普通近战武器修复（诅咒武器不可修）。每次 2 零件，恢复 8 点耐久。
      const wDefs = (window.GameData && window.GameData.WEAPONS) || {};
      for (const w of s.weapons || []) {
        const def = wDefs[w.id];
        if (!def || !def.repair || w.dur >= def.durability) continue;
        add('repair_' + w.uid, '修复 ' + def.name + '（耐久 ' + w.dur + '/' + def.durability + ' · 2 零件）', h.scraps >= 2, () => {
          h.scraps -= 2; w.dur = Math.min(def.durability, w.dur + 8);
          if (s.equipped && s.equipped.weapon === w.uid) s.weaponDurability = w.dur;
        });
      }
    }
    return actions;
  }
  function html(s, maxSanity) {
    if (!s.night.visit) start(s);
    const h = s.neighbors, v = s.night.visit;
    const cards = h.people.map((p,i)=>`<div class="help-block"><h4>${names[i]} · ${p.trust>=60?'伙伴':p.trust>=20?'信任':'戒备'} ${p.trust}/100</h4><p>偏爱${gifts[likes[i]]} · 委托 ${p.jobs} · 收礼 ${p.gifts}${p.last?' · 上次收到'+gifts[p.last]:''}</p></div>`).join('');
    const buttons = options(s,maxSanity).map(a=>`<button class="choice-btn" data-action="neighbor" data-op="${a.id}" ${a.enabled?'':'disabled'}>${a.label}</button>`).join('');
    return `<div class="modal-body"><div class="help-grid">${cards}<div class="help-block"><h4>1044 工具台 · 零件 ${h.scraps}</h4><p>红烛 ${s.inventory.candle} · 安神汤 ${s.inventory.soup} · 玻璃瓶 ${s.night.bottles}<br>${near(s)?'可修缮和制作':'回到 1044 床边修缮和制作'}</p></div></div><div class="jc-section"><h4>${v.arrived?names[v.who]+'的便条 · 今晚信任 +'+v.gain+(v.gifted?' · 已送礼':' · 可送一份礼物'):'门缝空空 · 搜索一次或等夜间异常后再看'}</h4>${buttons}</div></div>`;
  }
  function report(s) {
    const v = s.night.visit;
    if (!v) return '今晚没有收到便条';
    const count = Object.keys(s.night.searched).length;
    return `搜查 ${count} 处 · 获得零件 ${count+(v.done?1:0)} · 回床 ${Math.max(0,s.stats.deaths-v.deaths)} 次` + (v.arrived?` · ${names[v.who]}信任 +${v.gain}`:'');
  }
  window.GameNeighbors = { start, tick, html, options, report };
})();
