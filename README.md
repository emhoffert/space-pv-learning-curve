# Space PV Learning Curve Simulator

An interactive, browser-only page that shows how a learning rate drives down **recurring Space-PV manufacturing cost ($/W)** as cumulative Space-PV production grows. Change the inputs and the curve redraws right away.

It is the second simulator in a family built on the same interface: the [Launch Learning Curve Simulator](https://github.com/emhoffert/launch-learning-curve) came first, and a laser simulator may follow. The design and plan are in [`docs/superpowers/`](docs/superpowers/).

**Modeled costs and dates, not forecasts.**

## The model (Wright's Law)

```
b    = log₂(1 − learning rate)
C(Q) = C₀ × (Q / Q₀)ᵇ        for Q ≥ Q₀
```

- `Q` is cumulative Space-PV production in MW. The curve starts at an existing level of experience, `Q₀`, where the recurring cost is `C₀`.
- Each time cumulative production doubles, cost is multiplied by the **progress ratio** `1 − learning rate`.
- **Recurring cost** is the cost to manufacture more PV. It excludes R&D and other sunk development costs.
- One learning rate and one curve. Specific power does not learn.

## Assumptions

Each assumption is labelled **E** (public evidence) or **A** (scenario assumption). All are editable on the page.

| Input | Default | Status |
|---|---|---|
| PV cost learning rate | 20% | **A.** Below the 26% long-run learning rate for terrestrial PV modules (ITRPV 2026). No published learning rate exists for space PV. |
| Starting recurring cost, C₀ | $7/W | **A, informed by E.** An editable scenario assumption, not a verified industry cost. The DOE's 2026 space-PV workshop reported space-grade silicon panels at about $7/W; that figure was reported by participants and is unsourced. |
| Starting cumulative production, Q₀ | 200 MW | **A, informed by E.** An editable effective-experience proxy, not a measured global total. About 100 MW of PV is installed in orbit (DOE 2026), and cumulative production is higher. |
| Specific power | 250 W/kg | **A.** An engineering assumption at module/blanket level: cells, cover glass, interconnects and substrate. It excludes structure, deployment and power management. It is not SpaceX's "250 W/m²", which is an area density. |
| Learning-rate uncertainty | ±5 percentage points (1σ) | **A** |
| Target | $1/W (= $250/kg) | **A** |
| Production shown | ten doublings from Q₀, so 204.8 GW | **A** |

Cost per kg is $/W × specific power. It is a constant multiple of $/W, so the right axis lines up exactly with the left in both Linear and Log–log modes.

## Default results

| | |
|---|---|
| Start | $7/W = $1,750/kg at 200 MW |
| At 204.8 GW | **$0.752/W = $188/kg**, 89.3% lower |
| $1/W reached at | **84.4 GW** (84.2 GW more), mid 2038 under Base production |
| Milestones (Base) | $5/W at 569 MW (late 2027) · $3/W at 2.78 GW (early 2030) · $2/W at 9.8 GW (late 2032) · $1/W at 84.4 GW (mid 2038) |
| Modeled cost above target | $38.2B |
| Chance of $1/W within 204.8 GW | 68% |

`tests/regression.test.js` pins these values.

## When? — target, production and dates

Turn on **+ When?** and pick a target in $/W.

- **Target first achieved** comes from a closed form, `Q* = Q₀ × (T / C₀)^(1/b)`, and is shown in MW or GW.
- **Modeled date** is when cumulative production reaches Q\* under the selected production scenario.
- **The milestone table** lists $5, $3, $2 and $1 per W plus your target.
- **Modeled cost above target** (under More analysis) is the integral of (modeled cost − target) over production from Q₀ to Q\*:

  ```
  S ($M) = C₀Q₀/(b+1) × [(Q*/Q₀)^(b+1) − 1] − T × (Q* − Q₀)      (C₀Q₀ ln(Q*/Q₀) − T(Q* − Q₀) when b = −1)
  ```

  It is not an estimate of an economically optimal subsidy.

### Production scenarios

Scenarios set how fast cumulative production grows with calendar time. They move only the top calendar axis and the dates, never the cost curve:

```
Q(t) = Q₀ + R × ((1 + g)ᵗ − 1) / g
```

`R` is first-year production and `g` is annual growth. Production starts from Q₀ on 1 January of the start year (default 2027). Production is counted in **satellite-equivalents at ≈210 kW of Space PV each**, the AI1 satellite's solar array in SpaceX's Starmind description.

| Scenario | First-year production | Growth | 100 GW | ≈200 GW |
|---|---|---|---|---|
| Conservative | 1,000 satellites = 210 MW | +30%/yr | late 2045 | mid 2048 |
| **Base** (default) | 2,500 satellites = 525 MW | +45%/yr | early 2039 | late 2040 |
| Aggressive | 5,000 satellites = 1,050 MW | +55%/yr | early 2036 | mid 2037 |
| Custom | your values | | | |

- **The first production year** runs ahead of what SpaceX has said publicly. SpaceX says its Gigasat Factory is planned to produce thousands of AI satellites "starting as soon as late 2027". It is also well above today's roughly 20–40 MW a year of space-PV production.
- **FCC milestones.** The FCC's grant for SpaceX's 1,000,000-satellite Starmind constellation (DA 26-1273) requires 10% (≈21 GW) by Nov 2035, 50% (≈105 GW) by Nov 2038 and 100% (≈210 GW) by Nov 2040. **Base tracks those milestones closely** (31, 96 and 203 GW on those dates). Aggressive beats them by about 2.5–3 years. Conservative falls well short.
- **Growth is uncapped.** By ≈200 GW the scenarios imply roughly 250,000 (Conservative), 310,000 (Base) and 400,000 (Aggressive) satellite-equivalents a year.
- Terrestrial manufacturing ambitions, such as 100 GW a year of ground-based PV, are **not** used to calibrate Space-PV production.

## How sure? — uncertainty

Turn on **+ How sure?** to treat the learning rate as uncertain.

- 10,000 learning rates are drawn from a normal distribution centred on the expected rate, truncated to 0% ≤ LR < 100%. Draws outside that range are redrawn, never clamped. A fixed seed makes results reproducible.
- The chart shows the median curve with 25th–75th and 5th–95th percentile bands.
- With When? on, it also gives the probability that cost reaches the target within the displayed production.
- Probabilities depend on the assumed probability model; they are not forecasts. Dates always use the expected learning rate.

## Themes

The same page and scripts run under two themes:

- **Standalone** (default): the Launch simulator's design system, unchanged. `styles.css` is a byte-for-byte copy of Launch v1.5.2.
- **Stanford SSL**: `theme-ssl.css` changes only the theme's styling and adds an institutional frame. Open it with [`?theme=ssl`](https://emhoffert.github.io/space-pv-learning-curve/?theme=ssl). A deployment can make it the default by setting `<meta name="app-theme" content="ssl">` in `index.html`.
  - **Colours:** Cardinal red is used for the frame, links and selected controls. The chart keeps the analytical palette: a blue curve and bands, and a teal target.
  - **Not official:** the lab mark is a placeholder, and the page says it is not an official Stanford page.

During local development a Standalone | Stanford SSL switch appears at the bottom right. Add `?dev=0` to hide it.

## Run, test, deploy

- **Run:** `python3 -m http.server 8770`, then open http://127.0.0.1:8770/. ES modules don't load from `file://`.
- **Unit tests:** `npm test`, which uses `node --test` and has no dependencies.
- **Browser acceptance checks:** with the server running, `node tools/browser-check.mjs http://127.0.0.1:8770/`. This needs Node 24+ and Google Chrome.
  - It checks both themes at 1728×1000 and 390×844, in the default view and with When? and How sure? on.
  - Checks: console errors, horizontal overflow, chart-label collisions, NaN text and the SSL frame.
  - Screenshots go to `tools/out/`.
- **Deploy:** GitHub Pages builds from `main`. Releases are annotated tags (`vX.Y.Z`).

## Code layout

```
src/core/   technology-neutral math: learning curve, cadence and dates, uncertainty, scales
src/tech/   pv.js: every Space-PV value, label and formatter
src/ui/     chart and card text (parameterised; adapted from the Launch simulator)
src/main.js page wiring
```

## Sources

- U.S. DOE, *2026 IESO Space Photovoltaics Workshop* summary (June 2026): https://www.energy.gov/documents/2026-ieso-space-photovoltaics-workshop
- ITRPV 17th edition (2026), via PV-Tech: https://www.pv-tech.org/itrpv-2026-solar-industry-maintains-historic-learning-curve-despite-market-turbulence/
- PV-Tech, "From megawatts to gigawatts: how space is pulling silicon PV off the ground": https://www.pv-tech.org/from-megawatts-to-gigawatts-how-space-is-pulling-silicon-pv-off-the-ground/
- pv magazine, "The race for space solar" (2026-09-12): https://www.pv-magazine.com/2026/09/12/the-race-for-space-solar/
- ESA technology market assessment, solar generators and cells: https://space-economy.esa.int/article/336/esa-technology-market-assessments-understanding-the-foreseen-demand-for-solar-generators-and-solar-cells
- NREL, *A Techno-Economic Analysis and Cost Reduction Roadmap for III-V Solar Cells* (NREL/TP-6A20-72103, 2018), OSTI record: https://www.osti.gov/biblio/1484349
- NREL, "HVPE Lower Cost III-V Photovoltaics" poster (NREL/PO-5900-88067, 2023): https://nrel.gov/docs/fy24osti/88067.pdf
- University of Surrey on silicon space solar cell costs: https://www.surrey.ac.uk/news/silicon-solar-cells-could-cut-satellite-power-costs-90-cent
- NASA, ROSA specific power: https://ntrs.nasa.gov/api/citations/20160000702/downloads/20160000702.pdf
- pv magazine USA, Solestial blanket: https://pv-magazine-usa.com/2023/11/07/solestial-wins-nasa-contract-to-develop-solar-blanket-wings-for-spacecraft/
- FCC Space Bureau, *Space Exploration Holdings LLC, Application for Launch and Operating Authority for the SpaceX Orbital Data Center System*, DA 26-1273, ICFS File No. SAT-LOA-20260108-00016 (released 25 Nov 2026): https://docs.fcc.gov/public/attachments/DA-26-1273A1.pdf
- SpaceX, "Starmind" (accessed 2026-11-29): https://www.spacex.com/spacexsi/starmind
