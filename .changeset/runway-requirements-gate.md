---
"@stackra/runway": minor
---

The mobile job (`runMobileJob`) now has a Requirements Center gate (ADR 0545 open question 3, STA-3735). A white-label
build under a scope's own store account (`owner: "scope"`) takes a new optional `requirements` on `MobileJobRequest`, a
`MobileRequirementsGate` (new `./node` types `MobileRequirementsGate` and `MobileMissingRequirement`) that answers which
required items of the scope are not done for a store. Before any checkout or write the job asks it for each own-account
store and, if any item is open, refuses once with `RunwayUnresolvedError`, listing each store's items as `title (id)` and
pointing the member at the console's Requirements Center (`/requirements`). With no gate the job refuses too (fail
closed), so a caller that publishes a scope's own branded app must pass `requirements`. A `buildOnly` run is gated too, so no
own-account binary is built while items are open; a build without a variant and a platform-owned account never ask
the gate. Runway does not depend on `@stackra/requirements`; it
provides the gate structurally.
