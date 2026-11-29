# Agent instructions

The working rules for this project are in `CLAUDE.md` in this directory. Read it first, every session; it
applies to every agent, not only Claude. The principle below leads every task.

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
as a diagnosis or a medical claim. The `regulatory-check` and `privacy-compliance` skills still run on every PR.
