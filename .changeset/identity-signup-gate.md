---
"@stackra/identity": minor
---

Add a sign-up gate with a waitlist and invitations (STA-3546). The new `identity.signup.mode` setting (`open`,
`waitlist` or `invite_only`, `open` by default) is editable in the dashboard per platform and per tenant, sent to
clients and lockable. `./node` adds the `WaitlistEntry` model (table `identity.waitlist_entries`, migration
`identity.0002`, owned by the tenant or the platform), `WaitlistService`, `SignupGateService` (`check(email)` refuses
with `SignupClosedError` while sign-up is gated and the email holds no admitted entry or host invitation), the anonymous
`identity.waitlist_entry.join@1`, the admin `identity.waitlist_entry.admit@1` and `identity.waitlist_entry.invite@1`
actions with their permissions, and `WaitlistEntryResource`, the admin waitlist page. `.` adds `SignupClosedError`,
`WaitlistClosedError` and the `identity.waitlist_entry.admitted.v1` event; `./contracts` adds `SignupMode` and
`WaitlistStatus`. A host applies the new migration and calls the gate on its account-creation path.
