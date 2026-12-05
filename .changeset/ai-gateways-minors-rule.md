---
"@stackra/ai-gateways": minor
---

`termsFactsOf` follows the one minors rule (`treatedAsMinor` from `@stackra/contracts`), shared with the assistant's
dictation rules and the speech service (ADR 0538, amendment of 2026-12-05 for the joined branches). Behaviour change:
in the strict minors mode every person is handled as a minor, a known adult too, and an unknown age is a minor whenever
`unknownAgeIsMinor` is set, in the off mode too; before, only a known minor or an unknown age in the strict mode was.
Identity (`isMinor`) is asked only about a user; a chain that ends in an agent or a job is an unknown age.
