---
"@stackra/cli": patch
---

Behaviour fixes from the 0.34.0 CLI test matrix (STA-3462):

- `stackra new package|service|seed-pack --dry-run` now writes nothing and prints the files the run would write (with
  `--over`, the same diffs as a real run). Only the template and feature kinds honoured the flag before.
- `stackra new --port` takes a TCP port from 1 to 65535; anything else is a usage error (exit 2) instead of `NaN` in the
  app's template.
- `stackra test --tier int` at a workspace root runs `test:int` in every member through turbo, as `stackra test:int`
  does, instead of being refused.
- `stackra create --profile` declares its choices (minimal, internal, full), so a typo exits 2 before the starter is
  fetched.
- `stackra contract --today` must be a real calendar day: `2026-13-40` is a usage error.
- `stackra seed-pack <product>` shows the product as a required argument, as the command always required it.
- The retired `stackra spec gate` and `stackra spec trace` still exit 0 for this one release (the owner's ruling), but
  the notice now says the green result is deliberate and is not a passed check, and inside GitHub Actions they also
  print a warning annotation, so an old CI call is visible on the run's summary.
- `--approved` on `stackra deploy` and `stackra promote` is described as ignored: the job's GitHub OIDC token proves an
  environment's approval (ADR 0468). The README no longer tells readers to pass it.
