# PortOS OS v13.3.0 — Desktop layout

Builds on v13.2.0. App only: no change to the Apps Script or the Sheet.

## What is new on wide screens (980 px and up)

- A compact side menu: Home, Transactions, and the groups Ongoing, Forecasts and Records, which open
  and close. The browser remembers which are closed. Dashboard and Settings are at the bottom.
- Home starts with the forecast: Total or Cash, by month. Choose a month with the mouse, by touch or
  with the arrow keys to see its amount and what changes during it.
- Transactions is a table of 25 rows with a panel for the chosen one. Cash accounts, Budgets,
  Investments, Monthly and Portfolio ("Monthly figures" and "Total and cash") use tables and columns.
- Credit cards keeps its pages, with every card above them to choose from.

## New pages at every width

- **People who owe you**: loans and shared bills that still have to come back.
- **Available to deploy**: the figure of Dashboard, with the cash forecast and the emergency reserve.
- **Spending analysis**: the analysis sections of Monthly on a page of their own.

## Fixed

- The page number of the transaction list no longer carries over to another page.
- "Last day of the month" appears only in the current month, and refunds outside the monthly budgets
  read "More came back than was spent".

## Good to know

- The cash forecast is the cash part of Month value on Portfolio. Investing that no holding takes
  up, such as an envelope or gold instalments, is still in it until the month is closed. The page
  shows that amount, and compares with the reserve after taking it out.
- Money in and out per cash account show a dash when they do not explain the balance.

## What stays the same

Calculations, forms, requests to the script, the report and the phone pages of v13.2.0. One-off costs
are not in this version: planning them needs a change to the Sheet and the script.

## Files

`desk.js` (loaded after `home.js`) and `desk.css` (loaded after `look.css`) are new.

## Going back

Restore v13.2.0. The Sheet and the script need no change.

## Tests

With invented amounts: `staging/desk-app.test.mjs` (forecast, cash table, shared bills, analysis),
`staging/desk-browser.test.mjs [menu|forecast|pages|edge]`, `staging/home-browser.test.mjs <v13.2.0 folder>`
(also offline and update), `staging/home-layout.test.mjs <width> <light|dark>` and
`staging/home-baseline.mjs <v13.2.0 folder>` (calculations, requests, report and phone pages equal).
