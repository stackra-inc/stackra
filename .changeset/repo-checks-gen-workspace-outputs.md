---
"@stackra/repo-checks": patch
---

A new `gen-workspace-outputs` repository rule: every member output of the turbo `gen` task must also be an output of the root `//#gen:workspace` task, under `{apps,services,workers}/*/`. A member that only the root task generates lost its `stackra-encore/` tree on a turbo cache hit while its generated wiring suite kept importing it, so knip failed on a clean checkout (STA-4012). A repository with no `//#gen:workspace` task gets no finding.
