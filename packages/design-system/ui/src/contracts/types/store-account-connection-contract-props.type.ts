/**
 * Stackra file contract:
 * Purpose: the props every runtime's `StoreAccountConnection` takes: one of the member's own store accounts (App
 *          Store or Google Play) brought in by invite, like a cloud connection: its state, the next step, the
 *          step-by-step help with copy buttons for the e-mail to invite, the apps it covers, when it was added and by
 *          whom, and the Start, Check, "I've sent the invite" and Disconnect actions.
 * Boundary: types only; the invite itself (the record, the store check, the sealed key) is the app's, through
 *           `@stackra/infra-mobile`'s `storeInviteOf`, `checkStoreInvite` and `storeInviteSteps`. Every word has a
 *           default in the `ui` catalogue; a prop overrides it. No key or secret ever reaches these props.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0439 (decision 8); app-shells D14;
 *          ADR 0545 (proposed, stackra-inc/stackra#1602: whose account a white-label app uses); STA-3666.
 */
import type { ReactNode } from "react";

import type { AppStoreKind } from "#contracts/enums/app-store-kind.enum";
import type { StoreAccountState } from "#contracts/enums/store-account-state.enum";
import type { StoreAccountStepCode } from "#contracts/enums/store-account-step-code.enum";
import type { StoreAccountStep } from "#contracts/types/store-account-step.type";

/** Props shared by the web and native `StoreAccountConnection`. */
export interface StoreAccountConnectionContractProps {
  /** The app store this card is for: `app_store` or `google_play`. */
  readonly store: AppStoreKind;
  /** Where the account stands. */
  readonly status: StoreAccountState;
  /** The store's name; defaults to the catalogue's ("Apple App Store", "Google Play"). */
  readonly title?: string | undefined;
  /** What connecting does, under the name; defaults to the catalogue's. */
  readonly description?: string | undefined;
  /** The store's logo, usually a square `Avatar`. Decorative: the name beside it is read. */
  readonly logo?: ReactNode;
  /** The invite's steps in order (`storeInviteSteps(...).steps`); listed while `invited`. */
  readonly steps?: readonly StoreAccountStep[] | undefined;
  /** The step to take next (`storeInviteSteps(...).next`); null or absent when nothing is left. */
  readonly nextStep?: StoreAccountStepCode | null | undefined;
  /** The apps the account covers (package names or bundle ids); shown once verified. */
  readonly apps?: readonly string[] | undefined;
  /** The apps the last check could not reach yet; shown while invited. */
  readonly missingApps?: readonly string[] | undefined;
  /** The apps another account already holds; shown while invited. */
  readonly claimedApps?: readonly string[] | undefined;
  /** When it was added, already formatted for the reader (for example with `DateLabel`'s formatter). */
  readonly addedAt?: string | undefined;
  /** Who added it, a display name. */
  readonly addedBy?: string | undefined;
  /** True while an action runs: the buttons show a spinner and refuse presses. */
  readonly isLoading?: boolean | undefined;
  /** Start the invite (not connected) or start again (revoked). */
  readonly onStart?: (() => void) | undefined;
  /** The member says the store invite was sent; the button shows only with this handler, while invited. */
  readonly onMarkSent?: (() => void) | undefined;
  /** Check the connection now. */
  readonly onCheck?: (() => void) | undefined;
  /** Disconnect: later builds stop using the account. */
  readonly onDisconnect?: (() => void) | undefined;
}
