---
"@stackra/infra-mobile": patch
"@stackra/ui": patch
---

Invite-first store accounts for member apps (STA-3666), the half after the key upload of #1616.
`@stackra/infra-mobile` adds the invite records and their moves: `storeInviteOf` starts a Google Play service-account
invite (`playServiceAccountEmail` builds the product's publishing account's e-mail) or an App Store Connect App Manager
invite; `markStoreInviteSent`, `recordAppStoreKey` (the platform's individual key, by key id and vault name only),
`checkStoreInvite` (the `check()`: every app reachable through the `StoreAccessProbe` port, and none held by another
scope through `StoreAppClaims`) and `revokeStoreInvite` move it between `not_connected`, `invited`, `verified` and
`revoked` (`StoreAccountStatus`); `storeInviteSteps` lists the member and platform steps (`StoreInviteStep`) with the
e-mail to copy and the next step. Another scope's invite is refused (`StoreInviteRefusedError`). `@stackra/ui` adds
`StoreAccountConnection` on web and native: the state per store, the next step, the numbered steps with copy buttons,
the apps covered, who added it and when, and the Start, "I've sent the invite", Check and Disconnect actions, in all
seven languages and right to left in Arabic.
