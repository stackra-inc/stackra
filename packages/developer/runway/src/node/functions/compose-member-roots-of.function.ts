/**
 * Stackra file contract:
 * Purpose: `composeMemberRootsOf(root)`, the service members the Compose target's one image hosts (STA-3273): every
 *          folder under `services/` that holds a `package.json`, as paths relative to the repository root
 *          (`services/catalogue`), sorted. The build-folder export (`stackra runway compose export`, and the compose
 *          provider's apply) writes the folder from exactly these members.
 * Boundary: reads one directory listing; never reads a member's files beyond whether its `package.json` exists. A
 *           member with no runway file is still a member: leaving it out would drop its code from the image.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 (one group, `app`: every service in one image); ADR 0296
 *                     (member roots); STA-3273.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The member root the Compose target's group is made of. */
const SERVICES = "services";

/**
 * The service member folders of `root`, relative to it.
 *
 * @param root - the absolute repository root.
 * @example
 * composeMemberRootsOf("/work/acme"); // ["services/catalogue", "services/channels"]
 */
export function composeMemberRootsOf(root: string): string[] {
  const folder = join(root, SERVICES);
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "package.json")))
    .map((entry) => `${SERVICES}/${entry.name}`)
    .toSorted((left, right) => left.localeCompare(right));
}
