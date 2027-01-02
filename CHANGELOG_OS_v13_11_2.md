# PortOS OS v13.11.2 — Four corrected figures in the forecast and "You can invest now"

Builds on v13.11.1. App only: no change to the Apps Script or the Sheet.

- "You can invest now": a planned cost with a fixed amount (its category has behaviour "fixed", such as a car service) that was
  not paid in its month stays held back for three more months, or until it is paid. Before, it was let go when the month ended.
  What is left of an allowance still ends with its month. To drop a cost earlier, set its plan row to FALSE in the Sheet.
- Forecast, gold: gold instalments lower the total. The gold already counts at its full value, so paying an instalment adds
  nothing. The plan line ("Baseline") does the same.
- Forecast, cards: what was owed on the cards at the end of the last saved month is taken out once, in the first month of the
  forecast, as if the cards are paid. Later payments do not change the forecast. Planned card payments that count as spending are
  not taken out twice. "What I own" itself still does not subtract card debt. This changes an earlier decision of the card menu,
  which left card debt out of the forecast.
- Forecast, spending: each category counts its plan, or what was spent when that is more. Before, only the total was compared, so an
  unplanned cost did not show until the whole plan was used. A late planned cost counts in the month it is paid.
- Home: the forecast under "What I own" counts bonds at their market price, as "What I own" does. Portfolio counts them at what
  you paid and says how large the difference is.

Going back: restore v13.11.1. Nothing is stored by this version.
