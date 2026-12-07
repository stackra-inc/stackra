---
"@stackra/actions": patch
"@stackra/gen": patch
---

`Action({ rateLimit })` takes a window as well as a per-minute rate (STA-3604):
`rateLimit: { max: 5, windowSeconds: 3600, by: "principal" }` allows five calls an hour for each caller. `max` is how
many calls the window holds, `windowSeconds` its length, and `by` is `"principal"` (the default) or `"tenant"`. The
per-minute shorthand `{ perMinute: n }` is unchanged and is the same bucket as `{ max: n, windowSeconds: 60 }`. The
store gets the window as the bucket's refill rate, so a refused call's `retryAfterMs` is right for long windows
(twelve minutes for an empty five-an-hour bucket, not a minute). `Action()` throws for a limit that mixes the two forms
or is not whole numbers from 1. `stackra gen` refuses it with the new code `rate_limit_invalid`, listed in the
error-code reference.
