---
"@stackra/cli": patch
---

Add `stackra new ui-package <name>` (STA-3669): one command makes a product UI package whose `./console`, `./landing`
and `./native` entries the Stackra shell lines load from the root runway's `packages` lists. Each entry is a default
`register(registry)` export with a working example part (a console page and its navigation link, a home page section
and its header link, a phone screen titled in every language), drawn with free `@stackra/ui` components, its words in
English and Arabic, and a test. `--entries` picks some (`--entries console,native`), all three by default, and
`--category` defaults to `experience`. The package exports one `./<entry>` per entry, each naming its file, authors its
`tsdown.config.ts` and `vitest.config.ts`, and adds `react-router` (console) and `react-native` (native) as peers. The
scaffold gains the `{{CAMEL}}` and `{{CONSTANT}}` tokens.
