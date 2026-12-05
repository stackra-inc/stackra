---
"@stackra/ai": minor
---

`PostgresDecisionStoreDriver` (`@stackra/ai/node`), the shared `DecisionStore` for several server instances: each
decision binding lives beside its approval in `ai.run_approvals` (migration 0007 adds `binding`, `thread_id`,
`expires_at` and `claimed_at`, with no preview text), and a token is claimed once across instances by one conditional
`update … where claimed_at is null`. The decision service now reads the approval lifetime from the asker's effective
configuration and the accepted press sources from the presser's, through `configFor`.
