---
"@stackra/runway": patch
"@stackra/cli": patch
---

`app:mobile` members are built by `stackra build --product` and shipped through Runway's store workflow (STA-3665). A
root runway mobile entry may name `member: apps/<name>` instead of a `template` line (exactly one of the two; a member
entry lists no `packages`). The mobile job packs the member into `.stackra/mobile/<app>` with `pnpm pack`
(`checkoutMember`, so `workspace:` and `catalog:` versions become exact), commits it, writes the Expo config and
`eas.json` there from the entry, and starts the EAS build; the member's own folder is never written. A dry run writes
the checkout and records the EAS build without starting it. The build manifest and the CLI report name the member, a
runway that names no line needs no `--scope`, and the store workflow builds from the same folder. In a product,
`stackra new app:mobile <name>` adds the `mobile.<name>` entry to the root runway, keeping its comments. A product with
no mobile member is unchanged.
