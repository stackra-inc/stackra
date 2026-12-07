/**
 * Stackra file contract:
 * Purpose: `PollCustomHostnameOutput`, what `tenancy.custom_hostname.poll@1` answers: the hostname, where it stands at
 *          the provider and the TXT records still to add (STA-3549).
 * Boundary: a shape class in its own file. The state is one of `CustomHostnameState`'s codes the provider can see;
 *           `records` is empty once the hostname is active. Public DNS values only, never a token. It registers its
 *           schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0276; STA-3549.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { DnsTxtRecordPurpose } from "#core/enums/dns-txt-record-purpose.enum";
import type { DnsTxtRecordLine } from "#node/schemas/dns-txt-record-line.schema";

/**
 * The hostname after one poll.
 *
 * @example
 * return PollCustomHostnameOutput.create({ customHostnameId, hostname, state, records });
 */
export class PollCustomHostnameOutput extends Schema {
  /** The provider's id of the custom hostname. */
  customHostnameId!: string;

  /** The host name, such as `shop.acme.example`. */
  hostname!: string;

  /** Where the hostname stands; poll again until `active` or `failed`. */
  state!: CustomHostnameState;

  /** The TXT records still to add; empty once active. */
  records!: DnsTxtRecordLine[];
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    PollCustomHostnameOutput,
    z.object({
      customHostnameId: z.string().min(1),
      hostname: z.string(),
      state: z.enum(Enum.values(CustomHostnameState)),
      records: z.array(
        z.object({
          purpose: z.enum(Enum.values(DnsTxtRecordPurpose)),
          name: z.string().min(1),
          value: z.string().min(1),
        }),
      ),
    }),
  ],
]);
