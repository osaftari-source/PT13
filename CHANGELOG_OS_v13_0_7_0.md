# PortOS OS v13.0.7.0 — Monthly page restructure

Presentation only. No change to any finance, valuation or data function.

## Why

Three observations from the owner on the Monthly page:

1. The cash-outflow ring showed comfortable headroom against THP while the
   controllable-spending card was over budget. Both were correct — they measure
   different numerators against different denominators — but the page gave the
   reassuring number the visual weight and the actionable one a thin bar.
2. The cost-centre doughnut consumed a full chart block to encode proportions
   that a ranked bar conveys in a fraction of the height, in an idiom the page
   already uses.
3. The section actually consulted most, *Detailed monthly figures*, sat below
   four command-centre cards and was **collapsed by default on phones**
   (`matchMedia('(min-width:720px)')`), so it needed a scroll and a tap on every
   visit.

## Changed

### Command centre reduced to one lead card
`mfcOverview` now returns `{lead, more}` instead of a single HTML string.

- `lead` — *Controllable spending allowance* only. It is the card that carries
  an action, and it stays above the detail sections.
- `more` — *Cash outflow against THP*, *Investment contribution progress* and
  *Forecast net cash flow*, now inside a new collapsible section,
  `mfc-summary` ("Cash outflow, investment and forecast"), placed directly
  below the figures.

Nothing was deleted. The three cards render exactly as before, one section down.
`#mfc-centre` keeps its id, so `mfcCapture`'s guard and all `data-mfc-target`
links are unaffected.

### Detailed monthly figures opens by default
`mfcSection('mfc-figures', …, true)` replaces the `min-width:720px` media query.
A remembered open/closed state still wins, via `monthlyDetailsState.open`.

### Cost-centre doughnut replaced with ranked bars
New `compositionBarsHtml(exp)` renders one `.bar-track` row per cost centre —
label, amount, bar, share — sorted by amount descending. Bar length is relative
to the largest centre; the true share of recorded spending is printed beside it,
and the card says which is which.

Removed with it:
- `drawSpending()` (~1.3 KB, its only caller was this section)
- the `#spendingChart` canvas and the `ensureChart` / toggle / destroy lifecycle
- `S.charts.spending`

Every centre is now listed. The doughnut folded anything under 3% into "Other";
the bars do not, so small centres are visible for the first time.

**Masking:** bar length is itself a disclosure, so in masked mode the track is
not rendered at all — only the label and `••••`, matching `mfcProgress`, which
returns an empty string when masked. Verified: no `width:`, no `bar-track` and
no share digits appear in masked output.

## Verification

- `node --check` passes on `app.js` and `service-worker.js`
- CSS brace balance 0
- All ten protected finance functions byte-identical to `cd4b0d0`:
  `monthlyForecast`, `expenseComposition`, `budgetFrameworkData`,
  `spendingRateData`, `personalExpense`, `estimateHoldingRows`,
  `activeValuation`, `reconciliationValueFor`, `monthlyLiquidBalances`,
  `snapshotStatus`
- `compositionBarsHtml` unit-tested for ordering, bar widths, HTML escaping,
  the empty-month fallback and masked mode

## Not done

The cash card's `mfcGauge` ring is unchanged — it now lives inside `mfc-summary`
rather than at the top of the page, so its footprint no longer costs anything
above the fold. Replacing it with a bar remains open.
