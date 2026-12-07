/**
 * Stackra file contract:
 * Purpose: the props every runtime's `PresenceBar` takes: who is here with their state, how many show before a "+N"
 *          count, the bar's accessible name, what a press on a person does, the optional "show cursors" switch and a
 *          slot for the app's own controls.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0346 (decision 4); STA-3422.
 */
import type { ReactNode } from "react";

import type { Size } from "#contracts/enums/size.enum";
import type { PresenceMember } from "#contracts/types/presence-member.type";

/** Props shared by the web and native `PresenceBar`. */
export interface PresenceBarContractProps {
  /** The collaborators here now, in the order they show (the first on the inline-start side). */
  readonly members: readonly PresenceMember[];
  /** The bar's accessible name, for example "People in this design". */
  readonly label: string;
  /** How many people show before a "+N" count stands for the rest. Defaults to 5. */
  readonly max?: number | undefined;
  /** The avatars' size. Defaults to `sm`. */
  readonly size?: Size | undefined;
  /** Called with a person's id when they are pressed, such as to follow their cursor; without it the avatars are not buttons. */
  readonly onMemberPress?: ((id: string) => void) | undefined;
  /** Whether the cursors are shown; with `onCursorsShownChange` the bar draws a "Show cursors" switch. */
  readonly isCursorsShown?: boolean | undefined;
  /** Called when the "Show cursors" switch changes; the switch is drawn only when this is set. */
  readonly onCursorsShownChange?: ((isShown: boolean) => void) | undefined;
  /** The app's own controls at the end of the bar, such as a share button. */
  readonly children?: ReactNode;
}
