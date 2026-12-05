---
"@stackra/contracts": minor
"@stackra/ai": patch
"@stackra/ai-gateways": patch
"@stackra/integrations": patch
---

A minor anywhere in a delegation chain wins (review L1 of the joined branches). `@stackra/contracts` adds
`judgedPeopleOf(actor)`, every user in the chain, and `judgedMinorStatus(actor, answerOf)`, identity's answers read
strictest first: `true` when any person is a known minor, an unknown age when the chain ends in a non-user or holds a
person of unknown age, and `false` only for known adults ending at one of them. `speechFactsOf`, `speechMinorOf` and
`termsFactsOf` read minors through it, so a child acting for an adult is judged as a minor.
