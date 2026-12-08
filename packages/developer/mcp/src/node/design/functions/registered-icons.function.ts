/**
 * Stackra file contract:
 * Purpose: `registeredIcons(root)`, the default icon names of the `@stackra/ui` installed for a project: the keys of
 *          its web `UI_ICONS` registry, found in the project's `node_modules` or the nearest one above it. An empty set
 *          when the package or the registry cannot be read; the board check then reports an environment error.
 * Boundary: reads one file.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { readFileSync } from "node:fs";

import { UI_ICON_REGISTRY } from "#node/design/constants/ui-icon-registry.constant";
import { afterBraces } from "#node/design/functions/after-braces.function";
import { findInNodeModules } from "#node/design/functions/find-in-node-modules.function";
import { stripComments } from "#node/design/functions/strip-comments.function";

/**
 * The project's default icon names.
 *
 * @param root - the project folder.
 * @example
 * registeredIcons("/work/app").has("check"); // true
 */
export function registeredIcons(root: string): ReadonlySet<string> {
  const path = findInNodeModules(root, UI_ICON_REGISTRY.slice("node_modules/".length));
  if (path === undefined) return new Set();
  const source = stripComments(readFileSync(path, "utf8"));
  const start = /\bUI_ICONS\b[^=;]*=\s*defineIconRegistry\s*\(\s*\{/.exec(source);
  if (start === null) return new Set();
  const open = start.index + start[0].length - 1;
  const body = source.slice(open + 1, afterBraces(source, open) - 1);
  return new Set(
    [...body.matchAll(/(?:["']([^"'\n]+)["']|\b([A-Za-z_$][\w$]*))\s*:/g)].map(
      (key) => key[1] ?? key[2] ?? "",
    ),
  );
}
