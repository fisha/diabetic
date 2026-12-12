# Diabetes companion: working rules

Read these first, every session:
1. `docs/progress.md`: the current stage and the exact next action.
2. `docs/handoff/Diabetes_Companion_Claude_Code_Handoff.md`: the engineering brief. Its hard rules always apply.
3. `docs/design-inventory.md` and `docs/design-gaps.md`.

Key rules from the brief:
- Communicate with Guy in Hebrew. Code, identifiers and docs are in English.
- Work stage by stage. Do not start the next stage without Guy's explicit approval.
- `design/claude-design/` is visual reference only. Never import it at runtime, and its demo data never reaches the
  app.
- No fake data, mock success, timers that pretend work is done, or fixture fallbacks in the normal runtime. Fixtures
  live only in `tests/fixtures` and preview builds.
- Never add screens, flows or features that are not in the design without approval. Missing states go to
  `docs/design-gaps.md`.
- Never claim a build, test or integration works without running it. Track visual and functional status
  separately.
- No dose recommendations, invented clinical thresholds or escalation text.
- Update `docs/progress.md` and `docs/integration-status.md` at the end of each work session.
- Track tasks in Jira (project PM on stedio.atlassian.net, in English), not in GitHub issues or projects.
- Write to Jira only through `scripts/jira/stedio-jira` (REST API with the user's own token, so nothing shows
  "Claude with"); the Atlassian connector is for reads only. See `docs/jira.md` (Guy, 2 Dec 2026, PM-764).

## North star: every task makes the mentor smarter

Guy, 29 Nov 2026 (PM-706). What makes Stedio a winning product is the mentor, its insights and the patterns it finds,
and they must keep getting smarter. Everything else is a nice feature that anyone can copy. Plan and build every task,
in every repository, around these questions:

1. How does this make the mentor smarter? What does it know, notice or understand afterwards that it did not before?
2. How does it learn this person's behaviour patterns (meals, sleep, activity, routine, mood, device use, what they
   answer and what they ignore) and turn them into fresh insights, not repeated ones?
3. What data and feedback does it feed our models, ML and algorithms (corrections, outcomes, answers, reactions, what
   helped and what did not), and is that signal stored so it can be learned from?
4. Does the mentor connect the dots? It must always put one and one together across sources (glucose, pump, food,
   activity, sleep, Health, labs, visits, conversations, weather) and draw a conclusion about this person, instead of
   reporting each source on its own.

The aim is the smartest mentor there is: one that acts like the endocrinologist, the nurse, the dietitian and the
social worker in one, and lowers the daily burden of living with diabetes, nutrition and health. This is an internal
goal, never product copy or a claim. A task that adds a screen or a feature still says in its PR what the mentor learns
from it; if the answer is nothing, say so and name the small signal it could add.

The guardrails do not move: no dose, ratio or treatment advice; no clinical thresholds of the app's own; nothing
predictive is shown to users; device data stays read-only; every new signal is covered by consent, data minimisation,
export and deletion (`privacy-compliance`); conclusions are worded as observations about the person's own data, never
as a diagnosis or a medical claim. The `regulatory-check`, `privacy-compliance` and `accessibility-check` skills still run on every PR.

## Regulatory, privacy and accessibility check (every change)

Guy, 16 Nov 2026: every piece of development is checked for medical-device and privacy compliance, and (12 Dec 2026)
for accessibility. Before opening or merging any PR, in any of the four repositories, run the three skills in
`.claude/skills/`:

- `regulatory-check`: no dosing or treatment instructions, no app-set clinical thresholds, no real-time glucose
  alarms, read-only devices, no medical claims in any language.
- `privacy-compliance`: health data minimisation, consent, processors, need-to-know access, logs, export and deletion.
- `accessibility-check` (Guy, 12 Dec 2026, PM-866): everything we build (app, watch, web, emails, PDFs) meets the
  accessibility standard required in Israel (IS 5568), the US (ADA, Section 508) and Europe (EN 301 549, European
  Accessibility Act), i.e. WCAG 2.2 AA. No accessibility overlay widgets; fix the code.

A website PR also runs `website-launch-check` (SEO, GEO, the closed-site rules and the launch-day list).

Fill in the "Regulatory and privacy check" and "Accessibility check" sections of the PR template with the result. A
fail blocks the merge; an at-risk item goes into the PR and, if not fixed, into Jira as an `open-item` task under PM-12
(accessibility items: label `accessibility`, under PM-866).

Companion changes (Guy, 23 Nov 2026, PM-436, replaces the 17 Nov PM-198 rule): the fixed regression set
(`evals/steady_evals/regression.py`, see `evals/README.md`) is NOT run for each change or deploy, because the runs were
most of the OpenAI bill. Near the end of a day with many companion changes (prompt, tools, model or safety filter),
suggest one run to Guy (`scripts/fly/stedio-fly evals`). A PR that changes the companion says the set was not run for
it; it is never reported as passed.

## App look: Sundial (PM-780)

Guy approved the Sundial design on 10 Dec 2026. Before designing or building any app screen, read
`docs/design/sundial/SUNDIAL.md` (rules and the "never" list), `docs/design/sundial/tokens.json` (exact values) and
`docs/design/sundial/handoff.md` (mockup to code, screen map). The mockup wins over these files when they disagree; fix
the file in the same PR. Until the Sundial build (step 3) lands, the app still runs on Duet.

## Repository layout

`fisha/diabetic` is the main repository. Three parts are separate repositories, linked as git submodules:

| Path | Repository |
|---|---|
| `apps/mobile` | `fisha/diabetic-app` |
| `apps/web` | `fisha/diabetic-web` |
| `services/api` | `fisha/diabetic-api` |

Shared packages (`packages/tokens`, `packages/i18n`), docs, design references and tooling stay in the main
repository, so the app and the website build only from a full checkout (`git clone --recurse-submodules`).
A change inside a submodule is committed and pushed in that repository first, then the main repository commits the
new submodule pointer.
