# Device state matrix (PM-748)

Guy, 1 Dec 2026: stop finding pump and sensor states one at a time on his own pump. This matrix lists every alert and
status state of the devices Stedio reads, from the makers' user guides and support pages and from the fields our
integrations receive, and says how each one shows in Stedio.

Confluence: https://stedio.atlassian.net/wiki/spaces/PROD/pages/3112961 . Built on 1 Dec 2026 from: `services/api` main 87fb57d (`device_status.py`, `carelink.py`, `carelink_messages.json`,
`tandem.py`, `cgm_share.py`), `docs/device-parity.md`, and the maker sources listed at the end. No live call was made to
any account. Field names only, no personal values.

## Ground rules (apply to every row)

- Device data is read-only. Stedio never sends anything to a device and never gives a dose.
- Stedio shows the **device's own title** for a state (short, as on the pump or the maker's app). The "what the person
  does" column is for our own understanding and for the mentor's context; it is **not** app copy and is never shown as
  our instruction.
- No sound of our own for these states. The only audible alert Stedio makes is the low-glucose rule (PM-737).
- Hebrew UI: pump and sensor alarms are "התראות", never "אזעקות". Only "החלף חיישן" is confirmed against Guy's pump
  screen; every other Hebrew title below is our proposed wording until Guy checks it on his pump.
- Any **new visible element** (a new colour, bar or layout, not just a new string in an approved slot) needs Guy's
  approval first. Rows that need it are marked **needs approval**.
- Source parity (PM-633): when another source signals the same state, it uses the same display class.

## Display classes (from the design Guy approved in PM-742, plus PM-747)

| Class | When | Overview tile | Live Activity / Dynamic Island | Watch / CarPlay / Smart Stack / widgets | Status |
|---|---|---|---|---|---|
| **R — replace** | The device says there is no valid sensor value | Device's title in red, no value. A meter reading shows for 10 min, then the title again | Same title in red, no value (`sa`/`sak`/`ss`/`sf`) | Same, short title | Built (PM-742), native part in the next build |
| **B — beside** | The device asks for something but the sensor value is still current | Value as usual + the device's title beside it | Value + short title | Value + short title | Built (PM-747, kind `bg`) |
| **P — pump stopped** | The pump reports insulin delivery stopped | Red bar "המשאבה נעצרה" / "Pump stopped" | Red bar (`pz`/`pzs`) | Red mark | Built (PM-742) |
| **W — warm-up** | New sensor warming up | Countdown + ready time | Grey pill "warming up", ready time | Dash + ready time | Built (G-80) |
| **U — updating** | Sensor updating (CareLink 801) | "Sensor updating" note | Same | Same | Built |
| **M — mode** | Closed loop off / Safe Basal / Temp Target | Mode row + badge | Mode words (`pm`/`pk`) | Mode words | Built (PM-171, PM-635, PM-656) |
| **J — journal** | Everything else the device reports | Nothing on the tile | Nothing | Nothing | Built (G-57): Journal "Alerts" filter, device alert pushes by the person's own choices |
| **S — stale** | No source gives a reason and readings stopped | "Not current" look; value hidden on the lock screen after 15 min (G-81) | Same | Grey | Built |
| **—** | The source does not send this state | Falls back to S | | | Not available |

## 1. MiniMed 780G with Guardian 4 / Simplera Sync (CareLink)

Signals: live root fields `sensorState`, `systemStatusTimeRemaining`, `pumpSuspended`, `pumpBannerState[].type`,
`therapyAlgorithmState.autoModeShieldState`, `conduitMedicalDeviceInRange`, `conduitSensorInRange`,
`reservoirRemainingUnits`, `pumpBatteryLevelPercent`, `gstBatteryLevel`, `sensorDurationMinutes`; and
`notificationHistory.activeNotifications[]` / `clearedNotifications[]` with `faultId`, `type`, `triggeredDateTime`
(stored as `device_events` with source `carelink`). "flex" codes (with a dot) come from newer pump firmware / Simplera.

Facts from Medtronic: Guardian 4 needs no calibration, but every BG entered is used to calibrate it, and the system may
still ask for a BG to keep using the sensor (minimed.com calibrate page; G4 user guide). Calibration not accepted: wait at
least 15 min before trying again; a second failure leads to Change sensor (UK FAQ). Sensor updating can last up to 3 h;
replace the sensor if longer (UK FAQ). Lost sensor signal fires after 30 min without signal and the pump may take up to
15 min to find it again (UK FAQ). SmartGuard exits after 4 h of basal from history (no SG) or 4 h fully suspended (UK
FAQ). Sensor life: Guardian 4 up to 7 days; Simplera up to 6 days + 24 h grace (user guides).

### Sensor

| State | Pump title (EN) | Hebrew (proposed unless noted) | What the person does (device's guidance, paraphrased) | Signal | Value valid? | Class | Status |
|---|---|---|---|---|---|---|---|
| Warm-up | Warm up started / Sensor connected | החיישן בחימום | Wait for the pump's countdown | `sensorState` WARM_UP or WAITING_WARM_UP (seen 6 Dec 2026, read as WARM_UP), `systemStatusTimeRemaining`, 797, 798 | No | W | Built |
| Sensor updating | Sensor updating | עדכוני חיישן... | Keep sensor on; replace if > 3 h | 801; `sensorState` or 5-min entry state named *UPDAT* (PM-776) | No | U | Built |
| Change sensor | Change sensor | **החלף חיישן** (confirmed) | Insert a new sensor | `sensorState` CHANGE_SENSOR, 777 | No | R `change` | Built |
| Sensor expired | Sensor expired | פג תוקף החיישן | Insert a new sensor | `sensorState` SENSOR_END_OF_LIFE, 794 | No | R `expired` | Built |
| Lost sensor signal | Lost sensor signal | אובדן אות חיישן | Move pump closer to sensor; wait up to 15 min | `sensorState` SENSOR_DISCONNECTED / SEARCHING_FOR_SENSOR_SIGNAL, 780, 795, 796; `conduitSensorInRange` false | No | R `lost` | Built |
| Possible signal interference | Possible signal interference | הפרעה אפשרית באות | Move away from electronics | 781 | No | R `lost` | Built (api #362) |
| Sensor signal not found | Sensor signal not found | אות חיישן לא נמצא | Confirm; change sensor if it persists | no code seen yet (G4 guide title) | No | R `lost` | Map when seen |
| No SG for 30 min | No SG values | אין ערכי חיישן | Pump tells the person readings stopped | 1.205 | No | R `lost` | Built (api #362; no longer ends a run) |
| Calibration required / Enter BG to calibrate | Calibration required / Enter BG now | נדרש כיול | Enter a meter BG | `sensorState` CALIBRATION_REQUIRED, 775, 832 | No | R `calibration` | Built |
| SG unavailable until BG accepted | Check BG with meter | בדוק סוכר במד | Enter a meter BG | 2.209 | No | R `calibration` | Built (PM-747) |
| Calibration not accepted | Calibration not accepted | הכיול לא התקבל | Wait 15 min, wash hands, test again | 776, 838 (sensor info unavailable up to 2 h), 2.210; `sensorState` DO_NOT_CALIBRATE (seen 6 Dec 2026; shown only with no sensor reading for 15 min) | No | R `cal_wait` (LA word `sw`) | Built (api #362, app #365; state PM-776 log) |
| Sensor failed to start / pair | Sensor failed to start / Sensor failed to pair | החיישן לא הופעל | Retry or change sensor | not seen in CareLink data yet | No | R `change` | Map when seen |
| Sensor too hot / too cold | Sensor too hot / Sensor too cold | החיישן חם/קר מדי | Move to a moderate temperature | not seen yet (G4 guide escalation list) | No | R new kind `temp` | Map when seen |
| Grace period starting / ending soon | Sensor grace period… | תקופת החסד של החיישן | Change the sensor soon (within 12 h) | 128, 3.221 | Yes | J (+ sensor-end reminder) | Built (journal) |
| Transmitter low | Recharge transmitter (now / within 24 h) | טען את המשדר | Recharge the transmitter (Guardian only) | 779, 870, `gstBatteryLevel` | Yes | **O orange badge** "Charge transmitter" until the transmitter is seen charged (`tx_charged`: level up 25+), back on a sensor (797/798), level 75+ now, or 7 days; the pump's own battery wins the one badge (PM-783 parity) | Built |
| Silenced sensor alert | Silenced sensor alert | התראת חיישן הושתקה | Check the pump's alarm history | 110, 88 | Yes | J | Built |

Unmapped on purpose (from the log lines `carelink sensor state not mapped` and `carelink message id without a text`,
read 7 Dec 2026): `sensorState` UNKNOWN (no state to show; the last reading's own age shows), and message 836 (no text
in the message table or any public source; 11 events 22 Nov to 5 Dec 2026, none with another code near it). Logged
only until its meaning is known.

### SmartGuard and BG asks

| State | Pump title (EN) | Hebrew (proposed) | What the person does | Signal | Value valid? | Class | Status |
|---|---|---|---|---|---|---|---|
| BG required for SmartGuard | BG required | נדרש ערך סוכר | Enter a meter BG to stay in SmartGuard | 829 | Yes | B `bg` | Built (PM-747) |
| SmartGuard min delivery | Enter BG now | הזן ערך סוכר עכשיו | Enter a meter BG | 821, 831, 841 | Yes | B `bg` | Built (PM-747) |
| SmartGuard max delivery | SmartGuard max delivery | — | Enter a meter BG | 822 | Yes | B `bg` | Built (PM-747) |
| SmartGuard exit | SmartGuard exit / Auto Mode exit | יציאה מ-SmartGuard | Review the pump's checklist | 819, 820; shield FEATURE_OFF | Yes | M `manual` | Built (mode); the message itself J |
| Safe Basal | (shield state) | Safe Basal (kept untranslated) | — | shield SAFE_BASAL | Yes | M `safe_basal` | Built |
| Temp Target | (banner) | יעד זמני | — | `pumpBannerState` TEMP_TARGET | Yes | M | Built |

### Insulin delivery

| State | Pump title (EN) | Hebrew (proposed) | What the person does | Signal | Value valid? | Class | Status |
|---|---|---|---|---|---|---|---|
| Suspend before low | Suspend before low | השהיה לפני נמוך | Check BG | 811; `pumpSuspended` | Yes | P | Built |
| Suspend on low | Suspend on low / Alert on low (suspended) | השהיה בערך נמוך | Check BG | 809, 803; `pumpSuspended` | Yes | P | Built |
| Delivery suspended (by person or auto) | Delivery suspended / Pump suspended / Auto suspend | המשאבה נעצרה | Resume when ready | 2.340, 2.344, 140, 12; `pumpSuspended` | Yes | P | Built |
| Basal resumed | Basal delivery resumed | הזרקה בסיסית חודשה | Check BG | 807, 814, 815 | Yes | ends P; J | Built |
| Insulin flow blocked | Insulin flow blocked | זרימת האינסולין חסומה | Check BG, ketones, set and reservoir | 7, 1.310 | Yes | **P (variant text)** | Built (api #363): delivery stops but `pumpSuspended` may stay false |
| Pump error, delivery stopped | Pump error / Pump restarted / Motor error / Settings error / Critical pump error | שגיאת משאבה | Follow the pump; call Medtronic for critical | 2, 16, 24, 29, 37, 43, 77, 1.301, 1.307, 130 | Yes | **P (variant text)** | Built (api #363) |
| Battery out / insert battery | Insert battery / Battery depleted / Battery failed | החלף סוללה | Insert a new battery now | 5, 6, 11, 55, 84 | Yes | **P (variant text)** | Built (api #363) |
| Battery low | Battery low / Replace battery soon | סוללה חלשה | Replace battery soon | 3, 86, 104 (low); 57, 58, 73, 81 (replace now); Tandem t.at.2/t.at.3; `pumpBatteryLevelPercent` | Yes | **O orange badge** beside the value until a battery change is seen (`battery_change`: level up 25+ between polls), PM-783 | Built (api #385, app #384) |
| Low reservoir | Low reservoir | מאגר נמוך | Change reservoir soon | 105, 82, 113, 2.326, 2.500, 3.327; `reservoirRemainingUnits` | Yes | J (+ pump card) | Built |
| Change infusion set | Change infusion set / Set change reminder | החלף סט עירוי | Change the set | 1.200, 109, 3.328 | Yes | J (+ set reminder) | Built |
| Pump out of range / no data | Lost pump communications | — | Bring phone and pump together | 4.600; `sensorState` NO_DATA_FROM_PUMP; `conduitMedicalDeviceInRange` false | Unknown | S | Built (stale look). A grey "pump not in range" note would be new: **needs approval** |

### Glucose alerts and bolus messages (Journal only)

Alert on low/high, before low/high, rise/fall, Low SG, High SG > 1 h, urgent low (787, 802, 805, 816, 817, 784, 827,
823, 1.000, 3.329–3.335): **J only**. Stedio does not re-alarm the pump's glucose alerts; our own low rule (PM-737) is
separate. Bolus messages (100, 50, 51, 2.253, 2.350, 2.353): J.

**Regulatory flag:** 833 ("bolus recommended" for an entered BG) is the pump's dosing suggestion. Stedio must not show
its text, in the Journal or to the mentor as advice. Same for 52. Done in api #362: both keep only their titles.

## 2. Tandem t:slim X2 / Mobi (Tandem Source)

Signals: events `5` alarm (`alarmid` → `t.al.N`), `4` alert (`alertid` → `t.at.N`), `6` malfunction (`malfid` →
`t.mf.N`), `171/369/460` CGM alert (`dalertid` → `t.cg.N`), `11/12` suspend/resume (`suspendreason` 6 = Control-IQ
low), `229` user mode, `230` Control-IQ state (`currentPcm`), `16` BG, sensor start codes, CGM codes for G6/G7/Libre on
the pump. **Uploads are not live** (hours late), so tile classes R/B are only used while the last upload is recent
(same 2 h rule as P), otherwise Journal only.

IDs below are the numbers Tandem prints on the pump (tandemdiabetes.com support articles). That Tandem Source's
`alarmid`/`alertid` equal these numbers is **likely but not verified**: check field values on one real account before
mapping (names only).

| State | Pump title (EN) | Pump id | What the person does | Signal | Value valid? | Class | Status |
|---|---|---|---|---|---|---|---|
| Suspended / resumed | (pump stopped) / Resume Pump | 18A | Resume from Options | 11, 12; `t.al.18` | Yes | P | Built (suspend); 18A J |
| Control-IQ suspend for low | — | — | — | 11 with `suspendreason` 6 | Yes | P | Built |
| Occlusion | Occlusion | — | Check cartridge, tubing, site; resume | `t.al.*` (id unverified) | Yes | **P variant** | **Needs approval + id check** |
| Empty cartridge | Empty Cartridge | 8 | Change cartridge now | `t.al.8` | Yes | **P variant** | **Needs approval** |
| Cartridge / mechanical alarms | Unintended Movement, Pressure Out of Range, Cannot Engage, Cartridge Removal, Altitude, Too Much Insulin, Delivery Request Fail | 1, 5, 19–20, 29–31, 25, 6/21/24, 9, 16 | Change or reload cartridge | `t.al.N` | Yes | J (P while suspended) | Built (journal, raw id) — **to build**: id → title map |
| Low power alert | Low Power | 2T / 3T | Charge the pump | `t.at.2`, `t.at.3` (LOW_POWER_ALERT / 2 in tconnectsync) | Yes | **O orange badge** "Low battery" for 12 h with a fresh upload (charging is not in the events read; daily event 81 has the charge but Tandem sends it only without an event filter) | Built (PM-783) |
| Battery shutdown | Low Power / pump off | 12A | Charge the pump now | `t.al.12` (BATTERY_SHUTDOWN_ALARM) | Yes | J (a pump that is off uploads nothing, so no bar can be current) | Journal only |
| Dexcom G6 transmitter low (through the pump) | Low Transmitter | 19T | Replace the G6 transmitter soon | `t.at.19` (LOW_TRANSMITTER_ALERT) | Yes | **O orange badge** "Transmitter battery low" for 12 h with a fresh upload; the pump's battery wins the one badge | Built (PM-783 parity) |
| Low / very low insulin | Low Insulin / Very Low Insulin | 0T / 17T | Change cartridge soon | `t.at.0`, `t.at.17` | Yes | J | **To build** (title map) |
| Basal limits | Min Basal / Max Basal | 26T / 56T | Review the temp rate | `t.at.26`, `t.at.56` | Yes | J | To build (title map) |
| Control-IQ high / low / max insulin | Control-IQ High / Control-IQ Low / Max Insulin | 50 / 51 / 52 | Pump's own guidance | `t.at.50–52` (unverified) | Yes | J | To build (title map) |
| Control-IQ off | (status) | — | — | 230 `currentPcm` ≠ 3 | Yes | M `loop_off` | Built |
| Exercise / Sleep | (activity) | — | — | 229 | Yes | M | Built |
| CGM out of range (signal loss) | Out of Range | — | Keep pump and sensor within 20 ft | `t.cg.*` (id unverified) | No | R `lost` (fresh upload only) | **To build + id check** |
| CGM sensor failed / replace, calibration (G6), transmitter | Sensor Failed, Calibrate, Transmitter … | — | Follow the CGM | `t.cg.*` (ids unknown) | No | R | **Map after id check** |
| Sensor start / warm-up | (session start) | — | Wait | sensor start codes + CGM code | No | W | Built |
| Malfunction | Malfunction | — | Call Tandem | `t.mf.N` | Yes | **P variant** (delivery stops) | **Needs approval** |

## 3. FreeStyle Libre 2 / 2 Plus / 3 / 3 Plus (LibreLinkUp)

Signals: `connection.sensor.a` (start), `activeSensors[].sensor.a`, `connection.glucoseMeasurement`
(`FactoryTimestamp`, `ValueInMgPerDl`, `TrendArrow`), `connection.targetLow/targetHigh`, `patientDevice` alarm settings
(`ll`, `hl`, `alarmRules`, not read). **LibreLinkUp sends no sensor-error, signal-loss or replace-sensor field**; the
follower only sees readings stop.

Rated wear: Libre 2 14 days, Libre 3 14 days (Abbott guides), Libre 3 Plus 15 days (Abbott compare page, 12 Nov).
Libre 2 Plus: not confirmed yet.

| State | App title (EN) | Hebrew (proposed) | What the person does | Signal | Value valid? | Class | Status |
|---|---|---|---|---|---|---|---|
| Warm-up | (Sensor starting, ~60 min) | החיישן בחימום | Wait about an hour | `sensor.a` + 60 min | No | W | Built |
| Sensor ended | Sensor Ended | החיישן הסתיים | Start a new sensor | start + rated days, no reading since | No | R `ended` | Built |
| Sensor error | Sensor error (readings paused, retry time shown) | — | Wait the time shown, check again | none | No | S | Not available |
| Signal loss | Signal Loss alarm | — | Keep phone within 33 ft | none | No | S | Not available |
| Replace sensor | Replace sensor | — | Start a new sensor | none (only a later new `sensor.a`) | No | S | Not available; the early-end insight covers it afterwards |
| Too hot / too cold | Sensor too hot / too cold | — | Move to a moderate temperature | none | No | S | Not available |
| Alarms unavailable (Bluetooth / permissions off) | Alarms unavailable | — | Turn on Bluetooth and alert permissions | none | — | — | Not available |
| Low / high / urgent low alarms | Low / High / Urgent Low Glucose Alarm | — | Follow the app | none (no alarm history) | Yes | — | Not available |

## 4. Dexcom G6 / G7 / Stelo (Dexcom Share)

Share gives readings and trend only (`WT`/`ST`, `Value`, `Trend`). Every technical state is **not available**: readings
stop and the tile falls back to S. For reference, the states the person sees in the Dexcom app:

| State | App title (EN) | Value shown? | What the person does |
|---|---|---|---|
| Warm-up | (hourglass) | No | Wait (G6 2 h, G7 30 min) |
| Signal loss | Signal Loss | No | Keep phone within 20 ft; wait up to 30 min |
| No readings / brief sensor issue | Brief Sensor Issue / No Readings / ?? | No | Keep sensor on, use meter, wait up to 3 h |
| Sensor failed | Sensor Failed / Replace Sensor Now | No | Insert a new sensor |
| Sensor error (G6) | Sensor Error | No | Wait up to 3 h, use meter |
| Calibration (G6 without code) | Calibration / Calibration Error | — | Enter a meter BG |
| Bluetooth / app / location off | App Bluetooth is Off, App Stopped… | — | Fix the phone setting |
| Glucose alerts | Urgent Low, Urgent Low Soon, Low, High, Rising/Falling Fast | Yes | Follow the app |

The official Dexcom API v3 `/alerts` has `alertName` (`high`, `low`, `rise`, `fall`, `outOfRange`, `urgentLow`,
`urgentLowSoon`, `noReadings`), `alertState`, `systemTime`, `displayTime`, `displayDevice`, `transmitterGeneration`,
`transmitterId`, `displayApp`, but is delayed 1 h (US) / 3 h (elsewhere) and has no sensor-failed, warm-up or calibration
value. Guy kept Share only (27 Nov 2026). With the delay it could not drive the tile anyway; it would only fill the
Journal and the mentor's history.

Stelo: no Share follow is documented; not integrated.

### Battery badge parity (PM-783, Guy 7 Dec 2026: "make sure it works on the other pumps and sensors")

| Source | Pump battery | Sensor / transmitter battery |
|---|---|---|
| CareLink (780G, 770G, 670G, 630G) | 3, 86, 104 low; 57, 58, 73, 81 replace; ends at a level rise or 75+ (confirmed on Guy's 780G: 104) | Guardian 779 / 870 "Recharge transmitter"; ends at a level rise, 797/798, or 75+. Simplera has no transmitter |
| Tandem (t:slim X2, Mobi) | `t.at.2` / `t.at.3`, 12 h | Dexcom G6 `t.at.19`; G7 and Libre 2 Plus through the pump carry the battery in the sensor (no alert) |
| LibreLinkUp, Dexcom Share | — (sensors only) | none: the battery is inside the disposable sensor and neither service reports it |
| Apple Health / Health Connect | none | none |
| Omnipod 5 | no integration (the Pod's battery is inside the Pod) | — |

## 5. Not integrated

- **Omnipod 5**: no integration today (data would come through Glooko/Tidepool or Health). States not mapped.
- **Apple Health / Health Connect**: readings, insulin, carbs only; no device states.

## 6. Work list for the PM-742 / PM-747 thread

No new design needed (new strings in the approved red slot):
1. CareLink 781 → R `lost`.
2. CareLink 1.205 → treat as R `lost`, not as a run end.
3. CareLink 776, 838, 2.210 → R new kind `cal_wait` ("Calibration not accepted" / "הכיול לא התקבל"), ends at the next
   sensor reading or 797/798/801.
4. Map "Sensor failed to start/pair", "too hot/cold" when their codes appear (log unknown 7xx/8xx codes once).
5. Tandem: verify `alarmid`/`alertid`/`dalertid` values on one real account (names only), then add an id → title map
   for the Journal, and R `lost` for CGM out-of-range while the upload is fresh.
6. Regulatory: make sure CareLink 833 and 52 texts are not shown (title or neutral label only).

Needs Guy's approval first (new visible variant): the red P bar with the pump's own reason for other stops (insulin flow
blocked / occlusion, pump error, battery out, Tandem empty cartridge and malfunction); a grey "pump not in range" note.

## 7. What the mentor learns (north star)

All from `device_events` and link status, as observations about the person's own data, never shown as a prediction:
- **Sensor reliability per brand**: sensors ending before rated life, change-sensor and lost-signal counts per sensor.
- **When signal is lost**: time of day and night (sleep position, phone left in another room), feeding a gentle
  observation, not advice.
- **BG-ask burden**: how often the pump asks for a BG or calibration and how long until the person answers (active →
  cleared time in `notificationHistory`). A rising count is a burden signal for the burnout / fewer-nudges mode.
- **Delivery stops**: suspend-before/on-low events by time of day, linked with meals, exercise and sleep in the same
  window (connect the dots), described only as what happened.
- **Set and site**: occlusions and set changes against the person's own glucose after a set change.
- **Alert load**: device alerts per day as a fatigue signal; the mentor lowers its own nudges on heavy days.
Privacy: covered by the existing device-connection consent; no new raw data; derived counts follow export and deletion
with `device_events`.

## Sources

- Medtronic: minimed.com 780G calibrate page; MiniMed 780G user guide with Guardian 4 sensor and with Simplera Sync
  (medtronicdiabetes.com / minimed.com PDFs, sensor sections); MiniMed 780G technical guide (alarm escalation list);
  medtronic-diabetes.com UK FAQs: calibration not accepted, sensor updating, lost sensor signal, sensor signal not found,
  change sensor, SmartGuard exit; CareLink help "Connected device status icons".
- Dexcom: G7 user guide (alerts pages), dexcom.com FAQs (icons and alerts, sensor error, why did my G7 sensor fail, G6
  troubleshooting), developer.dexcom.com v3 alerts.
- Abbott: freestyle.abbott Libre 3 Plus FAQs (sensor error, replace sensor, signal loss), Libre 2 user manual, Libre 3
  patient guide.
- Tandem: tandemdiabetes.com support articles (typical alarms, insulin delivery alarms and alerts, Control-IQ alerts,
  out of range alert, Mobi alarm burnout).
- Code: `steady_api/carelink_messages.json` (pump texts per code, from paul1956/CareLink), `device_status.py`,
  `tandem.py` (event ids from tconnectsync).

Gaps: the full 780G alarm chapter PDFs could not be downloaded here (network block); Hebrew pump titles need Guy's
pump; Tandem Source alert ids need one field check; Libre 2 Plus rated days unconfirmed.
