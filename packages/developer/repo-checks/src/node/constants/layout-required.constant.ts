/**
 * Stackra file contract:
 * Purpose: `LAYOUT_REQUIRED`, the root entries each repository template requires, by the name `.agents/agents.yaml`'s
 *          `template` gives it. A repository can require more of itself in package.json `stackra.layout.required`
 *          (core requires `.agents` and `docs` that way, since it shares the stackra template with every app).
 * Boundary: data only; `checkRepositoryLayout` reads it. A template it does not name requires `README.md` and
 *           `AGENTS.md` only.
 * Runtime: node
 * Governing contract: ADR 0526 (decision 2); ADR 0528; loop 1 step 6 (STA-3268, review finding L4: a lowered
 *                     required list must not stop core being held to `.agents` and `docs`).
 */

/** The two root files every starter profile writes, so every template requires them. */
const EVERY = Object.freeze(["AGENTS.md", "README.md"]);

/** The stackra template's required entries: an app from any starter profile, which may ship no `docs/` or agent setup. */
const STACKRA = EVERY;

/** The required root entries of each template. */
export const LAYOUT_REQUIRED: Readonly<Record<string, readonly string[]>> = Object.freeze({
  // A Figentra repository cut from the neutral template keeps the agent setup and the docs folder it was cut with.
  neutral: Object.freeze([".agents", ...EVERY, "docs"]),
  stackra: STACKRA,
  // deprecated with the same name in LAYOUT_TEMPLATES: one release (0.34.0), then dropped.
  "@stackra/flow-preset": STACKRA,
});
