---
name: Datassentials
description: A one-time dataset checker drawn as a surveyor's field book, with the user's spec in blue ink and the file's facts in graphite.
colors:
  spec-ink-blue: "#1c4f9c"
  cover-yellow: "#f2c414"
  cover-ink: "#1d1f17"
  pass-green: "#2c6a2c"
  warn-amber: "#8a5300"
  fail-red: "#b02a1f"
  graphite: "#20241b"
  pencil-gray: "#545b4a"
  grid-paper: "#eef1e6"
  grid-line: "rgb(60 90 40 / 0.07)"
  sheet: "#fbfcf7"
  inset-paper: "#f4f6ec"
  value-chip: "#eef1e6"
  verdict-tint: "#fff6dc"
  hairline: "#c9cfbb"
  strong-rule: "#7d8670"
typography:
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.333
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  hint:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0.12em"
  ruling:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.43
    letterSpacing: "0.12em"
  data:
    fontFamily: "ui-monospace, Cascadia Mono, Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sheet: "4px"
spacing:
  unit: "4px"
  sheet-padding: "16px"
  sheet-padding-wide: "24px"
  section-gap: "20px"
  form-gap: "28px"
  grid: "24px"
  target: "44px"
components:
  cover-band:
    backgroundColor: "{colors.cover-yellow}"
    textColor: "{colors.cover-ink}"
    typography: "{typography.headline}"
    padding: "16px"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  button-primary:
    backgroundColor: "{colors.cover-ink}"
    textColor: "{colors.cover-yellow}"
    rounded: "{rounded.sheet}"
    padding: "8px 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sheet}"
    padding: "8px 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.spec-ink-blue}"
    rounded: "{rounded.sheet}"
    padding: "8px 12px"
    height: "44px"
  verdict:
    backgroundColor: "{colors.verdict-tint}"
    textColor: "{colors.graphite}"
    typography: "{typography.display}"
    rounded: "{rounded.sheet}"
    padding: "16px"
  value-chip:
    backgroundColor: "{colors.value-chip}"
    textColor: "{colors.graphite}"
    typography: "{typography.data}"
    rounded: "{rounded.sheet}"
    padding: "0 4px"
---

# Design System: Datassentials

## Overview

**Creative North Star: "The Surveyor's Field Book"**

Checking a dataset is fieldwork. You go out with a specification, take readings, and log what you found against the tolerance. The whole interface is drawn as a weatherproof level book:
- a high-visibility yellow cover across the top
- faint green grid paper underneath
- near-white sheets laid on that paper
- ruled columns where every reading is written down

The system refuses both the grey SaaS card dashboard and the developer console.

The book has one signature, and everything else serves it: **what the user asked for is written in blue ink, and what the file contains is written in graphite.** A fit report then reads at a glance as a set of entries where the spec meets the data. The character is ruled and plain-spoken: small square corners, graphite outlines, double rules under column heads, and no shadows or ornament. The tool is meant to read like a careful instrument record, not a product being sold.

Density is a working density. Sections stack in task order (load, say what you need, read the verdict, export, read the profile), with generous separation between sheets and tight grouping inside them. Dark mode keeps the book: a graphite board under the same yellow cover.

**Key Characteristics:**
- A yellow cover band over a 4px graphite rule; the grid-paper ground shows between flat sheets.
- Blue ink only for the user's own spec; graphite for everything the file contains.
- Tracked small-caps rulings for column heads and form groups, with double rules under table heads.
- Pass, warn and fail are always an icon plus a word, inked in their status colour.
- System fonts only, with tabular figures, and monospace reserved for dataset values.
- Flat: depth comes from paper, rules and borders, never shadows.

## Colors

A restrained field palette: graphite on tinted paper, one committed yellow for the cover, and one blue ink that belongs to the user.

### Primary
- **Spec Ink Blue** (#1c4f9c; dark #8ab4f2): the user's own words and numbers, and nothing else. It colours typed values in every field and textarea, the "You need" column of the fit report, column names the user typed when they appear in check labels, the legend swatch, focus rings, the text caret, selection highlight (at 25%), checkboxes and radios, and the progress bar.

### Secondary
- **Cover Yellow** (#f2c414; dark #e0b40f): the field book's cover. It fills the full-width header band and is the text colour of the primary button. It never appears as a fill inside the sheets.
- **Cover Ink** (#1d1f17; dark #16180f text on the yellow band): the text and 4px rule of the cover band, and the fill of the primary button in light mode. In dark mode the primary button turns into Cover Yellow with Cover Ink text.

### Tertiary
- **Pass Green** (#2c6a2c; dark #86c97f), **Warn Amber** (#8a5300; dark #e8b04a) and **Fail Red** (#b02a1f; dark #f28b82): status inks for check results, the verdict icon and stamp, the out-of-date notice, error text and invalid-field borders. Each pairs with an icon and a word.

### Neutral
- **Graphite** (#20241b; dark #e6e9dc): body text and everything the file contains, plus outlined buttons and the heavy rules under rulings.
- **Pencil Gray** (#545b4a; dark #a9b09b): hints, descriptions, legend text, column heads and not-checked chips.
- **Grid Paper** (#eef1e6; dark #161a12): the page ground, overlaid with a 24px grid of Grid Line (`rgb(60 90 40 / 0.07)`; dark `rgb(200 220 170 / 0.05)`).
- **Sheet** (#fbfcf7; dark #1f241a): every section, table and input background.
- **Inset Paper** (#f4f6ec; dark #1b2016): the dashed drop area inside the load sheet.
- **Value Chip** (#eef1e6; dark #2a3022): the ground behind monospace dataset values.
- **Verdict Tint** (#fff6dc; dark #2a2614): the boxed verdict entry.
- **Hairline** (#c9cfbb; dark #3a4232): sheet borders, row dividers and the summary grid.
- **Strong Rule** (#7d8670; dark #6b745d): input borders, the dashed drop zone and scrollbar thumbs.

### Named Rules
**The Blue Ink Rule.** Spec Ink Blue marks what the user asked for, and only that. If a value did not come from the user, it is not blue. If it did, it is blue wherever it appears.

**The Cover Stays on the Cover Rule.** Cover Yellow is the band and the primary button's lettering. It is never a section background, highlight or decoration inside the book.

Every text pair above meets WCAG AA (at least 4.5:1) in light and dark; the lowest measured pair is 6.09:1.

## Typography

**Body Font:** system-ui (with -apple-system, Segoe UI, Roboto, sans-serif)
**Data Font:** ui-monospace (with Cascadia Mono, Menlo, Consolas, monospace)

**Character:** One workhorse sans carries the whole book, the way printed field books use one plain face for every ruling and entry. Tabular figures keep numbers lined up in columns. Monospace appears only where a value is copied out of the file.

### Hierarchy
- **Display** (800, 1.5rem, 1.25): the verdict word ("Does not fit") inside the verdict box.
- **Headline** (700, 1.5rem, 1.333): the product name on the cover band.
- **Title** (600, 1.125rem, 1.375): sheet headings ("Load a dataset", "Fit report", "Columns").
- **Body** (400, 1rem, 1.5, tabular figures): field labels (600), check entries, status lines and summary values.
- **Hint** (400, 0.875rem, 1.43, Pencil Gray): hints under labels, sample descriptions and the legend.
- **Ruling** (700, 0.875rem, 0.12em tracking, uppercase, Graphite over a 2px rule): form group headings such as COLUMNS and MISSING VALUES.
- **Label** (700, 0.75rem, 0.12em tracking, uppercase, Pencil Gray): table column heads and summary-grid labels.
- **Data** (400, 0.75rem monospace, on Value Chip): example values and top values. Column names in the profile table use 0.875rem monospace.

### Named Rules
**The Ruling Rule.** Group headings are printed rulings: tracked caps over a rule, at least as strong as the labels they group. A group of one field gets no ruling; its label is enough.

**The Data Face Rule.** Monospace means "this came from the file". It is never used for interface text, headings or buttons.

## Layout

The page is a full-width cover band, then a centred container up to 72rem wide with 1rem side padding. Below that is the grid-paper ground, with the 24px grid visible only on the page background.

- **Before a dataset is loaded:** a single load sheet up to 42rem wide.
- **After loading, at 64rem and wider:**
  - two columns in a 5:7 split with a 1.25rem gap
  - left: load, then requirements
  - right: the fit report, then export
  - the dataset profile spans both columns below
- **Narrower screens:** one column in the same task order.
- **Sheets:** 1rem padding (1.5rem from 40rem up). Form groups are spaced 1.75rem apart, and fields within a group 1rem apart.
- **Fit report entries:** a four-column level-book row (Check, You need, Found, Result) from 40rem up. Below that, each entry stacks with the result first and visible "You need:" and "Found:" labels.
- **Wide tables** scroll inside their own labelled, focusable container, never the page. The first column stays fixed, and a "Scroll sideways to see all columns." hint appears only while the table actually overflows.
- **Interactive targets** are at least 44px tall. Radios meet that through their full-width labels.

## Elevation & Depth

The system is flat by construction. There are no shadows anywhere. Depth comes from material layering:
- sheets in Sheet sit on the Grid Paper ground
- the dashed drop area is set into the load sheet in Inset Paper
- the verdict is a 2px graphite-bordered box in Verdict Tint
- the cover band sits above everything on its 4px rule

### Named Rules
**The Flat Sheet Rule.** Paper does not float. Separation is a border, a rule, or a change of paper, never a shadow, glow or gradient.

## Shapes

Every corner is the same small, square-ish 4px radius: sheets, buttons, fields, the verdict box, the stamp, chips and value chips. Line style carries meaning:
- **Solid hairlines** divide.
- **2px graphite borders** make outlined buttons and the verdict box.
- **Double rules** sit under table column heads, as in a printed level book.
- **Dashed borders** mean "open or not yet": the drop area, requirements left blank, and the out-of-date notice.

## Components

### Cover Band
Ruled and plain-spoken, like the cover of the book. A full-width Cover Yellow band with a 4px Cover Ink rule beneath it. It holds the product name in Headline and a lock icon beside the privacy line.

### Buttons
- **Shape:** 4px corners, 2px border, minimum height 44px, 8px × 16px padding, weight 600. An icon (20px, stroked) sits 8px from the label when present.
- **Primary:** Cover Ink fill with Cover Yellow lettering in light mode, and Cover Yellow fill with Cover Ink lettering in dark mode. There is exactly one main action per sheet: "Choose file" before a dataset is loaded, then "Check fit". After a load, "Choose file" becomes a secondary button.
- **Secondary:** a Sheet background with a 2px Graphite outline and Graphite text (Clear, Add expected type, the sample buttons, and both downloads, which carry a download icon).
- **Focus:** a 2px Spec Ink Blue outline offset by 2px, applied globally. Disabled buttons drop to 60% opacity.

### Inputs / Fields
- **Style:** a Sheet background with a 1px Strong Rule border, 4px corners, minimum height 44px, and 8px × 12px padding. The typed value is in Spec Ink Blue at weight 600.
- **Focus:** the global 2px Spec Ink Blue outline.
- **Error:** the border becomes 2px Fail Red, and a Fail Red message beginning "Error:" follows the field.

### Sheets
- **Corner style:** 4px.
- **Background:** Sheet, with a 1px Hairline border and no shadow.
- **Internal padding:** 1rem, or 1.5rem from 40rem up.

### Level-Book Check Table (signature)
- **Head:** the fit report's checks sit under small tracked caps (Check, You need, Found, Result) over a 3px double Graphite rule.
- **Entries:** each is separated by a hairline:
  - the check name in Graphite weight 600, with any user-typed column name in blue
  - the requirement in Spec Ink Blue weight 600
  - the finding in Graphite
  - the result as an icon plus a word in its status ink
- **Below the table:**
  - a legend explains the blue and graphite
  - requirements left blank stay visible as dashed Pencil Gray chips

### Verdict Box and Stamp
- **The box:** a Verdict Tint box with a 2px Graphite border, a 32px status icon, the verdict in Display, a count summary, and a bold next-step line.
- **The stamp:** a tracked-caps label ("Accepted", "Accepted with notes", "Rejected") in the verdict's status ink with a 2px border of the same colour. It's decorative and hidden from screen readers, because the verdict text carries the meaning.

### Profile Grid and Column Table
- **Dataset summary:** a ruled grid of readings, with a Label over a weight-600 value in each cell, divided by Hairline gaps.
- **Column table:** uses the same Label heads and double rule. Dataset values appear as Data on Value Chips.

## Do's and Don'ts

### Do:
- **Do** write every value the user supplied in Spec Ink Blue (#1c4f9c): field values, the "You need" column, and user-typed column names in check labels.
- **Do** pair every status colour with an icon and a word (Pass, Warn, Fail); colour is never the only signal.
- **Do** keep the 24px grid on the page ground only; sheets, tables and inputs sit on plain Sheet.
- **Do** use the system font stacks with tabular figures, and keep every target at least 44px.
- **Do** use dashed borders only for things that are open or not yet done (the drop area, blank requirements, an out-of-date report).

### Don't:
- **Don't** add shadows, glows or gradients; separation is borders, rules and paper.
- **Don't** use Cover Yellow inside the sheets, or introduce a second accent colour.
- **Don't** use monospace for interface text; it marks dataset values only.
- **Don't** put a small label above a heading, or a ruling over a single field.
- **Don't** let a wide table scroll the page; it scrolls in its own labelled container.
