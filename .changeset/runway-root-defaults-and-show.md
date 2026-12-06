---
"@stackra/runway": minor
---

BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading. A root
`runway.yaml` that still holds it, empty or filled, is refused with one issue, code `runway_engine_block_removed`
(exported as `ENGINE_BLOCK_REMOVED` so the CLI's checks report the same code). The published root schema no longer
lists the block. Stackra runs the engine itself and needs no app key.

Runway's root defaults are one table, `RUNWAY_DEFAULTS` (plan A42): every key carries a level (`RunwayKeyLevel`:
must or recommended) and, where Runway has one, a default value. The loaders apply it under the file: a root that
names no environment gets dev, preview, staging and production; a root that names some gets exactly those. The
one-line `hosting:` preset (`HostingPreset`, `compose` when absent) gives each deployed environment without a
`destinations` block its services destination. Self-hosting is the default and the only preset. A root that writes every default out resolves exactly
like one that writes `environments: {}`, and a full-form file keeps every value it sets.

- `stackra runway show [--resolved] [--member <name>] [--diff] [--json]` prints a runway file with each value's
  source (built-in, preset, root or member). `--diff` lists the keys written with the default value and the
  must-have and recommended keys still without one. Read-only, no network, secret names only.
- The published `schema/root.json` carries `hosting` and the defaults table as `default`s, and every description
  starts with "Must have:", "Recommended:" or "Optional:"; a test holds the table and the schema together.
- `runway validate` warns, instead of refusing, about the planned `compose` destination, and asks no region of a
  self-hosted environment. A deploy to `compose` is still refused until its driver ships.
- New exports: `RUNWAY_DEFAULTS`, `RunwayKeyLevel`, `compareWithDefaults`, `HostingPreset`, `RunwayValueSource`,
  `resolveRootRunway`, `resolveMemberRunway`, `renderResolvedRunway`, `PLANNED_DESTINATIONS`,
  `plannedDestinations`, `ENGINE_BLOCK_REMOVED` and the types `DefaultsDiff`, `RunwayDefault`, `ResolvedEntry`,
  `ResolvedRunway`.

Upgrade entry: `runway-engine-block-removed`
