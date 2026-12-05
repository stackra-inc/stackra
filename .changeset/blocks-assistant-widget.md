---
"@stackra/blocks": minor
---

The new `@stackra/blocks` package for cross-module blocks (ADR 0538 decision 32, amending ADR 0504 decision 1). Its
React-free `./answer` entry holds answer catalogue v1 as 19 `Block` classes of kind `answer` (category `assistant`),
each joined to its props schema in `@stackra/ai/contracts`, `answerBlocks(allowed?)` and
`ExperienceAnswerValidatorDriver`, the `AnswerValidator` binding over `validateDocument` that the assistant server checks
every `data-blocks` part through. Its web `./assistant` entry holds the assistant widget on the `@stackra/ai` hooks:
`AssistantWidget` with `AssistantLauncher`, `AssistantPanel`, `AssistantThread`, `AssistantComposer` and
`AssistantStatus`, configured by the product's public configuration, with the widget's words in seven languages.
