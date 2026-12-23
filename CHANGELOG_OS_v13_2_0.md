# PortOS OS v13.2.0 — Home first

Builds on v13.1.1. App only: no change to the Apps Script or the Sheet.

## What is new

- The app opens on **Home**: what you own with the forecast for the end of the month, Left to spend,
  cash accounts, investments, credit cards and alerts. Each part opens its own page.
- Three tabs: Home, Transactions and All. All lists every page. On wide screens a side menu does.
- New pages: Transactions, Cash accounts, Budgets and Investments. Dashboard, Monthly, Portfolio,
  Settings, Credit cards and the monthly report have the same content as before.
- Cash accounts and credit cards are stacks of cards to swipe through, with the bank's logo.
  Tapping the front card opens its page.
- Alerts also show card payments due within 7 days, late minimum payments and bills not entered yet.
- One glass look on every page and form, light and dark, for phone and desktop. Devices set to
  reduced transparency or reduced motion get plain surfaces and no movement.
- Back returns to the same place on the page before, with the button and with the phone's own.

## What stays the same

Calculations, forms, checks, requests to the script and the printed report. Budgets keep the groups
of the Monthly_Plan tab. Spending without a monthly budget is listed separately and not subtracted.

## Files

`home.js` and `look.css` are new. `styles.css` is unchanged and `look.css` is loaded after it.
Logos: see `icons/LOGOS.md`.

## Going back

Restore v13.1.1. The Sheet and the script need no change.

## Tests

With invented amounts: `staging/home-app.test.mjs` (budgets, card alerts, order of the stacks),
`staging/home-browser.test.mjs` (amounts, menu, back, swipes, saving, hidden values, edge cases,
offline and update), `staging/home-layout.test.mjs <width> <light|dark>` (overflow, tap areas and
contrast on every page and form) and `staging/home-baseline.mjs <v13.1.1 folder>` (calculations,
pages, report and requests equal to v13.1.1).
