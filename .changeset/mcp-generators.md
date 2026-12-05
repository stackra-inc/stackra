---
"@stackra/mcp": minor
"@stackra/cli": minor
---

Real generators for the dev MCP server and the CLI (STA-3294 question 7). One implementation, `runGenerator` in
`@stackra/mcp/node`, writes a module, model, action or query into a service member and then runs `stackra gen` over it.

- `stackra mcp` gains the tools `generate_module`, `generate_model`, `generate_action` and `generate_query`, and
  `stackra make <module|model|action|query> <name> --member <service>` runs the same generators.
- A module is its folder and README; a model comes with its create-table migration (tenant-owned by default, global
  only with `tenancy: false` or `--global`; a service whose `dependencies` lack `@stackra/tenancy` gets it added as
  `catalog:stackra`, shown in the plan; typed fields); an action or query comes with its input and output shapes and, when missing, the resource's permissions
  class. Names are taken in the casing gen expects, and everything gen derives (key prefix, permission, risk, route)
  is left to gen.
- A model, action or query goes into an existing module; `createModule` (`--create-module`) creates a missing one.
- `dryRun` (`--dry-run`) answers the file plan with a diff per file and writes nothing. A write touches only the named
  service: a realpath check, no write through a symbolic link, never an overwrite. It is all or nothing: files go to
  temporary siblings and are then linked into place (renamed where hard links are missing), `package.json` is backed
  up first, and a failure removes everything the call made and renames the backup back.
- The `stackra new service --data` example model `Note` is now `Model.global`, so the service stays valid once a
  generated tenant-owned model adds `@stackra/tenancy`.
- Refusals: `invalid_input`, `member_unknown`, `not_a_service`, `member_unreadable`, `module_unknown`, `file_exists`,
  `file_changed`, `path_escape`, `permission_missing`, `table_name_unavailable` and `plan_failed`, all decided before
  the first write, and `write_failed`, which leaves the service as it was. Calls on one service run one at a time.
  After a write the result carries gen's exit code, its output and each code it printed, explained from the published
  refusal catalogue.
- `serveLocalMcp` takes two new options, `tableName` (gen's table naming) and `gen` (how gen runs over one member);
  the CLI passes both. `@stackra/mcp` now depends on `@stackra/support`.
