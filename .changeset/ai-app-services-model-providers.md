---
"@stackra/ai": minor
---

Add `AppServicesModelProvidersDriver`, the `app_services` `ModelProviders` driver (STA-3635), and `AiConfig`: an app
hosted on a platform (a member app on Workers for Platforms) calls models through the platform's app-services AI route
(`POST <appServicesUrl>/api/app-services/ai/generate`) with plain `fetch`, so it runs on workerd and holds no model
key or vendor SDK.

- The driver lists one provider, `app_services`; a route row `{ provider: "app_services", model: "fast" }` picks the
  platform's tier, and the platform picks the model (the platform's current Claude models, for example) and meters it.
- The model implements the AI SDK v4 specification: `streamText` streams the platform's UI message parts as they come,
  `generateText` reads them to the end, with token counts and the metered credits in `providerMetadata`.
- `AiConfig` (key `ai`, shipped schema `AiConfig$`, shape `AiOptions`) holds `appServicesUrl` (empty by default; the
  driver fails closed with `LoadSettingError`) and `appServicesTimeoutMs` (60 seconds, the wait for the answer to start).
- Text turns only: tools and file parts are refused with `UnsupportedFunctionalityError` before any call; failures are
  `APICallError` with the route's code and never the prompt.
