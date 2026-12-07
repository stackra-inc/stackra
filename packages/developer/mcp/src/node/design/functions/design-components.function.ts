/**
 * Stackra file contract:
 * Purpose: `designComponents(input, sources)`, the `design_components` tool: with no input, every component name
 *          grouped by category (no descriptions, so the answer stays small) and the unregistered parts; with
 *          `category` or `platform`, the matching components with a one-line description each.
 * Boundary: pure over the sources; reads the components contract only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:components` of the stackra-design kit).
 */
import { NOT_IN_REGISTRY } from "#node/design/constants/not-in-registry.constant";
import { designFailure } from "#node/design/functions/design-failure.function";
import { oneLine } from "#node/design/functions/one-line.function";
import { squashName } from "#node/design/functions/squash-name.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";

/**
 * The components, grouped or filtered.
 *
 * @param input - an optional category (id or title) and platform.
 * @param sources - the design sources.
 * @example
 * designComponents({ category: "actions" }, sources).components; // [{ name: "Button", … }, …]
 */
export function designComponents(
  input: {
    readonly category?: string | undefined;
    readonly platform?: "web" | "native" | undefined;
  },
  sources: DesignSources,
): DesignDocument {
  const { meta, components, unregistered = [] } = sources.components();
  const categories = meta.categories.map(({ id, title }) => ({ id, title }));

  if (input.category === undefined && input.platform === undefined) {
    const groups = categories
      .map(({ id, title }) => {
        const names = components
          .filter((component) => component.category === id)
          .map((component) => component.name)
          .toSorted((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
        // One comma-separated string per category keeps the answer small: a name per line costs 8,000+ characters.
        return { id, title, count: names.length, names: names.join(", ") };
      })
      .filter((group) => group.count > 0);
    return {
      ok: true,
      total: components.length,
      categories: groups,
      // Documented parts with an API doc but no registry entry; they have no category.
      ...(unregistered.length === 0
        ? {}
        : {
            notInRegistry: {
              mark: NOT_IN_REGISTRY,
              count: unregistered.length,
              names: unregistered.map((part) => part.name).join(", "),
            },
          }),
      next:
        "design_components with category or platform for descriptions, design_component with a name for props, " +
        "design_search to find one.",
    };
  }

  let category: string | undefined;
  if (input.category !== undefined) {
    const wanted = squashName(input.category);
    category = categories.find(
      ({ id, title }) => squashName(id) === wanted || squashName(title) === wanted,
    )?.id;
    if (category === undefined)
      return designFailure(
        "unknown-category",
        `No category "${input.category}". Categories: ${categories.map(({ id }) => id).join(", ")}.`,
        { categories: categories.map(({ id }) => id) },
      );
  }
  const { platform } = input;
  const matching = components.filter(
    (component) =>
      (category === undefined || component.category === category) &&
      (platform === undefined || component.platforms.includes(platform)),
  );
  // Unregistered parts have no category: a category filter leaves them out, a platform filter keeps those on it.
  const extra =
    category === undefined
      ? unregistered.filter((part) => platform === undefined || part.platforms.includes(platform))
      : [];
  return {
    ok: true,
    filter: {
      ...(category === undefined ? {} : { category }),
      ...(platform === undefined ? {} : { platform }),
    },
    count: matching.length + extra.length,
    components: matching.map((component) => ({
      name: component.name,
      ...(category === undefined ? { category: component.category } : {}),
      platforms: component.platforms,
      description: oneLine(component.description),
    })),
    ...(extra.length === 0
      ? {}
      : {
          notInRegistry: extra.map((part) => ({
            name: part.name,
            platforms: part.platforms,
            description: null,
            mark: NOT_IN_REGISTRY,
          })),
        }),
    ...(category === undefined
      ? { categoryTitles: Object.fromEntries(categories.map(({ id, title }) => [id, title])) }
      : {}),
  };
}
