# PortOS OS v13.0.8.2 — Balances after an early check

Changes two finance functions: `balancesForMonth` (listed as protected in earlier
releases) and `reportCashRows`. Needs explicit owner approval. No backend, Sheet
schema or layout change.

## The problem

A checked balance was treated as covering its whole month, whatever day it was
checked. If an account was checked on 20 December, anything recorded for 25 December
was left out:

- Bank accounts: missing from December and from every month after it.
- Cash: counted in December, then lost from January.

## The fix

- A balance checked before its month is over covers activity up to and including
  that day. Later activity in the same month is now counted, including transfers
  and split-bill repayments.
- A balance checked on the last day of the month, or afterwards, still covers the
  whole month. Checking on the 1st of the next month works as before.
- A balance with no observed date still covers its whole month.
- The monthly report uses the same balance as the rest of the app, so an early check
  no longer shows later spending as a variance.
- A bank balance checked at zero is now used. It was ignored before.
  Blank or non-numeric entries are still ignored.

Bank accounts now follow the rule cash already used: spending dated the same day as
the check is assumed to be in the checked balance.

## Tests

`node staging/balances.test.mjs` covers 40 cases with invented amounts,
including the monthly report.

`node staging/baseline-equality.mjs <v13.0.8.1 app.js>` checks that balances, totals,
forecast and report are the same as before when every check covers a whole month.

Known and unchanged: with split bills, the report's variance still differs from the
balance, because it counts only your share of the bill.
