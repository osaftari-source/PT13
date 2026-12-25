# PortOS OS v13.6.0 — Free to spend and still to be charged

Builds on v13.5.0. App only: no change to the Apps Script or the Sheet.

- Home and Budgets show two amounts instead of one "Left to spend". "Free to spend" is what is left of the daily budgets.
  "Still to be charged" is what is left of the bills, such as loans, subscriptions, instalments and phone.
- A budget is a bill when its `behaviour` in Config_Categories is `fixed`. The two amounts together are the earlier "Left to spend".
- When a bill costs more than its budget, the extra comes out of the free amount, and the card says so.
- The split starts with January 2027. Earlier months, months that are over and plans without bills keep the single amount.
- In the list of budgets, a bill says how much is still to come.
- The wide Cash accounts table says when a shortfall counts as spending, as the phone page already did.
- Typing a year in a date field no longer clears the chosen category halfway.

Going back: restore v13.5.0. Nothing is stored by this version.
