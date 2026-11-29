# Space PV Learning Curve Simulator v1 — Design

Status: approved for implementation 2026-11-29 (model, scenarios, UX, Standalone/SSL themes) · New public repo `emhoffert/space-pv-learning-curve` · Reference app: Launch Learning Curve Simulator v1.5.2 (`emhoffert/launch-learning-curve`, tag `v1.5.2`, commit `8090cc7`) · Mockups: `docs/mockups/` (see §12)

## 1. Intent

A public, browser-only Wright's Law simulator for **recurring Space-PV manufacturing cost ($/W)** as cumulative Space-PV production grows. It is the second member of a family of learning simulators (Launch → Space PV → later Laser) and starts a shared architecture without extracting one prematurely. It must look and behave like the Launch simulator (the canonical Standalone design system) and also run, unchanged, under a Stanford Sustainable Solutions Lab (SSL) theme.

## 2. Goals, non-goals, anti-goals

- **Goals**
  - One learning curve, Log–log by default, with four axes: cumulative production (bottom), modeled calendar year (top), $/W (left), derived $/kg (right).
  - The Launch progressive-disclosure UX: core controls, a headline result, and "Go deeper" add cards for **When?** and **How sure?**.
  - Production scenarios (Conservative, Base, Aggressive, Custom) that move only the calendar axis and dates.
  - Two themes from one HTML file and one set of scripts: Standalone (identical components to Launch) and Stanford SSL (a skin plus an institutional shell).
  - Live on GitHub Pages, fully usable on desktop and mobile; released as `v1.0.0`.
- **Non-goals (v1)**
  - A second learning curve. Specific power is not learned.
  - Separate cell, array and structure costs, degradation, end-of-life or launch-cost coupling.
  - Any change to the Launch simulator.
  - Extracting a shared package.
  - SSL dark mode.
  - Real Stanford or lab logos.
- **Anti-goals (a failure even if it works)**
  - Standalone components that differ visibly from Launch's.
  - A theme that changes behavior, layout breakpoints or computed numbers.
  - Scenarios that change the cost curve.
  - Presenting scenario assumptions as measured facts.
  - Calibrating production to terrestrial PV manufacturing ambitions (for example, 100 GW a year).
  - An SSL page that could pass for an official Stanford page.
  - Horizontal scroll or overlapping chart labels at any supported width.

## 3. Approaches considered

1. **Clone the Launch repo and relabel.** Fastest, but it carries over launch-only math (integer launches, payload division, launch-1 start, a discrete subsidy). It also hard-codes text into the chart, which would block Laser later. Rejected.
2. **Extract a shared package now, used by Launch and PV.** The cleanest end state, but it means touching the frozen Launch app and designing an interface from a single example. Rejected: premature.
3. **Copy and adapt, with a clean seam (chosen).**
   - Copy Launch's modules into the new repo.
   - Make the cost math continuous and technology-neutral under `src/core/`, with no DOM code and no unit strings.
   - Put every PV-specific value and string in one `src/tech/pv.js` config.
   - Have the chart and cards take labels and converters as parameters.
   - Extract a shared package later, once a second app (Launch or Laser) runs unchanged on `src/core/`.

**Theming approaches.**
- *Separate SSL build or fork:* rejected, because it violates "same application".
- *Theme toggling separate DOM:* rejected, for the same reason.
- *Chosen:* CSS design tokens plus an attribute.
  - `data-theme` on `<html>` selects the theme.
  - Launch's stylesheet is copied verbatim as the Standalone base.
  - `theme-ssl.css` overrides tokens and adds the institutional shell, with every rule scoped to `:root[data-theme='ssl']`.

## 4. Model (decided)

### 4.1 Cost curve

- C(Q) = C₀ · (Q/Q₀)ᵇ, with b = log₂(1 − LR), for Q ≥ Q₀.
  - Q is cumulative Space-PV production in MW.
  - C is the recurring manufacturing cost in $/W.
- $/kg = $/W × specific power (W/kg). This is a fixed multiplier, not a second curve.
- The learning rate is valid on [0, 0.5], as in Launch. At LR = 0 the curve is flat.

### 4.2 Defaults

Each value is labelled in the UI and README exactly as described here.

| Input | Default | Status | Allowed range |
|---|---|---|---|
| Expected learning rate | 20% | Scenario assumption. Below ITRPV's 26% long-run rate for terrestrial modules; no published space-PV learning rate exists. | 0–50%, step 0.1 |
| Starting recurring cost C₀ | $7/W | **Editable scenario assumption, not a verified industry cost.** The DOE 2026 workshop reported space-grade silicon panels at about $7/W, unsourced. | > 0 |
| Starting cumulative production Q₀ | 200 MW | **Editable effective-experience proxy, not a measured global total.** About 100 MW is installed in orbit (DOE 2026); cumulative production is higher. | 10–10,000 MW |
| Specific power | 250 W/kg | Engineering assumption at module/blanket level (cells, cover glass, interconnects, substrate; excludes structure, deployment and power management). Not learned. | 50–1,000 W/kg, in Model details |
| Learning-rate uncertainty | ±5 pp (1σ) | Scenario assumption. | 0–20 pp |
| Target | $1/W (= $250/kg) | Scenario assumption. | > 0 |
| Production shown | Q₀ × 2¹⁰ = 204.8 GW (ten doublings) | | Q₀ × 2ᵏ, k = 3…14, step 1 |
| Milestone ladder | $5, $3, $2, $1 per W, plus the target | | fixed |

### 4.3 When? (target)

- **Closed form:** Q* = Q₀ · (T/C₀)^(1/b). There is no integer search.
- **Statuses:**
  - `reached at start`: T ≥ C₀, so Q* = Q₀.
  - `unreachable`: LR = 0 and T < C₀.
  - `beyond limit`: Q* is not finite or Q* > 10⁹ MW.
  - `reached`: every other case.
- **Readouts:**
  - Target first achieved (Q*).
  - Modeled date.
  - Under More analysis:
    - additional production, Q* − Q₀;
    - modeled cost above target, S = ∫ from Q₀ to Q* of (C − T) dQ × 10⁶ $, shown in $B or $M.
      - For b ≠ −1: S = C₀Q₀/(b+1)·[(Q*/Q₀)^(b+1) − 1] − T·(Q* − Q₀).
      - For b = −1: C₀Q₀·ln(Q*/Q₀) − T·(Q* − Q₀).
      - The note says it is not an estimate of an optimal subsidy.

### 4.4 Production scenarios (calendar only)

- **Cumulative production:** Q(t) = Q₀ + R·((1+g)ᵗ − 1)/g, with Q₀ at 1 January of the start year (default 2027).
  - The inverse is t(Q) = ln(1 + (Q − Q₀)·g/R)/ln(1+g).
  - For g = 0: Q(t) = Q₀ + R·t.
- **Satellite equivalent:** about 210 kW of Space PV per AI1-equivalent satellite.
  - The FCC grant (DA 26-1273, 25 Nov 2026) authorizes SpaceX's Starmind orbital data-center constellation of 1,000,000 satellites. At about 210 kW each: 100k satellites ≈ 21 GW, 500k ≈ 105 GW, 1M ≈ 210 GW.
  - **Grant deployment milestones (condition 10):**
    - 1 satellite by 25 Nov 2033;
    - 10% (100k ≈ 21 GW) by 25 Nov 2035;
    - 50% (500k ≈ 105 GW) by 25 Nov 2038;
    - 100% (1M ≈ 210 GW) by 25 Nov 2040.
  - SpaceX's public statements put early production in the thousands of satellites, ramping substantially afterwards.
- **Presets:**

| Scenario | 2027 production | Growth | Cumulative end-2030 | end-2035 | 100 GW | ≈200 GW |
|---|---|---|---|---|---|---|
| Conservative | 1,000 sats = 210 MW | +30%/yr | 1.5 GW | 6.9 GW | late 2045 | mid 2048 |
| Base (default) | 2,500 sats = 525 MW | +45%/yr | 4.2 GW | 32 GW | early 2039 | late 2040 |
| Aggressive | 5,000 sats = 1,050 MW | +55%/yr | 9.3 GW | 97 GW | early 2036 | mid 2037 |

  **Base closely tracks the FCC grant's deployment milestones.** At the milestone dates it reaches:

  | Milestone date | FCC requirement | Base cumulative |
  |---|---|---|
  | Nov 2035 | 10% (≈21 GW) | 30.9 GW |
  | Nov 2038 | 50% (≈105 GW) | 96.1 GW |
  | Nov 2040 | 100% (≈210 GW) | 203.2 GW |

  - **Aggressive** (+55%/yr, set 2026-11-29) beats the milestones by about 2.5–3 years: 93 GW by Nov 2035, 105 GW in early 2036 and 210 GW in late 2037.
  - **Conservative** falls well short of them: 6.7 / 15.4 / 26.3 GW at the three dates.
  - Model details and About describe the scenarios this way. (Corrected 2026-11-29: an earlier draft said Aggressive followed the milestone pace, based on assumed 6- and 9-year rules rather than the grant's actual dates.)

- **2027 label (decided 2026-11-29):** the scenarios keep their 2027 values. The UI and README describe 2027 as "the first production year (SpaceX: thousands of AI satellites from as soon as late 2027)", noting that 2027 runs ahead of SpaceX's stated start and of today's roughly 20–40 MW a year of space-PV production.
- **Custom:** first-year production 1–100,000 MW and growth 0–100%. Start year 2027–2040, as in Launch.
- **Growth is uncapped**, as in Launch. Model details says that at ≈200 GW the scenarios imply roughly 250k (Conservative), 310k (Base) and 400k (Aggressive) satellite-equivalents a year.
- **Dates** use Launch's labels: early, mid or late YYYY by thirds of the year, and "after 2100".

### 4.5 How sure?

- **Same method as Launch:**
  - 10,000 learning rates drawn from a normal distribution, truncated to [0, 1) and redrawn (never clamped), with a fixed seed.
  - Pointwise percentile curves come from learning-rate ranks: p5/p95 and p25/p75 bands, with the median as the curve.
  - The probability is P(C(Q_max) ≤ T).
- **Bands** are evaluated at the curve's sample points: about 200 log-spaced points over [Q₀, Q_max], always including every Q₀·2ᵏ.

### 4.6 Pinned default results (regression tests)

| Result | Value |
|---|---|
| Start | $7/W = $1,750/kg at 200 MW |
| Cost at 204.8 GW | $0.7516/W → "$0.752/W" (Launch precision rule; mockups showed "$0.75/W"), $187.90/kg → "$188/kg"; 89.3% lower |
| $1/W reached | Q* = 84,361.5 MW → "84.4 GW"; additional 84.2 GW |
| Modeled date of $1/W | Base: mid 2038 · Conservative: early 2045 · Aggressive: late 2035 |
| Milestones (Base) | $5 at 568.8 MW (late 2027) · $3 at 2,780.2 MW (early 2030) · $2 at 9,796.2 MW (late 2032) · $1 at 84,361.5 MW (mid 2038) |
| Cost above target | ≈ $38,187.6M → "$38.2B" |
| Chance of $1/W by 204.8 GW | ≈ 0.679 analytically. Pin the exact seeded simulation value, expected to display as "68%". |

## 5. Interface (decided)

### 5.1 Structure and components

These are **Launch v1.5.2's markup, class names, component styling, breakpoints and behavior**, with PV wording. Any visual difference from Launch in the Standalone theme is a bug.

- **Header:** title; "About the model (Wright's Law)" disclosure with the formula and the recurring-cost scope. The About text also says:
  - $7/W and 200 MW are editable assumptions;
  - 250 W/kg is a module/blanket engineering assumption;
  - the scenario basis (about 210 kW per satellite, FCC scale);
  - the sources.
- **Chart panel:**
  - Title: "Modeled recurring PV cost · $/W left · $/kg right (250 W/kg)". The 250 updates if specific power changes.
  - Linear / Log–log control, Log–log pressed by default.
  - Chart, headline and strip.
  - The mobile-only "Go deeper ↓" row.
  - "How to read this chart" disclosure and the status message.
- **Core: "How does cost fall?"**
  - Expected learning rate (slider plus number).
  - "Starting cost, production shown, reset" row, with summary "$7/W · 205 GW". Behind it:
    - Starting recurring cost C₀ ($/W).
    - Cumulative production shown (slider in doublings, label "205 GW").
    - Model details: Q₀ input, specific power input, progress ratio, exponent b, cost at the range end, reduction from start, and the scenario and boundary notes.
    - Reset to defaults.
- **Go deeper:** + When? and + How sure? add cards, with Launch's states (add, active, error, expanded) and one editor open at a time.
  - **When editor:**
    - On switch and target ($/W) field.
    - Readouts: target cost ($/W, with $/kg as the status line), target first achieved (GW or MW), modeled date.
    - Milestone table: $/W | Cumulative | Modeled date, with the target row highlighted and "beyond displayed range" status where it applies.
    - Production row, e.g. "Base production · from 2027", with Change, which opens: start year, scenario, first-year production (MW), annual growth (%).
    - Assumptions lines: "2027: ≈2,500 satellite-equivalents (525 MW)"; "2028+: +45% a year, our illustrative growth, uncapped".
    - "Modeled dates, not forecasts."
    - Details, then More analysis.
  - **How sure editor:** On switch, uncertainty field with hint, legend, probability readout, Details (methodology note adapted from Launch).
- **Change from the mockups:** the calendar-year axis and dates are always on. So Launch's "Calendar dates" checkbox is **removed**, and the production row and date column always show.
- **Formatting:**
  - $/W follows Launch's `format.js` rule: up to 2 decimals at or above $1 ("$7/W", "$1/W"), 3 significant figures below $1 ("$0.752/W").
  - $/kg is whole dollars at or above $100 ("$188/kg", "$1,750/kg"), otherwise Launch's rule.
  - Cumulative production is "569 MW" below 1 GW and "2.78 GW" at or above it (3 significant figures).
  - Satellites are counted as about Q ÷ 0.21 per MW.

### 5.2 Chart

- **Same as Launch:**
  - SVG geometry, margins, narrow breakpoint (520 px) and calendar top margin.
  - Desktop fill-height rule (chartRoom plus the 3:4 cap).
  - Mobile height rule.
  - SVG classes: grid, axis-line, tick-label, axis-title, curve, doubling, mc-bands with band-outer and band-inner, target-gap, target-line, target-guide, target-marker, target-label.
- **Axes:**
  - Bottom: "Cumulative Space-PV production", log over [Q₀, Q_max] with MW/GW tick labels. On narrow screens only powers of ten are labelled. Linear mode uses [0, Q_max].
  - Top: "Modeled calendar year (<Scenario>)", thinned as in Launch, starting with the start year.
  - Left: "Recurring cost ($/W)".
  - Right: "Cost per kg ($/kg, <W/kg> W/kg)".
- **Dots** mark doublings at Q₀·2ᵏ.
- **Label placement measures text** (`getComputedTextLength` or `getBBox`) instead of Launch's 7 px-per-character estimate, so the wider SSL font cannot cause overlaps.
- **Target labels:** "Target $1/W" on the left below the line; the Q* label next to the guide.

### 5.3 Responsive behavior

Launch's, unchanged:
- one column below 61rem;
- chart plus rail from 61rem;
- three columns (272 | chart | 344) from 77.5rem;
- a fixed-height workspace when the window is at least 700 px tall, with panels scrolling internally (the analysis rail included);
- 44 px touch targets on mobile;
- no horizontal scroll.

## 6. Themes (decided)

- **Mechanism:**
  - `<meta name="app-theme" content="standalone">` sets the deployment's theme, and `?theme=ssl|standalone` overrides it.
  - A tiny inline script in `<head>` sets `document.documentElement.dataset.theme` before first paint.
  - A dev-only "Standalone | Stanford SSL" switch shows with `?dev=1` or on localhost.
- **Standalone:** Launch's stylesheet, with Launch's tokens and automatic dark mode.
- **Stanford SSL** (`theme-ssl.css`, every rule under `:root[data-theme='ssl']`): approved 2026-11-29 per `docs/mockups/themes-*.png`.
  - **Cardinal #8C1515** for the institutional shell only:
    - a 3 px top rule;
    - the current navigation item;
    - links and disclosures;
    - sliders and checkboxes;
    - the pressed scale button;
    - "+ When?" and "+ How sure?" labels and "Go deeper";
    - the eyebrow;
    - the headline's left rule.
  - **Analytical colours stay Launch's:** blue #2F6FDF for the curve, dots and uncertainty fan (and How sure); teal #0F766E for everything target-related (and When).
  - **Surfaces:** the chart, cards and editors stay white. The page and shell are paper #F8F8E8, and the side rails a lighter paper #FBFBF2.
  - **Type:** Source Serif 4 for the title, headline value, chart title, card values, editor headings and readout values; Inter for everything else. Both come from Google Fonts and are loaded only in the SSL theme.
  - **Shape:** 3–4 px corners and 1px hairlines.
  - **Shell:** institutional header (dashed "LAB MARK" placeholder, "Sustainable Solutions Lab", placeholder navigation) and footer ("Prototype prepared for the Sustainable Solutions Lab · not an official Stanford page").
  - No Stanford logos, seal or wordmark.
  - Light only in v1.
- **Unchanged in SSL:** component dimensions, the progressive-disclosure structure, breakpoints, columns, card arrangement and behavior. The only extra elements are the shell.

## 7. Architecture and repo

```
index.html                  one page; shell elements hidden unless SSL
styles.css                  Launch v1.5.2 stylesheet, verbatim (Standalone base)
theme-ssl.css               SSL tokens + shell, scoped to :root[data-theme='ssl']
.nojekyll
src/core/learning.js        cost(Q), exponent, solveTarget, costAboveTarget, sampleCurve (no DOM, no units)
src/core/cadence.js         Q(t), t(Q), yearTicks, modeledDateLabel, scenario presets as data
src/core/montecarlo.js      seeded RNG, truncated normal, rank quantiles, simulate (from Launch)
src/core/scale.js           from Launch, verbatim
src/tech/pv.js              defaults, limits, units, labels, formatters, converters, presets, ladder, notes
src/ui/chart.js             Launch chart, parameterised by {xDomain, toSecondary, labels, formatters}
src/ui/cards.js             card text and state helpers
src/main.js                 wiring (from Launch main.js)
tests/*.test.js             node --test, zero dependencies
tools/browser-check.mjs     committed headless-Chrome (CDP) checks, zero dependencies
README.md                   model, assumptions with evidence vs assumption labels, sources, run/test/deploy
```

## 8. Testing

- **Unit tests:** core math, PV config and formatters, plus a regression file pinning §4.6.
- **`tools/browser-check.mjs`:**
  - Sizes: 1728×1000, 1440×900, 1366×768, 390×844 and 375×812.
  - Both themes.
  - States: default, When only, How sure only, both, Linear and Log–log.
  - Checks:
    - no console errors;
    - no horizontal scroll;
    - no overlapping chart labels;
    - the chart fills the desktop panel;
    - cards side by side;
    - mobile touch targets ≥ 44 px;
    - one editor open at a time;
    - the Go deeper row scrolls to the cards;
    - SSL shell visible only in SSL;
    - Standalone computed styles of key components equal Launch's values.

## 9. Deployment and release

- New public repo `emhoffert/space-pv-learning-curve`, deployed to GitHub Pages (legacy, from `main`, root) at `https://emhoffert.github.io/space-pv-learning-curve/`.
- "Automatically delete head branches" turned on.
- Flow: feature branch → tests → browser checks → code review → pull request → merge → Pages build verified → annotated tag `v1.0.0` ("Version 1.0.0 - Space PV Learning Curve Simulator").
- The user confirms the steps that publish: creating the public repo, merging and tagging.
- The SSL theme is reachable at `…/?theme=ssl`. A future deployment can fix it by changing the meta value.

## 10. Left to the builder

- Internal function names.
- How log-spaced samples are chosen, beyond the rule in §4.5.
- Exact README wording, within the labels above.
- Copy for validation error messages, in the style of Launch's.

**Calls made after the builder check (the author's calls, open to correction):**

- **Launch-parity check uses a committed snapshot.**
  - A one-time capture step records the computed styles of the key Standalone components from Launch v1.5.2 into `tests/fixtures/launch-v1.5.2-styles.json`.
  - Components: body, `h1`, `.section-title`, `label`, `input[type=number]`, `button`, `.seg button`, `.headline`, `.headline-value`, `.milestone-strip`, `.acard` in each state, `.card-v`, `.editor`, `.readouts dd`, `.calendar-table` cells, `.disclosure > summary`, `.go-deeper-link`, and the chart classes.
  - Properties: font family, size and weight; colours; border width, style, colour and radius; padding; and the grid columns of `main`.
  - `tools/browser-check.mjs` compares against that file, so it needs neither the Launch checkout nor the network.
- **Measured label placement applies in both themes.** "No visible difference from Launch" covers components and styling. It does not cover exact chart-label positions, which may differ by a few pixels where measured text width differs from Launch's 7 px-per-character estimate. There is one placement path, with no theme-dependent branch.

## 13. Sources

Gathered during the modeling research. The builder verifies each link resolves before release, and cites them in About and the README with evidence and assumption labelled as in §4.2.

- **DOE, 2026 IESO Space Photovoltaics Workshop summary (June 2026).** Used for the cost levels, the about $7/W silicon panel figure, about 100 MW in orbit and the specific-power benchmarks: https://www.energy.gov/documents/2026-ieso-space-photovoltaics-workshop
- **ITRPV 17th edition (2026)**, reported by PV-Tech. Used for the 26.0% terrestrial module learning rate: https://www.pv-tech.org/itrpv-2026-solar-industry-maintains-historic-learning-curve-despite-market-turbulence/
- **PV-Tech, "From megawatts to gigawatts: how space is pulling silicon PV off the ground."** Used for space-PV volumes and silicon costs: https://www.pv-tech.org/from-megawatts-to-gigawatts-how-space-is-pulling-silicon-pv-off-the-ground/
- **pv magazine, "The race for space solar" (2026-09-12)**: https://www.pv-magazine.com/2026/09/12/the-race-for-space-solar/
- **ESA technology market assessment, solar generators and cells demand**: https://space-economy.esa.int/article/336/esa-technology-market-assessments-understanding-the-foreseen-demand-for-solar-generators-and-solar-cells
- **NREL, III-V cost analysis**: https://www.nrel.gov/docs/fy19osti/72103.pdf
- **NREL, III-V cost-reduction pathway**: https://nrel.gov/docs/fy24osti/88067.pdf
- **University of Surrey and Acta Astronautica review of space solar cell costs**: https://www.surrey.ac.uk/news/silicon-solar-cells-could-cut-satellite-power-costs-90-cent
- **NASA ROSA specific power**: https://ntrs.nasa.gov/api/citations/20160000702/downloads/20160000702.pdf
- **Solestial blanket**: https://pv-magazine-usa.com/2023/11/07/solestial-wins-nasa-contract-to-develop-solar-blanket-wings-for-spacecraft/
- **Production scenario basis.** These citations come from the author:
  - **FCC, Space Bureau, *Space Exploration Holdings LLC, Application for Launch and Operating Authority for the SpaceX Orbital Data Center System*, Memorandum Opinion and Order and Authorization, DA 26-1273, ICFS File No. SAT-LOA-20260108-00016, released 25 Nov 2026**: https://docs.fcc.gov/public/attachments/DA-26-1273A1.pdf
    - Used for the 1,000,000-satellite Starmind constellation and the deployment milestones in condition 10.
    - The grant does **not** give power per satellite or production rates.
  - **SpaceX, "Starmind" (AI satellite) page**: https://www.spacex.com/spacexsi/starmind (read 2026-11-29; the page renders in the browser, so a citation should give the access date). It states:
    - **AI1 specifications:** solar array **210 kW**; solar power density **250 W/m²**, which is per area, not the model's 250 W/kg; compute payload up to 250 kW peak and 175 kW average; vehicle efficiency 75 kW/ton (whole vehicle); wingspan 75 m.
    - **Production:** the Gigasat Factory in Bastrop "is planned to enable rapid production and deployment of thousands of AI satellites starting as soon as late 2027."
    - **Solar technology:** arrays "derived from the technology already powering thousands of Starlink satellites", manufactured by SpaceX in Bastrop, TX.
  - **Labelling notes for About and Model details:**
    - 250 W/kg (model, blanket level) is unrelated to SpaceX's 250 W/m² (area density).
    - AI1's 75 kW/ton is a whole-vehicle figure, not array specific power.

## 11. Risks

- **Inter text is wider at the same size.** Some rail text wraps in SSL, e.g. "early 2030" in the table. Acceptable because the rail scrolls.
- **Uncapped exponential growth** gives very large late annual volumes; this is disclosed in Model details.
- **Q₀ and C₀ are proxies.** The UI labels them as editable assumptions everywhere they appear.

## 12. Mockups (in `docs/mockups/`)

- `compare-*.png`: Launch v1.5.2 beside Space PV Standalone.
- `themes-*.png`: Standalone beside Stanford SSL.
- `pv-standalone.html` + `launch-styles.css` + `theme-ssl.css`: the working mockup page. Open with `?theme=ssl&when=1&sure=1`.
