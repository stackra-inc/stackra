---
"@stackra/runway": minor
---

Store screenshots from a mock API, in light and dark (STA-3702, first part).

- `startStoreMockApi({ fixtures })` (`@stackra/runway/node`) serves the app's fixture data (`assets/store/<app>/mock-api.json`,
  one answer per `METHOD /path`) on the runner's loopback, so store screenshots never need a live account. A request no
  fixture answers gets 404 and is listed in `misses`.
- The store-screenshot capture job captures each locale in every appearance (`appearances`, light and dark by default,
  through `xcrun simctl ui <device> appearance`). Light keeps brand-kit's path (`<outDir>/<app>/<locale>/<screen>.png`);
  dark lands in `<outDir>/<app>/<locale>/dark/<screen>.png`. Pass `appearances: ["light"]` for the old single pass.
