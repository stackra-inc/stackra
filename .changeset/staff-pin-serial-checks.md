---
"@stackra/identity": minor
---

Staff PIN attempts are counted one at a time, and a new PIN has six digits by default (ADR 0361, amendment of
2026-12-09; STA-3978, audit finding F7). `StaffPinService` runs one device's checks in turn (read, compare, count,
write), so parallel wrong guesses get no more tries than `IdentityConfig.pinMaxAttempts`. `pinMinLength` defaults to 6
(was 4); PINs already enrolled keep working. See the 0.38 upgrade note, "Staff PINs".
