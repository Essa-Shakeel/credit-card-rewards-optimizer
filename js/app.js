// UI wiring for Credit Card Rewards Optimizer.
import { $, money, num, pct, readForm, onInput, kpis, table, rowEditor, ready } from './ui.js';
import { barChart } from './chart.js';
import { optimize, annualSpend, CATEGORIES, CATEGORY_LABELS } from './calc.js';

// Card types, not bank products: the fees and rates are examples to edit.
const DEFAULT_CARDS = [
  { name: 'Grocery cash-back card', fee: 120, cpp: 1, groceries: 4, gas: 1, dining: 1, travel: 1, recurring: 1, other: 0.5 },
  { name: 'No-fee everyday card', fee: 0, cpp: 1, groceries: 1, gas: 1, dining: 1, travel: 1, recurring: 1, other: 1 },
  { name: 'Travel card, 3 points on dining', fee: 139, cpp: 1.5, groceries: 1, gas: 1, dining: 3, travel: 1, recurring: 1, other: 1 },
];

const editor = rowEditor($('#cards'), {
  columns: [
    { key: 'name', label: 'Card', type: 'text', placeholder: 'Card name' },
    { key: 'fee', label: 'Annual fee ($)', type: 'number', min: 0 },
    { key: 'cpp', label: 'Cents per point', type: 'number', min: 0 },
    ...CATEGORIES.map((c) => ({ key: c, label: `${CATEGORY_LABELS[c]} (pts per $)`, type: 'number', min: 0 })),
  ],
  rows: DEFAULT_CARDS,
  blank: { name: '', fee: 0, cpp: 1, groceries: 0, gas: 0, dining: 0, travel: 0, recurring: 0, other: 0 },
  addLabel: '+ Add card',
  onChange: () => render(),
});

function render() {
  const v = readForm($('#inputs'));
  const monthly = Object.fromEntries(CATEGORIES.map((c) => [c, v['spend_' + c]]));
  const r = optimize(editor.get(), monthly);
  const best = r.best;
  const pair = r.bestPair;
  const gain = pair && best ? pair.net - best.net : 0;
  const ranked = [...r.cards].sort((a, b) => b.net - a.net);
  const annual = annualSpend(monthly);

  kpis($('#kpis'), [
    { label: 'Best single card, net a year', value: best ? money(best.net) : 'n/a', tone: 'main' },
    { label: 'Best two-card pair, net a year', value: pair ? money(pair.net) : 'n/a', tone: 'good' },
    { label: 'Annual spend on cards', value: money(r.annualSpend, 0) },
    { label: 'Cards compared', value: num(r.cards.length) },
  ]);

  $('#verdict').textContent = !best
    ? 'Add at least one card to see what it returns.'
    : pair && gain > 0.005
      ? `Carrying ${pair.names.join(' and ')} returns ${money(gain)} more a year than ${best.name} alone, after both fees.`
      : `${best.name} alone is the best choice. A second card does not earn back its fee.`;

  table($('#table'), ['Card', 'Annual fee', 'Gross rewards', 'Net after fee'],
    ranked.map((c) => [c.name, money(c.fee), money(c.gross), money(c.net)]),
    { num: [1, 2, 3], highlight: best ? [0] : [] });

  table($('#routing'), ['Category', 'Annual spend', 'Best card', 'Return on spend'],
    CATEGORIES.map((c) => {
      const b = r.bestByCategory[c];
      return [CATEGORY_LABELS[c], money(annual[c], 0), b ? b.name : 'n/a', b ? pct(b.rate, 1) : 'n/a'];
    }),
    { num: [1, 3] });

  const top = r.pairs.slice(0, 3);
  barChart($('#chart'), {
    labels: [...ranked.map((c) => c.name), ...top.map((p) => p.names.join(' + '))],
    series: [{ name: 'Net a year', data: [...ranked.map((c) => c.net), ...top.map((p) => p.net)] }],
    y: (x) => money(x, 0),
  });
}

onInput($('#inputs'), render);
render();
ready();
