---
"@stackra/mcp": minor
---

`stackra mcp` answers questions about `@stackra/ui` offline (STA-3297, ADR 0521 decision 11). `ui_search` ranks the
components of the catalogue the installed `@stackra/ui` ships by name, part or purpose ("approve a tool call"), with
optional `platform`, `category` and `limit`; `ui_describe` returns one component, named by export, part, slug or key:
its import line, parts, guidance and API per platform (each prop's type, default, required flag, description, the
HeroUI prop it replaces and any deprecation), narrowed to one `platform` on request. Both are read-only and need no
network; the catalogue is found where the repository resolves `@stackra/ui`, then the root `node_modules`, the package
folder in the Stackra repository, or the first app or package that installed it, and a tool says so when none is
found. `ServeLocalMcpOptions` takes an optional `uiCatalogue` folder (`null` for none). The `.` entry exports
`searchUiCatalogue` and `findUiComponent` with their types.
