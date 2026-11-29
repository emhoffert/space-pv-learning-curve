import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exponent, costAt, solveTarget, costAboveTarget, sampleQs } from '../src/core/learning.js';

const M = { c0: 7, q0: 200, lr: 0.2 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);

test('exponent is log2(1 - lr) and rejects learning rates outside [0, 1)', () => {
  near(exponent(0.2), -0.321928, 1e-6);
  assert.equal(exponent(0), 0);
  assert.throws(() => exponent(1), RangeError);
  assert.throws(() => exponent(-0.01), RangeError);
  assert.throws(() => exponent(NaN), RangeError);
});

test('costAt starts at c0 and falls by the learning rate each doubling', () => {
  assert.equal(costAt(200, M), 7);
  near(costAt(400, M), 5.6, 1e-12);
  near(costAt(204800, M), 7 * 0.8 ** 10, 1e-12); // 0.751619…
});

test('costAt rejects production below q0 and invalid parameters', () => {
  assert.throws(() => costAt(100, M), RangeError);
  assert.throws(() => costAt(200, { ...M, q0: 0 }), RangeError);
  assert.throws(() => costAt(200, { ...M, c0: 0 }), RangeError);
});

test('solveTarget: closed-form crossing at the defaults', () => {
  const r = solveTarget(M, 1);
  assert.equal(r.status, 'reached');
  near(r.q, 84361.5, 0.5);
  near(costAt(r.q, M), 1, 1e-9);
});

test('solveTarget: a target at or above c0 is met at the start', () => {
  assert.deepEqual(solveTarget(M, 7), { status: 'start', q: 200 });
  assert.deepEqual(solveTarget(M, 9), { status: 'start', q: 200 });
});

test('solveTarget at 0% is unreachable; a far target is beyond the limit', () => {
  assert.deepEqual(solveTarget({ ...M, lr: 0 }, 1), { status: 'unreachable', q: null });
  assert.deepEqual(solveTarget({ ...M, lr: 0.001 }, 0.01), { status: 'beyond-limit', q: null });
  assert.throws(() => solveTarget(M, 0), RangeError);
});

test('costAboveTarget: integral of (cost - target) from q0 to the crossing, in $M', () => {
  near(costAboveTarget(M, 1, 84361.5), 38187.6, 0.5);
  assert.equal(costAboveTarget(M, 9, 200), 0);
});

test('costAboveTarget at b = -1 uses the logarithmic form', () => {
  const M50 = { c0: 7, q0: 200, lr: 0.5 };
  near(costAboveTarget(M50, 1, 1400), 7 * 200 * Math.log(7) - 1 * (1400 - 200), 1e-6);
});

test('sampleQs spans q0..qMax, includes every doubling, strictly increasing', () => {
  const qs = sampleQs(200, 204800);
  assert.equal(qs[0], 200);
  assert.equal(qs.at(-1), 204800);
  assert.ok(qs.length >= 200);
  for (let k = 0; k <= 10; k++) assert.ok(qs.includes(200 * 2 ** k), `missing ${200 * 2 ** k}`);
  for (let i = 1; i < qs.length; i++) assert.ok(qs[i] > qs[i - 1]);
});
