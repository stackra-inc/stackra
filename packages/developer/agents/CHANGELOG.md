# @stackra/agents

## 0.39.0

No changes in this release.

## 0.38.0

No changes in this release.

## 0.37.1

No changes in this release.

## 0.37.0

### Minor Changes

- 0aeb582: `stackra create` and the new `stackra agents setup` run with no one to answer, for scripts, CI and agents' sandboxes
  (STA-3624).
  
  - `stackra create --registry <url>` names the registry the starter comes from and the app's `.npmrc` maps; without it
    the registry is chosen as before. A value that is not a URL exits 2 before any question.
  - `--yes` now also answers the machine check's "create anyway?", so a terminal run with `--yes` never stops there.
  - Every child step of `create` runs with `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` and `GIT_TERMINAL_PROMPT=0`: no step gets
    standard input, so a question there could never be answered.
  - `stackra agents setup --target claude-code|opencode|cursor|codex` (repeatable) makes each tool's folder, writes what
    the tool needs that `agents sync` does not (OpenCode's `opencode.json` and guard plugin, Cursor's `.cursor/mcp.json`),
    then syncs. Without a terminal a missing `--target` exits 2 naming the flag; a conflict, a broken `.mcp.yaml` or
    drift the sync cannot fix (an OpenCode guard plugin that does not run the guard) exits 1.
  - `@stackra/agents` adds `setupAgents`, `AGENT_SETUP_TARGETS`, `opencodeConfig`, `cursorMcpConfig` and
    `readMcpServers`, and ships the OpenCode guard plugin as `assets/opencode/guard-plugin.mjs`.

## 0.36.1

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

### Patch Changes

- 16e6993: A fresh app from `stackra create` now passes its own agent, region and runway commands (STA-3462, the CLI 0.34.0
  test report's R5, R6, R8, R9, R14 and R15).
  
  - `stackra agents sync` and `stackra agents check` accept a `CLAUDE.md` that only imports `AGENTS.md`, as the
    starter's documented one does, instead of calling it a conflict. `stackra create` runs the agent sync once when the
    starter carries an `.agents/` source, so the links a starter tarball cannot hold (`.claude/hooks/guard.mjs`) exist
    and the app passes `stackra agents check` as created.
  - `stackra create` asks where staging and production run only when the root runway has something to place. With the
    minimal profile (staging and production still commented out) it asks nothing, warns that an explicit `--region`
    placed nothing, and leaves the region out of the `--json` result.
  - `runway status`, `runway env orphans`, `runway env check --values` and a deploy's workflow dispatches refuse a root
    runway with no `providers.github` in one line ("runway.yaml names no providers.github repository") instead of a
    TypeError.
  - `stackra add` reads the registry's version rows (`{ version, publishedAt, deprecated }`) as version strings, and an
    answer it cannot read is one line naming the field, not the raw schema issue list.
  - `--version` answers on every command, also when the command's own required argument is missing
    (`stackra create --version`).
  - A starter `.tgz` made with macOS tar is read: its AppleDouble `._*` entries are skipped, and a file with no top
    folder is refused with the one-folder shape a `.tgz` must have.

## 0.34.0

### Minor Changes

- 7567fba: The agent guard has one source: `@stackra/agents` ships it as `assets/hooks/guard.mjs`, with its node:test suite in
  `assets/hooks/__tests__/`. Its rules are the template's guard, byte for byte.
  
  - Where `.claude/` or OpenCode (`.opencode/`, `opencode.json` or `opencode.jsonc`) is set up, `stackra agents sync` copies the guard to `.agents/hooks/guard.mjs`, the
    path the hook runs. A copy is replaced only when it is a guard an earlier release shipped (`SHIPPED_GUARD_SHA256`);
    any other file there is a conflict and is never overwritten. `stackra agents check` fails while the copy is missing,
    older or changed.
  - For Claude Code, sync holds `.claude/settings.json` to `assets/claude/required-settings.yaml`: it adds the guard's
    PreToolUse hook group and any missing `deny` or `ask` rule. It never removes or reorders a rule and never adds an
    `allow` rule. `check` names what is missing.
  - The guard's hook group counts as present only when one PreToolUse group covers all six tools and holds both hook
    forms, the exec form (`node` with the guard's path in `args`) and the shell form (ending `|| exit 2`), each with
    `onFailure: block`. One form only, a hook that does not block, or the forms split across groups is missing:
    `stackra agents check` fails, and `stackra agents sync` adds the full group beside the app's own, which it keeps.
  - `stackra agents check` also fails on `disableAllHooks: true` in `.claude/settings.json` or
    `.claude/settings.local.json` (sync never removes it and never writes the local file), and, where OpenCode is set up,
    until a plugin under `.opencode/plugins/` runs the guard (the kit does not write that plugin).
  - A settings file whose `permissions`, `hooks` or their lists have the wrong shape is broken and left alone.
  - Sync never writes through a symbolic link: a link at `.claude/`, `.claude/settings.json`, `.opencode/`, `.agents/`,
    `.agents/hooks/` or the guard's path is a conflict, and so is anything but a file at the guard's path.
  - New exports from `@stackra/agents`: `mergeClaudeSettings`, `GUARD_SHA256`, `GUARD_TARGET`, `SHIPPED_GUARD_SHA256`
    and the `ClaudeHook`, `ClaudeHookGroup`, `ClaudeSettings`, `ClaudeSettingsFloor` and `ClaudeSettingsMerge` types.
- aeb5cee: New package: `syncAgents` writes every AI tool's files (Claude Code, OpenCode, `CLAUDE.md`, `.mcp.json`, Cursor and
  Codex where their folders exist) from the one source `.agents/`, configured by `.agents/agents.yaml`. The projection
  was ported from Figentra Flow 0.11.0; Flow's spec gate and trace were not kept (see the retirement note in this
  release).
- aff09a3: Figentra Flow and the spec gate are retired (owner's ruling of 2026-12-04). The rule "no code without an answered
  questionnaire and a plan" stays as a written rule, with no hook, gate or check.
  
  - `@stackra/agents` keeps only the agent-file projection (`syncAgents` and the pure projection functions). The spec
    gate and trace (`runSpecGate`, `runSpecTrace`, every spec, tier, lane, scope and trace rule), `loadAgentsConfig`,
    `AGENTS_CONFIG_SCHEMA`, `AgentsConfigError`, `specDir`, `gitOutput`, `readIf` and `testsText` are removed.
    `.agents/agents.yaml`'s `tracker` and `specs` keys are read by nothing; `template` is still read by the layout check.
  - `@stackra/cli`: `stackra spec gate` and `stackra spec trace` accept every call they took, print a retirement notice on
    stderr and exit 0, hidden from the command list; they are removed after 0.34.0, so drop any call to them. The `spec`
    phase of `stackra check` and `stackra validate` is gone; `--only` and `--skip` still accept the name `spec` in this
    release and it selects nothing.
  - `@stackra/repo-checks`: `specFindings` and every `spec*` check, constant and type are removed (`SPEC_PATTERN`, the
    test-placement rule for `.spec.` file names, stays). The `mise-action-version` rule no longer skips a workflow Flow
    generated: a workflow Flow left behind is the repository's own and must pin mise like any other.

### Patch Changes

- 7083074: Drop the `zod` dependency: nothing in the package imports it since the spec gate and its config loader were retired
  in this release, so installing `@stackra/agents` no longer pulls it in.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
