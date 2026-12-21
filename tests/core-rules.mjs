import assert from 'node:assert/strict';
globalThis.window = {};
for (const name of ['data', 'world', 'progression', 'state']) await import(`../game/code/core/${name}.js`);
const { GameData: data, GameState: saves, GameProgression: growth, GameWorld: world } = window;
const old = saves.normalizeState({v:2, flags: {tv_done:true, human_pupa:true}});
assert.equal(old.inventory.pupa, 1);
assert.equal(old.progress.attrPoints, 2);
old.inventory.pupa = 0;
assert.equal(saves.normalizeState(old).inventory.pupa, 0);
old.attrs.body = 5;
assert.equal(growth.maxSanityFor(old), 106);
// 同一位置，读档时必须按该档的门状态判断能否站立。
data.MAPS.realworld = {bounds:{x:0,y:0,w:800,h:800}, colliders:[], gates:[{x:90,y:90,w:20,h:20,openFlag:'open'}]};
for (const open of [true,false,true]) {
  const s = saves.normalizeState({v:2, player:{x:100,y:100}, flags:{open}});
  assert.equal(s.player.x, open ? 100 : 235);
  assert.equal(world.hasLOS(50,100,150,100,'realworld',s), open);
}
console.log('核心规则测试通过');
