---
"@stackra/cli": patch
---

Fixes the unit tests on main found (STA-2705). `stackra test --coverage` and `stackra new action <name> --collection` reach their bodies: the commands did not declare the options, so the console refused them first. `stackra gen --json` reports every file a member wrote over the manifest pass and every round, not only the last round's, and counts the service runtime's files the same way. A tenant-owned model added to a service that runs `@stackra/tenancy` also declares `@stackra/scope` and `@stackra/entitlements`, which gen wires, so the next `stackra gen --strict` passes. The new-service scaffold pins `@vitest/coverage-v8` at 5.0.5, beside `vitest`. The service-only refusal of the engine-prepare command names the folder to run it from, not the hidden command.
