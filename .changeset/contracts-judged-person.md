---
"@stackra/contracts": minor
"@stackra/ai": minor
"@stackra/ai-gateways": minor
"@stackra/integrations": minor
---

One person judged by every minors check (ADR 0538, amendment of 2026-12-05 for the joined branches). The new
`judgedPersonOf(actor)` in `@stackra/contracts` returns the human at the origin of the delegation chain (`onBehalfOf`
walked to the end), or no person when the chain ends in a non-user. `SpeechService`'s facts, the assistant server's
`speechMinorOf` and the gateways' `termsFactsOf` use it and ask identity only about that person; no person is an unknown
age. Behaviour change for speech: an agent acting through another agent for a child is now judged as the child, where
before only the first link was read and the age was unknown.
