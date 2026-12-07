---
"@stackra/cli": minor
---

`stackra create --surfaces console,admin,mobile` picks the surfaces a new app ships (STA-3662). Each chosen surface gets
its root runway entry: `surfaces.console` and `surfaces.admin` (the admin preset) on `stackra/console@0`, delivered as
a static site, and `mobile.app` on `stackra/mobile@0` with an identity from the app's key, its icon folder and its store
listing per locale. A surface the profile declared but was not chosen is removed. The console line package becomes a
dev dependency from `catalog:stackra` while a console surface needs it. In a terminal the same choice is a question
whose default is the profile's own; with no terminal and no flag nothing is asked, the profile's surfaces are kept and
the run says which. An unknown surface, an empty list or `none` beside a surface is a usage error (exit 2).
