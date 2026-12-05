/**
 * Stackra file contract:
 * Purpose: unit tests of `deprecatedAlias` and `warnDeprecatedProp` (STA-3297): the canonical value wins, the alias
 *          fills in for a missing one, a set alias warns once per component and name in development and never in
 *          production, and the warning names the release that removes the old name.
 * Boundary: pure functions; `console.warn` is a spy.
 * Runtime: node
 * Governing contract: STA-3297 (aligned prop names with deprecated aliases); ADR 0022 (test placement).
 */
import { DEPRECATED_PROPS_REMOVED_IN } from "#core/constants/deprecated-props-removed-in.constant";
import { deprecatedAlias } from "#core/functions/deprecated-alias.function";

/** Reads a busy prop given as the canonical name, the alias, or both, with no warning. */
const read = (canonical?: boolean, alias?: boolean) =>
  deprecatedAlias(
    "Fixture",
    { name: "isLoading", value: canonical },
    { name: "isPending", value: alias },
    false,
  );

describe("deprecatedAlias", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  afterEach(() => warn.mockClear());

  it("reads the alias exactly as the canonical prop", () => {
    expect(read(true, undefined)).toBe(read(undefined, true));
    expect(read(false, undefined)).toBe(read(undefined, false));
    expect(read(undefined, undefined)).toBeUndefined();
    // the canonical name wins when both are set
    expect(read(false, true)).toBe(false);
  });

  it("warns once per component and name in development, naming the removal release", () => {
    for (let render = 0; render < 3; render += 1)
      deprecatedAlias(
        "Once",
        { name: "isLoading", value: undefined },
        { name: "isBusy", value: true },
        true,
      );
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toBe(
      `@stackra/ui: Once's \`isBusy\` is deprecated; use \`isLoading\`. The old name is removed in ${DEPRECATED_PROPS_REMOVED_IN}.`,
    );
  });

  it("never warns in production, nor when the alias is not set", () => {
    deprecatedAlias(
      "Quiet",
      { name: "isLoading", value: undefined },
      { name: "isSaving", value: true },
      false,
    );
    deprecatedAlias(
      "Unset",
      { name: "isLoading", value: true },
      { name: "isSaving", value: undefined },
      true,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
