import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earnRate, annualRewards, optimize } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

const grocery = { name: 'Grocery cash-back', fee: 120, cpp: 1, groceries: 4 };

test('500 a month on groceries at 4% back is $240 a year', () => {
  // 500 x 12 = 6,000 a year; 4 points x 1 cent = 4%; 6,000 x 0.04 = 240
  near(annualRewards(grocery, { groceries: 500 }), 240);
});

test('3 points a dollar at 1.5 cents a point is 4.5% back', () => {
  // 3 x 1.5 / 100 = 0.045
  near(earnRate({ dining: 3, cpp: 1.5 }, 'dining'), 0.045, 1e-9);
});

test('travel card on 200 a month of dining earns $108 a year', () => {
  // 200 x 12 = 2,400; 2,400 x 0.045 = 108
  near(annualRewards({ name: 'Travel card', fee: 139, cpp: 1.5, dining: 3 }, { dining: 200 }), 108);
});

test('three cards: the pair routes each category to its better card', () => {
  // Spend: 500/mo groceries (6,000/yr), 100/mo dining (1,200/yr)
  // A: fee 120, 1c, groceries 4, dining 1 -> gross 240 + 12 = 252, net 132
  // B: fee 139, 1.5c, groceries 1, dining 3 -> gross 90 + 54 = 144, net 5
  // C: fee 0, 1c, 1 point everywhere -> gross 60 + 12 = 72, net 72
  // A+B: groceries max(240, 90) = 240, dining max(12, 54) = 54, gross 294, fees 259, net 35
  const cards = [
    { name: 'A', fee: 120, cpp: 1, groceries: 4, dining: 1 },
    { name: 'B', fee: 139, cpp: 1.5, groceries: 1, dining: 3 },
    { name: 'C', fee: 0, cpp: 1, groceries: 1, gas: 1, dining: 1, travel: 1, recurring: 1, other: 1 },
  ];
  const r = optimize(cards, { groceries: 500, dining: 100 });
  near(r.cards.find((c) => c.name === 'A').net, 132);
  near(r.cards.find((c) => c.name === 'B').net, 5);
  near(r.cards.find((c) => c.name === 'C').net, 72);
  assert.equal(r.best.name, 'A');
  assert.equal(r.bestByCategory.groceries.name, 'A');
  assert.equal(r.bestByCategory.dining.name, 'B');
  const ab = r.pairs.find((p) => p.names.join() === 'A,B');
  near(ab.gross, 294);
  near(ab.net, 35);
});

test('no cards gives null answers, zero spend gives minus the fee', () => {
  const empty = optimize([], {});
  assert.equal(empty.best, null);
  assert.equal(empty.bestPair, null);
  assert.equal(empty.bestByCategory.groceries, null);
  const zero = optimize([{ name: 'Zero spend', fee: 120, cpp: 1, groceries: 4 }], {});
  near(zero.best.net, -120);
  assert.equal(zero.annualSpend, 0);
});

test('negative points, cents and spend are clamped to zero', () => {
  near(annualRewards({ name: 'Bad', cpp: 1, groceries: -4 }, { groceries: -500 }), 0);
  near(annualRewards({ name: 'Bad', cpp: -1, groceries: 4 }, { groceries: 500 }), 0);
});

test('default sample: best single is the grocery card, best pair adds the travel card', () => {
  // Annual spend: groceries 7,684.20, gas 2,222.40, dining 3,189.60, travel 1,080.00, recurring 3,725.40, other 4,825.20
  // Grocery card (fee 120): gross 307.368 + 22.224 + 31.896 + 10.8 + 37.254 + 24.126 = 433.668, net 313.668
  // No-fee 1% card: 22,726.80 x 0.01 = 227.268, net 227.268
  // Travel card (fee 139, 1.5c): gross 436.59, net 297.59
  // Grocery + travel: 307.368 + 33.336 + 143.532 + 16.2 + 55.881 + 72.378 = 628.695, fees 259, net 369.695
  const cards = [
    { name: 'Grocery cash-back', fee: 120, cpp: 1, groceries: 4, gas: 1, dining: 1, travel: 1, recurring: 1, other: 0.5 },
    { name: 'No-fee 1% card', fee: 0, cpp: 1, groceries: 1, gas: 1, dining: 1, travel: 1, recurring: 1, other: 1 },
    { name: 'Travel card', fee: 139, cpp: 1.5, groceries: 1, gas: 1, dining: 3, travel: 1, recurring: 1, other: 1 },
  ];
  const r = optimize(cards, { groceries: 640.35, gas: 185.2, dining: 265.8, travel: 90, recurring: 310.45, other: 402.1 });
  assert.equal(r.best.name, 'Grocery cash-back');
  near(r.best.net, 313.668);
  assert.deepEqual([...r.bestPair.names].sort(), ['Grocery cash-back', 'Travel card']);
  near(r.bestPair.net, 369.695);
});
