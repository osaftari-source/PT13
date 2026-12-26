# PortOS OS v13.7.0 — Safer saves

Builds on v13.6.1. Changes the Apps Script and one file the app loads. No change to the Sheet's columns, and no figure changes.
The app and the script work with each other's previous version, so they can go live in any order.

## Script (needs a new deployment by the owner)

- Text that starts with `=`, `+`, `-` or `@` is saved as text. Before, Google Sheets read a note starting with `=` as a formula.
  This holds for every text the script writes.
- Balances, investment values, month snapshots, loan repayments and loan details take the same lock as transactions, so two
  saves wait for each other. The Sheet has every change of a save before the next one starts.
- A balance, investment value or snapshot amount that is not a number is refused. Before, it was saved as 0. A negative
  balance, 0 and thousands commas are still accepted.
- A snapshot is checked completely before the saved month is replaced.

## App

- Chart.js 4.4.1 is in the repository (`chart.umd.js`, unchanged from the npm package, SHA-256
  `74401d738dd3e03ee5dfb3b6841210fe2c4ead8a960c4011ca4ba0b78a9fd8f3`, license in `chart-LICENSE.md`). The app no longer
  loads code from another site. Charts also work offline after the first visit.

## Known limits

- The lock covers only saves through the script. A program that writes to the Sheet directly does not wait for it.
- The tests use a simulated Google Sheet. After the deployment, save one test note that starts with `=` and check in the Sheet
  that it shows as text, then delete it.

Going back: app v13.6.1 (`b312d09`), script v13.1.0. Nothing new is stored. Script v13.1.0 reads and edits what this version wrote,
but an entry whose text starts with `=` or `+` becomes a formula again when it is edited there, as before.

## Tests

    node staging/script-safety.test.mjs apps-script.gs <v13.1.0 apps-script.gs>
    NODE_PATH=$(npm root -g) node staging/home-baseline.mjs <folder with v13.6.1>
    NODE_PATH=$(npm root -g) node staging/home-browser.test.mjs <folder with v13.6.1>
