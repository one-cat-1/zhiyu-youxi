/* ============================================================
   完美人生：一号公寓 — 数据层（依据《我的治愈系游戏》前一百章重构）
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：826 行 · 分区 12 · 小节 17 · 函数 6
   ── 分区 ──────────────────────────────────────────────────────
   融合版 · 表世界五片区城区（像素坐标 6000×3000；1px = 0.04m） 29 · 融合版 · 每栋房屋的 3D 室内（1200×800 像素 = 30m×20m） 122
   成长系统 · 物品图鉴（背包装备与使用） 501 · category: consumable 消耗品 / equip 可佩戴装备 / tool 奇物与主动道具 / patch 拼图 503
   成长系统 · 可分配属性 524 · 成长系统 · 技能（被动 / 主动，可加点升级） 534 · 成长系统 · 等级与真实特权（等级由主线里程碑推导，见 game.js calcLevel） 604
   444 号聊天室（Lv.3 + 已结识黄赢 + 里世界 03:59–04:01） 617 · 玩家形象（4 套参考三视图；3D GLB 由混元3D生成后放入 game/assets/models/players/） 634
   融合版 · 四梯度近战武器与传世遗物（独立于 20 项旧物品图鉴，避免破坏旧档计数） 644 · 融合版 · 26 种敌人（数值取自清单 §4.V.4；全部可配置） 666
   融合版 · 现实经营配置（数值初值，全部可调） 703
   ── 小节 ──────────────────────────────────────────────────────
   公寓碰撞体 239 · 回响（手电显影） 298 · 七块人体拼图 328 · 徐琴的餐桌（商店） 339 · 线索文书 347 · 结局 358 · 1F 432 · 2F 435 · 3F 437 · 4F 443
   5F 450 · 6F 454 · 7F 458 · 8F 462 · 9F 468 · 10F 471 · 普通对话 489
   ── 函数 ──────────────────────────────────────────────────────
   buildRealworldColliders 90 · makeInterior 211 · floorTop 236 · floorAtY 237 · buildApartmentColliders 240
   window.GameData 813
   <<CODE-MAP */
(function () {
  'use strict';

  const W = 1280, H = 720;
  const APT_W = 1280, APT_H = 6020, FLOOR_H = 600;
  const RW_W = 6000, RW_H = 3000;
  const APT_SPAWN = { x: 300, y: 3810 };

  // ============================================================
  // 融合版 · 表世界五片区城区（像素坐标 6000×3000；1px = 0.04m）
  // 老城北街核心保留原坐标；其余片区向东、向南铺开。
  // ============================================================
  const REAL_ROADS = [
    { id: 'north', name: '北街', dir: 'h', x0: 2600, x1: 6000, y0: 435, y1: 765, pathX0: 0, pathX1: 6000, lanes: [72, -72], trafficSpeed: 360, trafficCount: 3 },
    { id: 'neighborAve', name: '邻里大道', dir: 'h', x0: 140, x1: 6000, y0: 1290, y1: 1510, lanes: [55, -55], trafficSpeed: 300, trafficCount: 2 },
    { id: 'cultureAve', name: '公共文化大道', dir: 'h', x0: 140, x1: 6000, y0: 1970, y1: 2210, lanes: [60, -60], trafficSpeed: 280, trafficCount: 2 },
    { id: 'countryRing', name: '城郊环路', dir: 'h', x0: 3000, x1: 6000, y0: 2520, y1: 2820, lanes: [75, -75], trafficSpeed: 430, trafficCount: 2 },
    { id: 'westRing', name: '西环街', dir: 'v', x0: 1400, x1: 1640, y0: 600, y1: 2970, lanes: [-60, 60], trafficSpeed: 300, trafficCount: 1 },
    { id: 'axisRoad', name: '中轴路', dir: 'v', x0: 2740, x1: 3000, y0: 600, y1: 2970, lanes: [-65, 65], trafficSpeed: 310, trafficCount: 2 },
    { id: 'eastRing', name: '东环大道', dir: 'v', x0: 3920, x1: 4200, y0: 600, y1: 2970, lanes: [-70, 70], trafficSpeed: 330, trafficCount: 1 },
    { id: 'countryAve', name: '城郊大道', dir: 'v', x0: 5040, x1: 5340, y0: 600, y1: 2970, lanes: [-75, 75], trafficSpeed: 360, trafficCount: 1 }
  ];
  // 老城核心原有 3D 建筑的像素碰撞框（front 在 y≈352，保留门前交互区）
  const REAL_OLD_COLLIDERS = [
    { type: 'rect', x: 40, y: 80, w: 265, h: 272 },
    { type: 'rect', x: 332, y: 136, w: 264, h: 217 },
    { type: 'rect', x: 632, y: 88, w: 315, h: 265 },
    { type: 'rect', x: 982, y: 80, w: 346, h: 273 },
    { type: 'rect', x: 1362, y: 76, w: 366, h: 277 },
    { type: 'rect', x: 1762, y: 72, w: 338, h: 281 },
    { type: 'rect', x: 2152, y: 110, w: 370, h: 243 }
  ];
  // 新城区 3D 建筑：同一份数据同时驱动 Three.js 建模、碰撞与片区导览
  const REAL_BUILDINGS = [
    // —— 住宅与邻里片区 ——
    { id: 'xfl_a', name: '幸福里居民楼 A', sub: '老式单元楼 · 晾晒与邻里', x0: 180, x1: 760, y0: 840, y1: 1220, height: 16, style: 'brick', door: true, district: 'residential', glow: 0xffc884 },
    { id: 'xfl_b', name: '幸福里居民楼 B', sub: '出租屋与长住居民', x0: 850, x1: 1320, y0: 860, y1: 1210, height: 14, style: 'residential', door: true, district: 'residential', glow: 0xffd095 },
    { id: 'old_villa', name: '老城独栋住宅', sub: '待售老宅 · 可承接旧时代记忆', x0: 1740, x1: 2290, y0: 830, y1: 1220, height: 8.5, style: 'oldhouse', door: true, district: 'residential', glow: 0xf0b573 },
    { id: 'xfl_c', name: '幸福里居民楼 C', sub: '临中轴路的高层住宅', x0: 2350, x1: 2650, y0: 850, y1: 1220, height: 18, style: 'brick', door: true, district: 'residential', glow: 0xffc07b },
    { id: 'teahouse', name: '春水茶馆', sub: '邻里茶叙 · 偶遇与情报', x0: 180, x1: 720, y0: 1540, y1: 1940, height: 6.5, style: 'wood', door: true, district: 'residential', glow: 0xffcf8c },
    { id: 'clinic', name: '邻里社区诊所', sub: '伤情处置 · 现实精神恢复', x0: 1740, x1: 2300, y0: 1540, y1: 1940, height: 8, style: 'hospital', door: true, district: 'residential', glow: 0xd9ecff },
    { id: 'bookstore', name: '街角旧书店', sub: '旧剧本 · 老杂志 · 二手卷宗', x0: 2360, x1: 2650, y0: 1550, y1: 1930, height: 9, style: 'residential', door: true, district: 'residential', glow: 0xffd1a0 },
    // —— 商业服务片区 ——
    { id: 'market', name: '古玩旧货市场', sub: '收购旧物书信 · 可掩护物证调查', x0: 3050, x1: 3520, y0: 830, y1: 1250, height: 7.5, style: 'market', door: true, district: 'commercial', glow: 0xffc07a },
    { id: 'convenience', name: '24H 便利店', sub: '红烛 · 安神汤 · 日常补给', x0: 3580, x1: 3880, y0: 820, y1: 1020, height: 6, style: 'shop', door: true, district: 'commercial', glow: 0xaee8ff },
    { id: 'pawnshop', name: '同福典当行', sub: '资产周旋 · 旧物估价', x0: 3580, x1: 3880, y0: 1070, y1: 1250, height: 8, style: 'civic', door: true, district: 'commercial', glow: 0xffd39a },
    { id: 'garage', name: '幸福车行 · 汽修', sub: '购车 · 改装 · 保养', x0: 3050, x1: 3520, y0: 1540, y1: 1940, height: 7.5, style: 'garage', door: true, glow: 0xffc070, district: 'commercial' },
    { id: 'night_snack', name: '老巷夜宵', sub: '热汤面 · 街坊闲谈', x0: 3580, x1: 3880, y0: 1540, y1: 1740, height: 6.5, style: 'shop', door: true, district: 'commercial', glow: 0xffb36b },
    { id: 'barber', name: '新潮理发店', sub: '改头换面 · 降低公开露面可疑度', x0: 3580, x1: 3880, y0: 1790, y1: 1940, height: 5.5, style: 'residential', door: true, district: 'commercial', glow: 0xc6e6ff },
    { id: 'goods_depot', name: '杂货旧货仓', sub: '铺面后仓 · 承接旧物寄存', x0: 3050, x1: 3520, y0: 2260, y1: 2490, height: 6, style: 'warehouse', door: true, district: 'commercial', glow: 0xe8b57d },
    { id: 'small_bank', name: '社区储蓄所', sub: '银行 · 资金周转与抵押记录', x0: 3580, x1: 3880, y0: 2260, y1: 2490, height: 7, style: 'civic', door: true, district: 'commercial', glow: 0xd4e8ff },
    // —— 公共文化片区 ——
    { id: 'hospital', name: '新沪社区医院', sub: '伤情处置 · 现实休整', x0: 180, x1: 900, y0: 2270, y1: 2600, height: 11, style: 'hospital', door: true, district: 'public', glow: 0xcfe8ff },
    { id: 'post_office', name: '幸福路邮局', sub: '信件档案 · 寄往旧地址的挂号信', x0: 1000, x1: 1340, y0: 2280, y1: 2590, height: 8, style: 'civic', door: true, district: 'public', glow: 0xffd39a },
    { id: 'community_center', name: '社区文化中心', sub: '公告栏 · 社区走访与证词', x0: 1700, x1: 2350, y0: 2270, y1: 2620, height: 10, style: 'civic', door: true, district: 'public', glow: 0xffdfae },
    { id: 'school_old', name: '益民私立学院（旧址）', sub: '红笔圈出的旧校舍 · 等待进一步调查', x0: 300, x1: 1200, y0: 2680, y1: 2910, height: 10, style: 'oldhouse', door: true, district: 'public', glow: 0xcbd5c7 },
    { id: 'little_theater', name: '新沪小剧场', sub: '排练 · 小剧场演出 · 演员的落脚处', x0: 1700, x1: 2450, y0: 2700, y1: 2910, height: 9, style: 'loft', door: true, district: 'public', glow: 0xffb09a },
    // —— 产业与城郊片区 ——
    { id: 'acting_studio', name: '表演工作室', sub: '排练 · 录音 · 自主短片项目', x0: 4240, x1: 4600, y0: 830, y1: 1240, height: 10, style: 'loft', door: true, district: 'industry', glow: 0xffc08a },
    { id: 'inquiry_office', name: '私家侦探事务所', sub: '公开档案调阅 · 委托与助理', x0: 4680, x1: 5000, y0: 820, y1: 1010, height: 14, style: 'office', door: true, district: 'industry', glow: 0xbcd8eb },
    { id: 'small_lab', name: '改装工坊', sub: '器材改造 · 小型研发间', x0: 4680, x1: 5000, y0: 1060, y1: 1240, height: 10, style: 'garage', door: true, district: 'industry', glow: 0xffc47c },
    { id: 'old_factory', name: '旧厂房仓库', sub: '厂区巷道 · 旧案物证寄存', x0: 4240, x1: 4700, y0: 1560, y1: 1930, height: 13, style: 'warehouse', door: true, district: 'industry', glow: 0xe8b070 },
    { id: 'machine_shop', name: '机修工坊', sub: '金属加工 · 旧设备维修', x0: 4770, x1: 5000, y0: 1550, y1: 1760, height: 9, style: 'garage', door: true, district: 'industry', glow: 0xffc884 },
    { id: 'logistics', name: '物流装卸仓', sub: '货物流转 · 物证转运', x0: 4240, x1: 4750, y0: 2260, y1: 2490, height: 10, style: 'warehouse', door: true, district: 'industry', glow: 0xe8b070 },
    { id: 'power_shop', name: '配电工坊', sub: '城郊供电与旧管线', x0: 4820, x1: 5000, y0: 2260, y1: 2490, height: 8, style: 'industrial', door: true, district: 'industry', glow: 0xdbe6d2 },
    { id: 'media_tower', name: '星空文化传媒大厦', sub: '演员事业 · 经纪与项目合作', x0: 5380, x1: 5840, y0: 850, y1: 1260, height: 24, style: 'glass', door: true, district: 'industry', glow: 0x9edcf0 },
    { id: 'research_tower', name: '深空联合研发楼', sub: '四系科技研发 · 装备改造', x0: 5380, x1: 5880, y0: 1560, y1: 1930, height: 19, style: 'glass', door: true, district: 'industry', glow: 0x9edcf0 },
    { id: 'suburb_depot', name: '城郊物流仓', sub: '远离城区的卡车与旧货', x0: 5380, x1: 5860, y0: 2260, y1: 2490, height: 11, style: 'warehouse', door: true, district: 'industry', glow: 0xe4b678 },
    { id: 'bus_station', name: '城郊公交总站', sub: '开往远址的班车 · 城郊换乘', x0: 5400, x1: 5920, y0: 2850, y1: 2950, height: 4.2, style: 'canopy', door: false, district: 'industry', glow: 0xffd494 }
  ];
  function buildRealworldColliders() {
    const out = REAL_OLD_COLLIDERS.map(c => Object.assign({}, c));
    for (const b of REAL_BUILDINGS) out.push({ type: 'rect', x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 });
    // 邻里公园的池塘（不可穿过水面）
    out.push({ type: 'circle', x: 1040, y: 1740, r: 62 });
    return out;
  }
  const REALWORLD_COLLIDERS = buildRealworldColliders();
  const DRIVE_START = { x: 560, y: 724, heading: 0 };
  // 新城区建筑门口可直接按 E 进入对应现实面板；其余店铺提供现场叙事
  const REAL_BUILDING_PANELS = {
    xfl_a: 'estate', xfl_b: 'estate', old_villa: 'estate', xfl_c: 'estate',
    teahouse: 'dayplan', clinic: 'dayplan', bookstore: 'archive',
    market: 'shop-store', pawnshop: 'shop-store', goods_depot: 'shop-store', small_bank: 'shop-store',
    garage: 'vehicle', hospital: 'dayplan', post_office: 'archive', community_center: 'archive',
    little_theater: 'career', acting_studio: 'career', media_tower: 'career',
    inquiry_office: 'shop-store', small_lab: 'research', machine_shop: 'research', research_tower: 'research',
    old_factory: 'shop-store', logistics: 'shop-store', power_shop: 'shop-store', suburb_depot: 'shop-store'
  };
  const REAL_BUILDING_NOTES = {
    convenience: ['推开玻璃门，风铃响了一声。货架上的红烛、安神汤和玻璃瓶摆得很齐，店员却在柜台后打盹。', '便利店的收音机正播报着今晚的天气：老城区有雨，能见度偏低。'],
    night_snack: ['热气混着葱花香从门里涌出来。老板娘头也不抬：“汤面还要等一会儿。”', '你注意到墙上贴着一张手写的寻人启事，纸边已经卷起。'],
    barber: ['理发师拍掉围布上的碎发，盯着镜子里的人看了两秒：“换个人，还是换张脸？”', '今天店里没有别的客人，只有吹风机低低地转着。'],
    school_old: ['铁门被链锁缠住，门牌上的“益民私立学院”被红笔圈了一道又一道。', '院墙里传来断断续续的读书声。铁门旁有人用粉笔写着一个歪歪扭扭的问号。'],
    bus_station: ['站牌上的线路被雨水泡得发白，最远的一班写着“旧厂仓库 · 城郊环线”。', '候车棚下没有人，广播却忽然响了一声：“末班车，还有五分钟。”']
  };
  const CITY_DOORS = REAL_BUILDINGS.filter(b => b.style !== 'canopy' && b.id !== 'bus_station').map(b => ({
    id: 'city_' + b.id, kind: 'city', buildingId: b.id, x: Math.round((b.x0 + b.x1) / 2), y: Math.min(2960, b.y1 + 24), r: 70,
    label: (REAL_BUILDING_PANELS[b.id] ? '进入 · ' : '查看 · ') + b.name
  }));

  // ============================================================
  // 融合版 · 每栋房屋的 3D 室内（1200×800 像素 = 30m×20m）
  // 同一套模板生成可步行室内；热点直接嵌套试镜/车库/研发/医疗/档案等玩法
  // ============================================================
  const INTERIOR_SPAWN = { x: 600, y: 560, yaw: 0 };
  const I_EXIT = { id: 'h_exit', action: 'exit', x: 600, y: 690, r: 66, label: '推门回到街上' };
  const INTERIOR_PRESETS = {
    home: {
      name: '出租屋 · 韩非的家', sub: '现实中的落脚处', accent: '#d9a26a',
      colliders: [{ type: 'rect', x: 160, y: 120, w: 300, h: 245 }, { type: 'rect', x: 500, y: 120, w: 220, h: 140 }, { type: 'rect', x: 800, y: 130, w: 220, h: 220 }, { type: 'rect', x: 900, y: 430, w: 120, h: 100 }],
      hotspots: [{ id: 'h_helmet', action: 'enter_apartment', x: 600, y: 350, r: 80, label: '游戏头盔 · 戴上进入里世界' }, { id: 'h_bed', action: 'rest', x: 330, y: 385, r: 74, label: '床 · 休息恢复精神' }, { id: 'h_wardrobe', action: 'panel', panel: 'estate', x: 910, y: 375, r: 78, label: '衣柜与家装 · 置业装修' }, { id: 'h_desk', action: 'panel', panel: 'dayplan', x: 620, y: 400, r: 74, label: '书桌 · 今日待办' }, { id: 'h_gear', action: 'open_backpack', x: 960, y: 555, r: 70, label: '装备架 · 背包与武器' }]
    },
    apartment: {
      name: '居民楼 · 公共客厅', sub: '邻里来访与物业公告', accent: '#c79b72',
      colliders: [{ type: 'rect', x: 160, y: 160, w: 260, h: 140 }, { type: 'rect', x: 480, y: 190, w: 220, h: 110 }, { type: 'rect', x: 820, y: 130, w: 200, h: 120 }],
      hotspots: [{ id: 'h_mail', action: 'panel', panel: 'dayplan', x: 920, y: 330, r: 70, label: '信箱与公告板 · 今日待办' }, { id: 'h_sofa', action: 'rest', x: 290, y: 350, r: 72, label: '沙发 · 休息片刻' }, { id: 'h_estate', action: 'panel', panel: 'estate', x: 600, y: 370, r: 68, label: '物业台 · 居所与装修' }]
    },
    villa: {
      name: '老宅客厅', sub: '旧木与壁炉里的记忆', accent: '#bf8f67',
      colliders: [{ type: 'rect', x: 160, y: 140, w: 260, h: 180 }, { type: 'rect', x: 760, y: 140, w: 200, h: 130 }, { type: 'rect', x: 470, y: 140, w: 230, h: 120 }],
      hotspots: [{ id: 'h_bed', action: 'rest', x: 290, y: 350, r: 74, label: '卧榻 · 休息' }, { id: 'h_fire', action: 'panel', panel: 'dayplan', x: 860, y: 330, r: 72, label: '壁炉 · 今日待办' }, { id: 'h_deed', action: 'panel', panel: 'estate', x: 585, y: 350, r: 72, label: '房契书桌 · 置业与老宅' }]
    },
    clinic: {
      name: '诊室与病房', sub: '药水味、白床单与旧档案', accent: '#8ec7d4',
      colliders: [{ type: 'rect', x: 180, y: 150, w: 220, h: 150 }, { type: 'rect', x: 460, y: 150, w: 220, h: 150 }, { type: 'rect', x: 820, y: 130, w: 200, h: 150 }, { type: 'rect', x: 780, y: 440, w: 210, h: 120 }],
      hotspots: [{ id: 'h_heal', action: 'heal', x: 290, y: 350, r: 76, label: '病床 · 花费 80 现金恢复精神' }, { id: 'h_rest', action: 'rest', x: 570, y: 350, r: 74, label: '静养床 · 休息恢复' }, { id: 'h_records', action: 'panel', panel: 'archive', x: 920, y: 335, r: 72, label: '病历柜 · 档案库' }]
    },
    cafe: {
      name: '茶叙与餐桌', sub: '热茶、闲谈与街坊情报', accent: '#d7a36c',
      colliders: [{ type: 'rect', x: 200, y: 140, w: 320, h: 120 }, { type: 'rect', x: 680, y: 180, w: 180, h: 120 }, { type: 'rect', x: 760, y: 430, w: 170, h: 120 }],
      hotspots: [{ id: 'h_counter', action: 'panel', panel: 'shop-store', x: 360, y: 330, r: 74, label: '柜台 · 店铺与经营' }, { id: 'h_tea', action: 'rest', x: 770, y: 350, r: 72, label: '茶桌 · 喝杯热茶恢复精神' }, { id: 'h_table', action: 'panel', panel: 'dayplan', x: 845, y: 405, r: 68, label: '靠窗座位 · 今日待办' }]
    },
    archive: {
      name: '档案室与书架', sub: '每一份卷宗都要亲手归档', accent: '#b99a78',
      colliders: [{ type: 'rect', x: 150, y: 120, w: 890, h: 105 }, { type: 'rect', x: 400, y: 370, w: 360, h: 120 }, { type: 'rect', x: 150, y: 410, w: 180, h: 150 }],
      hotspots: [{ id: 'h_shelf', action: 'panel', panel: 'archive', x: 900, y: 295, r: 76, label: '卷宗架 · 手动归档' }, { id: 'h_desk', action: 'panel', panel: 'bestiary', x: 580, y: 540, r: 72, label: '阅读桌 · 怪物图鉴' }, { id: 'h_records', action: 'panel', panel: 'dayplan', x: 360, y: 590, r: 66, label: '借阅登记 · 今日待办' }]
    },
    shop: {
      name: '店铺内堂', sub: '柜台、货架与收银机', accent: '#d49a63',
      colliders: [{ type: 'rect', x: 180, y: 140, w: 340, h: 140 }, { type: 'rect', x: 640, y: 130, w: 400, h: 130 }, { type: 'rect', x: 820, y: 430, w: 220, h: 170 }],
      hotspots: [{ id: 'h_counter', action: 'panel', panel: 'shop-store', x: 350, y: 350, r: 78, label: '收银台 · 店铺与公司' }, { id: 'h_shelf', action: 'panel', panel: 'archive', x: 840, y: 325, r: 72, label: '旧货架 · 档案库' }, { id: 'h_crate', action: 'panel', panel: 'shop-store', x: 740, y: 590, r: 68, label: '货箱 · 库存与项目' }]
    },
    garage: {
      name: '汽修车间', sub: '举升机、机油与改装台', accent: '#e1a357',
      colliders: [{ type: 'rect', x: 380, y: 190, w: 440, h: 290 }, { type: 'rect', x: 850, y: 130, w: 190, h: 140 }, { type: 'rect', x: 150, y: 150, w: 170, h: 150 }],
      hotspots: [{ id: 'h_car', action: 'panel', panel: 'vehicle', x: 600, y: 535, r: 78, label: '展车与举升机 · 车库' }, { id: 'h_tools', action: 'panel', panel: 'research', x: 945, y: 335, r: 74, label: '改装台 · 研发与改装' }, { id: 'h_bench', action: 'panel', panel: 'research', x: 235, y: 370, r: 68, label: '零件工作台 · 研发' }]
    },
    office: {
      name: '事务所办公室', sub: '卷宗、会谈桌与打字机', accent: '#9fb7c8',
      colliders: [{ type: 'rect', x: 180, y: 150, w: 260, h: 160 }, { type: 'rect', x: 520, y: 150, w: 240, h: 160 }, { type: 'rect', x: 800, y: 150, w: 240, h: 160 }, { type: 'rect', x: 160, y: 440, w: 150, h: 140 }],
      hotspots: [{ id: 'h_desk1', action: 'panel', panel: 'shop-store', x: 310, y: 380, r: 74, label: '办公桌 · 店铺与公司' }, { id: 'h_desk2', action: 'panel', panel: 'archive', x: 640, y: 380, r: 72, label: '资料桌 · 档案库' }, { id: 'h_file', action: 'panel', panel: 'bestiary', x: 420, y: 520, r: 68, label: '档案柜 · 怪物图鉴' }]
    },
    school: {
      name: '旧教室', sub: '黑板上的粉笔字还没擦干净', accent: '#a8b5ad',
      colliders: [{ type: 'rect', x: 180, y: 140, w: 840, h: 140 }, { type: 'rect', x: 800, y: 430, w: 200, h: 110 }],
      hotspots: [{ id: 'h_board', action: 'panel', panel: 'archive', x: 600, y: 350, r: 80, label: '黑板 · 学校旧档案' }, { id: 'h_teacher', action: 'panel', panel: 'bestiary', x: 900, y: 390, r: 70, label: '讲台 · 怪物图鉴' }]
    },
    theater: {
      name: '小剧场', sub: '红幕、聚光灯与空座椅', accent: '#d6857f',
      colliders: [{ type: 'rect', x: 180, y: 110, w: 640, h: 150 }, { type: 'rect', x: 920, y: 140, w: 120, h: 170 }, { type: 'rect', x: 520, y: 420, w: 120, h: 100 }],
      hotspots: [{ id: 'h_stage', action: 'panel', panel: 'career', x: 500, y: 330, r: 82, label: '舞台 · 试镜与演出' }, { id: 'h_camera', action: 'panel', panel: 'career', x: 700, y: 470, r: 70, label: '摄影机 · 演员事业' }, { id: 'h_seat', action: 'rest', x: 980, y: 380, r: 68, label: '观众席 · 静坐平复' }]
    },
    studio: {
      name: '表演工作室', sub: '绿幕、补光灯与排练把杆', accent: '#e19a7c',
      colliders: [{ type: 'rect', x: 120, y: 110, w: 240, h: 150 }, { type: 'rect', x: 520, y: 200, w: 140, h: 140 }, { type: 'rect', x: 840, y: 130, w: 200, h: 140 }],
      hotspots: [{ id: 'h_camera', action: 'panel', panel: 'career', x: 590, y: 400, r: 76, label: '摄影机 · 试镜' }, { id: 'h_rack', action: 'panel', panel: 'career', x: 930, y: 335, r: 72, label: '戏服架 · 演员事业' }, { id: 'h_green', action: 'panel', panel: 'career', x: 240, y: 330, r: 72, label: '绿幕 · 排练' }]
    },
    lab: {
      name: '研发实验室', sub: '示波器、焊台与未完成的原型', accent: '#88c8d2',
      colliders: [{ type: 'rect', x: 160, y: 140, w: 260, h: 150 }, { type: 'rect', x: 480, y: 140, w: 280, h: 150 }, { type: 'rect', x: 820, y: 140, w: 220, h: 140 }, { type: 'rect', x: 700, y: 400, w: 180, h: 120 }],
      hotspots: [{ id: 'h_lab1', action: 'panel', panel: 'research', x: 290, y: 350, r: 72, label: '实验台 · 科技研发' }, { id: 'h_lab2', action: 'panel', panel: 'research', x: 620, y: 350, r: 72, label: '主控台 · 研发树' }, { id: 'h_terminal', action: 'panel', panel: 'research', x: 930, y: 345, r: 70, label: '终端机 · 科技研发' }]
    },
    warehouse: {
      name: '仓库内场', sub: '木箱、集装箱与货运清单', accent: '#b79f81',
      colliders: [{ type: 'rect', x: 160, y: 130, w: 260, h: 200 }, { type: 'rect', x: 460, y: 130, w: 260, h: 200 }, { type: 'rect', x: 780, y: 130, w: 260, h: 150 }, { type: 'rect', x: 840, y: 440, w: 200, h: 170 }],
      hotspots: [{ id: 'h_box1', action: 'panel', panel: 'shop-store', x: 290, y: 390, r: 76, label: '货箱 A · 店铺与项目' }, { id: 'h_box2', action: 'panel', panel: 'research', x: 590, y: 390, r: 74, label: '货箱 B · 改装研发' }, { id: 'h_shelf', action: 'panel', panel: 'archive', x: 910, y: 340, r: 72, label: '货运档案架 · 档案库' }]
    },
    station: {
      name: '城郊公交总站候车厅', sub: '班次表、长椅与末班车广播', accent: '#e0b06b',
      colliders: [{ type: 'rect', x: 160, y: 180, w: 260, h: 120 }, { type: 'rect', x: 460, y: 180, w: 260, h: 120 }, { type: 'rect', x: 800, y: 150, w: 230, h: 150 }],
      hotspots: [{ id: 'h_ticket', action: 'panel', panel: 'vehicle', x: 915, y: 365, r: 76, label: '售票窗口 · 车辆与通勤' }, { id: 'h_bench', action: 'rest', x: 290, y: 360, r: 72, label: '候车长椅 · 休息' }, { id: 'h_timetable', action: 'panel', panel: 'dayplan', x: 590, y: 360, r: 70, label: '班次表 · 今日待办' }]
    }
  };
  const INTERIOR_TYPE_MAP = {
    xfl_a: 'apartment', xfl_b: 'apartment', xfl_c: 'apartment', old_villa: 'villa', teahouse: 'cafe', clinic: 'clinic', bookstore: 'archive',
    market: 'shop', convenience: 'shop', pawnshop: 'shop', garage: 'garage', night_snack: 'cafe', barber: 'shop', goods_depot: 'warehouse',
    small_bank: 'office', hospital: 'clinic', post_office: 'archive', community_center: 'office', school_old: 'school', little_theater: 'theater',
    acting_studio: 'studio', inquiry_office: 'office', small_lab: 'lab', old_factory: 'warehouse', machine_shop: 'garage', logistics: 'warehouse',
    power_shop: 'lab', media_tower: 'office', research_tower: 'lab', suburb_depot: 'warehouse', bus_station: 'station'
  };
  function makeInterior(id, title, sub, type, accent) {
    const p = INTERIOR_PRESETS[type] || INTERIOR_PRESETS.shop;
    const hotspots = (p.hotspots || []).map(h => Object.assign({}, h)).concat([Object.assign({}, I_EXIT)]);
    return { id, title: title || p.name, sub: sub || p.sub, type, accent: accent || p.accent, colliders: (p.colliders || []).map(c => Object.assign({}, c)), hotspots, spawn: Object.assign({}, INTERIOR_SPAWN) };
  }
  const INTERIORS = { home: makeInterior('home', '出租屋 · 韩非的家', '现实里的家 · 床边与头盔', 'home', '#d9a26a') };
  for (const b of REAL_BUILDINGS) {
    const type = INTERIOR_TYPE_MAP[b.id] || 'shop';
    INTERIORS[b.id] = makeInterior(b.id, b.name, b.sub, type, INTERIOR_PRESETS[type].accent);
  }

  // 楼层：10F 在最上方（y 小），1F 在最下方（y 大）
  const FLOOR_META = {
    10: { name: '十楼 · 1101', sub: '楼长把这里还原成了记忆里的家', left: '1101 · 楼长旧居', right: '1103 · 空置' },
    9: { name: '九楼 · 1091', sub: '去九楼的人很多，但他们全都没有再回来', left: '1091 · 楼长的记忆', right: '1094 · 木偶房' },
    8: { name: '八楼 · 1084', sub: '它正在看着我', left: '1084 · 瞳屋', right: '1082 · 空屋' },
    7: { name: '七楼 · 1074', sub: '你哭它也哭，你笑它也笑', left: '1074 · 镜屋', right: '1072 · 空屋' },
    6: { name: '六楼 · 1064', sub: '花盆上的铜铃，活人碰不响', left: '1064 · 外来者巢穴', right: '1062 · 药与蛹' },
    5: { name: '五楼 · 1052', sub: '请吃饭的漂亮姐姐', left: '1052 · 徐琴的房间', right: '1051 · 吃人的房间' },
    4: { name: '四楼 · 1044', sub: '和睦的邻里关系，是完美人生的第一步', left: '1044 · 韩非的凶宅', right: '1041 · 空置房' },
    3: { name: '三楼 · 1031', sub: '阿婆家里包了饺子，一起过来吃吧', left: '1031 · 孟诗家', right: '1034 · 哭的房间' },
    2: { name: '二楼 · 1021', sub: '空了十年的储物间，纸箱里传来细响', left: '1021 · 储物间', right: '1024 · 空房' },
    1: { name: '一楼 · 门厅', sub: '楼道大门的锁链，没有钥匙能打开', left: '一楼 · 大厅', right: '一楼 · 配电房' }
  };

  function floorTop(f) { return (10 - f) * FLOOR_H; }
  function floorAtY(y) { return Math.max(1, Math.min(10, 10 - Math.floor(Math.max(0, Math.min(APT_H - 1, y)) / FLOOR_H))); }

  // -------------------- 公寓碰撞体 --------------------
  function buildApartmentColliders() {
    const c = [];
    const R = (x, y, w, h) => c.push({ type: 'rect', x, y, w, h });
    for (let f = 10; f >= 1; f--) {
      const t = floorTop(f);
      R(80, t + 20, 1020, 20);                    // 房间顶墙（楼梯井一侧 x>1100 不封）
      for (const x of [545, 1055]) R(x - 33, t + 351, 66, 32); // 南墙衣柜
      R(590, t + 40, 100, 350);                   // 左右房间中隔墙
      R(1100, t + 40, 20, 380);                   // 右房与楼梯井的隔墙（到走廊上沿为止）
      R(80, t + 390, 220, 20); R(360, t + 390, 230, 20);   // 左房下墙，门洞 300–360
      R(690, t + 390, 180, 20); R(930, t + 390, 170, 20);  // 右房下墙，门洞 870–930
      R(80, t + 520, 1040, 80);                   // 楼层之间楼板（x<1120）
    }
    R(1120, 5920, 120, 80);                       // 一楼楼梯井封底
    R(1120, 404, 124, 16);                        // 十楼楼梯井北端封墙（上面没有 11 楼）
    // 1044 韩非的凶宅
    R(120, 3640, 150, 40); R(285, 3650, 120, 70); R(470, 3640, 12, 130);
    R(84, 3910, 120, 72); R(350, 3850, 120, 80);
    // 1041 空置房
    R(760, 3700, 90, 60); R(900, 3640, 150, 55);
    // 1031 孟诗家
    R(84, 4240, 110, 56); R(250, 4430, 120, 60); R(470, 4240, 100, 60);
    // 1034 哭的房间
    R(690, 4240, 100, 56); R(900, 4240, 140, 56);
    // 1052 徐琴的房间
    R(240, 3220, 180, 80); R(84, 3300, 90, 70); R(480, 3040, 90, 50);
    // 1064 / 1062
    R(140, 2440, 190, 65); R(430, 2660, 100, 80);
    R(760, 2440, 180, 60); R(900, 2690, 120, 60);
    // 1074 / 1072
    R(315, 1880, 90, 42); R(84, 1840, 160, 55);
    R(720, 1840, 130, 55);
    // 1084 / 1082
    R(90, 1240, 150, 60); R(430, 1240, 140, 55); R(490, 1420, 60, 46);
    R(720, 1240, 140, 55);
    // 1091 等
    R(180, 640, 140, 60); R(420, 640, 130, 60);
    // 1101 等
    R(90, 40, 130, 56); R(450, 40, 140, 56);
    R(143, 143, 345, 16);                          // 1101 立式手绘地图板（3D 实体挡板）
    // 二楼
    R(250, 5010, 120, 55); R(720, 4840, 140, 56);
    // 一楼
    R(120, 5440, 420, 25); R(860, 5440, 180, 30);
    return c;
  }

  const APARTMENT_COLLIDERS = buildApartmentColliders();

  // 楼梯动态闸门：未满足条件时在楼梯井中形成一道“墙”
  // 坐标在楼梯井 x 1110–1240；玩家半径 13
  const APT_GATES = [
    { id: 'gate6', x: 1110, y: 2930, w: 124, h: 64, openFlag: 'xq_friend', kind: 'outsiders', hint: '往六楼的楼梯口堆满垃圾。几个外来者正守着楼道，等你离开五楼……先去和 1052 的邻居打好招呼。', promptFlag: 'gate6_hint' },
    { id: 'gate8', x: 1110, y: 1730, w: 124, h: 64, openFlag: 'mirror_done', kind: 'mirror', hint: '七楼通往八楼的台阶被一片黏稠的黑暗堵住。墙上剥落的涂鸦像是有一双眼睛在看你——先去 1074 会一会那面镜子。', promptFlag: 'gate8_hint' },
    { id: 'gate9', x: 1110, y: 1128, w: 124, h: 64, openFlag: '', needPatches: 5, kind: 'grief', hint: '八九楼之间的怨气像一堵墙。你听见一个孩子在掌心写字：记住自己。至少要先找回五块拼图，才有资格上去。', promptFlag: 'gate9_hint' },
    { id: 'gate10', x: 1110, y: 532, w: 124, h: 64, openFlag: 'warden_done', kind: 'curtain', hint: '通往十楼的台阶上垂着一道血色的丝线，像帘子一样挡住了去路。九楼的事还没结束。', promptFlag: 'gate10_hint' }
  ];

  // -------------------- 回响（手电显影） --------------------
  const ECHOES = [
    { id: 'e_apt_01', map: 'apartment', x: 600, y: 5880, zone: '1F 门厅', title: '铁门上的锁链', text: '楼道大门的锁链从里面缠了三圈。锈迹上留着许多抓痕，有几道还很新。' },
    { id: 'e_apt_02', map: 'apartment', x: 900, y: 5680, zone: '1F 配电房', title: '住户告示', text: '【一号公寓住户须知】\n晚上回家，如果有人在背后叫你的名字，不要回头。\n声控灯熄灭的时候，立刻靠墙站好。\n本楼没有搬家公司，也没有新住户。' },
    { id: 'e_apt_03', map: 'apartment', x: 960, y: 5100, zone: '2F 空房', title: '九楼电表', text: '电表箱里，九楼那一排数字每晚都在跳。\n可物业说，九楼早就没有住户了。' },
    { id: 'e_apt_04', map: 'apartment', x: 480, y: 4960, zone: '2F 储物间', title: '童装吊牌', text: '纸箱里压着一件没拆吊牌的童装，背心上印着“乖孩子”。\n领口被人用红线缝了一个小小的“八”。' },
    { id: 'e_apt_05', map: 'apartment', x: 520, y: 4510, zone: '3F 孟诗家', title: '没包完的饺子', text: '案板上的饺子只包了一半，馅料早就干了。\n旁边的日历停在十年前：再包一顿饺子，等孩子回来。' },
    { id: 'e_apt_06', map: 'apartment', x: 1040, y: 4510, zone: '3F 1034', title: '孩子们的涂鸦', text: '满地碎纸人，每一个背后都写着名字。\n你数了数——和小区那些年失踪的孩子，数目一样。' },
    { id: 'e_apt_07', map: 'apartment', x: 1000, y: 3850, zone: '4F 1041', title: '蜡笔画', text: '黑色的树，黑色的房子，房子周围站满没有头的小人。\n画的落款处写着：爸爸说，乖孩子会被接去新家。' },
    { id: 'e_apt_08', map: 'apartment', x: 110, y: 3800, zone: '4F 1044', title: '出租广告', text: '【幸福小区一号公寓 1044 低价出租】\n前租客留下了一些私人物品，不介意者可入住。\n联系人：楼先生。' },
    { id: 'e_apt_09', map: 'apartment', x: 1010, y: 3330, zone: '5F 1051', title: '被吃剩的餐盘', text: '黑暗里整整齐齐地摆着几只空盘，盘底舔得很干净。\n最大的一只盘子上，用血写着：“谢谢款待”。' },
    { id: 'e_apt_10', map: 'apartment', x: 220, y: 3080, zone: '5F 1052', title: '旧报纸剪贴', text: '十年前的社会版：永生制药临床试验主管徐琴，疑遭亲弟下毒身亡。\n配图里的女人一身红衣，涂着鲜红的唇膏。' },
    { id: 'e_apt_11', map: 'apartment', x: 210, y: 2565, zone: '6F 1064', title: '花盆里的铜铃', text: '枯死的花藤上缠着红绳，挂着一只发黑的小铜铃。\n你的手指碰上去，它一声也没响。' },
    { id: 'e_apt_12', map: 'apartment', x: 1040, y: 2565, zone: '6F 1062', title: '血袋标签', text: '“六楼外来者，编号 06。用途：喂养人蛹。”\n字迹很娟秀，像是某位穿白大褂的人写的。' },
    { id: 'e_apt_13', map: 'apartment', x: 150, y: 1965, zone: '7F 1074', title: '镜背刻字', text: '镜框背后有人用指甲刻了一行小字：\n“你笑，我也笑。你哭，我也哭。可我不知道，我为什么难过。”' },
    { id: 'e_apt_14', map: 'apartment', x: 1040, y: 1985, zone: '7F 1072', title: '寻人启事', text: '一张被撕去大半的寻人启事：应月，女，七岁，穿红裙子，患有眼疾。\n走失地点：老城区北街。' },
    { id: 'e_apt_15', map: 'apartment', x: 140, y: 1505, zone: '8F 1084', title: '床底的刻痕', text: '床板上密密麻麻刻着同一句话：\n“它正在看着我！”\n“闭上眼睛也没有用。”' },
    { id: 'e_apt_16', map: 'apartment', x: 1020, y: 1505, zone: '8F 1082', title: '房屋过户合同', text: '房屋原户主：应月（未成年）。\n监护人：应青梅。\n备注：原户主父母的遗嘱与角膜捐献书，均“不慎遗失”。' },
    { id: 'e_apt_17', map: 'apartment', x: 170, y: 935, zone: '9F 1091', title: '病历残页', text: '【第二精神卫生中心】\n患者男，十一岁。主诉：总在卧室、卫生间和冰箱里看见“鬼”。\n家属代诉：他说弟弟身体里也有一只鬼。' },
    { id: 'e_apt_18', map: 'apartment', x: 1010, y: 900, zone: '9F 1094', title: '褪色的游乐园门票', text: '一张被揉皱的旧门票：新沪游乐园，迷宫区，单人票。\n背面歪歪扭扭写着：不要弄丢我的脸。' },
    { id: 'e_apt_19', map: 'apartment', x: 200, y: 330, zone: '10F 1101', title: '墙缝里的名单', text: '手绘地图的背面夹着一份名单。\n许多名字被红笔圈起：益民私立学院、红十字游乐园……最后一行是两个字：希望。' },
    { id: 'e_apt_20', map: 'apartment', x: 900, y: 300, zone: '10F 1103', title: '最不幸的人', text: '空屋的墙角有一行铅笔字：\n“只有最不幸的人，才会拥有黑盒。”\n下面还有一句：我已经忘了，这是第几次来。' },
    { id: 'e_rw_01', map: 'realworld', x: 610, y: 640, zone: '表世界 · 来生旧货店', title: '烧焦的柜台', text: '柜台最底下压着半张全家福，烧得只剩边角。\n背面写着：来生，再见。' },
    { id: 'e_rw_02', map: 'realworld', x: 920, y: 620, zone: '表世界 · 幸福路派出所', title: '悬赏通告', text: '【人体拼图案】八名死者，前七名各缺一部分，八号身份不明。\n悬赏十年，凶手仍未落网。' },
    { id: 'e_rw_03', map: 'realworld', x: 1760, y: 640, zone: '表世界 · 北街15号院', title: '片场海报', text: '《恶之花》改编自真实悬案。\n海报边缘有人用马克笔写了一行字：请不要再给凶手一个假结局。' },
    { id: 'e_rw_04', map: 'realworld', x: 2150, y: 630, zone: '表世界 · 北街21号院', title: '每年一次的问询', text: '值班记录：每年今日，四楼老人都会来问同一句话。\n“抓到了吗？”' },
    { id: 'e_rw_05', map: 'realworld', x: 1240, y: 650, zone: '表世界 · 深空科技体验馆', title: '完美人生宣传册', text: '“滋养灵魂，安抚身心。这里有人会心一笑的情节，温馨的生活日常。”\n册子背面印着：第六次内测，零点开启。' },
    { id: 'e_rw_06', map: 'realworld', x: 2530, y: 600, zone: '表世界 · 幸福福利院旧址', title: '福利院旧址', text: '老城区幸福福利院，收养孤儿三十余年。\n某个冬天以后，这里的孩子就不太爱笑了。' }
  ];

  // -------------------- 七块人体拼图 --------------------
  const PATCHES = [
    { id: 'p1', flag: 'patch_p1', name: '第一块拼图 · 崔天赐', victim: '崔天赐', age: '12岁 · 童装模特', loc: '二楼 1021 储物间', desc: '一块指骨与半枚童模纽扣。那个总被姐姐逗哭的孩子，最后连完整的脸也没能留下。' },
    { id: 'p2', flag: 'patch_p2', name: '第二块拼图 · 崔彩依', victim: '崔彩依', age: '18岁 · 瞳模', loc: '三楼 1034 灵坛暗格', desc: '一只保存得很好的眼睛，睫毛上还粘着符纸的灰。她曾用这双眼睛，看着弟弟长大。' },
    { id: 'p3', flag: 'patch_p3', name: '第三块拼图 · 肖晴', victim: '肖晴', age: '20岁 · 女大学生', loc: '六楼 1061 杂物柜', desc: '一截腕骨，压在六楼外来者的杂物下面。她本该成为一名老师，给学生做一顿热饭。' },
    { id: 'p4', flag: 'patch_p4', name: '第四块拼图 · 张灵梵', victim: '张灵梵', age: '23岁 · 女主播', loc: '八楼 1084 娃娃堆', desc: '一小截腿骨，裹在粉红色的布料里。她总嫌自己不够高，喜欢穿很响的高跟鞋。' },
    { id: 'p5', flag: 'patch_p5', name: '第五块拼图 · 阿美', victim: '阿美', age: '25岁 · 唇模', loc: '八楼 1084 娃娃堆', desc: '一片带着唇印的皮肤。魏有福拼命加班，只是想攒够钱，替她补办一场婚礼。' },
    { id: 'p6', flag: 'patch_p6', name: '第六块拼图 · 魏有福', victim: '魏有福', age: '26岁 · 普通白领', loc: '九楼 1094 木偶房', desc: '一块温热的肋骨。七个受害者里，只有他的身体原本完好——他把自己的一点力量，分给了其他人。' },
    { id: 'p7', flag: 'patch_p7', name: '第七块拼图 · 谷烨', victim: '谷烨', age: '29岁 · 平面模特', loc: '九楼 1091 旧居', desc: '一截指骨，指节上还留着捏啤酒罐的茧。毁容以后，他很少再照镜子。' }
  ];

  // -------------------- 徐琴的餐桌（商店） --------------------
  const SHOP_ITEMS = [
    { id: 'candle', name: '红烛', glyph: '♨', desc: '孟诗点过的那种红蜡烛。只照得见该照见的东西。使用后烛光 +80。', price: 2, usable: true },
    { id: 'soup', name: '安神汤', glyph: '♧', desc: '徐琴说里面放了“安神的东西”。使用后精神阈值 +35。', price: 2, usable: true },
    { id: 'special', name: '徐琴的招牌菜', glyph: '♨', desc: '她说这是猪心。使用后精神阈值 +60，并永久失去 1 点魅力（最低 -20）；徐琴会很开心。', price: 3, usable: true }
  ];
  const STARTING_INVENTORY = { candle: 1, soup: 0, special: 0 };

  // -------------------- 线索文书 --------------------
  const DOCS = [
    { id: 'rules', flag: 'read_rules', title: '《公寓楼生存守则》', from: '孟诗的口述 · 三楼 1031', text: '【公寓楼生存守则】\n1. 晚上在楼道里，如果有人在背后叫你的名字，千万不要回头。\n2. 半夜有人敲门不要随便打开，这里的邻居大多不会在晚上串门。\n3. 声控灯突然熄灭时，一定要万分小心——某些东西可能已经过来了。\n4. 1044 与 1034 是禁忌，经过时请加快脚步。\n5. 零点之后，不要独自去七楼和八楼之间的台阶。\n6. 九楼，除了楼长，上去的人全都没有再下来。\n7. 只有红烛的火光，才能照出跟在身后的影子。' },
    { id: 'meng', flag: 'read_meng', title: '《冰柜里的秘密》', from: '孟诗的上锁卧室 · 三楼 1031', text: '孟诗一生未嫁，收养了三个孩子：孟长寿、孟长喜、孟长安。\n老三孟长安从小以折磨小动物为乐。他说自己脑子里有一只“蝴蝶”，翅膀一扇，就控制不住杀意。\n废弃别墅里的流浪汉尸体，被老大用冷库车运回，藏在冰柜里的烂书下面。\n老三说，诱导他杀人的另有其人。他不能说出那个名字，只预言：老城区很快会发生连环命案。\n孟诗守着这个秘密等了十年。她一直以为，孩子总有一天会回来自首。' },
    { id: 'song', flag: 'read_song', title: '八号的短歌', from: '1044 卫生间的水雾镜', text: '镜中的无名女孩断断续续地唱：\n“爸爸把妈妈的长发，缝成我的新衣裳。\n乖孩子有糖吃，坏孩子要去食堂。\n哥哥姐姐去了远方，弟弟妹妹越来越少。\n爸爸说我缺一双翅膀——”\n她反复念着：森林、黑房子、新衣裳、翅膀。\n还有一句：帮帮我。' },
    { id: 'meng_case', flag: 'read_meng_case', title: '冬花造冰厂勘查记录', from: '厉雪 · 幸福路派出所', text: '废弃的冬花造冰厂地下，藏着一间常年有人祭拜的冰库。供桌上有孟诗年轻时的照片。\n暗渠深处是一间私设的资料室：墙上贴满了冰箱藏尸案与人体拼图案的资料。\n贺守业的照片被画了红叉；孟长安的照片被红圈圈出、扎满孔洞。\n最角落是韩非的照片，旁边画着黑色问号，背面写着四个字：最后一条路。' },
    { id: 'forest', flag: 'read_forest', title: '黑色森林与童装', from: '厉雪 · 幸福路派出所', text: '江将，有智力缺陷的流浪汉，靠捡废品为生。他曾在垃圾桶旁守着福利院院长丢失的钱包一夜，后来被聘为清洁工。\n他是十年前“冰箱藏尸案”的第一位死者。遗物下藏着一幅儿童画：黑树、黑房子、没有头的小人。\n魏有福的二手车里有块带泥的童装碎布，和北街福利院失踪儿童失踪当天穿的衣服一样。\n江将想救人，魏有福相信了他。这是善良遇见善良，也是凶手的一场好戏。\n备注：韩非本人，也来自老城区幸福福利院。' },
    { id: 'ying', flag: 'read_ying', title: '应月失踪案', from: '厉雪 · 幸福路派出所', text: '应月，七岁，穿红裙，患有先天性眼疾，于老城区北街失踪。\n父母去世后，姨妈应青梅一家搬进她的房子。\n画册、日记、坏掉的门锁、被剪下的头发人偶、带血的耳塞……她被藏进毛绒玩具时，还闭着眼睛。\n她一直念着父母留下的“生日礼物”。\n厉雪查到：那对金鱼，原本是医生送还给她的角膜保存瓶——应青梅的女儿把营养液倒进了鱼缸，又灌回鱼缸的水。\n目前应青梅母女已被控制，其夫在逃。' },
    { id: 'truth', flag: 'read_truth', title: '收网记录 · 双生花', from: '厉雪 · 幸福路派出所', text: '孟长寿、孟长喜、孟长安均已被控制。\n贺守业在生态保护林地下建造的“伊甸之屋”被挖开，里面的孩子，终于有了名字。\n孟长喜在直播里把“蝴蝶”公之于众，随后被警方带走。\n姜义决定把《恶之花》改名为《双生花》，由韩非一人分饰孟长喜与孟长安。\n蝴蝶仍未落网。\n厉雪在记录末尾写了一行小字：\n“你是第一个让我觉得，演员也能救人的人。”' }
  ];

  // -------------------- 结局 --------------------
  const ENDING_META = [
    { id: 'front', no: '结局 01', name: '醒来的演员', desc: '只打开正面的盖子，找到离开的路。' },
    { id: 'back', no: '结局 02', name: '第四十六次', desc: '只打开反面的盖子——和上任楼长一样的路。' },
    { id: 'both', no: '真结局', name: '这个世界的家人', desc: '完成现实调查、七块拼图与楼长继承后，同时打开黑盒的两面。' }
  ];
  const ENDINGS = {
    front: {
      kicker: 'ENDING 01 · 正面', title: '醒来的演员', sub: '你找到了离开的路。',
      paragraphs: [
        '你打开了正面的盖子。走廊尽头出现了一道门，门外是清晨的新沪。',
        '你摘下头盔，天已经亮了。厉雪发来短信：孟家三兄弟已被控制，应月案也已立案；姜义把《恶之花》改成了《双生花》，等着你回片场。',
        '你成了小有名气的演员，成了警方表彰名单上的“见义勇为者”，成了厉雪口中“第一个让我觉得演员也能救人的人”。',
        '!可你忘了一件事。1044 的深处卧室里，七个人还围坐在电视机前，等一个再也没有回来的人。',
        '你听见手机里传来沙沙的雪花声，像 44 台。你抬起头，窗外的天空暗了一瞬。'
      ]
    },
    back: {
      kicker: 'ENDING 02 · 反面', title: '第四十六次', sub: '毁灭不是通关。',
      paragraphs: [
        '你打开了反面的盖子。灾厄、不幸与怪诞，像被抽走了骨架一样向内塌陷。',
        '1044 的墙皮一片片剥落，1031 的烛火灭了，1052 的红衣飘进黑暗。徐琴最后看了你一眼，问：“你把我的厨房也毁了吗？”',
        '你赢了。至少你以为自己赢了。',
        '!可在坍塌的尽头，你站在一面等身镜前，镜子里的人没有脸，只有胸口嵌着一只黑盒。你抬起刀，像第四十五次那样。',
        '上任楼长失败了。你也一样——有些东西可以毁掉，但不该连同还没有被救的人一起。'
      ]
    },
    both: {
      kicker: 'TRUE ENDING · 两面皆开', title: '这个世界的家人', sub: '“我现在也算是有家人了吗？”',
      paragraphs: [
        '你同时打开了正面和反面的盖子。盒子里没有异变——里面还是黑盒。前任楼长说，每升一级管理者，就能打开一层；走到最后的人，才知道里面藏着什么。',
        '七块拼图融回原位，小八赤脚走过去，抱住那个由七位受害者组成的怪物。那是她唯一的家人。怨气平息，血肉裂开，魏有福第一个从怪物胸口爬出来，看着你，轻轻说了声：“谢谢。”',
        '现实中，孟长寿、孟长喜、孟长安被警方控制，贺守业的“伊甸之屋”重见天日；应青梅母女落网，其夫被通缉；姜义把电影改名为《双生花》，海报上两个背靠背的兄弟，都由你一个人来演。',
        '!蝴蝶还没有落网。1101 的手绘地图上，幸福小区西边的“益民私立学院”被红笔圈起，远角还有一个歪歪扭扭的红问号：出口？',
        '徐琴在九楼分拣她的餐刀，应月抱着金鱼缸，贺雨槐在 1034 的灵坛上写自己的名字；木偶还没有醒，小八在客厅里看电视，魏有福、阿美、崔天赐、崔彩依、肖晴、张灵梵、谷烨都坐在沙发上，留了一个位置给你。',
        '！你曾以为这是一款治愈系游戏。现在你明白了：它治愈的从来不是玩家。',
        '“韩非，回来吃饭了。”\n“来了。”'
      ]
    }
  };

  // 人生图谱初始词条
  const PROFILE = { name: '韩非', permission: '00000', job: '无', brain: 6, body: 4, charm: -10, luck: 9, evil: 0, threshold: 100, talent: '回魂（未知等级，效果未知）', skills: ['中级演技', '初级厨艺'] };

  // 角色表（真实位置在运行时根据 flags 推导；这里存静态属性）
  const WATCHERS = {
    apartment: [
      { id: 'faceless', path: [[1176, 4080], [1176, 3440], [1176, 3050]], speed: 44, radius: 138, startIdx: 1, requiresFlag: 'meng_truth', disableFlag: 'no_look_done', kind: 'faceless' }
    ],
    realworld: []
  };

  const MAPS = {
    apartment: {
      id: 'apartment', name: '幸福小区一号公寓', w: APT_W, h: APT_H,
      bounds: { x: 80, y: 40, w: 1152, h: 5900 },
      colliders: APARTMENT_COLLIDERS, gates: APT_GATES,
      darkness: 0.70
    },
    realworld: {
      id: 'realworld', name: '表世界 · 新沪老城区', w: RW_W, h: RW_H,
      bounds: { x: 20, y: 20, w: 5960, h: 2960 },
      colliders: REALWORLD_COLLIDERS, gates: [],
      darkness: 0.22, roads: REAL_ROADS, buildings: REAL_BUILDINGS
    },
    indoor: {
      id: 'indoor', name: '表世界 · 室内', w: 1200, h: 800,
      bounds: { x: 110, y: 90, w: 980, h: 620 },
      colliders: [], gates: [], darkness: 0.1
    }
  };

  const INTERACTABLES = {
    apartment: [
      // ---------- 1F ----------
      { id: 'gate_1f', kind: 'object', dialog: 'gate_1f', x: 330, y: 5520, r: 92, label: '查看上锁的铁门' },
      { id: 'notice_1f', kind: 'object', dialog: 'notice_1f', x: 920, y: 5520, r: 86, label: '查看配电房墙上的告示' },
      // ---------- 2F ----------
      { id: 'patch_1021', kind: 'patch', patchId: 'p1', x: 350, y: 5088, r: 78, label: '翻开储物间纸箱' },
      // ---------- 3F ----------
      { id: 'fuse_1031', kind: 'fuse', x: 130, y: 4335, r: 64, label: '更换保险丝' },
      { id: 'meng_1031', kind: 'npc', npc: 'meng', x: 400, y: 4380, r: 86, label: '和孟诗说话' },
      { id: 'icebox_1031', kind: 'icebox', x: 520, y: 4330, r: 76, label: '查看上锁的卧室' },
      { id: 'ku_1034', kind: 'ku', x: 955, y: 4385, r: 98, label: '走进贴满符纸的房间' },
      { id: 'altar_1034', kind: 'patch', patchId: 'p2', x: 880, y: 4480, r: 72, label: '翻找灵坛下的暗格' },
      // ---------- 4F ----------
      { id: 'tv_1044', kind: 'tv', x: 195, y: 3718, r: 74, label: '打开老式电视（44台）' },
      { id: 'mirror_1044', kind: 'bathmirror', x: 535, y: 3732, r: 68, label: '查看卫生间的水雾镜' },
      { id: 'deep_1044', kind: 'deep', x: 440, y: 3705, r: 78, label: '查看最深处卧室的门' },
      { id: 'bed_1044', kind: 'bed', x: 410, y: 3940, r: 70, label: '在旧床上休息（回满状态并存档）' },
      { id: 'helmet_1044', kind: 'helmet', x: 290, y: 3945, r: 68, label: '查看游戏头盔' },
      { id: 'blackbox_final', kind: 'blackbox', x: 520, y: 3885, r: 72, label: '打开黑盒' },
      // ---------- 5F ----------
      { id: 'xuqin', kind: 'npcspecial', npc: 'xuqin', x: 440, y: 3310, r: 86, label: '和徐琴说话' },
      { id: 'xuqin_kitchen', kind: 'kitchen', x: 205, y: 3335, r: 74, label: '看看徐琴的灶台' },
      { id: 'eat_room_1051', kind: 'eatroom', x: 890, y: 3250, r: 105, label: '靠近 1051 的黑暗' },
      // ---------- 6F ----------
      { id: 'den_1064', kind: 'den', x: 340, y: 2605, r: 100, label: '推开 1064 的门' },
      { id: 'needle_1062', kind: 'needle', x: 890, y: 2615, r: 96, label: '查看 1062 的门缝' },
      { id: 'loot_1061', kind: 'loot6', patchId: 'p3', x: 735, y: 2735, r: 74, label: '搜查 1061/1063 的杂物柜' },
      // ---------- 7F ----------
      { id: 'mirror_1074', kind: 'mirror', x: 360, y: 1982, r: 92, label: '触碰 1074 的等身镜' },
      { id: 'wall_1072', kind: 'object', dialog: 'wall_1072', x: 900, y: 2030, r: 80, label: '查看 1072 墙上的涂鸦' },
      { id: 'stair_face', kind: 'object', dialog: 'stair_face', x: 1176, y: 1940, r: 58, label: '查看楼梯转角墙上的画' },
      // ---------- 8F ----------
      { id: 'ying_bed', kind: 'yingclue', clue: 'bed', x: 165, y: 1330, r: 68, label: '查看床底的抓痕' },
      { id: 'ying_diary', kind: 'yingclue', clue: 'diary', x: 540, y: 1330, r: 68, label: '翻看画册和日记' },
      { id: 'ying_doll', kind: 'yingclue', clue: 'doll', x: 300, y: 1512, r: 76, label: '拿起头发编成的娃娃' },
      { id: 'ying_gift', kind: 'yinggift', x: 520, y: 1515, r: 76, label: '查看空鱼缸' },
      { id: 'photo_1082', kind: 'object', dialog: 'photo_1082', x: 900, y: 1490, r: 78, label: '查看 1082 墙上的合影' },
      // ---------- 9F ----------
      { id: 'trial_1091', kind: 'trial', x: 340, y: 860, r: 92, label: '推开 1091 的门' },
      { id: 'muppet_1094', kind: 'muppet', x: 880, y: 880, r: 118, label: '靠近戴面具的木偶' },
      // ---------- 10F ----------
      { id: 'wall_map', kind: 'wallmap', x: 320, y: 150, r: 92, label: '查看墙上的手绘地图' },
      { id: 'desk_1101', kind: 'desk1101', x: 510, y: 150, r: 80, label: '查看书桌上的遗物' }
    ],
    realworld: [
      { id: 'headset_home', kind: 'headset', x: 170, y: 392, r: 74, label: '戴上头盔，进入《完美人生》' },
      { id: 'laisheng_ruin', kind: 'object', dialog: 'laisheng', x: 465, y: 392, r: 74, label: '查看被烧毁的来生旧货店' },
      { id: 'lixue', kind: 'npc', npc: 'lixue', x: 790, y: 435, r: 84, label: '和厉雪交谈' },
      { id: 'huangying', kind: 'npc', npc: 'huangying', x: 1165, y: 435, r: 86, label: '和黄赢交谈' },
      { id: 'jiangyi', kind: 'npc', npc: 'jiangyi', x: 1545, y: 435, r: 86, label: '和姜义导演交谈' },
      { id: 'wei_grandpa', kind: 'npc', npc: 'wei', x: 1910, y: 435, r: 82, label: '和魏有福的父亲交谈' },
      { id: 'meng_changshou', kind: 'npc', npc: 'changshou', x: 2065, y: 468, r: 72, label: '和孟长寿交谈' },
      { id: 'welfare_sign', kind: 'object', dialog: 'welfare', x: 2330, y: 392, r: 78, label: '查看幸福福利院旧址' }
      , ...CITY_DOORS
      , { id: 'home_door', kind: 'city', buildingId: 'home', x: 258, y: 392, r: 64, label: '回到出租屋（室内）' }
    ]
  };

  // -------------------- 普通对话 --------------------
  const DIALOGUES = {
    gate_1f: { speaker: '一楼的铁门', lines: ['粗铁链从里面缠了三圈，锁眼被人用什么东西堵死了。', '你用力推了推，门缝外只有一片浓稠的黑暗。', '“楼道大门上了锁，不能从这栋楼离开。”'] },
    notice_1f: { speaker: '配电房的告示', lines: ['【一号公寓配电须知】\n夜里如果声控灯突然熄灭，不要奔跑，不要呼喊。\n请立刻靠墙站好，等它重新亮起。', '告示的边角被人撕掉了一块，上面用铅笔补了一句：\n“也不要回头。”'] },
    wall_1072: { speaker: '1072 的墙', lines: ['墙上横七竖八地刻满了同一幅画：一栋黑色的房子，四周站着没有头的小人。', '画的最下面有一行新刻的字：\n“最不幸的人，才会被带到这里。”'] },
    stair_face: { speaker: '楼梯转角的墙皮', lines: ['墙皮被人撕开了一大片，露出底下暗红色的涂鸦：几个年轻人正拉扯着一个中年人，其中一人忽然转过脸，像是在看你。', '“咕咚。”\n墙里传来什么东西滚落的声音。', '你想起孟诗的话：零点之后，不要在这里停留。'] },
    photo_1082: { speaker: '1082 的全家福', lines: ['相框里是一张全家福。穿红裙的小女孩站在最边上，眼睛被相框的碎玻璃挡住了。', '照片背面用圆珠笔写着：“我们的新家。应青梅、丈夫、明美，还有月月。”', '“月月”两个字被人反复描了很多遍，像是怕她走丢。'] },
    laisheng: { speaker: '来生旧货店旧址', lines: ['整条古董街都被烧成了焦黑的骨架。来生旧货店的招牌只剩半个“生”字，歪在门槛上。', '街坊说，这家店的老人是个守墓人，三天前就过世了，无儿无女。', '……可你昨晚，明明还在这里，从一个白发老人手里接过《完美人生》的头盔。'] },
    welfare: { speaker: '幸福福利院旧址', lines: ['老城区幸福福利院，铁门上的漆已经掉得差不多了。', '你在这里长大。院长曾说，每个孩子都是一颗种子，总有一天会开出自己的花。', '后来某个冬天过去，院子里的孩子就都不太爱笑了。你也不记得，那一年到底发生了什么。'] }
  };

  // ============================================================
  // 成长系统 · 物品图鉴（背包装备与使用）
  // ============================================================
  // category: consumable 消耗品 / equip 可佩戴装备 / tool 奇物与主动道具 / patch 拼图
  const ITEMS = {
    candle: { id: 'candle', name: '红烛', glyph: '♨', grade: 'G', category: 'consumable', desc: '孟诗点过的那种红蜡烛。只照得见该照见的东西。', effect: '使用：烛光 +80 并重新点亮手电。幸运属性有概率触发「烛泪不灭」，本次不消耗。', usable: true },
    soup: { id: 'soup', name: '安神汤', glyph: '♧', grade: 'G', category: 'consumable', desc: '徐琴说里面放了“安神的东西”。', effect: '使用：精神阈值 +35。厨艺每级额外 +2，魅力每高于 -10 的 2 点再 +1。', usable: true },
    special: { id: 'special', name: '徐琴的招牌菜', glyph: '♨', grade: 'G · 诅咒', category: 'consumable', desc: '她说这是猪心。徐琴会因为你吃光她的菜而开心。', effect: '使用：精神阈值 +60。首次食用永久失去 1 点魅力（最低 -20）。厨艺、魅力会提高恢复量。', usable: true },
    pupa: { id: 'pupa', name: '小号人蛹', glyph: '蛹', grade: 'G · 血色', category: 'tool', desc: '从六楼邻居旧衣里掉出来的硬壳虫蛹，拇指大，布满血丝。它只对血和诅咒感兴趣。', effect: '使用：朝视线前方掷出血蛹（消耗 1 个）。8 秒内无面鬼会被血腥味引走，对你的察觉范围 ×0.45。只在附近确实有鬼时才会消耗。', usable: true },
    ring: { id: 'ring', name: '房东的戒指', glyph: '◎', grade: 'G · 血色', category: 'equip', slot: 'ring', desc: '房东骨灰制成的戒指，靠近鬼怪时会发冷。', effect: '佩戴：HUD 与手记实时显示「戒指 · 微凉/发寒/刺骨/冻痛」。使用：释放「灵视脉冲」（冷却 20 秒），读出最近鬼怪的方位、距离和状态。', usable: true },
    key: { id: 'key', name: '房东的钥匙', glyph: '⚿', grade: 'G · 血色', category: 'tool', desc: '没有编号，要一把一把试。据说能打开楼里的每一扇门。', effect: '使用：逐把试开门锁——打开面前最近的未开启楼梯闸门 30 秒（冷却 45 秒）；附近没有闸门时，会在房东暗格里摸出一份随机补给（冷却 100 秒）。', usable: true },
    talisman: { id: 'talisman', name: '孟诗的护身符', glyph: '玉', grade: 'G', category: 'equip', slot: 'amulet', desc: '孟诗母亲留下的斑驳玉坠。握紧它，会感到安心。', effect: '佩戴：握紧护身符可恢复 8 点精神，并获得「护身」——20 秒内下一次精神伤害减半（冷却 25 秒）。在 1034 的剧情中它会替你挡下致命一击并碎裂。', usable: true },
    cinema_pass: { id: 'cinema_pass', name: '天堂电影院工作证', glyph: '证', grade: 'G', category: 'equip', slot: 'trinket', desc: '艺人职业的触发条件之一。持证可自由进入天堂电影院。', effect: '佩戴：魅力 +1；徐琴灶台全品价格 -1（最低 1）；凭「入戏」首次通过演出/试镜类事件时额外获得 1 点香火。', usable: true },
    teacher_pass: { id: 'teacher_pass', name: '益民私立学院教师工作证', glyph: '教', grade: 'G · 血色', category: 'equip', slot: 'trinket', desc: 'G级血色物品。佩戴可自由进入益民私立学院。地图上，它在幸福小区西边，被红笔圈出。', effect: '佩戴：脑力 +2（直接提高镜神展示时间、解谜失误减免与手电续航）；持有者被视为益民私立学院教师，可在后续学院篇章自由通行。', usable: true },
    cursed_photo: { id: 'cursed_photo', name: '被诅咒的十七人合照', glyph: '照', grade: 'G · 血色', category: 'tool', desc: '十七名旧影院员工，多数已毁容。照片介绍里写着：他们全都不得好死。', effect: '使用：凝视合照——精神 -8、恶念 +1、获得 3 点香火。冷却 45 秒。每 3 点恶念使拾取回响的香火 +1（会写进存档）。', usable: true },
    cursed_homework: { id: 'cursed_homework', name: '被诅咒的课后作业', glyph: '册', grade: 'G · 血色', category: 'tool', desc: '永远写不完的习题册，会吸收孩子的怨念。长期接触可能丧失自我意识。', effect: '使用：强迫自己写下一页——精神 -6、恶念 +1，25 秒内当前地图所有未拾取的回响全部显形（无需手电）。冷却 60 秒。', usable: true },
    goldfish: { id: 'goldfish', name: '装着金鱼的鱼缸', glyph: '鱼', grade: '生日礼物', category: 'tool', desc: '两条金鱼在小小的玻璃缸里游动。应月会喜欢的。', effect: '使用：看着金鱼游动，恢复 10 点精神（冷却 45 秒）。交给应月后，它会留在她枕边，不再占用背包。', usable: true },
    film_script: { id: 'film_script', name: '剧本《恶之花》', glyph: '剧', grade: '演出机会', category: 'tool', desc: '封面上四个字，墨迹未干。魏有福，你演。', effect: '使用：默戏 30 秒——进入「入戏」状态（无面鬼察觉范围 ×0.75），并恢复 4 点精神。冷却 45 秒。', usable: true }
  };
  PATCHES.forEach(p => {
    ITEMS[p.id] = { id: p.id, name: p.name, glyph: '拼', grade: '人体拼图', category: 'patch', desc: p.desc, effect: '不可使用。这是七位受害者留下的残躯，集齐后带往 1044 最深处卧室。', usable: false, victim: p.victim, age: p.age, loc: p.loc };
  });

  // ============================================================
  // 成长系统 · 可分配属性
  // ============================================================
  const ATTRS = [
    { id: 'body', name: '体力', glyph: '体', base: 4, max: 9999, desc: '每点：最大精神阈值 +6；移动速度 +2%；被追时精神流失 -2%（下限为原来的 50%）；近战伤害 +2%；战斗体力上限 +1。不设软上限。', short: '精神上限 · 近战 · 体力' },
    { id: 'brain', name: '脑力', glyph: '脑', base: 6, max: 9999, desc: '每点：镜神表情展示时间 +0.035 秒；手电耗电 -1.5%；镜神/楼长试炼中每高于 6 的 2 点，精神失误伤害 -1（最低 1）；降低诅咒装备精神损耗并拉长招式预判窗口。不设软上限。', short: '解谜容错 · 诅咒抵抗' },
    { id: 'charm', name: '魅力', glyph: '魅', base: -10, max: 9999, desc: '每高于 -10 的 6 点：徐琴灶台全品价格 -1 香火（最低 1）；每高于 -10 的 2 点：安神汤、招牌菜额外恢复 +1 精神；提高试镜与谈判成功率。不设软上限。', short: '商店折扣 · 事业 · 谈判' },
    { id: 'luck', name: '幸运', glyph: '幸', base: 9, max: 9999, desc: '每点：红烛不消耗概率 +1%；招魂成功率 +1%；钥匙暗格摸到招牌菜的概率 +0.3%；还影响暴击、武器耐久保留、硬直与战利品品质。不设软上限。', short: '暴击 · 耐久 · 战利品' }
  ];

  // ============================================================
  // 成长系统 · 技能（被动 / 主动，可加点升级）
  // ============================================================
  const SKILLS = [
    {
      id: 'acting', name: '演技', glyph: '演', kind: 'active', initial: 1, unlockFlag: null,
      levels: [
        { name: '中级演技', cost: 0, effect: '入戏（Q）：20 秒内无面鬼察觉范围 ×0.75；演出/试镜类失误精神伤害 -15%。冷却 60 秒。' },
        { name: '高级演技', cost: 1, effect: '入戏：25 秒内无面鬼察觉范围 ×0.60；演出/试镜失误 -25%；入戏期间首次演出成功额外 +1 香火。冷却 52 秒。' },
        { name: '大师演技', cost: 2, effect: '入戏：30 秒内无面鬼察觉范围 ×0.45；演出/试镜失误 -35%；入戏期间首次演出成功额外 +2 香火。冷却 45 秒。' }
      ]
    },
    {
      id: 'cooking', name: '厨艺', glyph: '厨', kind: 'active', initial: 1, unlockFlag: null,
      levels: [
        { name: '初级厨艺', cost: 0, effect: '下厨（R）：消耗 1 点香火做一顿热饭，恢复 16 点精神；安神汤、招牌菜恢复量额外 +2。冷却 40 秒。' },
        { name: '中级厨艺', cost: 1, effect: '下厨：消耗 1 香火，恢复 24 点精神；安神汤、招牌菜额外 +4。冷却 36 秒。' },
        { name: '高级厨艺', cost: 2, effect: '下厨：消耗 1 香火，恢复 34 点精神；安神汤、招牌菜额外 +6。冷却 32 秒。' }
      ]
    },
    {
      id: 'hide', name: '捉迷藏', glyph: '藏', kind: 'passive', initial: 0, unlockFlag: 'skill_hide',
      levels: [
        { name: '捉迷藏', cost: 0, effect: '被动：蹲行时无面鬼察觉范围 ×0.40，蹲行移速惩罚减轻。' },
        { name: '捉迷藏 · 熟练', cost: 1, effect: '被动：蹲行时无面鬼察觉范围 ×0.34。' },
        { name: '捉迷藏 · 精通', cost: 2, effect: '被动：蹲行时无面鬼察觉范围 ×0.28，蹲行移速再 +6%。' }
      ]
    },
    {
      id: 'mirror', name: '镜神的祝福', glyph: '镜', kind: 'passive', initial: 0, unlockFlag: 'skill_mirror_bless',
      levels: [
        { name: '镜神的祝福', cost: 0, effect: '被动：镜类/鬼怪类精神伤害 -10%；被追逐时精神流失 -8%。' },
        { name: '镜神的祝福 · 共鸣', cost: 1, effect: '被动：镜类/鬼怪类精神伤害 -15%；被追逐时精神流失 -13%。' },
        { name: '镜神的祝福 · 映照', cost: 2, effect: '被动：镜类/鬼怪类精神伤害 -20%；被追逐时精神流失 -18%。' }
      ]
    },
    {
      id: 'childking', name: '孩子王', glyph: '王', kind: 'passive', initial: 0, unlockFlag: 'skill_childking',
      levels: [
        { name: '孩子王', cost: 0, effect: '被动：1034/1084 的孩子类事件失误精神伤害 -45%；在这两个房间里无面鬼察觉范围 ×0.75。' },
        { name: '孩子王 · 孩子头', cost: 1, effect: '被动：孩子类事件失误精神伤害 -55%；在 1034/1084 察觉范围 ×0.70。' },
        { name: '孩子王 · 守护者', cost: 2, effect: '被动：孩子类事件失误精神伤害 -65%；在 1034/1084 察觉范围 ×0.65。' }
      ]
    },
    {
      id: 'zhaohun', name: '招魂', glyph: '魂', kind: 'active', initial: 0, unlockFlag: 'skill_zhaohun',
      levels: [
        { name: '招魂', cost: 0, effect: 'F级管理者天赋（主动，可装入技能槽）：唤起游魂。成功率 = 45% + 幸运 ×1% + 10%/额外等级（上限 95%）。成功：香火 +（2 + 等级），本层回响显形 20 秒，并震慑无面鬼 6 秒；失败：精神 -4。冷却 150 秒。' },
        { name: '招魂 · 唤灵', cost: 1, effect: '招魂成功率 +10%，成功时震慑无面鬼 8 秒；冷却 135 秒。' },
        { name: '招魂 · 引魂', cost: 2, effect: '招魂成功率 +20%，成功时额外获得 2 点香火；冷却 120 秒。' }
      ]
    },
    {
      id: 'touch', name: '触摸灵魂深处', glyph: '触', kind: 'active', initial: 0, unlockFlag: 'skill_touch',
      levels: [
        { name: '触摸灵魂深处的秘密', glyph: '触', cost: 0, effect: 'F级能力（主动，可装入技能槽）：触摸灵魂——恢复 24 点精神并读出当前目标提示；追逐中震慑无面鬼 10 秒。冷却 90 秒。' },
        { name: '触摸灵魂深处的秘密 · 倾听', cost: 1, effect: '触摸灵魂：恢复 32 点精神，震慑无面鬼 12 秒；冷却 78 秒。' },
        { name: '触摸灵魂深处的秘密 · 共鸣', cost: 2, effect: '触摸灵魂：恢复 42 点精神，震慑无面鬼 15 秒，并额外获得 1 点香火；冷却 66 秒。' }
      ]
    },
    {
      id: 'butcher', name: '午夜屠夫', glyph: '屠', kind: 'passive', initial: 0, unlockFlag: 'midnight_butcher',
      levels: [
        { name: '午夜屠夫 · 资格', cost: 0, effect: '隐藏职业被动：奔跑速度 +12%；被无面鬼追上时有 35% 概率反震，使其眩晕 7 秒且本次不扣精神（反震后冷却 30 秒）。' },
        { name: '午夜屠夫 · 见习', cost: 1, effect: '隐藏职业被动：奔跑速度 +17%；反震概率 45%，眩晕 8 秒。' },
        { name: '午夜屠夫 · 屠戮', cost: 2, effect: '隐藏职业被动：奔跑速度 +22%；反震概率 55%，眩晕 10 秒。' }
      ]
    }
  ];

  // ============================================================
  // 成长系统 · 等级与真实特权（等级由主线里程碑推导，见 game.js calcLevel）
  // ============================================================
  const LEVELS = [
    { lv: 1, title: '初入完美人生', unlock: '基础探索', desc: 'WASD 移动、手电、蹲行、奔跑。完成主线里程碑即可升级。' },
    { lv: 2, title: '正式玩家', unlock: '成长系统 · 属性加点 · 装备栏', desc: '解锁属性加点面板与装备栏；每次升级获得 2 点可分配属性点、1 点技能点。' },
    { lv: 3, title: '见习管理员', unlock: '444 号聊天室 · 回响感知 +15%', desc: '公寓时间 03:59–04:01 可按 T 进入 444 号聊天室；手电照出回响的范围 +15%。' },
    { lv: 4, title: '资深调查员', unlock: '第二主动技能槽（R）', desc: '按 Q / R 可同时携带两个主动技能；手电耗电 -10%。' },
    { lv: 5, title: '镜面行者', unlock: '精神阈值上限 +10', desc: '最大精神阈值 +10；所有主动技能冷却 -10%。' },
    { lv: 6, title: '见习楼长', unlock: '公寓内缓慢回神', desc: '在公寓内非追逐时每 12 秒恢复 1 点精神；公寓内移动速度 +10%。' },
    { lv: 7, title: '家人', unlock: '全属性 +2', desc: '体力、脑力、魅力、幸运 +2；在 1044 旧床休息恢复翻倍（+40）。' }
  ];

  // ============================================================
  // 444 号聊天室（Lv.3 + 已结识黄赢 + 里世界 03:59–04:01）
  // ============================================================
  const CHAT_444 = [
    { t: '03:59', who: '系统', text: '欢迎来到 444 号聊天室。本房间将于凌晨 04:01 自动关闭。', sys: true },
    { t: '03:59', who: '黄赢', text: '有人吗有人吗？新沪男科医院副院长黄赢，编号 0999，前来报到！' },
    { t: '03:59', who: '匿名 · 0998', text: '……今天三号床的病人又不见了。监控里，他自己走进了负一层的电梯。' },
    { t: '04:00', who: '匿名 · 0998', text: '你们有没有觉得，这游戏里的 NPC 太像真人了？' },
    { t: '04:00', who: '黄赢', text: '那是 AI 啦！我十四级了，明天去表层医院实习。' },
    { t: '04:00', who: '？？？', text: '十四级……你根本不知道等级意味着什么。', eerie: true },
    { t: '04:00', who: '？？？', text: '每升一级管理者，黑盒就会多开一层。别把属性点都点在地上。', eerie: true },
    { t: '04:00', who: '黄赢', text: '谁在说话？管理员，踢人！' },
    { t: '04:00', who: '系统', text: '检测到未登记账号「00000」。权限核对中……', sys: true },
    { t: '04:01', who: '系统', text: '聊天室即将关闭。请所有玩家立刻摘下头盔。', sys: true },
    { t: '04:01', who: '小八', text: '哥哥，帮我找找我的生日礼物，好不好？', eerie: true }
  ];

  // ============================================================
  // 玩家形象（4 套参考三视图；3D GLB 由混元3D生成后放入 game/assets/models/players/）
  // ============================================================
  const AVATARS = [
    { id: 'nv1', name: '白裙小提琴手', gender: '女', ref: '玩家形象参考/裁剪/nv1_avatar.jpg', source: '玩家形象参考/女1/04ed77709043bbee9f53c94bfe5123d1_720.jpg', views: { front: '玩家形象参考/裁剪/nv1_front.jpg', side: '玩家形象参考/裁剪/nv1_side.jpg', back: '玩家形象参考/裁剪/nv1_back.jpg' }, dir: '女1', model: 'game/assets/models/players/nv1.glb', color: '#f1f4fb', desc: '白色宫廷蓬蓬裙、双发髻、蓝蝴蝶结，怀里抱着小提琴。模型移植自《地球 Online》的 buildNv1 低模；本作新增肩/髋/裙摆/小提琴关节，待机、行走、轻击、重击、格挡与闪避都有真实肢体动作。' },
    { id: 'nv2', name: '荷花少女', gender: '女', ref: '玩家形象参考/裁剪/nv2_avatar.jpg', source: '玩家形象参考/形象2 荷花少女/c98e1907a674c96d5f3592da0e07d80d_720.jpg', views: { front: '玩家形象参考/裁剪/nv2_front.jpg', side: '玩家形象参考/裁剪/nv2_side.jpg', back: '玩家形象参考/裁剪/nv2_back.jpg' }, dir: '女2', model: 'game/assets/models/players/nv2.glb', color: '#cfe7d5', desc: '你提供并绑定骨骼与动作的「荷花少女」：薄荷色薄纱连衣裙、头纱与浅绿长发，持青绿色长笛；8 根骨骼、6 组动作（待机/行走/奔跑/跳跃/蹲下/蹲行）。' },
    { id: 'nan1', name: '紫衣长发客', gender: '男', ref: '玩家形象参考/裁剪/nan1_avatar.jpg', source: '玩家形象参考/男1/070696c18160517614ecd1c1e218a77a_720.jpg', views: { front: '玩家形象参考/裁剪/nan1_front.jpg', side: '玩家形象参考/裁剪/nan1_side.jpg', back: '玩家形象参考/裁剪/nan1_back.jpg' }, dir: '男1', model: 'game/assets/models/players/nan1.glb', color: '#5b4a86', desc: '深紫宽袖长袍、亮紫束腰、长发及腰与金色发簪。模型移植自《地球 Online》的 buildNan1 低模；本作新增肩/髋/宽袖/长发关节，待机、行走、轻击、重击、格挡与闪避都有真实肢体动作。' },
    { id: 'nan2', name: '星辉少年', gender: '男', ref: '玩家形象参考/裁剪/nan2_avatar.jpg', source: '玩家形象参考/形象4 星辉少年/efcbe8975f04aae988e481aa7d12cdef_720.jpg', views: { front: '玩家形象参考/裁剪/nan2_front.jpg', side: '玩家形象参考/裁剪/nan2_side.jpg', back: '玩家形象参考/裁剪/nan2_back.jpg' }, dir: '形象4 星辉少年', model: 'game/assets/models/players/nan2.glb', color: '#e7e2dc', desc: '银灰短发、白色镶金肩甲礼服、红围巾与黑色长靴（形象4 · 星辉少年）。已接入你新增的 FBX 高精 3D 模型：2.4 万三角面、1024 底色 + 法线贴图，1.72m 静态网格（无骨骼动画，游戏内以程序化步伐 / 蹲姿 / 跳跃驱动）。' }
  ];

  // ============================================================
  // 融合版 · 四梯度近战武器与传世遗物（独立于 20 项旧物品图鉴，避免破坏旧档计数）
  // ============================================================
  const WEAPONS = {
    bare: { id: 'bare', name: '徒手', glyph: '拳', tier: 'none', tierName: '徒手', damage: 4, durability: 0, range: 56, repair: false, curse: 0, legacy: false, source: '初始', desc: '没有武器时只能徒手挣扎。伤害最低，不消耗耐久。', negative: '' },
    cudgel: { id: 'cudgel', name: '封门短棍', glyph: '棍', tier: 'white', tierName: '白 · 普通搜刮', damage: 6, durability: 16, range: 62, repair: true, curse: 0, legacy: false, blockGuard: 1.25, source: '前期搜刮 / 邻居委托', desc: '门后找到的短木棍，握柄上缠着防滑布条。伤害平庸，但格挡时更省耐久。', negative: '' },
    steel_pipe: { id: 'steel_pipe', name: '断裂钢管', glyph: '管', tier: 'white', tierName: '白 · 普通搜刮', damage: 7, durability: 18, range: 64, repair: true, curse: 0, legacy: false, source: '1–5F 外来畸变掉落', desc: '半截生锈钢管，挥动时带起沉闷风声。', negative: '' },
    kitchen_knife: { id: 'kitchen_knife', name: '破旧菜刀', glyph: '刀', tier: 'white', tierName: '白 · 普通搜刮', damage: 8, durability: 14, range: 56, repair: true, curse: 0, legacy: false, source: '徐琴厨房 / 巡夜者掉落', desc: '卷刃的旧菜刀，对布料与表皮更有效。', negative: '' },
    crowbar: { id: 'crowbar', name: '撬棍', glyph: '撬', tier: 'white', tierName: '白 · 普通搜刮', damage: 7, durability: 22, range: 62, repair: true, curse: 0, legacy: false, source: '储物间 / 旧家具区', desc: '沉重的铁撬棍，结实耐用。', negative: '' },
    resentment_knife: { id: 'resentment_knife', name: '残怨餐刀', glyph: '怨', tier: 'blue', tierName: '蓝 · 低阶诅咒', damage: 9, durability: 20, range: 56, repair: false, curse: 1, legacy: false, source: '小怪 / 精英掉落', desc: '刀身映不出人影，只映出一张饥饿的嘴。', negative: '手持时持续消耗少量精神；攻击悲剧亡魂时精神消耗翻倍；离开里世界即销毁，不可修复。' },
    bug_blade: { id: 'bug_blade', name: '虫蚀短刃', glyph: '虫', tier: 'blue', tierName: '蓝 · 低阶诅咒', damage: 12, durability: 16, range: 58, repair: false, curse: 1.2, legacy: false, source: '虫楼掉落', desc: '刃面布满蜂窝般的细孔，砍中时仿佛有虫在鞘里爬。', negative: '手持时持续消耗少量精神；离开里世界即销毁，不可修复。' },
    rust_needle: { id: 'rust_needle', name: '锈蚀针刃', glyph: '针', tier: 'blue', tierName: '蓝 · 低阶诅咒', damage: 13, durability: 12, range: 62, repair: false, curse: 1.3, legacy: false, source: '针筒男掉落', desc: '细长如针的锈刃，刺入时会留下冰冷的腐蚀感。', negative: '手持时持续消耗少量精神；离开里世界即销毁，不可修复。' },
    child_blade: { id: 'child_blade', name: '诅咒孩童短刃', glyph: '童', tier: 'purple', tierName: '紫 · 高阶诅咒', damage: 18, durability: 12, range: 56, repair: false, curse: 2, legacy: false, source: '屠戮 · 哭（贺雨槐）', desc: '一把只到成人手掌长的短刃，缠着写满名字的纸布。', negative: '手持时明显消耗精神；攻击悲剧亡魂代价更高；离开里世界即销毁，不可修复。' },
    frost_apron: { id: 'frost_apron', name: '冻魂围裙', glyph: '霜', tier: 'purple', tierName: '紫 · 高阶诅咒', damage: 20, durability: 12, range: 58, repair: false, curse: 2.1, legacy: false, source: '屠戮 · 孟诗', desc: '冰柜雾气凝成的围裙，抽打时像一条冻硬的舌头。', negative: '手持时持续消耗精神；离开里世界即销毁，不可修复。' },
    gluttony_knives: { id: 'gluttony_knives', name: '暴食餐刀套装', glyph: '餐', tier: 'purple', tierName: '紫 · 高阶诅咒', damage: 26, durability: 14, range: 60, repair: false, curse: 2.2, legacy: false, source: '屠戮 · 徐琴', desc: '餐刀在掌心绕成一圈，始终指向最饥饿的地方。', negative: '手持时持续消耗精神；离开里世界即销毁，不可修复。' },
    eye_doll: { id: 'eye_doll', name: '瞳怨玩偶', glyph: '瞳', tier: 'purple', tierName: '紫 · 高阶诅咒', damage: 22, durability: 12, range: 58, repair: false, curse: 2.3, legacy: false, source: '屠戮 · 应月', desc: '布满纽扣眼睛的布偶，每道目光都像一枚暗钉。', negative: '手持时持续消耗精神；离开里世界即销毁，不可修复。' },
    faceless_shard: { id: 'faceless_shard', name: '无面碎片刃', glyph: '面', tier: 'purple', tierName: '紫 · 高阶诅咒', damage: 24, durability: 16, range: 62, repair: false, curse: 2.5, legacy: false, source: '屠戮 · 无面鬼', desc: '从空白面孔里拔出的刀刃，没有刀名，也没有倒影。', negative: '手持时持续消耗精神；离开里世界即销毁，不可修复。' },
    warden_coat: { id: 'warden_coat', name: '楼长刻痕大衣', glyph: '痕', tier: 'orange', tierName: '橙 · 传世屠戮遗物', damage: 32, durability: 30, range: 64, repair: false, curse: 1.5, legacy: true, source: '屠戮 · 楼长亡魂', desc: '沉甸甸的旧大衣，内衬密密麻麻刻着四十五道痕。可带回现实，反复携入副本。', negative: '移速 -8%；沉重衣物使闪避体力消耗 +20%；诅咒反噬较轻。' },
    soul_cleaver: { id: 'soul_cleaver', name: '残魂屠刀', glyph: '屠', tier: 'orange', tierName: '橙 · 终极传世遗物', damage: 46, durability: 25, range: 68, repair: false, curse: 2.5, legacy: true, source: '屠戮 · 小八（八号）', desc: '刀身缠绕七道残魂，挥下时整间屋子的光都会暗一瞬。可带回现实反复携入副本。', negative: '每秒流失 0.35 精神；理智上限的压迫感不会消退；不可修复。' },
    residual_guard: { id: 'residual_guard', name: '残念守护', glyph: '护', tier: 'orange', tierName: '橙 · 传世守护遗物', damage: 0, durability: 0, range: 0, kind: 'relic', repair: false, curse: 0, legacy: true, protect: true, source: '完美救赎 · 七魂归位', desc: '一枚温热的旧铜扣，被七位家人一起按进你的掌心。放在背包即生效。', negative: '无。死亡时少丢 1 件物品，属性扣减减半（向下取整）。' }
  };

  // ============================================================
  // 融合版 · 26 种敌人（数值取自清单 §4.V.4；全部可配置）
  // ============================================================
  const A_BASE = [{ type: 'resent', min: 1, max: 1 }, { type: 'scrap', min: 1, max: 1, chance: 0.55 }, { type: 'weapon', chance: 0.22, pool: ['cudgel', 'steel_pipe', 'kitchen_knife', 'crowbar'] }];
  const A_ELITE = [{ type: 'resent', min: 2, max: 3 }, { type: 'scrap', min: 2, max: 3 }, { type: 'weapon', chance: 0.45, pool: ['bug_blade', 'rust_needle', 'steel_pipe'] }, { type: 'weapon', chance: 0.2, pool: ['child_blade', 'faceless_shard'] }, { type: 'buff', attr: 'body', min: 1, max: 1, chance: 0.25 }];
  const B_SALVE = [{ type: 'warm', min: 3, max: 5 }, { type: 'cash', min: 250, max: 650 }];
  const ENEMIES = [
    { id: 'roamer', no: 1, name: '楼道巡夜者', level: 'Lv1–3', category: 'alien', type: 'alien', tier: '普通', hp: 45, baseDmg: 12, defCoeff: 0.05, shieldDurability: 0, floor: [1, 2, 3, 4, 5], highFloor: [6, 7, 8, 9, 10], windup: 0.6, attackCd: 1.6, range: 48, moveSpeed: 86, aggro: 175, desc: '残破老旧外套，面部一片模糊，四肢关节反向扭曲，脚下拖拽湿漉漉水渍。', mechanics: ['听觉感知：脚步、关门会引它调查', '巡逻游荡：噪音会改变路线并连锁增援', '扑击与挥爪：前摇 0.7/0.5 秒'], weakness: '背身偷袭；绕家具隔断视线；蹲行与关灯降低察觉', drop_salvation: A_BASE, drop_slaughter: A_BASE, evilOnKill: 0, flagsOnKill: [], unlock: '遭遇 2 次后解锁' },
    { id: 'chonglou', no: 2, name: '虫楼', level: 'Lv3–4', category: 'alien', type: 'alien', tier: '精英', hp: 130, baseDmg: 22, defCoeff: 0.12, shieldDurability: 30, floor: [6, 7, 8], windup: 0.75, attackCd: 1.8, range: 52, moveSpeed: 66, aggro: 190, desc: '人形躯体皮肤裂开，无数细小虫类在缝隙里蠕动；佝偻驼背，手臂细长。', mechanics: ['虫群散射：护盾可被高额爆发打穿', '诱饵识别：会被小号人蛹吸引 8 秒', '残血狂暴：低于 40% 攻速提升'], weakness: '火与强烈光线；狭窄处卡位；小号人蛹', drop_salvation: [{ type: 'item', id: 'cinema_pass', chance: 0.3 }, { type: 'scrap', min: 2, max: 4 }, ...A_ELITE], drop_slaughter: [...A_ELITE], evilOnKill: 1, flagsOnKill: [], unlock: '完成一次击杀或成功逃离后解锁' },
    { id: 'needle', no: 3, name: '针筒男', level: 'Lv4–5', category: 'alien', type: 'alien', tier: '精英', hp: 160, baseDmg: 26, defCoeff: 0.15, shieldDurability: 25, floor: [6, 7], windup: 0.8, attackCd: 2.0, range: 54, moveSpeed: 78, aggro: 210, desc: '消瘦灰白人形，双手握着巨大生锈医用针筒，身体布满穿刺孔洞。', mechanics: ['远程注射：中距离投掷并造成持续精神腐蚀', '近身突刺：贴脸时切换高伤害刺击', '迂回走位：会绕开障碍'], weakness: '投掷间隙近身；背身弱点 1.5 倍；掩体遮挡', drop_salvation: [{ type: 'item', id: 'cursed_photo', chance: 0.3 }, { type: 'scrap', min: 3, max: 5 }, ...A_ELITE], drop_slaughter: [...A_ELITE], evilOnKill: 1, flagsOnKill: [], unlock: '观察到远程攻击招式后解锁' },
    { id: 'tv_wraith', no: 4, name: 'TV 怨灵', level: 'Lv4', category: 'alien', type: 'alien', tier: '事件限定', hp: 180, baseDmg: 30, defCoeff: 0.10, shieldDurability: 60, floor: [4], windup: 0.7, attackCd: 1.5, range: 52, moveSpeed: 110, aggro: 999, desc: '从老旧电视机里爬出的半透明扭曲人形，周身闪烁雪花噪点。', mechanics: ['空间穿梭：可在附近屏幕闪现', '仪式机制：击杀可暴力终结 44 台仪式'], weakness: '在它爬出过程与闪现硬直期间集火；护盾可被爆发击碎', drop_salvation: [{ type: 'item', id: 'candle', min: 1, max: 2, chance: 0.8 }, { type: 'resent', min: 1, max: 2 }], drop_slaughter: [{ type: 'resent', min: 2, max: 3 }], evilOnKill: 2, flagsOnKill: ['tv_force_slain'], unlock: '经历电视仪式事件解锁' },
    { id: 'ku', no: 5, name: '哭（贺雨槐）', level: 'Lv3–4', category: 'specter', type: 'specter', tier: '悲剧亡魂 BOSS', boss: true, hp: 200, baseDmg: 24, defCoeff: 0.14, shieldDurability: 110, floor: [3], windup: 0.85, attackCd: 1.9, range: 60, moveSpeed: 68, aggro: 155, desc: '矮小孩童黑影，白色浑浊眼球，不停抽泣；周身漂浮零碎纸人。', mechanics: ['哭声幻听：持续缓慢扣精神，可击碎屏障终止', '捉迷藏幻象：召唤多个孩童幻象', '执念护盾 110：可被高额输出直接打碎'], weakness: '灵坛线索可削弱护盾；护身符与孩子王能抵抗其哭声', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'child_blade' }, { type: 'resent', min: 5, max: 7 }, { type: 'cash', min: 500, max: 800 }], evilOnKill: 8, flagsOnKill: ['ku_slain'], destroyDocs: ['doc:song'], unlock: '收集灵坛回响解锁完整档案', bossMarks: true },
    { id: 'meng', no: 6, name: '孟诗', level: 'Lv4', category: 'specter', type: 'specter', tier: '悲剧亡魂 BOSS', boss: true, hp: 240, baseDmg: 28, defCoeff: 0.16, shieldDurability: 140, floor: [3], windup: 0.95, attackCd: 2.1, range: 60, moveSpeed: 62, aggro: 150, desc: '灰白发髻，破旧围裙，双手沾满冰霜；孟晨的小男孩魂影伴随在侧。', mechanics: ['冰霜领域 130：压制精神恢复', '分魂召唤：召出孟晨幻影协同进攻', '执念护盾 140'], weakness: '读取冰柜线索可削弱护盾；击碎领域可解除压制', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'frost_apron' }, { type: 'resent', min: 6, max: 8 }, { type: 'cash', min: 650, max: 950 }], evilOnKill: 10, flagsOnKill: ['meng_slain'], destroyDocs: ['doc:meng', 'doc:meng_case'], unlock: '搜查 1031 冰柜并拾取回响解锁', bossMarks: true },
    { id: 'xuqin', no: 7, name: '徐琴', level: 'Lv5', category: 'specter', type: 'specter', tier: '悲剧亡魂 BOSS', boss: true, hp: 320, baseDmg: 34, defCoeff: 0.20, shieldDurability: 180, floor: [5], windup: 0.8, attackCd: 1.7, range: 62, moveSpeed: 86, aggro: 170, desc: '容貌艳丽苍白，血红瞳孔；锈蚀餐刀漂浮四周，裙摆沾满暗红血迹。', mechanics: ['餐刀风暴：多段投射，可被爆发击碎屏障', '情绪狂暴：受到高额爆发后攻速与伤害提升', '执念护盾 180'], weakness: '完成饭局剧情可削弱；格挡与闪避化解连斩；减伤与精神上限可硬扛狂暴', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'gluttony_knives' }, { type: 'resent', min: 7, max: 9 }, { type: 'cash', min: 800, max: 1200 }], evilOnKill: 14, flagsOnKill: ['xq_slain', 'xq_friend'], destroyDocs: ['evi:xuqin_kitchen'], unlock: '参与徐琴饭局剧情解锁完整档案', bossMarks: true },
    { id: 'yingyue', no: 8, name: '应月', level: 'Lv5–6', category: 'specter', type: 'specter', tier: '悲剧亡魂 BOSS', boss: true, hp: 360, baseDmg: 36, defCoeff: 0.22, shieldDurability: 200, floor: [8], windup: 0.9, attackCd: 2.0, range: 62, moveSpeed: 74, aggro: 170, desc: '红裙小女孩，无数眼睛虚影悬浮空中；身旁摆着破碎玩偶与鱼缸。', mechanics: ['万千眼瞳集群 220：锁定玩家、降低闪避', '鱼缸执念：交付鱼缸可大幅削弱本体', '执念护盾 200'], weakness: '高额范围输出可一次击碎全部眼瞳；鱼缸是她的执念', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'eye_doll' }, { type: 'resent', min: 8, max: 10 }, { type: 'cash', min: 900, max: 1300 }], evilOnKill: 16, flagsOnKill: ['yingyue_slain'], destroyDocs: ['doc:ying'], unlock: '搜查瞳屋线索解锁', bossMarks: true },
    { id: 'warden', no: 9, name: '楼长亡魂', level: 'Lv6–7', category: 'specter', type: 'specter', tier: '悲剧亡魂大 BOSS', boss: true, hp: 480, baseDmg: 42, defCoeff: 0.26, shieldDurability: 260, floor: [9], windup: 1.0, attackCd: 2.2, range: 64, moveSpeed: 70, aggro: 180, desc: '陈旧楼长大衣，手臂布满刻痕，周身缠绕血丝与旧住户记忆碎片。', mechanics: ['四幕试炼幻象集群 280：轮番进攻', '血丝牢笼：禁锢移动，可被打碎', '执念护盾 260'], weakness: 'AOE 可打碎全部幻象；完成试炼可削弱；纯数值爆发可跳阶段', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'warden_coat' }, { type: 'resent', min: 12, max: 16 }, { type: 'cash', min: 2000, max: 3000 }], evilOnKill: 22, flagsOnKill: ['warden_slain', 'path_of_slaughter'], destroyDocs: ['doc:rules', 'doc:meng_case', 'doc:forest', 'doc:truth'], unlock: '进入 1091 房间触发试炼解锁', bossMarks: true, skipTrial: true },
    { id: 'faceless', no: 10, name: '无面鬼', level: 'Lv5–6', category: 'specter', type: 'specter', tier: '剧情限定强力亡魂', boss: true, hp: 380, baseDmg: 40, defCoeff: 0.24, shieldDurability: 220, floor: [4, 5, 8, 9, 10], windup: 0.8, attackCd: 1.8, range: 62, moveSpeed: 116, aggro: 190, desc: '深蓝色旧外套，脸部完全空白；手指细长锋利，周身环绕暗红雾气。', mechanics: ['回头惩罚：不要回头事件中转身会即死', '暗红雾霭：持续消耗精神，可击碎屏障', '执念护盾 220'], weakness: '不回头；侧移躲开扑击；极高输出可正面破局', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'faceless_shard' }, { type: 'resent', min: 9, max: 12 }, { type: 'cash', min: 1200, max: 1800 }], evilOnKill: 12, flagsOnKill: ['faceless_slain'], destroyDocs: ['evi:no_look'], unlock: '触发不要回头事件解锁', bossMarks: true },
    { id: 'xiaoba', no: 11, name: '小八（八号）', level: 'Lv7', category: 'specter', type: 'specter', tier: '终章终极悲剧亡魂', boss: true, hp: 600, baseDmg: 48, defCoeff: 0.30, shieldDurability: 350, floor: [4], windup: 1.05, attackCd: 2.3, range: 66, moveSpeed: 82, aggro: 190, desc: '孩童半透明魂影，七名拼图住户亡魂环绕；整个房间漂着回忆碎片。', mechanics: ['七魂护卫：七名幻影各有独立耐久', '集体执念护盾 350', '两条路线：救赎合魂，或以杀证道'], weakness: '集齐七拼图会削弱护盾；高额范围输出可清空护卫；数值足够可直接击杀', drop_salvation: B_SALVE, drop_slaughter: [{ type: 'weapon', id: 'soul_cleaver' }, { type: 'resent', min: 20, max: 30 }, { type: 'cash', min: 5000, max: 8000 }], evilOnKill: 30, flagsOnKill: ['xiaoba_slain', 'path_of_slaughter'], destroyDocs: ['doc:rules', 'doc:meng', 'doc:song', 'doc:meng_case', 'doc:forest', 'doc:ying', 'doc:truth', 'patch:p1', 'patch:p2', 'patch:p3', 'patch:p4', 'patch:p5', 'patch:p6', 'patch:p7'], unlock: '进入终章房间自动解锁', bossMarks: true, finalBoss: true },
    { id: 'wet_footprints', no: 12, name: '湿脚印', level: 'Lv1', category: 'alien', type: 'alien', tier: '普通', hp: 30, baseDmg: 10, defCoeff: 0.03, shieldDurability: 0, floor: [1, 2], windup: 0.55, attackCd: 1.6, range: 46, moveSpeed: 70, aggro: 140, desc: '没有完整躯体，只有一串湿漉漉的赤脚脚印自行移动，经过处留下水渍。', mechanics: ['无体尾随：靠近后持续造成精神压迫', '水渍定位：关灯可让它暂时丢失方位', '无护盾，低耐久'], weakness: '任意武器直接驱散；保持距离或转身逼退', drop_salvation: [{ type: 'resent', min: 1, max: 1 }, { type: 'bottle', chance: 0.3 }], drop_slaughter: [{ type: 'resent', min: 1, max: 2 }], evilOnKill: 0, flagsOnKill: [], unlock: '首次被尾随受惊后解锁' },
    { id: 'whisperer', no: 13, name: '墙角低语者', level: 'Lv1–2', category: 'alien', type: 'alien', tier: '普通', hp: 35, baseDmg: 11, defCoeff: 0.04, shieldDurability: 20, floor: [1, 2], windup: 0.65, attackCd: 1.8, range: 46, moveSpeed: 58, aggro: 160, desc: '贴在墙角阴影里的一团薄黑影，只露出一张不断开合的嘴。', mechanics: ['低语扰神：持续造成小额精神损耗', '方位误导：把玩家引向另一侧巡逻路线', '幻觉屏障 20'], weakness: '爆发可击碎屏障立即终止低语；背身偷袭', drop_salvation: A_BASE, drop_slaughter: [...A_BASE, { type: 'resent', min: 1, max: 2 }], evilOnKill: 0, flagsOnKill: [], unlock: '连续两次听到耳语后解锁' },
    { id: 'rag_puppet', no: 14, name: '破布傀儡', level: 'Lv2', category: 'alien', type: 'alien', tier: '普通', hp: 50, baseDmg: 13, defCoeff: 0.06, shieldDurability: 30, floor: [2, 3], windup: 0.8, attackCd: 1.9, range: 50, moveSpeed: 54, aggro: 150, desc: '碎布、旧衣与稻草缝成的人形，关节僵硬错位，手臂过长。', mechanics: ['慢走扑抱：贴身环抱压制并持续扣精神', '布料减伤：钝器效率偏低，利刃更有效', '挣脱 30：连续攻击或闪避挣脱'], weakness: '利刃快速撕开布料；拉开距离让它重新转向', drop_salvation: [{ type: 'weapon', chance: 0.35, pool: ['cudgel', 'steel_pipe'] }, { type: 'scrap', min: 1, max: 2 }, { type: 'resent', min: 1, max: 1 }], drop_slaughter: A_BASE, evilOnKill: 0, flagsOnKill: [], unlock: '经历一次扑抱挣脱后解锁' },
    { id: 'corridor_shade', no: 15, name: '走廊伪装影', level: 'Lv1–2', category: 'alien', type: 'alien', tier: '普通 · 教学', hp: 25, baseDmg: 9, defCoeff: 0.02, shieldDurability: 0, floor: [2, 3, 4], windup: 0.45, attackCd: 1.9, range: 44, moveSpeed: 64, aggro: 110, desc: '伪装成墙面剥落、杂物堆或一团深色阴影，轮廓比正常污渍略大。', mechanics: ['环境伪装：手电扫照或走近才显形', '贴脸突袭：显形后短促扑咬一次', '无护盾，耐久极低'], weakness: '手电提前照出；先手一击即可驱散', drop_salvation: [{ type: 'resent', min: 1, max: 1 }, { type: 'scrap', chance: 0.4 }], drop_slaughter: [{ type: 'resent', min: 1, max: 1 }], evilOnKill: 0, flagsOnKill: [], unlock: '识破一次伪装后解锁' },
    { id: 'chandelier', no: 16, name: '吊灯影', level: 'Lv2', category: 'alien', type: 'alien', tier: '普通', hp: 40, baseDmg: 12, defCoeff: 0.05, shieldDurability: 25, floor: [2, 3], windup: 0.75, attackCd: 1.8, range: 56, moveSpeed: 60, aggro: 150, desc: '从吊灯或管线垂落的细长黑影，摆到最低点时探出爪击。', mechanics: ['悬垂摆动：弧线范围内会被扫中', '摆荡突袭：摆动加大是前摇', '悬挂掉落：受伤后短暂贴地'], weakness: '观察摆动节奏，在回摆间隙穿过；远程或长柄武器', drop_salvation: A_BASE, drop_slaughter: A_BASE, evilOnKill: 0, flagsOnKill: [], unlock: '观察一次摆荡突袭后解锁' },
    { id: 'crawler', no: 17, name: '水渍爬行者', level: 'Lv2–3', category: 'alien', type: 'alien', tier: '普通', hp: 42, baseDmg: 12, defCoeff: 0.05, shieldDurability: 25, floor: [2, 3], windup: 0.6, attackCd: 1.5, range: 46, moveSpeed: 82, aggro: 150, desc: '贴地爬行的一滩湿黑影子，四肢像被拉长的水痕，沿墙根绕脚游走。', mechanics: ['贴地绕行：绕到腿侧或身后攻击', '缠脚减速：降低移动与闪避速度', '贴地难瞄：部分横扫效率低'], weakness: '下压视角或用范围攻击；击退后缩回湿暗处', drop_salvation: [...A_BASE, { type: 'resent', chance: 0.4 }], drop_slaughter: A_BASE, evilOnKill: 0, flagsOnKill: [], unlock: '被缠脚一次后解锁' },
    { id: 'split_corpse', no: 18, name: '裂口皮尸', level: 'Lv3', category: 'alien', type: 'alien', tier: '普通', hp: 70, baseDmg: 16, defCoeff: 0.08, shieldDurability: 40, floor: [3, 4, 5], windup: 0.65, attackCd: 1.7, range: 50, moveSpeed: 78, aggro: 165, desc: '表皮沿躯干与手臂裂开黑缝，指甲粗长，走路时皮肤摩擦发出干裂声。', mechanics: ['连续抓挠：短前摇三连抓，末击击退', '破肤溅射：受击时溅出腐蚀黑液', '硬直窗口：三连抓后有收势间隙'], weakness: '格挡一次三连抓可解锁档案；收势间隙反打', drop_salvation: [{ type: 'resent', min: 1, max: 2 }, { type: 'scrap', min: 1, max: 2 }, { type: 'weapon', chance: 0.25, pool: ['kitchen_knife', 'steel_pipe'] }], drop_slaughter: [...A_BASE, { type: 'resent', min: 1, max: 2 }], evilOnKill: 1, flagsOnKill: [], unlock: '格挡一次三连抓后解锁' },
    { id: 'eavesdropper', no: 19, name: '窃听耳', level: 'Lv3', category: 'alien', type: 'alien', tier: '普通', hp: 65, baseDmg: 15, defCoeff: 0.07, shieldDurability: 35, floor: [3, 4, 5], windup: 0.8, attackCd: 2.0, range: 54, moveSpeed: 60, aggro: 180, desc: '悬浮半空的一只巨耳，耳道暗红；转动耳廓锁定声源，随后猛然尖啸。', mechanics: ['耳鸣定位：跑动、开门会缩短察觉半径', '锁定尖啸：范围精神损耗并干扰方向感', '尖啸屏障 35'], weakness: '屏息与蹲下静音破坏锁定；爆发打断尖啸', drop_salvation: [...A_BASE, { type: 'resent', min: 1, max: 2 }], drop_slaughter: [...A_BASE, { type: 'resent', min: 1, max: 2 }], evilOnKill: 1, flagsOnKill: [], unlock: '被尖啸命中一次后解锁' },
    { id: 'frost_wraith', no: 20, name: '凝霜怪', level: 'Lv3–4', category: 'alien', type: 'alien', tier: '普通', hp: 75, baseDmg: 17, defCoeff: 0.09, shieldDurability: 50, floor: [3, 4], windup: 0.8, attackCd: 1.9, range: 50, moveSpeed: 64, aggro: 155, desc: '冰雾与白霜凝成的模糊人形，走过地面泛白结霜。', mechanics: ['寒气领域：压制行动速度与精神回复', '霜晶外壳：减伤，击碎后本体变脆', '冰雾遮蔽：接近才看清轮廓'], weakness: '爆发打碎领域与外壳；保持机动', drop_salvation: [...A_BASE, { type: 'weapon', chance: 0.25, pool: ['rust_needle', 'kitchen_knife'] }], drop_slaughter: [...A_BASE, { type: 'resent', min: 1, max: 2 }], evilOnKill: 1, flagsOnKill: [], unlock: '看清凝霜本体后解锁' },
    { id: 'spider', no: 21, name: '吐丝蛛', level: 'Lv4', category: 'alien', type: 'alien', tier: '普通', hp: 80, baseDmg: 17, defCoeff: 0.09, shieldDurability: 45, floor: [4, 5], windup: 0.8, attackCd: 2.0, range: 58, moveSpeed: 72, aggro: 170, desc: '墙顶或管线缝隙里的多肢黑蛛，腹端垂着黏丝，吐丝前腹部鼓胀发亮。', mechanics: ['垂丝缠绕：定身并向其方向拉扯', '伏击吐丝：封住走位，逼迫进入伏击范围', '丝囊 45：打爆可解除缠绕'], weakness: '优先击破丝囊；近身划击后它会翻墙上顶', drop_salvation: [...A_BASE, { type: 'resent', min: 1, max: 2 }], drop_slaughter: [...A_BASE, { type: 'resent', min: 1, max: 2 }], evilOnKill: 1, flagsOnKill: [], unlock: '被丝缠住一次后解锁' },
    { id: 'mirror_shadow', no: 22, name: '镜中拓影', level: 'Lv4', category: 'alien', type: 'alien', tier: '精英', hp: 100, baseDmg: 20, defCoeff: 0.11, shieldDurability: 60, floor: [4, 5, 6], windup: 0.75, attackCd: 1.7, range: 54, moveSpeed: 92, aggro: 185, desc: '从镜面拓出的玩家暗色倒影，轮廓一致、动作镜像，表面有镜面裂纹。', mechanics: ['镜像复刻：延迟半拍复刻玩家招式', '镜像反击：玩家重击落空时反打', '镜面裂隙 60：击碎或打断复刻可削弱'], weakness: '重击后不要立刻收招；拉开距离中断复刻', drop_salvation: A_ELITE, drop_slaughter: A_ELITE, evilOnKill: 2, flagsOnKill: [], unlock: '遭遇镜像反击后解锁' },
    { id: 'coffin_nailer', no: 23, name: '钉棺人', level: 'Lv4–5', category: 'alien', type: 'alien', tier: '精英', hp: 110, baseDmg: 21, defCoeff: 0.12, shieldDurability: 65, floor: [5, 6], windup: 1.0, attackCd: 2.3, range: 58, moveSpeed: 54, aggro: 175, desc: '扛着布满锈钉旧木板的高瘦人形，动作慢，每一下都沉重。', mechanics: ['锈钉板重击：范围大，命中附带破防硬直', '慢步压迫：需利用家具隔断拉长距离', '破甲素材：重击间隙是反打窗口'], weakness: '绕背输出；躲过钉板重击后从侧后反打', drop_salvation: A_ELITE, drop_slaughter: A_ELITE, evilOnKill: 2, flagsOnKill: [], unlock: '躲过一次钉板重击后解锁' },
    { id: 'blood_walker', no: 24, name: '血渍行走者', level: 'Lv5', category: 'alien', type: 'alien', tier: '精英', hp: 105, baseDmg: 20, defCoeff: 0.11, shieldDurability: 55, floor: [5, 6, 7], windup: 0.8, attackCd: 1.9, range: 54, moveSpeed: 86, aggro: 185, desc: '由地板上一摊血渍聚合而成的人形，边缘滴落血线，被打散后会回流重聚。', mechanics: ['血渍聚合：离开血迹后本体变脆', '溅射腐蚀：挥击甩出血滴，落点持续伤害', '溃散重聚 55：数秒内未被再次打散会重聚'], weakness: '连续输出了结，或用手电/火照逼退重聚', drop_salvation: A_ELITE, drop_slaughter: A_ELITE, evilOnKill: 2, flagsOnKill: [], unlock: '见证一次溃散重聚后解锁' },
    { id: 'grinder', no: 25, name: '楼道绞肉客', level: 'Lv5–6', category: 'alien', type: 'alien', tier: '精英', hp: 140, baseDmg: 25, defCoeff: 0.14, shieldDurability: 70, floor: [5, 6, 7, 8], windup: 0.65, attackCd: 1.45, range: 56, moveSpeed: 96, aggro: 195, desc: '手提钝刃与短锯的壮硕畸变体，皮肉松弛下垂，高速连斩时武器带风声。', mechanics: ['钝刃高速连斩：贴身连续挥砍', '追击压制：长走廊上提速追近', '残血狂暴：低于 35% 攻速与伤害提升'], weakness: '拐入房间隔断；格挡或闪避逐个化解连斩', drop_salvation: A_ELITE, drop_slaughter: A_ELITE, evilOnKill: 2, flagsOnKill: [], unlock: '撑过一轮连斩后解锁' },
    { id: 'cocoon_hatcher', no: 26, name: '黑茧孵出者', level: 'Lv6', category: 'alien', type: 'alien', tier: '精英', hp: 150, baseDmg: 26, defCoeff: 0.15, shieldDurability: 75, floor: [7, 8, 9], windup: 0.85, attackCd: 1.9, range: 56, moveSpeed: 70, aggro: 180, desc: '从墙茧里钻出的多肢畸变体，背甲挂着茧丝，关节黑壳坚硬。', mechanics: ['多肢畸变：近身左右两侧同时扫击', '虫潮召唤：定时召唤低耐久小虫', '硬壳减伤 75：腹侧与无壳部位更有效'], weakness: '绕后攻击腹侧；范围输出清空虫群', drop_salvation: A_ELITE, drop_slaughter: A_ELITE, evilOnKill: 2, flagsOnKill: [], unlock: '清空一次虫群后解锁' }
  ];
  const ENEMY_MAP = {};
  ENEMIES.forEach(e => { ENEMY_MAP[e.id] = e; });

  // ============================================================
  // 融合版 · 现实经营配置（数值初值，全部可调）
  // ============================================================
  const RESEARCH = [
    { id: 'E1', series: '工程改造', name: '武器研磨', prereq: null, cash: 800, intel: 10, nights: 2, max: 5, effect: '武器伤害 +5% / 级（4 级起收益减半）' },
    { id: 'E2', series: '工程改造', name: '耐久强化', prereq: 'E1', cash: 1200, intel: 15, nights: 2, max: 5, effect: '武器耐久损耗 -4% / 级（4 级起收益减半）' },
    { id: 'E3', series: '工程改造', name: '词条铭刻', prereq: 'E2', cash: 2500, intel: 25, nights: 3, max: 2, effect: '附加 1 条战斗词条 / 级（暴击率、格挡减伤或偷袭倍率）' },
    { id: 'E4', series: '工程改造', name: '装备强化', prereq: 'E2', cash: 2000, intel: 20, nights: 3, max: 4, effect: '饰品 / 护具强度 +6% / 级' },
    { id: 'E5', series: '工程改造', name: '灵魂锚定', prereq: 'E4', cash: 3200, intel: 30, nights: 3, max: 1, effect: '死亡装备丢失概率降低，优先保护高阶武器' },
    { id: 'S1', series: '灵性增幅', name: '符器强化', prereq: null, cash: 800, intel: 10, nights: 2, max: 4, effect: '符器 / 道具时长与强度 +8% / 级' },
    { id: 'S2', series: '灵性增幅', name: '安神阵列', prereq: 'S1', cash: 1500, intel: 15, nights: 2, max: 3, effect: '下一次里世界开局精神上限 +5 / 级' },
    { id: 'S3', series: '灵性增幅', name: '残响过滤', prereq: 'S2', cash: 2000, intel: 20, nights: 3, max: 3, effect: '怨念反噬概率 -10% / 级' },
    { id: 'A1', series: '安防反制', name: '反跟踪', prereq: null, cash: 1000, intel: 10, nights: 2, max: 3, effect: '现实事件概率 -6% / 级' },
    { id: 'A2', series: '安防反制', name: '居所加固', prereq: 'A1', cash: 1500, intel: 15, nights: 2, max: 2, effect: '居所安防度上限 +5 / 级' },
    { id: 'A3', series: '安防反制', name: '应急撤离', prereq: 'A1', cash: 1800, intel: 15, nights: 2, max: 1, effect: '现实危险脱身与物证转运余地提升' },
    { id: 'I1', series: '情报分析', name: '档案解析', prereq: null, cash: 800, intel: 15, nights: 2, max: 4, effect: '洞察值 +5 / 级' },
    { id: 'I2', series: '情报分析', name: '生物扫描', prereq: 'I1', cash: 1500, intel: 20, nights: 3, max: 1, effect: '怪物弱点提示档位 +1' },
    { id: 'I3', series: '情报分析', name: '线索追踪', prereq: 'I1', cash: 1200, intel: 15, nights: 2, max: 3, effect: '隐藏物 / 回响高亮范围 +10% / 级' }
  ];
  const CAREER_ROLES = [
    { id: 'extra', name: '群众演员', threshold: 1, repReq: 0, material: '', materialCost: 0, pay: [100, 300], rep: [0, 2], pub: [0, 0], desc: '无素材门槛，低片酬，少量现金与片场经验。无风险，攒履历。' },
    { id: 'support', name: '配角', threshold: 2, repReq: 10, material: 'any', materialCost: 3, pay: [500, 1200], rep: [5, 10], pub: [0, -2], desc: '需要对应素材 ×3 与口碑 ≥10。温情戏稳公众形象，反派戏涨演技但压形象。' },
    { id: 'lead', name: '主角', threshold: 4, repReq: 30, material: 'any', materialCost: 6, pay: [2000, 4000], rep: [10, 15], pub: [0, -8], desc: '需要匹配素材成组 ×6 与口碑 ≥30。高片酬与稳定人脉，反派角色会情绪反噬。' },
    { id: 'auteur', name: '名导合作', threshold: 6, repReq: 60, material: 'any', materialCost: 8, pay: [6000, 10000], rep: [15, 20], pub: [0, -5], desc: '需要演技造诣 6、口碑 ≥60 与代表作。高额片酬与调查人脉，同时提高曝光与警戒。' }
  ];
  const CAREER_EXPRESSIONS = [
    { id: 'restrain', name: '克制', genre: 'warm', desc: '把情绪压在小动作里，适合正剧与普通人角色。' },
    { id: 'outward', name: '外放', genre: 'warm', desc: '情绪鲜明，适合温情戏与商业片。' },
    { id: 'empathy', name: '共情', genre: 'warm', desc: '消耗温情碎片，稳定口碑与现实精神。' },
    { id: 'villain', name: '反派阴沉', genre: 'villain', desc: '消耗怨念残响，片酬与演技见长，但压低公众形象并损耗现实精神。' }
  ];
  const FURNITURE = {
    normal: { name: '普通家具', cost: 200, cap: 8, effect: '舒适 +2 · 档案完整度 +2%', glyph: '柜' },
    security: { name: '安防家具', cost: 400, cap: 6, effect: '安防 +3', glyph: '锁' },
    spiritual: { name: '灵性家具', cost: 500, cap: 8, effect: '灵性 +3 · 道具效果 +3%', glyph: '香' }
  };
  const HOMES = {
    rental: { name: '出租屋 · 基础改造', cost: 0, comfort: 0, security: 0, spiritual: 0, chapter: 1, desc: '局促但安全。可做基础家装与安防改造，不能买房、开店或研发高阶科技。' },
    commodity: { name: '城市高层商品房', cost: 10000, comfort: 25, security: 25, spiritual: 5, chapter: 2, desc: '现代安防与监控密布，精神恢复快；难以承接旧时代亡魂记忆，灵性家具效果弱。' },
    oldhouse: { name: '老城区独栋老宅', cost: 8000, comfort: 15, security: 8, spiritual: 25, chapter: 2, desc: '最易承接里世界记忆回响，可搭私人密室；原生安防差，灵性过高会招来异象。' }
  };
  const VEHICLES = [
    { id: 'commuter', name: '通勤代步车', cost: 1500, convenience: 10, stealth: 0, protection: 0, alert: 0, stats: { speed: '低', accel: '低', handling: '中', stealth: '中', protection: '低' }, desc: '日常通勤、走访采购；机动平平，被跟踪时难以脱身。' },
    { id: 'safe', name: '改装安全车', cost: 6000, convenience: 10, stealth: 15, protection: 15, alert: 0, stats: { speed: '中', accel: '中', handling: '中', stealth: '高', protection: '中高' }, desc: '隐藏储物、车厢防护、反跟踪与应急改装；偏自保与物证转运。' },
    { id: 'performance', name: '高性能车', cost: 10000, convenience: 15, stealth: 10, protection: 5, alert: 5, stats: { speed: '高', accel: '高', handling: '高', stealth: '低', protection: '中' }, desc: '极速与操控出众，快速摆脱跟踪；高调出行会抬高警戒值。' }
  ];
  const VEHICLE_MODS = [
    { id: 'engine', name: '引擎调校', cost: 1200, effect: '驾驶极速与加速提升' },
    { id: 'armor', name: '防护加固', cost: 1500, effect: '碰撞损耗降低，现实事件防护 +4' },
    { id: 'stealth', name: '隐蔽套件', cost: 1500, effect: '反跟踪与隐蔽 +4' }
  ];
  const STORES = [
    { id: 'antique', name: '古董旧物店', cost: 3000, baseRevenue: 420, operating: 120, desc: '收购旧书信、老照片与遗物，掩护里世界物证；需密室封存怨念旧物。', risk: '普通' },
    { id: 'studio', name: '表演工作室', cost: 6000, baseRevenue: 560, operating: 180, desc: '稳定现金流与娱乐圈人脉，可自主投资项目；大量使用怨念素材会让员工失眠。', risk: '中' },
    { id: 'agency', name: '私家侦探事务所', cost: 8000, baseRevenue: 720, operating: 260, desc: '合法调阅公开档案、接受委托；调查连环悬案极易引起真凶注意，需要安保预算。', risk: '高' }
  ];
  const EMPLOYEES = [
    { role: 'clerk', name: '店员', salary: 150, hire: 300, desc: '维持店铺营收与库存', glyph: '店' },
    { role: 'security', name: '安保', salary: 300, hire: 500, desc: '反跟踪、防破坏、押运物证', glyph: '安' },
    { role: 'assistant', name: '助理', salary: 200, hire: 350, desc: '走访证人、整理线索、分担调查风险', glyph: '助' },
    { role: 'researcher', name: '研发员', salary: 400, hire: 600, desc: '加快研发周期、提升改造产能', glyph: '研' }
  ];
  const COMPANY_LEVELS = [
    { level: 0, name: '个体经营', deptSlots: 0, employeeCap: 2, projectSlots: 1, researchMul: 1.0 },
    { level: 1, name: '初创', deptSlots: 1, employeeCap: 2, projectSlots: 1, researchMul: 1.0 },
    { level: 2, name: '成长期', deptSlots: 2, employeeCap: 4, projectSlots: 2, researchMul: 1.3 },
    { level: 3, name: '中型', deptSlots: 3, employeeCap: 7, projectSlots: 3, researchMul: 1.6 },
    { level: 4, name: '集团', deptSlots: 4, employeeCap: 12, projectSlots: 4, researchMul: 2.0 }
  ];
  const DEPARTMENTS = [
    { id: 'business', name: '业务部', desc: '接项目 / 委托 / 演出，增加项目基础营收 8%' },
    { id: 'research', name: '研发部', desc: '研发速度 +15%，提高改造产能' },
    { id: 'security', name: '安保部', desc: '现实风险事件概率 -12%' },
    { id: 'hr', name: '人事行政', desc: '雇佣成本 -10%，雇员忠诚度更稳定' }
  ];
  const PROJECTS = [
    { id: 'commercial', name: '商业短片', base: 650, nights: 1, cost: 150, desc: '短周期，稳定小额营收' },
    { id: 'investigation', name: '旧案走访委托', base: 1200, nights: 2, cost: 300, desc: '周期两夜，稍高营收' },
    { id: 'feature', name: '长片 / 大型委托', base: 2600, nights: 3, cost: 600, desc: '周期三夜，高营收但占用资金' }
  ];
  const DISTRICTS = [
    { id: 'oldcore', name: '老城核心 · 北街片区', chapter: 1, x: 0, y: 0, w: 2740, h: 800, color: '#c4a076', desc: '出租屋、片场、派出所、体验馆、街坊小店。开局活动区。' },
    { id: 'residential', name: '住宅与邻里片区', chapter: 2, x: 0, y: 800, w: 2740, h: 1410, color: '#b8a98f', desc: '老公寓、独栋住宅、茶馆、小公园与走访住所。' },
    { id: 'commercial', name: '商业服务片区', chapter: 2, x: 3000, y: 800, w: 920, h: 1720, color: '#c2986f', desc: '古董店、旧货市场、车行汽修、餐馆夜宵与诊所。' },
    { id: 'public', name: '公共文化片区', chapter: 3, x: 140, y: 2210, w: 2600, h: 750, color: '#9baeb2', desc: '社区医院、邮局、社区中心、学校与福利院旧址。' },
    { id: 'industry', name: '产业与城郊片区', chapter: 4, x: 4200, y: 800, w: 1780, h: 2160, color: '#8e9b97', desc: '事务所、工作室、公司办公楼、旧厂仓库与城郊公路。' }
  ];
  MAPS.realworld.districts = DISTRICTS;
  const SLAUGHTER_DOC_LABELS = {
    'evi:xuqin_kitchen': '徐琴的灶台与饭局证词',
    'evi:no_look': '不要回头事件的现场记录',
    'patch:p1': '拼图物证 · 崔天赐', 'patch:p2': '拼图物证 · 崔彩依', 'patch:p3': '拼图物证 · 肖晴', 'patch:p4': '拼图物证 · 张灵梵', 'patch:p5': '拼图物证 · 阿美', 'patch:p6': '拼图物证 · 魏有福', 'patch:p7': '拼图物证 · 谷烨'
  };
  const SLAUGHTER_ENDING = {
    id: 'slaughter', kicker: 'ENDING · 以杀证道', title: '血色黎明', sub: '你把所有悲剧都杀成了静音。',
    paragraphs: [
      '你收回刀。小八的魂影在最后一声哭泣里碎成七片，七位家人的残魂围着你转了一圈，也像被风吹散的纸灰，彻底消失在1044最深处的卧室。',
      '系统没有播放《相亲相爱一家人》。屏幕上只剩一行冰冷的血字：检测到玩家「00000」以屠戮完成终章。物证栏一一灰化，所有尚未说出口的名字，都被你亲手按进了黑暗。',
      '!你活下来了。你也变得很强。强到再也不必听谁讲完一个故事。',
      '回到现实，厉雪的电话一遍遍响起，又一遍遍自动挂断。孟诗的冰柜、八号的短歌、应月的生日礼物——那些原本可以被法律与记忆接住的东西，如今只剩卷宗里被墨迹涂黑的空洞。',
      '黑盒在你心口轻轻震动。它没有合上。它只是在等下一次，等你再次举起刀。',
      '清晨的窗外，新沪依旧车水马龙。你照常去片场，照常试镜，照常对每个人微笑。只是镜子里的人，眼睛里再也没有光了。'
    ]
  };
  const HISTORY_META = [
    { id: 'front', no: '结局 01', name: '醒来的演员', desc: '只打开正面的盖子，找到离开的路。' },
    { id: 'back', no: '结局 02', name: '第四十六次', desc: '只打开反面的盖子——和上任楼长一样的路。' },
    { id: 'both', no: '真结局', name: '这个世界的家人', desc: '完成现实调查、七块拼图与楼长继承后，同时打开黑盒的两面。' },
    { id: 'slaughter', no: '屠戮结局', name: '血色黎明', desc: '以杀证道，亲手斩断七魂。与真结局并列收录。' }
  ];

  window.GameData = {
    W, H, APT_W, APT_H, RW_W, RW_H, FLOOR_H, APT_SPAWN, FLOOR_META, APT_GATES,
    floorTop, floorAtY,
    ECHOES, PATCHES, SHOP_ITEMS, STARTING_INVENTORY, DOCS, ENDING_META, ENDINGS, PROFILE,
    WATCHERS, MAPS, INTERACTABLES, DIALOGUES,
    ITEMS, ATTRS, SKILLS, LEVELS, CHAT_444, AVATARS,
    WEAPONS, ENEMIES, ENEMY_MAP, RESEARCH, CAREER_ROLES, CAREER_EXPRESSIONS, FURNITURE, HOMES, VEHICLES, VEHICLE_MODS,
    STORES, EMPLOYEES, COMPANY_LEVELS, DEPARTMENTS, PROJECTS, DISTRICTS, SLAUGHTER_DOC_LABELS, SLAUGHTER_ENDING, HISTORY_META,
    REAL_ROADS, REAL_BUILDINGS, REAL_OLD_COLLIDERS, REALWORLD_COLLIDERS, DRIVE_START,
    REAL_BUILDING_PANELS, REAL_BUILDING_NOTES, CITY_DOORS,
    INTERIORS, INTERIOR_PRESETS, INTERIOR_SPAWN
  };
})();
