# @stackra/requirements

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/testing@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/outbox@0.39.0
  - @stackra/queue@0.39.0
  - @stackra/scheduler@0.39.0
  - @stackra/iam@0.39.0
  - @stackra/tenancy@0.39.0
  - @stackra/settings@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/scheduler@0.38.0
  - @stackra/iam@0.38.0
  - @stackra/tenancy@0.38.0
  - @stackra/settings@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/outbox@0.38.0
  - @stackra/queue@0.38.0
  - @stackra/testing@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/testing@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/outbox@0.37.1
  - @stackra/queue@0.37.1
  - @stackra/scheduler@0.37.1
  - @stackra/iam@0.37.1
  - @stackra/tenancy@0.37.1
  - @stackra/settings@0.37.1

## 0.37.0

### Minor Changes

- cbc58a2: Add `@stackra/requirements`, the Requirements Center (STA-3735, ADR 0545 owner answer 3). The requirement catalogue is data: a base store pack in English and Arabic, market overlays, and dashboard settings. The package tracks each scope's progress per requirement (not started, in progress, waiting on store, done) with an append-only audit trail. It adds the start, attest, mark-waiting, complete, check and contact-support actions, the checklist, history and staff stuck-queue queries, and automatic checks behind store connection and listing ports that fail closed. It also adds a support-desk port, the Notify reminder event with its daily job, and the publishing gate `requirementsGateOf` for runway's mobile job. `@stackra/repo-checks` lets its catalogue packs stay `.json`, because they are JSON-module imports.
- 9907ff4: Add the `./console` entry of `@stackra/requirements` (STA-3735). A product lists the package in its root runway's `surfaces.console.packages`, and the console shows the Requirements Center at `/requirements` with its navigation link in the page's language. The page loads the member's checklists and renders `@stackra/ui`'s `RequirementsCenter`. It wires start, attest, mark waiting, complete, run check and contact support to the module's endpoints with the session's bearer token, and reloads after every change.

### Patch Changes

- 10ae354: The `MissingRequirement` type's doc comment now names runway's renamed `MobileMissingRequirement` as the matching
  shape (STA-3735). Comment only: no runtime or type change.
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [fb4972d]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [d855108]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [ff37f93]
- Updated dependencies [57cf299]
- Updated dependencies [ef7a475]
- Updated dependencies [d27fa09]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [33a32a6]
- Updated dependencies [f135059]
- Updated dependencies [d80908e]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/ui@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/iam@0.37.0
  - @stackra/settings@0.37.0
  - @stackra/tenancy@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/outbox@0.37.0
  - @stackra/testing@0.37.0
  - @stackra/queue@0.37.0
  - @stackra/scheduler@0.37.0
  - @stackra/events@0.37.0
  - @stackra/model@0.37.0
  - @stackra/errors@0.37.0
