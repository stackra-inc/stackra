---
"@stackra/cli": minor
"@stackra/runway": minor
---

`stackra dev --surface console` serves a Stackra line's console end to end (A50, ADR 0515 decisions 4 and 5): after
gen it builds that surface from the installed `@stackra/stackra-console` and gen's bundle (`buildProduct` with the new
`surfaces` and `stackraVersion`), serves it on `127.0.0.1:3710` (`previewServe` with the new `intercept`) with
`POST /__stackra/dev/sign-in` in front, and prints the console line. The one-time code is issued only in `dev` and
never under `--tunnel` (nor exchanged there), judged by the socket's address (never a forwarded-for header) and a
loopback `Host`, printed only to a terminal and never logged; the token is the seeded dev user's. `stackra build
--product` builds an app on Stackra's lines alone under `@stackra`, pins a Stackra line the app has not installed to
this release, and `STACKRA_LINE_OWNER` moves to `@stackra/runway`. gen removes the surface bundle files of a service,
resource or surface that is gone, and a refused bundle's.
