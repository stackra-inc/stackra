/**
 * Stackra file contract:
 * Purpose: `ModalExpandProps`, the props of the web `ModalExpand` in `modal-expand.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811 (Expand on
 *          big pages).
 */
import type { IconButtonProps } from "#react/icon-button/icon-button.props";

/**
 * Props of the web Modal.Expand: the look of the IconButton it draws (`variant`, default `ghost`; `size`, default
 * `sm`) and its other pass-through props. Its icon, name, press and keys are the window's, and it is never a link, so
 * the type refuses those.
 */
export type ModalExpandProps = Omit<
  IconButtonProps,
  "icon" | "label" | "onPress" | "action" | "shortcut" | "shortcutId" | "href" | "target"
>;
