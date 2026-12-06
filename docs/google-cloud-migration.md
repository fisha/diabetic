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
- Android: on the new project. OTA for runtimes 0.5.0 to 0.9.0 and APK 0.9.0 (16) ask for the new web client. Every
  later OTA must come from app `73111a2` or newer: an older one asks Android for the old web client and breaks sign-in.
- iPhone: `eas.json` has the new ids for the next local build, plus the old URL scheme
  (`GOOGLE_IOS_CLIENT_ID_PREVIOUS`). The EAS preview environment (OTA) keeps the old iOS and web ids, and sets
  Android's apart (`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_WEB_CLIENT_ID`).

## Left to do

1. A real Google sign-in on the website, Android and the research tool.
2. The next local iOS build.
3. Once no tester runs an older iPhone build: new iOS and web ids in the EAS preview environment, then drop
   `GOOGLE_IOS_CLIENT_ID_PREVIOUS`.
4. Last: remove the old ids from `STEADY_GOOGLE_CLIENT_IDS`.
