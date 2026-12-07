---
"@stackra/stackra-landing": minor
"@stackra/gen": minor
"@stackra/cli": minor
---

New package: the landing shell line `stackra/landing@0` (`@stackra/stackra-landing`, MIT, in `templates/landing`,
STA-3668). An app built with Stackra alone turns a landing site on with one root runway entry
(`surfaces.landing.shell: stackra/landing@0`, `content: assets/landing`) and needs no Figentra licence and no access
to `os/landing@1`, which is unchanged. The line draws each path's experience document (an edge's published one, else
the app's seed page) with the `@stackra/experience` blocks, then the home page sections, header links and routes its
packages' `./landing` entries register (`LandingRegistry`), in English and Arabic, light and dark, with no HeroUI Pro.

`@stackra/gen`: `emitSurfaceBundle` loads each surface package through its `./<surface>` entry (the export Runway's
product build already checks), takes `resources: false` for a line that draws no resource pages, and `pages`, the
seed documents it hands the line by path.

`@stackra/cli`: `stackra gen` writes a `stackra/landing@0` surface's bundle from its `content` folder (`index.json`
or `home.json` is `/`, `<name>.json` is `/<name>`; a file that is not JSON refuses the surface) and its packages, with
no resources; `stackra dev` serves each Stackra line on its own port (console 3710, landing 3720).
