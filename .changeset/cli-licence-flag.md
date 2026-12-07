---
"@stackra/cli": patch
---

`stackra create --licence` is the licence flag, written as Stackra writes the word everywhere else
(`STACKRA_LICENCE_TOKEN`, `skill-licences`, the docs). `--license` stays as its alias, so every call written with it
still runs; the two given with different values exit 2 before anything is written. The `--profile` option of
`db seed`, `seed-pack`, `testbed` and `eas-preflight` now says in `--help` which profile it means (a seed, AWS CLI or
EAS build profile; `create`'s already says starter profile), and the README has a table of the four meanings
(STA-3462).
