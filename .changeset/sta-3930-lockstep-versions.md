---
"@stackra/repo-checks": minor
"@stackra/requirements": patch
"@stackra/stackra-landing": patch
"@stackra/stackra-mobile": patch
---

`stackra validate --repository` keeps the release lockstep and the upgrade notes whole (STA-3930, ADR 0013 amendment
2026-12-09). The new `lockstep-versions` rule refuses a published member of a `.changeset/config.json` `fixed` group
whose version is not the group's, and names the version to set. The `release-notes` rule now also refuses an upgrade
index that does not link a note, links a missing one, or has no row for a released line. `stackra doc-standard` now
covers the shell lines (`templates/*`) as it covers every package. `@stackra/requirements`, `@stackra/stackra-landing`
and `@stackra/stackra-mobile` move from 0.35.0 to the group's 0.36.1, so they release with the rest; nothing in them
changes.
