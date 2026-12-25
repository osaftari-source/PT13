# PortOS OS v13.5.0 — Home and Spouse budgets

Builds on v13.4.0. App only: no change to the Apps Script. The new items appear after their rows are added to the Sheet,
which is a separate step with its own approval. Until then only the two group names change.

- The groups "Home base" and "Spouse base" are now called Home and Spouse.
- Each group can hold a few items by purpose, such as meals, groceries, phone and subscriptions. Two items with the same name show their
  group: "Meals, Home" and "Meals, Spouse".
- The date of an entry decides the list. From 1 January 2027 it offers the new items. Entries dated before that still use the
  earlier categories, also when they are typed in January.
- If you change the date and the chosen item is no longer in the list, PortOS asks you to choose again.
- Earlier entries keep their category and can still be edited.
- The Transactions filter lists the items of the month, plus any other category used in it.

Going back: restore v13.4.0. New items would still work there, but items with the same name would look the same in most lists.
