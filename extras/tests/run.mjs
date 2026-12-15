#!/usr/bin/env node
/*
 * Regression runner for the slider / slider-label field plug-in.
 *
 * Renders the plug-in bundle in headless Chrome behind a stubbed SurveyCTO
 * host bridge (fieldProperties, getPluginParameter, setAnswer, ...) and runs
 * the scenarios in scenarios.mjs.
 *
 *   npm install                       # once; installs playwright-core
 *   node run.mjs                      # test ../../source
 *   node run.mjs --source <dir>       # test another bundle directory
 *   node run.mjs --engine legacy      # selector profile for the jQuery UI build
 *   node run.mjs --filter reverse     # only scenarios whose name contains "reverse"
 *   node run.mjs --verbose            # print answers/errors for every scenario
 *   node run.mjs --screenshot         # save .tmp/<scenario>.png after each scenario
 *   node run.mjs --filter property --seed 1789 --count 5000
 *                                     # the formatter property test on another seed and size
 *
 * Needs Google Chrome installed (uses the "chrome" channel), or a Playwright
 * Chromium download (falls back to it).
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { scenarios } from './scenarios.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const flag = name => args.includes(name);
const sourceDir = path.resolve(here, opt('--source', '../../source'));
const engine = opt('--engine', 'nouislider');
const filter = opt('--filter', '');
const verbose = flag('--verbose');
const screenshot = flag('--screenshot');
const options = { seed: opt('--seed', undefined), count: opt('--count', undefined) };

// ---- playwright-core resolution ------------------------------------------
async function loadPlaywright() {
  const candidates = [
    () => createRequire(import.meta.url)('playwright-core'),
    () => process.env.PLAYWRIGHT_CORE_PATH && createRequire(process.env.PLAYWRIGHT_CORE_PATH + '/')('playwright-core')
  ];
  for (const c of candidates) { try { const m = c(); if (m) return m; } catch (e) { /* next */ } }
  console.error('playwright-core not found. Run `npm install` in extras/tests, or set PLAYWRIGHT_CORE_PATH to a node_modules dir that contains it.');
  process.exit(2);
}
async function launch(chromium) {
  try { return await chromium.launch({ channel: 'chrome', headless: true }); }
  catch (e) { return chromium.launch({ headless: true }); }
}

// ---- bundle loading -------------------------------------------------------
const Mustache = createRequire(import.meta.url)('./lib/mustache.min.cjs');
const read = f => fs.readFileSync(path.join(sourceDir, f), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const cssText = (manifest.externalCss || []).map(read).join('\n') + '\n' + read('style.css');
const jsText = (manifest.externalJs || []).map(read).join('\n;\n') + '\n;\n' + read('script.js');
const templateText = read('template.html');

const baseProps = {
  FIELDTYPE: 'integer', LANGUAGE: 'default', LABEL: 'Rate it', HINT: '',
  APPEARANCE: 'custom-slider-label', CONSTRAINTMESSAGE: '', REQUIREDMESSAGE: '',
  QUESTION_PLACEHOLDER_LABEL: '', READONLY: false, MEDIAIMAGE: '', MEDIAAUDIO: '', MEDIAVIDEO: '',
  METADATA: '', PARAMETERS: [], PRECONFIGURED_INTENT: false, CURRENT_ANSWER: null
};

// Selector profiles so the same scenarios can run against the legacy build.
const profiles = {
  nouislider: {
    track: '.noUi-base', handle: '.noUi-handle', readout: '#slider-value',
    pipLabel: '.noUi-value', pipMark: '.noUi-marker', message: '.scto-message',
    readonlyValue: '#slider-value',
    engineValue: `(function(){var h=document.querySelector('.noUi-handle');return h?h.getAttribute('aria-valuetext'):null})()`,
    engineMin: `String(Number(document.querySelector('.noUi-handle').getAttribute('aria-valuemin')))`,
    engineMax: `String(Number(document.querySelector('.noUi-handle').getAttribute('aria-valuemax')))`
  },
  legacy: {
    track: '.slider', handle: '.ui-slider-handle', readout: '#slider-value',
    pipLabel: '.ui-slider-pip-label .ui-slider-label', pipMark: '.ui-slider-pip:not(.ui-slider-pip-hide)', message: '.scto-message',
    readonlyValue: '#integer-field',
    engineValue: `String($('.slider').slider('value'))`,
    engineMin: `String($('.slider').slider('option','min'))`,
    engineMax: `String($('.slider').slider('option','max'))`
  }
};
const sel = profiles[engine];
if (!sel) { console.error('unknown engine profile ' + engine); process.exit(2); }

const tmpDir = path.join(here, '.tmp');
fs.mkdirSync(tmpDir, { recursive: true });
// Placeholder images for value_images scenarios (form attachments resolve by bare filename).
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
for (const name of ['sad', 'neutral', 'happy', 'low', 'five', 'high', 'a', 'b', 'neg', 'zero', 'pos']) fs.writeFileSync(path.join(tmpDir, name + '.png'), pixel);
// The sample form's real 160 px faces, for scenarios that check the image's rendered size.
for (const name of ['face-sad', 'face-neutral', 'face-happy']) fs.copyFileSync(path.join(here, '..', 'sample-form', name + '.png'), path.join(tmpDir, name + '.png'));
// A large 480 x 480 image, for the layout check with oversized value_images assets.
function solidPng(w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0x88)]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(tmpDir, 'large-480.png'), solidPng(480, 480));
const pluginDirRel = path.relative(tmpDir, sourceDir).split(path.sep).join('/');

function buildPage(fp, host) {
  const rendered = Mustache.render(templateText, fp).split('{{PLUGINDIR}}').join(pluginDirRel);
  const css = cssText.split('{{PLUGINDIR}}').join(pluginDirRel);
  const js = jsText.split('{{PLUGINDIR}}').join(pluginDirRel);
  const classes = ['web-collect', 'language-' + String(fp.LANGUAGE || 'default').toLowerCase()];
  if (fp.READONLY) classes.push('is-read-only');
  const bridge = `
    window.__answers = []; window.__meta = ''; window.__nav = [];
    window.fieldProperties = ${JSON.stringify(fp)};
    window.getPluginParameter = function (key) {
      var ps = fieldProperties.PARAMETERS || [];
      for (var i = 0; i < ps.length; i++) if (ps[i].key === key) return ps[i].value;
      return undefined;
    };
    window.setAnswer = function (v) { window.__answers.push({ value: v, type: typeof v }); };
    window.setMetaData = function (m) { window.__meta = String(m); };
    window.getMetaData = function () { return window.__meta; };
    window.goToNextField = function (s) { window.__nav.push('next'); };
    window.goToPreviousField = function (s) { window.__nav.push('prev'); };
    window.showSoftKeyboard = function () {};
  ` + ((host && host.gestureControl)
    // A 2.86+ host: setGestureControl exists and its calls are recorded.
    ? 'window.__gesture = []; window.setGestureControl = function (on) { window.__gesture.push(on); };'
    : '');
  return `<!DOCTYPE html><html class="${classes.join(' ')}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;padding:16px;font-family:Arial,sans-serif;max-width:600px;box-sizing:border-box}</style>
<style>${css}</style></head><body>
${rendered}
<script>${bridge}</script>
<script>${js}</script>
</body></html>`;
}

// ---- scenario context -----------------------------------------------------
function makeCtx(page, errors, consoleWarnings) {
  const ctx = {
    sel, engine, errors, consoleWarnings,
    answers: async () => page.evaluate(() => window.__answers),
    lastAnswer: async () => { const a = await page.evaluate(() => window.__answers); return a.length ? a[a.length - 1] : null; },
    eval: code => page.evaluate(c => { try { return String(eval(c)); } catch (e) { return 'EVAL ERROR: ' + e.message; } }, code),
    exists: s => page.evaluate(s => !!document.querySelector(s), s),
    count: s => page.evaluate(s => document.querySelectorAll(s).length, s),
    text: s => page.evaluate(s => { const el = document.querySelector(s); return el ? el.textContent.trim() : null; }, s),
    texts: s => page.evaluate(s => Array.from(document.querySelectorAll(s)).map(e => e.textContent.trim()), s),
    attr: (s, a) => page.evaluate(([s, a]) => { const el = document.querySelector(s); return el ? el.getAttribute(a) : null; }, [s, a]),
    style: (s, p) => page.evaluate(([s, p]) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null; }, [s, p]),
    visible: async s => page.evaluate(s => { const el = document.querySelector(s); if (!el) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s),
    box: s => page.locator(s).first().boundingBox(),
    clickTrackAt: async fraction => {
      const b = await page.locator(sel.track).first().boundingBox();
      if (!b) throw new Error('no track element ' + sel.track);
      const f = Math.min(0.998, Math.max(0.002, fraction)); // stay inside the element at the edges
      await page.mouse.click(b.x + b.width * f, b.y + b.height / 2);
      await page.waitForTimeout(150);
    },
    tapTrackAt: async fraction => {
      // touch-style tap: pointer down/up without movement, dispatched on the track
      const b = await page.locator(sel.track).first().boundingBox();
      if (!b) throw new Error('no track element ' + sel.track);
      await page.touchscreen.tap(b.x + b.width * fraction, b.y + b.height / 2);
      await page.waitForTimeout(150);
    },
    dragTrack: async (fromFraction, toFraction) => {
      const b = await page.locator(sel.track).first().boundingBox();
      await page.mouse.move(b.x + b.width * fromFraction, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * toFraction, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(150);
    },
    // A real touch sequence (CDP), for gesture tests: touch down at fromFraction,
    // move in steps to toFraction, lift.
    touchDrag: async (fromFraction, toFraction, steps = 6) => {
      const b = await page.locator(sel.track).first().boundingBox();
      const y = b.y + b.height / 2;
      const x0 = b.x + b.width * fromFraction, x1 = b.x + b.width * toFraction;
      const client = await page.context().newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
      for (let i = 1; i <= steps; i++) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y }] });
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await client.detach();
      await page.waitForTimeout(150);
    },
    clickHandle: async () => {
      const b = await page.locator(sel.handle).first().boundingBox();
      if (!b) throw new Error('no handle element ' + sel.handle);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(150);
    },
    pressKey: async key => { await page.locator(sel.handle).first().focus(); await page.keyboard.press(key); await page.waitForTimeout(150); },
    options,
    // The plug-in page for any field properties and parameters, as an HTML string
    // (for scenarios that open their own pages, such as the property test).
    pluginHtml: (fieldProperties, params) => {
      const fp = { ...baseProps, ...(fieldProperties || {}) };
      if (params) fp.PARAMETERS = Object.entries(params).map(([key, value]) => ({ key, value }));
      return buildPage(fp);
    },
    call: async (fn, arg) => { await page.evaluate(([fn, arg]) => { if (typeof window[fn] !== 'function') throw new Error(fn + ' is not defined'); window[fn](arg); }, [fn, arg]); await page.waitForTimeout(100); },
    wait: ms => page.waitForTimeout(ms),
    page
  };
  return ctx;
}

// ---- assertion helper ------------------------------------------------------
function makeAssert(failures) {
  const a = (cond, msg) => { if (!cond) failures.push(msg); };
  a.eq = (actual, expected, label) => { if (actual !== expected) failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); };
  a.noErrors = errors => { if (errors.length) failures.push('page errors: ' + errors.map(e => e.split('\n')[0]).join(' | ')); };
  return a;
}

// ---- main -------------------------------------------------------------------
const { chromium } = await loadPlaywright();
const browser = await launch(chromium);
const context = await browser.newContext({ viewport: { width: 400, height: 600 }, hasTouch: true });
let pass = 0, fail = 0;
const selected = scenarios.filter(s => !filter || s.name.includes(filter));
for (const sc of selected) {
  const fp = { ...baseProps, ...(sc.fieldProperties || {}) };
  if (sc.params) fp.PARAMETERS = Object.entries(sc.params).map(([key, value]) => ({ key, value }));
  const file = path.join(tmpDir, sc.name.replace(/[^a-z0-9]+/gi, '-').slice(0, 80) + '.html');
  fs.writeFileSync(file, buildPage(fp, sc.host));
  const page = await context.newPage();
  const errors = [];
  const consoleWarnings = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('console', m => {
    if (m.type() === 'error') errors.push('console.error: ' + m.text());
    else if (m.type() === 'warning') consoleWarnings.push(m.text());
  });
  await page.goto(pathToFileURL(file).href);
  await page.waitForTimeout(150);
  const failures = [];
  const assert = makeAssert(failures);
  const ctx = makeCtx(page, errors, consoleWarnings);
  try { await sc.run(ctx, assert); }
  catch (e) { failures.push('scenario threw: ' + (e.message || e).split('\n')[0]); }
  const answers = await page.evaluate(() => window.__answers).catch(() => []);
  if (screenshot) await page.screenshot({ path: file.replace(/\.html$/, '.png') }).catch(() => {});
  if (failures.length) { fail++; console.log(`FAIL  ${sc.name}`); failures.forEach(f => console.log('      - ' + f)); }
  else { pass++; console.log(`ok    ${sc.name}`); }
  if (verbose || failures.length) {
    console.log('      answers=' + JSON.stringify(answers) + (errors.length ? ' errors=' + JSON.stringify(errors.map(e => e.split('\n')[0])) : '') + (consoleWarnings.length ? ' console.warn=' + JSON.stringify(consoleWarnings) : ''));
  }
  await page.close();
}
await browser.close();
console.log(`\n${pass} passed, ${fail} failed, ${selected.length} total (engine=${engine}, source=${sourceDir})`);
process.exit(fail ? 1 : 0);
