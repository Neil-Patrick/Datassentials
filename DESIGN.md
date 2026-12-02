---
name: Datassentials
description: A one-time dataset checker drawn as a darkroom exposure record, with neutral facts under a soft glow, the user's spec in filter magenta, and hatching wherever the data misses the target.
colors:
  darkroom-black: "#0b0b0d"
  panel: "#131316"
  panel-inset: "#111114"
  panel-raised: "#19191d"
  print-white: "#f3f2f4"
  smoke-gray: "#a6a3ab"
  hairline: "#24232a"
  edge-gray: "#67666e"
  filter-magenta: "#ff4fc8"
  spec-magenta: "#ff7ad6"
  on-magenta: "#1a0313"
  pass-green: "#6ee7a0"
  warn-amber: "#fbbf6a"
  fail-red: "#ff6f7d"
  contact-paper: "#fafafa"
  paper-panel: "#ffffff"
  paper-raised: "#f4f4f5"
  print-black: "#0b0b0d"
  paper-smoke: "#55525a"
  paper-hairline: "#e5e4e8"
  paper-edge: "#8c8a90"
  filter-magenta-deep: "#b0127f"
  spec-magenta-deep: "#a3106f"
  pass-green-deep: "#15803d"
  warn-amber-deep: "#8a5300"
  fail-red-deep: "#be123c"
typography:
  hero:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(2.75rem, 1.4rem + 6vw, 5.8rem)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.01em"
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.01em"
  ruling:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.12em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  lead:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0.12em"
  data:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  chip: "6px"
  control: "10px"
  card: "16px"
  pill: "9999px"
spacing:
  unit: "4px"
  panel-padding: "16px"
  panel-padding-wide: "24px"
  page-gutter: "16px"
  page-gutter-wide: "24px"
components:
  button-primary:
    backgroundColor: "{colors.filter-magenta}"
    textColor: "{colors.on-magenta}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.spec-magenta}"
    textColor: "{colors.on-magenta}"
  button-secondary:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.print-white}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.spec-magenta}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "24px"
  verdict:
    backgroundColor: "{colors.panel-raised}"
    rounded: "{rounded.card}"
    padding: "20px"
  value-chip:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.print-white}"
    typography: "{typography.data}"
    rounded: "{rounded.chip}"
    padding: "2px 6px"
  privacy-badge:
    textColor: "{colors.smoke-gray}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
---

# Design System: Datassentials

## Overview

**Creative North Star: "The Exposure Record"**

Datassentials reads like a darkroom printer's record card under the enlarger's glow. The file's facts are the print: neutral, exact, set on near-black panels that are lit from within. The user's own requirements are the one filtration colour on the card, filter magenta, so anything the user asked for is visibly different from anything the file contains. Wherever the print misses the target, the record is hatched: a warning gets a single hatch, a failure a cross-hatch, a missing value a hatched bar. The verdict can be read at a glance, in colour or without it.

The voice is polished and exact. Modern product polish, quiet neutrals, and one bold accent carry the page; numbers stay precise and nothing is decorative. Tall condensed capitals give headings, the verdict and the headline numbers their weight. The page opens with one persuasive moment (the promise, two ways in, and a real example verdict) and then becomes a working tool. Dark is the default; the light theme follows the system setting and keeps every role.

This system replaced the "Field book" direction (yellow cover band, grid paper, system fonts), which read as plain. It is a sibling to the author's portfolio with its own identity: it does not use the portfolio's teal, its Saira Condensed or IBM Plex type, its notched corners, or its pulse-grid background.

**Key Characteristics:**
- Dark-first: Darkroom Black canvas, inner-lit rounded panels, light theme by system setting.
- Filter magenta only for the user's spec and the one main action on screen.
- Hatching means "off target": warn single, fail crossed, missing values hatched bars.
- Barlow Condensed caps for headings, the verdict and numbers; Manrope for reading; JetBrains Mono only for values from the file.
- Status is never colour alone: always an icon and a word, and hatching where there is a mark.
- Motion is soft and settles: a breathing glow, panels rising in, meters filling; all still under reduced motion.

## Colors

A near-black neutral record with one filtration colour and three status inks, mirrored by a near-white light theme.

### Primary
- **Filter Magenta** (dark / light: see `filter-magenta`, `filter-magenta-deep`): the fill of the one main action at a time ("Load a dataset", then "Check fit"), the wordmark's "ss", the short rule above the hero headline, and the progress bar. It carries a soft glow of its own colour.
- **Spec Magenta** (`spec-magenta`, `spec-magenta-deep`): everything the user asked for, written in text: field values, the "You need" column, column names the user typed, the one magenta word in the headline. Also the focus ring and the primary button's hover fill.

### Neutral
- **Darkroom Black** (`darkroom-black`): the page canvas in dark. **Contact Paper** (`contact-paper`) is its light counterpart.
- **Panel / Panel Inset / Panel Raised** (`panel`, `panel-inset`, `panel-raised`; light: `paper-panel`, `contact-paper`, `paper-raised`): the three surface steps. Panels hold each part of the tool; inset areas sit inside them (step cards, table header); raised surfaces are fields, chips, secondary buttons and the verdict tint.
- **Print White / Print Black** (`print-white`, `print-black`): body text and everything the file contains.
- **Smoke Gray** (`smoke-gray`, `paper-smoke`): hints, labels, captions and secondary text.
- **Hairline** (`hairline`, `paper-hairline`): panel borders, table rules, empty tracks behind bars.
- **Edge Gray** (`edge-gray`, `paper-edge`): control outlines (fields, secondary buttons, the dashed drop zone, badges, stat-tile rules). It meets 3:1 against every surface in both themes.

### Status
- **Pass Green, Warn Amber, Fail Red** (`pass-green`, `warn-amber`, `fail-red`; light: the `-deep` variants): the three verdict states, used as text with an icon, and as meter fills. Fail red also draws the missing-value hatching.

### Named Rules
**The One Filter Rule.** Magenta means "you asked for this" or "this is the next step". It never decorates, never marks status, and never colours a fact from the file.

**The Hatch Rule.** Off target is hatched, not just tinted: warn is a single 45° hatch, fail a cross-hatch, missing values a single 135° hatch in fail red. Pass stays solid. A mark must read in greyscale.

**The Contrast Floor.** Every text pair meets 4.5:1 and every control outline 3:1, in both themes. Check new pairs by calculation before using them.

## Typography

**Display Font:** Barlow Condensed 600/700 (with Arial Narrow, sans-serif)
**Body Font:** Manrope (with system-ui)
**Data Font:** JetBrains Mono (with ui-monospace)

**Character:** Tall, tight condensed capitals do the shouting, so the body can stay calm and readable; the mono face appears only where text came out of the user's file. All three are self-hosted through next/font, so the browser never contacts a font service.

### Hierarchy
- **Hero** (700, `clamp(2.75rem, 1.4rem + 6vw, 5.8rem)`, line-height 0.95, uppercase): the one page headline, with a single magenta word.
- **Display** (700, `clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem)`, line-height 1, uppercase): the verdict word and the stat-tile numbers (with proportional figures).
- **Headline** (700, 1.5rem rising to 1.875rem, uppercase): panel headings and step titles.
- **Ruling** (600, 1.125rem, 0.12em tracking, uppercase, over a hairline): form group headings.
- **Lead** (400, 1.125–1.25rem): the hero sentence, in Smoke Gray, about 36rem wide.
- **Body** (400, 1rem, line-height 1.5, tabular figures): everything else.
- **Label** (700, 0.75rem, 0.12em tracking, uppercase): table heads, stat-tile labels, the stamp.
- **Data** (400, 0.75rem mono): dataset values on chips, column names in the profile.

### Named Rules
**The Mono Means File Rule.** JetBrains Mono is reserved for values that came from the dataset. Never use it for UI numbering, labels or decoration.

**The Caps Carry Rank Rule.** Rank comes from the condensed caps and weight, not from piling up sizes: one hero, one display size, one headline size.

## Layout

A single centred column, at most 72rem wide (`max-w-6xl`), with 16px gutters on phones and 24px from 40rem up. The page runs header, hero, three steps, then the tool, then a footer.

- **Hero:** two columns from 64rem (about 1.15 : 0.85): the promise on the left, the example verdict on the right; one column below that.
- **Steps:** three across from 48rem, stacked below.
- **Tool:** a 5 : 7 split from 64rem, from the first visit. Left: load panel, then the requirements form. Right: the fit report (or its placeholder) and export, pinned 16px from the top while it fits on screen. The profile spans the full width beneath. Phones get one column in the same task order, with check rows stacked as labelled blocks.
- **Tables** never make the page scroll sideways: the column table scrolls inside its own labelled region, with a sticky first column and a hint only when it actually overflows.
- **Rhythm:** panels sit 20px apart with 16–24px padding; fields and groups are spaced 4–28px.

## Elevation & Depth

Depth comes from tonal steps and light, not heavy shadows. Panels are inner-lit: a faint highlight along the top edge and a long, soft shadow beneath. The main action glows in its own colour. A wide radial magenta glow sits behind the header and hero on its own layer and breathes slowly.

### Shadow Vocabulary
- **Panel** (`inset 0 1px 0 rgb(255 255 255 / 0.04), 0 20px 50px -20px rgb(0 0 0 / 0.6)`; light: `0 1px 2px rgb(11 11 13 / 0.05), 0 12px 30px -16px rgb(11 11 13 / 0.15)`): every tool panel and the hero example card.
- **Glow** (`0 8px 30px rgb(255 79 200 / 0.35)`; light: `0 8px 24px rgb(176 18 127 / 0.22)`): the primary button, and the drop zone while a file is dragged over it.
- **Live dot** (`0 0 10px` pass green): the dot in the privacy badge.

### Named Rules
**The No Nesting Rule.** A panel never contains another bordered card. Inside a panel, group with a tint (the verdict), hairlines (stat tiles, check rows) or spacing.

## Shapes

Gently rounded throughout, in three steps: 6px chips and badges, 10px controls (buttons, fields, the drop zone, tables), 16px panels and the verdict tint. Pills (full radius) only for the privacy badge, skipped-requirement chips and meter tracks. Bars start square at their baseline and round only at the data end. Borders are 1px hairlines; the drop zone is a 2px dashed outline that turns solid magenta while dragging.

## Components

Inner-lit and precise: rounded panels lit from within, hairline edges, one glowing action.

### Buttons
- **Shape:** gently rounded (10px), at least 44px tall.
- **Primary:** Filter Magenta fill, dark text, the magenta glow; hover lightens to Spec Magenta. Only one is on screen at a time.
- **Secondary:** Panel Raised fill with an Edge Gray outline; hover turns the outline magenta.
- **States:** hover lifts 1px, press sinks 1px, disabled is 60% opacity with a not-allowed cursor. Focus is a 2px Spec Magenta ring, 2px out.

### Inputs / Fields
- **Style:** Panel Raised fill, Edge Gray outline, 10px radius, 44px tall; what the user types is in Spec Magenta, semibold.
- **Hover:** the outline lightens to Smoke Gray.
- **Error:** a 2px Fail Red outline, plus a Fail Red message under the field that starts with the word "Error:", so it never relies on colour.

### Panels
- **Corner Style:** 16px.
- **Background:** Panel, with a Hairline border and the panel shadow.
- **Heading:** condensed caps headline.
- **Padding:** 16px, 24px from 40rem.

### Chips
- **Value chip:** Panel Raised, 6px radius, JetBrains Mono: a value from the file.
- **Type badge:** outlined in Edge Gray, 6px radius, small semibold text.
- **Skipped-requirement chip:** dashed Edge Gray pill, Smoke Gray text.

### Verdict and Meter (signature)
The verdict is a borderless Panel Raised tint inside the report: status icon, the verdict word in display caps, the counts in words, a thin segmented meter, the next step, and a decorative stamp ("Accepted" / "Accepted with notes" / "Rejected") outlined in the status colour. The meter is one block per status, as wide as its share of the checks, 2px apart: pass solid, warn single-hatched, fail cross-hatched. Each check row repeats the mark: icon, word, and a small hatched swatch for warn and fail. Meters and bars are decorative twins of numbers printed beside them and are hidden from screen readers.

### Profile Visuals
Stat tiles are open (a hairline above, no box) with the label in small caps and the number in display caps. Missing values show as a hatched Fail Red bar on a Hairline track under the count; the most common values show neutral share bars under each value.

### Navigation and Shell
A slim header: the wordmark in condensed caps with a magenta "ss", and the privacy badge (pill, Edge Gray outline, live green dot). A footer carries the full privacy sentence with a lock icon. There is no other navigation; the hero's two buttons lead into the tool.

### Motion
One easing curve (`cubic-bezier(0.2, 0.8, 0.2, 1)`). Panels rise in (600ms, opacity and 12px); meter parts fill from the left (900ms, 120ms apart); the hero glow breathes (8s); buttons and toggles ease over 200ms. Every animation ends on the resting look, and reduced motion removes durations and delays.

## Do's and Don'ts

### Do:
- **Do** write everything the user asked for in Spec Magenta and everything the file contains in neutral ink.
- **Do** hatch every off-target mark: warn single, fail crossed, missing values at 135°.
- **Do** pair every status with an icon and a word; a bar or meter always sits beside its number in text.
- **Do** keep one Filter Magenta button on screen at a time.
- **Do** check new colour pairs by calculation: 4.5:1 for text, 3:1 for control outlines, in both themes.
- **Do** end every animation on the resting look and let reduced motion show it at once.

### Don't:
- **Don't** use magenta for status, decoration, or anything from the file.
- **Don't** use JetBrains Mono outside dataset values.
- **Don't** put a bordered card inside a panel.
- **Don't** reuse the portfolio's teal, Saira Condensed, IBM Plex, notched corners or pulse-grid background.
- **Don't** bring back the Field book's yellow band, grid paper or system-font-only type.
- **Don't** add eyebrow or kicker labels above headings, gradient text, or one-sided border stripes on rounded boxes.
