---
"@stackra/agents": patch
---

Drop the `zod` dependency: nothing in the package imports it since the spec gate and its config loader were retired
in this release, so installing `@stackra/agents` no longer pulls it in.
