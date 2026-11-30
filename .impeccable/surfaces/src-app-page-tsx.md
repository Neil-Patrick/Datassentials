---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/components/DatasetChecker.tsx","src/components/FitReportView.tsx","src/components/ProfileView.tsx","src/components/RequirementsForm.tsx","src/components/FileDropZone.tsx"]
---

## Scope

The single tool page: load, requirements, fit report, export, and profile. Mode: **Operate**. The build is code-led (there's no image generation here). The world lends type, palette, density, and one signature move; layout, navigation, and controls stay standard web components.

## Audience and job

Data and ML practitioners, and non-specialists with a CSV (see PRODUCT.md). Job: load one file, say what they need, and leave knowing whether it fits and what to fix, with an export. Voice: a friendly guide that stays exact about numbers.

## Constraints

- Everything in CLAUDE.md: tokens only in `src/app/globals.css` `@theme`.
- System fonts only, no third-party requests.
- WCAG AA, 44px targets, and status shown as icon plus word.
- No page-level horizontal scroll; wide tables scroll inside a labeled container.
- Respect reduced motion.

## Memorable moment

The blue/graphite split: everything the user asked for is written in blue ink, so the report shows at a glance where their spec meets the file.

## Unresolved

- Friendly-guide copy is not approved yet. The verdict's "what to fix" sentence was only a suggestion in the preview.
- The "Rejected" margin stamp wording and its warn and pass variants need deciding.

## Direction contract

THESIS: Checking a dataset is fieldwork. You go out with a spec, take readings, and log what you found against the tolerance. This surface refuses both the grey SaaS card dashboard and the developer console.

OWN-WORLD: A surveyor's weatherproof level book. A committed high-vis yellow header band with a heavy graphite rule. Faint green grid paper on the page ground only. Near-white sheets, graphite ink, and 4px corners with no shadows. Column heads are in small tracked caps over a double rule, with tabular figures throughout. Requirement values are always in blue ink; findings are in graphite. Pass, warn, and fail are inked green, amber-brown, and red, each with an icon and a word. Dark mode is a graphite board with the same yellow band.

STORY: The visitor sees immediately that their file stays on the device, loads a dataset, writes what they need in blue, and reads a logged verdict with a reason per check. They believe the result because each line shows "you need" beside "found". They download the report and leave.

FIRST VIEWPORT: The yellow band runs full width with the product name and lock-icon privacy line. Below it, on desktop, is a 5/7 split: the left column holds "Load a dataset" (drop zone and file summary), then "What do you need" (the form, values in blue ink, then Check fit). The right column holds the fit report: the boxed verdict with the margin stamp and the summary, then the level-book check table (Check · You need · Found · Result) and its blue/graphite legend, then the downloads. The profile table spans the full width below. On phones the order is load, requirements, report, profile, and checks stack as labeled blocks. The primary action is Check fit, at the end of the left column.

FORM: Surveyor's field book (level book). Position 6 on my ordered list. seed:a231d814cdf54b69

Raises:
- Orienteering map: one reserved colour for the user's own layer over the fixed data (the blue ink).
- Jet-age ticket wallet: nothing silently disappears; states get stamped, and unchecked requirements stay visible as "Not checked".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
