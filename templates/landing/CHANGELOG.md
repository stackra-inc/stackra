# @stackra/stackra-landing

## 0.39.0

### Patch Changes

- @stackra/tokens@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/experience@0.39.0
  - @stackra/container@0.39.0
  - @stackra/i18n@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
  - @stackra/ui@0.38.0
  - @stackra/experience@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/container@0.38.0
  - @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- @stackra/tokens@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/experience@0.37.1
  - @stackra/container@0.37.1
  - @stackra/i18n@0.37.1

## 0.37.0

### Minor Changes

- 0e70a26: New package: the landing shell line `stackra/landing@0` (`@stackra/stackra-landing`, MIT, in `templates/landing`,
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

### Patch Changes

- Updated dependencies [23f9404]
- Updated dependencies [efa4706]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [e8c0bf2]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
  - @stackra/ui@0.37.0
  - @stackra/tokens@0.37.0
  - @stackra/container@0.37.0
  - @stackra/experience@0.37.0
  - @stackra/i18n@0.37.0
