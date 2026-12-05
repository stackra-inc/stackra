---
"@stackra/blocks": minor
---

Products can add their own `answer.*` blocks to the server's validator through `registerAnswerProductBlocks` (an
explicit registry: a block of kind `answer`, never a catalogue key or a taken one), and `blocks.allowed` may name them.
`ExperienceAnswerValidatorDriver` now checks the wire's limits (8 deep, 32 top-level blocks, `too_many_blocks`), not
the page builder's, so a part the client would refuse is refused on the server first.
