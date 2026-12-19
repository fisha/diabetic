Follow-up work 4 from the Stedio 2027 development plan (https://claude.ai/artifact/HSrdpGREgGsQffoqPbguJJ). Guy, 19 Dec 2026: put into the follow-up plan, not built now.

## Why
- `carelink.py`, `tandem.py`, `cgm_share.py` (Dexcom Share, LibreLinkUp) and `glooko.py` (Omnipod 5) are unofficial links; the code itself says they may stop working when the maker changes something.
- `docs/release-readiness.md`: CareLink is not fit for other users without Medtronic's approval.
- Apple Health and Health Connect are official.

## Scope
- Apply to the Dexcom and Abbott developer / partner programmes; contact Medtronic, Tandem and Insulet in parallel. This is business work that starts now because it takes time.
- One source layer for every sensor reading (official, Health, unofficial), so a source can be swapped without changing the mentor.
- Mark each value's source in the clinic reports and the outcomes report (work 1).
- Measure CGM data delay through Apple Health and Health Connect before relying on them.

## Done when
- At least one official CGM source connected for testers.
- Pilot patients do not depend on an unofficial link.

## What the mentor learns
The same as today, from a steadier source, and knowing where each value came from.
