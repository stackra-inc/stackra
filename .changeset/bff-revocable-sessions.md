---
"@stackra/identity": minor
---

BFF sessions are revocable and the cookie key rotates (ADR 0241, amendment of 2026-12-09; STA-3978, audit findings F2
and F6). `BffService.sessionOf` refuses a cookie whose provider session has ended, asked through the new
`IdpAdmin.sessionActive(sessionId)` (ZITADEL: the v2 session read) at most every `BffConfig.sessionCheckSeconds`
(default 60) per process, and one whose sealed claims are older than `BffConfig.claimsMinutes` (default 60), so
permissions are re-read by a new sign-in. A provider outage throws instead of passing. `BffConfig.sessionMinutes` takes
at most 1440 (was 43 200). The sealing key is HKDF-SHA-256 of `IDENTITY_BFF_COOKIE_KEY`, and a cookie sealed under the
new `IDENTITY_BFF_COOKIE_KEY_PREVIOUS` still opens during a rotation. Every BFF session ends once at the upgrade. See the
0.38 upgrade note, change 2 (added by the STA-3978 step-up pull request).
