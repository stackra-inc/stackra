---
"@stackra/gen": patch
---

`stackra explain probe_path_taken` gives the same fix as the error-code reference: move the route, or declare a `Driver(HealthIndicator)` to add a readiness check that `/readyz` runs (STA-2705).
