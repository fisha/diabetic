# Google Cloud migration (6 Dec 2026)

Google sign-in moves from the Google Cloud project "Stedio" on the mixmaster account (`stedio-514511`, opened with
`authuser=0`) to the new Stedio project (`project-dcda8c81-b0b2-4d2f-b88…`, `authuser=4`, owner guy@stedio.io).
Nothing in the old project is deleted. Client ids are public identifiers, not secrets.

## What the old project held

Only Google Auth Platform: no API keys, no service accounts, only Google's default APIs.

| Client | Old id | New id | Settings |
|---|---|---|---|
| Web "Stedio" | `281551574433-16ag…qe4uu` | `679879594956-ips6jc0dpq5usa9aogfr0rp9ab9b4fu5` | JS origins stedio.io, www.stedio.io, app.stedio.io, stedio-web.fly.dev, stedio.ngrok.dev; new adds api.stedio.io |
| iOS "Stedio" | `281551574433-vu6i…fqdh` | `679879594956-6vq1nvlerhirnbcaillbta19v1mcdi9m` | bundle com.fisha.steady.dev |
| Android "Stedio" | `281551574433-13ou…b31` | not created | package com.fisha.steady.dev, SHA-1 of the EAS keystore. Google refuses a second client with the same package + SHA-1 |
| Web "Stedio research" | `281551574433-t84v…1tmu` | `679879594956-i7t9ud7e6nu82mgo63o8tvveduf3c9ci` | redirect https://stedio-research.fly.dev/oauth2callback, has a secret |

New consent screen: app name Stedio, support and contact guy@stedio.io, home https://stedio.io, privacy
https://stedio.io/privacy, terms https://stedio.io/terms, External, **In production** (the old one was in Testing).
Basic scopes only, so no Google verification.

## Rollout

1. API accepts old and new ids: Guy sets `STEADY_GOOGLE_CLIENT_IDS` on `stedio-api` to the old web, iOS and Android
   ids plus the new web and iOS ids.
2. Website and web app (`/app`): `deploy/fly/web/fly.toml` and the app's `export:website` default use the new web id;
   `stedio-fly deploy-web` after step 1.
3. Native: `eas.json` uses the new iOS and web ids. `GOOGLE_IOS_CLIENT_ID_PREVIOUS` keeps the old iOS URL scheme in the
   binary, and Android asks for the old web client (`EXPO_PUBLIC_GOOGLE_ANDROID_WEB_CLIENT_ID`). Ships with the next
   local iOS and Android build.
4. OTA (EAS "preview" environment) keeps the old ids until no tester runs a binary from before step 3, because older
   iOS binaries only know the old URL scheme. Then switch the preview env to the new iOS and web ids.
5. Research tool: `STEADY_RESEARCH_GOOGLE_CLIENT_ID` / `STEADY_RESEARCH_GOOGLE_CLIENT_SECRET` on `stedio-research`
   (Guy, from the new client's page; add a new secret there if the first one was not copied).
6. Android cutover (needs Guy's OK, deletes in the old project): delete the old Android client (restorable for 30
   days), create it in the new project, set `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` to it, drop
   `EXPO_PUBLIC_GOOGLE_ANDROID_WEB_CLIENT_ID`, build a new APK. Older APKs then lose Google sign-in (email still works).
7. When every client is on the new project, remove the old ids from `STEADY_GOOGLE_CLIENT_IDS`.
