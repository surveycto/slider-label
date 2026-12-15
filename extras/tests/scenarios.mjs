/*
 * Regression scenarios for the slider / slider-label field plug-in.
 *
 * Each scenario: { name, fieldProperties?, params?, run(ctx, assert) }.
 *  - params: object of plug-in parameters as the form would pass them
 *    (unquoted numbers arrive as numbers, quoted strings as strings).
 *  - ctx: helpers over the page (see run.mjs); ctx.sel is the selector profile;
 *    ctx.consoleWarnings holds the page's console.warn messages.
 *  - assert(cond, msg) / assert.eq(actual, expected, label) / assert.noErrors(ctx.errors)
 *
 * Scenario names say which behaviour they guard.
 */

import { SEED, generate, runProperty, check } from './format-property.mjs';

export const scenarios = [];
const add = (name, def) => scenarios.push({ name, ...def });

// ---------------------------------------------------------------------------
// 2.0 — existing behaviour that must survive the engine swap
// ---------------------------------------------------------------------------

add('loads without errors and renders a slider', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(await ctx.exists(ctx.sel.track), 'track element present');
    assert(await ctx.exists(ctx.sel.handle), 'handle element present');
  }
});

add('untouched field stores nothing (CURRENT_ANSWER null)', {
  fieldProperties: { CURRENT_ANSWER: null }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('untouched field stores nothing (CURRENT_ANSWER empty string)', {
  fieldProperties: { CURRENT_ANSWER: '' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('restores a stored answer on load (default values / revisit)', {
  fieldProperties: { CURRENT_ANSWER: '5' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(await ctx.eval(ctx.sel.engineValue), '5', 'engine value');
  }
});

add('stored answer outside the range is displayed clamped but never rewritten', {
  fieldProperties: { CURRENT_ANSWER: '50' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('tap on the track stores that value', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.noErrors(ctx.errors);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add('answers are passed to setAnswer as strings', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    const a = await ctx.lastAnswer();
    assert.eq(a && a.type, 'string', 'typeof answer');
  }
});

add('required at min: tapping the handle at the leftmost value stores min', {
  params: { min: 0, max: 7 },
  async run(ctx, assert) {
    await ctx.clickHandle();
    assert.noErrors(ctx.errors);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '0', 'stored value');
  }
});

add('drag stores the value at release', {
  params: { min: 0, max: 100 },
  async run(ctx, assert) {
    await ctx.dragTrack(0.0, 0.8);
    assert.noErrors(ctx.errors);
    const a = await ctx.lastAnswer();
    // the drag starts on the handle, so the grab offset can shift the result by one
    assert(a && Math.abs(Number(a.value) - 80) <= 1, 'stored value near 80, got ' + JSON.stringify(a));
  }
});

add('keyboard: ArrowRight on the handle stores the next step', {
  fieldProperties: { CURRENT_ANSWER: '4' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.pressKey('ArrowRight');
    assert.noErrors(ctx.errors);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '5', 'stored value');
  }
});

add('step is honoured on custom-slider-label', {
  params: { min: 0, max: 100, step: 5 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.62);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '60', 'stored value');
  }
});

add('step is honoured on custom-slider (README example step=5)', {
  fieldProperties: { APPEARANCE: 'custom-slider(min="0", max="150", step=5)' },
  params: { min: '0', max: '150', step: 5 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.41);   // 61.5 -> 60
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '60', 'stored value');
  }
});

add('decimal field: step 0.1 produces one-decimal values', {
  fieldProperties: { FIELDTYPE: 'decimal' }, params: { min: 0, max: 1, step: 0.1 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.57);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '0.6', 'stored value');
  }
});

add('decimal bounds are not truncated (min=0.5, max=2.5)', {
  fieldProperties: { FIELDTYPE: 'decimal' }, params: { min: '0.5', max: '2.5', step: 0.5 },
  async run(ctx, assert) {
    assert.eq(await ctx.eval(ctx.sel.engineMin), '0.5', 'engine min');
    assert.eq(await ctx.eval(ctx.sel.engineMax), '2.5', 'engine max');
    await ctx.clickTrackAt(1.0);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '2.5', 'stored value at max');
  }
});

add('custom-slider token: decimal default step is 0.1', {
  fieldProperties: { FIELDTYPE: 'decimal', APPEARANCE: 'custom-slider(min=0, max=1)' },
  params: { min: 0, max: 1 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.57);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '0.6', 'stored value');
  }
});

add('custom-slider-label token: decimal default step is 1', {
  fieldProperties: { FIELDTYPE: 'decimal', APPEARANCE: 'custom-slider-label(min=0, max=10)' },
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.57);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add('markers=labels renders a labelled pip at every step', {
  params: { min: 0, max: 10, markers: 'labels' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join(','), '0,1,2,3,4,5,6,7,8,9,10', 'pip labels');
  }
});

add('markers=yes renders a tick at every step and no text', {
  params: { min: 0, max: 10, markers: 'yes' },
  async run(ctx, assert) {
    assert.eq(await ctx.count(ctx.sel.pipMark), 11, 'tick count');
    const labels = (await ctx.texts(ctx.sel.pipLabel)).filter(Boolean);
    assert.eq(labels.length, 0, 'visible label texts');
  }
});

add('markers=none renders no pips', {
  params: { min: 0, max: 10, markers: 'none' },
  async run(ctx, assert) {
    assert.eq(await ctx.count(ctx.sel.pipMark), 0, 'tick count');
  }
});

add('markers omitted renders no pips (default)', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.eq(await ctx.count(ctx.sel.pipMark), 0, 'tick count');
  }
});

add('display_value=yes shows the value after interaction', {
  params: { min: 0, max: 10, display_value: 'yes' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.eq(await ctx.text(ctx.sel.readout), '6', 'readout');
  }
});

add('display_value=yes shows a stored answer on load', {
  fieldProperties: { CURRENT_ANSWER: '5' }, params: { min: 0, max: 10, display_value: 'yes' },
  async run(ctx, assert) {
    assert.eq(await ctx.text(ctx.sel.readout), '5', 'readout');
  }
});

add('display_value omitted shows no readout', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.eq((await ctx.text(ctx.sel.readout)) || '', '', 'readout');
  }
});

add('display_value=no shows no readout', {
  params: { min: 0, max: 10, display_value: 'no' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.eq((await ctx.text(ctx.sel.readout)) || '', '', 'readout');
  }
});

add('read-only: readonly with an answer shows the value and does not crash', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '7' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const shown = await ctx.eval(`(function(){var e=document.querySelector('${ctx.sel.readonlyValue}');return e?(e.value!==undefined&&e.tagName==='INPUT'?e.value:e.textContent.trim()):null})()`);
    assert.eq(shown, '7', 'displayed value');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls');
  }
});

add('readonly with an answer of 0 shows 0', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '0' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const shown = await ctx.eval(`(function(){var e=document.querySelector('${ctx.sel.readonlyValue}');return e?(e.value!==undefined&&e.tagName==='INPUT'?e.value:e.textContent.trim()):null})()`);
    assert.eq(shown, '0', 'displayed value');
  }
});

add('readonly without an answer renders no interactive slider and no error', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: null }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(!(await ctx.visible(ctx.sel.handle)), 'no visible handle');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls');
  }
});

add('readonly slider ignores taps', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '7' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    if (await ctx.exists(ctx.sel.track)) await ctx.clickTrackAt(0.2);
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls');
  }
});

add('clearAnswer is defined and resets the readout and handle', {
  fieldProperties: { CURRENT_ANSWER: '5' }, params: { min: 0, max: 10, display_value: 'yes' },
  async run(ctx, assert) {
    await ctx.call('clearAnswer');
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.readout)) || '', '', 'readout after clear');
    assert.eq(await ctx.eval(ctx.sel.engineValue), '0', 'engine value after clear');
  }
});

add('hide_thumb=1 hides the handle until the first interaction', {
  params: { min: 0, max: 10, hide_thumb: 1 },
  async run(ctx, assert) {
    assert(!(await ctx.visible(ctx.sel.handle)), 'handle hidden on load');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
    await ctx.clickTrackAt(0.6);
    assert(await ctx.visible(ctx.sel.handle), 'handle visible after tap');
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add("hide_thumb='1' (string) also hides the handle", {
  params: { min: 0, max: 10, hide_thumb: '1' },
  async run(ctx, assert) {
    assert(!(await ctx.visible(ctx.sel.handle)), 'handle hidden on load');
  }
});

add('hide_thumb=1 with a stored answer shows the handle at that answer', {
  fieldProperties: { CURRENT_ANSWER: '3' }, params: { min: 0, max: 10, hide_thumb: 1 },
  async run(ctx, assert) {
    assert(await ctx.visible(ctx.sel.handle), 'handle visible');
    assert.eq(await ctx.eval(ctx.sel.engineValue), '3', 'engine value');
  }
});

add('min > max shows a message instead of crashing on tap', {
  params: { min: '100', max: '0', step: 1 },
  async run(ctx, assert) {
    if (await ctx.exists(ctx.sel.track)) await ctx.clickTrackAt(0.5);
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls');
    const msg = (await ctx.text(ctx.sel.message)) || '';
    assert(/min|max/i.test(msg), 'readable message mentions min/max, got: ' + JSON.stringify(msg));
  }
});

add('media:image is rendered above the slider', {
  fieldProperties: { MEDIAIMAGE: 'photo.jpg' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.eq(await ctx.attr('img', 'src'), 'photo.jpg', 'img src');
  }
});

add('label and hint may contain HTML', {
  fieldProperties: { LABEL: 'Rate <b>this</b>', HINT: 'a <i>hint</i>' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.eq(await ctx.count('b'), 1, '<b> in label rendered as markup');
    assert.eq(await ctx.count('i'), 1, '<i> in hint rendered as markup');
  }
});

// ---------------------------------------------------------------------------
// 2.1 — min_label / max_label
// ---------------------------------------------------------------------------

add('2.1: min_label/max_label replace the end numbers when markers=labels', {
  params: { min: 0, max: 10, markers: 'labels', min_label: 'Strongly dislike', max_label: 'Strongly like' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join('|'), 'Strongly dislike|1|2|3|4|5|6|7|8|9|Strongly like', 'pip labels');
  }
});

add('2.1: min_label/max_label alone show text at both ends and nothing else', {
  params: { min: 0, max: 100, min_label: 'More from A', max_label: 'More from B' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join('|'), 'More from A|More from B', 'pip labels');
    assert(!(await ctx.visible(ctx.sel.pipMark)), 'no visible tick marks when markers is none');
  }
});

add('2.1: min_label/max_label with markers=yes show text at the ends and ticks elsewhere', {
  params: { min: 0, max: 10, markers: 'yes', min_label: 'Low', max_label: 'High' },
  async run(ctx, assert) {
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join('|'), 'Low|High', 'pip labels');
    assert.eq(await ctx.count(ctx.sel.pipMark), 11, 'tick count');
  }
});

add('2.1: a single end label (max_label only) is shown on its own', {
  params: { min: 1, max: 10, max_label: 'Very confident' },
  async run(ctx, assert) {
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join('|'), 'Very confident', 'pip labels');
  }
});

add('2.1: an appearance with capitalised end labels works as a customer wrote it', {
  fieldProperties: { APPEARANCE: "custom-slider-label(min=1, max=10, min_label='Very Unconfident', max_label='Very Confident')" },
  params: { min: 1, max: 10, min_label: 'Very Unconfident', max_label: 'Very Confident' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels.join('|'), 'Very Unconfident|Very Confident', 'pip labels');
    await ctx.clickTrackAt(0.5);
    const a = await ctx.lastAnswer();
    assert(a && Number(a.value) >= 5 && Number(a.value) <= 6, 'slider still stores values, got ' + JSON.stringify(a));
  }
});

add('2.1: end labels are rendered as text, not HTML', {
  params: { min: 0, max: 10, min_label: '<b>Low</b>', max_label: 'High' },
  async run(ctx, assert) {
    assert.eq(await ctx.count('.noUi-value b'), 0, 'no <b> element inside a pip label');
    const labels = await ctx.texts(ctx.sel.pipLabel);
    assert.eq(labels[0], '<b>Low</b>', 'first label text');
  }
});

add('2.1: end labels are marked left/right for styling', {
  params: { min: 0, max: 10, markers: 'labels', min_label: 'Low', max_label: 'High' },
  async run(ctx, assert) {
    assert.eq(await ctx.text('.noUi-value.scto-label-left'), 'Low', 'left label');
    assert.eq(await ctx.text('.noUi-value.scto-label-right'), 'High', 'right label');
  }
});

// ---------------------------------------------------------------------------
// 2.2 — marker_step and markers=ends
// ---------------------------------------------------------------------------

add('2.2: markers=ends shows only the first and last value', {
  params: { min: 0, max: 100, step: 1, markers: 'ends' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|100', 'pip labels');
    assert.eq(await ctx.count(ctx.sel.pipMark), 2, 'tick count');
    assert(await ctx.visible(ctx.sel.pipMark), 'end ticks are visible');
  }
});

add('2.2: markers=ends with min_label/max_label shows the text at the ends', {
  params: { min: 0, max: 100, markers: 'ends', min_label: 'Strongly dislike', max_label: 'Strongly like' },
  async run(ctx, assert) {
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), 'Strongly dislike|Strongly like', 'pip labels');
  }
});

add('2.2: marker_step=25 with markers=labels on a 0-100 step-1 slider shows five labels', {
  params: { min: 0, max: 100, step: 1, markers: 'labels', marker_step: 25 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|25|50|75|100', 'pip labels');
    assert.eq(await ctx.count(ctx.sel.pipMark), 5, 'tick count');
    await ctx.clickTrackAt(0.37);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '37', 'value granularity is still the step');
  }
});

add('2.2: marker_step=25 with markers=yes shows five ticks and no text', {
  params: { min: 0, max: 100, step: 1, markers: 'yes', marker_step: 25 },
  async run(ctx, assert) {
    assert.eq(await ctx.count(ctx.sel.pipMark), 5, 'tick count');
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).filter(Boolean).length, 0, 'label texts');
  }
});

add('2.2: marker_step combines with min_label/max_label', {
  params: { min: 0, max: 100, markers: 'labels', marker_step: 25, min_label: 'Low', max_label: 'High' },
  async run(ctx, assert) {
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), 'Low|25|50|75|High', 'pip labels');
  }
});

add('2.2: a marker_step that does not divide the range still marks max', {
  params: { min: 0, max: 100, markers: 'labels', marker_step: 30 },
  async run(ctx, assert) {
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|30|60|90|100', 'pip labels');
  }
});

add('2.2: marker_step works on a decimal scale (0-1, step 0.05, markers every 0.25)', {
  fieldProperties: { FIELDTYPE: 'decimal' },
  params: { min: 0, max: 1, step: 0.05, markers: 'labels', marker_step: 0.25 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|0.25|0.5|0.75|1', 'pip labels');
  }
});

add('2.2: marker_step without markers shows labels at that interval', {
  params: { min: 0, max: 100, marker_step: 50 },
  async run(ctx, assert) {
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|50|100', 'pip labels');
  }
});

add('2.2: markers=ends ignores marker_step', {
  params: { min: 0, max: 100, markers: 'ends', marker_step: 25 },
  async run(ctx, assert) {
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), '0|100', 'pip labels');
  }
});

// ---------------------------------------------------------------------------
// 2.3 — validation, unknown-parameter warnings, reverse
// ---------------------------------------------------------------------------

add('2.3: non-numeric min shows a message and no slider', {
  params: { min: 'abc', max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(/min/.test((await ctx.text(ctx.sel.message)) || ''), 'message mentions min');
    assert(!(await ctx.visible(ctx.sel.track)), 'no visible slider');
  }
});

add('2.3: step=0 shows a message and no slider', {
  params: { min: 0, max: 10, step: 0 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(/step/.test((await ctx.text(ctx.sel.message)) || ''), 'message mentions step');
    assert(!(await ctx.visible(ctx.sel.track)), 'no visible slider');
  }
});

add('2.3: a step that does not divide the range warns in the console but the slider still works', {
  params: { min: 0, max: 10, step: 3 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: step 3 does not divide/.test(w)), 'console warning mentions step, got ' + JSON.stringify(ctx.consoleWarnings));
    await ctx.clickTrackAt(0.62);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add('2.3: non-integer step on an integer field warns in the console', {
  params: { min: 0, max: 10, step: 0.5 },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: this is an integer field/.test(w)), 'console warning mentions integer, got ' + JSON.stringify(ctx.consoleWarnings));
  }
});

add('2.3: unknown parameters are reported with a suggestion (invented names)', {
  params: { min: 0, max: 10, left_label: 'Low', right_label: 'High', pips: 'none' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const msg = (await ctx.text(ctx.sel.message)) || '';
    assert(/left_label/.test(msg) && /min_label/.test(msg), 'left_label -> min_label suggested, got: ' + msg);
    assert(/right_label/.test(msg) && /max_label/.test(msg), 'right_label -> max_label suggested');
    assert(/pips/.test(msg) && /markers/.test(msg), 'pips -> markers suggested');
    assert(await ctx.visible(ctx.sel.track), 'slider still shown');
  }
});

add('2.3: valid parameters produce no message', {
  params: { min: 0, max: 100, step: 5, markers: 'labels', marker_step: 25, display_value: 'yes', min_label: 'a', max_label: 'b', hide_thumb: 1 },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
  }
});

add('2.3: markers with an unknown value warns in the console and shows no markers', {
  params: { min: 0, max: 10, markers: 'sometimes' },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: markers must be/.test(w)), 'console warning mentions markers, got ' + JSON.stringify(ctx.consoleWarnings));
    assert.eq(await ctx.count(ctx.sel.pipMark), 0, 'treated as none');
  }
});

add('2.3: marker_step=0 warns and is ignored', {
  params: { min: 0, max: 10, markers: 'labels', marker_step: 0 },
  async run(ctx, assert) {
    assert(/marker_step/.test((await ctx.text(ctx.sel.message)) || ''), 'warning mentions marker_step');
    assert.eq(await ctx.count(ctx.sel.pipLabel), 11, 'labels at every step');
  }
});

add('2.3: reverse=yes puts max on the left (what min > max was meant to do)', {
  params: { min: 0, max: 100, step: 1, reverse: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    await ctx.clickTrackAt(0.1);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '90', 'value at 10% from the left');
  }
});

add('2.3: reverse=yes keeps min_label under min (now on the right)', {
  params: { min: 0, max: 100, reverse: 'yes', min_label: 'Low', max_label: 'High' },
  async run(ctx, assert) {
    const track = await ctx.box(ctx.sel.track);
    const low = await ctx.page.evaluate(() => { const n = Array.from(document.querySelectorAll('.noUi-value')).find(e => e.textContent === 'Low'); const r = n.getBoundingClientRect(); return { left: r.left, right: r.right }; });
    const high = await ctx.page.evaluate(() => { const n = Array.from(document.querySelectorAll('.noUi-value')).find(e => e.textContent === 'High'); const r = n.getBoundingClientRect(); return { left: r.left, right: r.right }; });
    assert(low.left > track.x + track.width / 2, 'Low is on the right half');
    assert(high.right < track.x + track.width / 2, 'High is on the left half');
    assert(low.right <= track.x + track.width + 1, 'Low stays inside the track width');
    assert(high.left >= track.x - 1, 'High stays inside the track width');
  }
});

// Each numeric pip label sits centred on its own tick. On a reversed scale
// noUiSlider places pips with right: X%, so a centring transform written for
// left: X% pushes every label one width to the left and the max label off the
// field (device pass 14 Dec, item 14).
const labelTickOffsets = ctx => ctx.page.evaluate(() => {
  const out = [];
  const ticks = Array.from(document.querySelectorAll('.noUi-marker-large'));
  Array.from(document.querySelectorAll('.noUi-value')).forEach(v => {
    const t = ticks.find(m => m.getAttribute('style') === v.getAttribute('style'));
    if (!t) return;
    const vr = v.getBoundingClientRect(), tr = t.getBoundingClientRect();
    out.push({ text: v.textContent, offset: Math.round((vr.left + vr.width / 2) - (tr.left + tr.width / 2)), left: vr.left, right: vr.right });
  });
  return { out, width: document.documentElement.clientWidth };
});

add('2.3: reverse=yes centres every number label on its tick (device pass item 14)', {
  params: { min: 0, max: 100, reverse: 'yes', markers: 'labels', marker_step: 50 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const { out, width } = await labelTickOffsets(ctx);
    assert.eq(out.map(o => o.text).sort().join(' '), '0 100 50', 'labels found next to their ticks');
    out.forEach(o => assert(Math.abs(o.offset) <= 1, `label ${o.text} centred on its tick (offset ${o.offset}px)`));
    out.forEach(o => assert(o.left >= 0 && o.right <= width, `label ${o.text} inside the page (${Math.round(o.left)}..${Math.round(o.right)} of ${width})`));
  }
});

add('2.3: left-to-right number labels stay centred on their ticks (control for the reverse fix)', {
  params: { min: 0, max: 100, markers: 'labels', marker_step: 50 },
  async run(ctx, assert) {
    const { out } = await labelTickOffsets(ctx);
    assert.eq(out.length, 3, 'labels found next to their ticks');
    out.forEach(o => assert(Math.abs(o.offset) <= 1, `label ${o.text} centred on its tick (offset ${o.offset}px)`));
  }
});

// iOS Collect's WebView runs data detection: on a 0-10 scale with labels it read
// the tick numbers as one phone number and drew them as blue underlined links
// (device pass, 14 Dec 2026). WebKit marks those links x-apple-data-detectors;
// inside the slider they must look and behave like the plain numbers.
add('2.3: iOS phone-number links on tick numbers and the readout look and act like plain text', {
  params: { min: 0, max: 10, markers: 'labels', display_value: 'yes' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.7);
    const r = await ctx.page.evaluate(() => {
      const wrap = el => { const a = document.createElement('a'); a.href = 'tel:012345678910'; a.setAttribute('x-apple-data-detectors', 'true'); a.setAttribute('x-apple-data-detectors-type', 'telephone'); a.textContent = el.textContent; el.textContent = ''; el.appendChild(a); return a; };
      const v = document.querySelector('.noUi-value'); const plain = getComputedStyle(v).color;
      const a = wrap(v); const cs = getComputedStyle(a);
      const ro = document.getElementById('slider-value'); const roPlain = getComputedStyle(ro).color;
      const b = wrap(ro); const bs = getComputedStyle(b);
      return { plain, color: cs.color, deco: cs.textDecorationLine, pe: cs.pointerEvents, roPlain, roColor: bs.color, roDeco: bs.textDecorationLine, roPe: bs.pointerEvents };
    });
    assert.eq(r.color, r.plain, 'tick-number link colour');
    assert.eq(r.deco, 'none', 'tick-number link underline');
    assert.eq(r.pe, 'none', 'tick-number link takes no taps');
    assert.eq(r.roColor, r.roPlain, 'readout link colour');
    assert.eq(r.roDeco, 'none', 'readout link underline');
    assert.eq(r.roPe, 'none', 'readout link takes no taps');
  }
});

add('2.3: an engine exception is caught and reported, not thrown', {
  params: { min: 0, max: 'Infinity' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(((await ctx.text(ctx.sel.message)) || '').length > 0, 'a message is shown');
  }
});

// ---------------------------------------------------------------------------
// 2.4 — touch-gesture capture (drags read as page swipes)
// What the harness can prove: a real touch drag moves the handle; touchstart
// does not bubble past the slider; touchmove is default-prevented; touch-action
// is none. Whether Collect's native swipe still wins is for the device pass.
// ---------------------------------------------------------------------------

add('2.4: a touch drag on the track stores the value at release', {
  params: { min: 0, max: 100, step: 1 },
  async run(ctx, assert) {
    await ctx.touchDrag(0.1, 0.7);
    assert.noErrors(ctx.errors);
    const a = await ctx.lastAnswer();
    assert(a && Math.abs(Number(a.value) - 70) <= 2, 'stored value near 70, got ' + JSON.stringify(a));
  }
});

add('2.4: touchstart on the slider does not bubble to the document (page-swipe detectors never see it)', {
  params: { min: 0, max: 100 },
  async run(ctx, assert) {
    await ctx.page.evaluate(() => {
      window.__seen = { touchstart: 0, touchmove: 0, pointerdown: 0, touchmovePrevented: null };
      document.addEventListener('touchstart', () => { window.__seen.touchstart++; });
      document.addEventListener('pointerdown', () => { window.__seen.pointerdown++; });
      document.addEventListener('touchmove', () => { window.__seen.touchmove++; });
      // capture-phase listener runs first; keep the event object to inspect defaultPrevented afterwards
      document.addEventListener('touchmove', e => { window.__lastMove = e; }, true);
    });
    await ctx.touchDrag(0.2, 0.6);
    const seen = await ctx.page.evaluate(() => ({ ...window.__seen, touchmovePrevented: window.__lastMove ? window.__lastMove.defaultPrevented : null }));
    assert.eq(seen.touchstart, 0, 'document-level touchstart listeners called');
    assert.eq(seen.pointerdown, 0, 'document-level pointerdown listeners called');
    assert.eq(seen.touchmovePrevented, true, 'touchmove default prevented');
  }
});

add('2.4: touch-action is none on the slider', {
  params: { min: 0, max: 100 },
  async run(ctx, assert) {
    assert.eq(await ctx.style(ctx.sel.track, 'touchAction'), 'none', 'touch-action');
  }
});

add('2.4: a touch tap on the track stores that value', {
  params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.tapTrackAt(0.6);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add('2.4: mouse drag still works after gesture capture', {
  params: { min: 0, max: 100 },
  async run(ctx, assert) {
    await ctx.dragTrack(0.0, 0.5);
    const a = await ctx.lastAnswer();
    assert(a && Math.abs(Number(a.value) - 50) <= 1, 'stored value near 50, got ' + JSON.stringify(a));
  }
});

add('2.4: a read-only slider does not capture touch gestures', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '5' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await ctx.page.evaluate(() => { window.__seen = 0; document.addEventListener('touchstart', () => { window.__seen++; }); });
    await ctx.touchDrag(0.2, 0.6);
    assert.eq(await ctx.page.evaluate(() => window.__seen), 1, 'document-level touchstart listeners called');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls');
  }
});

// Web forms (seen on a SurveyCTO 2.86.1 test server) run swipe.js inside the plug-in
// frame: touchstart/touchmove/touchend listeners in the CAPTURE phase on the
// plug-in's document, so they fire before the slider's own listeners and
// stopPropagation cannot hold them back. A horizontal move over 75 px turns the
// page unless the touch started inside an element with class "noSwipe" (or the
// plug-in called setGestureControl(true), 2.86+ only). This model copies that rule.
const installWebSwipeModel = ctx => ctx.page.evaluate(() => {
  window.__turns = 0;
  let x0 = null, dx = 0, dy = 0, y0 = null;
  const ok = e => !(e.target.closest && e.target.closest('.noSwipe'));
  document.addEventListener('touchstart', e => { x0 = null; if (ok(e)) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = dy = 0; } }, true);
  document.addEventListener('touchmove', e => { if (x0 !== null && ok(e)) { dx = x0 - e.touches[0].clientX; dy = y0 - e.touches[0].clientY; } }, true);
  document.addEventListener('touchend', e => { if (x0 !== null && ok(e) && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 75) window.__turns++; x0 = null; }, true);
});
const touchDragOn = async (ctx, selector, dxPx) => {
  const b = await ctx.page.locator(selector).first().boundingBox();
  const x = b.x + 20, y = b.y + b.height / 2;
  const client = await ctx.page.context().newCDPSession(ctx.page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dxPx * i / 6, y }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
  await ctx.page.waitForTimeout(150);
};

add('2.4: web forms: a touch drag on the slider does not turn the page (swipe.js capture listeners, noSwipe)', {
  params: { min: 0, max: 100, markers: 'labels', marker_step: 25 },
  async run(ctx, assert) {
    await installWebSwipeModel(ctx);
    await ctx.touchDrag(0.1, 0.8);
    await ctx.touchDrag(0.8, 0.2);
    assert.eq(await ctx.page.evaluate(() => window.__turns), 0, 'page turns from drags on the track');
    const a = await ctx.lastAnswer();
    assert(a && Math.abs(Number(a.value) - 20) <= 2, 'the slider still got the drag, stored ' + JSON.stringify(a));
  }
});

add('2.4: web forms: a swipe on the question label still turns the page', {
  params: { min: 0, max: 100 },
  async run(ctx, assert) {
    await installWebSwipeModel(ctx);
    await touchDragOn(ctx, '.label', 200);
    assert.eq(await ctx.page.evaluate(() => window.__turns), 1, 'page turns from a swipe on the label');
  }
});

add('2.4: web forms: a swipe across a read-only slider turns the page', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '5' }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    await installWebSwipeModel(ctx);
    await ctx.touchDrag(0.1, 0.8);
    assert.eq(await ctx.page.evaluate(() => window.__turns), 1, 'page turns from a swipe on a read-only slider');
  }
});

// capture='yes' (2.8.4): opt-in to the host's setGestureControl (Collect and web
// forms 2.86+), so a fast flick on the slider cannot turn the page in Android
// Collect, where the host takes flicks before the plug-in sees them (device pass
// 14 Dec 2026). Opt-in because it also stops swipes and the long-press menu on
// the question label, which is inside the plug-in.
add('2.4: capture=yes asks a 2.86 host for gesture control once, on load', {
  host: { gestureControl: true }, params: { min: 0, max: 10, capture: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[true]', 'setGestureControl calls');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message under the slider');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
  }
});

add('2.4: without capture the slider never calls setGestureControl', {
  host: { gestureControl: true }, params: { min: 0, max: 10 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[]', 'setGestureControl calls');
  }
});

add("2.4: capture='no' leaves gestures with the form", {
  host: { gestureControl: true }, params: { min: 0, max: 10, capture: 'no' },
  async run(ctx, assert) {
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[]', 'setGestureControl calls');
  }
});

add('2.4: capture=YES is not case sensitive', {
  host: { gestureControl: true }, params: { min: 0, max: 10, capture: 'YES' },
  async run(ctx, assert) {
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[true]', 'setGestureControl calls');
  }
});

add('2.4: capture=yes on a read-only slider leaves gestures with the form', {
  host: { gestureControl: true }, fieldProperties: { READONLY: true, CURRENT_ANSWER: '5' }, params: { min: 0, max: 10, capture: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[]', 'setGestureControl calls');
  }
});

add('2.4: capture=yes on a host older than 2.86 still works and notes it in the console', {
  params: { min: 0, max: 10, capture: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(await ctx.exists(ctx.sel.track), 'slider still shown');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'nothing shown to the respondent');
    assert(ctx.consoleWarnings.some(w => /^slider: capture='yes' needs SurveyCTO 2\.86/.test(w)), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
    await ctx.clickTrackAt(0.5);
    assert.eq(((await ctx.lastAnswer()) || {}).value, '5', 'stored after a click');
  }
});

add("2.4: capture is a known parameter, and 'lock_swipe' suggests it", {
  params: { min: 0, max: 10, lock_swipe: 'yes' },
  async run(ctx, assert) {
    const msg = (await ctx.text(ctx.sel.message)) || '';
    assert(/unknown parameter 'lock_swipe' \(did you mean 'capture'\?\)/.test(msg), 'suggestion, got ' + msg);
    assert(/Known parameters: .*capture/.test(msg), 'capture listed as known, got ' + msg);
  }
});

// ---------------------------------------------------------------------------
// 2.5 — start position and the unset state; a required field answered at min
// ---------------------------------------------------------------------------

add('2.5: start=mid rests the handle at the midpoint and stores nothing', {
  params: { min: 0, max: 100, start: 'mid' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(await ctx.eval(ctx.sel.engineValue), '50', 'engine value');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('2.5: start=max rests the handle at max', {
  params: { min: 0, max: 100, start: 'max' },
  async run(ctx, assert) {
    assert.eq(await ctx.eval(ctx.sel.engineValue), '100', 'engine value');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('2.5: start=<number> rests the handle at that value', {
  params: { min: 0, max: 100, start: 30 },
  async run(ctx, assert) {
    assert.eq(await ctx.eval(ctx.sel.engineValue), '30', 'engine value');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
  }
});

add('2.5: start=none hides the handle and stores nothing until the first touch', {
  params: { min: 0, max: 10, start: 'none' },
  async run(ctx, assert) {
    assert(!(await ctx.visible(ctx.sel.handle)), 'handle hidden on load');
    assert.eq((await ctx.answers()).length, 0, 'setAnswer calls on load');
    await ctx.tapTrackAt(0.6);
    assert(await ctx.visible(ctx.sel.handle), 'handle visible after the tap');
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'stored value');
  }
});

add('2.5: start=none with a touch-and-slide stores the release value', {
  params: { min: 0, max: 100, start: 'none' },
  async run(ctx, assert) {
    await ctx.touchDrag(0.2, 0.6);
    const a = await ctx.lastAnswer();
    assert(a && Math.abs(Number(a.value) - 60) <= 2, 'stored value near 60, got ' + JSON.stringify(a));
    assert(await ctx.visible(ctx.sel.handle), 'handle visible after the drag');
  }
});

add('2.5: start=none with display_value shows no readout until touched', {
  params: { min: 0, max: 10, start: 'none', display_value: 'yes' },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.readout)) || '', '', 'readout on load');
    await ctx.tapTrackAt(0.3);
    assert.eq(await ctx.text(ctx.sel.readout), '3', 'readout after tap');
  }
});

add('2.5: start=none, required=yes: tapping the leftmost position stores min (required at min)', {
  fieldProperties: { REQUIREDMESSAGE: 'Slide at least once' },
  params: { min: 0, max: 7, start: 'none' },
  async run(ctx, assert) {
    await ctx.tapTrackAt(0.0);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '0', 'stored value');
    assert.eq(a && a.type, 'string', 'answer type');
  }
});

add('2.5: required=yes, default start: tapping the handle resting at min stores min (required at min)', {
  fieldProperties: { REQUIREDMESSAGE: 'Slide at least once' },
  params: { min: 0, max: 7 },
  async run(ctx, assert) {
    assert.eq((await ctx.answers()).length, 0, 'nothing stored before the tap');
    const b = await ctx.box(ctx.sel.handle);
    await ctx.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await ctx.wait(150);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '0', 'stored value');
  }
});

add('2.5: start=none: clearAnswer hides the handle again', {
  fieldProperties: { CURRENT_ANSWER: '4' }, params: { min: 0, max: 10, start: 'none' },
  async run(ctx, assert) {
    assert(await ctx.visible(ctx.sel.handle), 'handle visible with a stored answer');
    await ctx.call('clearAnswer');
    assert(!(await ctx.visible(ctx.sel.handle)), 'handle hidden after clear');
  }
});

add('2.5: start=none: focusing the slider reveals the handle for keyboard users', {
  params: { min: 0, max: 10, start: 'none' },
  async run(ctx, assert) {
    await ctx.page.locator('.scto-slider').focus();
    await ctx.wait(100);
    assert(await ctx.visible(ctx.sel.handle), 'handle visible after focus');
    assert.eq((await ctx.answers()).length, 0, 'nothing stored by focusing');
    await ctx.page.keyboard.press('ArrowRight');
    await ctx.wait(150);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '1', 'stored value after ArrowRight');
  }
});

add('2.5: an unknown start word warns and falls back to min', {
  params: { min: 0, max: 10, start: 'somewhere' },
  async run(ctx, assert) {
    assert(/start/.test((await ctx.text(ctx.sel.message)) || ''), 'warning mentions start');
    assert.eq(await ctx.eval(ctx.sel.engineValue), '0', 'engine value');
  }
});

add('2.5: a start outside the range warns and is clamped', {
  params: { min: 0, max: 10, start: 200 },
  async run(ctx, assert) {
    assert(/start/.test((await ctx.text(ctx.sel.message)) || ''), 'warning mentions start');
    assert.eq(await ctx.eval(ctx.sel.engineValue), '10', 'engine value');
  }
});

add('2.5: hide_thumb=1 is an alias of start=none', {
  params: { min: 0, max: 10, hide_thumb: 1, display_value: 'yes' },
  async run(ctx, assert) {
    assert(!(await ctx.visible(ctx.sel.handle)), 'handle hidden on load');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'no warning for hide_thumb');
  }
});

// ---------------------------------------------------------------------------
// 2.6 — label wrapping on narrow screens
// ---------------------------------------------------------------------------

const visibleLabelBoxes = ctx => ctx.page.evaluate(() =>
  Array.from(document.querySelectorAll('.noUi-value'))
    .filter(e => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden'; })
    .map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height }; }));

const overlaps = boxes => {
  const sorted = boxes.slice().sort((a, b) => a.left - b.left);
  const out = [];
  for (let i = 1; i < sorted.length; i++) if (sorted[i].left < sorted[i - 1].right) out.push(sorted[i - 1].text + '/' + sorted[i].text);
  return out;
};

add('2.6: long end labels wrap inside the field instead of clipping', {
  params: { min: 0, max: 10, min_label: 'Woman decides independently', max_label: 'Husband decides independently' },
  async run(ctx, assert) {
    const field = await ctx.box('#scto-slider-field');
    const boxes = await visibleLabelBoxes(ctx);
    const low = boxes.find(b => /Woman/.test(b.text)), high = boxes.find(b => /Husband/.test(b.text));
    assert(low && high, 'both labels visible');
    assert(low.left >= field.x - 1 && high.right <= field.x + field.width + 1, 'labels stay inside the field');
    assert(low.height > 20 && high.height > 20, 'labels wrap onto more than one line');
    assert(low.right + 2 <= high.left, 'the two labels do not overlap');
  }
});

add('2.6: the field reserves vertical space for wrapped labels', {
  params: { min: 0, max: 10, display_value: 'yes', min_label: 'Woman decides independently', max_label: 'Husband decides independently' },
  async run(ctx, assert) {
    const boxes = await visibleLabelBoxes(ctx);
    const labelBottom = Math.max(...boxes.map(b => b.bottom));
    const readout = await ctx.box(ctx.sel.readout);
    assert(readout.y >= labelBottom - 1, 'readout sits below the wrapped labels (readout.y=' + readout.y + ', labelBottom=' + labelBottom + ')');
  }
});

add('2.6: numbers that would collide with text end labels are hidden, ends kept', {
  params: { min: 1, max: 10, markers: 'labels', min_label: 'Very unconfident', max_label: 'Very confident' },
  async run(ctx, assert) {
    const boxes = await visibleLabelBoxes(ctx);
    const texts = boxes.map(b => b.text);
    assert(texts[0] === 'Very unconfident' && texts[texts.length - 1] === 'Very confident', 'ends kept, got ' + texts.join('|'));
    assert(texts.length < 10 && texts.length > 2, 'some numbers hidden, some kept: ' + texts.join('|'));
    assert.eq(overlaps(boxes).length, 0, 'overlapping label pairs ' + JSON.stringify(overlaps(boxes)));
    assert.eq(await ctx.count(ctx.sel.pipMark), 10, 'all ticks still present');
  }
});

add('2.6: dense numeric labels are thinned so none overlap (0-100 at step 1)', {
  params: { min: 0, max: 100, step: 1, markers: 'labels' },
  async run(ctx, assert) {
    const boxes = await visibleLabelBoxes(ctx);
    const texts = boxes.map(b => b.text);
    assert(texts.length > 2 && texts.length < 101, 'thinned: ' + texts.length + ' visible');
    assert(texts.includes('0') && texts.includes('100'), 'ends kept');
    assert.eq(overlaps(boxes).length, 0, 'overlapping label pairs ' + JSON.stringify(overlaps(boxes).slice(0, 5)));
    assert.eq(await ctx.count(ctx.sel.pipMark), 101, 'all ticks still present');
  }
});

add('2.6: labels are re-laid out when the screen size changes', {
  params: { min: 0, max: 100, step: 1, markers: 'labels', marker_step: 5 },
  async run(ctx, assert) {
    await ctx.page.setViewportSize({ width: 640, height: 600 });
    await ctx.wait(250);
    const wide = (await visibleLabelBoxes(ctx)).length;
    await ctx.page.setViewportSize({ width: 300, height: 600 });
    await ctx.wait(250);
    const narrow = (await visibleLabelBoxes(ctx)).length;
    assert(wide === 21, 'all 21 labels fit at 640px, got ' + wide);
    assert(narrow < wide, 'fewer labels at 300px (' + narrow + ' < ' + wide + ')');
    assert.eq(overlaps(await visibleLabelBoxes(ctx)).length, 0, 'no overlaps at 300px');
  }
});

// ---------------------------------------------------------------------------
// 2.7 — value_position; display_value semantics
// ---------------------------------------------------------------------------

add('2.7: value_position=above shows the value above the handle after interaction', {
  params: { min: 0, max: 10, display_value: 'yes', value_position: 'above' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert(!(await ctx.visible('.noUi-tooltip')), 'no value shown before interaction');
    await ctx.clickTrackAt(0.6);
    assert(await ctx.visible('.noUi-tooltip'), 'tooltip visible after tap');
    assert.eq(await ctx.text('.noUi-tooltip'), '6', 'tooltip text');
    const tip = await ctx.box('.noUi-tooltip'), handle = await ctx.box(ctx.sel.handle);
    assert(tip.y + tip.height <= handle.y + 1, 'tooltip sits above the handle');
    assert.eq((await ctx.text(ctx.sel.readout)) || '', '', 'no readout below');
  }
});

add('2.7: value_position=above with a stored answer shows it on load', {
  fieldProperties: { CURRENT_ANSWER: '5' }, params: { min: 0, max: 10, display_value: 'yes', value_position: 'above' },
  async run(ctx, assert) {
    assert(await ctx.visible('.noUi-tooltip'), 'tooltip visible');
    assert.eq(await ctx.text('.noUi-tooltip'), '5', 'tooltip text');
  }
});

add('2.7: value_position=below (default) keeps the readout under the track', {
  params: { min: 0, max: 10, display_value: 'yes', value_position: 'below' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.eq(await ctx.text(ctx.sel.readout), '6', 'readout');
    assert.eq(await ctx.count('.noUi-tooltip'), 0, 'no tooltip element');
  }
});

add('2.7: value_position alone turns the value display on', {
  params: { min: 0, max: 10, value_position: 'above' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.6);
    assert.eq(await ctx.text('.noUi-tooltip'), '6', 'tooltip text');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'no warning');
  }
});

add('2.7: an unknown value_position warns and falls back to below', {
  params: { min: 0, max: 10, display_value: 'yes', value_position: 'left' },
  async run(ctx, assert) {
    assert(/value_position/.test((await ctx.text(ctx.sel.message)) || ''), 'warning mentions value_position');
    await ctx.clickTrackAt(0.6);
    assert.eq(await ctx.text(ctx.sel.readout), '6', 'readout below');
  }
});

add('2.7: value_position=above with start=none shows nothing until touched', {
  params: { min: 0, max: 10, value_position: 'above', start: 'none' },
  async run(ctx, assert) {
    assert(!(await ctx.visible('.noUi-tooltip')), 'no tooltip before touch');
    await ctx.tapTrackAt(0.3);
    assert.eq(await ctx.text('.noUi-tooltip'), '3', 'tooltip after tap');
  }
});

add('2.7: clearAnswer hides the value above the handle', {
  fieldProperties: { CURRENT_ANSWER: '5' }, params: { min: 0, max: 10, value_position: 'above' },
  async run(ctx, assert) {
    await ctx.call('clearAnswer');
    assert(!(await ctx.visible('.noUi-tooltip')), 'tooltip hidden after clear');
  }
});

add('2.7: read-only with value_position=above shows the stored value', {
  fieldProperties: { READONLY: true, CURRENT_ANSWER: '7' }, params: { min: 0, max: 10, value_position: 'above' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(await ctx.text('.noUi-tooltip'), '7', 'tooltip text');
  }
});

// ---------------------------------------------------------------------------
// 2.8 — value_images
// ---------------------------------------------------------------------------

const imgSrc = ctx => ctx.page.evaluate(() => { const i = document.querySelector('.scto-value-image'); if (!i) return null; const cs = getComputedStyle(i); return cs.display === 'none' || !i.getAttribute('src') ? '' : i.getAttribute('src'); });

add('2.8: value_images swaps the image by value band', {
  params: { min: 0, max: 10, value_images: '0-3:sad.png, 4-6:neutral.png, 7-10:happy.png' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    await ctx.clickTrackAt(0.6); assert.eq(await imgSrc(ctx), 'neutral.png', 'image at 6');
    await ctx.clickTrackAt(0.9); assert.eq(await imgSrc(ctx), 'happy.png', 'image at 9');
    await ctx.clickTrackAt(0.1); assert.eq(await imgSrc(ctx), 'sad.png', 'image at 1');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'no warning');
  }
});

// Android Collect sizes the plug-in's WebView to its content, so viewport units
// resolve to 0 there: with max-height: 40vh the image was capped at 0 px and
// never showed (device pass 14 Dec 2026, Pixel 10 Pro XL, Collect 2.86; probe
// read computed max-height 0px, image loaded 160x160). The image's size must not
// depend on the viewport height.
add('2.8: value_images image keeps its size in a very short viewport (Android Collect)', {
  params: { min: 0, max: 10, value_images: 'min-max:face-sad.png' },
  async run(ctx, assert) {
    const before = ctx.page.viewportSize();
    await ctx.clickTrackAt(0.5);
    await ctx.page.setViewportSize({ width: before.width, height: 40 });
    try {
      await ctx.page.waitForFunction(() => { const i = document.querySelector('.scto-value-image'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 3000 });
      const r = await ctx.page.evaluate(() => { const i = document.querySelector('.scto-value-image'); const b = i.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), nat: i.naturalHeight, maxH: getComputedStyle(i).maxHeight }; });
      assert.eq(r.nat, 160, 'the 160 px face loaded');
      assert.eq(r.h, 160, 'rendered height (max-height ' + r.maxH + ')');
      assert.eq(r.w, 160, 'rendered width');
    } finally {
      await ctx.page.setViewportSize(before);
    }
  }
});

add('2.8: value_images shows no image before the first interaction', {
  params: { min: 0, max: 10, value_images: '0-3:sad.png, 4-6:neutral.png, 7-10:happy.png' },
  async run(ctx, assert) {
    assert.eq(await imgSrc(ctx), '', 'no image on load');
  }
});

add('2.8: value_images shows the image for a stored answer on load', {
  fieldProperties: { CURRENT_ANSWER: '8' }, params: { min: 0, max: 10, value_images: '0-3:sad.png, 4-6:neutral.png, 7-10:happy.png' },
  async run(ctx, assert) {
    assert.eq(await imgSrc(ctx), 'happy.png', 'image on load');
  }
});

add('2.8: value_images accepts open-ended and single-value bands', {
  params: { min: 0, max: 10, value_images: 'min-3:low.png, 5:five.png, 7-:high.png' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.0); assert.eq(await imgSrc(ctx), 'low.png', 'image at 0');
    await ctx.clickTrackAt(0.5); assert.eq(await imgSrc(ctx), 'five.png', 'image at 5');
    await ctx.clickTrackAt(0.6); assert.eq(await imgSrc(ctx), '', 'no image at 6 (no band)');
    await ctx.clickTrackAt(1.0); assert.eq(await imgSrc(ctx), 'high.png', 'image at 10');
  }
});

add('2.8: value_images with a negative scale reads a leading minus as a sign', {
  params: { min: -5, max: 5, value_images: '-5--1:neg.png, 0:zero.png, 1-max:pos.png' },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'no warning');
    await ctx.clickTrackAt(0.0); assert.eq(await imgSrc(ctx), 'neg.png', 'image at -5');
    await ctx.clickTrackAt(0.5); assert.eq(await imgSrc(ctx), 'zero.png', 'image at 0');
    await ctx.clickTrackAt(1.0); assert.eq(await imgSrc(ctx), 'pos.png', 'image at 5');
  }
});

add('2.8: value_images works with decimal bands', {
  fieldProperties: { FIELDTYPE: 'decimal' }, params: { min: 0, max: 1, step: 0.1, value_images: '0-0.5:a.png, 0.6-1:b.png' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.57); assert.eq(await imgSrc(ctx), 'b.png', 'image at 0.6');
    await ctx.clickTrackAt(0.2); assert.eq(await imgSrc(ctx), 'a.png', 'image at 0.2');
  }
});

add('2.8: a malformed value_images entry warns and the rest still work', {
  params: { min: 0, max: 10, value_images: '0-3:sad.png, oops, 7-10:happy.png' },
  async run(ctx, assert) {
    assert(/value_images/.test((await ctx.text(ctx.sel.message)) || ''), 'warning mentions value_images');
    await ctx.clickTrackAt(0.9); assert.eq(await imgSrc(ctx), 'happy.png', 'image at 9');
  }
});

add('2.8: the value image sits above the track', {
  fieldProperties: { CURRENT_ANSWER: '8' }, params: { min: 0, max: 10, value_images: '7-10:happy.png' },
  async run(ctx, assert) {
    const img = await ctx.box('.scto-value-image'), track = await ctx.box(ctx.sel.track);
    assert(img && track && img.y + img.height <= track.y, 'image above the track');
  }
});

add('2.8: the value image follows a touch-and-slide and clearAnswer hides it', {
  params: { min: 0, max: 100, value_images: '0-49:low.png, 50-100:high.png' },
  async run(ctx, assert) {
    await ctx.touchDrag(0.1, 0.8);
    assert.eq(await imgSrc(ctx), 'high.png', 'image after the drag');
    await ctx.call('clearAnswer');
    assert.eq(await imgSrc(ctx), '', 'no image after clear');
  }
});

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

// 1.x (Slider Pips) marked every step up to 100 steps and every
// floor(steps * 0.05)-th step above that: about 21 markers, with no message.
const every = (from, by, n) => Array.from({ length: n }, (_, i) => String(from + i * by)).join('|');

add('guard: markers=labels with 100,000 steps shows 21 markers as 1.x did, and no message (B1)', {
  fieldProperties: { FIELDTYPE: 'decimal' }, params: { min: 0, max: 100, step: 0.001, markers: 'labels' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
    assert.eq(await ctx.count(ctx.sel.pipMark), 21, 'markers');
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), every(0, 5, 21), 'labels');
    await ctx.clickTrackAt(0.5);
    assert((await ctx.lastAnswer()) !== null, 'slider still works');
  }
});

add('guard: a tiny marker_step is ignored, with a console note only', {
  params: { min: 0, max: 100, markers: 'labels', marker_step: 0.001 },
  async run(ctx, assert) {
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: marker_step/.test(w)), 'console note on marker_step, got ' + JSON.stringify(ctx.consoleWarnings));
    assert.eq(await ctx.count(ctx.sel.pipMark), 101, 'falls back to a marker per step');
  }
});

add('B1: markers=yes on 0-200 shows 21 ticks as 1.x did, no text, no message', {
  params: { min: 0, max: 200, markers: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq(await ctx.count(ctx.sel.pipMark), 21, 'ticks');
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).filter(Boolean).length, 0, 'visible label texts');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
  }
});

add('B1: markers=labels on 0-1000 shows 21 labels ending at 1000, no message', {
  params: { min: 0, max: 1000, markers: 'labels' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), every(0, 50, 21), 'labels');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
  }
});

add('B1: markers=labels on 0-100 at step 0.1 shows labels 0 5 10 ... 100', {
  fieldProperties: { FIELDTYPE: 'decimal' }, params: { min: 0, max: 100, step: 0.1, markers: 'labels' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), every(0, 5, 21), 'labels');
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    await ctx.clickTrackAt(0.25);
    const a = await ctx.lastAnswer();
    assert(a && /^\d+(\.\d)?$/.test(String(a.value)), 'stored value keeps step 0.1 precision, got ' + (a && a.value));
  }
});

add('B1: 0-201 at step 2 is 100 whole steps, so every step is marked, as 1.x did', {
  params: { min: 0, max: 201, step: 2, markers: 'yes' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const n = await ctx.count(ctx.sel.pipMark);
    assert(n >= 101, 'a marker at every step (101 or more), got ' + n);
  }
});

add('B1: marker_step alone above the cap falls back to labels at the 1.x spacing, with a console note', {
  params: { min: 0, max: 10000, marker_step: 1 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: marker_step=1 would draw 10001 markers/.test(w)), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), every(0, 500, 21), 'labels');
  }
});

add('guard: the marker cap counts markers: marker_step=1 on 0-500 (501 markers) is ignored', {
  params: { min: 0, max: 500, markers: 'yes', marker_step: 1 },
  async run(ctx, assert) {
    assert(ctx.consoleWarnings.some(w => /^slider: marker_step=1 would draw 501 markers/.test(w)), 'console note counts 501, got ' + JSON.stringify(ctx.consoleWarnings));
    assert.eq(await ctx.count(ctx.sel.pipMark), 21, 'falls back to the 1.x spacing');
  }
});

add('guard: a marker_step drawing exactly 500 markers is kept', {
  params: { min: 0, max: 499, markers: 'yes', marker_step: 1 },
  async run(ctx, assert) {
    assert.eq(ctx.consoleWarnings.filter(w => /marker_step/.test(w)).length, 0, 'no marker_step note');
    assert.eq(await ctx.count(ctx.sel.pipMark), 500, 'markers');
  }
});

add('B1: an explicit marker_step above the 500-marker cap is ignored with a console note, and 1.x spacing applies', {
  params: { min: 0, max: 10000, markers: 'labels', marker_step: 1 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(ctx.consoleWarnings.some(w => /^slider: marker_step=1 would draw 10001 markers/.test(w)), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
    assert.eq((await ctx.texts(ctx.sel.pipLabel)).join('|'), every(0, 500, 21), 'labels');
  }
});

// ---------------------------------------------------------------------------
// S6: where a message lands. Visible under the slider: errors (min >= max,
// non-numeric min/max/step) and unknown parameter names.
// Console only (prefixed "slider:"): conditions 1.x accepted silently.
// ---------------------------------------------------------------------------

add('S6: an unknown parameter name is shown under the slider, not in the console', {
  params: { min: 0, max: 10, left_label: 'Low' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    const msg = (await ctx.text(ctx.sel.message)) || '';
    assert(/^Slider warning: unknown parameter 'left_label'/.test(msg), 'visible warning, got: ' + msg);
    assert(await ctx.visible(ctx.sel.message), 'message visible');
    assert(await ctx.visible(ctx.sel.track), 'slider still shown');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings');
  }
});

add('S6: conditions 1.x accepted go to the console only (step not dividing, fractional step on an integer field, unknown markers value)', {
  params: { min: 0, max: 10, step: 1.5, markers: 'true' },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'visible message');
    assert(!(await ctx.visible(ctx.sel.message)), 'message area hidden');
    assert.eq(ctx.consoleWarnings.length, 3, 'console warnings: ' + JSON.stringify(ctx.consoleWarnings));
    assert(ctx.consoleWarnings.every(w => /^slider: /.test(w)), 'every console warning is prefixed slider:');
    await ctx.clickTrackAt(0.62);
    const a = await ctx.lastAnswer();
    assert.eq(a && String(a.value), '6', 'slider still works at step 1.5');
  }
});

// ---------------------------------------------------------------------------
// Endpoint precision (2.8.7, independent review finding 2). When step does not
// divide the range, the last step to max is shorter. Values were formatted with
// the decimals of min and step only, so max itself was rounded on the way out:
// max=1.25 with step 0.1 stored and showed "1.3", and custom-slider-label
// with max=2.5 (step 1) stored "3". Every value sent to setAnswer must lie
// within min..max, on both names, by keyboard, tap, touch and mouse.
// ---------------------------------------------------------------------------
const NAMES = [['custom-slider-label', 'slider-label'], ['custom-slider', 'slider']];
const decimal = name => ({ FIELDTYPE: 'decimal', APPEARANCE: name });
const allAnswers = async ctx => (await ctx.answers()).map(a => a.value);
const withinRange = (vals, lo, hi) => vals.every(v => typeof v === 'string' && Number(v) >= lo && Number(v) <= hi);

for (const [appearance, short] of NAMES) {
  add(`endpoint (${short}): max=1.25, step=0.1: End, tap at the edge, touch and mouse drags past the end store 1.25, never 1.3`, {
    fieldProperties: decimal(appearance), params: { min: 0, max: 1.25, step: 0.1, markers: 'ends', display_value: 'yes' },
    async run(ctx, assert) {
      assert.noErrors(ctx.errors);
      assert.eq(JSON.stringify(await ctx.texts(ctx.sel.pipLabel)), '["0","1.25"]', 'end labels');
      await ctx.pressKey('End');
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'End');
      assert.eq(await ctx.text(ctx.sel.readout), '1.25', 'readout after End');
      await ctx.pressKey('Home');
      assert.eq(((await ctx.lastAnswer()) || {}).value, '0', 'Home');
      await ctx.tapTrackAt(0.999);
      const tap = ((await ctx.lastAnswer()) || {}).value;
      assert(tap === '1.25' || tap === '1.2', 'tap at 99.9% stores 1.2 or 1.25, got ' + tap);
      await ctx.touchDrag(0.3, 1.04);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'touch drag past the end');
      await ctx.pressKey('Home');
      await ctx.dragTrack(0.3, 1.04);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'mouse drag past the end');
      assert.eq(await ctx.text(ctx.sel.readout), '1.25', 'readout after the drag');
      const vals = await allAnswers(ctx);
      assert(withinRange(vals, 0, 1.25), 'every setAnswer argument is a string within 0..1.25, got ' + JSON.stringify(vals));
    }
  });

  add(`endpoint (${short}): min=0, max=2.5, step=1 stores 2.5 at the end, never 3`, {
    fieldProperties: decimal(appearance), params: { min: 0, max: 2.5, step: 1, markers: 'labels', display_value: 'yes' },
    async run(ctx, assert) {
      assert.noErrors(ctx.errors);
      assert.eq(JSON.stringify(await ctx.texts(ctx.sel.pipLabel)), '["0","1","2","2.5"]', 'labels: whole steps, then max');
      await ctx.pressKey('End');
      assert.eq(((await ctx.lastAnswer()) || {}).value, '2.5', 'End');
      await ctx.pressKey('Home');
      await ctx.touchDrag(0.3, 1.04);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '2.5', 'touch drag past the end');
      await ctx.clickTrackAt(0.5);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1', 'middle of the track snaps to a whole step');
      assert.eq(await ctx.text(ctx.sel.readout), '1', 'readout keeps whole numbers');
      const vals = await allAnswers(ctx);
      assert(withinRange(vals, 0, 2.5), 'every setAnswer argument within 0..2.5, got ' + JSON.stringify(vals));
    }
  });

  add(`endpoint (${short}): reverse=yes, max=1.25, step=0.1: drag past the left end stores 1.25; left label 1.25`, {
    fieldProperties: decimal(appearance), params: { min: 0, max: 1.25, step: 0.1, markers: 'ends', display_value: 'yes', reverse: 'yes' },
    async run(ctx, assert) {
      assert.noErrors(ctx.errors);
      const labels = await ctx.page.evaluate(() => Array.from(document.querySelectorAll('.noUi-value')).map(e => ({ t: e.textContent, x: e.getBoundingClientRect().left })).sort((a, b) => a.x - b.x).map(e => e.t));
      assert.eq(JSON.stringify(labels), '["1.25","0"]', 'labels left to right');
      await ctx.touchDrag(0.7, -0.04);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'touch drag past the left end');
      await ctx.dragTrack(0.9, 0.5);
      await ctx.dragTrack(0.7, -0.04);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'mouse drag past the left end');
      await ctx.pressKey('End');
      const end = ((await ctx.lastAnswer()) || {}).value;
      assert(end === '1.25' || end === '0', 'End goes to an endpoint, got ' + end);
      const vals = await allAnswers(ctx);
      assert(withinRange(vals, 0, 1.25), 'every setAnswer argument within 0..1.25, got ' + JSON.stringify(vals));
    }
  });

  add(`endpoint (${short}): evenly divisible control, max=2.5, step=0.5`, {
    fieldProperties: decimal(appearance), params: { min: 0, max: 2.5, step: 0.5, markers: 'ends', display_value: 'yes' },
    async run(ctx, assert) {
      assert.noErrors(ctx.errors);
      assert.eq(JSON.stringify(await ctx.texts(ctx.sel.pipLabel)), '["0","2.5"]', 'end labels');
      await ctx.pressKey('End');
      assert.eq(((await ctx.lastAnswer()) || {}).value, '2.5', 'End');
      await ctx.tapTrackAt(0.999);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '2.5', 'tap at 99.9%');
      await ctx.clickTrackAt(0.41);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '1', 'tap at 41%');
      assert.eq(ctx.consoleWarnings.length, 0, 'no console note for an evenly divisible range');
    }
  });
}

add('endpoint: a short final step is described in the console note', {
  fieldProperties: decimal('custom-slider-label'), params: { min: 0, max: 1.25, step: 0.1 },
  async run(ctx, assert) {
    assert(ctx.consoleWarnings.some(w => /^slider: step 0\.1 does not divide the range 0 to 1\.25 evenly; the last step before 1\.25 is 1\.2\.$/.test(w)), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
  }
});

// ---------------------------------------------------------------------------
// Number formatting. The answer is what 2.8.6 stored (rounded to the
// decimals of min and step), except that the engine exactly at min or max
// stores that bound as written, and a rounded value outside min..max stores
// the bound it passed. 2.8.6 rounded max = 1.26e-7 up to "1.3e-7", above max;
// 2.8.7 used max's decimals for every value ("0.4000000000000001").
// Each case runs under both names and in both directions: End and Home, a tap
// just inside the max end, and touch and mouse drags past the max end.
// ---------------------------------------------------------------------------
const formatCase = (label, params, c) => {
  for (const [appearance, short] of NAMES) {
    for (const rev of [false, true]) {
      const at = f => (rev ? 1 - f : f); // fraction of the way from min towards max
      add(`format (${short}${rev ? ', reverse' : ''}): ${label}`, {
        fieldProperties: decimal(appearance),
        params: { ...params, markers: 'ends', display_value: 'yes', ...(rev ? { reverse: 'yes' } : {}) },
        async run(ctx, assert) {
          assert.noErrors(ctx.errors);
          const lo = params.min, hi = params.max;
          const labels = (await ctx.texts(ctx.sel.pipLabel)).slice().sort((a, b) => Number(a) - Number(b));
          assert.eq(JSON.stringify([labels[0], labels[labels.length - 1]]), JSON.stringify([c.minText, c.maxText]), 'end labels');
          await ctx.pressKey('End');
          const end = ((await ctx.lastAnswer()) || {}).value;
          await ctx.pressKey('Home');
          const home = ((await ctx.lastAnswer()) || {}).value;
          assert.eq(JSON.stringify([end, home].sort()), JSON.stringify([c.minText, c.maxText].sort()), 'End and Home store the two exact endpoints');
          await ctx.tapTrackAt(at(0.999));
          const tap = ((await ctx.lastAnswer()) || {}).value;
          assert(c.nearMax.includes(tap), 'tap just inside the max end stores one of ' + JSON.stringify(c.nearMax) + ', got ' + tap);
          await ctx.clickTrackAt(at(0.3));
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.at30, 'click at 30% from min');
          await ctx.touchDrag(at(0.3), at(1.04));
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.maxText, 'touch drag past the max end');
          assert.eq(await ctx.text(ctx.sel.readout), c.maxText, 'readout after the touch drag');
          await ctx.clickTrackAt(at(0.3));
          await ctx.dragTrack(at(0.3), at(1.04));
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.maxText, 'mouse drag past the max end');
          await ctx.touchDrag(at(0.7), at(-0.04));
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.minText, 'touch drag past the min end');
          const vals = await allAnswers(ctx);
          assert(withinRange(vals, lo, hi), 'every setAnswer argument is a string within ' + lo + '..' + hi + ', got ' + JSON.stringify(vals));
          const bad = vals.filter(v => v !== c.minText && v !== c.maxText && !c.interior.test(v));
          assert.eq(JSON.stringify(bad), '[]', 'interior values rounded to the precision of min and step');
        }
      });
    }
  }
};

formatCase('min=0, max=0.000000126, step=0.00000001 never stores more than max (was "1.3e-7")',
  { min: 0, max: 0.000000126, step: 0.00000001 },
  { minText: '0', maxText: '1.26e-7', nearMax: ['1.2e-7', '1.26e-7'], at30: '4e-8', interior: /^\d(\.\d)?e-[78]$/ });

formatCase('min=0, max=1.2345678901234567, step=0.1: interior values keep one decimal (30% is "0.4", not "0.4000000000000001")',
  { min: 0, max: 1.2345678901234567, step: 0.1 },
  { minText: '0', maxText: '1.2345678901234567', nearMax: ['1.2', '1.2345678901234567'], at30: '0.4', interior: /^[01](\.\d)?$/ });

formatCase('min=-5, max=-1.25, step=0.1: negative range keeps exact ends and one-decimal steps',
  { min: -5, max: -1.25, step: 0.1 },
  { minText: '-5', maxText: '-1.25', nearMax: ['-1.3', '-1.25'], at30: '-3.9', interior: /^-[1-5](\.\d)?$/ });

// 2.8.9 refused configurations like the next one; 2.8.10 accepts everything
// 2.8.6 accepted. A scale of a billion by a billionth cannot hold every step
// in a double, but the ends are exact and every answer stays in range.
add('format: 0 to 1e9 by 1e-9 is accepted as in 2.8.6; the ends are exact and every answer is in range', {
  fieldProperties: decimal('custom-slider'), params: { min: 0, max: 1000000000, step: 0.000000001 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message');
    await ctx.pressKey('End');
    assert.eq(((await ctx.lastAnswer()) || {}).value, '1000000000', 'End');
    await ctx.pressKey('Home');
    assert.eq(((await ctx.lastAnswer()) || {}).value, '0', 'Home');
    await ctx.clickTrackAt(0.5);
    const vals = await allAnswers(ctx);
    assert(withinRange(vals, 0, 1000000000), 'every setAnswer argument within 0..1e9, got ' + JSON.stringify(vals));
  }
});

// The two guards. Rounding never pushes an answer out of range on its own
// (see the property test), so these force it: toFixed is replaced in the page.
add('format: guard: a rounded value above max is stored as max', {
  fieldProperties: decimal('custom-slider-label'), params: { min: 0, max: 10, step: 1 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    await ctx.page.evaluate(() => { Number.prototype.toFixed = function () { return String(Number(this) + 100); }; });
    await ctx.clickTrackAt(0.5);
    assert.eq(((await ctx.lastAnswer()) || {}).value, '10', 'stored');
  }
});

add('format: guard: a rounded value below min is stored as min', {
  fieldProperties: decimal('custom-slider-label'), params: { min: 0, max: 10, step: 1 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    await ctx.page.evaluate(() => { Number.prototype.toFixed = function () { return String(Number(this) - 100); }; });
    await ctx.clickTrackAt(0.5);
    assert.eq(((await ctx.lastAnswer()) || {}).value, '0', 'stored');
  }
});

add('format: guard: if toFixed throws, the engine number is stored as it is', {
  fieldProperties: decimal('custom-slider-label'), params: { min: 0, max: 1, step: 0.0001 },
  async run(ctx, assert) {
    assert.noErrors(ctx.errors);
    // Only the formatter asks for 4 decimals here (noUiSlider itself also uses toFixed).
    await ctx.page.evaluate(() => { const real = Number.prototype.toFixed; Number.prototype.toFixed = function (d) { if (d === 4) throw new RangeError('toFixed() digits argument must be between 0 and 20'); return real.call(this, d); }; });
    await ctx.clickTrackAt(0.5);
    const a = ((await ctx.lastAnswer()) || {}).value;
    const raw = await ctx.page.evaluate(() => String(document.querySelector('.noUi-target').noUiSlider.get(true)));
    assert.eq(a, raw, 'stored the engine number');
    assert(Number(a) > 0.4 && Number(a) < 0.6, 'a value near the middle, got ' + a);
    assert.noErrors(ctx.errors);
  }
});

// ---------------------------------------------------------------------------
// Counter-examples from the re-checks of 2.8.7, 2.8.8 and 2.8.9. Each case:
// Home, then clicks at fractions of the track measured from min, then End;
// both names, both directions. The answers are what 2.8.6 stored, except
// where 2.8.6 stored a value outside the range (the endpoint cases above).
// ---------------------------------------------------------------------------
const recheckCase = (label, fieldType, params, c) => {
  for (const [appearance, short] of NAMES) {
    for (const rev of [false, true]) {
      const at = f => (rev ? 1 - f : f);
      add(`re-check (${short}${rev ? ', reverse' : ''}): ${label}`, {
        fieldProperties: { FIELDTYPE: fieldType, APPEARANCE: appearance },
        params: { ...params, display_value: 'yes', ...(rev ? { reverse: 'yes' } : {}) },
        async run(ctx, assert) {
          assert.noErrors(ctx.errors);
          assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'message (2.8.6 accepted this configuration)');
          await ctx.pressKey('Home');
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.home, 'Home');
          for (const [f, want] of c.clicks) {
            await ctx.clickTrackAt(at(f));
            assert.eq(((await ctx.lastAnswer()) || {}).value, want, 'click at ' + Math.round(f * 1000) / 10 + '% from min');
          }
          await ctx.pressKey('End');
          assert.eq(((await ctx.lastAnswer()) || {}).value, c.end, 'End');
          const vals = await allAnswers(ctx);
          assert(withinRange(vals, params.min, params.max), 'every setAnswer argument within ' + params.min + '..' + params.max + ', got ' + JSON.stringify(vals));
        }
      });
    }
  }
};

recheckCase('decimal 0 to 1.25 by 0.1: 30% stores 0.4, End stores 1.25 (2.8.6 stored 1.3)', 'decimal',
  { min: 0, max: 1.25, step: 0.1 }, { home: '0', clicks: [[0.3, '0.4']], end: '1.25' });
recheckCase('decimal 0 to 2.5 by 1: 75% stores 2, End stores 2.5 (2.8.6 stored 3)', 'decimal',
  { min: 0, max: 2.5, step: 1 }, { home: '0', clicks: [[0.75, '2']], end: '2.5' });
recheckCase('decimal 0 to 0.000000126 by 0.00000001: 30% stores 4e-8, End stores 1.26e-7 (2.8.6 stored 1.3e-7)', 'decimal',
  { min: 0, max: 0.000000126, step: 0.00000001 }, { home: '0', clicks: [[0.3, '4e-8']], end: '1.26e-7' });
recheckCase('decimal 0 to 1.2345678901234567 by 0.1: 30% stores 0.4 (2.8.7 stored 0.4000000000000001)', 'decimal',
  { min: 0, max: 1.2345678901234567, step: 0.1 }, { home: '0', clicks: [[0.3, '0.4']], end: '1.2345678901234567' });
recheckCase('integer 0 to 1000001 by 1000000: 75% stores the whole step 1000000 (2.8.8 stored 1000001)', 'integer',
  { min: 0, max: 1000001, step: 1000000 }, { home: '0', clicks: [[0.75, '1000000']], end: '1000001' });
recheckCase('decimal 0 to 1.0000005 by 1: 75% stores 1 (2.8.8 stored 1.0000005)', 'decimal',
  { min: 0, max: 1.0000005, step: 1 }, { home: '0', clicks: [[0.75, '1']], end: '1.0000005' });
recheckCase('decimal 0 to 1.000000000000005 by 1: 75% stores 1 (2.8.9 stored 1.000000000000005)', 'decimal',
  { min: 0, max: 1.000000000000005, step: 1 }, { home: '0', clicks: [[0.75, '1']], end: '1.000000000000005' });
recheckCase('decimal 1.000000000000001e-6 to 1.000000000000003e-6 by 1e-21: 50% stores 0.000001000000000000002 (2.8.8 stored 0.000001; 2.8.9 refused)', 'decimal',
  { min: 1.000000000000001e-6, max: 1.000000000000003e-6, step: 1e-21 }, { home: '0.000001000000000000001', clicks: [[0.5, '0.000001000000000000002']], end: '0.000001000000000000003' });
recheckCase('decimal 1.000000000000006e-6 to 1.000000000000008e-6 by 1e-21: 50% stores 0.000001000000000000007 (2.8.8 stored 0.00000100000000000001; 2.8.9 refused)', 'decimal',
  { min: 1.000000000000006e-6, max: 1.000000000000008e-6, step: 1e-21 }, { home: '0.000001000000000000006', clicks: [[0.5, '0.000001000000000000007']], end: '0.000001000000000000008' });
recheckCase('integer 1000000000000 to 1000000000002 by 1: every step (2.8.9 refused)', 'integer',
  { min: 1000000000000, max: 1000000000002, step: 1 }, { home: '1000000000000', clicks: [[0.5, '1000000000001']], end: '1000000000002' });
recheckCase('decimal 1 to 1.000000000002 by 1e-12: every step (2.8.9 refused)', 'decimal',
  { min: 1, max: 1.000000000002, step: 1e-12 }, { home: '1', clicks: [[0.5, '1.000000000001']], end: '1.000000000002' });
recheckCase('decimal 0 to 3e-24 by 1e-24: every step (2.8.9 refused)', 'decimal',
  { min: 0, max: 3e-24, step: 1e-24 }, { home: '0', clicks: [[1 / 3, '1e-24'], [2 / 3, '2e-24']], end: '3e-24' });
recheckCase('integer 0 to 1 by 1000000: Home stores 0, End stores 1 (2.8.8 stored 1 for Home)', 'integer',
  { min: 0, max: 1, step: 1000000 }, { home: '0', clicks: [[0.25, '0']], end: '1' });

// Property test: see format-property.mjs for the rule and how configurations
// are generated and driven. The suite runs 100 configurations; the full runs
// use --seed and --count (node run.mjs --filter property --seed 1789 --count 5000).
// Prints the seed, the counts and every counter-example.
add('format: property test (real plug-in page, every answer follows the rule, nothing 2.8.6 accepted is refused)', {
  fieldProperties: decimal('custom-slider-label'), params: { min: 0, max: 10 },
  async run(ctx, assert) {
    const seed = Number(ctx.options.seed || SEED);
    const count = Number(ctx.options.count || 100);
    const configs = generate(count, seed);
    const t0 = Date.now();
    const results = await runProperty(ctx, configs, seed);
    const r = check(configs, results, seed);
    const { counterExamples, endNotMax, homeNotMin, inexactExamples, ...counts } = r;
    console.log('      property: ' + JSON.stringify({ ...counts, seconds: Math.round((Date.now() - t0) / 1000) }));
    for (const x of endNotMax) console.log('      End not exactly max: ' + JSON.stringify(x));
    for (const x of homeNotMin) console.log('      Home not exactly min: ' + JSON.stringify(x));
    for (const x of inexactExamples) console.log('      kept from 2.8.6 (rounded small number): ' + JSON.stringify(x));
    for (const x of counterExamples) console.log('      COUNTER-EXAMPLE: ' + JSON.stringify(x));
    assert.eq(r.configurations, count, 'configurations');
    assert.eq(counterExamples.length, 0, 'counter-examples');
    assert.eq(r.refused, r.refusedBy286, 'refused configurations that 2.8.6 accepts');
  }
});

// A step larger than the range (0-1.25 by 2) is a configuration to avoid: the
// engine has only the two ends, and a drag that starts inside the track can
// land on min rather than max. The guard here is the principle only: every
// stored value stays within min..max and the ends are exact.
for (const [appearance, short] of NAMES) {
  for (const rev of [false, true]) {
    add(`format (${short}${rev ? ', reverse' : ''}): step larger than the range (0-1.25 by 2) never stores a value outside it`, {
      fieldProperties: decimal(appearance), params: { min: 0, max: 1.25, step: 2, display_value: 'yes', ...(rev ? { reverse: 'yes' } : {}) },
      async run(ctx, assert) {
        const at = f => (rev ? 1 - f : f);
        assert.noErrors(ctx.errors);
        await ctx.pressKey('End');
        assert.eq(((await ctx.lastAnswer()) || {}).value, '1.25', 'End');
        await ctx.tapTrackAt(at(0.999));
        await ctx.touchDrag(at(0.3), at(1.04));
        await ctx.dragTrack(at(0.3), at(1.04));
        await ctx.pressKey('Home');
        await ctx.dragTrack(at(0), at(1.04));
        const vals = await allAnswers(ctx);
        assert(vals.every(v => v === '0' || v === '1.25'), 'every stored value is an exact end, got ' + JSON.stringify(vals));
      }
    });
  }
}

// ---------------------------------------------------------------------------
// capture parsing (2.8.7, independent review finding 3). capture used the
// permissive display_value parser, so a typo such as 'noo' or 2 turned gesture
// control on, and with it took away Android Collect's long-press menu (the only
// Remove response). Only an explicit yes turns it on; anything else is off,
// with a console note when the value is not yes or no.
// ---------------------------------------------------------------------------
for (const [value, label] of [['noo', "'noo'"], [2, 'the number 2'], ['true', "'true'"], ['1', "'1'"]]) {
  add(`capture: ${label} is not yes, so gestures stay with the form and the console says why`, {
    host: { gestureControl: true }, params: { min: 0, max: 10, capture: value },
    async run(ctx, assert) {
      assert.noErrors(ctx.errors);
      assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[]', 'setGestureControl calls');
      assert.eq((await ctx.text(ctx.sel.message)) || '', '', 'nothing shown to the respondent');
      assert(ctx.consoleWarnings.some(w => /^slider: capture/.test(w) && w.includes(JSON.stringify(value))), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
      await ctx.clickTrackAt(0.5);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '5', 'slider still answers');
    }
  });
}

add("capture: ' Yes ' (any case, spaces) turns it on with no console note", {
  host: { gestureControl: true }, params: { min: 0, max: 10, capture: ' Yes ' },
  async run(ctx, assert) {
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[true]', 'setGestureControl calls');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings: ' + JSON.stringify(ctx.consoleWarnings));
  }
});

add("capture: 'No' is off with no console note", {
  host: { gestureControl: true }, params: { min: 0, max: 10, capture: 'No' },
  async run(ctx, assert) {
    assert.eq(JSON.stringify(await ctx.page.evaluate(() => window.__gesture)), '[]', 'setGestureControl calls');
    assert.eq(ctx.consoleWarnings.length, 0, 'console warnings: ' + JSON.stringify(ctx.consoleWarnings));
  }
});

add("capture: other parameters keep the permissive parser (display_value='true' still shows the value)", {
  params: { min: 0, max: 10, display_value: 'true', capture: 'no' },
  async run(ctx, assert) {
    await ctx.clickTrackAt(0.5);
    assert.eq(await ctx.text(ctx.sel.readout), '5', 'readout');
  }
});

add('endpoint: an integer field with a decimal max notes it in the console (max is stored as is)', {
  params: { min: 0, max: 2.5 },
  async run(ctx, assert) {
    assert(ctx.consoleWarnings.some(w => /^slider: this is an integer field but .*max=2\.5/.test(w)), 'console note, got ' + JSON.stringify(ctx.consoleWarnings));
    await ctx.pressKey('End');
    assert.eq(((await ctx.lastAnswer()) || {}).value, '2.5', 'End stores max, not 3');
  }
});

// ---------------------------------------------------------------------------
// Large value_images in landscape (2.8.7, independent review finding 5). The
// image appears above the track on the first touch, so the track moves down by
// the image's height. The 240 px cap keeps a 480 px asset from taking more than
// that; on a short landscape screen the track can still end up below the fold,
// which is why the README warns against capture='yes' on a field taller than
// the screen. This scenario documents the behaviour and guards the cap.
// ---------------------------------------------------------------------------
add('2.8: a 480 px value_images asset in a 568 x 320 landscape viewport is capped at 240 px; the answer is kept and the page still scrolls', {
  host: { gestureControl: true },
  fieldProperties: { LABEL: 'How satisfied were you with the service you received at the clinic today, overall?', HINT: 'Drag the handle or tap the scale.' },
  params: { min: 0, max: 10, markers: 'labels', display_value: 'yes', capture: 'yes', value_images: 'min-max:large-480.png' },
  async run(ctx, assert) {
    const before = ctx.page.viewportSize();
    await ctx.page.setViewportSize({ width: 568, height: 320 });
    try {
      assert.noErrors(ctx.errors);
      const top0 = (await ctx.box(ctx.sel.track)).y;
      await ctx.clickTrackAt(0.5);
      await ctx.page.waitForFunction(() => { const i = document.querySelector('.scto-value-image'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 3000 });
      const r = await ctx.page.evaluate(() => {
        const i = document.querySelector('.scto-value-image').getBoundingClientRect();
        const f = document.querySelector('.scto-slider-field').getBoundingClientRect();
        return { h: Math.round(i.height), w: Math.round(i.width), fieldW: Math.round(f.width), scrollH: document.documentElement.scrollHeight };
      });
      const top1 = (await ctx.box(ctx.sel.track)).y;
      assert.eq(((await ctx.lastAnswer()) || {}).value, '5', 'first tap stored');
      assert.eq(r.h, 240, 'image height capped at 240 px');
      assert(r.w <= r.fieldW, 'image no wider than the field (' + r.w + ' > ' + r.fieldW + ')');
      assert(top1 - top0 >= 240 && top1 - top0 <= 300, 'track moved down by about the image height: ' + Math.round(top0) + ' -> ' + Math.round(top1));
      assert(r.scrollH > 320, 'page taller than the screen, so it can scroll to the track (scrollHeight ' + r.scrollH + ')');
      await ctx.page.locator(ctx.sel.track).first().scrollIntoViewIfNeeded();
      await ctx.clickTrackAt(0.8);
      assert.eq(((await ctx.lastAnswer()) || {}).value, '8', 'the answer can still be revised after scrolling');
    } finally {
      await ctx.page.setViewportSize(before);
    }
  }
});
