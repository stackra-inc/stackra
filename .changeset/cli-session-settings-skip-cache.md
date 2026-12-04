---
"@stackra/cli": patch
---

The session-setting check of `stackra validate --repository` no longer enters `.cache` folders: they hold generated
output, and reading gen's golden cache while gen's tests rewrote it failed the check at random under parallel runs.
