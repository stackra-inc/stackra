---
"@stackra/native-card-terminal": patch
"@stackra/native-cash-drawer": patch
"@stackra/native-customer-display": patch
"@stackra/native-receipt-printer": patch
"@stackra/native-scale": patch
"@stackra/native-share": patch
"@stackra/native-spotlight": patch
"@stackra/stackra-mobile": patch
"@stackra/transport": patch
---

These members now ship expo 57.0.29, the last release below 57.0.30 (STA-1177): the native members as their `expo`
peer, and the mobile template line as its `expo` dependency. pnpm's trust policy refused expo 57.0.30 and 57.0.31
because their trust evidence changed, and the mobile catalog stays below 57.0.30 until that change is explained. An
app on expo 57.0.30 sees a peer warning from the native members until it moves to 57.0.29.
