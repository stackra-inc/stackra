/**
 * Stackra file contract:
 * Purpose: `WaitlistEntryResource`, the admin page of the sign-up waitlist (STA-3546): a filterable list of who is
 *          waiting and who was let in, the View page, Admit on a row, its View page and a selection, and an Invite
 *          form that lets an email sign up without waiting. Declared here, rendered by @stackra/panel.
 * Boundary: a declaration; gen runs each member once and records the tree in the manifest. Pages follow from
 *           `operations`: List and View are the standard reads gen writes (`identity.waitlist_entry.list@1` and
 *           `.get@1`, under `WaitlistEntryPermissions.read`), whose row is the model, so table and infolist keys are
 *           its paths; Create submits `InviteToSignupAction`, so the form's keys are paths of its input. Every button is
 *           in `actions`: the record id in `AdmitWaitlistEntryAction`'s input puts it on rows and the View page,
 *           `.bulk()` adds the bulk bar, and its L3 permission makes the panel confirm. Each owner sees only its own
 *           entries (the table's policy). No navigation entry here: the host places the page in its own menu (the
 *           people or access group). Labels are derived (`identity::resources.waitlist_entry.*`).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 3, 11, 13 and 16); ADR 0307 (rules 1 to 13); ADR 0164 as amended; ADR 0082
 *                     (API areas); STA-3546.
 */
import { ApiArea, SortDirection } from "@stackra/contracts";
import {
  type Actions,
  type Built,
  type Form,
  type FormNode,
  type Infolist,
  type InfolistNode,
  type PlacementNode,
  Resource,
  type Table,
  type TableNode,
} from "@stackra/panel";

import { AdmitWaitlistEntryAction } from "#node/actions/admit-waitlist-entry.action";
import { InviteToSignupAction } from "#node/actions/invite-to-signup.action";
import type { WaitlistEntry } from "#node/models/waitlist-entry.model";
import type { InviteToSignupInput } from "#node/schemas/invite-to-signup-input.schema";

/**
 * Buttons hide when the permission refuses; the run still decides.
 *
 * @example
 * describeResource(WaitlistEntryResource).table?.columns.map((column) => column.key);
 */
export class WaitlistEntryResource extends Resource<WaitlistEntry>({
  area: ApiArea.Admin,
  operations: { list: true, get: true, create: InviteToSignupAction },
}) {
  /**
   * The list: the email, the status badge from the enum, who was invited, oldest first. Only indexed paths sort or
   * filter (ADR 0307 rule 2): the status filter and the join time, both behind the owner column.
   */
  override table(t: Table<WaitlistEntry>): Built<TableNode> {
    return t
      .columns((c) => [
        c.from("email").copyable(),
        c.from("status"),
        c.from("invited"),
        c.from("admittedAt"),
        c.from("createdAt").sortable(),
      ])
      .filters((f) => [f.from("status")])
      .defaultSort("createdAt", SortDirection.Asc);
  }

  /** Invite: exactly the field of `InviteToSignupInput` a person fills in. */
  override form(f: Form<InviteToSignupInput>): Built<FormNode> {
    return f.fields((x) => [x.from("email")]);
  }

  /** The View page: the entry, when and by whom it was let in. */
  override infolist(i: Infolist<WaitlistEntry>): Built<InfolistNode> {
    return i.entries((e) => [
      e.from("email"),
      e.from("status"),
      e.from("invited"),
      e.from("admittedAt"),
      e.from("admittedBy"),
      e.from("createdAt"),
    ]);
  }

  /** Admit on a row, on the View page and for a selection; the record fills `entryId`. */
  override actions(a: Actions<WaitlistEntry, WaitlistEntry>): readonly Built<PlacementNode>[] {
    return [a.run(AdmitWaitlistEntryAction).bulk()];
  }
}
