# Handwriting Realism Improvements

The current renderer already includes controls for baseline wobble, uneven line edges, and text tilt. These affect whole lines, so the writing can still look uniform when the same handwriting font and consistent spacing are used throughout.

## Suggested settings

### Character variation

Vary individual characters very slightly in height, rotation, and horizontal position. Keep the range small so the writing stays readable. This is likely to make the largest visual difference because it breaks the repeated, identical glyph shapes.

### Letter slant variation

Allow the slant to shift subtly between characters or lines. The existing Text Tilt setting applies one consistent slant across the text, while natural handwriting tends to drift a little.

### Word spacing variation

Vary the gaps between words slightly within a line instead of applying the same word spacing everywhere.

### Pen pressure

Vary stroke darkness or apparent thickness by a small amount to suggest changing pressure while writing.

### Ink consistency

Add subtle ink variation, such as occasional lighter strokes or tiny gaps, to suggest how ink flows from a pen. Keep this restrained so the text remains clear.

### Line drift

Vary line height and angle gradually across the page. The current baseline wobble moves lines, but a less predictable drift could feel more natural than a uniform pattern.

### Writing style presets

Add style presets such as **Neat**, **Casual**, and **Messy**. Each preset could combine small amounts of character, spacing, slant, and line variation.

## Suggested implementation order

1. Character variation — implemented as a 0–100% control, with a 45% default. It varies each character's height, angle, and vertical position; higher values make the differences more noticeable.
2. Word spacing variation — implemented as a 0–100% control beside Word Spacing, with a 40% default. It varies the baseline word spacing by line and adds small differences between individual word gaps.
3. Line spacing variation — implemented as a 0–100% control, with a 40% default. It changes the gap before each line while limiting shifts that could cause overlap. Variation is newly seeded each time the assignment is generated.
4. Pen pressure and ink consistency — implemented as separate controls. Both default to zero to preserve the selected ink darkness; pressure adds per-character stroke weight and ink consistency varies character darkness when enabled.
5. Writing style presets

Start with restrained defaults. For the existing controls, roughly 1–2 px of baseline wobble and 5–10 px of edge variation are reasonable starting points; larger values can look artificially messy.

Uneven line edges are enabled by default at 18 px so successive lines no longer share the same left and right alignment. The Clean preset keeps edge variation disabled.
