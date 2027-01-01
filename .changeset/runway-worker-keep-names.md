---
"@stackra/runway": patch
---

Generated Workers build and deploy configs set `keep_names: true`, so minified AOT MikroORM bundles keep entity class names and do not throw `EvalError` on `new Function`.
