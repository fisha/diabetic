# Google Cloud migration (6 Dec 2026)

Google sign-in moves from the Google Cloud project "Stedio" on the mixmaster account (`stedio-514511`, opened with
`authuser=0`) to the new Stedio project (`project-dcda8c81-b0b2-4d2f-b88…`, `authuser=4`, owner guy@stedio.io).
In the old project only the Android client was deleted (Guy approved, 6 Dec 2026; restorable for 30 days). Client ids are public identifiers, not secrets.

## What the old project held

Only Google Auth Platform: no API keys, no service accounts, only Google's default APIs.

| Client | Old id | New id | Settings |
|---|---|---|---|
| Web "Stedio" | `281551574433-16ag…qe4uu` | `679879594956-ips6jc0dpq5usa9aogfr0rp9ab9b4fu5` | JS origins stedio.io, www.stedio.io, app.stedio.io, stedio-web.fly.dev, stedio.ngrok.dev; new adds api.stedio.io |
| iOS "Stedio" | `281551574433-vu6i…fqdh` | `679879594956-6vq1nvlerhirnbcaillbta19v1mcdi9m` | bundle com.fisha.steady.dev |
| Android "Stedio" | `281551574433-13ou…b31` (deleted) | `679879594956-6v2e4sdhvom0os765urqu1a14cpr4dr7` | package com.fisha.steady.dev, SHA-1 of the EAS keystore. Google allows one client per package + SHA-1, hence the deletion |
| Web "Stedio research" | `281551574433-t84v…1tmu` | `679879594956-i7t9ud7e6nu82mgo63o8tvveduf3c9ci` | redirect https://stedio-research.fly.dev/oauth2callback, has a secret |

New consent screen: app name Stedio, support and contact guy@stedio.io, home https://stedio.io, privacy
https://stedio.io/privacy, terms https://stedio.io/terms, External, **In production** (the old one was in Testing).
Basic scopes only, so no Google verification.

## Status (6 Dec 2026)

- API: `STEADY_GOOGLE_CLIENT_IDS` holds old and new ids (Guy). Website and `/app`: new web id, deployed.
- Research tool: new id and secret set on `stedio-research` (Guy). `services/api/.env` on the Mac may still hold the old
  pair: update it before the next `stedio-fly research-setup`, which would stage the old one.
- Android: on the new project (app updates, and APKs from 0.9.0 (16)).
- iPhone: builds from 0.10.0 know only the new project. `google.ts` gives an older build the old ids, because Google's
  library ends the app when the binary lacks the client's URL scheme.
- The EAS preview environment holds only the new ids. **Publish app updates only from app `4e39733` or newer**: an older
  commit would hand the new ids to older iPhone builds, and a tap on Google would end the app.

## Before deleting the old project (Guy wants to)

1. Every tester's iPhone runs 0.10.0 or newer. On an older build Google sign-in stops working when the project is
   deleted; people who are signed in stay signed in, and Apple or email sign-in still works.
2. A real Google sign-in has worked on the website, Android, iPhone and the research tool.

After it: drop the old ids from `google.ts` and from `STEADY_GOOGLE_CLIENT_IDS`.
