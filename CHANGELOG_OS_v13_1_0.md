# PortOS OS v13.1.0 — Credit cards

Builds on v13.0.8.3 (app) and on the deployed Apps Script v13.0.5.8.8, which the first
commit puts in the repository unchanged. Changes protected finance functions
(`personalExpense`, `consumptionExpense`, `expenseRows`, `expenseComposition`,
`isCommittedInvestmentExpense`, `reportExpenseData`, `monthlyReportData`).
Needs a new script deployment, Sheet changes and explicit owner approval for each.

## What it does

- A purchase is recorded on the card, on its own date, in its real category. Paying the
  card is a transfer, so nothing is spent twice.
- New pages, opened from the Dashboard: Credit cards (limit, Spent this month, the cards)
  and one page per card (extras, base, next bill, purchases, payment, bills).
- Base charges (instalments, subscriptions, yearly charges, interest and fees) per card.
- One monthly limit for extra purchases on all cards.
- Check the bill: the printed total is compared with what is recorded. The rest is one
  Unaccounted line, calculated each time and never saved.
- Refunds lower the category of the purchase.
- The monthly report shows what was paid to cards, outside spending. For a month that has
  ended, the growth reconciliation also has "Bought on credit cards" and "Paid to credit cards".

## Script

- New types and actions: `card_refund`, `saveCardBill`, `saveCardBase`, `deactivateCardBase`,
  `saveCardLimit`. `getAll` also returns `cardBase` and `cardBills`.
- Three Workbook columns at the far right: `amount_status`, `base_item_id`,
  `card_posting_date`. Two new tabs: `Card_Base`, `Card_Bills`. Added at the first sync.
- A transaction id that already exists is refused. Adding, editing, deleting and repayments
  each take the script lock once.
- A card is refused for income, investments, receivables, balances and repayments, and as
  the source of a transfer.
- Purchases that the opening bill already includes are refused, unless they have a later
  posting date. So are purchases on a card without an opening bill.

## Settings keys

`card_extras_limit`, `card_minimum_rate`, `card_late_rate`, `card_late_cap`, and per card
`<account_id>_payment_mode` (`full` or `minimum`), `_fee_method` (`interest` or `fee_rebate`),
`_interest_rate`, `_fee_base`, `_fee_rate`, `_rebate_rate`. Enter rates as a percentage cell,
such as 21%. A plain number above 1 is read as a percentage too.

## Also fixed

- Editing an entry whose category is closed for new entries keeps that category. Before,
  the form silently chose another one.
- Cancel works again after a save was refused.

## What to know

- "Total cash outflow" counts card purchases when they are made, not when the card is paid.
- With the current script the app shows no card menu, and nothing else changes.
- Going back to v13.0.8.3 and the earlier script keeps all entries. Card refunds are then
  shown but not subtracted from spending.

## Tests

    node staging/cards-script.test.mjs
    node staging/cards-app.test.mjs
    node staging/cards-rollback.test.mjs <v13.0.8.3 app.js> <v13.0.5.8.8 apps-script.gs>
    NODE_PATH=$(npm root -g) node staging/cards-browser.test.mjs
    node staging/balances.test.mjs
    node staging/baseline-equality.mjs <v13.0.8.1 app.js>

All on invented data. Not tested: the real Google services, the real Sheet, a real phone.
