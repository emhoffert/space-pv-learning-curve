import { test } from 'node:test';
import assert from 'node:assert/strict';
import { milestoneStrip, whenCard, sureCard, cadenceSummary, toggleOpen, cardState } from '../src/ui/cards.js';
import { solveTarget, costAt } from '../src/core/learning.js';

const model = { c0: 7, q0: 200, lr: 0.2 };
const strip = (m, target = 1) => milestoneStrip({ model: m, qMax: 204800, finalCost: costAt(204800, m), target });

test('default strip text', () => {
  assert.equal(strip(model), 'From $7/W at 200 MW · $1/W by 84.4 GW · 89.3% lower by 205 GW');
});

test('strip at 0%, beyond the search limit, and met at the start', () => {
  assert.equal(strip({ ...model, lr: 0 }), 'From $7/W at 200 MW · $1/W never reached at a 0% learning rate · 0.0% lower by 205 GW');
  assert.match(strip({ ...model, lr: 0.001 }, 0.01), /\$0\.01\/W not reached within 1,000,000 GW/);
  assert.match(strip(model, 9), /\$9\/W met at the start/);
});

test('when card with a date', () => {
  assert.deepEqual(whenCard({ result: solveTarget(model, 1), target: 1, date: 'mid 2038' }), {
    label: 'When · $1/W', value: 'mid 2038', sub: 'at 84.4 GW',
  });
});

test('when card met at start, unreachable and beyond the limit', () => {
  assert.deepEqual(whenCard({ result: solveTarget(model, 9), target: 9, date: 'early 2027' }), {
    label: 'When · $9/W', value: 'early 2027', sub: 'met at start (200 MW)',
  });
  assert.deepEqual(whenCard({ result: solveTarget({ ...model, lr: 0 }, 1), target: 1, date: null }), {
    label: 'When · $1/W', value: 'Unreachable', sub: 'cost never falls at 0%',
  });
  assert.deepEqual(whenCard({ result: solveTarget({ ...model, lr: 0.001 }, 0.01), target: 0.01, date: null }), {
    label: 'When · $0.01/W', value: 'Not reached', sub: 'within 1,000,000 GW',
  });
});

test('sure card: bands only, probability, and certainty at or above c0', () => {
  assert.deepEqual(sureCard({ whenOn: false, probability: null, target: 1, c0: 7, qMax: 204800 }), {
    label: 'How sure', value: 'Bands on chart', sub: 'Add When? for a probability',
  });
  assert.deepEqual(sureCard({ whenOn: true, probability: 0.676, target: 1, c0: 7, qMax: 204800 }), {
    label: 'How sure', value: '68%', sub: 'chance by 205 GW',
  });
  assert.equal(sureCard({ whenOn: true, probability: 1, target: 9, c0: 7, qMax: 204800 }).value, '100%');
});

test('production summary, open toggling, card state', () => {
  assert.equal(cadenceSummary('base', 2027), 'Base production · from 2027');
  assert.equal(cadenceSummary('custom', 2029), 'Custom production · from 2029');
  assert.equal(toggleOpen(null, 'when'), 'when');
  assert.equal(toggleOpen('when', 'when'), null);
  assert.equal(toggleOpen('when', 'sure'), 'sure');
  assert.equal(cardState({ active: false, error: true }), 'add');
  assert.equal(cardState({ active: true, error: false }), 'active');
  assert.equal(cardState({ active: true, error: true }), 'error');
});
