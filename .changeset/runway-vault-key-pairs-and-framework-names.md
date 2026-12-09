---
"@stackra/runway": minor
"@stackra/cli": patch
---

`runway secrets ensure` makes every value a Figentra product needs for staging without an owner step (STA-4008):

- `generate: ed25519-key-pair` makes the events relay's Ed25519 key (PKCS#8, base64url) and stores its public half
  beside it as `<NAME>_PUBLIC_KEY`, printing it with the `events.keys` id to publish it under.
- `generate: public-id` with `prefix` mints a `<prefix>_` id in `mintPublicId`'s form.
- `FRAMEWORK_SECRETS` lists the names Stackra packages read (`STACKRA_EVENTS_SIGNING_KEY`, `ACCESS_LOG_EXPORT_TOKEN`,
  `STACKRA_ACCESS_LOG_SINK`, `STACKRA_COMMAND_AUDIT_SCOPE`, `STACKRA_MARKET_PACKS_SOURCE`, `ZITADEL_CLAIMS_SIGNING_KEY`).
  A bound name the `vault` section does not declare is declared in its reader's format; a contradicting declaration is
  refused.
- An entry may name its vault `name` and another `project`, and print its SHA-256 (`digest: sha256`), never the
  value; `runtimeFolders: false` and `deploy: false` provision a CI project. Core's runway makes the turbo cache's
  token and key pairs this way (STA-3969).
- `--rotate <names>` makes declared secrets anew (`VaultProvisioner.replaceSecret`), refused for copied, make-once and
  store-bound names.

Breaking for code that calls it: `generateSecret` answers `Promise<GeneratedSecret>`, and a custom `VaultProvisioner`
driver implements `replaceSecret`. See the 0.38 upgrade note.
