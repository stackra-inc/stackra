---
"@stackra/app": patch
---

The Worker `createApp` of `@stackra/app/worker` now loads React Router (an optional peer) at the first request instead of at module load, and makes its request handler once per isolate. Every Workers service's generated entry imports `createWorkerService` from the same subpath and declares no React Router, so wrangler's bundler refused it: `stackra dev` and the Workers bundle of a new `stackra create --target workers` app stopped at `Could not resolve "react-router"` (STA-3765). A web app that calls `createApp` has React Router installed and bundles it as before.
