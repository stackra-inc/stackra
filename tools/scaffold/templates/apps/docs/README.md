# {{PACKAGE}}

{{DESCRIPTION}}

A [Fumadocs](https://fumadocs.dev) documentation site built on Vite and React Router, prerendered to static files.
You write the source; `stackra gen` assembles the site into `.stackra/site/` (gitignored, never edited).

| Path                        | Holds                                                                        |
| --------------------------- | ---------------------------------------------------------------------------- |
| `src/config/docs.config.ts` | the site: name, colours, logo, favicon, tabs and navigation                  |
| `src/docs/`                 | every page; `src/docs/guides/x.mdx` is served at `/guides/x`                 |
| `src/assets/`               | images, logos, favicon; a page references them as `/assets/<path>`           |
| `src/snippets/`             | reusable MDX snippets                                                        |

Dev uses port {{PORT}} (http://localhost:{{PORT}}).

| Command       | Does                                                                         |
| ------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`    | gen in watch mode, then `react-router dev` in `.stackra/site`                |
| `pnpm build`  | gen, then `react-router build` (prerenders static output to `.stackra/site/build/client`) |
| `pnpm lint`   | gen, build, and link verification                                            |
| `pnpm format` | `oxfmt --write .` (`pnpm format:check` verifies)                             |

Add a page: create the `.mdx` under `src/docs/`, then list it (or its folder, `{ folder: "guides" }`) in a group of
`src/config/docs.config.ts`.
Deploy: runway's `fumadocs` provider builds and deploys `.stackra/site/build/client` via the `static-site` target
(Cloudflare Workers static assets by default, or Cloudflare Pages).
