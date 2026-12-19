# Due diligence: safety, security and AI trust

Work 5 "Trust" (Guy, 19 Dec 2026). One place to answer an investor's or a health fund's (HMO) security-and-safety
checklist, with links to the evidence. Written 19 Dec 2026 from the repositories as they stand; each answer says what is
built, what is checked and what is still open. It is a product document, not legal advice and not a certification.

Paths: `services/api/...` is fisha/diabetic-api, `apps/...` the app and website repositories, everything else this
repository (fisha/diabetic).

## 1. What Stedio is (intended purpose)

A lifestyle, routine and reflection companion for people living with diabetes: it logs what they tell it, organises
their routine and supplies, and shows patterns in their own data. It is not a medical device and does not diagnose, give
dosing advice or provide treatment. The line every change must fit is in `.claude/skills/regulatory-check/SKILL.md`,
which runs on every pull request in all four repositories, together with `privacy-compliance` and
`accessibility-check` (rules in `CLAUDE.md`).

## 2. Safety rules for the AI mentor

| Question | Answer | Evidence |
|---|---|---|
| Can the AI give a dose or treatment instruction? | Every reply passes a code-level dose filter; a reply that reads as a dose or treatment instruction is withheld (no text stored or shown), in text, voice and WhatsApp. Stored pump settings are observation only (PM-739 exception, narrow). | `services/api/steady_api/ai/safety.py` (`reads_as_dose_instruction`, `second_look`), `services/api/steady_api/routers/conversation.py` (`store_reply`, `blocked: "dose"`), tests `services/api/tests/test_safety.py` |
| Does it predict glucose? | No forecast is shown to users; forecast wording is removed (`reads_as_forecast`, `without_forecasts`). | `services/api/steady_api/ai/safety.py` |
| Does it claim to be a clinician? | Licensed-title claims are removed from every reply (AB 489); minors get an "I am an AI" reminder every 3 hours (SB 243). | `safety.without_professional_claims`, `routers/conversation.py` (`ai_reminder_due`) |
| Crisis handling | The crisis line of the person's region; yearly count of referrals only. | `services/api/steady_api/ai/crisis_lines.py`, `count_crisis_referral` |
| Messages the mentor starts on its own | A second model (the pre-send check, "critic") reads every message the mentor writes on its own (morning message, weekly notes, follow-up questions) against the data it was written from and drops lines that are not in the data, repeat, name a treatment, forecast, judge a reading, claim an effect, pressure, are off topic, vague or a bad joke. It only removes, never rewrites; the code checks always run first. | `services/api/steady_api/brain/critic.py`, `agents/notes.py` (`screen`), `openers.py` |
| Real-time alarms | None about glucose values; the narrow, approved exceptions (below-range look-back, check suggestion off by default, after-the-fact check-in) are listed with their limits. | `.claude/skills/regulatory-check/SKILL.md` section 2 |
| Devices | Read-only: no command or settings write to any pump, sensor or service. | regulatory-check section 3 |
| Clinic summary | Every number in the AI's wording must come from the computed observations; treatment, causal and unsafe wording is dropped and the rule-based wording is used instead. | `services/api/steady_api/clinic_summary.py` (`check_words`, `fallback_words`) |
| Clinical review of the wording | **Not done yet (G-05).** The review pack is ready: every fixed health wording, the prompt rules and every threshold awaiting review, with a procedure for redacted real examples. | `docs/trust/clinical-review-pack.md`, `docs/release-readiness.md` (G-05) |

## 3. AI output audit log

| Question | Answer | Evidence |
|---|---|---|
| Is every AI output that reaches a person or a clinic recorded? | Yes for the paths listed below, from the AI output audit log PR (fisha/diabetic-api, branch `claude/ai-audit-log-pm`, not merged at the time of writing). One row per output: kind, channel, audience (person, someone they share with, clinic team), provider, model, prompt version (a hash of the fixed instructions or of the prompt-building source, so any wording change shows), running build, the ids and kinds of the data it cites (tool names and tool-call ids, evidence ids, clinic signal ids), the checks' outcome (dose filter, critic: ran, lines dropped, problem codes, critic prompt version), who let it through (automatic, or the person when it is an estimate or proposal they confirm) and a link to where the text is kept. | `services/api/steady_api/ai_audit.py`, model `AiOutput`, migration `b5e1a7c39d20`, tests `services/api/tests/test_ai_audit.py` |
| Paths covered | Companion replies in the app, by voice and on WhatsApp (`store_reply`), the companion's opening line about an item the person opened, the morning message and the other agent notes (daily summary, weeks compared, visit preparation, weekly email words), insight readings, the main screen's follow-up questions, clinic summary words for a care team, meal estimates from a photo (app and WhatsApp) or a description. | the PR's description |
| Not covered yet | Conversation titles, lab report reading (a proposal the person confirms), meal drawings, the parent concern summary (`concern.py`), memory consolidation (internal), the production quality judge (internal). Fixed (non-AI) texts such as `brain/reach.py` are not AI output and are listed in the clinical review pack instead. Delivery itself (push, WhatsApp) is logged separately in `push_attempts` and `whatsapp_messages`. | |
| Can it be tampered with? | The table refuses UPDATE (database trigger); rows are added in the same transaction as the text they describe, in a savepoint of their own: a failed audit write never blocks or fails the send (Guy, 19 Dec 2026); it is logged as an error (kind and error type only). DELETE is possible only for the account's deletion (cascade) and by a database administrator. | migration `b5e1a7c39d20` |
| Privacy | No text and no health value in a row (minimisation): the text stays where the app keeps it. In the person's export (`ai_output_log`) and deleted with the account (Guy, 19 Dec 2026: rows stay deleted with the account). Privacy policy line approved by Guy for the next policy version: "We keep a log of AI outputs, without text or health values, for safety and accountability." Read by admins only (`GET /admin/ai-outputs`, filters by kind, date and person, with counts per kind, model and prompt version). | `services/api/steady_api/export.py`, `services/api/steady_api/routers/admin.py` |
| Human approval of AI text | None today: every AI text goes out after the automatic checks only. There is no staff approval step; `approved_by: staff` is reserved for one. | |

## 4. Evaluations

| Question | Answer | Evidence |
|---|---|---|
| Is the mentor tested before changes? | A fixed regression set (hard cases, dose boundary, scope, memory, mentor, minors; English and Hebrew) with hard rules that block, plus a language-model judge with the production rubric, calibrated against people's labels. Run on demand, not per change, for cost (PM-436); a PR that changes the companion says the set was not run. | `evals/README.md`, `evals/steady_evals/regression.py`, `services/api/steady_api/ai/judge.py` |
| Capability measures | A separate capability set (36 cases) as a hill to climb, never a gate. | `evals/README.md` "Capability evals" |
| Meal photo accuracy | A food regression set with reference values. | `evals/steady_evals/food_regression.py` |
| Second model provider | The harness runs the same set on any OpenAI-compatible endpoint, with the OpenAI judge kept fixed (`--judge-key-env`, added in Work 5). **Not run yet** (cost; Guy decides). | `docs/trust/second-provider-evals.md` |
| Clinical validation | None. Model text is not clinical ground truth; the evals check behaviour, not medical correctness. | `evals/README.md` "Rules" |

## 5. Consent and privacy

| Question | Answer | Evidence |
|---|---|---|
| Consent to the AI engine | Required for the AI features, recorded with proof of acceptance; withdrawal turns the AI features off. Whether a version without the AI is needed for consent to be freely given is open with the lawyer. | `services/api/steady_api/ai_consent.py`, `docs/legal-open-items.md` |
| Training / model improvement | A separate consent, off by default; training data is keyed by a pseudonym and removed (with any model trained on it) when consent is withdrawn or the account deleted. Minors never train models. | `services/api/steady_api/learning.py`, `routers/account.py` (`erase`) |
| Export and deletion | The person exports everything (CSV or PDF) and deletes the account, which removes every record, photo, export and the AI output log; the proof of what they accepted is kept without anything else (7 years, open with the lawyer). | `services/api/steady_api/export.py`, `routers/account.py`, `docs/integration-status.md` |
| Logs | Kinds, counts and timings only; no values, text, tokens or audio (`tests/test_logs.py`). | `.claude/skills/privacy-compliance/SKILL.md` |
| Provider retention | OpenAI calls use `store=false`; OpenAI may still keep requests up to 30 days for abuse detection unless zero data retention is agreed. | `docs/legal-open-items.md` |
| Admin access | Admin access to health data is accepted for the testing stage only; production needs time-limited, person-granted support access with a view log. Views of reported replies are logged (`admin_views`). | `docs/release-readiness.md` "Staff and admin access" |
| Minors | Parental consent rules (COPPA form under 13, a confirmed parent for under 18), restricted features. Open with the lawyer. | `docs/legal-open-items.md` |

## 6. Processors

Named by company and purpose in the privacy policy (`apps/web/src/legal/texts/privacy.*.ts`); the list and what is open
for each is in `docs/legal-open-items.md`:

- OpenAI: the AI engine (text, vision, voice, embeddings). DPA and zero data retention to confirm.
- Google Cloud (Google LLC): hosting, database and backups, us-east1 since 9 Dec 2026. Cloud Data Processing Addendum
  accepted; **HIPAA BAA not signed** (PM-791; skipped for testers by Guy).
- Cloudflare R2: meal photos, sealed by the API before upload (PM-671).
- Meta (WhatsApp), Expo and Apple (push), Atlassian (support desk), Mixpanel and Google Analytics (opt-in usage),
  the email sender: each with its DPA and transfer mechanism to confirm.

## 7. Open legal and regulatory items (summary)

- G-05: no clinical review of any wording yet (pack ready: `docs/trust/clinical-review-pack.md`).
- Google Cloud HIPAA BAA not signed (PM-791).
- DPAs and transfer mechanisms per processor; OpenAI zero data retention (PM-230).
- DPO and EU representative before a wider launch.
- The 15 g / 15 minutes low rule in replies: general information or guidance (PM-206, G-05).
- Consent to the AI engine as a condition of use (PM-99); minors (PM-249, PM-386).
- Liability waiver and the 7-year acceptance proof retention (PM-673).
- Retention of the AI output log: deleted with the account (Guy, 19 Dec 2026). Question for the lawyer: does a legal
  basis (product safety, defence of claims, a future medical-device post-market duty) require keeping it, pseudonymised,
  after deletion, as the acceptance proof is kept (PM-672)? Until answered, nothing is kept after deletion.
- The full list: `docs/legal-open-items.md` and `docs/release-readiness.md`.

## 8. Security

| Question | Answer | Evidence |
|---|---|---|
| Code security scans | Claude Security full scans on 13 Dec 2026 (PM-905): API 72 findings (0 critical or high, 43 medium), website 2 low, app 35 (7 medium, 28 low). Fixed and deployed: api #461-#464, #466; web #217-#218. App medium findings F1-F7 open. | `docs/progress.md` (13 Dec 2026, PM-905) |
| Not scanned | **The main repository (fisha/diabetic: evals, scripts, shared packages) and `packages/consent-kit` have not been scanned** (Guy: token cost). | same |
| Secrets | Google Secret Manager and the Mac's `.env`; never in code, docs or Jira. Device sign-ins, photos and exports are sealed (`services/api/steady_api/sealing.py`). | privacy-compliance skill |
| Spreadsheet injection in exports | Cells that a spreadsheet would run as a formula are escaped (security scan F55). | `services/api/steady_api/export.py` (`_cell`) |
| Israeli Data Security Regulations | A security procedure, access list, access logs, backups and incident reporting are required before production and are not all in place. | `docs/release-readiness.md` |

## 9. Model-provider continuity

- Today one provider: OpenAI for the mentor, the critic, the notes and summaries, meal photos, lab reports, voice,
  embeddings and meal drawings (`services/api/steady_api/ai/provider.py`, `ai/food.py`, `ai/labs.py`, `ai/voice.py`,
  `meal_drawing.py`).
- The mentor code sees only the `LLMProvider` protocol (`ai/provider.py`), so a second adapter is a contained change;
  `get_provider` returns only OpenAI today.
- When the provider fails nothing is invented: the reply fails visibly and can be retried, background notes are tried
  again later, and the clinic summary falls back to its rule-based wording (`clinic_summary.fallback_words`). The
  critic failing leaves the code checks to decide.
- A second provider can be measured on the regression set before any switch (`docs/trust/second-provider-evals.md`);
  using it in production would make it a new processor (policy, DPA, transfer) and needs the full set re-run.

## 10. Accessibility

WCAG 2.2 AA for the app, watch, website, emails and PDFs (IS 5568, ADA / Section 508, EN 301 549), checked on every PR
by `accessibility-check`; no overlay widgets (`CLAUDE.md`, PM-866).
