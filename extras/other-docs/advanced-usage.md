# Slider with labels: advanced usage

This page covers every parameter in detail. For a quick start, see the [README](../../README.md).

## Full parameter reference

Every parameter works with both `custom-slider-label` and `custom-slider`.

| Name | Default | Description |
| --- | --- | --- |
| `min` | | The lowest value on the slider. Must be less than `max`. Decimals are allowed on decimal fields. |
| `max` | | The highest value on the slider. |
| `step` | `1` | The size of each step, counted from `min`. With `custom-slider` on a decimal field the default is `0.1`. |
| `markers` | `none` | `none`, `yes` (a tick at every step), `labels` (a tick and the value at every step) or `ends` (the two ends only). On a scale of more than 100 steps, `yes` and `labels` show about 21 evenly spaced markers. |
| `marker_step` | every step | The spacing of the markers, independent of `step`. For example, `marker_step=25` on a 0 to 100 scale marks 0, 25, 50, 75 and 100. |
| `min_label`, `max_label` | | Text shown at the two ends of the scale in place of the numbers. |
| `display_value` | off | Set to `yes` to show the chosen value. Nothing is shown until the respondent touches the slider. |
| `value_position` | `below` | Where the chosen value is shown: `below` the track, or `above` the handle. |
| `start` | `min` | Where the handle rests before there is an answer: a value, `min`, `mid`, `max` or `none`. With `none`, no handle is shown until the first touch. |
| `reverse` | off | Set to `yes` to run the scale from `max` on the left to `min` on the right. |
| `value_images` | | Images that change with the chosen value. See [Images](#images). |
| `capture` | off | Set to `yes` to stop fast flicks from turning the page. See [Swiping and dragging on phones](#swiping-and-dragging-on-phones). |

Parameter values can use field references and expressions, such as `max=${max_score}`.

## Steps and the ends of the scale

Values run from `min` in steps of `step`. If `step` does not divide the range evenly, the last step is shorter and ends at `max`. For example, `min=0, max=10, step=3` gives 0, 3, 6, 9 and 10.

Each answer is stored with the same number of decimal places as `min` and `step`. The two ends are stored exactly as you wrote them.

To avoid:

* A `step` larger than the range, such as `min=0, max=1, step=2`. The slider then has only its two ends.
* Values smaller than 0.000001. Record such values in a smaller unit.

## Images

`value_images` shows one image above the track, and the image changes as the respondent moves the handle. Give a list of value ranges, each with the filename of an image attached to the form:

    custom-slider-label(min=0, max=10, value_images='min-3:face-sad.png, 4-6:face-neutral.png, 7-max:face-happy.png')

* `min` and `max` stand for the ends of the scale.
* `7-` means 7 up to `max`. A single number, such as `5`, means that value only.
* Attach the images to the form, as you would for `media:image`.
* No image is shown until the respondent touches the slider.
* Use small images of the same size, about 160 pixels tall, so the slider does not move on the screen as the image changes.

## Swiping and dragging on phones

The respondent can touch anywhere on the track and slide. A normal drag moves the handle and does not turn the page.

In SurveyCTO Collect on Android, a fast flick across the slider can be read as a swipe to the next or previous field. If your respondents tend to flick, either add `capture='yes'` or set Collect's navigation to buttons.

`capture='yes'` needs SurveyCTO 2.86 or later. Before using it, note that the whole field then belongs to the slider, including the question label:

* On Android and in web forms, a swipe on the label no longer turns the page. Swipe below the field, or use the navigation buttons.
* On Android, a long press on the label no longer opens the field menu, so an answer cannot be removed there. It can still be changed.
* On iOS it has no effect, and none is needed.
* Do not use it on a field taller than the screen, for example with large images on a phone held sideways.

## Messages for parameter mistakes

The plug-in does not show a blank field when a parameter is wrong.

* If `min`, `max` or `step` is not a number, `min` is not less than `max`, or `step` is not positive, a message is shown in place of the slider.
* If a parameter name is not recognised, the slider works and a warning is shown under it, with a suggestion where possible.

Fix these before deploying the form.

## Updating a form from an earlier version

Existing appearances and parameters keep working, and stored values keep their format. After replacing the plug-in file, check the following.

For forms using `custom-slider`:

* `step` is now used. Earlier, `custom-slider` ignored it and collected every whole number, or every 0.1 on decimal fields. If your analysis relies on that, remove `step` or change it before you update.
* A decimal field with `display_value` and no `step` used to collect whole numbers. It now collects every 0.1. Add `step=1` to keep whole numbers.
* An untouched slider now rests at `min`, and the answer is stored when the respondent lifts their finger.
* `markers` and the other `custom-slider-label` parameters now take effect.
* The slider has a new look, the same on every device.

For all forms:

* Decimal values for `min` and `max`, such as `0.5`, are no longer cut to whole numbers.
* `display_value='no'` now hides the value.
* A `step` that does not divide the range now reaches `max`. With `min=0, max=10, step=3`, the slider used to stop at 9. To keep that, set `max` to 9.
* Read-only fields show a greyed slider with the value.
* Mistakes in `min`, `max` or `step` now show a message in place of the slider.
* `hide_thumb=1` still works. It is the same as `start=none`.
