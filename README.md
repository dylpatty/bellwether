# Bellwether

Tracks every stock on NASDAQ, NYSE and the TSX (about 17,000 listings), rates them for eight holding periods, and picks up to three each day. If nothing qualifies, it says so. Every pick is logged and graded in public.

**It is a research tool, not financial advice.**

## What the tests showed

Average result per pick after 0.10% trading costs, in years the short-term models never saw:

| Window | 2004 to 2012 | S&P 500 | 2025 to 2026 | S&P 500 |
|---|---|---|---|---|
| 24 hours | +0.10% (50% made money) | +0.06% | +0.58% (53%) | +0.15% |
| 1 week | +0.29% (53%) | +0.13% | +0.54% (51%) | +0.27% |
| 2 weeks | +0.33% (54%) | +0.28% | +0.68% (51%) | +0.50% |

- The 1-month to 1-year windows did **not** beat the S&P 500 in unseen years. The long-term window beat it in 2004 to 2012 but lagged badly from 2017 to 2024. They are shown for comparison.
- The 24-hour edge depends on cheap trading. At 0.20% per round trip it no longer beat the S&P 500, and at 0.30% it lost money.
- The 48-hour big-move radar was right 89% of the time when at least 75% sure a stock would move 5% either way, and 77% of the time for 5% drops. It does not predict where the price ends up.

## How it runs

| Workflow | When | What |
|---|---|---|
| `nightly.yml` | After the close, Monday to Friday | Collects prices, filings and news, scores, picks, grades, publishes |
| `intraday.yml` | About every 30 minutes while markets are open | Fresh prices, headlines and grades |

`history/ledger.json` is the permanent record of every pick. Once a day's picks are made, a rerun does not change them.

## Run it yourself

Needs Node 22 or newer. There is nothing to install.

```
npm test          # checks the maths
npm run nightly   # builds today's data
npm run serve     # opens the site at http://localhost:4173
```

## Layout

- `site/` the website, plain HTML, CSS and JavaScript
- `pipeline/lib/` data collection, signals, models, news checks, grading
- `pipeline/research/` the code that trained and tested the models
- `model/` trained models and their test results

## Data

Yahoo Finance, Nasdaq, TMX, SEC EDGAR and publisher RSS feeds. These are free for personal use. Their terms can restrict commercial use and redistribution, so get licensed data before charging anyone for this.
