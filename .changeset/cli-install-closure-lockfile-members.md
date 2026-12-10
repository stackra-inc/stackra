---
"@stackra/cli": patch
---

The CLI install guard reads only the `package.json` of each lockfile importer under `packages/` (STA-4029). Walking the tree also read manifests that are not members, and one that was not JSON broke the guard in CI.
