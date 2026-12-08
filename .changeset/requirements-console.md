---
"@stackra/requirements": minor
---

Add the `./console` entry of `@stackra/requirements` (STA-3735). A product lists the package in its root runway's `surfaces.console.packages`, and the console shows the Requirements Center at `/requirements` with its navigation link in the page's language. The page loads the member's checklists and renders `@stackra/ui`'s `RequirementsCenter`. It wires start, attest, mark waiting, complete, run check and contact support to the module's endpoints with the session's bearer token, and reloads after every change.
