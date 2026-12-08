/**
 * Stackra file contract:
 * Purpose: `designComponent(input, sources)`, the `design_component` tool: one component's purpose, import lines for
 *          web and native, platforms, status, parts and props (name, type, required, default, description); an
 *          unregistered part answers with its props and the `not in the registry` mark; an unknown name fails with
 *          the nearest names.
 * Boundary: pure over the sources; reads the components contract only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:component` of the stackra-design kit).
 */
import { NOT_IN_REGISTRY } from "#node/design/constants/not-in-registry.constant";
import { designFailure } from "#node/design/functions/design-failure.function";
import { nearestNames } from "#node/design/functions/nearest-names.function";
import { squashName } from "#node/design/functions/squash-name.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { UiProp } from "#node/design/types/ui-prop.type";

/** A prop as the tool answers it (where it is declared is left out). */
const propOf = (prop: UiProp) => ({
  part: prop.part,
  name: prop.name,
  type: prop.type,
  required: prop.required,
  default: prop.default,
  kind: prop.kind,
  ...(prop.description === undefined ? {} : { description: prop.description }),
});

/**
 * Answers the `design_component` tool for one component: its purpose, import lines, platforms, status, parts and
 * props, or the nearest names when it is unknown.
 *
 * @param input - the component name; case and spacing do not matter.
 * @param sources - the design sources.
 * @example
 * designComponent({ name: "button" }, sources).import; // { web: "import { Button } from …", native: … }
 */
export function designComponent(
  input: { readonly name: string },
  sources: DesignSources,
): DesignDocument {
  const { components, unregistered = [] } = sources.components();
  const wanted = squashName(input.name);
  const registered = components.some(
    (component) =>
      squashName(component.name) === wanted ||
      squashName(component.slug) === wanted ||
      squashName(component.title) === wanted,
  );
  const part = registered
    ? undefined
    : unregistered.find(
        (candidate) =>
          squashName(candidate.name) === wanted || squashName(candidate.slug) === wanted,
      );
  if (part !== undefined)
    return {
      ok: true,
      name: part.name,
      registered: false,
      mark: NOT_IN_REGISTRY,
      purpose: null,
      platforms: part.platforms,
      import: { web: part.importLine, native: part.importLineNative },
      parts: part.parts,
      props: part.props.map(propOf),
      note:
        `${part.name} has an API doc but no showcase registry entry, so it has no description, keywords or ` +
        "category. An import line is given only when the installed package exports it.",
    };
  const found =
    components.find((component) => squashName(component.name) === wanted) ??
    components.find((component) => squashName(component.slug) === wanted) ??
    components.find((component) => squashName(component.title) === wanted);
  if (found === undefined) {
    const names = nearestNames(input.name, [
      ...components.map((component) => component.name),
      ...unregistered.map((candidate) => candidate.name),
    ]);
    return designFailure(
      "not-found",
      `No component named "${input.name}". Nearest names: ${names.join(", ")}.`,
      { nearest: names },
    );
  }
  const pointers = found.typesPointer ?? [];
  return {
    ok: true,
    name: found.name,
    title: found.title,
    category: found.category,
    purpose: found.description,
    ...(found.keywords === undefined || found.keywords.length === 0
      ? {}
      : { keywords: found.keywords }),
    platforms: found.platforms,
    import: {
      web: found.platforms.includes("web") ? found.importLine : null,
      native: found.platforms.includes("native") ? found.importLineNative : null,
    },
    status: found.status,
    advanced: found.advanced,
    parts: found.parts,
    props: found.props.map(propOf),
    ...(pointers.length === 0 ? {} : { typesPointer: pointers }),
    note:
      "className, style, id, ref, key, slot, aria-* and data-* props are left out of the index. A prop has a " +
      "description when the generated API doc has one." +
      (found.props.length === 0 && pointers.length > 0
        ? " No API doc lists props for this one: read its types at typesPointer (file and line inside the installed " +
          "@stackra/ui)."
        : ""),
  };
}
