# Space PV Learning Curve Simulator

Browser-only Wright's Law simulator for recurring Space-PV manufacturing cost ($/W) against cumulative production (MW). Vanilla ES modules, no dependencies, no build step. Live at https://emhoffert.github.io/space-pv-learning-curve/ (Stanford SSL theme: `?theme=ssl`).

## Layout
- `src/core/`: technology-neutral math (learning curve, cadence and dates, uncertainty, scales). No DOM code, no unit strings.
- `src/tech/pv.js`: every PV value, label and formatter.
- `src/ui/`: the chart and card text, parameterised, adapted from Launch.
- `src/main.js`: wiring.
- The design and plan are in `docs/superpowers/`.

## Rules
- **`styles.css` must stay byte-identical** to `../launch-learning-curve/styles.css`. Check with `cmp`.
- **Theme changes go only in `theme-ssl.css`.**
  - Every rule is scoped to `:root[data-theme='ssl']`, except the three hide rules for the institutional frame.
  - After any change, copy the file into the Launch repo, which keeps an identical copy.
- **SSL colour roles:**
  - Cardinal: the frame, navigation, links and selected controls.
  - Blue: the curve and bands.
  - Teal: anything about the target.
  - Paper palette for surfaces; never bright white.
- **Assumptions are labelled.** $7/W, 200 MW and 250 W/kg are editable scenario assumptions, and the README marks each as evidence or assumption. Scenarios move only the calendar axis, never the cost curve.
- **Pinned results.** `tests/regression.test.js` pins the defaults: $0.752/W, $188/kg, 84.4 GW, mid 2038, 68%, $38.2B.
- **No Stanford logos.** Keep the "not an official Stanford page" footer.

## Commands
- Tests: `npm test`
- Serve: `python3 -m http.server 8770 --bind 127.0.0.1`
- Acceptance checks: `node tools/browser-check.mjs http://127.0.0.1:8770/`. These need Node 24+ and Google Chrome. They cover both themes at 1728×1000 and 390×844, and screenshots go to `tools/out/`.

## Release
- Feature branch → PR to `main`.
- GitHub Pages builds automatically from `main` (legacy build).
- Releases are annotated tags `vX.Y.Z` with the message `Version X.Y.Z - <summary>`. Don't create GitHub Releases.
- Use the `release` skill.
