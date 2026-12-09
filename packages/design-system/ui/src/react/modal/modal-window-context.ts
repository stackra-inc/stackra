/**
 * Stackra file contract:
 * Purpose: `ModalWindowContext`, the window modal around a part (a `Modal` with `size="window"`), or null.
 * Boundary: the context only; the web `Modal` provides it inside its dialog and `Modal.Expand` reads it.
 * Runtime: browser
 * Governing contract: STA-3811 (the Settings window: Expand on big pages).
 */
import { createContext } from "react";

import type { ModalWindow } from "#react/hooks/modal-window.type";

/** The window the reader sits in, or null outside one. */
export const ModalWindowContext = createContext<ModalWindow | null>(null);
