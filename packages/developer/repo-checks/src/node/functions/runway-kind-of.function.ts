/**
 * Stackra file contract:
 * Purpose: `runwayKindOf(path)`, the runway kind a `runway.yaml` at `path` is read as: root at the repository root, app at
 *          an app or Worker member root (or a scaffold app template), service at a service member root (or template).
 *          With the repository's member folders, also service at a service member inside a product folder
 *          (`services/<product>/<name>`) and app at a deployed integration (`packages/integrations/<platform>`), the
 *          two product layouts of STA-2936.
 * Boundary: pure. The nested forms count only for a folder `members` names, so a runway file inside a member
 *           (`services/notes/src/runway.yaml`) is still misplaced.
 * Runtime: node
 * Governing contract: ADR 0296; STA-2936 (product folders and deployed integrations).
 */

/**
 * The runway kind of the file at `path`, or undefined where no runway file belongs.
 *
 * @param path - repository-relative.
 * @param members - the repository's member folders (repository-relative); none when omitted.
 * @example
 * runwayKindOf("apps/web/runway.yaml"); // "app"
 * runwayKindOf("services/academy/people/runway.yaml", ["services/academy/people"]); // "service"
 */
export function runwayKindOf(
  path: string,
  members: readonly string[] = [],
): "root" | "app" | "service" | undefined {
  if (path === "runway.yaml") return "root";
  if (/^(?:apps|workers|tools\/scaffold\/templates\/apps)\/[^/]+\/runway\.yaml$/.test(path))
    return "app";
  if (/^(?:services|tools\/scaffold\/templates\/services)\/[^/]+\/runway\.yaml$/.test(path))
    return "service";
  const dir = path.endsWith("/runway.yaml") ? path.slice(0, -"/runway.yaml".length) : undefined;
  if (dir === undefined || !members.includes(dir)) return undefined;
  if (/^services\/[^/]+\/[^/]+$/.test(dir)) return "service";
  if (/^packages\/integrations\/[^/]+$/.test(dir)) return "app";
  return undefined;
}
