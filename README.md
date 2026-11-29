# Larder

A household budget that reads like a kitchen table, not a spreadsheet. Larder keeps one family's
ledger, envelopes, bills, savings goals and cash-flow forecast in a single page that runs from its own
files in a browser, on a desktop and on a phone, with no build step and no network request.

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/OpitMedia/hearth-household-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/OpitMedia/hearth-household-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

Built with Freebuff for [make.fun](https://make.fun)'s *Make the best household budget site* bounty — see the [bounty page](https://make.fun/bounty/best-household-budget-site-20261126-1457).

## What is inside

| Page | What it does |
| --- | --- |
| **Overview** | Month status, four key figures, cumulative spending against the plan, spending by category, latest activity, bills due, goal progress, account snapshot, and insights written from the ledger |
| **Transactions** | Every entry for the month; live search, filter by type, category or account; totals that follow the filter; edit and delete on any row |
| **Budget** | Fourteen envelopes with an editable monthly limit, spent and remaining, a pace tick per envelope, the plan's split, and what the month is heading for |
| **Savings goals** | Progress rings, months and monthly amount needed, contribution dialog that writes a transfer to the ledger, and a new-goal form |
| **Bills** | Recurring payments grouped by due date, month totals, a day-of-month calendar strip, paid history, and a *Mark paid* button that writes the expense and rolls the bill forward |
| **Forecast** | 30, 60 or 90 days of projected checking balance with paydays and bills marked, the low point, and the assumptions behind it |

Everything is computed from the household's own data: the spending pace, envelope health, the
projection from income, bills and the two-month average of everyday spending, and the five insights on
the overview. The sample household starts with three months of realistic entries, and every change is
kept in this browser's `localStorage`, so a reload brings the same budget back.

## Running it

```sh
node serve.ts          # http://localhost:8080
```

The site is `app/`, plain static files. `index.html` opens directly from disk too.

## Hand-in

`main.ts` copies `app/` and `screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots and tests

GitHub Actions (`.github/workflows/capture.yml`) runs the site in desktop Chromium under Xvfb on
Ubuntu 24.04, drives `tools/smoke.mjs` through every control, then writes the four screenshots with
`tools/capture.mjs` and keeps them as artifacts. `shots.json` says which view each one shows.

## Layout

```
app/index.html            the shell: sidebar, top bar, tab bar
app/css/base.css          palette, type, app frame and navigation
app/css/components.css    cards, figures, charts, tables, dialogs
app/css/pages.css         page-level layout
app/js/seed.js            the sample household and three months of entries
app/js/store.js           state, localStorage and every mutation
app/js/calc.js            summaries, budget health, bills, forecast, insights
app/js/charts.js          SVG pace, forecast, donut and sparkline charts
app/js/forms.js           transaction, contribution and goal dialogs
app/js/views/*.js         one file per page
app/js/app.js             routing, month switching, shared controls
tools/capture.mjs         screenshot driver
tools/smoke.mjs           interaction tests
```

MIT licensed. Instrument Serif and Inter are used under the SIL Open Font License; see `FONTS.md`.
