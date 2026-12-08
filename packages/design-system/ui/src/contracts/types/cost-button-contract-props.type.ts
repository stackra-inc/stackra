/**
 * Stackra file contract:
 * Purpose: the props every runtime's `CostButton` takes: a Button for one action that declares what a mistake would
 *          cost (`cost`), and the cost picks how the person confirms it: `free` runs at once; `reversible` runs, then a
 *          toast offers `undo`; `unsaved` asks to be pressed again; `people` and `money` ask in an AlertDialog whose
 *          `confirm` words name who is reached or the amount; `irreversible` asks for `confirm.name` to be typed, then
 *          held. `reason` asks why first and hands the reason to `onAction` for the audit log; `isStepUpRequired`
 *          asks the person to prove who they are, through the product's `StepUpProvider`, before anything else.
 * Boundary: types only. One union per cost, so the words a cost needs are required by the type (an Undo for
 *           `reversible`, the dialog for `people`, `money` and `irreversible`, the name for `irreversible`) and a cost
 *           takes nothing it would ignore. The Button's own props pass through, bar the press handler, which the
 *           confirmation owns.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 2.2.1,
 *          3.3.4 and 4.1.3.
 */
import type { ActionDialog } from "#contracts/types/action-dialog.type";
import type { ActionUndo } from "#contracts/types/action-undo.type";
import type { ButtonContractProps } from "#contracts/types/button-contract-props.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** What every CostButton takes, whatever its cost. */
interface CostButtonBase extends Omit<ButtonContractProps, "children" | "onPress" | "action"> {
  /** The verb on the button, in the app's language: "Delete project". The confirmations repeat it. */
  readonly children: string;
  /**
   * The work, run once the person has confirmed, with the reason when `reason` asked for one. Return a promise for
   * work that takes time: the button, and the dialog that asked, show they are busy until it settles. A rejection is
   * the app's to report (a toast); a dialog then stays open so the person can try again or cancel.
   */
  readonly onAction: (reason?: string) => unknown;
  /** Asks why before the action runs, in a ReasonDialog (with the hold for `irreversible`); the reason reaches `onAction`. */
  readonly reason?: ReasonRule | undefined;
  /** True to ask the person to prove who they are again, through the nearest `StepUpProvider`, before it runs. */
  readonly isStepUpRequired?: boolean | undefined;
}

/** The props of each cost: what it needs, and nothing it would ignore. */
type CostButtonCost =
  | {
      /** Nothing is lost: it runs at once. */
      readonly cost: "free";
      readonly undo?: undefined;
      readonly armedLabel?: undefined;
      /** The words of the ReasonDialog, when `reason` asks for one. */
      readonly confirm?: ActionDialog | undefined;
    }
  | {
      /** It can be put back: it runs at once, then a toast offers Undo. */
      readonly cost: "reversible";
      /** The toast's message and the Undo that puts the change back. */
      readonly undo: ActionUndo;
      readonly armedLabel?: undefined;
      /** The words of the ReasonDialog, when `reason` asks for one. */
      readonly confirm?: ActionDialog | undefined;
    }
  | {
      /** Only the person's own unsaved work is lost: the button asks to be pressed again within four seconds. */
      readonly cost: "unsaved";
      readonly undo?: undefined;
      /** The label while armed: "Press again to discard". Defaults to the catalogue's "Press again to confirm". */
      readonly armedLabel?: string | undefined;
      /** The words of the ReasonDialog, when `reason` asks for one. */
      readonly confirm?: ActionDialog | undefined;
    }
  | {
      /** It reaches other people, or moves money: an AlertDialog asks, naming who is reached or the amount. */
      readonly cost: "people" | "money";
      readonly undo?: undefined;
      readonly armedLabel?: undefined;
      /** The dialog's words: the question and who is reached, or the amount and to whom. */
      readonly confirm: ActionDialog;
    }
  | {
      /** It cannot be undone: the person types `confirm.name`, then holds the button while it fills. */
      readonly cost: "irreversible";
      readonly undo?: undefined;
      readonly armedLabel?: undefined;
      /** The dialog's words, with the name the person must type. */
      readonly confirm: ActionDialog & { readonly name: string };
    };

/** Props shared by the web and native `CostButton`. */
export type CostButtonContractProps = CostButtonBase & CostButtonCost;
