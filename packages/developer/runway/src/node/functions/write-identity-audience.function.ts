/**
 * Stackra file contract:
 * Purpose: `writeIdentityAudience(file, instance, projectId)`, the `--write` of `runway identity apply` (STA-3856, X5 of
 *          the identity staging plan): replaces every `ref:identity.projectId.<instance>` value in the root
 *          `runway.yaml` with the project id the run found or made, so the bearer audience is plain config and no
 *          longer a reference to the retired Pulumi identity stack.
 * Boundary: reads and writes the one file; keeps its comments and layout (yaml's document API). Touches only scalars
 *           that equal the reference exactly, so another instance's reference is left alone. A project id is public
 *           configuration, never a secret. Answers how many values it replaced; zero writes nothing.
 * Runtime: node
 * Governing contract: ADR 0171 (decision 4: `ref:` values); ADR 0173; STA-3856.
 */
import { readFileSync, writeFileSync } from "node:fs";

import { isScalar, parseDocument, visit } from "yaml";

/**
 * Replaces the instance's project-id reference with the id.
 *
 * @param file - the root runway.yaml's path.
 * @param instance - the ZITADEL instance's name (`nonprod`).
 * @param projectId - the project id the run answered.
 * @returns how many values were replaced.
 * @example
 * writeIdentityAudience("runway.yaml", "nonprod", "301234567890"); // 3
 */
export function writeIdentityAudience(file: string, instance: string, projectId: string): number {
  const reference = `ref:identity.projectId.${instance}`;
  const document = parseDocument(readFileSync(file, "utf8"));
  let replaced = 0;
  visit(document, {
    Scalar(_key, node) {
      if (isScalar(node) && node.value === reference) {
        node.value = projectId;
        replaced += 1;
      }
    },
  });
  if (replaced > 0) writeFileSync(file, document.toString({ lineWidth: 0 }));
  return replaced;
}
