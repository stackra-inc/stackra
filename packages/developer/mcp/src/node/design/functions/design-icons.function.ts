/**
 * Stackra file contract:
 * Purpose: `designIcons(input, sources)`, the `design_icons` tool: which icon names the installed `@stackra/ui` draws
 *          by default (its `UI_ICONS` registries) on web and on native. With a name, whether it draws on each platform
 *          and, when it draws nowhere, the nearest names; without, every default name and the platform-only ones.
 * Boundary: pure over the sources; reads the icon registries only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:icons` of the stackra-design kit).
 */
import { nearestNames } from "#node/design/functions/nearest-names.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";

/** The note every answer carries. */
const REGISTER =
  "Any name not listed here must be registered by the app (defineIconRegistry, hard rule 9): an unregistered name " +
  "draws nothing and warns only in development.";

/**
 * The default icon names, or one name's answer.
 *
 * @param input - an optional icon name, such as `circle-check`.
 * @param sources - the design sources.
 * @example
 * designIcons({ name: "check" }, sources).draws; // { web: true, native: true }
 */
export function designIcons(
  input: { readonly name?: string | undefined },
  sources: DesignSources,
): DesignDocument {
  const { web, native, version, location } = sources.icons();
  const source = {
    package: "@stackra/ui",
    version,
    location: location.dir,
    ...(location.workspaceChild === null ? {} : { workspaceChild: location.workspaceChild }),
  };
  const all = [...new Set([...web, ...native])];
  if (input.name === undefined) {
    const onNative = new Set(native);
    const onWeb = new Set(web);
    return {
      ok: true,
      source,
      counts: { web: web.length, native: native.length },
      names: all.toSorted(),
      webOnly: web.filter((name) => !onNative.has(name)),
      nativeOnly: native.filter((name) => !onWeb.has(name)),
      note: REGISTER,
    };
  }
  const name = input.name.trim().toLowerCase();
  const onWeb = web.includes(name);
  const onNative = native.includes(name);
  const summary =
    onWeb && onNative
      ? `"${name}" draws by default on web and on native.`
      : onWeb || onNative
        ? `"${name}" draws by default on ${onWeb ? "web" : "native"} only; on the other platform the app must ` +
          "register it."
        : `"${name}" does not draw by default on web or on native. The app must register it.`;
  return {
    ok: true,
    source,
    name,
    draws: { web: onWeb, native: onNative },
    summary,
    ...(onWeb || onNative ? {} : { nearest: nearestNames(name, all, 5, 2) }),
    note: REGISTER,
  };
}
