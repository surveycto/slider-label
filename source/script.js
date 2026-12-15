/* global fieldProperties, setAnswer, getPluginParameter, setGestureControl, noUiSlider */

/*
 * slider / slider-label field plug-in
 *
 * One code base, published as two bundles:
 *   slider-label.fieldplugin.zip  ->  appearance custom-slider-label(...)
 *   slider.fieldplugin.zip        ->  appearance custom-slider(...)
 * The appearance token that loaded the plug-in decides the historical defaults
 * (see TOKEN below). Engine: noUiSlider (nouislider.min.js, MIT).
 *
 * Written in ES5 on purpose: Collect runs inside the Android System WebView,
 * which can be old on field devices.
 */

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------
var fieldEl = document.getElementById('scto-slider-field')
var wrapEl = document.getElementById('scto-slider-wrap')
var sliderEl = document.getElementById('scto-slider')
var readoutEl = document.getElementById('slider-value')
var imageEl = document.getElementById('scto-value-image')
var messageEl = document.getElementById('scto-message')

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function isEmpty (v) {
  return v === null || v === undefined || String(v).replace(/^\s+|\s+$/g, '') === ''
}

// Parameter as the form passed it (unquoted numbers arrive as numbers), trimmed;
// undefined when absent or blank.
function param (name) {
  var v = getPluginParameter(name)
  if (isEmpty(v)) return undefined
  return typeof v === 'string' ? v.replace(/^\s+|\s+$/g, '') : v
}

// yes/1/true/on -> true; no/0/false/off/absent -> false; anything else -> true
// (so that display_value='yes' keeps working exactly as before).
function truthy (v) {
  if (isEmpty(v)) return false
  var s = String(v).replace(/^\s+|\s+$/g, '').toLowerCase()
  return !(s === 'no' || s === '0' || s === 'false' || s === 'off')
}

function toNumber (v) {
  return isEmpty(v) ? NaN : Number(String(v).replace(/^\s+|\s+$/g, ''))
}

// Number of decimal places in a number's usual string form (0.05 -> 2).
function decimalsOf (n) {
  var s = String(n)
  var e = s.toLowerCase().indexOf('e-')
  if (e >= 0) return Number(s.slice(e + 2))
  var dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}

function escapeHtml (s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  })
}

function addClass (el, name) {
  if (!el) return
  if (el.classList) el.classList.add(name)
  else if ((' ' + el.className + ' ').indexOf(' ' + name + ' ') < 0) el.className += ' ' + name
}

function removeClass (el, name) {
  if (!el) return
  if (el.classList) el.classList.remove(name)
  else el.className = (' ' + el.className + ' ').replace(' ' + name + ' ', ' ').replace(/^\s+|\s+$/g, '')
}

// Levenshtein distance, for "did you mean" suggestions on unknown parameters.
function editDistance (a, b) {
  var prev = []
  var i, j
  for (j = 0; j <= b.length; j++) prev[j] = j
  for (i = 1; i <= a.length; i++) {
    var cur = [i]
    for (j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

function suggestParam (name) {
  var lower = String(name).toLowerCase()
  if (PARAM_ALIASES[lower]) return PARAM_ALIASES[lower]
  var best = null
  var bestDistance = 3
  for (var i = 0; i < KNOWN_PARAMS.length; i++) {
    var d = editDistance(lower, KNOWN_PARAMS[i])
    if (d < bestDistance) { bestDistance = d; best = KNOWN_PARAMS[i] }
  }
  return best
}

// Problems found while reading parameters, in three classes (plain text):
//  - errors hide the slider and are shown in its place: non-numeric min, max
//    or step, min not less than max, step not positive;
//  - warnings are shown under a working slider: unknown parameter names
//    and unusable values for the parameters added in 2.x;
//  - notes for the form designer that do not stop the slider go to the
//    console only (consoleWarn): three conditions 1.x accepted silently (step
//    not dividing the range, a fractional step on an integer field, an unknown
//    markers value), so they add nothing on screen after the upgrade, and a
//    marker_step over the marker cap.
var errors = []
var warnings = []

function renderMessages () {
  var lines = []
  for (var i = 0; i < errors.length; i++) lines.push('Slider: ' + errors[i])
  for (var j = 0; j < warnings.length; j++) lines.push('Slider warning: ' + warnings[j])
  messageEl.textContent = lines.join('\n')
  messageEl.className = 'scto-message default-hint-text-size' + (errors.length ? ' scto-message-error' : (warnings.length ? ' scto-message-warning' : ''))
  if (errors.length) fieldEl.style.display = 'none'
}

// Notes for the form designer that respondents should not see go to the
// browser console, prefixed "slider:" so they are easy to find.
function consoleWarn (text) {
  if (window.console && console.warn) console.warn('slider: ' + text)
}

// ---------------------------------------------------------------------------
// Which plug-in are we? custom-slider-label vs custom-slider
// ---------------------------------------------------------------------------
var APPEARANCE = String(fieldProperties.APPEARANCE || '')
var TOKEN = /custom-slider-label/i.test(APPEARANCE) ? 'slider-label'
  : (/custom-slider\b/i.test(APPEARANCE) ? 'slider' : 'slider-label')

var FIELD_TYPE = String(fieldProperties.FIELDTYPE || 'integer')
var READ_ONLY = !!fieldProperties.READONLY

// ---------------------------------------------------------------------------
// Parameters
// ---------------------------------------------------------------------------
var min = toNumber(param('min'))
var max = toNumber(param('max'))
var stepParam = param('step')
// Historical default step: custom-slider gave decimals 0.1; custom-slider-label gave 1.
var step = isEmpty(stepParam)
  ? ((TOKEN === 'slider' && FIELD_TYPE === 'decimal') ? 0.1 : 1)
  : toNumber(stepParam)
var markers = String(param('markers') || 'none').toLowerCase()
var showValue = truthy(param('display_value'))
var hideThumb = truthy(param('hide_thumb'))
// Text shown at the two ends of the scale instead of the numbers (2.1).
var minLabel = param('min_label') === undefined ? '' : String(param('min_label'))
var maxLabel = param('max_label') === undefined ? '' : String(param('max_label'))
var hasEndLabels = minLabel !== '' || maxLabel !== ''
// Marker spacing in value units, independent of step (2.2). NaN when absent.
var markerStep = toNumber(param('marker_step'))
// reverse=yes puts max on the left (2.3).
var reverse = truthy(param('reverse'))
// Where the handle rests before there is an answer (2.5): a value, 'min'
// (default), 'mid', 'max', or 'none' (no handle until the first touch).
// hide_thumb=1 from 1.57 means start=none.
var startParam = param('start')
// Where the current value is shown (2.7): 'below' the track (default) or
// 'above' the handle, following it. Setting it turns display_value on.
var valuePosition = param('value_position') === undefined ? 'below' : String(param('value_position')).toLowerCase()
if (param('value_position') !== undefined && param('display_value') === undefined) showValue = true

// Images that change with the value (2.8): 'from-to:file, from-to:file, ...'
// where file is a form attachment. Parsed below into imageBands.
var valueImagesParam = param('value_images')

// capture=yes: the slider owns every gesture that starts inside the plug-in
// (setGestureControl, SurveyCTO 2.86+), so a fast flick on the track cannot
// turn the page in Android Collect. Off by default: it also stops swipes and
// the long-press field menu on the question label and hint.
// Parsed on its own, not with truthy(): only an explicit yes turns it on, so a
// typo cannot take away Android Collect's long-press menu (Remove response).
var captureParam = param('capture')
var captureText = captureParam === undefined ? '' : String(captureParam).toLowerCase()
var capture = captureText === 'yes'

// Every parameter this plug-in understands, plus common mistakes for suggestions.
var KNOWN_PARAMS = ['min', 'max', 'step', 'markers', 'display_value', 'hide_thumb', 'min_label', 'max_label', 'marker_step', 'reverse', 'start', 'value_position', 'value_images', 'capture']
var PARAM_ALIASES = {
  left_label: 'min_label', right_label: 'max_label', start_label: 'min_label', end_label: 'max_label',
  label_min: 'min_label', label_max: 'max_label', minlabel: 'min_label', maxlabel: 'max_label',
  low_label: 'min_label', high_label: 'max_label', pips: 'markers', ticks: 'markers', marker: 'markers',
  labels: 'markers', show_value: 'display_value', showvalue: 'display_value', value: 'display_value',
  hide_handle: 'hide_thumb', hidethumb: 'hide_thumb', steps: 'step', increment: 'step', minimum: 'min',
  maximum: 'max', markerstep: 'marker_step', pip_step: 'marker_step', reversed: 'reverse', rtl: 'reverse',
  initial: 'start', default: 'start', start_value: 'start', position: 'start', start_position: 'start',
  valueposition: 'value_position', display_position: 'value_position', value_placement: 'value_position', tooltip: 'value_position',
  images: 'value_images', image: 'value_images', valueimages: 'value_images', value_image: 'value_images', pictures: 'value_images',
  lock_swipe: 'capture', swipe_lock: 'capture', no_swipe: 'capture', noswipe: 'capture', capture_gestures: 'capture',
  gestures: 'capture', gesture_control: 'capture', lock_gestures: 'capture'
}

// Values are passed to the form as strings ("6", "0.6"), the format both
// plug-ins have always stored. The answer is what 2.8.6 stored, rounded to the
// decimals of min and step, except at the two ends: when the engine is exactly
// at min or max, that bound is stored as written, and a rounded value that
// falls outside min..max is replaced by the bound it passed. The readout, the
// markers and setAnswer all use this one function.
var precision = Math.max(decimalsOf(step), isNaN(min) ? 0 : decimalsOf(min))
function formatValue (v) {
  var n = Number(v)
  if (isNaN(n)) return ''
  if (n === max) return String(max)
  if (n === min) return String(min)
  var text
  try { text = String(parseFloat(n.toFixed(precision))) } catch (e) { text = String(n) }
  if (Number(text) > max) return String(max)
  if (Number(text) < min) return String(min)
  return text
}

// ---------------------------------------------------------------------------
// Validation (readable messages instead of exceptions)
// ---------------------------------------------------------------------------
function isFiniteNumber (n) { return typeof n === 'number' && isFinite(n) }

if (!isFiniteNumber(min) || !isFiniteNumber(max)) {
  errors.push('min and max must be numbers. Got min=' + JSON.stringify(param('min')) + ', max=' + JSON.stringify(param('max')) + '.')
} else if (min >= max) {
  errors.push('min (' + min + ') must be less than max (' + max + ').' + (reverse ? '' : " To run the scale from high to low, keep min < max and add reverse='yes'."))
}
if (!isFiniteNumber(step) || step <= 0) {
  errors.push('step must be a positive number. Got step=' + JSON.stringify(stepParam) + '.')
}

if (!errors.length) {
  var span = max - min
  var remainder = Math.abs(span / step - Math.round(span / step))
  if (remainder > 1e-6) {
    consoleWarn('step ' + step + ' does not divide the range ' + min + ' to ' + max + ' evenly; the last step before ' + max + ' is ' + formatValue(min + Math.floor(span / step) * step) + '.')
  }
  if (FIELD_TYPE === 'integer' && (decimalsOf(step) > 0 || decimalsOf(min) > 0 || decimalsOf(max) > 0)) {
    consoleWarn('this is an integer field but step=' + step + (decimalsOf(min) > 0 ? ', min=' + min : '') + (decimalsOf(max) > 0 ? ', max=' + max : '') + ' will produce values with decimals. Use a decimal field, or whole numbers for min, max and step.')
  }
}
if (['none', 'yes', 'labels', 'ends'].indexOf(markers) < 0) {
  consoleWarn("markers must be 'none', 'yes', 'labels' or 'ends'. Got " + JSON.stringify(param('markers')) + '; using none.')
  markers = 'none'
}
if (captureText !== '' && captureText !== 'yes' && captureText !== 'no') {
  consoleWarn("capture turns on only with 'yes'. Got " + JSON.stringify(captureParam) + '; leaving gestures with the form.')
}
if (param('marker_step') !== undefined && !(isFiniteNumber(markerStep) && markerStep > 0)) {
  warnings.push('marker_step must be a positive number. Got ' + JSON.stringify(param('marker_step')) + '; ignoring it.')
  markerStep = NaN
}
// An explicit marker_step can ask for more markers than the field can draw
// (each is a DOM node), so it is capped: above the cap it is ignored and the
// default spacing below applies, with the text marker_step would have shown
// (a marker_step without markers means labels).
var MAX_MARKERS = 500
if (!errors.length && markerStep > 0) {
  var markerCount = Math.floor((max - min) / markerStep + 1e-9) + 1 // as markerValues() counts
  if (min + (markerCount - 1) * markerStep < max - step / 1000) markerCount++
  if (markerCount > MAX_MARKERS) {
    consoleWarn('marker_step=' + markerStep + ' would draw ' + markerCount + ' markers, too many to display; ignoring it.')
    markerStep = NaN
    if (markers === 'none') markers = 'labels'
  }
}
// Default spacing for markers=yes/labels, as 1.x (Slider Pips) had it: a marker
// at every step up to 100 steps; above that, every floor(steps * 0.05)-th step,
// which is about 21 markers whatever the scale. Steps are counted to the last
// whole step, as jQuery UI did (0-201 at step 2 is 100 steps). NaN: a marker at
// every step.
var autoMarkerStep = NaN
if (!errors.length && !(markerStep > 0)) {
  var stepCount = Math.floor((max - min) / step + 1e-6) // 1e-6 absorbs float noise (30 / 0.1)
  if (stepCount > 100) autoMarkerStep = parseFloat((step * Math.floor(stepCount * 0.05)).toFixed(10))
}
// start: resolve to a resting value, or 'none'.
var startValue = isFiniteNumber(min) ? min : 0
if (startParam !== undefined && !errors.length) {
  var startWord = String(startParam).toLowerCase()
  if (startWord === 'none') {
    hideThumb = true
  } else if (startWord === 'min') {
    startValue = min
  } else if (startWord === 'max') {
    startValue = max
  } else if (startWord === 'mid' || startWord === 'middle' || startWord === 'center' || startWord === 'centre') {
    startValue = min + (max - min) / 2
  } else if (isFiniteNumber(toNumber(startParam))) {
    startValue = toNumber(startParam)
    if (startValue < min || startValue > max) {
      warnings.push('start=' + startValue + ' is outside min-max (' + min + ' to ' + max + '); using ' + (startValue < min ? min : max) + '.')
      startValue = startValue < min ? min : max
    }
  } else {
    warnings.push("start must be a number, 'min', 'mid', 'max' or 'none'. Got " + JSON.stringify(startParam) + '; using min.')
  }
}

if (['above', 'below'].indexOf(valuePosition) < 0) {
  warnings.push("value_position must be 'above' or 'below'. Got " + JSON.stringify(param('value_position')) + '; using below.')
  valuePosition = 'below'
}
var valueAbove = showValue && valuePosition === 'above'

// value_images: parse the bands once; problems become warnings.
// Range forms: 'a-b', 'a-max', 'min-b', 'a-' (to max), or a single value 'a'.
// A leading '-' is a minus sign, so negative scales work.
var imageBands = []
if (valueImagesParam !== undefined) {
  var entries = String(valueImagesParam).split(/[,;]/)
  var bad = []
  var NUM = '(-?\\d*\\.?\\d+)'
  var rangeRe = new RegExp('^' + NUM + '\\s*-\\s*' + NUM + '$')
  var openRe = new RegExp('^' + NUM + '\\s*-$')
  var singleRe = new RegExp('^' + NUM + '$')
  for (var ei = 0; ei < entries.length; ei++) {
    var entry = entries[ei].replace(/^\s+|\s+$/g, '')
    if (entry === '') continue
    var colon = entry.indexOf(':')
    var range = colon < 0 ? '' : entry.slice(0, colon).replace(/^\s+|\s+$/g, '').toLowerCase().replace(/\bmin\b/g, String(min)).replace(/\bmax\b/g, String(max))
    var file = colon < 0 ? '' : entry.slice(colon + 1).replace(/^\s+|\s+$/g, '')
    var from = NaN
    var to = NaN
    var m
    if ((m = rangeRe.exec(range))) { from = Number(m[1]); to = Number(m[2]) } else if ((m = openRe.exec(range))) { from = Number(m[1]); to = Infinity } else if ((m = singleRe.exec(range))) { from = Number(m[1]); to = from }
    if (colon < 0 || file === '' || isNaN(from) || isNaN(to) || from > to) {
      bad.push("'" + entry + "'")
      continue
    }
    imageBands.push({ from: from, to: to, file: file })
  }
  if (bad.length) warnings.push('value_images: could not read ' + bad.join(', ') + ". Use 'from-to:file.png' entries separated by commas, e.g. value_images='min-3:sad.png, 4-6:neutral.png, 7-max:happy.png'.")
}

// Unknown parameter names get a suggestion (a customer once passed
// min_label/max_label to 1.x, saw nothing at all, and gave up).
;(function () {
  var ps = fieldProperties.PARAMETERS || []
  var unknown = []
  for (var i = 0; i < ps.length; i++) {
    var key = ps[i] && ps[i].key
    if (!key || KNOWN_PARAMS.indexOf(String(key)) >= 0) continue
    var hint = suggestParam(key)
    unknown.push("'" + key + "'" + (hint ? " (did you mean '" + hint + "'?)" : ''))
  }
  if (unknown.length) warnings.push('unknown parameter' + (unknown.length > 1 ? 's ' : ' ') + unknown.join(', ') + '. Known parameters: ' + KNOWN_PARAMS.join(', ') + '.')
})()

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
var currentAnswer = fieldProperties.CURRENT_ANSWER
var hasAnswer = !isEmpty(currentAnswer) && !isNaN(Number(currentAnswer))
var api = null

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------
// value_images: show the band's image for a value, or nothing. Images are
// form attachments, referenced by bare filename like media:image.
function updateImage (value) {
  if (!imageBands.length) return
  var n = Number(value)
  var file = ''
  for (var i = 0; i < imageBands.length; i++) {
    if (n >= imageBands[i].from - 1e-9 && n <= imageBands[i].to + 1e-9) { file = imageBands[i].file; break }
  }
  if (file === '') {
    imageEl.removeAttribute('src')
    imageEl.style.display = 'none'
  } else {
    if (imageEl.getAttribute('src') !== file) imageEl.setAttribute('src', file)
    imageEl.style.display = ''
  }
}

function hideImage () {
  imageEl.removeAttribute('src')
  imageEl.style.display = 'none'
}

// The current value: under the track, or (value_position=above) in a tooltip on
// the handle, which noUiSlider keeps up to date itself; here it is just shown.
function updateReadout (value) {
  updateImage(value)
  if (valueAbove) {
    removeClass(sliderEl, 'scto-tooltip-hidden')
    return
  }
  readoutEl.textContent = (showValue || READ_ONLY) ? formatValue(value) : ''
}

// start=none: the handle is hidden until the respondent touches the track. A
// hidden handle cannot take keyboard focus, so the slider itself is made
// focusable; focusing it reveals the handle (at the resting value, storing
// nothing) and passes focus on to the handle.
function hideHandle () {
  addClass(sliderEl, 'scto-handle-hidden')
  sliderEl.setAttribute('tabindex', '0')
}

function revealHandle () {
  removeClass(sliderEl, 'scto-handle-hidden')
  sliderEl.removeAttribute('tabindex')
}

sliderEl.addEventListener('focus', function () {
  if (READ_ONLY || !api || !sliderEl.classList || !sliderEl.classList.contains('scto-handle-hidden')) return
  revealHandle()
  var handle = sliderEl.querySelector('.noUi-handle')
  if (handle) handle.focus()
})

// Keep a drag on the slider from being read as a page swipe. Start events are stopped at the slider so the form's swipe
// detection never sees them; touchstart/touchmove are default-prevented in
// non-passive listeners, which is what makes an Android WebView tell its
// parent view not to intercept the gesture. Move and end events are left to
// bubble because noUiSlider listens for them on the document.
// Web forms run their swipe detection inside the plug-in's own document in the
// capture phase, before these listeners, so stopping propagation cannot reach
// it; they skip any touch that starts inside a "noSwipe" element.
function captureGestures () {
  if (READ_ONLY) return // nothing to drag; let the page swipe over it
  addClass(wrapEl, 'noSwipe')
  if (capture) {
    if (typeof setGestureControl === 'function') setGestureControl(true)
    else consoleWarn("capture='yes' needs SurveyCTO 2.86 or later (setGestureControl); this host does not have it, so a fast swipe on the slider may still turn the page.")
  }
  var passiveOff = false
  try {
    var probe = Object.defineProperty({}, 'passive', { get: function () { passiveOff = { passive: false }; return false } })
    window.addEventListener('scto-probe', null, probe)
    window.removeEventListener('scto-probe', null, probe)
  } catch (e) { /* old WebView: plain boolean capture flag is fine */ }

  var stop = function (e) { e.stopPropagation() }
  var stopAndPrevent = function (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault() }
  var prevent = function (e) { if (e.cancelable) e.preventDefault() }
  wrapEl.addEventListener('touchstart', stopAndPrevent, passiveOff)
  wrapEl.addEventListener('touchmove', prevent, passiveOff)
  wrapEl.addEventListener('pointerdown', stop, false)
  wrapEl.addEventListener('mousedown', stop, false)
}

// The respondent chose a value (tap, drag release, or keyboard).
function commit (value) {
  hasAnswer = true
  revealHandle()
  updateReadout(value)
  setAnswer(formatValue(value))
}

// The two ends, by the same test as the formatter's: exactly min or max.
function isMin (v) { return Number(v) === min }
function isMax (v) { return Number(v) === max }

// Text for a pip: the end label if there is one for that end, else the number.
// noUiSlider inserts pip text as HTML, so labels are escaped: they are text.
function pipLabel (v) {
  if (isMin(v) && minLabel !== '') return escapeHtml(minLabel)
  if (isMax(v) && maxLabel !== '') return escapeHtml(maxLabel)
  return formatValue(v)
}

// Marker positions for a spacing (marker_step, or the default above 100 steps):
// min, min + spacing, ..., and always max (so a spacing that does not divide
// the range still ends cleanly, as 1.x did).
function markerValues (spacing) {
  var values = [min]
  var count = Math.floor((max - min) / spacing + 1e-9)
  for (var i = 1; i <= count; i++) {
    var v = parseFloat((min + i * spacing).toFixed(10))
    if (v < max - step / 1000) values.push(v)
  }
  values.push(max)
  return values
}

// noUiSlider pips. Filter codes: -1 nothing, 0 tick only, 1 tick + text.
// noUiSlider always adds both range ends in 'values' mode, hence the -1 case.
function pipsOptions () {
  var format = { to: pipLabel }
  var hasLabelAt = function (v) { return (isMin(v) && minLabel !== '') || (isMax(v) && maxLabel !== '') }

  if ((markers === 'yes' || markers === 'labels') && !(markerStep > 0)) {
    var tickOrText = function (v) { return (markers === 'labels' || hasLabelAt(v)) ? 1 : 0 }
    if (autoMarkerStep > 0) {
      // more than 100 steps: about 21 markers, as in 1.x
      return { mode: 'values', values: markerValues(autoMarkerStep), density: 100, filter: tickOrText, format: format }
    }
    // a marker at every step
    return { mode: 'steps', density: 100, filter: tickOrText, format: format }
  }
  if (markers === 'ends') {
    return { mode: 'values', values: [min, max], density: 100, filter: function () { return 1 }, format: format }
  }
  if (markerStep > 0) {
    // markers every marker_step; text unless markers=yes (ticks only, except text ends)
    return { mode: 'values', values: markerValues(markerStep), density: 100, filter: function (v) { return (markers !== 'yes' || hasLabelAt(v)) ? 1 : 0 }, format: format }
  }
  if (hasEndLabels) {
    // no markers: just the end label(s); style.css hides their ticks
    return { mode: 'values', values: [min, max], density: 100, filter: function (v) { return hasLabelAt(v) ? 1 : -1 }, format: format }
  }
  return undefined
}

// Marker labels are absolutely positioned by noUiSlider, so two things are
// done after render (and again when the screen size changes):
//  1. if the labels would overlap, only every k-th label is shown, for the
//     smallest "nice" k (2, 5, 10, 20, 25, 50, ...) that fits; the two ends
//     always show, and anything still touching a text end label is dropped
//     (0-100 at step 1 used to render 101 overlapping numbers);
//  2. the wrapper's bottom padding is set to the height the labels actually
//     take, since text end labels wrap on a narrow screen.
function niceStride (k) {
  var nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]
  for (var i = 0; i < nice.length; i++) if (nice[i] >= k) return nice[i]
  return Math.ceil(k / 1000) * 1000
}

function layoutLabels () {
  var nodes = sliderEl.querySelectorAll('.noUi-value')
  if (!nodes.length) return
  var i, j, r
  var gap = 4
  for (i = 0; i < nodes.length; i++) removeClass(nodes[i], 'scto-label-collapsed')

  // Boxes in DOM order = ascending value (also with reverse=yes).
  var boxes = []
  for (i = 0; i < nodes.length; i++) {
    r = nodes[i].getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    var v = nodes[i].getAttribute('data-value')
    boxes.push({ el: nodes[i], left: r.left, right: r.right, width: r.width, end: isMin(v) || isMax(v) })
  }
  var n = boxes.length
  if (n > 2) {
    var maxWidth = 0
    for (i = 1; i < n - 1; i++) if (boxes[i].width > maxWidth) maxWidth = boxes[i].width
    var firstCentre = (boxes[0].left + boxes[0].right) / 2
    var lastCentre = (boxes[n - 1].left + boxes[n - 1].right) / 2
    var pxPerIndex = Math.abs(lastCentre - firstCentre) / (n - 1)
    var stride = pxPerIndex > 0 ? niceStride(Math.ceil((maxWidth + gap) / pxPerIndex)) : n
    for (i = 1; i < n - 1; i++) if (i % stride !== 0) addClass(boxes[i].el, 'scto-label-collapsed')
    // Whatever survives must not touch an end label (text ends can be wide).
    for (i = 1; i < n - 1; i++) {
      if (i % stride !== 0) continue
      for (j = 0; j < n; j += n - 1) {
        if (boxes[i].left < boxes[j].right + gap && boxes[j].left < boxes[i].right + gap) {
          addClass(boxes[i].el, 'scto-label-collapsed')
          break
        }
      }
    }
  }

  // Reserve the space the visible labels take below the track.
  var trackBottom = sliderEl.getBoundingClientRect().bottom
  var lowest = trackBottom
  for (i = 0; i < n; i++) {
    r = boxes[i].el.getBoundingClientRect()
    if (r.height > 0 && r.bottom > lowest) lowest = r.bottom
  }
  wrapEl.style.paddingBottom = Math.ceil(lowest - trackBottom + 6) + 'px'
}

var layoutTimer = null
window.addEventListener('resize', function () {
  clearTimeout(layoutTimer)
  layoutTimer = setTimeout(layoutLabels, 100)
})

// Tag text end labels so style.css can anchor them inside the field instead of
// centring them on the end tick, where they would clip at the screen edge.
// With reverse=yes, min sits on the right, so the anchors swap.
function tagEndLabels () {
  var nodes = sliderEl.querySelectorAll('.noUi-value')
  for (var i = 0; i < nodes.length; i++) {
    var v = nodes[i].getAttribute('data-value')
    var atMin = isMin(v) && minLabel !== ''
    var atMax = isMax(v) && maxLabel !== ''
    if (!atMin && !atMax) continue
    var onLeft = reverse ? atMax : atMin
    addClass(nodes[i], onLeft ? 'scto-label-left' : 'scto-label-right')
    // noUiSlider places the pip with left/right: 100%, which leaves an absolutely
    // positioned label no width to wrap in; anchor it to the field edge instead.
    nodes[i].style.left = onLeft ? '0' : 'auto'
    nodes[i].style.right = onLeft ? 'auto' : '0'
  }
}

function build () {
  if (markers === 'yes') addClass(wrapEl, 'scto-has-markers')
  if (markers === 'labels' || markers === 'ends' || hasEndLabels || markerStep > 0) addClass(wrapEl, 'scto-has-labels')
  if (markers !== 'yes' && markers !== 'labels' && markers !== 'ends' && !(markerStep > 0)) addClass(sliderEl, 'scto-markers-none')

  noUiSlider.create(sliderEl, {
    start: hasAnswer ? Number(currentAnswer) : startValue,
    range: { min: min, max: max },
    step: step,
    connect: false,
    animate: false,
    // 'snap': a touch anywhere on the track moves the handle there and keeps
    // following the finger until release (a plain tap still works). With 'tap',
    // a touch-and-slide on the track jumps once and then ignores the slide,
    // which is what respondents of 1.x ran into.
    behaviour: 'snap',
    direction: reverse ? 'rtl' : 'ltr',
    keyboardSupport: true,
    format: { to: formatValue, from: Number },
    ariaFormat: { to: formatValue, from: Number },
    tooltips: valueAbove ? [{ to: formatValue }] : false,
    pips: pipsOptions()
  })
  api = sliderEl.noUiSlider
  tagEndLabels()
  layoutLabels()
  captureGestures()

  if (valueAbove) {
    addClass(wrapEl, 'scto-has-tooltip')
    if (!hasAnswer) addClass(sliderEl, 'scto-tooltip-hidden')
  }
  if (hideThumb && !hasAnswer) hideHandle()
  hideImage()
  if (imageBands.length) {
    // Preload every band's image so swapping does not flicker.
    for (var b = 0; b < imageBands.length; b++) { var pre = new Image(); pre.src = imageBands[b].file }
  }
  if (hasAnswer) updateReadout(currentAnswer)

  if (READ_ONLY) {
    sliderEl.setAttribute('disabled', 'disabled')
    if (typeof api.disable === 'function') api.disable()
  } else {
    // 'slide' fires while dragging (live readout); 'change' fires when a value is
    // chosen: drag release, a tap on the track or handle, or a key press. Note that
    // 'change' fires even when the handle did not move, so a tap on the handle
    // resting at min stores min (a required field answered at min).
    api.on('start', function (values) { revealHandle(); updateReadout(values[0]) }) // a hidden handle appears as soon as the finger lands
    api.on('slide', function (values) { updateReadout(values[0]) })
    api.on('change', function (values, handle, unencoded) { commit(unencoded[handle]) }) // the engine's own number, before formatting
  }
}

if (errors.length) {
  renderMessages()
} else if (READ_ONLY && !hasAnswer) {
  // Read-only with nothing to show: label and hint only (unchanged behaviour).
  renderMessages()
  fieldEl.style.display = 'none'
} else {
  try {
    build()
  } catch (e) {
    // Never let a library exception reach the respondent as a blank field.
    errors.push('the slider could not be displayed (' + (e && e.message ? e.message : e) + '). Check the parameters.')
    if (window.console && console.error) console.error(e)
  }
  renderMessages()
}

// ---------------------------------------------------------------------------
// Host callbacks
// ---------------------------------------------------------------------------

// The form cleared the answer: put the handle back where it started, and hide
// it again if it started hidden. The host has already dropped the value, so
// setAnswer is not called here.
function clearAnswer () { // eslint-disable-line no-unused-vars
  hasAnswer = false
  readoutEl.textContent = ''
  hideImage()
  if (valueAbove) addClass(sliderEl, 'scto-tooltip-hidden')
  if (api) {
    api.set(startValue)
    if (hideThumb) hideHandle()
  }
}

function setFocus () { // eslint-disable-line no-unused-vars
  if (READ_ONLY || !api) return
  var handle = sliderEl.querySelector('.noUi-handle')
  if (handle && typeof handle.focus === 'function') handle.focus()
}
