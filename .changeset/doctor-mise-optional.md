---
"@stackra/cli": patch
---

`stackra doctor` warns, instead of failing, when mise is not installed: mise is optional for an app, as the create docs say, so `stackra dev` on a clean machine without mise no longer stops before it starts. A mise whose pinned tools are missing still fails the check.
