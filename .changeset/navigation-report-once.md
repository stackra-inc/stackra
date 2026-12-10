---
"@stackra/navigation": patch
---

The root error boundary and the native screen loader now report an unexpected error once (STA-3953): the boundary through the reporter the app's boot installed (`reportUnhandled`), the loader through the container's `ErrorReporter`. A route answer and a refusal are never reported, and an error a route adapter or the React root already reported is not reported again.
