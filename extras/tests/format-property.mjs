/*
 * Property test for the number formatter (2.8.10).
 *
 * The rule: given the engine's number n,
 *   1. n exactly max stores String(max); n exactly min stores String(min);
 *   2. otherwise the answer is what 2.8.6 stored (the reference below), and
 *   3. if that is above max it is String(max), below min String(min).
 * So every answer is inside min..max, and it differs from 2.8.6 only when the
 * engine is exactly at an end or 2.8.6's own answer was outside the range or
 * threw. No configuration 2.8.6 accepted may be refused.
 *
 * Configurations are generated from a seed, in exact decimal arithmetic
 * (BigInt), so the true value of every step min + k x step is known. Each one
 * is loaded as the real plug-in page (template, style and script from the
 * bundle under test, behind the stub host bridge) under a seeded choice of
 * appearance name, field type and direction. The page is driven through the
 * plug-in's own event path, and the answers are the actual setAnswer
 * arguments: Home; the increase key step by step from Home and the decrease
 * key step by step from End (every engine step when there are at most 200,
 * else the 100 nearest each end); End; and a real mouse click on the last
 * whole step below max. Every answer is checked against the rule, with no
 * exceptions: any other difference from the reference is a counter-example.
 *
 *   node run.mjs --filter property --seed 1789 --count 5000
 */

export const SEED = 20261214;
export const COUNT = 5000;
const STEP_CAP = 200;

// ---- seeded random numbers (mulberry32) ------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- exact decimals: { i: BigInt, s: scale } means i x 10^-s ---------------
const D = {
  of(i, s) { return D.norm({ i: BigInt(i), s }); },
  norm(d) {
    let { i, s } = d;
    while (s > 0 && i % 10n === 0n) { i /= 10n; s--; }
    while (s < 0) { i *= 10n; s++; }
    return { i, s };
  },
  align(a, b) {
    const s = Math.max(a.s, b.s);
    return [a.i * 10n ** BigInt(s - a.s), b.i * 10n ** BigInt(s - b.s), s];
  },
  add(a, b) { const [x, y, s] = D.align(a, b); return D.norm({ i: x + y, s }); },
  neg(a) { return { i: -a.i, s: a.s }; },
  mul(a, k) { return D.norm({ i: a.i * BigInt(k), s: a.s }); },
  cmp(a, b) { const [x, y] = D.align(a, b); return x < y ? -1 : x > y ? 1 : 0; },
  // Any string JavaScript writes for a number ("1.26e-7", "-0.4", "1e+21").
  parse(str) {
    const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(str));
    if (!m) return null;
    const frac = m[3] || '';
    const exp = m[4] ? Number(m[4]) : 0;
    const i = BigInt((m[1] || '') + m[2] + frac);
    return D.norm({ i, s: frac.length - exp });
  },
  str(d) {
    const neg = d.i < 0n;
    let digits = (neg ? -d.i : d.i).toString();
    if (d.s > 0) {
      digits = digits.padStart(d.s + 1, '0');
      digits = digits.slice(0, digits.length - d.s) + '.' + digits.slice(digits.length - d.s);
    }
    return (neg ? '-' : '') + digits;
  }
};

// ---- the 2.8.6 formatter, as shipped (source/script.js at 2.8.6) -----------
function decimalsOf286(n) {
  const s = String(n);
  const e = s.toLowerCase().indexOf('e-');
  if (e >= 0) return Number(s.slice(e + 2));
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : s.length - dot - 1;
}
// Returns what 2.8.6 computed for the engine's number, or null where its
// toFixed threw.
export function format286(min, step) {
  const precision = Math.max(decimalsOf286(step), isNaN(min) ? 0 : decimalsOf286(min));
  return v => {
    const n = Number(v);
    if (isNaN(n)) return '';
    try { return String(parseFloat(n.toFixed(precision))); } catch (e) { return null; }
  };
}
// 2.8.6 refused only these configurations (anything else drew a slider).
export function refused286(min, max, step) {
  const ok = x => typeof x === 'number' && isFinite(x);
  return !ok(min) || !ok(max) || min >= max || !ok(step) || step <= 0;
}

// ---- configuration generator ------------------------------------------------
const pick = (r, list) => list[Math.floor(r() * list.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const digitsOf = n => String(n).length;

// A decimal with 1..maxDigits significant digits near `target` (> 0), never
// finer than 10^minExp (integers: minExp 0).
function near(r, target, maxDigits, minExp) {
  const sd = int(r, 1, maxDigits);
  let e = Math.floor(Math.log10(target)) - (sd - 1);
  if (e < minExp) e = minExp;
  let m = Math.max(1, Math.round(target / 10 ** e));
  if (r() < 0.3) m = int(r, 1, 10 ** sd - 1); // not always close to the target
  return D.of(m, -e);
}

export function generate(count = COUNT, seed = SEED) {
  const r = rng(seed);
  const out = [];
  while (out.length < count) {
    const kind = r() < 0.3 ? 'integer' : 'decimal';
    const minExp = kind === 'integer' ? 0 : -30;
    const E = kind === 'integer' ? int(r, 0, 9) : int(r, -9, 9);           // size of the numbers
    let rel = pick(r, [0, 0, 0, 0, 0, 0, 1, 2, 3, int(r, 4, 16)]);          // range = size x 10^-rel
    if (kind === 'integer' && rel > E) rel = E;
    const n = int(r, 1, 100);                                               // whole steps in the range
    const step = near(r, 10 ** (E - rel) / n, 3, minExp);
    if (step.i <= 0n) continue;
    // Extra beyond the last whole step when step does not divide the range.
    let extra = D.of(0, 0);
    const divides = r() < 0.5;
    if (!divides) {
      const j = kind === 'integer' ? 0 : int(r, 0, 3);
      const unit = D.norm({ i: 1n, s: step.s + j });
      const units = step.i * 10n ** BigInt(step.s + j - step.s);           // step in those units
      if (units <= 1n) continue;
      extra = D.mul(unit, 1 + Math.floor(r() * (Number(units) - 1)));
    }
    const span = D.add(D.mul(step, n), extra);
    const sign = pick(r, ['positive', 'positive', 'negative', 'crossing']);
    let min;
    if (sign === 'crossing') {
      // min below zero by part of the range
      min = D.neg(near(r, Number(D.str(span)) * (0.05 + 0.9 * r()), 4, Math.min(minExp, -step.s)));
      if (D.cmp(D.neg(min), span) >= 0) continue;
    } else {
      min = r() < 0.15 ? D.of(0, 0) : near(r, 10 ** E * (0.05 + r()), 6, minExp);
    }
    let max = D.add(min, span);
    if (sign === 'negative') { const lo = D.neg(max); max = D.neg(min); min = lo; }
    out.push({ kind, sign, divides, n, min: D.str(min), max: D.str(max), step: D.str(step) });
  }
  return out;
}

// ---- one configuration in the plug-in page -----------------------------------
// The field properties, parameters and a seeded choice of name and direction.
export function pageSetup(cfg, c, seed) {
  const r = rng((seed ^ Math.imul(c + 1, 0x9e3779b1)) >>> 0);
  const appearance = r() < 0.5 ? 'custom-slider-label' : 'custom-slider';
  const reverse = r() < 0.5;
  const params = { min: Number(cfg.min), max: Number(cfg.max), step: Number(cfg.step) };
  if (reverse) params.reverse = 'yes';
  return { fieldProperties: { FIELDTYPE: cfg.kind, APPEARANCE: appearance }, params, appearance, reverse };
}

// Runs inside the plug-in page after load. Keys go to the plug-in's own
// handle; taps are mouse events on the track (what noUiSlider listens to) at the exact position of a
// step (noUiSlider's arrow keys move at least 1e-7, so they cannot reach
// every step of a fine scale). Answers are read from the stub host's
// setAnswer record.
export function pageProbe(arg) {
  const { fractions, labels, reverse } = arg;
  const msg = document.querySelector('.scto-message');
  const target = document.querySelector('.noUi-target');
  const res = { message: msg ? msg.textContent.trim() : '', slider: !!(target && target.noUiSlider), points: [] };
  if (!res.slider) return res;
  const api = target.noUiSlider;
  const handle = target.querySelector('.noUi-handle');
  const base = target.querySelector('.noUi-base');
  const record = (label, act) => {
    const before = window.__answers.length;
    act();
    res.points.push([label, api.get(true), window.__answers.slice(before).map(a => [a.value, a.type])]);
  };
  const key = k => () => handle.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const tap = f => () => {
    // noUiSlider ignores a tap while the previous tap's 300 ms animation class
    // is on the slider; a person cannot tap that fast, this loop can.
    target.classList.remove('noUi-state-tap');
    const r = base.getBoundingClientRect();
    const x = r.left + r.width * (reverse ? 1 - f : f), y = r.top + r.height / 2;
    const o = { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1, view: window };
    base.dispatchEvent(new MouseEvent('mousedown', o));
    document.documentElement.dispatchEvent(new MouseEvent('mouseup', { ...o, buttons: 0 }));
  };
  record('Home', key('Home'));
  record('up from Home', key('ArrowUp'));
  record('End', key('End'));
  record('down from End', key('ArrowDown'));
  for (let i = 0; i < fractions.length; i++) record(labels[i], tap(fractions[i]));
  return res;
}

// Drives every configuration. `ctx` is a scenario context from run.mjs.
export async function runProperty(ctx, configs, seed, cap = STEP_CAP) {
  const page = await ctx.page.context().newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e.message || e)));
  page.on('console', m => { if (m.type() === 'error') pageErrors.push('console.error: ' + m.text()); });
  const results = [];
  for (let c = 0; c < configs.length; c++) {
    const cfg = configs[c];
    const setup = pageSetup(cfg, c, seed);
    const errorsBefore = pageErrors.length;
    await page.setContent(ctx.pluginHtml(setup.fieldProperties, setup.params));
    // Every whole step (at most `cap`: then the cap/2 nearest each end), at its
    // exact position on the track.
    const n = cfg.n, ks = [];
    if (n + 1 <= cap) for (let k = 0; k <= n; k++) ks.push(k);
    else { for (let k = 0; k < cap / 2; k++) ks.push(k); for (let k = n - cap / 2 + 1; k <= n; k++) ks.push(k); }
    const dMin = D.parse(cfg.min), dStep = D.parse(cfg.step), span = Number(cfg.max) - Number(cfg.min);
    const fractions = ks.map(k => (Number(D.str(D.add(dMin, D.mul(dStep, k)))) - Number(cfg.min)) / span);
    const res = await page.evaluate(pageProbe, { fractions, labels: ks.map(k => 'tap on step ' + k), reverse: setup.reverse });
    res.appearance = setup.appearance; res.reverse = setup.reverse;
    if (res.slider) {
      // A real click on the last whole step below max.
      const k = cfg.divides ? cfg.n - 1 : cfg.n;
      const value = Number(D.str(D.add(D.parse(cfg.min), D.mul(D.parse(cfg.step), k))));
      const f = (value - Number(cfg.min)) / (Number(cfg.max) - Number(cfg.min));
      const x = Math.min(0.998, Math.max(0.002, setup.reverse ? 1 - f : f));
      const b = await page.locator('.noUi-base').first().boundingBox();
      const before = await page.evaluate(() => window.__answers.length);
      await page.mouse.click(b.x + b.width * x, b.y + b.height / 2);
      const after = await page.evaluate(n => ({ raw: document.querySelector('.noUi-target').noUiSlider.get(true), writes: window.__answers.slice(n).map(a => [a.value, a.type]) }), before);
      res.points.push(['click on step ' + k, after.raw, after.writes]);
    }
    res.pageErrors = pageErrors.slice(errorsBefore);
    results.push(res);
  }
  await page.close();
  return results;
}

// ---- node side: check the rule -------------------------------------------------
export function check(configs, results, seed) {
  const report = {
    seed, configurations: configs.length, accepted: 0, refused: 0, refusedBy286: 0, pageErrors: 0,
    probes: 0, writes: 0, sameAs286: 0, atMaxDiffers: 0, atMinDiffers: 0, clampedToMax: 0, clampedToMin: 0, threwIn286: 0,
    endProbes: 0, endRawIsMax: 0, homeProbes: 0, homeRawIsMin: 0,
    stepTaps: 0, stepTapsOnTarget: 0, lastStepClicks: 0, lastStepClicksOnLastStep: 0,
    inexactWrites: 0, inexactConfigs: 0,
    counterExamples: [], endNotMax: [], homeNotMin: [], inexactExamples: []
  };
  const fail = (cfg, res, why, extra) => { if (report.counterExamples.length < 25) report.counterExamples.push({ ...cfg, appearance: res.appearance, reverse: res.reverse, why, ...extra }); };
  for (let c = 0; c < configs.length; c++) {
    const cfg = configs[c], res = results[c];
    const min = Number(cfg.min), max = Number(cfg.max), step = Number(cfg.step);
    const dMin = D.parse(cfg.min), dMax = D.parse(cfg.max), dStep = D.parse(cfg.step);
    const ref = format286(min, step);
    if (res.pageErrors.length) { report.pageErrors++; fail(cfg, res, 'page error', { errors: res.pageErrors.slice(0, 3) }); }
    if (!res.slider) {
      report.refused++;
      if (refused286(min, max, step)) report.refusedBy286++;
      else fail(cfg, res, 'refused, but 2.8.6 accepts this configuration', { message: res.message });
      continue;
    }
    report.accepted++;
    const whole = cfg.n; // whole steps from min that fit in the range (the last is max when step divides it)
    let inexactHere = false;
    for (const [label, raw, writes] of res.points) {
      report.probes++;
      if (label === 'End') { report.endProbes++; if (raw === max) report.endRawIsMax++; else report.endNotMax.push({ ...cfg, raw, stored: writes.map(w => w[0]) }); }
      if (label === 'Home') { report.homeProbes++; if (raw === min) report.homeRawIsMin++; else report.homeNotMin.push({ ...cfg, raw, stored: writes.map(w => w[0]) }); }
      if (label.startsWith('tap on step')) {
        report.stepTaps++;
        const k = Number(label.slice(12));
        const v = k === cfg.n && cfg.divides ? max : Number(D.str(D.add(dMin, D.mul(dStep, k))));
        if (raw === v || (raw !== max && Math.abs(raw - v) < step / 2) || (k === cfg.n && cfg.divides && raw === max)) report.stepTapsOnTarget++;
      }
      if (label.startsWith('click on step')) {
        report.lastStepClicks++;
        const k = cfg.divides ? cfg.n - 1 : cfg.n;
        if (raw !== max && Math.abs(raw - Number(D.str(D.add(dMin, D.mul(dStep, k))))) < step / 2) report.lastStepClicksOnLastStep++;
      }
      if (!writes.length) { fail(cfg, res, 'no setAnswer call', { label, raw }); continue; }
      for (const [stored, type] of writes) {
        report.writes++;
        if (type !== 'string') { fail(cfg, res, 'answer is not a string', { label, raw, stored, type }); continue; }
        const n = Number(stored);
        if (!(n >= min && n <= max)) { fail(cfg, res, 'outside min..max', { label, raw, stored }); continue; }
        const old = ref(raw);
        let expected, kind;
        if (raw === max) { expected = String(max); kind = old === expected ? 'same' : 'atMax'; }
        else if (raw === min) { expected = String(min); kind = old === expected ? 'same' : 'atMin'; }
        else if (old === null) { expected = String(raw); kind = 'threw'; }
        else if (Number(old) > max) { expected = String(max); kind = 'toMax'; }
        else if (Number(old) < min) { expected = String(min); kind = 'toMin'; }
        else { expected = old; kind = 'same'; }
        if (stored !== expected) { fail(cfg, res, 'differs from the rule', { label, raw, stored, expected, stored286: old }); continue; }
        if (kind === 'same') report.sameAs286++;
        else if (kind === 'atMax') report.atMaxDiffers++;
        else if (kind === 'atMin') report.atMinDiffers++;
        else if (kind === 'toMax') report.clampedToMax++;
        else if (kind === 'toMin') report.clampedToMin++;
        else report.threwIn286++;
        // For information only (a known limit kept from 2.8.6): is the answer the
        // true decimal value of the step the engine chose, or max as written?
        let kk = Math.max(0, Math.min(whole, Math.round((raw - min) / step)));
        const cands = [kk - 1, kk, kk + 1].filter(x => x >= 0 && x <= whole).map(x => D.add(dMin, D.mul(dStep, x))).filter(d => D.cmp(d, dMax) <= 0);
        cands.push(dMax);
        let best = cands[0], bestDist = Infinity;
        for (const d of cands) { const dist = Math.abs(raw - Number(D.str(d))); if (dist < bestDist) { best = d; bestDist = dist; } }
        const got = D.parse(stored);
        const exact = D.cmp(best, dMax) === 0 ? stored === String(max) : (got && D.cmp(got, best) === 0);
        if (!exact) {
          report.inexactWrites++;
          if (!inexactHere) { inexactHere = true; report.inexactConfigs++; if (report.inexactExamples.length < 5) report.inexactExamples.push({ ...cfg, label, raw, stored, trueValue: D.str(best) }); }
        }
      }
    }
  }
  return report;
}
