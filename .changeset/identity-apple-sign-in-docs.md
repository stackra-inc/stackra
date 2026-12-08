---
"@stackra/identity": patch
---

The README now spells out the Sign in with Apple token checks a server makes for the native sheet (a nonce per attempt,
Apple's keys, issuer, audience, expiry, the nonce's SHA-256, single use) and how it sits beside the browser route and
the native OAuth handoff (STA-3693). The mobile release runbook lists App Store guideline 4.8 with the Apple setup
steps (capability, Services ID, key, identity provider) and the store review sign-in in its first-release checklist.
