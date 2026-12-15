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

### Every command-centre card now shares one shape

New `mfcMeter(value, percent, label, overTone, caption)` renders a value with its
percentage beside it over a bar. All three cards that carry a ratio use it.

- **Cash outflow against THP** — the 80x80 `mfcGauge` ring is retired. It spent
  up to 40% of the card width encoding a number it also printed in its centre.
  `mfcGauge`, the eight `.mfc-ring*` rules and `.mfc-cash-summary` are removed.
- **Investment contribution progress** trimmed from seven elements to four. The
  standalone "Target completion" line duplicated the bar, and `mfcState`'s
  status text ("In progress") only restated the percentage; both are gone. The
  planned target moves into the remaining-target label, so no figure is lost.
  `mfcState`, `investStatus` and `.mfc-card-status` are removed with them.

### Over-threshold bars carry a tone

`mfcProgress` clamped to 100% with no over-state, so 103.1% of a controllable
budget rendered as a *full accent-blue bar* — the page's loudest warning read as
a completed goal.

`mfcProgress(percent, label, overTone)` now applies `overTone` past 100%.
Direction is the caller's to decide: overshooting a spending envelope is `bad`
(red), exceeding a contribution target is `pos` (green). The percentage chip
takes the same tone. `.mfc-progress .bar-fill.bad/.pos` are specific enough to
beat the existing `.mfc-progress .bar-fill` rule, which would otherwise win on
source order.

**Masking:** the tone is itself a disclosure, so it is dropped when masked —
`budgetCaption` already forces "Remaining budget" under masking, and a red chip
would have given the state away behind the dots.

## Not done

Nothing outstanding from this round.
