import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, LIMITS, PRESETS, SCENARIO_LABELS, MW_PER_SATELLITE, LADDER, qMax, perKg, satellites, fmt, labels } from '../src/tech/pv.js';

test('defaults match the approved v1 assumptions', () => {
  assert.deepEqual({ ...DEFAULTS }, {
    lr: 0.2, sd: 0.05, c0: 7, q0: 200, doublings: 10, specificPower: 250, target: 1, startYear: 2027, scenario: 'base',
  });
  assert.deepEqual([...LADDER], [5, 3, 2, 1]);
  assert.equal(MW_PER_SATELLITE, 0.21);
  assert.equal(LIMITS.doublingsMin, 3);
  assert.equal(LIMITS.doublingsMax, 14);
});

test('presets: first-year production equals 1,000 / 2,500 / 5,000 satellites at 210 kW', () => {
  assert.deepEqual(Object.keys(PRESETS), ['conservative', 'base', 'aggressive']);
  assert.deepEqual(['conservative', 'base', 'aggressive'].map((k) => satellites(PRESETS[k].first)), [1000, 2500, 5000]);
  assert.deepEqual(['conservative', 'base', 'aggressive'].map((k) => PRESETS[k].growth), [0.3, 0.45, 0.55]);
  assert.equal(SCENARIO_LABELS.custom, 'Custom');
});

test('qMax follows q0 and doublings; $/kg is $/W x specific power', () => {
  assert.equal(qMax(200, 10), 204800);
  assert.equal(qMax(300, 3), 2400);
  assert.equal(perKg(1, 250), 250);
  assert.equal(satellites(525), 2500);
});

test('fmt.cost follows the Launch precision rule', () => {
  assert.equal(fmt.cost(7), '$7/W');
  assert.equal(fmt.cost(0.7516192768), '$0.752/W');
  assert.equal(fmt.cost(1), '$1/W');
  assert.equal(fmt.cost(5.6), '$5.6/W');
});

test('fmt.perKg: whole dollars from $100/kg, Launch rule below', () => {
  assert.equal(fmt.perKg(187.9048), '$188/kg');
  assert.equal(fmt.perKg(1750), '$1,750/kg');
  assert.equal(fmt.perKg(86.623), '$86.62/kg');
});

test('fmt.q: MW below 1 GW, GW to 3 significant digits above', () => {
  assert.equal(fmt.q(568.8), '569 MW');
  assert.equal(fmt.q(2780.2), '2.78 GW');
  assert.equal(fmt.q(9796.2), '9.8 GW');
  assert.equal(fmt.q(84361.5), '84.4 GW');
  assert.equal(fmt.q(204800), '205 GW');
  assert.equal(fmt.q(1e9), '1,000,000 GW');
});

test('fmt.money ($M input), percent and probability', () => {
  assert.equal(fmt.money(38187.6), '$38.2B');
  assert.equal(fmt.money(12.345), '$12.35M');
  assert.equal(fmt.percent(0.8926), '89.3%');
  assert.equal(fmt.probability(0.676), '68%');
  assert.equal(fmt.probability(0.001), '<1%');
});

test('labels carry the specific power and scenario', () => {
  assert.equal(labels.y2(250), 'Cost per kg ($/kg, 250 W/kg)');
  assert.equal(labels.xCalendar('Base'), 'Modeled calendar year (Base)');
  assert.equal(labels.chartTitle(250), '· $/W left · $/kg right (250 W/kg)');
});
