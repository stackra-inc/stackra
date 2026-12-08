---
"@stackra/infra-observability": minor
---

The uptime monitors no longer depend on the Better Stack MCP tools (STA-3706). At Tanel's launch those tools failed to
load, and nothing else could create the monitors.

- `uptimeMonitorSpec(project, target)` is the one definition of a monitor, in the Better Stack Uptime API's own fields.
  The Pulumi program (`uptimeMonitors`) now builds from it, and so do the API fallback and an agent's MCP path. A
  monitor is the same whichever path made it.
- `./node` adds `applyUptimeMonitors({ token, specs, dryRun })`, which creates the missing monitors and updates the
  changed ones by name, never deletes, and writes nothing in a dry run. It also adds `listUptimeMonitors({ token })`,
  every monitor with its status, and `runUptimeCommand`.
- The new `stackra-uptime` binary runs `plan`, `list` and `apply [--dry-run]` from the root runway's
  `observability.uptime`. The token is `BETTERSTACK_UPTIME_API_TOKEN` from the vault, in the environment only. `list`
  exits 1 when a monitor is down. A refused call throws `UptimeApiError` with the method, path and status, never the
  token. The client follows the list's next page only on the Better Stack origin, so the token is never sent elsewhere.
- The README lists the fallback next to the Pulumi and MCP paths.
