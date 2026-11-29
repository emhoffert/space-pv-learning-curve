// Pins the default results from the design (spec §4.6) so later changes can't move them silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costAt, solveTarget, costAboveTarget } from '../src/core/learning.js';
import { milestoneRows } from '../src/core/cadence.js';
import { simulateUncertainty } from '../src/core/montecarlo.js';
import { DEFAULTS, PRESETS, LADDER, qMax, perKg, fmt } from '../src/tech/pv.js';

const model = { c0: DEFAULTS.c0, q0: DEFAULTS.q0, lr: DEFAULTS.lr };
const QMAX = qMax(DEFAULTS.q0, DEFAULTS.doublings);

test('default headline numbers', () => {
  const end = costAt(QMAX, model);
  assert.equal(QMAX, 204800);
  assert.equal(fmt.cost(end), '$0.752/W');
  assert.equal(fmt.perKg(perKg(end, DEFAULTS.specificPower)), '$188/kg');
  assert.equal(fmt.percent(1 - end / DEFAULTS.c0), '89.3%');
  assert.equal(fmt.perKg(perKg(DEFAULTS.c0, DEFAULTS.specificPower)), '$1,750/kg');
});

test('default target, additional production and cost above target', () => {
  const { status, q } = solveTarget(model, DEFAULTS.target);
  assert.equal(status, 'reached');
  assert.equal(fmt.q(q), '84.4 GW');
  assert.equal(fmt.q(q - DEFAULTS.q0), '84.2 GW');
  assert.equal(fmt.money(costAboveTarget(model, DEFAULTS.target, q)), '$38.2B');
});

test('default milestone rows (Base)', () => {
  const rows = milestoneRows({ model, cadence: PRESETS.base, startYear: 2027, qMax: QMAX, ladder: LADDER, target: DEFAULTS.target });
  assert.deepEqual(rows.map((r) => [r.value, fmt.q(r.q), r.date, r.isTarget]), [
    [5, '569 MW', 'late 2027', false],
    [3, '2.78 GW', 'early 2030', false],
    [2, '9.8 GW', 'late 2032', false],
    [1, '84.4 GW', 'mid 2038', true],
  ]);
});

test('default probability of $1/W by 204.8 GW (seeded simulation)', () => {
  const { probability } = simulateUncertainty({
    ...model, mean: DEFAULTS.lr, sd: DEFAULTS.sd, qs: [DEFAULTS.q0, QMAX], qMax: QMAX, target: DEFAULTS.target,
  });
  assert.equal(probability, 0.676);
  assert.equal(fmt.probability(probability), '68%');
});
