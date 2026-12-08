/**
 * Stackra file contract:
 * Purpose: `FoldNoteProps`, the props of the web `FoldNote` in `fold-note.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3811.
 */
import type { ComponentPropsWithRef } from "react";

import type { FoldNoteContractProps } from "#contracts/types/fold-note-contract-props.type";

/** Props of the web FoldNote: the shared contract plus the status `div`'s own props, which place it. */
export type FoldNoteProps = FoldNoteContractProps &
  Omit<ComponentPropsWithRef<"div">, keyof FoldNoteContractProps | "children" | "role">;
