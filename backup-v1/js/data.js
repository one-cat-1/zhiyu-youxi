/* ============================================================
   完美人生：里世界 — 世界数据
   以《我的治愈系游戏》里世界设定为灵感的非商业同人作品
   ============================================================ */
(function () {
  'use strict';

  const W = 1280, H = 720, WORLD_W = 4200, WORLD_H = 3000;

  const ZONES = [
    { id: 'home', name: '幸福小区', sub: '所有灯都为你留着', bounds: { x: 140, y: 1780, w: 1240, h: 920 }, accent: '#dfb573' },
    { id: 'school', name: '启明学校', sub: '应到四十一人，实到四十一人', bounds: { x: 140, y: 160, w: 1240, h: 1080 }, accent: '#7fb0b8' },
    { id: 'park', name: '童梦游乐园', sub: '音乐停下之前，请不要离场', bounds: { x: 1760, y: 160, w: 1080, h: 1080 }, accent: '#d5808a' },
    { id: 'street', name: '晚灯街', sub: '整条街只有一家店还亮着', bounds: { x: 1720, y: 1760, w: 1100, h: 920 }, accent: '#e0a65c' },
    { id: 'factory', name: '第七纺织厂', sub: '我们缝补的不是布料', bounds: { x: 3180, y: 1760, w: 920, h: 980 }, accent: '#c85654' }
  ];

  const RELICS = [
    {
      id: 'card', flag: 'relic_card', name: '褪色的生日贺卡', glyph: '✉', zone: '幸福小区', zoneId: 'home',
      desc: '信封上的字被雨水晕开了，只看得清“念念”两个字。寄件人地址一栏写着：明年一定回来。',
      clue: '4号信箱藏在 1、2、3、5、6 之间。念念说，它有点怕生，要用手电照一照才会出现。'
    },
    {
      id: 'patch', flag: 'relic_patch', name: '未拆封的退烧贴', glyph: '✚', zone: '晚灯街 · 仁和诊所', zoneId: 'street',
      desc: '包装背面写着：有效期至 2013 年 6 月。药柜里拿出来的那一刻，它还是凉的。',
      clue: '仁和诊所的药柜需要三位数密码。护士阿玲说，密码是小满昨夜烧到的温度——处方笺上只写数字，不写小数点。'
    },
    {
      id: 'plate', flag: 'relic_plate', name: '第四十一张名牌', glyph: '▤', zone: '启明学校 · 四年二班', zoneId: 'school',
      desc: '木头名牌上用蓝墨水写着“陈小北”。你把它从黑板里取出来时，粉笔灰像雪一样落了一地。',
      clue: '四年二班的黑板把小北的名字擦进去了。小北说，只要带光进去照一照，名字就会回来。'
    },
    {
      id: 'musicbox', flag: 'relic_musicbox', name: '不会停的八音盒', glyph: '♫', zone: '童梦游乐园', zoneId: 'park',
      desc: '八音盒里只剩一根发条。拧紧以后，它不唱摇篮曲，只反复哼着一句：回家吧。',
      clue: '林女士说，旋转木马转到 7 号时，音乐就会停。控制台在木马东南侧，等指针停在 7 时按下去。'
    }
  ];

  const ECHOES = [
    { id: 'e_home1', map: 'overworld', x: 460, y: 2330, zone: '幸福小区', title: '住户须知', text: '【住户须知】\n晚归时，如果听见有人叫你的名字，不要回头。\n本小区没有负一层。如果电梯显示“-1”，请不要进入。\n请爱护楼道卫生，也请爱护仍然住在楼道里的人。' },
    { id: 'e_home2', map: 'overworld', x: 1230, y: 2250, zone: '幸福小区', title: '电梯检修单', text: '【电梯检修单】\n检修楼层：1F、2F、3F、5F……\n检修员备注：每次按到 4，电梯都会先向下走一层。\n建议住户改走楼梯。可我们这栋楼，没有楼梯。' },
    { id: 'e_home3', map: 'overworld', x: 700, y: 2552, zone: '幸福小区', title: '秋千上的刻痕', text: '秋千的横梁内侧，密密麻麻刻着同一年份的日期。\n最后一行是今天：\n“爸爸，第 104 天。今天也没有回来。”' },
    { id: 'e_street1', map: 'overworld', x: 1778, y: 2612, zone: '晚灯街', title: '促销海报', text: '【限时促销】买一赠一。\n赠品：昨天的你。\n活动最终解释权归本店及本店以外的所有人所有。' },
    { id: 'e_street2', map: 'overworld', x: 2652, y: 2592, zone: '晚灯街', title: '停车收费公示', text: '小型车：5 元 / 小时。\n夜间封顶：20 元。\n备注：本路段没有出口，请按实际停留天数缴费。' },
    { id: 'e_street3', map: 'overworld', x: 2684, y: 1992, zone: '晚灯街', title: '别接电话', text: '贴在电话亭背面的手写便条：\n“如果它叫对了你的全名，就挂断。\n如果它叫的是你小时候的名字……别挂，那是你妈。”' },
    { id: 'e_school1', map: 'overworld', x: 1230, y: 805, zone: '启明学校', title: '课程表', text: '启明学校四年级课程表\n周一：语文 / 数学 / 英语 / …… / 第 41 节《如何忘记》\n授课教师：全体任课老师\n地点：原地，直到你想起自己是谁。' },
    { id: 'e_school2', map: 'overworld', x: 300, y: 1062, zone: '启明学校', title: '荣誉榜', text: '【启明学校光荣榜】\n第一名：——\n第二名：——\n第三名：——\n上榜理由：他们都按时回家了。' },
    { id: 'e_school3', map: 'overworld', x: 760, y: 246, zone: '启明学校', title: '教师批注', text: '作文本上的红笔批注：\n“陈小北同学的作文《我的名字》写得很好。\n只是本班只有 40 人，请家长不要让孩子虚构不存在的同学。”' },
    { id: 'e_park1', map: 'overworld', x: 1840, y: 1008, zone: '童梦游乐园', title: '入园须知', text: '【童梦游乐园入园须知】\n1. 请不要数旋转木马上的孩子。\n2. 请不要告诉第 7 号木马，它的音乐已经停了。\n3. 走失的儿童请前往广播室。走失的父母请留在原地，孩子会来找你。' },
    { id: 'e_park2', map: 'overworld', x: 2780, y: 1000, zone: '童梦游乐园', title: '寻人启事', text: '【寻人启事】\n林姗姗，女，7 岁。于 2009 年 6 月 1 日在童梦游乐园走失。\n走失时穿白色连衣裙，手里拿着一只八音盒。\n（照片上，女孩身后的旋转木马旁，有一个模糊的女人正在看你。）' },
    { id: 'e_park3', map: 'overworld', x: 2000, y: 1142, zone: '童梦游乐园', title: '门票背面', text: '童梦游乐园 · 单日通票\n票价：￥40\n离园时间：——\n（背面有一行铅笔小字：直到你想起自己是谁的那一刻。）' },
    { id: 'e_factory1', map: 'overworld', x: 3300, y: 1880, zone: '第七纺织厂', title: '安全生产标语', text: '【第七纺织厂安全生产标语】\n高高兴兴上班，平平安安回家。\n请勿将手伸进机器，也请勿将手伸进回忆。\n凡被卷入者，按“工伤”处理；凡被记住者，按“次品”处理。' },
    { id: 'e_factory2', map: 'overworld', x: 4020, y: 2300, zone: '第七纺织厂', title: '剪掉的值班表', text: '【第七车间夜班值班表】\n姓名栏全部被剪掉了。\n只留下指纹、汗渍，以及一排反复描过的编号：\n404、404、404、404……' },
    { id: 'e_factory3', map: 'overworld', x: 3570, y: 2680, zone: '第七纺织厂', title: '质检告示', text: '【质检告示】\n不合格的情绪将被回收，重制成“完美的孩子”。\n合格的成年人不会哭。\n合格的成年人，也不会记得自己曾经哭过。' },

    { id: 'e_store1', map: 'store', x: 1050, y: 560, zone: '暖灯便利店', title: '永远不换的小票', text: '【暖灯便利店 · 收银小票】\n热牛奶 ×1 …… ￥4.00\n安神糖 ×1 …… ￥6.00\n合计：￥10.00\n找零：一整夜。\n（打印时间：02:00:00）' },
    { id: 'e_clinic1', map: 'clinic', x: 1040, y: 470, zone: '仁和诊所', title: '发热门诊登记', text: '【发热门诊登记簿】\n姓名：小满 / 年龄：7 / 体温：39.2℃ / 陪同人：无\n家长签名：林晓雯（电话无人接听）\n值班护士备注：孩子说，妈妈去给她买退烧贴了。\n可我们查了监控，那一晚，没有人离开过这家诊所。' },
    { id: 'e_clinic2', map: 'clinic', x: 250, y: 590, zone: '仁和诊所', title: '儿童身高尺', text: '墙上的身高尺停在“112 cm”。\n旁边是铅笔写的小字：\n“妈妈，你量错了。我又长高了——\n只是你一直没回来。”' },
    { id: 'e_pet1', map: 'pet', x: 320, y: 520, zone: '乖乖宠物店', title: '领养协议', text: '【领养协议 · 第 13 号】\n宠物：年糕（橘猫，3 岁）\n领养人：与您长得很像的一位住户。\n特别约定：如果主人忘了回家，请务必替它摇响铃铛。\n备注：铃铛一共三只，分别落在小区、街角和游乐园。' },
    { id: 'e_pet2', map: 'pet', x: 780, y: 520, zone: '乖乖宠物店', title: '空笼子', text: '最里面的笼子没有锁，也没有猫。\n木牌上写着：\n“它每天都会回来吃饭。\n它只是不确定，这里还算不算它的家。”' },
    { id: 'e_schoolroom1', map: 'schoolroom', x: 340, y: 310, zone: '四年二班', title: '值日表', text: '【四年二班值日表】\n星期一：陈小北\n星期二：陈小北\n星期三：陈小北\n……\n备注：只有被点名的人，才能留下来值日。' },
    { id: 'e_schoolroom2', map: 'schoolroom', x: 1100, y: 310, zone: '四年二班', title: '黑板槽里的纸条', text: '黑板槽里塞着一张折了很多次的纸条：\n“老师，我不是故意不回答的。\n你每次点我的时候，我都站起来了。\n可是你好像看不见我。”' },
    { id: 'e_factoryIn1', map: 'factoryIn', x: 250, y: 360, zone: '第七车间', title: '工序卡', text: '【第七车间工序卡】\n第 1 步：分离“恐惧”。\n第 2 步：提取“服从”。\n第 3 步：缝入“完美人生”。\n质检标准：患者不再做梦，也不再醒来。' },
    { id: 'e_factoryIn2', map: 'factoryIn', x: 1300, y: 690, zone: '第七车间', title: '线轴标签', text: '红色线轴上贴着标签：\n“原料：未寄出的信、没说出口的对不起、没来得及拆的退烧贴。”\n“用途：为深空科技·完美人生项目提供稳定的梦境燃料。”' },
    { id: 'e_factoryIn3', map: 'factoryIn', x: 820, y: 180, zone: '第七车间', title: '缝合记录', text: '【夜班缝合记录】\n今晚共修补梦境 41 个。\n其中 1 个反复逃向幸福小区 4 号楼。\n处置：已删除其电梯楼层按钮。\n（页面边缘有人用指甲刻了一行字：让它去负一层。）' }
  ];

  const BELLS = [
    { id: 'bell_home', x: 890, y: 2572, map: 'overworld', name: '铜铃铛', hint: '幸福小区 · 游乐场滑梯旁' },
    { id: 'bell_street', x: 2645, y: 2440, map: 'overworld', name: '铜铃铛', hint: '晚灯街 · 音像店后巷' },
    { id: 'bell_park', x: 1858, y: 1140, map: 'overworld', name: '铜铃铛', hint: '童梦游乐园 · 西南角灌木旁' }
  ];

  const DOCS = [
    {
      id: 'notice', flag: 'read_notice', title: '《住户须知》', from: '幸福小区 · 公告栏',
      text: '【住户须知】\n1. 本小区没有地下室。\n2. 如果电梯显示“-1”，请不要进入。\n3. 晚上听到有人喊你的名字，不要回头。\n4. 请按时缴纳物业费。也请按时回家。'
    },
    {
      id: 'prescription', flag: 'read_prescription', title: '《处方笺》', from: '仁和诊所 · 医生办公桌',
      text: '处方笺\n患者：小满（7岁）\n体温：39.2℃\n处置：退烧贴一片，02:00 更换。\n\n药柜密码：体温去掉小数点。\n—— 医生留'
    },
    {
      id: 'truth', flag: 'read_truth', title: '《实验记录 · MS-404》', from: '第七纺织厂 · 车间办公室',
      text: '项目：完美人生（深层沉浸治疗）\n受试者：所有“自愿”戴上头盔的人\n地点：幸福小区 4 号楼，负一层\n\n结论：\n所谓“治愈”，并不是消除遗憾。\n而是把遗憾抽离、织成另一个世界，让它们替患者记住痛苦。\n患者在表层体验幸福；在里世界，一次次重走没能回家的路。\n\n备注：\n当受试者主动交还所有遗物，深层世界会出现短暂的出口。\n在此之前，请确保没有任何人走到负一层。\n—— 深空科技 · 第七车间'
    }
  ];

  const DIALOGUES = {
    home_notice: {
      speaker: '小区公告栏',
      doc: 'notice',
      lines: ['【住户须知】\n1. 本小区没有地下室。\n2. 如果电梯显示“-1”，请不要进入。\n3. 晚上听到有人喊你的名字，不要回头。\n4. 请按时缴纳物业费。也请按时回家。']
    },
    mailboxes: {
      speaker: '信报箱',
      lines: ['一排旧信箱：1、2、3、5、6……中间空了一格，像是从来没有人住过 4 号。', '铁皮上落着薄薄一层灰，唯独那处空位的下方，被人用粉笔画了一个歪歪扭扭的小太阳。']
    },
    mailboxes_done: {
      speaker: '信报箱',
      lines: ['4 号信箱空了。铁皮还留着一点体温，像刚被人轻轻合上。']
    },
    prescription: {
      speaker: '处方笺',
      doc: 'prescription',
      lines: ['【处方笺】\n患者：小满（7岁）\n体温：39.2℃\n处置：退烧贴一片，02:00 更换。\n\n药柜密码：体温去掉小数点。\n—— 医生留']
    },
    video: {
      speaker: '昨日音像',
      lines: ['橱窗里的电视循环播放同一首歌。屏幕泛着冷蓝色的光。', '画面下方滚过一行字：『回家吧。』', '可它没有说，回哪个家。']
    },
    door_locked_video: {
      speaker: '昨日音像',
      lines: ['玻璃门从里面用报纸糊死了。', '报纸的日期是明天。']
    },
    sign_clinic: {
      speaker: '诊所门牌',
      lines: ['仁和诊所 · 夜间发热门诊。\n灯还亮着，像专门在等某个人。']
    }
  };

  // ------------------------------------------------------------
  // 地图与碰撞体
  // ------------------------------------------------------------
  const TREES = [
    // 幸福小区
    { x: 200, y: 2230, s: 1.0, v: 0 }, { x: 1315, y: 2638, s: 0.86, v: 1 }, { x: 995, y: 2332, s: 0.95, v: 0 }, { x: 1335, y: 2240, s: 0.85, v: 1 }, { x: 380, y: 1806, s: 0.72, v: 0 }, { x: 1110, y: 1806, s: 0.72, v: 1 },
    // 晚灯街
    { x: 1740, y: 1810, s: 0.8, v: 0 }, { x: 2640, y: 1800, s: 0.8, v: 1 }, { x: 2790, y: 2510, s: 0.85, v: 0 }, { x: 1725, y: 2620, s: 0.8, v: 1 },
    // 启明学校
    { x: 240, y: 250, s: 1.0, v: 0 }, { x: 1260, y: 280, s: 0.95, v: 0 }, { x: 260, y: 770, s: 0.9, v: 1 }, { x: 1220, y: 650, s: 0.9, v: 0 }, { x: 290, y: 1130, s: 0.8, v: 0 }, { x: 1290, y: 1090, s: 0.8, v: 1 },
    // 童梦游乐园
    { x: 1860, y: 280, s: 1.05, v: 0 }, { x: 2740, y: 300, s: 1.0, v: 1 }, { x: 1840, y: 690, s: 0.95, v: 0 }, { x: 2760, y: 900, s: 0.95, v: 0 }, { x: 1900, y: 1176, s: 0.8, v: 1 }, { x: 2770, y: 1176, s: 0.8, v: 0 },
    // 第七纺织厂
    { x: 3240, y: 1825, s: 0.85, v: 0 }, { x: 4040, y: 1850, s: 0.85, v: 1 }, { x: 4035, y: 2525, s: 0.8, v: 0 }
  ];

  function buildOverworldColliders() {
    const c = [];
    const R = (x, y, w, h) => c.push({ type: 'rect', x, y, w, h });
    // 住宅楼
    R(180, 1840, 240, 320);   // 1号楼
    R(1000, 1850, 330, 310);  // 2号楼
    R(180, 2270, 250, 310);   // 3号楼
    R(470, 1860, 460, 280);   // 4号楼
    R(1000, 2270, 320, 330);  // 5号楼
    R(250, 2580, 120, 100);   // 门卫室
    R(505, 2150, 248, 38);    // 信报箱墙
    R(570, 2360, 12, 56); R(640, 2360, 12, 56); // 秋千立柱
    R(850, 2470, 82, 56);     // 滑梯
    R(305, 2340, 110, 24);    // 长椅
    // 晚灯街店铺
    R(1790, 1840, 320, 310);  // 便利店
    R(2190, 1840, 320, 310);  // 诊所
    R(1790, 2260, 320, 250);  // 宠物店
    R(2190, 2260, 320, 250);  // 昨日音像
    // 学校围墙与设施
    R(140, 160, 1240, 16); R(140, 160, 16, 1080); R(1364, 160, 16, 1080);
    R(140, 1224, 552, 16); R(868, 1224, 512, 16);
    R(678, 1206, 16, 40); R(868, 1206, 16, 40);
    R(420, 300, 660, 400);    // 启明楼
    R(374, 846, 12, 44);      // 旗杆
    R(1074, 888, 32, 18);     // 篮球架
    // 游乐园围栏与设施
    R(1760, 160, 1080, 16); R(1760, 160, 16, 1080); R(2824, 160, 16, 1080);
    R(1760, 1224, 380, 16); R(2440, 1224, 400, 16);
    R(2124, 1206, 16, 40); R(2440, 1206, 16, 40);
    c.push({ type: 'ellipse', x: 2300, y: 625, rx: 178, ry: 104 }); // 旋转木马
    R(2528, 666, 46, 34);     // 控制台
    R(1980, 842, 140, 26);    // 长椅
    R(2640, 1070, 112, 86);   // 售票亭
    // 工厂围栏与建筑
    R(3180, 1760, 920, 14); R(3180, 2726, 920, 14); R(4086, 1760, 14, 994);
    R(3180, 1760, 14, 440); R(3180, 2380, 14, 360);
    R(3172, 2184, 20, 20); R(3172, 2372, 20, 20);
    R(3340, 1920, 640, 520);  // 第七纺织厂
    R(3860, 1780, 64, 150);   // 烟囱
    // 电话亭
    [[955, 2440], [2700, 2288], [1190, 1140], [2520, 1180], [4010, 2685]].forEach(p => R(p[0] - 21, p[1] - 68, 42, 60));
    // 树干
    TREES.forEach(t => c.push({ type: 'circle', x: t.x, y: t.y, r: 11 * t.s }));
    return c;
  }

  const OVERWORLD_COLLIDERS = buildOverworldColliders();

  const INTERACTABLES = {
    overworld: [
      // ---------- 幸福小区 ----------
      { id: 'niannian', kind: 'npc', npc: 'niannian', x: 590, y: 2445, r: 84, label: '和念念说话' },
      { id: 'zhou', kind: 'npc', npc: 'zhou', x: 430, y: 2630, r: 84, label: '和门卫老周说话' },
      { id: 'mailboxes', kind: 'object', dialog: 'mailboxes', x: 628, y: 2212, r: 58, label: '查看信报箱' },
      { id: 'mailbox404', kind: 'relic', relicId: 'card', x: 669, y: 2188, r: 58, label: '取出 4 号信箱里的东西', requiresLight: true, hideWithoutLight: true },
      { id: 'home_notice', kind: 'object', dialog: 'home_notice', x: 990, y: 2258, r: 62, label: '阅读公告栏' },
      { id: 'home_elevator', kind: 'elevator', x: 860, y: 2168, r: 64, label: '查看 4 号楼电梯' },
      { id: 'phone_home', kind: 'checkpoint', x: 955, y: 2440, r: 64, label: '使用公共电话（存档）' },
      // ---------- 晚灯街 ----------
      { id: 'door_store', kind: 'portal', x: 1950, y: 2166, r: 62, label: '进入 暖灯便利店', targetMap: 'store', tx: 640, ty: 605, returnX: 1950, returnY: 2190 },
      { id: 'door_clinic', kind: 'portal', x: 2350, y: 2166, r: 62, label: '进入 仁和诊所', targetMap: 'clinic', tx: 640, ty: 605, returnX: 2350, returnY: 2190 },
      { id: 'door_pet', kind: 'portal', x: 1950, y: 2526, r: 62, label: '进入 乖乖宠物店', targetMap: 'pet', tx: 550, ty: 555, returnX: 1950, returnY: 2551 },
      { id: 'video_store', kind: 'object', dialog: 'video', x: 2350, y: 2526, r: 62, label: '查看 昨日音像' },
      { id: 'phone_street', kind: 'checkpoint', x: 2700, y: 2288, r: 62, label: '使用公共电话（存档）' },
      // ---------- 启明学校 ----------
      { id: 'door_school', kind: 'portal', x: 760, y: 735, r: 64, label: '进入 启明楼 · 四年二班', targetMap: 'schoolroom', tx: 640, ty: 625, returnX: 760, returnY: 765 },
      { id: 'phone_school', kind: 'checkpoint', x: 1190, y: 1140, r: 62, label: '使用公共电话（存档）' },
      // ---------- 童梦游乐园 ----------
      { id: 'lin', kind: 'npc', npc: 'lin', x: 2050, y: 800, r: 92, label: '和林女士说话' },
      { id: 'park_control', kind: 'carousel', x: 2550, y: 662, r: 78, label: '操作八音盒控制台' },
      { id: 'phone_park', kind: 'checkpoint', x: 2520, y: 1180, r: 62, label: '使用公共电话（存档）' },
      // ---------- 第七纺织厂 ----------
      { id: 'door_factory', kind: 'portal', x: 3660, y: 2475, r: 72, label: '进入 第七车间', targetMap: 'factoryIn', tx: 750, ty: 740, returnX: 3660, returnY: 2500 },
      { id: 'phone_factory', kind: 'checkpoint', x: 4010, y: 2685, r: 62, label: '使用公共电话（存档）' }
    ],
    store: [
      { id: 'store_counter', kind: 'shop', x: 655, y: 258, r: 82, label: '和店员阿福交谈' },
      { id: 'exit_store', kind: 'exit', x: 640, y: 664, r: 54, label: '离开便利店', returnX: 1950, returnY: 2190 }
    ],
    clinic: [
      { id: 'nurse_aling', kind: 'npc', npc: 'nurse', x: 500, y: 225, r: 78, label: '询问护士阿玲' },
      { id: 'clinic_cabinet', kind: 'relic', relicId: 'patch', x: 680, y: 198, r: 84, label: '查看药柜', puzzle: 'keypad' },
      { id: 'clinic_note', kind: 'object', dialog: 'prescription', doc: 'prescription', x: 890, y: 270, r: 74, label: '查看处方笺' },
      { id: 'exit_clinic', kind: 'exit', x: 640, y: 664, r: 54, label: '离开诊所', returnX: 2350, returnY: 2190 }
    ],
    pet: [
      { id: 'niangao', kind: 'cat', x: 550, y: 330, r: 142, label: '和年糕对视' },
      { id: 'pet_battery', kind: 'pickup', item: 'battery', pickId: 'pet_battery', x: 895, y: 588, r: 56, label: '拿走备用电池' },
      { id: 'exit_pet', kind: 'exit', x: 550, y: 602, r: 52, label: '离开宠物店', returnX: 1950, returnY: 2551 }
    ],
    schoolroom: [
      { id: 'xiaobei', kind: 'npc', npc: 'xiaobei', x: 640, y: 500, r: 88, label: '和后排的男孩说话' },
      { id: 'board', kind: 'relic', relicId: 'plate', x: 640, y: 300, r: 126, label: '查看黑板', requiresLight: true },
      { id: 'exit_school', kind: 'exit', x: 640, y: 676, r: 50, label: '离开教室', returnX: 760, returnY: 765 }
    ],
    factoryIn: [
      { id: 'truth_file', kind: 'truth', x: 1210, y: 232, r: 92, label: '翻阅桌上的实验记录' },
      { id: 'exit_factory', kind: 'exit', x: 750, y: 806, r: 56, label: '离开第七车间', returnX: 3660, returnY: 2500 }
    ]
  };

  // 巡夜人
  const WATCHERS = {
    overworld: [
      { id: 'watch_school', zone: 'school', path: [[520, 1000], [360, 1000], [360, 790], [520, 790]], speed: 46, radius: 150, startIdx: 0 },
      { id: 'watch_park', zone: 'park', path: [[1900, 360], [2680, 360], [2680, 262], [1900, 262]], speed: 44, radius: 150, startIdx: 0 },
      { id: 'watch_factory', zone: 'factory', path: [[3230, 2525], [3390, 2525], [3390, 2650], [3230, 2650]], speed: 46, radius: 150, startIdx: 0 }
    ],
    factoryIn: [
      { id: 'watch_inside', path: [[920, 520], [1000, 520], [1000, 350], [920, 350]], speed: 44, radius: 170, startIdx: 2 }
    ]
  };

  const MAPS = {
    overworld: {
      id: 'overworld', name: '里世界', displayName: '里世界', w: WORLD_W, h: WORLD_H,
      bounds: { x: 18, y: 18, w: WORLD_W - 36, h: WORLD_H - 36 }, colliders: OVERWORLD_COLLIDERS,
      darkness: 0.775, ambient: 'night'
    },
    store: {
      id: 'store', name: '暖灯便利店', displayName: '暖灯便利店', sub: '24 小时营业 · 包括您死后的每一天',
      w: W, h: H, bounds: { x: 122, y: 72, w: 1036, h: 612 },
      darkness: 0.56, ambient: 'warm', zone: 'street',
      colliders: [
        { type: 'rect', x: 160, y: 150, w: 170, h: 80 }, { type: 'rect', x: 160, y: 270, w: 170, h: 80 },
        { type: 'rect', x: 160, y: 390, w: 170, h: 70 }, { type: 'rect', x: 930, y: 150, w: 170, h: 80 },
        { type: 'rect', x: 930, y: 270, w: 170, h: 80 }, { type: 'rect', x: 930, y: 390, w: 170, h: 70 },
        { type: 'rect', x: 530, y: 150, w: 250, h: 84 }, { type: 'rect', x: 790, y: 520, w: 110, h: 70 },
        { type: 'rect', x: 190, y: 560, w: 120, h: 70 }
      ],
      returns: { x: 1950, y: 2190 }
    },
    clinic: {
      id: 'clinic', name: '仁和诊所', displayName: '仁和诊所', sub: '夜间发热门诊 · 请保持安静',
      w: W, h: H, bounds: { x: 122, y: 72, w: 1036, h: 612 },
      darkness: 0.78, ambient: 'clinic', zone: 'street',
      colliders: [
        { type: 'rect', x: 180, y: 150, w: 270, h: 85 }, { type: 'rect', x: 180, y: 420, w: 220, h: 60 },
        { type: 'rect', x: 570, y: 84, w: 220, h: 72 }, { type: 'rect', x: 860, y: 160, w: 220, h: 80 },
        { type: 'rect', x: 420, y: 450, w: 120, h: 130 }, { type: 'rect', x: 960, y: 360, w: 150, h: 50 }
      ],
      returns: { x: 2350, y: 2190 }
    },
    pet: {
      id: 'pet', name: '乖乖宠物店', displayName: '乖乖宠物店', sub: '寄养 · 领养 · 等待',
      w: 1100, h: 660, bounds: { x: 112, y: 72, w: 876, h: 552 },
      darkness: 0.72, ambient: 'pet', zone: 'street',
      colliders: [
        { type: 'rect', x: 160, y: 150, w: 170, h: 80 }, { type: 'rect', x: 160, y: 270, w: 170, h: 80 },
        { type: 'rect', x: 770, y: 150, w: 170, h: 80 }, { type: 'rect', x: 770, y: 270, w: 170, h: 80 },
        { type: 'circle', x: 550, y: 330, r: 66 }, { type: 'rect', x: 830, y: 470, w: 130, h: 90 }
      ],
      returns: { x: 1950, y: 2551 }
    },
    schoolroom: {
      id: 'schoolroom', name: '四年二班', displayName: '启明学校 · 四年二班', sub: '应到四十一人，实到四十一人',
      w: W, h: H, bounds: { x: 102, y: 72, w: 1076, h: 628 },
      darkness: 0.8, ambient: 'school', zone: 'school',
      colliders: [
        { type: 'rect', x: 225, y: 355, w: 310, h: 290 }, { type: 'rect', x: 745, y: 355, w: 310, h: 290 },
        { type: 'rect', x: 900, y: 158, w: 180, h: 72 }, { type: 'rect', x: 160, y: 150, w: 140, h: 72 }
      ],
      returns: { x: 760, y: 765 }
    },
    factoryIn: {
      id: 'factoryIn', name: '第七车间', displayName: '第七纺织厂 · 第七车间', sub: '请勿将手伸进回忆',
      w: 1500, h: 850, bounds: { x: 82, y: 72, w: 1336, h: 758 },
      darkness: 0.73, ambient: 'factory', zone: 'factory',
      colliders: [
        { type: 'rect', x: 150, y: 230, w: 330, h: 70 }, { type: 'rect', x: 150, y: 470, w: 330, h: 70 },
        { type: 'rect', x: 1020, y: 260, w: 330, h: 70 }, { type: 'rect', x: 1020, y: 470, w: 330, h: 70 },
        { type: 'rect', x: 1090, y: 110, w: 250, h: 70 }, { type: 'rect', x: 650, y: 300, w: 170, h: 76 },
        { type: 'rect', x: 700, y: 150, w: 100, h: 60 }
      ],
      returns: { x: 3660, y: 2500 }
    }
  };

  const SHOP_ITEMS = [
    { id: 'battery', name: '备用电池', glyph: '▮', desc: '这节电池比你的工龄还长。使用后手电电量 +80。', price: 2, usable: true },
    { id: 'candy', name: '安神糖', glyph: '◆', desc: '过期三年，甜味还在。使用后理智 +35。', price: 2, usable: true },
    { id: 'milk', name: '热牛奶', glyph: '▣', desc: '阿福说这是今晚刚热的。使用后理智 +20。', price: 1, usable: true }
  ];

  const STARTING_INVENTORY = { battery: 1, candy: 0, milk: 0 };

  const INTERIOR_ZONE_HINTS = {
    store: '晚灯街 · 暖灯便利店', clinic: '晚灯街 · 仁和诊所', pet: '晚灯街 · 乖乖宠物店',
    schoolroom: '启明学校 · 四年二班', factoryIn: '第七纺织厂 · 第七车间'
  };

  const ENDING_META = [
    { id: 'wake', no: '结局 01', name: '醒来', desc: '把四件遗物还给他们，然后从梦里醒来。' },
    { id: 'stay', no: '结局 02', name: '留下', desc: '接过巡夜人的灯，替后来的人守夜。' },
    { id: 'truth', no: '隐藏结局', name: '拒绝治疗', desc: '找到第七纺织厂的实验记录，把真相带出里世界。' }
  ];

  const ENDINGS = {
    wake: {
      kicker: 'ENDING 01 · 普通结局', title: '醒来', sub: '你拔掉了治疗头盔。',
      paragraphs: [
        '电梯门合上之前，你把四件遗物轻轻放回它们本该在的地方。',
        '贺卡回到念念手里，名牌回到小北的课桌，退烧贴回到小满的额头，八音盒的最后一个音符落在旋转木马停下的时候。',
        '你听见有人说了声“谢谢”。然后你醒了。出租屋的天花板很白，头盔滚在地板上，电源线已经被拔掉。',
        '!第二天，你的手机收到一条短信：“欢迎再次预约治疗。您的遗憾，我们还替您留着。”'
      ]
    },
    stay: {
      kicker: 'ENDING 02 · 守夜人', title: '留下', sub: '总得有人替他们关上门。',
      paragraphs: [
        '你按下了“-1”。镜子里的人没有动，只是隔着玻璃，替你戴好了头盔。',
        '你把四件遗物收进值班室，把巡夜人的灯一盏盏拧灭。从此，里世界多了一个新的守夜人——你不巡逻，也不抓人，只替迷路的人指一指 4 号楼的方向。',
        '!深空科技的系统日志里，你的状态被永久标记为：“治疗中”。',
        '但每一个在夜里醒来的人，都说曾看见 4 号楼的窗边，站着一个替他们留灯的人。'
      ]
    },
    truth: {
      kicker: 'TRUE ENDING · 隐藏结局', title: '拒绝治疗', sub: '所谓完美人生，从来不治愈。',
      paragraphs: [
        '实验记录在你手里发烫。电梯没有去负一层，而是回到了它从未去过的“1 层”。',
        '你醒来时，头盔里还残留着消毒水的味道。你拆开它的外壳，把那段记录发给了每一个你认识的、正在“治疗”的人。',
        '!完美人生，从不治愈。它只是把人藏得更深。',
        '那一夜，有四十一盏灯同时熄灭。天亮以后，幸福小区 4 号楼第一次有了真正的影子。你走出门，听见远处有人在叫你的全名。你没有回头。'
      ]
    }
  };

  window.GameData = {
    W, H, WORLD_W, WORLD_H, ZONES, RELICS, ECHOES, BELLS, DOCS, DIALOGUES, TREES,
    INTERACTABLES, WATCHERS, MAPS, SHOP_ITEMS, STARTING_INVENTORY, INTERIOR_ZONE_HINTS,
    ENDING_META, ENDINGS
  };
})();
