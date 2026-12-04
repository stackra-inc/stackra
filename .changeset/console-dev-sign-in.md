---
"@stackra/cli": minor
---

`stackra dev` plans a Stackra line's console with no flag (A50, ADR 0515 decision 4): `planDevSurface` takes the
`@stackra/stackra-console` the app installs (refusing one outside the surface's major, or none), to be served on
`127.0.0.1:3710` by the CLI itself. `devSignInCodes` issues the one-time codes the console opens with (decision 5):
single use, five minutes, exchanged for a dev token only from a loopback address, never issued under `--tunnel`;
`consoleSignInUrl` puts the code in the URL fragment the console line reads and strips. Serving the built line and the
bundle waits on Runway building a Stackra line's surface (see the A50 report).
