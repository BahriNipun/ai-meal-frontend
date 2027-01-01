# Meal Coach · React frontend

Meal Coach helps people review what they ate and decide what to eat next. Log a meal in words or from a photo, explore estimated nutrition and food patterns, and ask for an idea based on previous meals.

**[Backend and database setup](https://github.com/BahriNipun/ai-meal-intelligence-coach#readme) · [Run locally](#run-locally) · [Technical design](#technical-design) · [Roadmap](#roadmap)**

> **Demo status** — Use synthetic profiles, photos and readings only. Anyone with access can switch profiles and see saved data. Profile selection provides no authentication. AI estimates are separate from measured glucose.

## Features

| Screen | What you can do |
| --- | --- |
| **Overview** | Create a profile, log breakfast, lunch, dinner or a snack, and revisit saved meals. Enter text or upload a photo and edit its description before saving. |
| **Nutrition and coaching** | See estimated calories, protein, carbs, fat and fibre, meal and ingredient impact scores, and coaching based on earlier meals. Older entries may have missing estimates. |
| **Foods** | Search ingredients, filter for repeated foods, and sort by frequency or average estimated impact. |
| **Trends** | Explore 7, 30 or 90 days of estimates, inspect individual days and compare the previous period. Gaps represent missing estimates. |
| **Glucose** | Record optional measurements in mg/dL or mmol/L. Save a standalone reading or link a before/after reading to a meal. |
| **Meal Ideas** | Request a meal in everyday language or search the journal by meal type and food. Review AI impact badges alongside separately recorded readings. |

### How personalization works

Try **“Suggest a low-carb, high-protein lunch using foods I often eat.”** The API sends the request, up to 30 recent meal descriptions and up to 20 frequent foods to the configured AI gateway when available. With no history, the suggestion uses the request alone. The result includes a dish, preparation steps and a reason. Requesting an idea does not log a meal.

New AI estimates use **1–3 low, 4–7 medium and 8–10 high**. Older categorical ratings contribute 2, 5.5 or 9 to averages. Saved coaching may show the original three-point scale. Glucose readings are optional and currently excluded from AI scoring and meal suggestions.

## Run locally

Use Node.js and npm with the committed [lockfile](package-lock.json). The examples use PowerShell. The frontend and API run in separate terminals.

1. Choose a backend. The default is the [Docker Compose FastAPI and PostgreSQL stack](https://github.com/BahriNipun/ai-meal-intelligence-coach#run-the-complete-stack-in-docker) on port 7072. For a host Python instance use port 7071. For the private AKS deployment, use the existing authorized port-forward on port 17072. Keep its terminal open. Writes through that tunnel persist in shared dev PostgreSQL.
2. From the frontend repository, start the development server. Set the port in this terminal only. Do not change the Docker Compose port when selecting AKS.

```powershell
npm ci
$env:MEAL_API_PORT = "7072"  # Choose 7071 for host Python or 17072 for the AKS tunnel
Invoke-RestMethod "http://127.0.0.1:$env:MEAL_API_PORT/health/ready"
npm start
```

3. Open [the frontend](http://127.0.0.1:3000). Create or select a synthetic profile. Choose **Log a meal**, enter “Rice and chickpeas”, and save once. Refresh to confirm the meal is in history.
4. Save a synthetic linked glucose reading and check the same profile after a refresh. The API returns normalized mg/dL even when a value was entered in mmol/L.

### API configuration

[The development proxy](src/setupProxy.js) forwards only `/api` paths to the loopback port specified by `MEAL_API_PORT`. It preserves the prefix and query string. Restart the dev server after changing the port. The tracked `.env` contains public defaults. The production host must also route `/api` to FastAPI. React's development proxy is absent from the static build.

Keep `REACT_APP_API_URL=/api` for same-origin requests. An absolute URL bypasses the proxy and requires a server that allows the browser origin. Never store credentials in frontend environment variables or the bundle.

This UI does not supply a virtual key. Journal writes and history work without AI. The dev API uses Qwen for text when a valid gateway key is provided and disables photo forwarding. For gateway-specific testing, use the [Meal API Postman collection](https://github.com/BahriNipun/ai-meal-intelligence-coach/tree/main/postman). Meal suggestions require gateway access. Saving a meal returns HTTP 200 for `completed`, `analysis_unavailable` and `processing_incomplete`. All three mean the meal was saved.

## Technical design

```mermaid
flowchart LR
    UI[React screens] --> API[Axios API modules]
    API -->|/api| Host[FastAPI]
    Host --> DB[(PostgreSQL)]
    Host --> AI[Enterprise AI Gateway]
```

| Code | Responsibility |
| --- | --- |
| [App.js](src/App.js) and [UserPicker](src/components/UserPicker.js) | Navigation, active profile, shared meal form and session entries. The browser remembers the selected profile ID in session storage. |
| [API modules](src/api/) | Shared Axios client, 90-second timeout, error handling and feature-specific response checks. |
| [MealForm](src/components/MealForm.js), [PhotoUpload](src/components/PhotoUpload.js) and [MealReview](src/components/MealReview.js) | Text and image entry, review before saving, nutrition and coaching. |
| [useMealHistory](src/components/useMealHistory.js) | Fetch paginated meals, merge newly saved entries by ID and cancel stale requests. |
| [trendData](src/components/trendData.js) and [impactScale](src/components/impactScale.js) | Aggregate local calendar days, compare time periods and display impact bands. |
| [MealPlanner](src/components/MealPlanner.js) and [GoalInput](src/components/GoalInput.js) | Browse up to 100 meals and 100 readings, match by meal ID and request suggestions independently. |

The UI uses React 19, React Bootstrap, Bootstrap 5 and Bootstrap Icons. React Scripts runs development, tests and builds.

## Tests and build

Run from the repository root. Component and API tests use mocks and can run without cloud credentials.

```powershell
npm test -- --watchAll=false --runInBand
npm run build
```

The build produces `build/`. Use `npm test` for interactive watch mode.

| Symptom | What to check |
| --- | --- |
| Profiles fail to load or the UI receives HTML | Check the dev proxy port, API readiness and the `/api` prefix. Restart after changing environment variables. |
| A meal was saved without analysis | Check the issue code and gateway access. Review the journal before submitting again to avoid duplicates. |
| A photo is rejected | Confirm that a vision model is configured. Use one still JPEG, PNG or WebP up to 8 MiB and 25 megapixels. Text entry remains available. |

## Roadmap

Proposed work, in priority order. These features are not included in the current MVP.

1. **Private accounts** — Sign-in, profile isolation, account deletion and privacy controls backed by server-side authorization.
2. **Easier corrections** — Edit or delete meals and readings. Add an **I ate this** action to review a suggested dish before logging it.
3. **Personal preferences** — Save goals, dietary preferences, allergies and exclusions. Let customers choose whether linked glucose observations inform ideas.
4. **Progress reviews** — Weekly summaries, clearer uncertainty indicators and feedback on whether a suggestion was useful.
5. **Optional integrations** — Explore importing readings from devices.
