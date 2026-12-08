---
"@stackra/database": patch
---

The Postgres `RateLimitStore` driver keeps refilling a slow bucket that is asked often (STA-3604). It stores tokens in
whole thousandths and dropped the rest of a thousandth on every take, so a bucket asked more often than it earns a
thousandth never refilled: five an hour earns one every 720 ms, so a client retrying every half second stayed refused
for good, and one a day earns one every 86 seconds. The driver now keeps that remainder as time (`refilled_at` moves
back by the time it took to earn it), so it refills like the memory and Valkey drivers, and never hands out more than
the bucket earned.
