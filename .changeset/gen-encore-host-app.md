---
"@stackra/gen": minor
---

A service inside an existing Encore app (an `encore.app` in a folder between the member and the repository root, such
as `services/encore.app`) is now that app's service: gen writes no member `encore.app` and needs no
`providers.encore.app`, writes every Stackra member's `#` imports into a block of the app's tsconfig `paths` (Encore's
parser reads only those), and treats `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` as committed, so
`stackra gen --check` fails on a missing, changed or leftover file and on a drifted block. New findings:
`encore_host_tsconfig`, `encore_app_nested`, `encore_host_dependency_missing` (the app's package.json must declare the
member's runtime dependencies, which Node resolves from the app folder) and the warning `encore_output_ignored`
(STA-2932).
