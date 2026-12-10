/**
 * Stackra file contract:
 * Purpose: `HomeScreenProps`, what the shell's home screen is given: the registered screens, this start's refusals,
 *          the shell's words, the active language and how to open a screen.
 * Boundary: type only; `HomeScreen` reads it and the root component fills it.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2); ADR 0436 (decision 3: the chrome is the shell's).
 */
import type { MobileScreen } from "../../shell/types/mobile-screen.type";
import type { ShellMessages } from "../../shell/types/shell-messages.type";

/** What the home screen shows. */
export type HomeScreenProps = {
  /** The registered screens, in home-list order. */
  readonly screens: readonly MobileScreen[];
  /** The refusals of this start. */
  readonly problems: readonly string[];
  /** The shell's words. */
  readonly messages: ShellMessages;
  /** The active language. */
  readonly locale: string;
  /** Opens a registered screen. */
  readonly onOpen: (name: string) => void;
};
