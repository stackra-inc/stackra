---
"@stackra/panel": patch
"@stackra/stackra-console": patch
"@stackra/vite-plugin": patch
---

React Router moves to 7.18.5, past GHSA-2rq8-3rm6-2w8f (server-render denial of service through route-manifest path
expansion) and GHSA-qhgm-jj2j-75wj (prototype pollution in its turbo-stream decoder). `@stackra/panel` asks for
`react-router` 7.18.5 as its peer, the `stackra/console` shell depends on it, and `@stackra/vite-plugin` depends on
`@react-router/dev` 7.18.5. The `^7.18.4` peer of `@stackra/app` and `@stackra/navigation` already allows the fix.
