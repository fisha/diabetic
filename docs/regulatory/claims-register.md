# Claims register (PM-957)

Generated from `steady_api/claims.py` (`python -m steady_api.claims`); edit the code, not this file.

Every push kind, who starts it, what it may say, and whether the wellness-boundary check runs on it before it
is sent. A checked message that reads as a dose or treatment change, a glucose forecast, an app-set threshold
given as an instruction, a diagnosis, or alarm wording is withheld (push status `claims`) and only the kind and
the reason are logged.

## Categories

| Category | Who starts it | What it may say | Checked |
|---|---|---|---|
| mentor | The mentor, on its own | Observations about the person's own past data, encouragement, questions, lifestyle ideas (food, activity, sleep, habits) and an invitation to talk. Never a dose, a forecast, a diagnosis, a threshold of the app's own or an alarm. | yes |
| equipment | The app, from device data the person connected | Logistics about the person's own equipment and connections (a sensor or set due, supplies counting down, a connection that stopped). Never advice on how to treat, and never a forecast of glucose. | yes |
| asked | The person (a reminder or check-in they set) | The person's own words and the times they chose. Not rewritten or held by Stedio. | no |
| safety | Regulated safety paths with their own reviewed wording | The quiet out-of-range look-back, device alarms passed on from the device, the low-glucose alert to the person and a confirmed parent, crisis-line alerts and the quiet check-glucose suggestion. Wording is fixed and reviewed per path (PM-205, PM-452, PM-542, PM-737). | no |
| social | Another person (a parent, a clinic) | Words a real person wrote to this person. Passed on as written. | no |
| service | Stedio staff | Product updates and support replies written by staff. Product copy follows the regulatory check before it is sent. | no |

## Kinds

| Kind | Category | What it says |
|---|---|---|
| `answer_back` | mentor | A reply to something the person said |
| `asked_check_in` | asked | A check-in the person asked for |
| `challenge_late` | mentor | Encouragement for a weekly challenge running late |
| `challenge_met` | mentor | A weekly challenge met, with a next one to try |
| `change_ahead` | equipment | The reservoir or sensor reported by the device is about to run out |
| `check_in` | mentor | A check-in from the mentor |
| `check_suggest` | safety | The quiet check-glucose suggestion (off unless switched on) |
| `cheer` | social | A cheer from a parent |
| `circle_log` | social | Something was logged in a child's journal: which kind and who logged it, never an amount (PM-1007) |
| `clinic_request` | social | A request from the person's clinic |
| `concern` | safety | A safety concern about a minor, to the confirmed parent |
| `daily` | mentor | The morning note about yesterday |
| `data_cheer` | mentor | Praise for a sensor or set change the data showed |
| `device_alert` | safety | An alarm the device itself raised, passed on |
| `effort_week` | mentor | Praise for a week of effort |
| `evening_wrap` | mentor | An evening wrap of the day |
| `fact` | mentor | A fact about the person's own days |
| `games` | mentor | A games invitation |
| `games_invite` | mentor | An invitation to a game |
| `glucose_alert` | safety | The quiet out-of-range look-back; a low is audible to the person and a confirmed parent |
| `insight` | mentor | A new insight about the person's own days |
| `labs_new` | mentor | An offer to go through new lab results |
| `learn_ask` | mentor | A one-time question that helps the mentor learn the person |
| `link_lost` | equipment | A device connection stopped |
| `link_stale` | equipment | A device connection has not sent data for a while |
| `meal` | mentor | A meal check-in at the person's usual meal time |
| `meal_late` | mentor | A question about a meal that is later than the person's usual time |
| `miss_you` | mentor | A gentle we-miss-you after quiet days in the app |
| `month_progress` | mentor | The month's progress |
| `move_cheer` | mentor | Praise for activity |
| `parent_form` | social | A parent consent form step |
| `parent_no_readings` | equipment | To a confirmed parent: no new readings from their child have reached Stedio for a while (PM-965) |
| `plan_due` | mentor | A plan the person chose is due for its look-back |
| `product_update` | service | A product update from Stedio |
| `program_keep` | mentor | The keep-going check-in after the 90-day plan |
| `program_test` | mentor | The blood-test date reminder the person set |
| `program_week` | mentor | A new week of the 90-day plan the person chose |
| `progress` | mentor | Progress on something the person is working on |
| `question` | social | A question on a journal row from someone who follows the person |
| `reminder` | asked | A reminder the person set (or chose from a suggestion) |
| `rewards` | mentor | Something the person unlocked |
| `routine_ahead` | mentor | A note about the person's usual routine ahead |
| `sensor_end` | equipment | The person's sensor is near its end |
| `sensor_ready` | equipment | The sensor finished its warm-up |
| `set_ask` | equipment | Did you change the set too, after a new reservoir |
| `set_end` | equipment | The person's infusion set is due by their own change rhythm |
| `silence` | mentor | A short hello after a quiet week |
| `supplies_low` | equipment | Supplies the person counts are running low |
| `support` | service | A reply from Stedio support |
| `tz_change` | mentor | An offer to go over reminder times after a time-zone change |
| `visit` | mentor | The note that prepares a clinic visit |
| `visit_after` | mentor | A question about how a clinic visit went |
| `weekend_glucose` | mentor | How weekends looked compared with weekdays, in the past |
| `weekly` | mentor | The weekly look-back |
| `win` | mentor | Praise for something that went well |
| `wa_*` | mentor | A WhatsApp message from the mentor, sent as an app push when WhatsApp failed |

Kinds not listed here are checked as mentor words and logged once as a warning, so a new kind is added to the
register in the same pull request.

