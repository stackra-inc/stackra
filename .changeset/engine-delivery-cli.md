---
"@stackra/cli": minor
---

Stackra brings its own engine. `stackra dev` in a service and the new `stackra engine fetch` download the vendor's
official engine release for the one pinned version (`ENGINE_VERSION`, exactly 1.58.10) into a per-user cache
(`~/.cache/stackra/engine/<version>/`, `$XDG_CACHE_HOME/stackra/engine/<version>/` or
`$STACKRA_ENGINE_CACHE/<version>/`), check its SHA-256 against a table pinned in the CLI source, unpack it from the
same file handle, check its version, and run only that copy, never an engine on `PATH`, with telemetry off. The
delivery is atomic (download, verify, unpack, rename, record last), resumes a download that stopped or stalled, stops
one that grows past any engine's size, downloads once when two runs start together, refuses a bad checksum naming both
hashes, and says what to do when the cache is empty and there is no network. The cache folders must belong to the user
and not be writable by others, and the unpacked binary is checked against its recorded hash before its first use in a
run. `STACKRA_ENGINE_HOST` names an https mirror; `STACKRA_ENGINE_BINARY` runs a developer's own binary, with a warning
on every run and only at the pinned version. A created app may name the version in its root package.json as
`stackra.engine`; `stackra.encore` is still read for this release and is deprecated, and both keys set to different
versions are refused. A different version there, in the default catalog or in a service's own `encore.dev` is refused,
naming both. `stackra doctor` no longer asks for the engine on `PATH` or in `mise.toml`: it reports the delivered
engine, the app's pin, other engines on the machine (information only) and the program holding the engine daemon's
port.
