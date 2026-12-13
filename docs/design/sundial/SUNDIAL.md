# Sundial: the Stedio app's design rules

Status: approved by Guy on 10 Dec 2026 (PM-780). The source of truth is the clickable mockup
(https://claude.ai/artifact/2Kq7zeedzw1x468LEEZqC4, round 27). Its exact values are in `tokens.json` and the
mockup-to-code spec is in `handoff.md`.

This file is for every thread that touches the app's look. Read it before designing or building any app screen. When
the mockup and this file disagree, the mockup wins. Fix this file in the same PR.

**Scope:** the mobile app only. The website and the clinic portal keep their own look; a website round comes after the
app ships (W13).

The app is not built in Sundial yet. Step 3 of the plan builds it. Until then the app runs on Duet
(`packages/tokens/src/duet.ts`).

## 1. What makes it Sundial

**The 24-hour dial is the signature.**
- The Overview shows a person's day as a clock face: midnight at the top, noon at the bottom, like a 24-hour clock
  (Guy, 12 Dec 2026, PM-862; it was noon at the top until then).
- Glucose is a single ink line, and the person's own range is a green band.
- Sleep and walks from Apple Health / Health Connect sit on an outer ring.
- Meals are dots on the inside.

**Floating islands around the dial.** Four corner values sit on their own small cards and never overlap the dial:
- pump insulin
- pump battery
- time in range
- sensor days left

If a device is missing, the islands show what the person's own sources report instead (see `handoff.md`, device
states).

**Sky.** Behind every base screen, a time-of-day sky dissolves into a warm veil.
- The dial is a raised frosted glass plate that shows the same sky.
- The theme (day or night) picks the colours, and the clock picks the sky.
- Day theme after sunset uses a light dusk sky, never the dark night image under dark text.

**Numerals.**
- Karantina regular is used ONLY on the dial centre, the four islands, and numbers of 44 pt or more.
- Every other number is Barlow Condensed 500 with tabular figures.
- Text is Heebo. On iPhone, a text with no Hebrew letters uses the system font (San Francisco) at the same weight; any text with Hebrew stays Heebo; Android is Heebo everywhere (Guy, 11 Dec 2026). Numbers keep Karantina and Barlow Condensed.
- Text fields follow the same face rule as the text around them (`inputFace()`), and every text size is one of the six steps below; `test/type-scale.test.ts` in the app enforces it (Guy, 12 Dec 2026, PM-848).

**Our green.** One brand green: day `#0B7A75`, night `#14958D`. It is used for primary buttons, the + button, the
walk arc, the "now" marker and the active tab dot.
- Orange means a warning (low battery, no connection).
- Red means a stop (pump stopped, no reading).
- Indigo is used for sleep and above-range.
- Amber is used for below-range.
- No other accent colours.

## 2. Never (the drift list)

These are the "Claude default" signatures Guy rejected (6 Dec). If a screen starts to look like any of these, stop:
- muted teal as a theme colour
- pill-shaped buttons (buttons and fields have a 14 radius; chips and badges 7)
- eyebrow tags over two-tone headlines
- Inter as the text face, or the system font for Hebrew or for numbers
- cream plus serif plus clay

Also never:
- **Large page titles.** Guy dislikes them. The screen name in the header is enough, also for accessibility.
- **A decorative dot** on round icons or on the + button.
- **Side edges on mentor bubbles.** The user's bubble is green.
- **Text, links or badges crossing the dial's inner circle.** Everything in the centre stays within 78 of 158 viewBox
  units. Long explanations go to the line under the dial.
- **Source names in the legend.** Write "Sleep", not "Sleep · Apple Health". Tooltips keep the source name.
- **Middle-dot strings** such as "A · B · C". Write a short sentence instead: "Bolus 6.5 U at 12:38, from the pump".
- **Content scrolling under a bottom bar.** Lists end above the bar, and bars are solid or frosted, never see-through
  buttons.
- **Banners or centre badges for alerts.** Red and orange alerts are a floating card (rounded, shadow, icon circle,
  chevron).
- **Anything predictive, any dose, any app-set threshold.** The range is always the person's own.
- **Hand-drawn logos for Apple or Google.** Use the brands' own buttons and rules.

## 3. Colour

Exact day and night values are in `tokens.json` under `color.day` and `color.night`, with a role for each key. The
rules:
- **In-range bars** use the soft green `inrS`. Full green `inr` is used only when a bar is tapped.
- **Switches.** On is ink. Off is an outline.
- **On the sky (day),** secondary text is `#4D5049` and red text `#AD1F1F`, so that AA holds on every sky.
- **Islands and cards on the sky** get the island gradient (day `#FFFFFF` to `#F2F0E9`, night `#2A2C48` to `#1E2038`)
  with a 1 px inset border.
- **Contrast.** Every text passes WCAG 2.1 AA (4.5:1, or 3:1 for large text) on every sky (dawn, noon, golden, dusk,
  night). Check it with the contrast scan before merging any colour change.

## 4. Type

The scale has six steps, and nothing else is used:

| Step | Size / weight | Use |
|---|---|---|
| label | 11 / 500 | badges, tab labels, units |
| small | 13 / 400 | secondary lines, captions |
| body | 16 / 400 | rows, body |
| lead | 17 / 500 | emphasised lines |
| heading | 20 / 500 | sheet titles, the opened insight's title |
| title | 32 / 500 | the rare big title |

Numbers and units:
- Dial centre: 68 Karantina.
- Islands: 30 Karantina.
- Big number entry: 60 Karantina.
- Units are always small, next to their number, and never split from it.

Insight sentence on the Overview card (Guy, 12 Dec 2026, PM-848: like the rest of the text):
- 16 / 500, up to 4 lines.
- Anything longer is cut with "More info".

## 5. Shape, space, depth

- **Radius:** chip 7, field and button 14, island 16, tile 18, group and card 22, insight card 24, sheet 30.
- **Space:**
  - Cards sit 16 from the screen edge, and text 20.
  - Card padding is 14/16.
  - Rows are 11 top and bottom, with a 12 gap.
  - Stacks use a 10 gap.
  - Buttons and fields are 50 high.
- **Hit areas:** every control is at least 44 × 44 pt, even when it looks smaller.
- **Depth:**
  - The dial has a real shadow so it floats above the sky: day `0 14 34 rgba(60,45,25,.16)`, night stronger.
  - The tab bar and bottom bars are frosted.
  - A sheet pushes the screen behind it back (scale .92, dimmed).

## 6. Motion

Exact values are in `tokens.json` under `motion`.
- **Press:** pressing scales a control to .96 on touch-down, and rows tint.
- **Sheets** move in 300 ms on the iOS sheet curve.
- **Insights** open by growing out of their card and close back into it.
- **Tooltips** pop from the mark.
- **Snackbars** slide up and carry Undo.
- **The trace** draws itself in only on first open and after the first meal is saved.
- **Reduced motion** replaces all of this with short cross-fades.

## 7. The dial, exactly

- **Size:** viewBox 316 (centre 158), drawn at 272.
- **Glucose ring:** radius 84 to 131.
- **Outer elements:** sleep and walk arcs at radius 138 (stroke 7), the "now" marker at 146, hour labels at 152.
- **Orientation:** midnight at the top, noon at the bottom, like a 24-hour clock, in the app, on the watch, in the
  widgets and on the website (Guy, 12 Dec 2026, PM-862). The dial never mirrors in right-to-left languages (Guy, 10 Dec
  2026, PM-800).
- **Centre (PM-862):** always the reading now (or the device state now), whatever period the dial shows; a past day
  or a week changes the drawing, never the centre number (Guy, 12 Dec 2026).
- **Touch a time (PM-862):** a touch or drag on the ring shows what was recorded at that time in the centre: the value,
  the unit, and the badge holding the reading's clock time (ink fill, like the tooltips). A thin ink hand at 55% marks
  the time and a ring dot sits on the trace; the "now" hand dims to 35% and loses its word. It stays 3 seconds after the
  finger lifts, then the reading now returns; a tap in the centre returns at once. A time with nothing recorded shows
  "—" and "No reading"; a week or longer shows the typical day's median for that half hour ("typical at 14:00").
  Screen readers get an adjustable element that moves 15 minutes per swipe. Recorded data only, nothing ahead of now.
- **Zoom (PM-904, Guy 13 Dec 2026):** on a day's dial (24 hours or Day) a pinch steps through 24, 12, 6, 3 and 1 hours;
  a double tap steps to the next level (1 hour back to 24). No − / + buttons (Guy). Zoomed in, the ring shows the
  window from the top clockwise, ending on the first quarter-window mark after now; the four rim labels sit exactly
  where 00 / 06 / 12 / 18 sit and show the window's times (never times inside the ring); the minor ticks stay; the
  sun and moon are hidden. The caption reads "12 hours" … "1 hour", with the window's times and ‹ › (earlier, later,
  half a window, never past now) under it. Finger sticks are drawn with a sensor too (ink dots, 7 when zoomed, their
  value beside them from 3 hours down); boluses (never basal) are accent diamonds at radius 80, as recorded. Each
  finger stick and bolus is a tip button. Screen readers: zoom in / zoom out actions on the dial. The dial tour has a
  "Pinch to look closer" card; people who saw the tour before get that card alone, once.
- **Readability marks:** outside the disc, a crescent moon centred above it over "00" and a sun centred below it under
  "12", both 26 px, ink2, 4 px from the disc edge (decorative, hidden from screen readers). Inside, the "12" and "00"
  labels stay, with short minor ticks at 03, 09, 15 and 21 from radius 146 to 153, stroke 1.2, ink2, round caps. In the
  app the caption row and the legend move down by the sun's size (26 px) so nothing touches it.
- **The "now" word:** "now" (Hebrew "עכשיו"), Heebo 12 semibold in accentText (#0A6560 by day), at the inner end of the
  now hand. Its line is at a right angle to the hand and its baseline faces the hand, so hand and word form a T. Where
  that would read upside down the word turns half a turn and its baseline moves in by its height (r 74 to r 65), so it
  always reads upright and stays inside the inner circle (r 78) (Guy, 10 Dec 2026, PM-800).
- **Glucose scale:** piecewise.

  | Glucose (mg/dL) | Share of the ring |
  |---|---|
  | 40 to 70 | 22% |
  | 70 to 180 (range) | 56% |
  | 180 to 250 | 11% |
  | 250 to 400 | 11% |

  The band follows the person's own range in the app.
- **Out of range:** parts outside the range are filled indigo (above) or amber (below) between the line and the band.
- **Centre:**
  - The trend arrow.
  - The value: on multi-day periods, the day's average or the typical-day median, never "now".
  - The label.
  - The range badge (In range, Below range, Above range), from the person's own range. It is a label only, with no
    sound.
- **Taps:** every mark is a button and shows a tooltip.
- **Short phones:** on an 812 pt screen the dial is 244. On an SE (667) it is 212, and the insight shows no chart.

## 8. Where this applies

- **Every app screen in the mockup's 12 groups, plus "Outside the app":**
  - Live Activity
  - Dynamic Island
  - CarPlay
  - Apple Watch
  - home widgets
  - and the Android counterparts: Live Update, status-bar chip, widgets, Wear OS
- **Unchanged from today's app:**
  - Structure, features and layouts.
  - The Settings Simple/Advanced switch, the Games layout, the Body/Food stat cards, journal entry details, My Stedio
    accessories.

  Only the look changes.
- **Behaviour the mockup cannot show** (large text, text fit, screen-reader order) is in
  `/mnt/project-files/design-pm780/build-notes.md` and repeated in `handoff.md`.
