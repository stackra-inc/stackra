---
"@stackra/mcp": minor
---

`stackra mcp` serves the seven design tools of the stackra-design kit: `design_components`, `design_component`,
`design_search`, `design_icons`, `design_tokens`, `design_rules` and `design_check`, with the kit's names, inputs and
result shapes. They read the installed `@stackra/ui` (the default icon registries) and `@stackra/tokens` (the web
theme), and the components contract and hard rules of the `stackra-ui` skill (`STACKRA_UI_SKILL_DIR`, else the
project's skill folders). They are headless: `design_check` runs the project's own `tsc --noEmit` and the board lint,
reads only under the working directory (a solution tsconfig's references included) and writes nothing; each compiler
run stops after five minutes (`timeoutMs`), so a hung compiler never hangs the server. `./node` exports
`nodeDesignSources`, the file-system driver of the `DesignSources` port, and `checkBoards`, the board check, for a host
that runs it as a gate (STA-3660).
