/**
 * Stackra file contract:
 * Purpose: `AGENTS_CONFIG_SCHEMA`, the shape of `.agents/agents.yaml`: an optional `template` (the repository template
 *          the layout check of @stackra/repo-checks holds the root to, ADR 0528), an optional `tracker` (a Linear team,
 *          GitHub issues or a Jira project, with the branch prefixes in use) and an optional `specs` block (its folder,
 *          its bug folder and the rule set, `stackra` or `neutral`). Unknown keys are refused, so a typo never relaxes
 *          the gate.
 * Boundary: a frozen zod schema.
 * Runtime: node
 * Governing contract: ADR 0502; ADR 0065 (decision 5); STA-2941.
 */
import { z } from "zod";

/** The zod schema of the file. */
export const AGENTS_CONFIG_SCHEMA = z
  .object({
    template: z.string().min(1).optional(),
    tracker: z
      .object({
        kind: z.enum(["linear", "github-issues", "jira"]),
        team: z.string().min(1).optional(),
        project: z.string().min(1).optional(),
        branchPrefix: z.string().min(1).optional(),
        otherBranchPrefixes: z.array(z.string().min(1)).optional(),
      })
      .strict()
      .refine((t) => t.kind !== "linear" || t.team !== undefined, "a linear tracker names its team")
      .refine(
        (t) => t.kind !== "jira" || t.project !== undefined,
        "a jira tracker names its project",
      )
      .optional(),
    specs: z
      .object({
        dir: z.string().min(1).optional(),
        bugsDir: z.string().min(1).optional(),
        rules: z.enum(["stackra", "neutral"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
