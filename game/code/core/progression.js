(function () {
  'use strict';
  const D = window.GameData;
  const LEVEL_FLAGS = ['tv_done', 'chenchen_saved', 'xq_friend', 'mirror_done', 'warden_done', 'family_restored'];
  const SKILL_FLAG_MAP = [['skill_hide', 'hide'], ['skill_mirror_bless', 'mirror'], ['skill_childking', 'childking'], ['skill_zhaohun', 'zhaohun'], ['skill_touch', 'touch'], ['midnight_butcher', 'butcher']];
  function levelFromFlags(f) { return 1 + LEVEL_FLAGS.filter(k => f && f[k]).length; }
  function researchLevel(s, id) {
    const n = Number(s && s.research && s.research.levels && s.research.levels[id]);
    const def = (D.RESEARCH || []).find(r => r.id === id);
    return Math.max(0, Math.min(def ? def.max : 0, Number.isFinite(n) ? Math.floor(n) : 0));
  }
  function totalResearchLevels(s) {
    return (D.RESEARCH || []).reduce((sum, r) => sum + researchLevel(s, r.id), 0);
  }
  // 研发属性微加成：每 4 级研究 +1，体力/脑力/幸运各最多 +2（合计封顶 +6，保持文档的 25% 反哺约束）
  function researchMicro(s) {
    const n = Math.floor(totalResearchLevels(s) / 4);
    return { body: Math.min(2, n), brain: Math.min(2, n), luck: Math.min(2, n) };
  }
  function housingComfort(s) {
    const re = s && s.realEstate;
    if (!re) return 0;
    const home = (D.HOMES && D.HOMES[re.home]) || (D.HOMES && D.HOMES.rental) || { comfort: 0 };
    const normal = Number(re.furniture && re.furniture.normal) || 0;
    let comfort = Number(home.comfort) || 0;
    if (re.home === 'rental' || !re.home) comfort += Math.max(0, Math.min(3, Number(re.rentalTier) || 0)) * 2;
    comfort += Math.max(0, Math.min(8, normal)) * 2;
    return comfort;
  }
  function attrEffFor(s, k) {
    let v = Number(s.attrs && s.attrs[k]);
    if (!Number.isFinite(v)) v = (D.ATTRS.find(a => a.id === k) || {}).base || 0;
    const lv = levelFromFlags(s.flags);
    if (lv >= 7) v += 2;
    const equipBoost = 1 + researchLevel(s, 'E4') * 0.06;
    if (k === 'charm' && s.equipped && s.equipped.trinket === 'cinema_pass') v += 1 * equipBoost;
    if (k === 'brain' && s.equipped && s.equipped.trinket === 'teacher_pass') v += 2 * equipBoost;
    const pb = s.permanentBuff || {};
    if (k === 'body') v += Number(pb.strBonus) || 0;
    else if (k === 'brain') v += Number(pb.mindBonus) || 0;
    else if (k === 'charm') v += Number(pb.charmBonus) || 0;
    else if (k === 'luck') v += Number(pb.luckBonus) || 0;
    if (k === 'body' || k === 'brain' || k === 'luck') v += researchMicro(s)[k];
    return v;
  }
  function maxSanityFor(s) {
    let max = 100 + Math.max(0, attrEffFor(s, 'body') - 4) * 6 + (levelFromFlags(s.flags) >= 5 ? 10 : 0);
    max += Math.min(15, Math.floor(housingComfort(s) / 5));
    max += Math.min(10, researchLevel(s, 'S2') * 5);
    return Math.round(max);
  }
  window.GameProgression = Object.freeze({ SKILL_FLAG_MAP, levelFromFlags, attrEffFor, effectiveAttr: attrEffFor, maxSanityFor, researchLevel, totalResearchLevels, researchMicro, housingComfort });
})();
