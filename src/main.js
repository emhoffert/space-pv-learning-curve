// Wires the controls to the model and chart. Every input event redraws immediately.
// Adapted from the Launch simulator's main.js: same card, editor, layout and redraw behavior,
// with the Space-PV model and the calendar axis always on.

import { exponent, costAt, solveTarget, costAboveTarget, sampleQs } from './core/learning.js';
import { MC_DEFAULTS, simulateUncertainty } from './core/montecarlo.js';
import { milestoneRows, yearTicks } from './core/cadence.js';
import { DEFAULTS, LIMITS, PRESETS, SCENARIO_LABELS, LADDER, qMax as rangeEnd, perKg, satellites, fmt, labels } from './tech/pv.js';
import { renderChart } from './ui/chart.js';
import { cadenceSummary, cardState, milestoneStrip, sureCard, toggleOpen, whenCard } from './ui/cards.js';

const $ = (id) => document.getElementById(id);
const controls = {
  lrRange: $('lr-range'),
  lrNumber: $('lr-number'),
  cost: $('starting-cost'),
  doublings: $('doublings'),
  doublingsValue: $('doublings-value'),
  q0: $('q0'),
  specificPower: $('specific-power'),
  target: $('target-cost'),
  scaleLinear: $('scale-linear'),
  scaleLog: $('scale-log'),
  showTarget: $('show-target'),
  showMc: $('show-mc'),
  sd: $('lr-sd'),
  sdHint: $('lr-sd-hint'),
  startYear: $('start-year'),
  scenario: $('cadence-scenario'),
  firstYear: $('first-year-mw'),
  growth: $('annual-growth'),
  reset: $('reset'),
  moreInputsToggle: $('more-inputs-toggle'),
  cadenceChange: $('cadence-change'),
};
const cards = {
  when: { card: $('when-card'), editor: $('when-editor'), heading: $('when-heading'), toggle: controls.showTarget },
  sure: { card: $('sure-card'), editor: $('sure-editor'), heading: $('sure-heading'), toggle: controls.showMc },
};
const ui = { open: null };
const core = $('core');
const layout = document.querySelector('main');
const chart = $('chart');
const chartPanel = chart.closest('.chart-panel');
const message = $('message');
const cadenceInputs = $('cadence-inputs');
const DISCLOSURES = ['about', 'model-details', 'chart-help', 'calendar-details', 'more-analysis', 'mc-details'].map($);
const readouts = {
  progressRatio: $('progress-ratio'),
  exponent: $('exponent'),
  finalLabel: $('final-label'),
  finalCost: $('final-cost'),
  reduction: $('reduction'),
  headlineLabel: $('per-kg-label'),
  headline: $('per-kg'),
  target: $('target-readout'),
  targetQ: $('target-q'),
  targetDate: $('target-date'),
  targetAdditional: $('target-additional'),
  subsidy: $('subsidy'),
  mcProbLabel: $('mc-prob-label'),
  mcProb: $('mc-prob'),
};
const lrLabel = document.querySelector('label[for="lr-range"]');
const LR_LABEL = lrLabel.textContent;
const LR_LABEL_MC = 'Expected learning rate (%)';
const CHART_LABEL = chart.getAttribute('aria-label');

// Keep the input limits in step with the configuration.
controls.doublings.min = String(LIMITS.doublingsMin);
controls.doublings.max = String(LIMITS.doublingsMax);
controls.q0.min = String(LIMITS.q0Min);
controls.q0.max = String(LIMITS.q0Max);
controls.specificPower.min = String(LIMITS.specificPowerMin);
controls.specificPower.max = String(LIMITS.specificPowerMax);
controls.startYear.min = String(LIMITS.startYearMin);
controls.startYear.max = String(LIMITS.startYearMax);
controls.firstYear.min = String(LIMITS.firstMin);
controls.firstYear.max = String(LIMITS.firstMax);
controls.growth.max = String(LIMITS.growthMaxPercent);

const between = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

// Returns validated inputs, or { error, field } describing the first problem found.
function readInputs() {
  const lrPercent = controls.lrNumber.valueAsNumber;
  const c0 = controls.cost.valueAsNumber;
  const doublings = controls.doublings.valueAsNumber;
  const q0 = controls.q0.valueAsNumber;
  const wpk = controls.specificPower.valueAsNumber;
  const target = controls.target.valueAsNumber;
  const sdPoints = controls.sd.valueAsNumber;
  const startYear = controls.startYear.valueAsNumber;
  const first = controls.firstYear.valueAsNumber;
  const growthPercent = controls.growth.valueAsNumber;
  const L = LIMITS;

  if (!between(lrPercent, 0, L.lrMaxPercent)) return { error: `Learning rate must be between 0% and ${L.lrMaxPercent}%.`, field: 'core' };
  if (!Number.isFinite(c0) || c0 <= 0) return { error: 'Starting recurring cost must be greater than 0.', field: 'core' };
  if (!Number.isInteger(doublings) || !between(doublings, L.doublingsMin, L.doublingsMax)) {
    return { error: `Production shown must be ${L.doublingsMin} to ${L.doublingsMax} doublings.`, field: 'core' };
  }
  if (!between(q0, L.q0Min, L.q0Max)) {
    return { error: `Starting cumulative production must be from ${fmt.count(L.q0Min)} to ${fmt.count(L.q0Max)} MW.`, field: 'core' };
  }
  if (!between(wpk, L.specificPowerMin, L.specificPowerMax)) {
    return { error: `Specific power must be from ${L.specificPowerMin} to ${fmt.count(L.specificPowerMax)} W/kg.`, field: 'core' };
  }
  // The target is optional: only validate it while When is on.
  if (controls.showTarget.checked && (!Number.isFinite(target) || target <= 0)) {
    return { error: 'Target cost must be greater than 0.', field: 'when' };
  }
  if (controls.showMc.checked && !between(sdPoints, 0, L.sdMaxPoints)) {
    return { error: `Learning-rate uncertainty must be between 0 and ${L.sdMaxPoints} percentage points.`, field: 'sure' };
  }
  // The calendar axis is always on, so the production inputs always need to be valid.
  if (!Number.isInteger(startYear) || !between(startYear, L.startYearMin, L.startYearMax)) {
    return { error: `Start year must be a whole number from ${L.startYearMin} to ${L.startYearMax}.`, field: 'when' };
  }
  if (!between(first, L.firstMin, L.firstMax)) {
    return { error: `First-year production must be from ${L.firstMin} to ${fmt.count(L.firstMax)} MW.`, field: 'when' };
  }
  if (!between(growthPercent, 0, L.growthMaxPercent)) {
    return { error: `Annual growth must be between 0% and ${L.growthMaxPercent}%.`, field: 'when' };
  }
  const scenario = controls.scenario.value in SCENARIO_LABELS ? controls.scenario.value : 'custom';
  return {
    model: { c0, q0, lr: lrPercent / 100 },
    qMax: rangeEnd(q0, doublings),
    doublings, wpk, target, sd: sdPoints / 100, startYear, scenario,
    cadence: { first, growth: growthPercent / 100 },
  };
}

function update() {
  const targetOn = controls.showTarget.checked;
  const mcOn = controls.showMc.checked;
  lrLabel.textContent = mcOn ? LR_LABEL_MC : LR_LABEL;
  controls.lrNumber.setAttribute('aria-label', mcOn ? LR_LABEL_MC : LR_LABEL);

  const inputs = readInputs();
  if (inputs.error) {
    // Keep the last valid chart on screen, dimmed so it reads as out of date.
    message.textContent = inputs.error;
    chartPanel.classList.add('stale');
    layout.classList.add('stale');
    setCardStates(inputs.field);
    return;
  }
  layout.classList.remove('stale');
  setCardStates(null);
  message.textContent = '';
  chartPanel.classList.remove('stale');

  const { model, qMax, doublings, wpk, target: targetValue, sd, startYear, scenario, cadence } = inputs;
  const qs = sampleQs(model.q0, qMax);
  const series = qs.map((q) => ({ q, cost: costAt(q, model) }));
  const scenarioLabel = SCENARIO_LABELS[scenario];
  controls.doublingsValue.textContent = fmt.q(qMax);

  let result = null;
  let target = null;
  if (targetOn) {
    result = solveTarget(model, targetValue, LIMITS.targetLimit);
    target = { cost: targetValue, q: result.q, label: fmt.cost(targetValue), qLabel: result.q === null ? '' : fmt.q(result.q) };
  }
  let mc = null;
  if (mcOn) {
    mc = simulateUncertainty({ ...model, mean: model.lr, sd, qs, qMax, target: targetOn ? targetValue : null });
  }
  // In uncertainty mode the median replaces the single-learning-rate curve as the line.
  renderChart(chart, mc ? mc.bands.p50 : series, {
    logScale: controls.scaleLog.getAttribute('aria-pressed') === 'true',
    target,
    bands: mc?.bands,
    calendar: { label: labels.xCalendar(scenarioLabel), ticks: yearTicks(qMax, cadence, model.q0, startYear) },
    maxHeight: chartRoom(),
    doublings: Array.from({ length: doublings + 1 }, (_, k) => model.q0 * 2 ** k),
    axes: {
      x: labels.x,
      y: labels.y,
      y2: labels.y2(wpk),
      formatX: (q) => fmt.q(q),
      formatY: (c) => fmt.cost(c).replace('/W', ''),
      formatY2: (v) => fmt.perKg(v).replace('/kg', ''),
      toY2: (c) => perKg(c, wpk),
    },
  });

  const finalCost = series[series.length - 1].cost;
  $('chart-units').textContent = labels.chartTitle(wpk);
  readouts.progressRatio.textContent = fmt.percent(1 - model.lr);
  readouts.exponent.textContent = exponent(model.lr).toFixed(4);
  readouts.finalLabel.textContent = `Cost at ${fmt.q(qMax)}`;
  readouts.finalCost.textContent = fmt.cost(finalCost);
  readouts.reduction.textContent = fmt.percent(1 - finalCost / model.c0);
  readouts.headlineLabel.textContent = `Modeled cost at ${fmt.q(qMax)} · ${fmt.perKg(perKg(finalCost, wpk))}`;
  readouts.headline.textContent = fmt.cost(finalCost);
  $('target-note').hidden = !targetOn || mcOn;
  $('more-inputs-summary').textContent = `${fmt.cost(model.c0)} · ${fmt.q(qMax)}`;
  $('milestone-strip').textContent = milestoneStrip({ model, qMax, finalCost, target: targetOn ? targetValue : DEFAULTS.target });

  // Production scenario wording.
  $('cadence-summary').textContent = cadenceSummary(scenario, startYear);
  $('first-year').textContent = String(startYear);
  $('first-year-text').textContent = `First production year: ≈${fmt.count(satellites(cadence.first))} satellite-equivalents (${fmt.q(cadence.first)}). SpaceX: thousands of AI satellites from as soon as late 2027.`;
  $('growth-year').textContent = `${startYear + 1}+`;
  $('growth-text').textContent = `+${fmt.count(cadence.growth * 100)}% a year, our illustrative growth, uncapped`;
  $('calendar-mc-note').hidden = !mcOn;

  let chartLabel = CHART_LABEL;
  if (targetOn) {
    const rows = showMilestones({ model, cadence, startYear, qMax, target: targetValue });
    const targetRow = rows.find((row) => row.isTarget) ?? null;
    chartLabel += showTarget(result, { model, targetValue, wpk, qMax, date: targetRow?.date ?? null });
    fillCard(cards.when.card, whenCard({ result, target: targetValue, date: targetRow?.date ?? null }));
  }
  if (mcOn) {
    showUncertainty(mc, { model, sd, targetValue, qMax, targetOn });
    fillCard(cards.sure.card, sureCard({ whenOn: targetOn, probability: mc.probability, target: targetValue, c0: model.c0, qMax }));
    chartLabel += ' Median with 25th–75th and 5th–95th percentile bands.';
  }
  chart.setAttribute('aria-label', `${chartLabel} Calendar-year axis along the top (${scenarioLabel} production, from ${startYear}).`);
}

// Sets a readout to a value with an optional muted status line under it.
function setReadout(dd, value, status = '') {
  dd.replaceChildren(value);
  if (status) {
    const span = document.createElement('span');
    span.className = 'status';
    span.textContent = status;
    dd.append(span);
  }
}

// Fills the When readouts; returns a sentence for the chart's accessible label.
function showTarget(result, { model, targetValue, wpk, qMax, date }) {
  const t = fmt.cost(targetValue);
  setReadout(readouts.target, t, fmt.perKg(perKg(targetValue, wpk)));
  const limit = fmt.q(LIMITS.targetLimit);
  if (result.status === 'reached' || result.status === 'start') {
    const beyond = result.q > qMax;
    const atStart = result.status === 'start';
    setReadout(readouts.targetQ, fmt.q(result.q), atStart ? 'Met at the starting point' : beyond ? 'Beyond displayed range' : '');
    setReadout(readouts.targetDate, date ?? '—');
    setReadout(readouts.targetAdditional, atStart ? 'None' : fmt.q(result.q - model.q0));
    setReadout(readouts.subsidy, fmt.money(costAboveTarget(model, targetValue, result.q)), atStart ? 'Target met at the start' : '');
    return ` Dashed target line at ${t}, first met at ${fmt.q(result.q)}${beyond ? ', beyond the displayed range' : ''}.`;
  }
  if (result.status === 'unreachable') {
    setReadout(readouts.targetQ, 'Unreachable', 'At a 0% learning rate, cost never falls');
    setReadout(readouts.targetDate, '—');
    setReadout(readouts.targetAdditional, '—');
    setReadout(readouts.subsidy, '—', 'Not defined: target never reached');
    return ` Dashed target line at ${t}, unreachable at a 0% learning rate.`;
  }
  setReadout(readouts.targetQ, 'Not reached', `Not within ${limit}`);
  setReadout(readouts.targetDate, '—');
  setReadout(readouts.targetAdditional, `> ${limit}`);
  setReadout(readouts.subsidy, '—', `Not calculated past ${limit}`);
  return ` Dashed target line at ${t}, not reached within ${limit}.`;
}

function showUncertainty(mc, { model, sd, targetValue, qMax, targetOn }) {
  const points = (sd * 100).toFixed(1);
  const low = model.lr - sd;
  const high = model.lr + sd;
  let hint = `Expected learning rate ${fmt.percent(model.lr)}. Approximate 1σ range: `;
  hint += `${fmt.percent(Math.max(low, 0))}–${fmt.percent(high)} (±${points} percentage points).`;
  if (low < 0) hint += ' Draws below 0% are redrawn.';
  controls.sdHint.textContent = hint;

  readouts.mcProbLabel.textContent = `Probability of reaching the target by ${fmt.q(qMax)}`;
  if (!targetOn) {
    setReadout(readouts.mcProb, '—', 'Turn on When? to see this');
  } else if (targetValue >= model.c0) {
    setReadout(readouts.mcProb, '100%', 'Target met at the starting point');
  } else {
    setReadout(readouts.mcProb, fmt.probability(mc.probability), `Within the displayed ${fmt.q(qMax)}, under the assumed model`);
  }
}

// Fills the milestone table. Returns the rows.
function showMilestones({ model, cadence, startYear, qMax, target }) {
  const rows = milestoneRows({ model, cadence, startYear, qMax, ladder: LADDER, target });
  $('calendar-rows').replaceChildren(...rows.map((row) => {
    const tr = document.createElement('tr');
    if (row.isTarget) tr.className = 'calendar-target';
    const value = document.createElement('th');
    value.scope = 'row';
    value.textContent = row.isTarget ? `Target (${fmt.cost(row.value)})` : fmt.cost(row.value);
    const q = document.createElement('td');
    const date = document.createElement('td');
    if (row.q !== null) {
      q.textContent = fmt.q(row.q);
      setReadout(date, row.date, row.status === 'start' ? 'met at the start' : row.beyondRange ? 'beyond displayed range' : '');
    } else {
      q.textContent = '—';
      const why = row.status === 'unreachable' ? 'At a 0% learning rate, cost never falls' : `Not within ${fmt.q(LIMITS.targetLimit)}`;
      setReadout(date, 'not reached', why);
    }
    tr.append(value, q, date);
    return tr;
  }));
  return rows;
}

// Writes a card's result text: label, large value, and a muted line.
function fillCard(card, { label, value, sub }) {
  card.querySelector('.card-k').textContent = label;
  card.querySelector('.card-v').textContent = value;
  card.querySelector('.card-sub').textContent = sub;
}

// Each card is "add" while its analysis is off, "active" when on, and "error" when on with an invalid input.
function setCardStates(errorField) {
  for (const [name, { card, toggle }] of Object.entries(cards)) {
    card.dataset.state = cardState({ active: toggle.checked, error: errorField === name });
    // A card turned on while another input is invalid has no result yet: show a placeholder.
    if (errorField && toggle.checked && !card.querySelector('.card-v').textContent) {
      fillCard(card, { label: name === 'when' ? 'When' : 'How sure', value: '—', sub: 'waiting for valid inputs' });
    }
  }
}

// Shows one editor (or none) and keeps each card's aria-expanded in step.
function setOpen(name) {
  ui.open = name;
  for (const [key, { card, editor }] of Object.entries(cards)) {
    editor.hidden = key !== name;
    card.setAttribute('aria-expanded', String(key === name));
  }
}

function setScale(log) {
  controls.scaleLinear.setAttribute('aria-pressed', String(!log));
  controls.scaleLog.setAttribute('aria-pressed', String(log));
}

function setCoreCollapsed(collapsed) {
  core.dataset.collapsed = String(collapsed);
  controls.moreInputsToggle.setAttribute('aria-expanded', String(!collapsed));
}

function setCadenceInputsOpen(open) {
  cadenceInputs.hidden = !open;
  controls.cadenceChange.setAttribute('aria-expanded', String(open));
}

// Fills both production numbers from a preset.
function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  controls.firstYear.value = String(preset.first);
  controls.growth.value = String(Math.round(preset.growth * 1000) / 10);
}

function setDefaults() {
  const lrPercent = (DEFAULTS.lr * 100).toFixed(1);
  controls.lrRange.value = lrPercent;
  controls.lrNumber.value = lrPercent;
  controls.cost.value = String(DEFAULTS.c0);
  controls.doublings.value = String(DEFAULTS.doublings);
  controls.q0.value = String(DEFAULTS.q0);
  controls.specificPower.value = String(DEFAULTS.specificPower);
  controls.target.value = String(DEFAULTS.target);
  setScale(true);
  controls.showTarget.checked = false;
  controls.sd.value = (DEFAULTS.sd * 100).toFixed(1);
  controls.showMc.checked = false;
  controls.startYear.value = String(DEFAULTS.startYear);
  controls.scenario.value = DEFAULTS.scenario;
  applyPreset(DEFAULTS.scenario);
  $('mc-runs').textContent = fmt.count(MC_DEFAULTS.count);
  setOpen(null);
  setCoreCollapsed(true);
  setCadenceInputsOpen(false);
  for (const details of DISCLOSURES) details.open = false;
}

// Keep the learning-rate slider and number box in sync.
controls.lrRange.addEventListener('input', () => {
  controls.lrNumber.value = controls.lrRange.value;
  update();
});
controls.lrNumber.addEventListener('input', () => {
  const value = controls.lrNumber.valueAsNumber;
  if (between(value, 0, LIMITS.lrMaxPercent)) controls.lrRange.value = String(value);
  update();
});
for (const input of [controls.cost, controls.doublings, controls.q0, controls.specificPower, controls.target, controls.sd, controls.startYear]) {
  input.addEventListener('input', update);
}
controls.scaleLinear.addEventListener('click', () => { setScale(false); update(); });
controls.scaleLog.addEventListener('click', () => { setScale(true); update(); });
controls.moreInputsToggle.addEventListener('click', () => setCoreCollapsed(core.dataset.collapsed !== 'true'));
controls.cadenceChange.addEventListener('click', () => setCadenceInputsOpen(cadenceInputs.hidden));
// Mobile "Go deeper" row: scroll to the cards and put focus there, without turning anything on.
$('go-deeper-link').addEventListener('click', (event) => {
  event.preventDefault();
  const heading = $('deeper-heading');
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heading.closest('.deeper').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  heading.focus({ preventScroll: true });
});
for (const [name, { card, heading, toggle }] of Object.entries(cards)) {
  card.addEventListener('click', () => {
    if (!toggle.checked) {
      // An add card turns its analysis on, opens its editor, and moves focus there.
      toggle.checked = true;
      setOpen(name);
      update();
      heading.focus();
      return;
    }
    setOpen(toggleOpen(ui.open, name));
  });
  toggle.addEventListener('change', () => {
    if (!toggle.checked && ui.open === name) {
      setOpen(null);
      card.focus();
    }
    update();
  });
}
controls.scenario.addEventListener('change', () => {
  applyPreset(controls.scenario.value);
  update();
});
// Editing either production number makes it a Custom scenario, starting from the values shown.
for (const input of [controls.firstYear, controls.growth]) {
  input.addEventListener('input', () => {
    controls.scenario.value = 'custom';
    update();
  });
}
controls.reset.addEventListener('click', () => {
  setDefaults();
  update();
  // Reset collapses the inputs that hold this button on narrow layouts; keep focus on a visible control.
  if (controls.moreInputsToggle.checkVisibility()) controls.moreInputsToggle.focus();
});

// On the fixed-height desktop workspace the chart may grow into the centre panel's unused
// height: the room is the chart's current height plus whatever the panel has left over.
// Elsewhere (mobile, short windows) the page scrolls and the chart keeps its default height.
const desktopWorkspace = window.matchMedia('(min-width: 61rem) and (min-height: 700px)');
function chartRoom() {
  if (!desktopWorkspace.matches) return null;
  const style = getComputedStyle(chartPanel);
  const inner = chartPanel.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const kids = [...chartPanel.children].filter((child) => child.checkVisibility());
  const used = kids.at(-1).getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top;
  return chart.getBoundingClientRect().height + inner - used - 2;
}

// The chart sizes itself to its container, so redraw whenever the container's width
// changes (window resize, scrollbar appearing, layout reflow), at most once per frame.
let lastPanelWidth = 0;
let pendingFrame = 0;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (width === lastPanelWidth) return;
  lastPanelWidth = width;
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(update);
}).observe(chartPanel);
// The room above depends on the window height, the chart help and (SSL) the web fonts.
const scheduleUpdate = () => { cancelAnimationFrame(pendingFrame); pendingFrame = requestAnimationFrame(update); };
window.addEventListener('resize', scheduleUpdate);
$('chart-help').addEventListener('toggle', scheduleUpdate);
document.fonts?.ready.then(scheduleUpdate);

setDefaults();
update();
