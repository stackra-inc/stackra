---
"@stackra/ai-voice": minor
---

New package `@stackra/ai-voice` (STA-3330, ADR 0538 decisions 5, 26 and 27) with the Arabic speech bake-off harness:
`runBakeoff` scores each `Speech` driver on the fixed `BAKEOFF_SAMPLES` (two synthetic clips each of Gulf, Egyptian,
Levantine, Modern Standard Arabic and mixed speech) by word error rate after Arabic folding (`foldTranscript`, on
`@stackra/i18n`'s `normalizeArabic`) and by latency; `summarizeBakeoff` pools the numbers and names the pick;
`renderBakeoffReport` writes the Markdown report with no sentence, transcript or audio in it; and
`scripts/bakeoff.ts` is the owner's run, which refuses clips or a report inside a git repository and a clip with no
provenance. Nothing in the package calls a provider: the tests use fakes.
