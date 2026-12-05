---
"@stackra/ai": minor
---

`AssistantConfig` (ADR 0538 decision 31): the assistant's configuration as zod in `@stackra/ai/contracts`, with a
public half the client receives and a server half that never leaves the server. The kit's defaults are data
(`ASSISTANT_CONFIG_DEFAULTS`): off by default, ask mode only, guarded text, approvals by risk with 900-second tokens,
six blocks per answer, the controller disclosure on. `assistantConfigOf(product)` lays a product's configuration over
them and fails closed without an id, gateway, prompt or region. `effectiveConfig({ product, organisation, tenant,
person })` only narrows, path by path, by the rules in `ASSISTANT_CONFIG_NARROWING`, and forces on-device dictation and
no memory in a minors session.
