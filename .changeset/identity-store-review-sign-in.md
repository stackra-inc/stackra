---
"@stackra/identity": minor
---

Store review sign-in (STA-3694, lifted from Tanel's review path). `StoreReviewSignInService` lets one configured
review address (`StoreReviewSignInConfig.address`, key `identity.store_review_sign_in`) sign in with a fixed code from
the `IDENTITY_STORE_REVIEW_CODE` secret, so App Review and Google Play review can sign in to a code-only app with no
mail and no bot check. It ships off, fails closed while the code is missing or malformed (and logs
`identity_store_review_sign_in_code_not_ready`), compares the code in constant time, limits the review address to 5
checks a minute and 30 a day (`checksPerDay`, since the code never changes) across every network address, audits
every check (`identity.store_review_sign_in.check@1`), and answers every failure with the one `StoreReviewSignInRefusedError`. The address and the code never appear in an audit entry, a
log line or an error. The README section says how to set, rotate and turn it off.
