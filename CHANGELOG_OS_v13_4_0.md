# PortOS OS v13.4.0 — Missing cash counts as spending

Builds on v13.3.2. App only: no change to the Apps Script or the Sheet. Changes the protected finance function
`isPostedCashGap` and what `transactions(month)` returns, so it needs explicit owner approval.

## The problem

Since v13.0.8.3 a wallet shortfall is only shown as Unaccounted. It is not an expense, so spending looks too low.

## The change

- When less cash is counted in the wallet than calculated, the missing amount is an expense, "Cash shortfall", in the month
  being checked. This starts with the check for December 2026. Earlier months stay as they are.
- It is worked out from the check each time and never saved. A corrected balance or a purchase entered later changes it.
- Shortfalls that earlier versions posted are expenses already and are taken off, so nothing counts twice.
- "Set category" on the entry records it as a normal expense in another category. Total spending stays the same.
- Bank accounts still only show the difference. Money left over still only shows, and does not lower spending.
- Balances do not change.

Going back: restore v13.3.2. The Sheet and the script need no change.
