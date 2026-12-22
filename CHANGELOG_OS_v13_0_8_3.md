# PortOS OS v13.0.8.3 — Show differences as Unaccounted

Builds on v13.0.8.2. Changes protected finance functions (`balancesForMonth`,
and `walletBalanceForMonth` through `flowForAccount`), plus `reportCashRows`.
Needs explicit owner approval. No backend or Sheet schema change.

## The problem

- For bank accounts, entering the actual balance replaced the calculated one and
  never showed the difference.
- For cash, a shortfall was posted as an expense dated on the day of the check.
  Checked on the 1st for the month before, it lowered the new month's cash as well.
  Money left over only produced a message.

## The change

- Every cash account shows one line, such as "Unaccounted −Rp 200.000", for the
  month being checked, in either direction. It is the checked balance minus the
  balance calculated from the previous check.
- It appears after saving, under Cash reconciliation on Monthly, and in the monthly
  report, where it replaces the old variance.
- No transaction is created, and nothing needs matching.
- The checked balance is still the base for the months that follow.
- The first check of an account shows no difference, because there is nothing to compare.

## What to know before approving

- A cash shortfall no longer counts as an expense, so it is not in total spending.
- Shortfalls posted by earlier versions stay in the Sheet and in past spending, but no
  longer lower the cash balance a second time. They are recognised by the category
  `cash_unaccounted` and a note starting with "Wallet reconciliation". Changing that
  note or category makes the entry lower cash again.
- In the report's cash table, a row may not add up when it has split bills (it shows only
  your share) or when an earlier month was never saved. The Unaccounted amount is right.
- Because missing cash is no longer an expense, it can appear as unexplained variance in
  the report's growth section, as bank differences already did.
- The prompt about cash spending on the same day as the check is removed.
- With hidden values, the Unaccounted amount is masked everywhere. The other amounts in the
  monthly report are not, as before.
- Not included: investment gain or loss, and saving the month by itself after the check.

## Tests

`node staging/balances.test.mjs` adds differences in both directions, early checks,
unchecked months and shortfalls posted by earlier versions, with invented amounts.
