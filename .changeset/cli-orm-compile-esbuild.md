---
"@stackra/cli": patch
---

`stackra runway workers:export` compiles MikroORM entity functions with the service's wrangler when it resolves one, and otherwise with the esbuild `@stackra/cli` depends on, so a service without wrangler in its devDependencies can export a Hyperdrive Worker.
