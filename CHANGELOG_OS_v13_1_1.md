# PortOS OS v13.1.1 — Editing a split bill that was paid back

Builds on v13.1.0. App only: no change to the Apps Script or the Sheet.

## The bug

Editing a split bill in the ordinary form did not send its repayment. The script then
saved it as pending, with no received amount, date or account. The account that received
the money lost that amount, and the bill was listed as not paid back. Cards were not
affected, because their form already sends the repayment.

## The fix

`openTransactionForm` sends the stored repayment (status, date, account, amount) when the
split bill being edited is marked as reimbursed. What was received does not change when the
amount, the share or the paying account is edited. Bills that are not paid back, and new
ones, work as before. No calculation function changes.

Bills that were already reset by an earlier edit are not repaired. Record their repayment again.

## Going back

Restore v13.1.0. The Sheet needs no change.

## Tests

`staging/split-edit.test.mjs`: the real form against the script on a simulated Sheet, with
invented amounts. Three of its six tests fail on v13.1.0.
