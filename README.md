# Slider with labels

![Preview](/extras/preview.png)

# Description

A slider for *integer* and *decimal* fields, with optional markers and labels along the track.

This plug-in is published under two names, so that existing forms keep working. The two files are identical apart from their names.

| Download | Appearance |
| --- | --- |
| [slider-label.fieldplugin.zip](https://github.com/surveycto/slider-label/raw/master/slider-label.fieldplugin.zip) | `custom-slider-label(...)` |
| [slider.fieldplugin.zip](https://github.com/surveycto/slider-label/raw/master/slider.fieldplugin.zip) | `custom-slider(...)` |

For new forms, use `custom-slider-label`.

[![Download now](extras/download-button.png)](https://github.com/surveycto/slider-label/raw/master/slider-label.fieldplugin.zip)

# Features

* Slider for integer or decimal values, with a configurable minimum, maximum and step
* Optional markers or number labels along the track
* Text labels at the two ends of the scale, such as "Strongly disagree" and "Strongly agree"
* Optional display of the chosen value
* Option to run the scale from high to low
* Optional image that changes with the chosen value

# Data format

This field plug-in requires the `integer` or `decimal` field type.

The field value is the last value chosen on the slider. Nothing is stored until the respondent touches the slider.

# Default SurveyCTO feature support

| Feature / Property | Support |
| --- | --- |
| Supported field type(s) | `integer`, `decimal` |
| Default values | Yes |
| Constraint message | Uses default behavior |
| Required message | Uses default behavior |
| Read only | Yes (shows the current value, if present) |
| media:image | Yes |
| media:audio | Yes |
| media:video | Yes |

# How to use

## Getting started

*To use this plug-in as is:*

1. Download the [sample form](https://github.com/surveycto/slider-label/raw/master/extras/sample-form/Sample%20form%20-%20slider-label%20field%20plug-in.xlsx) from this repo.
1. Download [slider-label.fieldplugin.zip](https://github.com/surveycto/slider-label/raw/master/slider-label.fieldplugin.zip) and [slider.fieldplugin.zip](https://github.com/surveycto/slider-label/raw/master/slider.fieldplugin.zip) from this repo, and the three images in [extras/sample-form](extras/sample-form).
1. Upload the sample form to your SurveyCTO server with the two plug-in files and the three images attached.

*To use it in your own form,* set the field's *appearance* to `custom-slider-label(...)` with the parameters you need, and attach `slider-label.fieldplugin.zip`.

## Parameters

| Name | Description |
| --- | --- |
| `min` | The lowest value on the slider. |
| `max` | The highest value on the slider. |
| `step` (optional) | The size of each step. Defaults to `1`. |
| `markers` (optional) | `none` (the default), `yes` for a tick at every step, `labels` for a tick and the value at every step, or `ends` for the two ends only. |
| `min_label`, `max_label` (optional) | Text shown at the two ends of the scale in place of the numbers. |
| `display_value` (optional) | Set to `yes` to show the chosen value. |

More parameters, including marker spacing, the starting position of the handle, a reversed scale and images, are in [Advanced usage](extras/other-docs/advanced-usage.md).

## Examples

    custom-slider-label(min=0, max=10, markers=labels)
    custom-slider-label(min=0, max=100, markers=ends, display_value=yes)
    custom-slider-label(min=1, max=5, markers=labels, min_label='Strongly disagree', max_label='Strongly agree')

# More resources

* **Sample form**  
A form that shows each parameter in use.  
[extras/sample-form](https://github.com/surveycto/slider-label/raw/master/extras/sample-form/Sample%20form%20-%20slider-label%20field%20plug-in.xlsx)

* **Advanced usage**  
Every parameter in detail, images, swiping and dragging on phones, and what to check when updating a form from an earlier version.  
[extras/other-docs/advanced-usage.md](extras/other-docs/advanced-usage.md)

* **Developer documentation**  
Instructions and resources for developing your own field plug-ins.  
[https://github.com/surveycto/Field-plug-in-resources](https://github.com/surveycto/Field-plug-in-resources)

* **User documentation**  
How to get started using field plug-ins in your SurveyCTO form.  
[https://docs.surveycto.com/02-designing-forms/03-advanced-topics/06.using-field-plug-ins.html](https://docs.surveycto.com/02-designing-forms/03-advanced-topics/06.using-field-plug-ins.html)
