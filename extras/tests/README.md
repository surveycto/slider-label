# Regression suite

Headless tests for the slider plug-in. Each scenario renders `source/` in Chrome behind a stubbed SurveyCTO host bridge (`fieldProperties`, `getPluginParameter`, `setAnswer`, `clearAnswer`, …), interacts with it (tap, drag, keyboard), and asserts on what `setAnswer` received and what the DOM shows.

```bash
cd extras/tests
npm install            # once; installs playwright-core (Google Chrome must be installed)
npm test               # run everything
node run.mjs --filter reverse      # scenarios whose name contains "reverse"
node run.mjs --screenshot          # also save .tmp/<scenario>.png
node run.mjs --verbose             # print answers/errors for every scenario
```

Scenarios live in `scenarios.mjs` and their names say which behaviour they guard. One scenario is a property test of the number formatter (`format-property.mjs`): configurations generated from a seed, each loaded as the real plug-in page and driven with Home, End, a tap on every step and a mouse click on the last whole step below max; every `setAnswer` argument is checked against the rule, with the 2.8.6 formatter as the reference. The suite runs 100 configurations; `node run.mjs --filter property --seed 1789 --count 5000` runs a full one. It prints the seed, the counts and any counter-example. To run the same suite against the 1.x jQuery UI build for comparison, extract that build somewhere and pass `--engine legacy --source <dir>`:

```bash
mkdir -p /tmp/legacy && for f in $(git ls-tree --name-only develop source/); do git show develop:$f > /tmp/legacy/$(basename $f); done
node run.mjs --engine legacy --source /tmp/legacy
```

What the harness cannot prove: touch-gesture behaviour inside Collect's WebView (page-swipe conflicts), and the host's exact `CURRENT_ANSWER` conventions. Those need the in-product field plug-in console and a real-device pass before release.
