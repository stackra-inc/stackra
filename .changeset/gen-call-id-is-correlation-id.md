---
"@stackra/gen": minor
---

Generated routes run the action pipeline under the request's one correlation id (STA-3949). Every action and query adapter, Encore raw and typed and the Workers route table, now passes `callId` (the id `serveGuardedCall` hands it, or `correlationIdOf` in a typed call) to `ActionPipeline.execute`, so the pipeline no longer mints a random call id per request. The Encore `answerHttp` echoes the id in `x-request-id` on every served answer. Run `stackra gen` in each service.
