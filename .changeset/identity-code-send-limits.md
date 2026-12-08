---
"@stackra/identity": minor
---

Default server limits on emailed sign-in code sends (STA-3683, lifted from Tanel's production limits). The new
`CodeSendLimitsService` counts each send per address (3 in 10 minutes and 10 a day on the web), per network address
(20 in 10 minutes; an IPv6 caller counts by its `/64` prefix, since one machine holds the whole prefix) and against a
global brake (120 a minute) that refuses every send and logs `identity_code_send_brake` at error level once a minute
for the operations alert. The limits are taken in turn, per network first and the brake last, and a refused send
spends nothing wider, so one caller cannot trip the brake for every member. Native apps get tighter numbers (2 and
10), and a native app with no verified device proof while attestation is enforced gets the strict tier
(`CodeSendTier.NativeUnattested`: 1 and 5). Every refusal is the same `RateLimitedError` with the same
`Retry-After: 600` and no bucket numbers, so an answer never tells which limit was hit or whether an account exists.
Every number is a `CodeSendLimitsConfig` setting (key `identity.code_send_limits`) with these defaults; the counters
are token buckets in `@stackra/actions`' `RateLimitStore`, and a store outage lets the send through with an
`identity_code_send_limits_unavailable` error line.
