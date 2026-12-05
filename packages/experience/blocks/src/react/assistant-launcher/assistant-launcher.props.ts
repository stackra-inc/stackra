/**
 * Stackra file contract:
 * Purpose: `AssistantLauncherProps`, the props of `AssistantLauncher` in `assistant-launcher.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 31 and 32).
 */

/** Props of `AssistantLauncher`. */
export interface AssistantLauncherProps {
  /** True while the panel it opens is open (`aria-expanded`). */
  readonly isOpen: boolean;
  /** Called when the person presses it. */
  readonly onPress: () => void;
  /** How many decisions wait for the person; shown as a count when the configuration's `showPending` allows. */
  readonly pending?: number | undefined;
  /** The id of the panel it opens (`aria-controls`). */
  readonly controls?: string | undefined;
  /** `pill` (the mark and the name), `fab` or `icon` (the mark alone); the configuration's `launcher.kind`. */
  readonly kind?: "pill" | "fab" | "icon" | undefined;
  /** Where it floats: the configuration's `launcher.position`; `top-bar` draws it in the flow instead. */
  readonly position?: "top-bar" | "end-bottom" | "start-bottom" | undefined;
  /** Classes added to the root. */
  readonly className?: string | undefined;
}
