---
"@stackra/ai": patch
---

Agent runs now meter the tokens they spent on every exit, not only when they settle: a run that fails mid-loop (a provider error, a tool error, a timeout or an abort) still writes its `ai.tokens` usage for the steps that finished, and a run is metered exactly once. A failed meter write is logged (`ai.meter_failed`, through a new optional `Logger` constructor parameter of `AgentRuntime`) and never hides the run's own error. A run a model provider ends is now stored with a typed `ModelRefusal` code (`provider_unavailable` for no answer, a timeout, 408, 409, 429 or 5xx; `provider_refused` for another 4xx) instead of `error`.
