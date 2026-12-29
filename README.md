# FileSure — AI-Powered Company Story Dashboard

A client-side dashboard that turns company filing records into a readable overview of reported financials, filing activity, and data-quality notes. The current assignment dataset is for **Tarangini Packaging Private Limited**.

> **Dataset notice:** `public/filings.json` states that the company and every figure are made up. It is not verified MCA data and must not be presented as a real company record. The supplied records also contain director-name fields; their identity status has not been independently verified.

The project title is the assignment title. The application uses deterministic JavaScript processing; it does **not** call an AI model, external AI API, MCA service, or backend.

## Problem statement

Raw filing records are difficult to scan quickly: dates use more than one format, financial values use different units, and duplicate-looking or revised records can be mistaken for separate financial results. This dashboard keeps the source rows available while presenting derived financial summaries, a timeline, and review flags with their limitations.

## Key features

- Loads the supplied JSON in the browser and reports loading or fetch/HTTP/JSON errors.
- Validates dataset records while retaining source records and surfacing record-level warnings.
- Parses `YYYY-MM-DD` and `DD/MM/YYYY` filing dates without replacing the source date.
- Converts supported Accounts units to INR in derived properties while keeping original values and units accessible.
- Calculates yearly revenue, profit, profit margin, and adjacent-year comparisons.
- Preserves duplicate candidates and revised filings; exact duplicate copies are not counted twice in yearly totals.
- Shows missing financial years as gaps, not zero values.
- Flags unusual movements as possible anomalies for review; it never silently changes source values or units.
- Provides a responsive financial chart, filing timeline, data-quality notes, and filterable filing register.

## Technology

- React and React DOM
- Vite
- JavaScript (ES modules and JSX)
- Tailwind CSS 4
- Recharts
- Lucide React
- Node.js built-in test runner and Oxlint

## Architecture and data flow

```text
public/filings.json
        │
        ▼
src/data/loadFilings.js
        │ fetch, HTTP and JSON errors
        ▼
src/hooks/useFilingsDataset.js (loading / success / error)
        │ calls prepareDashboard.js before success
        ├─ validateFilings.js
        ├─ normalizeFilings.js ── uses parseFilingDate.js
        ├─ calculateFinancials.js
        └─ detectFinancialAnomalies.js
        ▼
src/components/dashboard/
  overview · financials · chart · quality notes · timeline · filing register
```

The domain modules keep validation, normalization, calculations, and anomaly rules outside the UI components. Normalized and parsed values live in derived properties beside the untouched `source` record. Unknown source fields remain available in that original record.

## Dataset and processing notes

The supplied fixture contains **19 records**, **18 distinct filing IDs**, and **10 Accounts records across 8 financial years**. These are counts of the provided sample, not claims about a real company.

- Recognized Accounts units are `rupees`, `lakhs`, and `crores`. They are converted to INR for derived calculations; unsupported units do not produce a normalized amount.
- Both supported filing-date formats are parsed to a derived ISO date. The original date string remains in the source record.
- The two `S1081` rows are retained and labeled as duplicate candidates. Their differing source date formats resolve to the same calendar date. A confirmed duplicate-looking input is not proof that the repetition was intentional.
- FY2021–22 has an earlier filing and a later filing marked `Revised`. Both remain accessible; the later revised filing is used as the primary reported view for this dataset.
- No Accounts record is present for FY2020–21. This does not establish a missed filing or zero activity.
- FY2023–24 reports revenue `8.91` in `lakhs` in the source. Its movement is flagged for review; the unit and figure are not automatically corrected.
- The anomaly rules are deterministic review heuristics. They include large adjacent-year movements, profit sign changes, negative revenue, and loss-magnitude changes. A flag is not a confirmed error.
- Timeline dates represent filing dates and may not be the effective dates of the events described.

The original dataset is intentionally kept at `public/filings.json`; Vite serves it at `/filings.json` and copies it to the build output. Do not put credentials or private production data in `public/`.

## Screenshots

Screenshots have not been added yet. Capture the running application and add the images at these paths:

- Desktop: `docs/screenshots/dashboard-desktop.png`
- Mobile: `docs/screenshots/dashboard-mobile.png`

Replace these placeholders with Markdown images after adding the actual screenshots. No mock or generated screenshot is included as application evidence.

## Local setup

Requirements: Node.js `^20.19.0` or `>=22.12.0` (the Vite engine requirement) and npm.

From the project directory:

```sh
npm ci
npm run dev
```

Vite prints the local development URL in the terminal. No `.env` file or API key is required.

## Checks and production build

```sh
npm test
npm run lint
npm run build
```

The production files are written to `dist/`. To test that build locally:

```sh
npm run preview
```

`npm run preview` is a local preview server, not a deployment service.

## Static deployment

1. Run the tests, lint, and production build.
2. Configure the static host to run `npm ci` and `npm run build`.
3. Publish the contents of `dist/`.
4. Confirm that `/filings.json` is served from the site root along with `index.html`.

The application has no server-side API requirement. The loader currently requests the root-relative URL `/filings.json`; a deployment under a repository subpath (for example, a project page) needs a base-path-aware asset URL and corresponding Vite `base` configuration before publishing. Deployment has not been performed.

## Limitations

- The supplied fixture is synthetic/unverified; the dashboard is not an MCA lookup or a verification service.
- The dashboard is static and client-side. It has no authentication, database, backend, live filing sync, or external AI service.
- Figures and units are displayed as supplied or deterministically normalized; possible anomalies require human review.
- The source note does not independently verify the identity status of director-name fields.
- The [`ai-chats/`](./ai-chats/) folder contains the original JSON export and one combined chronological Markdown transcript. The transcript includes the 8 source-export pairs and 6 later recorded session turns. See its README for coverage and limitations; unavailable conversations are not reconstructed.
