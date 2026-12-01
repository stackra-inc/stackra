/**
 * Stackra file contract:
 * Purpose: `AGENT_KEYS`, the front matter keys an `.agents/agents/<name>.md` source may set; any other key makes the
 *          source broken, so a typo never projects silently.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The front matter keys an agent source may set. */
export const AGENT_KEYS: ReadonlySet<string> = new Set([
  "name",
  "description",
  "tools",
  "model",
  "tier",
  "mode",
  "blocks",
  "permissions",
  "skills",
  "assistants",
  "reviewer",
]);
