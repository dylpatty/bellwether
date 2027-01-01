# Bellwether

A free stock tracker and daily picker for NASDAQ, NYSE and the TSX (about 17,000 listings). It rates every stock for eight holding periods, picks up to three each day, and says so when nothing qualifies. Every pick is logged and graded in public.

**It is a research tool, not financial advice.** Site: https://dylpatty.github.io/bellwether/

## What the tests showed

Average result per pick after 0.10% trading costs, in years the short-term models never saw:

| Window | 2004 to 2012 | S&P 500 | 2025 to 2026 | S&P 500 |
|---|---|---|---|---|
| 24 hours | +0.10% (50% made money) | +0.06% | +0.58% (53%) | +0.15% |
| 1 week | +0.29% (53%) | +0.13% | +0.54% (51%) | +0.27% |
| 2 weeks | +0.33% (54%) | +0.28% | +0.68% (51%) | +0.50% |

- **The dip plan** tested best: from the nightly shortlist, buy only what opens at least 2% lower, and sell a day later. It averaged +1.0% a trade in both 2004 to 2012 and 2019 to 2026, and 57% to 59% made money. Shortlisted stocks that did not dip averaged +0.1%. Most of the gain comes right at the open: paying the day's average price instead cut it to about +0.4%. The exact version was chosen after looking at both periods, so expect less in real life.
- The 24-hour edge needs cheap trading. At 0.20% per round trip it no longer beat the S&P 500, and at 0.30% it lost money. It was once down about 56% from its peak.
- The 1-month to 1-year windows did **not** beat the S&P 500 in unseen years. The long-term window is unproven.
- The 48-hour big-move radar was right 89% of the time when at least 75% sure a stock would move 5% either way, and 77% of the time for 5% drops. It does not predict where the price ends up.

## What updates when

| What | How often |
|---|---|
| Prices on your screen | Streamed to your browser, refreshed every 2 seconds while markets are open (100 stocks at a time) |
| Every other price, headlines, provisional grades | About every 10 minutes while a market is open |
| Picks, ratings, big moves and their reasons, final grades | After each close |

## How it runs

`nightly.yml` collects, scores, checks news, picks, grades, archives and publishes after each close. Later runs repair a failed or missed one, and stop at once if there is nothing to do. A day's picks never change once made, and picks can never be logged after the market they trade in has opened. `intraday.yml` refreshes prices during the day and never writes the record. `insider.yml` reads SEC insider purchases overnight. `heartbeat.yml` starts all of them on time, because GitHub skips many scheduled runs: each beat waits on a timer, starts what is due, then starts the next beat.

- `history/ledger.json` every official pick and its grade
- `history/trials.json` seven versions of the 24-hour strategy, graded side by side
- `history/moves.json` the biggest drops and pops each day, why they happened, and what the model said the night before
- `history/accuracy.json` how the whole nightly list and the big-move warnings did, graded from the scores saved before the open
- `history/insider.json` insider purchases per company from SEC filings (company totals, no names)
- `history/days.json` one row per trading day, including days without picks
- Release `archive-<year>` one file per day (never replaced; repairs are saved beside it as `-later`) with every price, rating, headline and analyst figure, for testing future versions

## Run it yourself

Needs Node 22 or newer. There is nothing to install.

```
npm test          # checks the maths
npm run nightly   # builds today's data
npm run serve     # opens the site at http://localhost:4173
```

## Layout

- `site/` the website, plain HTML, CSS and JavaScript
- `pipeline/lib/` data collection, signals, models, news checks, reasons, grading
- `pipeline/research/` the code that trained and tested the models
- `model/` trained models and their test results

## Data

Yahoo Finance, Nasdaq, TMX, SEC EDGAR, Cboe, FRED and publisher RSS feeds. These are free for personal use. Their terms can restrict commercial use and redistribution, so get licensed data before charging anyone for this.
