---
"@stackra/panel": minor
"@stackra/stackra-console": patch
"@stackra/vite-plugin": patch
---

React Router moves to 7.18.5, past GHSA-2rq8-3rm6-2w8f (server-render denial of service through route-manifest path
expansion) and GHSA-qhgm-jj2j-75wj (prototype pollution in its turbo-stream decoder). `@stackra/panel` raises its
`react-router` peer to 7.18.5, so an app on 7.18.4 must move up: a minor. The `stackra/console` shell depends on
`react-router` 7.18.5 and `@stackra/vite-plugin` on `@react-router/dev` 7.18.5: patches, as only a dependency version
changed. The `^7.18.4` peer of `@stackra/app` and `@stackra/navigation` already allows the fix.
