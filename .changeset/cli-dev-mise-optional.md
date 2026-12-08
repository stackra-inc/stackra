---
"@stackra/cli": patch
---

`stackra dev` no longer refuses to start when mise is not installed (STA-3777). Without mise, its machine check (and
`stackra doctor`) reads the Node and pnpm on `PATH` (`node --version`, `pnpm --version`) and checks them against the
root `package.json`: `engines.node`, and `engines.pnpm` or else the major version `packageManager` pins. When both meet
it, the `mise installed` row is a warning that says what mise adds (every tool at the version `mise.toml` pins) and how
to install it, and dev prints it and starts. When Node or pnpm is missing or too old, dev still stops, and the new
`Node.js version` or `pnpm version` row names the version that is needed. With mise installed the checks are
unchanged. The prerequisites in the create and troubleshooting docs and the `create-stackra` README now agree: Node 24,
pnpm 12, git and Docker, with mise optional.
