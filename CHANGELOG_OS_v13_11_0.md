# PortOS OS v13.11.0 — One page to update everything, and fewer repeats

Builds on v13.10.0. App only: no change to the Apps Script or the Sheet.

New
- Monthly update: every cash balance and investment value of one month on one page, with one Save button. When the last
  value of a finished month is in, the month is saved as well. A correction in a saved month is written there too. You can
  still update one value on any day. Home shows an alert when a finished month is not saved yet.
- Portfolio has one table, "What you own", with each investment now and at the end of the month. "You can invest now" is on
  the same page.
- "You can invest now" holds back planned costs of this month and the next three, by name, until they are paid.
- Monthly shows where the money went. Budgets shows how much is left per day.

Removed
- The pages Dashboard, Spending analysis, Available to deploy and Cash accounts, and the Monthly report. Each cash account
  still opens from its card on Home. "What I own" opens Investments.
- Sinking funds: nothing is set aside each month. Planned costs count in the month they are planned.
- On Portfolio: the Update value buttons, the month-end snapshot and its confirmation step. Monthly update does this.

Changed figures
- A recorded top-up of a fund counts in the fund right away. Before, it left cash and appeared in the fund only at the
  fund's next value, so Portfolio's expected total was too low until then.
- "You can invest now" and the surplus after investing no longer subtract a sinking fund set-aside.

Going back: restore v13.10.0. This version saves the same kinds of rows as before, so nothing has to be undone in the Sheet.
