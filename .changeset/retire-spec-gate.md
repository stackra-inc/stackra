---
"@stackra/agents": minor
"@stackra/cli": minor
"@stackra/repo-checks": minor
---

Figentra Flow and the spec gate are retired (owner's ruling of 2026-12-04). The rule "no code without an answered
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
