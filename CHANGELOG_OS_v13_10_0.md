# PortOS OS v13.10.0 — Spending and income on each cash account

Builds on v13.9.0. App only: no change to the Apps Script or the Sheet, and no existing figure changes.

- A cash account's page shows "Spent this month": the expenses paid from that account, with only your share of a shared bill.
  Transfers, investments and gold instalments are not spending. "Money out" is unchanged and still has them.
- Missing wallet cash is part of it, as in the other spending totals, and the line names the amount. A difference in a bank
  account is still only shown.
- Card payments recorded as an expense, the way it was done before the card menu, are left out and named.
- "Income this month" shows only when there is income. Transfers from your own accounts and money paid back are not income.

Going back: restore v13.9.0. Nothing is stored by this version.
