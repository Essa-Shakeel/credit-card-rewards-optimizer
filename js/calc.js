// Rewards math for Credit Card Rewards Optimizer. Pure: no DOM, unit-tested in Node.
import { sum } from './fin.js';

export const CATEGORIES = ['groceries', 'gas', 'dining', 'travel', 'recurring', 'other'];
export const CATEGORY_LABELS = {
  groceries: 'Groceries',
  gas: 'Gas',
  dining: 'Dining',
  travel: 'Travel',
  recurring: 'Recurring bills',
  other: 'Everything else',
};

/**
 * Return on $1 spent in one category: points per dollar x cents per point / 100.
 * Example: 3 points per $ at 1.5 cents a point = 0.045 (4.5% back).
 * A 4% cash-back card is 4 points per $ at 1 cent a point.
 */
export function earnRate(card, cat) {
  const pts = Math.max(0, Number(card[cat]) || 0);
  const cpp = Math.max(0, Number(card.cpp) || 0);
  return (pts * cpp) / 100;
}

/** Annual spend per category from monthly amounts. Negative or blank amounts count as zero. */
export function annualSpend(monthly) {
  const out = {};
  for (const c of CATEGORIES) out[c] = Math.max(0, Number(monthly?.[c]) || 0) * 12;
  return out;
}

/** Gross rewards in dollars for one card when all the annual spend goes on it. */
export function annualRewards(card, monthly) {
  const annual = annualSpend(monthly);
  return sum(CATEGORIES.map((c) => annual[c] * earnRate(card, c)));
}

/**
 * Compare cards for one monthly spend profile.
 * Net = gross rewards minus the annual fee. A pair routes each category to whichever of the
 * two cards pays more on it, then subtracts both fees.
 * Cards with no name are ignored. Returns numbers only; best/bestPair are null when there is nothing to compare.
 */
export function optimize(cards, monthly) {
  const list = (cards || [])
    .filter((c) => c && String(c.name || '').trim())
    .map((c) => ({ ...c, name: String(c.name).trim(), fee: Math.max(0, Number(c.fee) || 0) }));
  const annual = annualSpend(monthly);
  const value = (card, cat) => annual[cat] * earnRate(card, cat);

  const singles = list.map((card) => {
    const gross = sum(CATEGORIES.map((c) => value(card, c)));
    return { name: card.name, fee: card.fee, gross, net: gross - card.fee };
  });

  const bestByCategory = {};
  for (const c of CATEGORIES) {
    let best = null;
    for (const card of list) if (!best || earnRate(card, c) > earnRate(best, c)) best = card; // first card wins ties
    bestByCategory[c] = best ? { name: best.name, rate: earnRate(best, c) } : null;
  }

  const pairs = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const gross = sum(CATEGORIES.map((c) => Math.max(value(a, c), value(b, c))));
      const fee = a.fee + b.fee;
      pairs.push({ names: [a.name, b.name], gross, fee, net: gross - fee });
    }
  }
  pairs.sort((x, y) => y.net - x.net);

  const ranked = [...singles].sort((x, y) => y.net - x.net);
  return {
    cards: singles,
    best: ranked[0] || null,
    bestByCategory,
    pairs,
    bestPair: pairs[0] || null,
    annualSpend: sum(Object.values(annual)),
  };
}
