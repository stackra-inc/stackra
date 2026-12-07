---
"@stackra/cli": patch
---

`stackra new seed-pack` now writes profile READMEs that already pass the app's own `oxfmt --check .`
(STA-2869). The demo README's first paragraph ran past 100 columns, and the paragraph naming the pack
check was wrapped by hand, so the starter's `proseWrap: "always"` reflowed both; they are now filled the
way the formatter fills them, whatever the product name. The feature kinds (`module`, `model`,
`migration`, `action`, `query`) now keep package.json dependencies in code-point order, as pnpm writes
them and oxfmt's package.json sort keeps them, instead of `localeCompare` order, which differed on case
and punctuation; the catalogs `stackra new` writes or extends in `pnpm-workspace.yaml` follow the same
order. A seed pack written before this release differs from the template under `stackra new --over`;
run `pnpm format` once to clear it.
