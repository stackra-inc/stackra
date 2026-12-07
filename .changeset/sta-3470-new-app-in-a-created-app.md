---
"@stackra/cli": minor
---

`stackra new app:console`, `app:docs`, `app:mobile` and `app:desktop` make a working member in an app made by
`stackra create` (STA-3470). The app takes the product's name, as `stackra new package` gives it (`--scope`, which
the app kinds now take too, else the app's own `stackra.scope`, else the root runway's `product.key`), and a member
rendered into a product carries none of core's repository links. A created app's `pnpm-workspace.yaml` lists no
`apps/*`, so the first `new app:*` adds it to `packages` after the last glob, keeping the file's comments; `--dry-run`
writes nothing and says it would. A `!` glob that excludes the new member is refused with the glob named. oxfmt formats
the member with the target's own install and config when the target has one. When the root runway already turns on a
console surface, `app:console` notes that the shell line serves the services' resources with no app member; in a
product, `app:mobile` and `app:desktop` note the app id to set before the first build. The app templates name their
package through a new `{{PACKAGE}}` token, and the mobile template's Metro config and ambient types carry the file
contract docblock.
