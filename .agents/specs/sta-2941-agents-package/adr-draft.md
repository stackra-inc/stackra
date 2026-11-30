# ADR draft (number pending): @stackra/agents replaces Figentra Flow for the spec gate, the trace and the agent sync

Status: proposed (STA-2941). Supersedes [0503](/adr/0503-figentra-flow-runs-the-development-workflow) for its spec
gate, trace and sync parts; amends [0282](/adr/0282-developer-experience-skills-cli-mcp-and-vellum-as-the-sdlc)
decisions 9 and 10 and [0016](/adr/0016-agents-source-of-truth). Move this file to
`apps/docs/src/docs/adr/<NNNN>-stackra-agents-replaces-figentra-flow.mdx` once `pnpm adr:reserve
stackra-agents-replaces-figentra-flow --issue STA-2941` has landed its number.

## Context

The repository kept one copy of its agent files per AI tool and depended on Figentra Flow (`@figentra-oss/flow`,
`.flow/`, `flow.config.json`, `packages/developer/flow-preset`) for the spec gate, the trace and the projection into
`.claude/` and `.opencode/`. A Stackra product cannot ship with its quality gate in another product's package.

## Decision

1. `@stackra/agents` (packages/developer/agents) holds the rules of ADR 0502 (stage gate, tasks lint, tiers, lanes,
   foreign status, bug lane, scope and task trees, trace, drift, contract drift) and the projection, ported from
   Flow 0.11.0 unchanged in behaviour. `stackra spec gate` and `stackra spec trace` run them; `pnpm validate` calls
   them in place of `fflow gate ci` and `fflow trace ci`.
2. `.agents/` is the one source: agents, rules, skills, hooks, templates, specs, `models.yaml`, `routing.yaml`,
   `quality-words.yaml`, `constitution.md` and `agents.yaml` (template, tracker key scheme, specs folder and rule set).
   `.mcp.yaml` stays the MCP source (ADR 0282).
3. `stackra agents sync` writes every tool's files from it: Claude Code and OpenCode agents in each dialect (model
   from the tier), the skill, hook and template links, the reviewer list, `CLAUDE.md` (it imports `AGENTS.md`),
   `.mcp.json`, and Cursor's `.cursor/rules/*.mdc` and Codex's `.codex/config.toml` where those folders exist. Every
   generated file names its source. `stackra agents check` fails on drift; `stackra spec gate ci` includes it.
4. Flow's install check, its lock and overrides, its GitHub approver and baseline workflows and its tracker comments
   leave the repository. `pnpm spec:linear` runs Flow's `linear` at a pinned version until that command is ported.
5. The parity run (68 of 68 runs the same on 34 merged pull requests) is the evidence for decision 1.

## Consequences

- One package to change the rules; approval lines already written stay valid (the parser is the same).
- Figentra's agents may still use Flow's workflow commands on their machines; they are no longer the repository's
  contract.
- The template repository follows in its own pull request.
