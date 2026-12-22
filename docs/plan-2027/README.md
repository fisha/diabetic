# Stedio 2027 development plan: status

Source plan: "תוכנית פיתוח Stedio 2027" (https://claude.ai/artifact/HSrdpGREgGsQffoqPbguJJ), 19 Dec 2026.

Guy, 19 Dec 2026 (Claude Duet channel): build works 1, 2, 5 and 6; put works 3 and 4 into the follow-up plan as Jira
issues; do not do work 7 (FHIR / data portability law), neither as development nor as a Jira issue.

| # | Work | Decision | Status |
|---|---|---|---|
| 1 | Outcomes report for clinic and HMO | Build | Started 19 Dec 2026 |
| 2 | Weekly care queue for the clinic | Build | Merged 19 Dec 2026 (api #516, web #236, strings #951) |
| 3 | Billing and membership | Follow-up, Jira | PM-1045 (opened 22 Dec 2026) |
| 4 | Official device data connections | Follow-up, Jira | PM-1046 (opened 22 Dec 2026) |
| 5 | Trust: audit log, clinical review pack, model continuity | Build | Started 19 Dec 2026 |
| 6 | Type 2 and GLP-1 track | Build | Started 19 Dec 2026 |
| 7 | FHIR and data portability law | Not doing | - |

Rules for every build work (CLAUDE.md): no dose, ratio or treatment advice; no clinical thresholds of our own; observation
wording only; every new screen goes through a mockup and Guy's approval first; every new signal is covered by consent,
export and deletion; regulatory-check, privacy-compliance and accessibility-check on every PR.

## Mockups (approved by Guy, 19 Dec 2026: "מאשר את המוקאפים")

https://claude.ai/artifact/LG6L4X4gNh6TrvY7W1XVHh (19 Dec 2026): portal care queue (work 2), portal outcomes report
(work 1), app consent sheet for the aggregate report (work 1), app weekly injection + how I felt + self-set reminder
(work 6), app gentle question after a gap with the 8-week strip, weight and portions (work 6), portal injections and
logged side effects (work 6). Approved; building.

## Jira (works 3 and 4)

Opened 22 Dec 2026: PM-1045 (work 3) and PM-1046 (work 4). App screens still to build: PM-1047 (work 1 consent sheet) and PM-1048 (work 6 injection screens), both after the privacy lines in PM-972 go live.

Earlier note: 
Not opened yet: `STEADY_JIRA_PM_EMAIL` / `STEADY_JIRA_PM_TOKEN` are not set on the machine that ran the 19 Dec session. Guy, 19 Dec 2026: leave it for the Mac ("שמור את זה ל mac ברגע שהוא יתעורר"). The next Mac thread with the token runs, from the main repo root:

```
scripts/jira/stedio-jira create --summary "Billing and membership: patient subscription and per-patient clinic pricing" --body-file docs/plan-2027/jira-work-3-billing.md
scripts/jira/stedio-jira create --summary "Official device data connections (Dexcom, Abbott first)" --body-file docs/plan-2027/jira-work-4-official-devices.md
```

## Guy's decisions, 19 Dec 2026

- Care queue, WHO-5: show the total AND that it is below the published cut-off (both options).
- Care queue labels when a share ends: keep them de-identified for learning, not deleted (needs a privacy-policy line).
- Opening the care queue is logged as a view of each person shown, like a summary open.
- Jira for works 3 and 4: done by the Mac when it is next online (above).
- PM-278 (the 10-point TIR drop): unchanged; not touched in this work.
