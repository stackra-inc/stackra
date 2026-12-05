---
"@stackra/cli": minor
"@stackra/gen": minor
---

`stackra dev` no longer opens the service runtime's dashboard in a browser and no longer names the runtime's vendor
in its own text (plan item A48). A service's dev run starts the runtime with `--browser=never` and, when the dev facts
(`.stackra/dev/ports.json`) give a gateway port, with `--port=<port>`, so a lane above 0 serves on its shifted port.
The runtime's start banner, its dashboard and MCP address lines and its "new release" notice are taken out of the
output and `stackra dev: the API is running at <url>` is printed instead; every other line passes as written.
`stackra dev --verbose` (or `STACKRA_VERBOSE=1`; a root run hands it to its members through turbo) shows the raw
output. The refusal before gen ran, the "cannot start" message, the doctor rows (`service runtime CLI`, formerly
`encore CLI`; the `mise tools` row lists the runtime's mise key as `service runtime`) and gen's `wrote` lines (the
runtime's generated files are one count line) use neutral names.

Gen's refusal `encore_app_stray` is renamed `service_app_stray`, and its text and the `cron_job_collision` message no
longer name the runtime's vendor. Compatibility: a script that matches the printed code must match the new name;
nothing in core matched the old one. The `encore.app` file and the generated folder keep their names. (The other
refusal, `encore_app_missing`, is removed with the runway's engine block: see `runway-engine-block-removed`.)
