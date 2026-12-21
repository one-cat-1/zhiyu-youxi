(function () {
  'use strict';
  const D = window.GameData;
  const LEVEL_FLAGS = ['tv_done', 'chenchen_saved', 'xq_friend', 'mirror_done', 'warden_done', 'family_restored'];
  const SKILL_FLAG_MAP = [['skill_hide', 'hide'], ['skill_mirror_bless', 'mirror'], ['skill_childking', 'childking'], ['skill_zhaohun', 'zhaohun'], ['skill_touch', 'touch'], ['midnight_butcher', 'butcher']];
  function levelFromFlags(f) { return 1 + LEVEL_FLAGS.filter(k => f && f[k]).length; }
  function attrEffFor(s, k) {
    let v = Number(s.attrs && s.attrs[k]);
    if (!Number.isFinite(v)) v = (D.ATTRS.find(a => a.id === k) || {}).base || 0;
    const lv = levelFromFlags(s.flags);
    if (lv >= 7) v += 2;
    if (k === 'charm' && s.equipped && s.equipped.trinket === 'cinema_pass') v += 1;
    if (k === 'brain' && s.equipped && s.equipped.trinket === 'teacher_pass') v += 2;
    return v;
  }
  function maxSanityFor(s) { return 100 + Math.max(0, attrEffFor(s, 'body') - 4) * 6 + (levelFromFlags(s.flags) >= 5 ? 10 : 0); }
  window.GameProgression = Object.freeze({ SKILL_FLAG_MAP, levelFromFlags, attrEffFor, maxSanityFor });
})();
