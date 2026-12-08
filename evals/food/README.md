# Weighed reference meals

The meal-photo evaluation needs real meals that were weighed before eating. Model output is never the reference.

`meals.jsonl` and `photos/` are kept out of git (they are personal photos). One line per meal:

```json
{"id": "m001", "photo": "m001.jpg", "language": "he", "tags": ["home", "local", "mixed"],
 "items": [
   {"name": "white rice, cooked", "grams": 180, "carbs_g": 50.4, "carb_source": "usda:<fdc id>"},
   {"name": "schnitzel", "grams": 120, "carbs_g": 14.0, "carb_source": "label"}
 ]}
```

How to record a meal: weigh each component on a kitchen scale before it goes on the plate, take one photo from
above and one at an angle in normal light, and note the carbohydrate per 100 g from the package label or a named
database entry. Mixed dishes (stews, salads with dressing) can be one item with the recipe's total carbs
(`carb_source: "recipe"`).

A useful first set is about 30 meals: a third local dishes (hummus, pita, shakshuka, rice dishes, burekas), a third
mixed dishes, the rest simple plates; some at home and some bought.

Run (OpenAI vision, the production adapter):

```sh
export OPENAI_API_KEY=...
uv run --project ../services/api python -m steady_evals.food
```

For the after-portion-correction figure, write a mapping from the provider's items to the reference items after
looking at `food_results.jsonl`, then run again with `--mapping`.

## Photo cases for the food regression (PM-564)

`regression/` (kept out of git) holds meal photos a person gave for testing, with a carb band worked out from reference
values, never from a model. `steady_evals.food_regression` runs them after the text cases when the folder exists, and
`stedio-fly evals --food` includes the folder in the evals image when the Mac's checkout has it. One line per photo in
`regression/cases.jsonl`:

```json
{"id": "rice-breaded-stars-photo", "photo": "rice-breaded-stars.png", "low_g": 18, "high_g": 45, "notes": "Guy, 26 Nov 2026: 67 g read, about 25 g counted"}
```

## Gemma 4 as a second opinion (PM-792)

Guy, 8 Dec 2026: can Gemma 4 26B A4B IT (serverless on Gemini Enterprise Agent Platform, formerly Vertex AI) make our
carb estimate better, without replacing it? `steady_evals.second_opinion` reads every case with both readers, with the
production instructions, schema and guardrails for both, and reports: each reader against the band, how often the two
differ (the app's own G-47 rule: at least 10 g and 20% apart), what one amount question on a disagreement would have done
(useful when ours was out of the band, needless when it was in, missed when both agreed outside the band), and the
second reader's tokens, time and cost at the prices given on the command line. See the module docstring for the run.

Photos: a person's meal photo goes only to an endpoint on this machine (the open model under Ollama or LM Studio) or a
host in `second_opinion.CLEARED_HOSTS`, empty until a BAA covers the processor and the privacy policy names it for meal
photos. Text cases are synthetic and may go to the remote endpoint.

Our own labeled meals (`steady_api.brain.food_labels`, in the API): photo meals whose carbs the person weighed, changed or
entered on their pump, adults with the training consent only. `python -m steady_api.brain.food_labels stats` on the API
machine prints aggregates only (how many labeled meals, by label and food class, and how far the stored first reading
was from the label). That set is what a tuned model would learn from, and what the second opinion is measured on once a
processor is cleared.
