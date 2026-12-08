---
"@stackra/cli": patch
---

`stackra create` and `stackra add` read a tarball whose `dist.tarball` names another host (a registry alias, such as `npm.stackra.figentra.com` while the registry moves to `npm.figentra.com`) by its npm path `/<name>/-/<file>.tgz` on the registry's own origin. Before, `npx @stackra/cli create` from `npm.figentra.com` stopped at "Fetching the starter" with `refused a URL outside the registry`. The licence token still goes only to the registry's origin, the integrity check still proves the bytes, and any other off-origin URL is still refused (STA-3765).
