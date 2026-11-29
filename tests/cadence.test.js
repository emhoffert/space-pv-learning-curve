import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumulativeAt, timeAt, yearTicks, modeledDateLabel, milestoneRows, DATE_CUTOFF_YEAR } from '../src/core/cadence.js';

const Base = { first: 525, growth: 0.45 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);
const model = { c0: 7, q0: 200, lr: 0.2 };
const rows = (cadence, extra = {}) => milestoneRows({
  model, cadence, startYear: 2027, qMax: 204800, ladder: [5, 3, 2, 1], target: 1, ...extra,
});

test('cumulativeAt starts at q0 and timeAt inverts it', () => {
  assert.equal(cumulativeAt(0, Base, 200), 200);
  near(cumulativeAt(1, Base, 200), 725, 1e-9); // q0 + one full first year
  near(timeAt(cumulativeAt(3.7, Base, 200), Base, 200), 3.7, 1e-9);
  assert.equal(timeAt(150, Base, 200), 0);
});

test('zero growth is linear', () => {
  const flat = { first: 100, growth: 0 };
  assert.equal(cumulativeAt(2, flat, 200), 400);
  assert.equal(timeAt(400, flat, 200), 2);
});

test('cadence rejects invalid inputs', () => {
  assert.throws(() => cumulativeAt(1, { first: 0, growth: 0.4 }, 200), RangeError);
  assert.throws(() => cumulativeAt(1, { first: 100, growth: -0.1 }, 200), RangeError);
  assert.throws(() => cumulativeAt(-1, Base, 200), RangeError);
});

test('modeledDateLabel: thirds of the year and after 2100', () => {
  assert.equal(modeledDateLabel(2038.5), 'mid 2038');
  assert.equal(modeledDateLabel(2027), 'early 2027');
  assert.equal(modeledDateLabel(2027.9), 'late 2027');
  assert.equal(DATE_CUTOFF_YEAR, 2101);
  assert.equal(modeledDateLabel(2101), 'after 2100');
});

test('yearTicks: Jan 1 of each year from the start year while within range', () => {
  const ticks = yearTicks(204800, Base, 200, 2027);
  assert.deepEqual(ticks[0], { year: 2027, q: 200 });
  assert.equal(ticks.at(-1).year, 2040);
  assert.ok(ticks.every((t) => t.q <= 204800));
});

test('slow cadence ticks: one per year, strictly increasing', () => {
  const ticks = yearTicks(2000, { first: 1, growth: 0 }, 200, 2027);
  assert.equal(ticks.length, 1801);
  for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i].q > ticks[i - 1].q);
});

test('milestone rows at the defaults (Base)', () => {
  assert.deepEqual(rows(Base).map((r) => [r.value, Math.round(r.q), r.date, r.isTarget, r.beyondRange]), [
    [5, 569, 'late 2027', false, false],
    [3, 2780, 'early 2030', false, false],
    [2, 9796, 'late 2032', false, false],
    [1, 84361, 'mid 2038', true, false],
  ]);
});

test('the $1/W date under each preset', () => {
  const date = (c) => rows(c).find((r) => r.isTarget).date;
  assert.equal(date({ first: 210, growth: 0.3 }), 'early 2045');
  assert.equal(date(Base), 'mid 2038');
  assert.equal(date({ first: 1050, growth: 0.55 }), 'late 2035');
});

test('a target between ladder values is added; one equal to a ladder value marks that row', () => {
  assert.deepEqual(rows(Base, { target: 1.5 }).map((r) => [r.value, r.isTarget]), [[5, false], [3, false], [2, false], [1.5, true], [1, false]]);
  assert.deepEqual(rows(Base, { target: null }).map((r) => r.isTarget), [false, false, false, false]);
});

test('ladder row above c0 is met at start', () => {
  const r = milestoneRows({ model: { ...model, c0: 4 }, cadence: Base, startYear: 2027, qMax: 204800, ladder: [5, 3, 2, 1] })[0];
  assert.deepEqual([r.value, r.status, r.q, r.date], [5, 'start', 200, 'early 2027']);
});

test('rows beyond the displayed range are flagged; unreachable rows have no date', () => {
  const short = rows(Base, { qMax: 3200 });
  assert.deepEqual(short.map((r) => r.beyondRange), [false, false, true, true]);
  const flat = milestoneRows({ model: { ...model, lr: 0 }, cadence: Base, startYear: 2027, qMax: 204800, ladder: [5] })[0];
  assert.deepEqual([flat.status, flat.q, flat.date], ['unreachable', null, null]);
});

test('after 2100: a very slow cadence pushes the date past the cutoff', () => {
  const r = milestoneRows({ model, cadence: { first: 1, growth: 0 }, startYear: 2027, qMax: 204800, ladder: [], target: 0.5 })[0];
  assert.equal(r.date, 'after 2100');
});
