---
"@stackra/repo-checks": patch
---

Record the review of `identity.waitlist_entry.join@1` (STA-3546) in `REVIEWED_ANONYMOUS_SURFACES`: the anonymous
sign-up waitlist join runs only while `identity.signup.mode` is `waitlist`, answers the same receipt for a new, a
waiting and an admitted email, never logs or returns the email, and is limited to 5 calls a minute.
