## What changed

<!-- Short description and why. Link the Jira task (PM-…). -->

## Mentor

<!-- North star (CLAUDE.md, PM-706): what the mentor learns or connects from this change, what signal it feeds our
models, or "nothing" and the small signal it could add. -->

## Checks run

<!-- Tests, type checks, lint, screenshots. Only what you actually ran. A companion change (prompt, tools, model,
safety filter) also lists the regression set result (evals/steady_evals/regression.py), or "not run" and why. -->

## Regulatory and privacy check

Run the `regulatory-check` and `privacy-compliance` skills from `fisha/diabetic/.claude/skills/`. Mark each line.

- [ ] No dose, ratio, correction or treatment change is calculated, suggested or implied (code, prompts, copy)
- [ ] No clinical threshold of the app's own; only the person's own range
- [ ] No real-time glucose alarm: no sound, time-sensitive or critical interruption for glucose values
- [ ] Device integrations stay read-only; no new write to Apple Health / Health Connect without Guy's decision
- [ ] No medical claims in any language (app: English and Hebrew) ("manage", "control", "prevent", "lower A1c", "balance")
- [ ] Health data: minimum collected, consent where needed, no new processor without a policy update
- [ ] Logs hold no values, text or tokens; new data is covered by export and deletion

At-risk items (with Jira open-item keys), or "none":

## Accessibility check

Run the `accessibility-check` skill from `fisha/diabetic/.claude/skills/` (Israel IS 5568, US ADA / Section 508, EU EN
301 549 / EAA: WCAG 2.2 AA). Write "No user-facing change" if nothing a person sees, hears or operates changed.

- [ ] Tested: axe (WCAG 2.2 AA tags) and a keyboard pass on changed web pages, English and Hebrew, day and night; app
      and watch: labels, roles and Dynamic Type checked (say if no VoiceOver / TalkBack pass on a device)
- [ ] Text alternatives, contrast (4.5:1 text, 3:1 large text and UI), colour never the only signal
- [ ] Targets 24 px+ (app 44 pt / 48 dp), visible focus never hidden, a tap alternative for every drag or swipe
- [ ] Emails and PDFs: lang, title, headings, alt, real text; no accessibility overlay widget added

Accessibility at-risk items (with Jira keys), or "none":
