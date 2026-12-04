/**
 * Stackra file contract:
 * Purpose: `DEFAULT_LAYOUT_TEMPLATE`, the `LAYOUT_TEMPLATES` key the layout check holds a repository to when its
 *          `.agents/agents.yaml` names no `template`, such as an app `stackra create` wrote (no profile ships an
 *          `agents.yaml`).
 * Boundary: data only; `layoutFindings` reads it.
 * Runtime: node
 * Governing contract: ADR 0528 (decision 1); the owner's ruling of 2026-12-04 that Flow and the spec gate are retired
 *                     (loop 1 amendment, items A19 and A61: flow.config.json's preset is no longer read).
 */

/**
 * Every app `stackra create` writes is cut from the stackra template. That template allows every entry of the
 * neutral one, so a repository that used to fall back to `neutral` (no `agents.yaml`, no Flow preset) gets no new
 * finding from this default.
 */
export const DEFAULT_LAYOUT_TEMPLATE = "stackra";
