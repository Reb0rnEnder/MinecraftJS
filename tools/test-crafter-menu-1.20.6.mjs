// CrafterMenu / CrafterScreen (1.20.3+): 9 grid slots, player inventory, result slot 45; disabled slots reject items
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ContainerWindow } from '../client/js/game/container.js';
import { menuInfo766 } from '../client/js/game/menus-1.20.6.js';
const game = { inventory: { main: new Array(36).fill(null) }, items: { maxStack: () => 64 }, send() {} };
test('crafter_3x3 opens the crafter layout, not the dispenser', () => {
  const m = menuInfo766(7);
  assert.equal(m.type, 'minecraft:crafter');
  const w = new ContainerWindow(game, 1, m.type, 'Crafter', m.slotCount);
  assert.equal(w.slots.length, 46);
  assert.ok(w.slots[45].output); assert.equal(w.isValid(45, { id: 1, count: 1 }), false);
});
test('a disabled crafter slot (ContainerData 1) rejects items', () => {
  const w = new ContainerWindow(game, 1, 'minecraft:crafter', 'Crafter', 9);
  assert.equal(w.isValid(4, { id: 1, count: 1 }), true);
  w.properties[4] = 1;
  assert.equal(w.isValid(4, { id: 1, count: 1 }), false);
});
