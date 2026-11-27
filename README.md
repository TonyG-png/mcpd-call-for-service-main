# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

The dashboard date filters include 7 days, 14 days, 28 days, and YTD. These ranges use complete calendar days and exclude the current partial day. Longer historical analysis should use server-side aggregate queries or cached reports instead of loading prior full-year raw records into the browser.

### Daily CFS Cache

CFS records and their field mappings are saved in the browser's IndexedDB storage. The first request for a range each local calendar day refreshes that range from the county API. Reopening the app that day reuses the saved data, and a saved YTD range also covers shorter ranges. A range not yet covered still needs its first download. Nothing runs while the app is closed. Each daily refresh retrieves the full requested range to capture corrections to final call types and report numbers. The header's update time reflects the actual successful download, and the refresh button bypasses the daily cache.

This cache is per browser and website address, without a shared database or new hosting service. Clearing browser data, switching devices, or private browsing can require a new download. Up to four ranges are stored, with covered ranges replaced to limit disk usage. If browser storage is unavailable or full, the dashboard continues using the API. A failed download does not replace saved data or mark it fresh. No configuration is needed. Verify with `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`; manually load YTD, reload, and switch to 7 Days to confirm no repeat CFS requests in the browser Network panel, then use refresh to force a new download.

Response time metrics exclude Telephone Reporting Unit (TRU) calls. TRU calls are identified by final call types explicitly marked `TRS` or `Telephone Reporting Unit`.

The Operations dashboard excludes `DT-Detail` calls from its cards and charts.

Operations call-type summaries group by the call-type code before the dash, so values such as `STAB` and `STAB-Stabbing` are treated as the same call type.

## Geographic Heat Map

Top-location rankings in Locations and Ask Data exclude Station Response calls and the reporting-station block `1 BLK W MONTGOMERY AVE` in Rockville (including spelling/case/spacing variants). Other call types at that station address are excluded from these rankings too; overall CFS counts remain unchanged. The location-summary refresh uses the same shared exclusion. Verify with `npm test` and the standard typecheck/lint/build commands.

The Map tab includes **Cluster** and **Hot Spots** views. Select **Hot Spots** and then **Satellite** to place the filtered calls-for-service density surface over Esri World Imagery. The heat surface reflects only the active dashboard filters and any selected call-type legend item; it indicates relative density, not verified crime hot spots or incident severity.

## Ask About the Data (OpenAI)

The **Ask Data** tab answers questions about the selected CFS records using server-side OpenAI Responses. It sends the question plus bounded public aggregates: district counts, top ten locations and call types per scope, monthly/hourly counts, and equal-length earlier/later comparisons. It does not upload individual records, CR numbers, coordinates, or the full raw dataset. Never enter sensitive information in questions. This is a separate public-aggregate feature; local Ollama remains the option for raw-record RAG. No API key goes to the browser.

### First-time setup

1. Create a project API key at https://platform.openai.com/api-keys. Keep it private; do not paste it into chat, commit it, or use a `VITE_` variable.
2. For local development, add the following to the repository root `.env` (ignored by Git), preserving other existing settings:

   ```dotenv
   OPENAI_API_KEY=your-private-project-key
   OPENAI_MODEL=gpt-4.1-mini
   ```

3. Run `npm run server` in one terminal and `npm run dev` in another. Restart the server after changing environment variables. Open `/ask-data`, select dates/districts, and ask a question. No visitor access code is required.
4. For Vercel, add those same two variables under **Project Settings > Environment Variables**, then redeploy. Any previously configured `ASK_DATA_ACCESS_CODE` is unused and may be removed. `api/ask-data.mjs` is the serverless endpoint. Routing checks filesystem/API matches before the SPA fallback.
5. Monitor usage at https://platform.openai.com/usage and configure project budget alerts. Consider disabling automatic credit recharge while testing. Project budget alerts and the app's instance rate limit are not a guaranteed global spending cutoff.

Only pressing **Ask** makes a paid request: no background analysis, browsing tools, embeddings, or automatic retries. Requests cap question length, aggregate size (80 KB), output (900 tokens), and upstream time (45 seconds), and each server instance permits at most 20 requests per hour. The feature is public: visitors' questions use the owner's OpenAI credit. Rate limits reset on process restart and are not shared across Vercel instances, so they are not a global spending cap. A durable shared limiter would be needed for a global request limit. `store: false` disables Responses application-state storage; it does not promise zero retention of all provider logs. Do not expose this feature to sensitive nonpublic datasets.

Trends compare two equal-length complete-day windows inside the selected range. An odd middle day is omitted from the comparison, with exact bounds in the supporting snapshot. These are not year-over-year comparisons. Hot spots are top call-count addresses normalized for case/spacing, not a spatial density model. Answers include source-section references and a frozen summary snapshot. The model can still make mistakes: review the supplied counts before operational decisions. Aggregates are client-calculated and are not independently verified official totals. A question about a district excluded by current filters or a location outside the top ten may require changing filters. Each question stands alone; prior answers are not sent as chat history.

Test with `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`. Automated tests mock OpenAI without using credit and verify code-free requests and instance rate limiting. Verify the configured endpoint manually with a public-data question and confirm source counts against the dashboard. Without a server API key the endpoint returns an explicit setup message rather than making a paid request.

## Website Analytics

The deployed dashboard uses Vercel Web Analytics through `@vercel/analytics`. It measures page views and privacy-preserving unique visitors, including navigation between dashboard tabs, without sending calls-for-service records or dashboard filters to an external analytics provider.

After deploying to Vercel, enable **Web Analytics** for the project in the Vercel dashboard. Traffic will then appear in the project's **Analytics** tab. No environment variables or application configuration are required.

## Reports and TRU Analysis

The Reports tab has two views. **Report Overview** shows the broad event-and-crash report measures. **TRU Analysis** compares unique event-report case numbers associated with final TRS-designated calls against all other event reports, then shows TRS call volume by hour and weekday, event-report conversion rate, final TRS call types, and CAD time to cleared.

TRU designation is based on the final `close_type` containing `TRS` or `Telephone Reporting Unit`. It is a call-type designation, not confirmation of the individual or unit that completed a report; the public CFS feed does not provide handler/unit attribution. CAD time to cleared is the time from call pickup to the last unit cleared and is not a report-writing completion time.

### Eight-Quarter TRU Workload Analysis

The **8-Quarter Trend** view uses a cached analysis of the last eight complete quarters so the browser does not download two years of raw CFS records. Refresh it manually with:

```sh
npm run tru:quarterly:test
npm run tru:quarterly
```

The refresh writes:

- `public/data/tru-quarterly-analysis.json`, used by the Reports dashboard.
- `public/data/tru-quarterly-analysis.csv`, a flat countywide and district-quarter export for reconciliation.

The JSON and CSV include total CFS, TRU and patrol-estimated calls, calls per day, unique event-report numbers, report shares and conversion rates, CAD time-to-cleared statistics, long-duration percentages, and initial-to-final TRS routing outcomes. The JSON also contains call-type and stable hour/weekday demand profiles. Crash reports are excluded from the event-report comparison.

Event reports are deduplicated by trimmed `cr_number` within each scope and period. If a CR number appears on both TRU- and non-TRU-coded records, it is counted once and attributed to TRU. `Patrol estimate` means non-TRU-coded activity; it is not verified patrol handling because the public feed does not publish a handling-unit field. A TRU call without a CR number is shown as a data outcome only and is not labeled unnecessary or unsuccessful.

The workflow `.github/workflows/refresh-tru-quarterly-analysis.yml` runs monthly, recalculates the full rolling window to capture source corrections, commits both files, and supports a manual `workflow_dispatch` run. The current partial quarter is excluded and enters the analysis after it closes.

Both TRU Analysis views include a **Create PDF** button. The local browser generates a branded, multi-page Letter-size Operational Intelligence Division report using the MCPD seal. No report data is sent to an external service. The eight-quarter CSV remains available in `public/data/tru-quarterly-analysis.csv` for reconciliation and offline analysis.

## Location Trend Summary

The Locations tab uses a precomputed static file for fast 12-month detail views:

```sh
npm run locations:summary
```

This command fetches the past 12 complete months of public calls-for-service records, groups them by normalized location and month, and writes `public/data/top-location-monthly-summary.json`. The generated file keeps high-interest locations only: top locations overall, top locations by district, and top locations by beat. This keeps location clicks fast without fetching a year of raw records in the browser.

The GitHub Actions workflow `.github/workflows/refresh-location-summary.yml` refreshes this file monthly and also supports manual runs from the GitHub Actions tab.

## Response Time Benchmarks

The Response Times tab compares the current filtered period against precomputed annual averages for the last three full calendar years:

```sh
npm run response-times:benchmarks
```

This writes `public/data/response-time-annual-benchmarks.json`. The script excludes TRU calls and automatically rolls forward each year by using the current year minus one, two, and three. The GitHub Actions workflow `.github/workflows/refresh-response-time-benchmarks.yml` refreshes this file monthly and supports manual `workflow_dispatch` runs from GitHub.

## Overview Benchmarks

The Overview tab compares the current filtered period against both a broad 3-year annual baseline and the same calendar window from the prior three full years:

```sh
npm run overview:benchmarks
```

This writes `public/data/overview-annual-benchmarks.json`. It stores annual totals plus daily summary rows, so the browser can compare YTD, 7-day, 14-day, or 28-day windows against the matching historical calendar window without pulling multiple years of raw records. The Overview tab also uses the cached daily rows to compare complete current-year months with the same months in the prior three years and explain the change in the full-year pace projection. The comparison supports countywide and district selections; clear beat, priority, and call-type filters for a like-for-like historical comparison. The workflow `.github/workflows/refresh-overview-benchmarks.yml` refreshes the file monthly and can be run manually from GitHub.

## Vehicle Risk Forecasts

The Vehicle Risk tab reads `public/data/vehicle-risk-latest.json`, which is generated by:

```sh
npm run vehicle-risk:forecast
```

The forecast script builds a 72-hour theft-from-auto and stolen-vehicle place/time risk assessment using the Montgomery County Crime dataset, parking and transit context, calendar features, and National Weather Service hourly forecasts. It writes:

- `data/vehicle-risk/forecasts/YYYY-MM-DD.json`
- `data/vehicle-risk/assessments/YYYY-MM-DD.md`
- `public/data/vehicle-risk-latest.json`

Starting May 27, 2026, the same run validates older forecasts once their 72-hour window has ended by at least 48 hours and writes `data/vehicle-risk/validations/YYYY-MM-DD.json`.
Recent eligible validations are refreshed for 14 days so late-posting crime records can update the accuracy report. To force a manual refresh, run:

```sh
npm run vehicle-risk:forecast -- --refresh-validations
```

When the local API server is running, the Vehicle Risk tab also includes a **Refresh Accuracy** button that reruns the forecast/validation script and updates the readable accuracy report.
Validation reports include exact 750-foot/6-hour scoring, broader 1,500- and 2,250-foot proximity scoring, 12- and 24-hour diagnostic windows, and a miss-distance map comparing selected forecast cells against actual incidents.

Set `SOCRATA_APP_TOKEN` in `.env` to use the SODA3 query endpoint. If the token is missing or SODA3 is unavailable, the script falls back to the public SODA2 resource endpoint for local prototyping. Forecasts are place/time risk indicators only and must not be used to score people, vehicles, or addresses.

For local RAG search during development, run the API server in a second terminal:

```sh
npm run server
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Local Ollama Search

The Montgomery County calls-for-service dataset used by this application is public data. The RAG search page may index and search the full public dataset with local Ollama.

Use local Ollama only for this workflow. Do not send calls-for-service records to external LLM providers.

Recommended local models:

```sh
ollama pull llama3.1:8b
ollama pull nomic-embed-text
```

Configuration lives in `.env` and should mirror `.env.example`:

```sh
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=llama3.1:8b
OLLAMA_EMBED_MODEL=nomic-embed-text
RAG_INDEX_SCOPE=all_public_records
```

The browser calls only `/api/rag/search`. The server route fetches approved public Socrata records, retrieves source records with local embeddings, and sends only retrieved context to local Ollama. Ollama calls must stay server-side.

Development:

```sh
npm run server
npm run dev
```

Production-style local run:

```sh
npm run build
npm start
```

Then open `http://localhost:8787/search`.

### Approved File Ingestion

Local RAG ingestion only reads files from `data/approved`. Do not place source files elsewhere for ingestion; the script refuses paths outside that folder.

Supported formats:

- `.csv`
- `.json`
- `.txt`
- `.pdf`
- `.md`
- `.markdown`

Add approved files under `data/approved`, then make sure Ollama is running and the embedding model is available:

```sh
ollama pull nomic-embed-text
```

Run ingestion:

```sh
npm run rag:ingest
```

The script splits extractable text into roughly 500 to 1,000 word chunks, generates embeddings through local Ollama, and stores documents/chunks in `data/rag/rag.sqlite`. Empty files are skipped, and file-level errors are logged clearly.

Before submitting feature changes, run the available checks:

```sh
npm run typecheck
npm run lint
npm run build
```

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
