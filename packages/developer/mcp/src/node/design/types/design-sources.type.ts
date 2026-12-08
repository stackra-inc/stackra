/**
 * Stackra file contract:
 * Purpose: `DesignSources`, the port every design tool reads through: the working directory (the only place
 *          `design_check` reads boards from), the components contract of the `stackra-ui` skill, the default icon
 *          names of the installed `@stackra/ui`, the theme variables of the installed `@stackra/tokens` and the hard
 *          rules of the skill. `nodeDesignSources` is the driver that reads the file system; a test or another host
 *          passes its own.
 * Boundary: type only. Each read may throw `DesignSourceError` when its source is missing or invalid; a driver reads
 *           lazily, so a missing source fails only the tool that needs it.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); STA-3660.
 */
import type { DesignRule } from "#node/design/types/design-rule.type";
import type { IconRegistries } from "#node/design/types/icon-registries.type";
import type { ThemeTokens } from "#node/design/types/theme-tokens.type";
import type { UiContract } from "#node/design/types/ui-contract.type";

/** What the design tools read. */
export type DesignSources = {
  /** The working directory; `design_check` reads only under it. */
  readonly cwd: string;
  /** The components contract (`components.json` of the `stackra-ui` skill). */
  readonly components: () => UiContract;
  /** The icon names `@stackra/ui` draws by default, on web and on native. */
  readonly icons: () => IconRegistries;
  /** The theme variables of `@stackra/tokens` (`web.css` of the stackra theme). */
  readonly tokens: () => ThemeTokens;
  /** The numbered hard rules of the `stackra-ui` skill. */
  readonly rules: () => readonly DesignRule[];
};
