---
"@stackra/mcp": minor
"@stackra/cli": minor
---

Real generators for the dev MCP server and the CLI (STA-3294 question 7). One implementation, `runGenerator` in
`@stackra/mcp/node`, writes a module, model, action or query into a service member and then runs `stackra gen` over it.

- `stackra mcp` gains the tools `generate_module`, `generate_model`, `generate_action` and `generate_query`, and
  `stackra make <module|model|action|query> <name> --member <service>` runs the same generators.
- A module is its folder and README; a model comes with its create-table migration (tenant-owned or global, typed
  fields); an action or query comes with its input and output shapes and, when missing, the resource's permissions
  class. Names are taken in the casing gen expects, and everything gen derives (key prefix, permission, risk, route)
  is left to gen.
- `dryRun` (`--dry-run`) answers the file plan with a diff per file and writes nothing. A write touches only new files
  inside the named service: a realpath check, no write through a symbolic link, exclusive create, never an overwrite.
- Refusals are decided before the first write: `invalid_input`, `member_unknown`, `not_a_service`, `file_exists`,
  `path_escape`, `permission_missing` and `table_name_unavailable`. After a write the result carries gen's exit code,
  its output and each code it printed, explained from the published refusal catalogue.
- `serveLocalMcp` takes two new options, `tableName` (gen's table naming) and `gen` (how gen runs over one member);
  the CLI passes both. `@stackra/mcp` now depends on `@stackra/support`.
