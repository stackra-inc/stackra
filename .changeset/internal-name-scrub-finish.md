---
"@stackra/cli": patch
"@stackra/console": patch
"@stackra/contracts": patch
"@stackra/gen": patch
"@stackra/renderers": patch
"@stackra/repo-checks": patch
---

The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.

`@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
`stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
defaults (the `figentra` profile and all four regions).
