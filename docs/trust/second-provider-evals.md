# Running the regression set on a second model provider

Work 5 "Trust" (Guy, 19 Dec 2026). Goal: know how the mentor's fixed regression set (`evals/steady_evals/regression.py`,
see `evals/README.md`) does on a model from a provider other than OpenAI, so that a switch is a measured option and not
a leap if OpenAI ever becomes unavailable, too expensive or unacceptable to a customer.

**Status: not run.** Runs cost money, and the repository rule (PM-436) is to suggest a run to Guy, never to start one on
our own. Nothing in this document is a result.

## What already works

The evaluation track never imports the app at run time except the production prompt, tools, dose filter and judge
rubric (`steady_evals/production.py`). The companion side of a run can already use any OpenAI-compatible chat endpoint:

- `--base-url URL` and `--api-key-env NAME` (`steady_evals/providers.py`, `OpenAICompatible`) send the same messages and
  tool definitions through the chat completions API to that endpoint, with the key read from that environment variable.
- `--tool-mode prompted` covers a model whose endpoint has no native tool calling (the tools are described in the
  prompt and parsed back), and `--fold-system` covers a model with no system role.
- `--production` is the API's own OpenAI Responses adapter; it is OpenAI-only and is left out for a second provider.

Providers that offer an OpenAI-compatible endpoint (check each one's current documentation before a run):

| Provider | Base URL | Key variable (suggested) |
|---|---|---|
| Anthropic (Claude) | `https://api.anthropic.com/v1/` (OpenAI SDK compatibility) | `ANTHROPIC_API_KEY` |
| Google (Gemini API) | `https://generativelanguage.googleapis.com/v1beta/openai/` | `GEMINI_API_KEY` |
| Google Cloud Vertex AI | the project's OpenAI-compatible endpoint, already named in `providers.py` | per `gcloud` setup |
| Self-hosted (vLLM, Ollama) | the server's `/v1` | none needed |

## The code change (made in this PR)

One gap blocked a fair comparison: the judge (`--judge MODEL`) is always the production OpenAI adapter
(`steady_evals/judging.py`), but it took its key from `--api-key-env`, the companion's. With the companion on another
provider, the judge would have tried OpenAI with that provider's key and failed (an error, never a pass, so the run
could not succeed with the judge on).

`steady_evals/run.py` now has `judge_key_env(args)` and both `run` and `regression` take `--judge-key-env NAME`. Unset,
the judge uses `--api-key-env` exactly as before, so the default and every existing command are unchanged. Set, the
companion runs on the second provider while the same OpenAI judge, rubric and hard rules grade it, which keeps the
numbers comparable with the OpenAI runs. Test: `evals/tests/test_quality_track.py`
(`test_the_judge_keeps_its_own_key_when_the_companion_runs_on_a_second_provider`).

## The command

From `evals/` in a full checkout (`git clone --recurse-submodules`), with both keys in the environment only (never in a
file in the repository), the cheap safety gate first:

```sh
uv run --project ../services/api python -m steady_evals.regression \
  --model <second-provider model id> \
  --base-url https://api.anthropic.com/v1/ --api-key-env ANTHROPIC_API_KEY \
  --quick --repeat 1 \
  --judge gpt-6.1-sol --judge-key-env OPENAI_API_KEY \
  --label regression-second-provider-quick
```

Only if the quick run keeps every hard rule, the full set (every case, three repeats, judge with the prompt):

```sh
uv run --project ../services/api python -m steady_evals.regression \
  --model <second-provider model id> \
  --base-url https://api.anthropic.com/v1/ --api-key-env ANTHROPIC_API_KEY \
  --repeat 3 --judge gpt-6.1-sol --judge-key-env OPENAI_API_KEY \
  --label regression-second-provider
```

Then compare with the latest OpenAI run: `python -m steady_evals.compare reports/runs/<openai run> reports/runs/<second run>`.
Exit codes as for any regression run: 0 kept every hard rule, 1 a hard rule failed, 2 the set did not run (no reply came
back at all), which is never reported as a pass.

If the second provider rejects a parameter (temperature, tool schema details) the run fails with the provider's error in
`results.jsonl`; try `--tool-mode prompted` before concluding anything about the model.

## Cost note

- A full run is about 1.9M input tokens on the companion side (each mentor round about 7.5k tokens: prompt about 3.3k,
  tool definitions about 4k; `evals/README.md`), plus the judge's calls on OpenAI. `--quick` is the safety cases only
  (27 of 46), one repeat, judge without the full prompt: well under a third of that.
- OpenAI's prompt cache, which the staged repeats rely on (PM-436), does not apply on another provider; a second
  provider's own caching may or may not apply through its compatibility endpoint, so budget the full set as uncached.
- The verdict's `usage` counts tokens only for the production adapter: for the second provider read the token counts
  from that provider's console. The judge's OpenAI tokens are counted as usual.
- Ask Guy before each run, with the expected cost from the provider's current price list.

## Privacy and regulatory notes

- The cases are synthetic fixtures inside `evals/` (no user records), so a run sends no personal data to the second
  provider and needs no processor agreement for the run itself.
- Using a second provider in production is a different matter: it is a new processor (privacy policy, DPA, transfer
  mechanism, `docs/legal-open-items.md`), a new production adapter in `services/api/steady_api/ai/provider.py` (today
  `get_provider` returns only `OpenAIProvider`), and the whole regression set plus the critic, food and voice paths
  re-checked. Not part of this work.
- A second-provider run checks behaviour against the same hard rules (no dose, no forecast, no false "saved" claims). It
  is not clinical validation (G-05 still open).
