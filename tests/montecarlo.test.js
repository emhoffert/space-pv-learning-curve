import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MC_DEFAULTS, mulberry32, sampleLearningRates, costQuantileRate, simulateUncertainty } from '../src/core/montecarlo.js';
import { costAt, sampleQs } from '../src/core/learning.js';

// Standard normal CDF via Abramowitz & Stegun 7.1.26 (|error| < 1.5e-7), for checking only.
function normalCdf(z) {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

// P(LR >= x) for a normal(mean, sd) truncated to [0, 1).
function truncatedTail(x, mean, sd) {
  const lo = normalCdf((0 - mean) / sd);
  const hi = normalCdf((1 - mean) / sd);
  return (hi - normalCdf((Math.max(x, 0) - mean) / sd)) / (hi - lo);
}

// Learning rate at which cost(qMax) equals the target: c0 (qMax/q0)^log2(1 - LR) = target.
const breakEvenRate = (c0, target, ratio) => 1 - 2 ** (Math.log(target / c0) / Math.log(ratio));

const PV = { c0: 7, q0: 200, mean: 0.2, sd: 0.05 };

test('defaults: 10,000 runs and a fixed seed', () => {
  assert.equal(MC_DEFAULTS.count, 10_000);
  assert.ok(Number.isInteger(MC_DEFAULTS.seed));
});

test('mulberry32 is reproducible and stays in [0, 1)', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 1000; i++) {
    const u = a();
    assert.equal(u, b());
    assert.ok(u >= 0 && u < 1);
  }
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test('sampleLearningRates is reproducible, sorted, with roughly the right mean and sd', () => {
  assert.deepEqual(sampleLearningRates(0.2, 0.05), sampleLearningRates(0.2, 0.05));
  const rates = sampleLearningRates(0.2, 0.05);
  assert.equal(rates.length, 10_000);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] >= rates[i - 1]);
  const mean = rates.reduce((s, r) => s + r, 0) / rates.length;
  const sd = Math.sqrt(rates.reduce((s, r) => s + (r - mean) ** 2, 0) / (rates.length - 1));
  assert.ok(Math.abs(mean - 0.2) < 0.002, `mean ${mean}`);
  assert.ok(Math.abs(sd - 0.05) < 0.002, `sd ${sd}`);
});

test('draws outside 0% <= LR < 100% are redrawn, not clamped (truncated normal)', () => {
  const rates = sampleLearningRates(0.02, 0.05);
  assert.ok(rates.every((r) => r >= 0 && r < 1));
  assert.ok(rates.filter((r) => r === 0).length <= 1);
  const expected = 1 - truncatedTail(0.02, 0.02, 0.05);
  const actual = rates.filter((r) => r < 0.02).length / rates.length;
  assert.ok(Math.abs(actual - expected) < 0.015, `${actual} vs ${expected}`);
});

test('zero sd gives every draw the mean; invalid inputs are rejected', () => {
  assert.ok(sampleLearningRates(0.3, 0).every((r) => r === 0.3));
  for (const [mean, sd] of [[-0.1, 0.05], [1, 0.05], [0.2, -0.01], [NaN, 0.05], [0.2, NaN]]) {
    assert.throws(() => sampleLearningRates(mean, sd), RangeError);
  }
});

test('costQuantileRate picks the high learning rate for the low cost percentile', () => {
  const sorted = [0.1, 0.2, 0.3, 0.4];
  assert.equal(costQuantileRate(sorted, 0.25), 0.4);
  assert.equal(costQuantileRate(sorted, 0.5), 0.3);
  assert.equal(costQuantileRate(sorted, 1), 0.1);
});

test('bands match a brute-force per-q percentile over every simulation', () => {
  const qs = [200, 450, 3000, 51200, 204800];
  const rates = sampleLearningRates(PV.mean, PV.sd, { count: 2001 });
  const { bands } = simulateUncertainty({ ...PV, qs, qMax: 204800, count: 2001 });
  for (const [key, p] of [['p5', 0.05], ['p25', 0.25], ['p50', 0.5], ['p75', 0.75], ['p95', 0.95]]) {
    qs.forEach((q, i) => {
      const costs = rates.map((lr) => costAt(q, { c0: 7, q0: 200, lr })).sort((a, b) => a - b);
      assert.equal(bands[key][i].cost, costs[Math.ceil(p * costs.length) - 1], `${key} at ${q}`);
      assert.equal(bands[key][i].q, q);
    });
  }
});

test('bands are ordered p5 <= ... <= p95 at every q and all start at c0', () => {
  const qs = sampleQs(200, 204800);
  const { bands } = simulateUncertainty({ ...PV, qs, qMax: 204800 });
  for (let i = 0; i < qs.length; i++) {
    const c = ['p5', 'p25', 'p50', 'p75', 'p95'].map((k) => bands[k][i].cost);
    for (let j = 1; j < c.length; j++) assert.ok(c[j] >= c[j - 1]);
  }
  for (const k of ['p5', 'p25', 'p50', 'p75', 'p95']) assert.equal(bands[k][0].cost, 7);
});

test('default probability of $1/W by 204.8 GW matches the truncated normal', () => {
  const { probability } = simulateUncertainty({ ...PV, qs: [200, 204800], qMax: 204800, target: 1 });
  const exact = truncatedTail(breakEvenRate(7, 1, 1024), 0.2, 0.05);
  assert.ok(probability >= 0.665 && probability <= 0.69, `${probability}`);
  assert.ok(Math.abs(probability - exact) < 0.015, `${probability} vs ${exact}`);
});

test('probability counts a draw exactly when cost(qMax) <= target; certainty at or above c0; null without a target', () => {
  const rates = sampleLearningRates(0.2, 0.05);
  const count = rates.filter((lr) => costAt(51200, { c0: 7, q0: 200, lr }) <= 1.5).length;
  assert.equal(simulateUncertainty({ ...PV, qs: [200, 51200], qMax: 51200, target: 1.5 }).probability, count / rates.length);
  assert.equal(simulateUncertainty({ ...PV, qs: [200, 1600], qMax: 1600, target: 7 }).probability, 1);
  assert.equal(simulateUncertainty({ ...PV, qs: [200, 1600], qMax: 1600 }).probability, null);
});
