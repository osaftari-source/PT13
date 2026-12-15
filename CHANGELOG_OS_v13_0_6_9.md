# PortOS OS v13.0.6.9 — Number Legibility and Monthly Card Density

Presentation only. No calculation, backend, Apps Script, Sheets or schema change.

## Fixed

**Unit boundary.** `compact()` chose its K/M/B suffix from the raw value before rounding, so
`Rp 999,999` rendered as `Rp 1000.00K` and `Rp 999,999,999` as `Rp 1000.00M` — a four-digit
mantissa in the wrong unit. The suffix is now chosen at the rounding threshold.

**Negative sign.** A negative amount rendered two different ways depending on the code path: the
Dashboard hero wrote `−Rp 2.68M` (U+2212, sign before the symbol) while `compact()` emitted
`Rp -2.68M` (U+002D, sign after it). `compact`, `money` and `reportMoney` now all produce
`−Rp 2.68M`.

**Zero.** `Rp 0.00K` now renders `Rp 0`. Masked zero is unchanged.

**Hero principal basis.** Total and principal basis are Rp 2,676,000 apart but both rendered
`Rp 1.29B`, making the second valuation basis invisible. The principal figure now uses a
unit-forced M variant with grouped thousands: `Rp 1,287.93M`.

## Changed

**Tabular numerals** on every money figure: `.row-val`, `.metric-value`, `.value`,
`.holding-value`, `.amount-right`, `.txn-amount`, `.report-kpi-value`,
`.portfolio-recorded-subtotal`, `.hero-value` and the hero principal line. Previously only the
Monthly command centre and the spend-kind table aligned.

**Monthly cash card, 8 elements to 5.** Removed the `THP threshold` line and the
`Within limit` / `Over limit` status paragraph — the gauge ring already encodes outflow against
THP, and the headroom line already flips its label when exceeded.

**Monthly allowance card, 11 elements to 6.** Removed the weekly allowance tile
(`weekly = daily * 7`, so it carried no information), and moved `Recorded spending` and
`Planned controllable budget` behind the existing spending-rate link — both are inputs to the
figure already shown. `Days remaining` folded into the daily tile label.

**Density restored.** With fewer elements per card, v13.0.6.8's compression was reverted: padding
`10px 12px` to `14px 16px`, gap `3px` to `6px`, value line-height `1.08` to `1.15`, clamp floor
raised. Three `overflow-wrap:anywhere` rules removed — on `.mfc-ring-label` that could split a
currency figure mid-number. All three sub-560px breakpoints deleted; cards are full width below
560px.

**One media-query convention.** Nine unspaced `@media(` normalised to `@media (`.

## Unchanged

All eighteen protected finance functions are byte-identical to v13.0.6.8: `budgetFrameworkData`,
`computedTier2For`, `planRows`, `availableToDeployData`, `estimateHoldingRows`,
`projectedHoldingRows`, `baselineHoldingRows`, `balancesForMonth`, `walletBalanceForMonth`,
`monthlyLiquidBalances`, `sinkingFundData`, `plannedSinkingDraws`, `spendKindFor`, `spendKindData`,
`reconciliationValueFor`, `dashboardRecordedInvestmentRows`, `saveSnapshot`, `readyToClose`.

`pct()` and `mfcPercent()` were reviewed and deliberately left separate: a signed change and an
unsigned proportion are different quantities.

## Deploy

Upload `index.html`, `app.js`, `styles.css` and `service-worker.js`. The cache namespace changed to
`portos-os-v13-0-6-9`, so a partial upload keeps serving v13.0.6.8. No Apps Script redeployment and
no Google Sheet change.

## Rollback

OS v13.0.6.8 at `eefc93c`.
