---
"@stackra/contracts": minor
"@stackra/validation": minor
"@stackra/config": minor
"@stackra/logger": minor
"@stackra/database": minor
"@stackra/console": minor
"@stackra/analytics": minor
"@stackra/gen": minor
"@stackra/tenancy": patch
"@stackra/consent": patch
"@stackra/achievements": patch
---

Redaction you cannot bypass (STA-3957, ADR 0147 amendment of 9 Dec 2026).

- **gen:** the new rule `field_unclassified` refuses a model field whose name looks personal or secret (`email`, `phoneNumber`, `token`, `tokenHash`, `secret`, `apiKey`, `wrapped`, ...) when it has no `@Classified` class and no `@Unclassified("reason")`. It is staged: a warning for a product until the next minor, a refusal under `STACKRA_GEN_STRICT=1`.
- **validation:** `@Unclassified("reason")`, the explicit opt-out of that rule for a one-way hash, a public code or a ciphertext; an empty reason throws.
- **contracts:** `Secret`, a value that prints `[redacted]` in `toString`, `toJSON`, template literals and `util.inspect`, with `reveal()` as the one way to the value; `boundMetricAttributes` and `METRIC_ATTRIBUTE_LIMITS`, the label bounds every `Metrics` driver applies.
- **config:** `SecretStore.secret(name)` answers a `Secret`; `get(name)` is unchanged.
- **logger:** `redact` masks a `Secret` anywhere and a `tokenHash` field; `SECRET_PATTERNS` adds Telegram bot tokens (also inside a Bot API URL) and Slack app-level and refresh tokens. `OtlpMetricsDriver` drops id, personal and per-request attributes and identifier values (`droppedAttributes`), and past 1000 attribute sets per metric records into the `otel.metric.overflow` set (`overflowed`). A metric labelled by an id loses that label.
- **database:** MikroORM's output goes through the `Logger` you pass as `logger` (`database.query` with the statement's shape only, `database.orm_message`), never the console; without a `logger`, `debug` prints nothing.
- **console:** a child's output is redacted line by line, so a secret split across two chunks is masked; the problem title, its text fields and the `--verbose` error chain are redacted too.
- **analytics:** a delivery's `properties` must be scalars or short scalar lists named like schema fields (no nested object, no `$`-prefixed name); `AnalyticsClient.dropped` counts the deliveries lost to a full queue or buffer or spent with nowhere to go.
- **tenancy, consent, achievements:** the token and proof fields are classified (`pseudonymous`) or opted out with their reasons.
