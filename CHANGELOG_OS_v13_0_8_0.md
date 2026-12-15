# PortOS OS v13.0.8.0 — Monthly page, second pass

Presentation only. All ten protected finance functions byte-identical to `cd4b0d0`.

From the owner's marked-up screenshot of the 13.0.7.0 release.

## Removed: "Cash outflow, investment and forecast"

The section introduced one version earlier is gone, with all three cards. Every
figure it carried already appeared in *Detailed monthly figures* directly above it:

| Card | Already shown in |
|---|---|
| Cash outflow against THP | Budget framework → "Total cash outflow · THP" |
| Investment contribution progress | Figures grid → "Invested · Forecast" |
| Forecast net cash flow | Figures grid → "Net cash flow · Forecast" |

Only the percentages were unique to it, and those moved into the Budget framework
(below). `mfcOverview` returns a single HTML string again rather than
`{lead, more}`.

## Budget framework carries the percentages

New `budgetPct(value, base, basis)`. The percentage sits immediately after the
amount it is measured against, so every line names its own denominator:

```
Consumption             Plan Rp 16.00M · 54.5% · Rp 7.28M under
Total Cash Outflow      THP Rp 17.44M · 50.0% · OK
Sinking Set-Aside       23.2% of THP · envelope allocation, not consumption
Post-Investment Surplus Actual basis · −40.4% of THP · Plan −Rp 1.98M
```

The 50.0% is the figure the retired `mfcGauge` ring used to show.

**Surplus is measured against THP, not its plan.** The plan can be negative
(−Rp 1.98M this month), and a ratio over a negative denominator means nothing —
the honest reading of −Rp 7.04M is as a share of take-home pay.

New `subParts(...)` joins only the parts that have something to say, so a month
with no plan renders "envelope allocation, not consumption" rather than
" · envelope allocation, not consumption".

Negative percentages use U+2212, matching every other figure since 13.0.6.9;
`toFixed` alone would have emitted an ASCII hyphen.

## Two sections flattened

*Detailed monthly figures* and *Cash reconciliation* are plain `<section>`
elements, not `<details>`. Neither can be collapsed, and neither needs a tap.

*Cash reconciliation* also moves up, directly below the figures and above
*Recent transactions* — the account balances are read alongside the figures, not
after the transaction list.

`mfcAttention` links to `mfc-figures`, which is no longer a `<details>`, so the
`data-mfc-target` handler now checks `tagName` before setting `.open` and falls
back to focusing the section heading. Both new headings carry `tabindex="-1"` so
that focus lands for keyboard users.

## Resulting page order

```
Controllable spending allowance   (card)
Needs attention
Detailed monthly figures          (always visible)
Cash reconciliation               (always visible)
Recent transactions
Detailed financial analysis       (7 collapsibles, unchanged)
```

## Verification

- `node --check` passes on `app.js` and `service-worker.js`
- CSS brace balance 0
- Protected finance functions byte-identical to `cd4b0d0`:
  `monthlyForecast`, `expenseComposition`, `budgetFrameworkData`,
  `spendingRateData`, `personalExpense`, `estimateHoldingRows`,
  `activeValuation`, `reconciliationValueFor`, `monthlyLiquidBalances`,
  `snapshotStatus`
- `budgetKpiHtml` tested against December's real figures, under masking, and
  with a zero/absent plan
- Preview rendered at 412 px in both themes, no console errors
