Follow-up work 3 from the Stedio 2027 development plan (https://claude.ai/artifact/HSrdpGREgGsQffoqPbguJJ). Guy, 19 Dec 2026: put into the follow-up plan, not built now.

## Why
- `services/api/steady_api/routers/membership.py` returns `billing: unconfigured` and `access: full`.
- The payment provider has not been chosen (G-19).
- Clinic seats are set by an admin, with no charge.
- Without billing there is no margin to show, and a paid pilot stays on paper.

## Scope
- Choose providers: in-app purchase (App Store / Google Play) for the app; invoice or monthly charge for clinics. Decision by Guy and Itay.
- Free and full patient plans, per the business decision.
- Clinic charge per active patient per month (not per seat), with an optional part tied to an agreed outcome target (see work 1, outcomes report).
- Measure AI cost per patient per month: model provider calls, voice transcription, image analysis.

## Done when
- One real charge at the pilot clinic.
- A monthly AI cost per patient report.

## Blocked by
- Price and provider decisions (Guy and Itay).

## What the mentor learns
How paying people use the mentor compared with free users, and which abilities are worth keeping for the full plan.
