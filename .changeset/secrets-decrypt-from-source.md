---
"@stackra/runway": patch
---

The shared `secrets-decrypt` action no longer needs the Stackra registry: it runs runway's own `decryptScope` and
`exportToGithubEnv` from the source at the action's ref (`decrypt-from-source.mjs`, Node's built-in type stripping, no
install), so CI and deploys decrypt their secrets while the registry is down. The published `@stackra/runway` is the
fallback when that source cannot load, and the path a caller takes with an explicit `runway-version` or
`runway-source: registry`. The decrypt functions' file contracts now say they stay loadable without an install
(builtins and runway's own files only); a test runs the action's step with the registry blocked (STA-2954).
