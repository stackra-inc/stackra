# @stackra/ai-voice

Stackra assistant voice: the Arabic speech bake-off harness that scores Speech drivers by word error rate and latency on a fixed set of dialect samples, and cloud speech drivers for the Speech port of @stackra/integrations (ElevenLabs and Workers AI), metered, keeping no audio, honouring the server's terms facts.

**Tier:** `tier:lib` (`packages/application/ai-voice`). Laid out in the programming model v3 (ADR 0294, 0295).

## Entry points

| Import                        | Holds                                                                                | Exports today                           |
| ----------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| `@stackra/ai-voice`           | `src/config/`: the config classes a host subclasses; `src/core/`: isomorphic code     | the bake-off harness, the speech drivers |
| `@stackra/ai-voice/node`      | `src/node/`: the module groups (and a root module, if it ever needs one)              | not yet: exported with its first file   |
| `@stackra/ai-voice/contracts` | `src/contracts/`: the leaf (`ports/`, `enums/`, `types/`)                            | not yet: exported with its first file   |
| `@stackra/ai-voice/testing`   | `src/testing/`: `fakes/` and `matchers/`                                             | not yet: exported with its first file   |
| `@stackra/ai-voice/assets/*`  | `assets/`: static files (`public/`, `lang/`, …) at the package root (ADR 0234)       | the folder                              |

`./react` and `./native` (renderers in `react/<name>/` and `native/<name>/`) are added with `--entries react,native`
when the package is created, or by hand with their first file. `exports` point at source through the
`@stackra/source` condition; `tsdown` builds `dist/` for publishing (ADR 0025).

**Entry barrels are generated, never authored** (ADR 0294 decision 15): `stackra gen` writes them into
`.stackra/entry/`. The build reads `exports` and `tsdown.config.ts`, which name each entry's public file, added with
that file. A new package has no root module: a member with none is one module keyed by its folder (ADR 0305 rule 15).

## The Arabic speech bake-off

The owner chooses the default cloud speech provider for adults from our own numbers (ADR 0538 decision 5). The
harness scores each `Speech` driver on a fixed set of ten clips, two each of Gulf, Egyptian, Levantine, Modern
Standard Arabic and mixed speech (`BAKEOFF_SAMPLES`): word error rate after Arabic folding, and the median latency
to the first result and to the end.

```sh
node scripts/bakeoff.ts --audio ~/bakeoff-clips --drivers ~/bakeoff/drivers.ts --out ~/bakeoff/report.md
```

- The clips are synthetic (text to speech of the references) and live outside every repository; the script refuses
  an audio folder or a report path inside one. A clip of a person's voice needs the `consented` source with its
  consent record, and a licensed clip its licence, or the run does not start.
- `--drivers` names a module that exports `drivers`, the real drivers built with the owner's own credentials. The
  tests use fakes only; nothing in the package calls a provider.
- The report (`renderBakeoffReport`) holds counts, rates and timings, never a sentence, a transcript or audio.

## Cloud speech drivers

`ElevenLabsSpeechConnection` (Scribe to recognise, Flash to speak) and `WorkersAiSpeechConnection` (Whisper to
recognise; no Arabic voice, so `speak` is refused) are `Speech` connections for `@stackra/integrations`
(ADR 0376). They run on the server only, through `SpeechService`, which picks the connection for the data region and
meters `speech.seconds` on `VoiceMeter`; the customer's credits pay where the customer owns the connection.

- No audio is kept: every kit driver has `retainsAudio: false`, ElevenLabs is always called in zero-retention mode
  (`enable_logging=false`) and, for an EU connection, on its EU residency host; a clip is held in memory for its
  request only, and nothing is logged.
- Bind the server's facts with `withVoiceTerms(connection, () => facts)`: a minor never reaches a cloud provider, a
  call that needs zero retention never reaches a provider without it, and a call stays in its region. The facts come
  from the server (identity, the scope's retention rule, the residency region), never from the caller.
- `VOICE_PROVIDER_TERMS` is the kit's reading of each provider's terms, as data: confirm it against your own contract
  (ElevenLabs' zero retention needs an eligible plan) and edit it.
- The default provider for adults is chosen from the bake-off's numbers (ADR 0538 decision 5).

## Structure

```text
stackra.config.ts          the member definition: static data (ADR 0295)
assets/                    static files: public/, lang/ (templates/, stubs/, data/ with their first file)
src/
├── config/                the deploy-time configuration classes, with their first file
├── contracts/             the leaf: ports/, enums/, types/
├── core/                  isomorphic code: services, drivers, errors, functions, schemas, blocks
├── node/                  the module groups (models/, actions/, queries/, …), with their first file
└── testing/               fakes/ and matchers/ for consumers' tests
```

The module groups, and the one home of every kind suffix, are on the docs page `standards/structure` (`pnpm docs`),
generated by `stackra structure`. A group folder appears with its first file. `stackra gen` writes `stackra.manifest.json` here on its first run,
and the test config: `vitest.config.ts` at the root is gen's shim, ignored by git.

## Tasks

| Task            | Command                                                 |
| --------------- | ------------------------------------------------------- |
| `build`         | `tsdown`; with no entry yet, one line says what to add  |
| `typecheck`     | `tsc --noEmit`                                          |
| `lint`          | `oxlint .`                                              |
| `test`          | `vitest run`; passes with no tests until the first file |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70)         |
| `format`        | `oxfmt --write .`                                       |
| `format:check`  | `oxfmt --check .`                                       |
| `clean`         | `rm -rf dist coverage .turbo`                           |

Run one with `pnpm turbo run <task> --filter=@stackra/ai-voice`.
