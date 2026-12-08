---
"@stackra/requirements": minor
"@stackra/repo-checks": patch
---

Add `@stackra/requirements`, the Requirements Center (STA-3735, ADR 0545 owner answer 3). The requirement catalogue is data: a base store pack in English and Arabic, market overlays, and dashboard settings. The package tracks each scope's progress per requirement (not started, in progress, waiting on store, done) with an append-only audit trail. It adds the start, attest, mark-waiting, complete, check and contact-support actions, the checklist, history and staff stuck-queue queries, and automatic checks behind store connection and listing ports that fail closed. It also adds a support-desk port, the Notify reminder event with its daily job, and the publishing gate `requirementsGateOf` for runway's mobile job. `@stackra/repo-checks` lets its catalogue packs stay `.json`, because they are JSON-module imports.
