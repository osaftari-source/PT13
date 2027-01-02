# PortOS OS v13.11.1 — Three corrected figures

Builds on v13.11.0. App only: no change to the Apps Script or the Sheet.

- Growth (Home and Investments): loans are left out of the value at the start of the year, because what you own now does not
  count them either. Before, every open loan looked like a fall.
- Forecast of a fund whose value is confirmed by a statement: it starts from the latest recorded value. Before, it started from
  the value at the very beginning. Cash made up for the difference, so the expected total does not change, but the expected
  cash does.
- Investment earnings: the first value of a year is compared with the last value of the year before. Before, January was always
  compared with the value at the very beginning. Money put in during months without a value is no longer counted as a gain.

Going back: restore v13.11.0. Nothing is stored by this version.
