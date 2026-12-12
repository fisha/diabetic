# Sundial handoff: from the mockup to the Expo app

The design is final; Guy approved it on 10 Dec 2026 (PM-780). This document is step 2 of the plan. Step 3 builds the
real app with the vendored `expo-animation`, `expo-native-ui` and `react-native-best-practices` skills. Step 4 is
gestures, choreography and finding animation opportunities on the real app.

- **Mockup:** https://claude.ai/artifact/2Kq7zeedzw1x468LEEZqC4. Every screen in Day and Night, English and Hebrew
  (RTL), with the sky switch in the sidebar.
- **Mockup sources:** `/mnt/project-files/design-pm780/proto/`. Values were taken from them: `base.py` (colours),
  `kit.py` (components), `overview3.py` (dial), `shell.html` (sky, motion), `assemble.py` (type scale).
- **Rules:** `SUNDIAL.md`.
- **Values:** `tokens.json`.

## 0. How to build it (order and guardrails)

1. **Tokens first.**
   - Add `packages/tokens/src/sundial.ts` next to `duet.ts`, with the same keys the screens already use. The mapping
     is in section 1. Then the screens keep their colour roles.
   - Add the Sundial type scale, radii, motion and the dial scale from `tokens.json`.
   - Switch the theme provider (`src/theme/ThemeProvider.tsx`) to Sundial behind one flag, so the switch is one line.
2. **Fonts.**
   - Heebo 400, 500 and 700; Karantina 400; Barlow Condensed 500; Roboto Medium (Google button only). All are SIL
     OFL.
   - Bundle them in `assets/fonts` and register them with expo-font.
   - Adding fonts is an OTA-safe change. They are JS assets, not native.
3. **Shared components** (section 2), then the dial (section 3), then the screens group by group (section 9).
4. **Sky** (section 4).
   - Draw the image with React Native's own `Image`, and the veil, island gradients and dial frost as
     `react-native-svg` gradients (already in the app). This needs no new native code.
   - The frosted tab bar and bottom bars use `expo-blur`, a new native module. Guy approved it on 10 Dec 2026; it
     ships in the next combined local build. Until a build carrying it is installed, the bars use the solid
     fallback (bg at 94%), which already passes contrast.
   - The five sky images are in `docs/design/sundial/sky/` (dawn, noon, golden, dusk, night). Copy them into the
     app's assets.
5. **Keep today's structure.** Do not add, remove or move features. Only the look changes.
   - Missing states go to `docs/design-gaps.md`.
   - Every PR runs `regulatory-check` and `privacy-compliance`, and says what the mentor learns. For a pure restyle
     the answer is nothing; name the small signal it could add.
6. **Screenshots.** Re-shoot the app's real screenshots (website, stores) after the build.

## 1. Token mapping (Sundial to today's keys)

`duet.ts` keys on the left, so screens need no rename. The values are day / night.

| App key | Sundial token | Day | Night |
|---|---|---|---|
| surfaceBg | bg | #F7F7F3 | #0E0F1F |
| surfaceGroup, surfaceGroupRaised | card | #FFFFFF | #24263F |
| surfaceFill | track | #ECECE6 | #30324F |
| surfaceHairline | hair | #E6E5DE | #363859 |
| surfaceLine | ring | #CFCDC4 | #4C4E74 |
| ink | ink | #1D1B16 | #F5F1E8 |
| ink2, secondary, tertiary | ink2 (on sky, day: #4D5049) | #5A5D55 | #B5B0A3 |
| accent | acc / btn | #0B7A75 | #14958D |
| accentText | accT | #0A6560 | #6FD6CD |
| accentSoft | soft | #E4F2F1 | #10302E |
| accentSoft2 | inrS | #9CCFC9 | #1E5A55 |
| nodata | track | #ECECE6 | #30324F |
| dangerText | err (on sky, day: #AD1F1F) | #C62828 | #FF8A80 |
| (new) nite / above | nite | #2B2E63 | #6E9CF0 |
| (new) below | below | #B86200 | #F79009 |
| (new) belowOn | belowOn | #000000 | #1F1300 |
| (new) band | band | #DCEDEA | #16312F |
| (new) inrT | inrT | #07514D | #6FD6CD |
| warnFill (exists) | warning | #F79009 / text #1F1300 | same |

Keys not listed keep their current values until a screen proves otherwise. Write down any such case.

## 2. Shared components

Measurements are in points at a 390-wide screen. Exact numbers are in `tokens.json`.

| Component | Spec | States |
|---|---|---|
| Primary button | h 50, radius 14, fill acc, text btnOn 16/500, full width in bottom bars | press .96 (80 ms); disabled: 40% opacity, no press; loading: label replaced by a small spinner, same size |
| Secondary button | h 50, radius 14, 1.5 outline ring, text ink | press .96; on a bottom bar its fill is the card colour, never see-through |
| Sign in with Apple | native `ASAuthorizationAppleIDButton` (expo-apple-authentication `AppleAuthenticationButton`), style BLACK by day and WHITE by night, type CONTINUE, corner radius 14, h 50 | native |
| Sign in with Google | light: #FFFFFF, 1 px #747775 stroke, text #1F1F1F; dark: #131314, 1 px #8E918F, text #E3E3E3; official 4-colour G, Roboto Medium 15, "Continue with Google", radius 14, h 50 | press .96 |
| Back button | 40 round, 1.5 ring outline, chevron 18 (mirrored in RTL), with the screen name 19/500 beside it | press .96 |
| Group (list card) | card, radius 22, padding 2/14, rows separated by a hair line, no line after the last row | row press: ink 7% tint (60 ms) |
| Row | icon tile 36 (round, 1.5 ring outline, icon 18), label body, sub small ink2, value small ink2 (numbers in Barlow), trailing chevron / switch / check | one-line names and emails truncate with an ellipsis |
| Switch | 46×28. On: ink fill, card knob at the end. Off: 1.5 ink2 outline, ink2 knob at the start | role switch + on/off state |
| Field | label small ink2 above, box h 50, radius 14, card, 1 px hair border, value body | focus: 1.5 ink border; error: err border + message small err below |
| Number entry | box h 84, radius 18, 1.5 ink border, number Karantina 60, unit fixed and small | prevents unit mix-ups (round 6) |
| Card | card, radius 22, padding 14/16. On the sky: island gradient + 1 px inset border + 0 1 2 shadow | |
| Insight card (Overview) | radius 24; top line = page dots (Insight N of 3) + "More info ›"; sentence heading 20 (4th line → 17); chart only if the insight has one (180/70 band, walk vs other days) | whole card opens the insight (opening = read); grows out of the card (380 ms) |
| Island | card / island gradient, radius 16, padding 8/10/7, value Karantina 30 + unit label 11, label small ink2 | low battery: an orange badge REPLACES the label so the island never grows onto the dial |
| Range badge | radius 7, padding 0/8 (0/6 for Above and Below), label 11/500. In: inrS / inrT. Above: above / bg. Below: below / belowOn (day #000000, 4.8:1; night #1F1300) | label only |
| Segmented dots (period, filters) | text 15, active ink 500 + 6 px acc dot under it, others ink2 | |
| Tab bar | h 88, frosted (bg 72% + blur 18), 4 tabs (icon 22 + label 12) + the round + button 54 (acc) at the end; active = ink + 5 px acc dot | labels capped at 1.3× in large text, long press shows the large label |
| Top reading pill | card, radius 16, mini dial 20 + value Karantina 26 + "mg/dL" + "at 16:40" | |
| Sheet | from the bottom, radius 30, handle 40×5, title heading; screen behind scales .92 and dims to .6 | 300 ms, iOS sheet curve; drag to dismiss (step 4) |
| Floating alert | radius 20, padding 12/14, 40 icon circle, title 16/500 + line 13, chevron; red #C62828 (pump stopped) or orange #F79009 / #1F1300 (no connection) | slides down 260 ms; taps open the device |
| Snackbar | ink fill, bg text, radius 14, min h 48, 16 px from the edges, 104 from the bottom, Undo underlined | in 240 ms, out 180 ms, 4 s |
| Tooltip | ink fill, bg text, radius 12, padding 7/11, 2 lines (what / source) | pops from the mark (160 ms) |
| Mentor bubble | mentor: card, no side edge; user: acc fill, btnOn text | |

## 3. The dial (Overview)

The dial is one SVG (react-native-svg, already in the app) in a 272 round view. Geometry:
- **Scale:** viewBox 316, centre 158.
- **Glucose ring:** radius 84 to 131, mapped with the piecewise scale from `tokens.json`.
- **Range band:** a stroke at the middle of rmap(low) to rmap(high), as wide as that span, coloured `band`. It uses the
  person's own range from settings.
- **Hairline** at radius 138.
- **Sleep and walk arcs** at radius 138, stroke 7, round caps. Sleep is nite; walk is acc (#0A6560 on the day sky).
- **Trace:** stroke 2.4 in ink, at the last 24 h's points. Midnight is at the top, angle = hour / 24 × 360° (PM-862; it was (hour − 12) / 24 until 12 Dec 2026).
- **Out-of-range fill:** polygons between the trace and the band edge, indigo above and amber below, at 70%.
- **"Now" marker:** a line from radius 78 to 146 plus a dot of radius 5, both acc.
- **Meals:** dots of radius 3.5 in ink2 at radius 74.
- **Hour labels** 00, 06, 12 and 18 at radius 152, 11/500, in ink.
- **Disc:** frosted sky (section 4).
  - Shadow: day 0 14 34 rgba(60,45,25,.16) and 0 3 8 rgba(60,45,25,.08). Night uses 0 0 0 at .55 / .35.
  - A 1 px inset white border (night 10%).
- **Centre** (everything within radius 78):
  - Trend arrow 17 in ink2.
  - Value: Karantina 68. It shrinks for 5 or more characters.
  - Label 12 ink2 ("mg/dL · now", "average", "typical-day median").
  - Range badge.
- **Islands:** four, placed fully outside the disc.
  - Top corners: pump insulin, pump battery (open the pump sheet).
  - Bottom row: time in range, the period caption, sensor days left (opens the sensor sheet).
  - The bottom islands and the caption share ONE row. It is a grid 1fr / auto / 1fr, so the caption sits centred on
    the DIAL (not between the islands).
  - The caption is 16/700 ink, max 172, and stands on the line of the island labels.
- **Legend** under the row: Sleep, Walk, Meals, Out of range. No source names.
- **Freshness line:** "Guardian 4 via CareLink, updated 2 min ago".
- **Periods:**
  - 24h and Day show the trace.
  - Week, 2 weeks, Month and 90 days show the typical day: the middle 50% band (ink at 22%), the 10–90 band (ink at
    10%, from 30 days) and the median line.
  - The insight's period tabs sit on the same card as its graph.
- **Device states** (mockup group "Overview · device states"):

  | State | What it shows |
  |---|---|
  | no reading | greyed last value |
  | warming up | countdown |
  | ended | — |
  | low battery | orange badge |
  | pump stopped | red floating card |
  | no connection | orange floating card |
  | no pump | top islands: Average today + Steps today (Health), or N meals today |
  | no sensor | check dots, centre = last check, bottom islands: Average of checks + checks today |
  | no pump and no sensor | top: insulin you logged + Steps today; the rest as no sensor |
  | 50 / 400 | see `ovs_low` and `ovs_high` |

- **Short phones:** on 812 pt the dial is 244; on 667 (SE) it is 212 and the insight has no chart.

## 4. Sky

On every base screen (not on sheets, not on Outside-the-app surfaces):
- **Background, from top:** the sky image as cover. A veil runs over it: white at .24 (0%), .40 (36%), .52 (70%) and
  .60 (100%) by day. At night the veil is night ink at .05, .12, .22 and .30.
- **Images:** dawn, noon, golden (afternoon), dusk (day theme after sunset) and night. The clock picks the image; the
  theme picks the colours.
- **Dial disc:** the same image, aligned to the screen as if seen through it. Over it is a radial frost: white .86 to
  36%, .42 at 37%, .30 at the edge. Night uses .72 / .30 / .20.
- **On the sky:**
  - Cards and islands use the island gradient.
  - Secondary text is #4D5049 and red text #AD1F1F by day.
  - Bottom bars are frosted (bg .86 + blur 16).
- **Check:** contrast passes AA on all five skies. The mockup's scan is `acall.js` + `acx.py`. Re-run an equivalent on
  device screenshots before shipping.
- **Source:** the sky images were made for Stedio by Claude during PM-780 (no third-party licence). Files in
  `docs/design/sundial/sky/`.

## 5. Motion (for step 3; step 4 refines gestures)

| Element | Trigger | Animation | Duration | Easing |
|---|---|---|---|---|
| Any button / island / card | touch down | scale .96 (rows: 7% ink tint) | 80 ms (60) | ease-out |
| Sheet | open / close | from the bottom; screen behind scale .92, y 12, radius 18, brightness .6 | 300 ms | cubic-bezier(.32,.72,0,1) |
| Insight | open from the Overview card | clip grows from the card to full screen, behind dims to .65 | 380 ms | same |
| Insight | back | reverse | 340 ms | same |
| Tooltip | tap a dial mark | scale .96 → 1 + fade, origin at the mark | 160 ms | cubic-bezier(.23,1,.32,1) |
| Snackbar | Mark as read, saves | up 16 + fade; out down 16 | 240 / 180 ms | same / ease-in |
| Floating alert | state starts | down 12 + fade | 260 ms | same |
| Dial trace | first open, first meal saved | draws along its length | 900 ms | ease-out |
| Reduced motion | all | cross-fade only | 160–200 ms | ease-out |

Use Reanimated on the UI thread, with springs for anything a finger moves (`expo-animation` skill). Add haptics only
on commit: save, Mark as read, a sheet snapping closed.

## 6. Content rules

- **Insight sentence:** see `SUNDIAL.md` §4.
- **Names and emails:** one line with an ellipsis.
- **Journal meal names:** at most two lines.
- **Numbers and units** never split.
- **Large text:**
  - The dial centre, the island numbers and the tab labels are capped at 1.3×.
  - Everything else scales fully.
  - The legend wraps.
  - The Journal filter row scrolls sideways.
  - At a larger text size the insight has no line limit; the card grows and the page scrolls.
- **Copy:** no middle-dot strings. Labels are unified: "Log it again", "Edit meal", "Talk about this meal".
- **Empty and first-run states:** from the mockup's "Overview · first run", `journal_empty`, `body_noperm` and
  `v_pending`. The dial tour runs the first time real readings are on the dial, never on an empty dial, and is
  available from Help.
- **Loading:** `ov_loading`, `meal_analysing` and `rep_running`. No fake progress. Show the real state, or a neutral
  placeholder.

## 7. Accessibility

- **Contrast:** AA everywhere (section 4).
- **Hit areas:** 44 × 44 pt everywhere.
- **Overview reading order:**
  1. reading and range
  2. time in range
  3. sensor
  4. pump insulin
  5. battery
  6. the insight

  The islands come after the dial in the accessibility order.
- **Dial marks** are buttons named with their tooltip text. The dial itself is an image named "Glucose on a 24-hour
  dial" with a summary.
- **Controls:**
  - Switches have the switch role.
  - Icon-only buttons have names.
  - The page dots read "Insight N of 3".
- **RTL:** Hebrew mirrors the layout. The dial does NOT mirror (clocks don't). Chevrons and the back arrow mirror.
  Numbers stay left-to-right.

## 8. Outside the app

These are native targets. They are built in the next combined local build (iOS + APK), never EAS cloud.

| Surface | Mockup | Code today |
|---|---|---|
| Live Activity (lock screen + states) | `la_lock`, `la_states` | targets/widget/HourActivity.swift |
| Dynamic Island | `la_island` | targets/widget |
| CarPlay / Watch Smart Stack (small family) | `carplay`, `watch_app` | SmallActivityView |
| Apple Watch app + complications | `watch_app`, `watch_faces` | targets/watch*, watch-widget |
| iOS home widgets | `widgets` | targets/widget/HomeWidget.swift |
| Android widgets (Reading, Today, Usual) | `and_widgets` | modules/stedio-widget (StedioWidgets.kt) |
| Android Live Update + status chip | `and_lock`, `and_states`, `and_chip` | NEW. Google may refuse promotion: then an ongoing notification without the chip |
| Wear OS app, tile, complications | `and_wear` | NEW (no Wear OS app today) |
| Android Auto | none | no reading-card slot on Android Auto |

All of these use the fixed dark palette (night tokens). A value older than 15 minutes greys out and shows "Not
current" with the reading's time, never the old value.

## 9. Screen map (all 187 mockup screens)

Mockup id = the `#` link in the mockup (e.g. `.../2Kq7zeedzw1x468LEEZqC4#ov_24h`). "Where" = the app code the screen restyles today; build each group against it.


### Tabs (3)

Where: src/app/(tabs)/*

| Mockup id | Screen |
|---|---|
| `settings` | Settings |
| `talk` | Talk |
| `journal` | Journal |

### Overview (41)

Where: src/app/(tabs)/overview.tsx, src/features/overview, insight/[key].tsx, insights.tsx, (sheets)/equipment, (sheets)/breakdown, summary.tsx

| Mockup id | Screen |
|---|---|
| `ov_24h` | Overview · 24 hours |
| `ov_24h_avg` | Overview · 24 hours · Averages |
| `ov_day` | Overview · Day |
| `ov_day_avg` | Overview · Day · Averages |
| `ov_week` | Overview · Week |
| `ov_week_avg` | Overview · Week · Averages |
| `ov_2w` | Overview · 2 weeks |
| `ov_2w_avg` | Overview · 2 weeks · Averages |
| `ov_month` | Overview · Month |
| `ov_month_avg` | Overview · Month · Averages |
| `ov_90` | Overview · 90 days |
| `ov_90_avg` | Overview · 90 days · Averages |
| `ov_24h_tap` | Overview · tapped point on the graph |
| `insight` | Insight screen |
| `body` | Body today: steps on the dial |
| `mealsheet` | Meal sheet |
| `insights` | All insights |
| `learning` | Learning your patterns |
| `summary` | Summary |
| `equip_pump` | Pump details sheet |
| `ov_24h_avg_bar` | Overview · 24 hours · tapped time of day |
| `ov_day_avg_bar` | Overview · Day · tapped time of day |
| `ov_week_bar` | Overview · Week · tapped day |
| `ov_week_avg_bar` | Overview · Week · tapped time of day |
| `ov_2w_bar` | Overview · 2 weeks · tapped day |
| `ov_2w_avg_bar` | Overview · 2 weeks · tapped time of day |
| `ov_month_bar` | Overview · Month · tapped day |
| `ov_month_avg_bar` | Overview · Month · tapped time of day |
| `ov_90_bar` | Overview · 90 days · tapped day |
| `ov_90_avg_bar` | Overview · 90 days · tapped time of day |
| `tiles_pick` | Body: what to show |
| `equip_sensor` | Sensor details sheet |
| `ov_tour1` | First visit · dial explainer 1 of 3 |
| `ov_tour2` | First visit · dial explainer 2 of 3 |
| `ov_tour3` | First visit · dial explainer 3 of 3 |
| `ovi_read` | Insights · No new insights (all read) |
| `ovi_learning` | Insights · No insights yet (first week) |
| `body_noperm` | Body · Apple Health not allowed |
| `bk_meals` | Food today: meals breakdown |
| `bk_sleep` | Body: sleep breakdown |
| `food_tiles` | Food: what the card shows |

### Overview · first run (4)

Where: src/features/overview (first-run states), src/features/onboarding

| Mockup id | Screen |
|---|---|
| `ovf_first` | First day · no device yet |
| `ovf_waiting` | First day · waiting for the first reading |
| `ovf_meal` | After logging a meal |
| `ov_loading` | Overview · loading (first open, slow network) |

### Overview · device states (12)

Where: src/features/overview (device states, PM-783 badge), src/features/devices

| Mockup id | Screen |
|---|---|
| `ovs_nodata` | State · No reading |
| `ovs_warmup` | State · Sensor warming up |
| `ovs_ended` | State · Sensor ended |
| `ovs_battery` | State · Low pump battery |
| `ovs_stopped` | State · Pump stopped |
| `ovs_offline` | State · No connection to the pump service |
| `ovs_high` | State · Glucose 400 (above range) |
| `ovs_low` | State · Glucose 50 (below range) |
| `ovs_nopump` | State · No pump (sensor only, e.g. Libre) |
| `ovs_nosensor` | State · No sensor (finger-stick checks) |
| `ovs_nopump2` | State · No pump, no Apple Health |
| `ovs_nodev` | State · No pump and no sensor (injections + finger-stick checks) |

### Talk (7)

Where: src/app/(tabs)/companion.tsx, src/features/companion

| Mockup id | Screen |
|---|---|
| `chat` | Typed conversation |
| `history` | Conversations |
| `voice` | Voice conversation |
| `games` | Games |
| `quiet` | Quiet mode |
| `game_play` | Games: question of the day |
| `game_paused` | Games: paused for a low reading |

### Journal (21)

Where: src/app/(tabs)/journal.tsx, src/features/journal, (sheets)/history.tsx

| Mockup id | Screen |
|---|---|
| `jentry` | Journal: insulin from the pump |
| `jentry_b` | Journal: bolus given with lunch |
| `jmeal` | Journal: lunch with its bolus |
| `jentry_walk` | Journal: walk |
| `journal_empty` | Journal · nothing logged yet |
| `journal_glucose` | Journal · Glucose filter |
| `journal_meals` | Journal · Meals filter |
| `journal_insulin` | Journal · Insulin filter |
| `journal_alerts` | Journal · Alerts filter (none today) |
| `journal_hold` | Journal · long press on a meal |
| `journal_hold_pump` | Journal · long press on a pump record |
| `journal_act` | Journal · Activity |
| `journal_comp` | Journal · Mentor (check-ins, notes, lab results) |
| `journal_rem` | Journal · Reminders |
| `jf_all` | Journal · filter sheet: All |
| `jf_glu` | Journal · filter sheet: Glucose |
| `jf_meal` | Journal · filter sheet: Meals |
| `jf_ins` | Journal · filter sheet: Insulin |
| `jf_alert` | Journal · filter sheet: Alerts |
| `jf_glu2` | Journal · Glucose: Every 2 hours picked |
| `journal_glu2h` | Journal · Glucose every 2 hours |

### Log (15)

Where: src/app/(sheets)/log/*, src/app/meal/*, (sheets)/reminder/new.tsx, labs/*

| Mockup id | Screen |
|---|---|
| `log` | Add: what would you like to log |
| `mealreview` | Check the foods |
| `log_insulin` | Log insulin |
| `log_glucose` | Log glucose |
| `log_activity` | Log activity |
| `log_note` | Log a note |
| `log_more` | Add: more |
| `meal_choose` | Meal: how to log it |
| `meal_camera` | Meal photo camera |
| `log_habit` | Log a habit |
| `log_lab` | Add a lab or clinic result |
| `reminder_new` | New reminder |
| `meal_describe` | Meal: describe by voice or text |
| `meal_barcode` | Meal: scan a barcode |
| `meal_analysing` | Meal photo · being analysed |

### Settings (34)

Where: src/app/settings/*, (tabs)/profile.tsx, (sheets)/quiet.tsx, membership.tsx, games/*

| Mockup id | Screen |
|---|---|
| `s_profile` | Diabetes profile |
| `s_treatment` | Treatment settings |
| `s_devices` | Devices & data sources |
| `s_device` | Device detail |
| `s_clinic` | Clinic & tests |
| `labs` | Test results |
| `s_report` | Report for my clinic |
| `s_companion` | My Stedio (look and accessories) |
| `s_whatsapp` | WhatsApp |
| `wa_info` | WhatsApp: how it works |
| `s_notif` | Notifications |
| `notif_info` | Notifications: how it works |
| `s_sharing` | Sharing |
| `s_invite` | Sharing invite code |
| `s_privacy` | Privacy, AI & data |
| `s_language` | Language |
| `s_a11y` | Accessibility |
| `s_help` | Help |
| `s_support` | Contact support |
| `s_export` | Export your data |
| `s_delete` | Delete account |
| `s_nutrition` | Nutrition targets |
| `s_history` | Profile change history |
| `labs_day` | Test results: one test date |
| `labs_review` | Test results: check what was read from the report |
| `labs_scan` | Test results: read a lab report |
| `s_quiet` | Quiet mode: settings and daily schedule |
| `s_period` | Last period |
| `s_support_thread` | Contact support: a request and its replies |
| `care_team` | Care team: a clinic you share with |
| `clinic_request` | A clinic asks to see your summary |
| `visit` | Clinic visit: notes, measurements, targets |
| `membership` | Membership |
| `rep_running` | Report for my clinic · preparing the PDF |

### Following someone (8)

Where: view-as.tsx, share.tsx, src/features/sharing

| Mockup id | Screen |
|---|---|
| `v_ov` | Following Noa · Overview |
| `v_ov_week` | Following Noa · Overview · Week |
| `v_journal` | Following Noa · Journal (view only) |
| `v_jmeal` | Following Noa · a meal (like, no edit) |
| `v_talk` | Following Noa · Talk (your own conversation about Noa) |
| `v_settings` | Following Noa · Settings tab |
| `v_switch` | Whose data to show (switch) |
| `v_pending` | Following Noa · not shared yet |

### Child mode (3)

Where: child-activity.tsx, src/features/young

| Mockup id | Screen |
|---|---|
| `k_days` | Child · My days |
| `k_talk` | Child · Talk |
| `k_stk` | Child · Stickers |

### Teen mode (10)

Where: young-controls.tsx, src/features/young, stickers.tsx

| Mockup id | Screen |
|---|---|
| `t_ov` | Teen · Overview |
| `t_coins` | Teen · after logging a meal (+30 coins) |
| `t_coins_ins` | Teen · after answering the insight |
| `t_cheer` | Teen · Dad liked the meal |
| `t_ch` | Teen · pick this week's challenges |
| `t_wins` | Teen · My week with Stedio |
| `p_cheer` | Parent · Noa logged a meal (send a cheer) |
| `p_teen` | Parent · Noa's Teen mode settings |
| `by_parent` | Teen · Set by your parent |
| `child_activity` | Parent · Noa's app use |

### Outside the app (12)

Where: targets/widget (Live Activity, Dynamic Island, CarPlay, widgets), targets/watch*, modules/stedio-widget (Android widgets); Android Live Update and Wear OS are NEW work

| Mockup id | Screen |
|---|---|
| `la_lock` | Live Activity · lock screen |
| `la_states` | Live Activity · battery, stopped, not current |
| `la_island` | Dynamic Island · compact, expanded, minimal |
| `carplay` | CarPlay · dashboard card |
| `watch_app` | Apple Watch · app and Smart Stack |
| `watch_faces` | Apple Watch · watch face complications |
| `widgets` | Home screen widgets |
| `and_lock` | Android · Live Update on the lock screen |
| `and_states` | Android · Live Update states |
| `and_chip` | Android · status bar chip |
| `and_widgets` | Android · home screen widgets |
| `and_wear` | Android · Wear OS app, tile and complications |

### Sign in & setup (17)

Where: src/app/(auth)/*, onboarding/[step].tsx, consent-update.tsx

| Mockup id | Screen |
|---|---|
| `welcome` | Welcome |
| `signin` | Sign in |
| `signup` | Create account |
| `onb_step` | Setup: diabetes type |
| `onb_step2` | Setup: diagnosis |
| `onb_wa` | Setup: WhatsApp |
| `waitlist` | Waiting list |
| `persona` | Who are you here for? |
| `persona_wait` | Waiting list: family and friends |
| `recover` | Reset your password |
| `recover_code` | Reset password: code and new password |
| `resume` | Pick up where you left off |
| `expired` | Session ended: sign in again |
| `consent_update` | Updated terms: agree to continue |
| `consent_ai` | One more consent: external AI engine |
| `share_accept` | Invite link: Noa wants to share with you |
| `share_parent` | Invite link: a teen asks a parent to follow |
