---
"@stackra/cli": patch
---

Without mise, `stackra dev`'s machine check (and `stackra doctor`) now checks the Node and pnpm on `PATH` instead
(STA-3777). It reads `node --version` and `pnpm --version` and compares them with the root `package.json`:
`engines.node`, and `engines.pnpm` or else the major version `packageManager` pins. A missing mise still only warns
(STA-3765); when both tools meet the app's versions the `mise installed` warning says so, with what mise adds (every
tool at the version `mise.toml` pins) and how to install it, and dev prints its warnings before it starts. When Node
or pnpm is missing or too old, dev stops, and the new `Node.js version` or `pnpm version` row names the version that
is needed. With mise installed the checks are unchanged. The prerequisites in the create and troubleshooting docs and the `create-stackra` README now agree: Node 24,
pnpm 12, git and Docker, with mise optional.
