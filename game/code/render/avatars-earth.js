/* ============================================================
   地球 Online 玩家形象移植：白裙小提琴手（nv1）/ 紫衣长发客（nan1）
   来源：C:\Users\Redmi\Desktop\ai编程仓库文件夹\地球online\js\avatars.js
   的 buildNv1 / buildNan1（同一套程序化几何、配色与轮廓），额外把四肢拆成
   肩/髋关节组，供本作第一/第三人称与战斗系统播放行走、轻/重击与受击姿态。
   ============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;
  const matCache = {};
  const mat = c => matCache[c] || (matCache[c] = new T.MeshLambertMaterial({ color: c }));
  const CYL = (rt, rb, h, s) => new T.CylinderGeometry(rt, rb, h, s || 12);
  const SPH = (r, s) => new T.SphereGeometry(r, s || 12, Math.max(8, (s || 12) - 2));
  const BOX = (w, h, d) => new T.BoxGeometry(w, h, d);
  const CONE = (r, h, s) => new T.ConeGeometry(r, h, s || 10);
  function add(parent, geo, color, x, y, z, rot, name) {
    const m = new T.Mesh(geo, mat(color)); m.position.set(x || 0, y || 0, z || 0);
    if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    if (name) m.name = name; m.castShadow = false; m.receiveShadow = false; parent.add(m); return m;
  }

  /** 白裙小提琴手：与地球 Online buildNv1 完全相同的几何与配色；增加肩/髋关节组 */
  function buildNv1() {
    const g = new T.Group(); g.userData.earthAvatar = 'nv1';
    const white = 0xf1f4fb, white2 = 0xdfe9f5, blue = 0x6a9fdf, skin = 0xf0c8a8, hair = 0x7b4a36, shoe = 0x64485a;
    // 腿、长袜与鞋（独立关节，行走时交替摆动）
    [-0.1, 0.1].forEach((x, i) => {
      const leg = new T.Group(); leg.name = i ? 'legR' : 'legL'; leg.position.set(x, 0, 0);
      add(leg, CYL(.066, .056, .52, 10), 0xf4f6fb, 0, .34, 0);
      add(leg, BOX(.13, .1, .24), shoe, 0, .06, .04);
      g.add(leg);
    });
    const body = new T.Group(); body.name = 'body'; g.add(body);
    // 蓬蓬裙与裙摆荷叶边
    add(body, CYL(.15, .36, .74, 18), white, 0, .88, 0);
    add(body, CYL(.205, .39, .16, 18), white2, 0, .57, 0);
    // 腰带与上身
    add(body, CYL(.202, .214, .075, 14), blue, 0, 1.15, 0);
    add(body, CYL(.155, .186, .36, 14), white, 0, 1.31, 0);
    // 胸前蝴蝶结
    add(body, SPH(.052, 8), blue, 0, 1.385, .176);
    add(body, CONE(.062, .13, 8), blue, .085, 1.39, .16, [0, 0, -1.55]);
    add(body, CONE(.062, .13, 8), blue, -.085, 1.39, .16, [0, 0, 1.55]);
    // 肩与手臂（右臂拉弓，左臂托琴）
    [-1, 1].forEach(s => add(body, SPH(.085, 10), white, s * .205, 1.47, 0));
    const armR = new T.Group(); armR.name = 'armR'; armR.position.set(.205, 1.47, 0); body.add(armR);
    add(armR, CYL(.052, .058, .34, 8), white, .07, -.15, .03, [0, 0, -.32]);
    add(armR, CYL(.045, .05, .3, 8), white, .10, -.38, .13, [-.9, 0, -.15]);
    add(armR, SPH(.05, 8), skin, .055, -.46, .27);
    const armL = new T.Group(); armL.name = 'armL'; armL.position.set(-.205, 1.47, 0); body.add(armL);
    add(armL, CYL(.052, .058, .34, 8), white, -.06, -.15, .02, [0, 0, .3]);
    add(armL, CYL(.045, .05, .3, 8), white, 0, -.35, .16, [-.95, 0, .5]);
    add(armL, SPH(.05, 8), skin, .085, -.40, .30);
    // 脖子、头与五官
    add(body, CYL(.058, .064, .1, 8), skin, 0, 1.535, 0);
    add(body, SPH(.185, 16), skin, 0, 1.72, 0);
    add(body, SPH(.198, 16), hair, 0, 1.775, -.022).scale.set(1, .92, 1.02);
    add(body, BOX(.32, .36, .1), hair, 0, 1.62, -.135, [.08, 0, 0]);
    add(body, SPH(.17, 12), hair, 0, 1.855, .05).scale.set(1.05, .45, .72);
    [-1, 1].forEach(s => add(body, CYL(.034, .046, .27, 8), hair, s * .176, 1.67, .035, [0, 0, s * .08]));
    [-1, 1].forEach(s => {
      add(body, SPH(.085, 12), hair, s * .155, 1.92, -.02);
      add(body, SPH(.036, 8), blue, s * .155, 1.935, .033);
      add(body, CONE(.055, .12, 6), blue, s * .225, 1.9, .015, [0, 0, s * 1.2]);
      add(body, SPH(.023, 8), 0x3a2a2a, s * .066, 1.725, .176).scale.set(1, 1.15, .55);
      add(body, BOX(.055, .012, .03), 0x6a4234, s * .068, 1.772, .172, [0, 0, s * -.12]);
    });
    add(body, BOX(.055, .012, .014), 0xb56674, 0, 1.652, .179);
    // 小提琴（横抱胸前，攻击时可随右臂挥动）
    const v = new T.Group(); v.name = 'violin'; v.position.set(-.02, 1.14, .275); v.rotation.set(.06, 0, .28);
    add(v, SPH(1, 14), 0x8f4c2b, 0, 0, 0).scale.set(.15, .11, .055);
    add(v, SPH(1, 12), 0x8f4c2b, .155, .015, 0).scale.set(.095, .08, .052);
    add(v, BOX(.23, .034, .034), 0x5a2f1d, .27, .02, 0);
    add(v, SPH(.04, 8), 0x5a2f1d, .405, .02, 0);
    add(v, BOX(.33, .01, .016), 0xf0e6c8, .12, .02, .05);
    add(v, BOX(.025, .03, .062), 0xe4d4a4, .02, -.025, .052);
    add(v, BOX(.56, .018, .018), 0x6e4025, .14, -.085, .105, [0, 0, -.22]);
    add(v, BOX(.5, .008, .008), 0xf0e8d4, .155, -.06, .114, [0, 0, -.22]);
    body.add(v);
    g.scale.setScalar(.92); g.userData.avatarHeight = 1.84;
    return g;
  }

  /** 紫衣长发客：与地球 Online buildNan1 完全相同的几何与配色；宽袖/长发带关节 */
  function buildNan1() {
    const g = new T.Group(); g.userData.earthAvatar = 'nan1';
    const purple = 0x4e4074, purple2 = 0x3d3064, trim = 0x9a86cb, dark = 0x211c2e, hair = 0x262033, skin = 0xe9c5a8, boot = 0x15121b;
    // 靴与腿
    [-.11, .11].forEach((x, i) => {
      const leg = new T.Group(); leg.name = i ? 'legR' : 'legL'; leg.position.set(x, .65, 0);
      add(leg, BOX(.14, .12, .27), boot, 0, -.59, .04);
      add(leg, CYL(.084, .078, .56, 10), dark, 0, -.29, 0);
      g.add(leg);
    });
    const body = new T.Group(); body.name = 'body'; g.add(body);
    // 长袍下摆
    add(body, CYL(.2, .37, 1.02, 16), purple, 0, .82, 0);
    add(body, CYL(.21, .38, .1, 16), purple2, 0, .34, 0);
    add(body, BOX(.17, .67, .022), dark, 0, .72, .283, [.085, 0, 0]);
    // 束腰、腰扣、垂带
    add(body, CYL(.225, .235, .09, 14), trim, 0, 1.27, 0);
    add(body, BOX(.09, .09, .035), 0xd7c28e, 0, 1.27, .228);
    add(body, BOX(.075, .62, .028), trim, 0, 1.02, .275, [.16, 0, 0]);
    add(body, SPH(.036, 8), trim, 0, .7, .33);
    // 躯干与肩
    add(body, CYL(.175, .215, .36, 14), purple, 0, 1.44, 0);
    [-.21, .21].forEach(x => add(body, SPH(.1, 10), purple, x, 1.57, 0));
    // 宽袖与手（独立肩关节组，攻击时宽袖可大幅前扫）
    [-1, 1].forEach(s => {
      const arm = new T.Group(); arm.name = s > 0 ? 'armR' : 'armL'; arm.position.set(s * .21, 1.57, 0); body.add(arm);
      add(arm, CYL(.09, .15, .5, 10), 0x46386c, s * .095, -.22, .02, [0, 0, -s * .32]);
      add(arm, CYL(.068, .13, .16, 10), purple2, s * .16, -.48, .055, [0, 0, -s * .42]);
      add(arm, SPH(.052, 8), skin, s * .185, -.57, .09);
    });
    // 交领
    add(body, BOX(.045, .35, .03), dark, .065, 1.52, .168, [0, 0, -.42]);
    add(body, BOX(.045, .35, .03), dark, -.065, 1.52, .168, [0, 0, .42]);
    add(body, BOX(.03, .34, .024), trim, .12, 1.53, .18, [0, 0, -.42]);
    add(body, BOX(.03, .34, .024), trim, -.12, 1.53, .18, [0, 0, .42]);
    // 颈、头
    add(body, CYL(.055, .062, .11, 8), skin, 0, 1.68, 0);
    add(body, SPH(.185, 16), skin, 0, 1.86, 0);
    // 长发：后披 + 两侧发束 + 刘海 + 发髻
    add(body, SPH(.2, 16), hair, 0, 1.91, -.03).scale.set(1, .95, 1.02);
    const hairBack = new T.Group(); hairBack.name = 'hairBack'; hairBack.position.set(0, 1.95, -.1); body.add(hairBack);
    add(hairBack, SPH(1, 14), hair, 0, -.27, -.02).scale.set(.19, .43, .1);
    [-1, 1].forEach(s => {
      add(body, CYL(.045, .072, .76, 8), hair, s * .196, 1.58, .015, [0, 0, s * .06]);
      add(body, CYL(.022, .036, .5, 6), hair, s * .155, 1.72, .135, [0, 0, s * .05]);
      add(body, SPH(.024, 8), 0x2b2433, s * .066, 1.865, .177).scale.set(1, 1.15, .55);
      add(body, SPH(.0105, 6), 0xb7a0ec, s * .066, 1.868, .195);
      add(body, BOX(.058, .013, .03), 0x1b1725, s * .068, 1.915, .172, [0, 0, s * -.12]);
    });
    add(body, SPH(.175, 12), hair, 0, 1.985, .048).scale.set(1.04, .42, .72);
    add(body, SPH(.073, 10), hair, 0, 2.085, -.05);
    add(body, CYL(.082, .082, .03, 10), trim, 0, 2.052, -.05);
    add(body, CYL(.016, .024, .19, 6), 0xd7c28e, 0, 2.15, -.05);
    add(body, BOX(.055, .012, .014), 0xa76b7b, 0, 1.793, .182);
    g.scale.setScalar(.93); g.userData.avatarHeight = 1.96;
    return g;
  }

  function findRoot(group) { if (!group) return null; if (group.userData && group.userData.earthAvatar) return group; const ch = group.children || []; for (let i = 0; i < ch.length; i++) { if (ch[i].userData && ch[i].userData.earthAvatar) return ch[i]; } return null; }
  function has(group) { return !!findRoot(group); }

  /**
   * 每帧姿态：行走/待机 + 轻击/重击/格挡/闪避。
   * 完全程序化驱动关节，不依赖骨骼；返回 true 表示这是移植的 Earth Online 形象。
   */
  function pose(group, runtime, sec, dt, state) {
    const root = findRoot(group); if (!root) return false;
    const kind = root.userData.earthAvatar;
    const armR = root.getObjectByName('armR'), armL = root.getObjectByName('armL'), legR = root.getObjectByName('legR'), legL = root.getObjectByName('legL');
    const body = root.getObjectByName('body'), violin = root.getObjectByName('violin'), hairBack = root.getObjectByName('hairBack');
    const c = (runtime && runtime.combat) || {}; const a = c.action;
    let wind = 0, swing = 0, dodge = 0, blocking = !!c.blocking && !a, heavy = false;
    if (a && a.kind !== 'dodge') {
      heavy = a.kind === 'heavy';
      if (a.phase === 'telegraph') wind = Math.max(0, Math.min(1, a.t / Math.max(.08, a.windup || .4)));
      else if (a.phase === 'active') swing = 1;
      else if (a.phase === 'recover') { swing = Math.max(0, 1 - a.t / Math.max(.08, a.recover || .45) * 3.2); }
    } else if (a && a.kind === 'dodge') dodge = 1;
    const moving = !!(state && state.player && state.player.moving);
    const running = !!(runtime && runtime.myRunning);
    const phase = sec * (running ? 12.5 : 8.2);
    const stride = moving ? Math.sin(phase) : 0;
    const bob = Math.sin(sec * 1.6) * .03;
    if (kind === 'nv1') {
      // 白裙小提琴手：右手拉弓、左手托琴；攻击时拉弓手后引再猛挥，小提琴随身体扭转
      if (legL) { legL.rotation.x = stride * .5; legL.rotation.z = 0; }
      if (legR) { legR.rotation.x = -stride * .5; legR.rotation.z = 0; }
      if (armR) { armR.rotation.x = -.12 - wind * (heavy ? 1.25 : .95) + swing * (heavy ? 1.85 : 1.5) + stride * .10 - dodge * .45 + blocking * .3; armR.rotation.z = -.06 - wind * (heavy ? .32 : .2) + swing * .18 + blocking * .42; armR.rotation.y = wind * .28 - swing * .25; }
      if (armL) { armL.rotation.x = -.25 - wind * .2 + swing * (heavy ? .75 : .5) + bob * .25 - dodge * .3 + blocking * .25; armL.rotation.z = .10 + wind * .08 - swing * .22 - blocking * .35; armL.rotation.y = -wind * .16 + swing * .22; }
      if (violin) { violin.rotation.x = .06 + wind * .16 - swing * (heavy ? .55 : .42); violin.rotation.z = .28 - wind * (heavy ? .46 : .3) + swing * (heavy ? .65 : .48) - blocking * .25; violin.rotation.y = wind * .22 - swing * .3; violin.position.z = .275 + swing * .075; violin.position.y = 1.14 + swing * .035; }
      if (body) { body.rotation.x = wind * (heavy ? .12 : .08) - swing * (heavy ? .26 : .18) + (moving ? Math.abs(stride) * .012 : bob * .1) + dodge * .12 + blocking * .06; body.rotation.z = swing * (heavy ? .12 : .06) + stride * .02 - blocking * .07; body.rotation.y = moving ? stride * .025 : Math.sin(sec * .8) * .015; }
    } else {
      // 紫衣长发客：宽袖双掌；轻击左右交替掌击，重击双臂前压；长发与袍摆滞后摆动
      if (legL) { legL.rotation.x = stride * .44; legL.rotation.z = 0; }
      if (legR) { legR.rotation.x = -stride * .44; legR.rotation.z = 0; }
      const lead = heavy ? 1 : .82;
      if (armR) { armR.rotation.x = -wind * (heavy ? 1.05 : .72) + swing * (heavy ? 1.55 : 1.35) * lead + stride * .10 - dodge * .5 + blocking * .3; armR.rotation.z = -.05 - wind * .12 + swing * .16 + blocking * .38; armR.rotation.y = wind * .18 - swing * .26; }
      if (armL) { armL.rotation.x = -wind * (heavy ? 1.05 : .62) + swing * (heavy ? 1.55 : 1.12) * lead - stride * .10 - dodge * .5 + blocking * .3; armL.rotation.z = .05 + wind * .12 - swing * .16 - blocking * .38; armL.rotation.y = -wind * .18 + swing * .26; }
      if (body) { body.rotation.x = wind * (heavy ? .14 : .08) - swing * (heavy ? .24 : .17) + (moving ? Math.abs(stride) * .012 : bob * .1) + dodge * .1 + blocking * .05; body.rotation.z = swing * (heavy ? .1 : .055) + stride * .02 - blocking * .05; body.rotation.y = (a && heavy ? 0 : (moving ? stride * .025 : Math.sin(sec * .8) * .012)) + swing * (heavy ? 0 : .06); }
      if (hairBack) { hairBack.rotation.x = .04 + wind * .12 - swing * .22 + (moving ? Math.abs(stride) * .04 : bob * .1); hairBack.rotation.z = -swing * .12 + stride * .035; }
    }
    return true;
  }

  window.GameEarthAvatars = { buildNv1, buildNan1, pose, has, source: '地球online/js/avatars.js buildNv1/buildNan1' };
})();
