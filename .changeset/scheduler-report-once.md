---
"@stackra/scheduler": patch
---

`dispatchScheduled` reports each failed step once, with its own error, and throws it marked as reported, so the Workers runtime no longer reports a failed cron step a second time (STA-3953).
