/**
 * Stackra file contract:
 * Purpose: `whiteLabelAccountProblems(input)`, ADR 0545 decision 6 for one white-label build: every reason the build
 *          may not publish under the store accounts it was given. Under the platform's (Figentra's) accounts: an App
 *          Store account always, and a Google Play account while the product's `whiteLabel.platform.playMemberBinaries`
 *          is off (the default). Under the member's own accounts (`owner: "scope"`): the Connection is missing from the
 *          vault; the App Store Connection's Apple team is unknown or is one of the platform's teams; the member's
 *          legal entity is not named; the listing's seller or copyright does not name it; or a distinctness question
 *          has no recorded answer.
 * Boundary: reads only what it is given (the parsed runway entry, the variant, the accounts) and asks the store
 *           connection port (`MobileConnectionLookup`) once per own account, so it writes nothing and runs no command.
 *           It returns the problems; `runMobileJob` throws them as one refusal (`whiteLabelRefusalOf`) before any
 *           checkout or write. The platform's team ids and the questions are runway data (`whiteLabel.platform`,
 *           `whiteLabel.distinctness`), with `WHITE_LABEL_DISTINCTNESS_DEFAULTS` as the only default.
 * Runtime: node
 * Governing contract: ADR 0545 (decisions 1, 3, 4 and 6, and enforcement); ADR 0439 (decision 8); STA-3734; STA-3666.
 */
import { WHITE_LABEL_DISTINCTNESS_DEFAULTS } from "#node/constants/white-label-distinctness-defaults.constant";
import type { MobileConnectionLookup } from "#node/types/mobile-connection-lookup.type";
import type { MobileStoreAccount } from "#node/types/mobile-store-account.type";
import type { WhiteLabelAccountCheck } from "#node/types/white-label-account-check.type";

/** `text` folded for a name comparison: trimmed, inner white space collapsed, case ignored. */
const fold = (text: string): string => text.trim().replaceAll(/\s+/g, " ").toLocaleLowerCase("en");

/** Whether `value` holds more than white space. */
const isSet = (value: string | undefined): value is string =>
  value !== undefined && value.trim() !== "";

/**
 * The platform-account problems: a member-branded binary never publishes under Figentra's App Store account, nor
 * under its Google Play account while the product's setting is off.
 */
function platformProblems(check: WhiteLabelAccountCheck): string[] {
  const problems: string[] = [];
  const playAllowed = check.entry.whiteLabel?.platform?.playMemberBinaries === true;
  for (const account of check.stores) {
    if (account.owner !== "platform") continue;
    if (account.store === "app_store") {
      problems.push(
        `app_store: a member's branded app never publishes under the platform's App Store account "${account.account}" (Apple guidelines 4.2.6 and 4.3). Connect the member's own App Store Connect key, or add the member to the product's picker app, which builds without a variant`,
      );
    } else if (!playAllowed) {
      problems.push(
        `google_play: a member's branded app does not publish under the platform's Google Play account "${account.account}" while ${check.at}.whiteLabel.platform.playMemberBinaries is off. Connect the member's own Google Play service account, or add the member to the product's picker app`,
      );
    }
  }
  return problems;
}

/**
 * The member-record problems of an own-account build: the legal entity, the listing's seller and copyright, and the
 * distinctness answers. Asked once per build, whatever the number of own stores.
 */
function memberProblems(check: WhiteLabelAccountCheck): string[] {
  const problems: string[] = [];
  const { variant, entry } = check;
  const legalName = variant.member?.legalName;
  const listing = variant.listing ?? {};
  if (!isSet(legalName)) {
    problems.push(
      "member: record the member's legal entity, the seller of record of its own app (variant.member.legalName)",
    );
  } else {
    // The seller of record is the member, never the platform or a trading name that hides the legal entity.
    if (!isSet(listing.seller) || fold(listing.seller) !== fold(legalName)) {
      problems.push(
        `listing: the store listing must name the member "${legalName}" as the seller (variant.listing.seller)`,
      );
    }
    if (!isSet(listing.copyright) || !fold(listing.copyright).includes(fold(legalName))) {
      problems.push(
        `listing: the listing's copyright must name the member "${legalName}" (variant.listing.copyright)`,
      );
    }
  }
  // The product's own questions replace the defaults; each needs a non-blank recorded answer.
  const questions = entry.whiteLabel?.distinctness ?? WHITE_LABEL_DISTINCTNESS_DEFAULTS;
  const answers = listing.distinctness ?? {};
  const unanswered = questions.filter((question) => !isSet(answers[question]));
  if (unanswered.length > 0) {
    problems.push(
      `distinctness: record the member's answers to ${unanswered.join(", ")} (variant.listing.distinctness)`,
    );
  }
  return problems;
}

/**
 * The connection problems of one own-account store: the Connection must be in the vault and, for App Store
 * Connect, belong to a known Apple team that is not one of the platform's.
 */
async function connectionProblems(
  check: WhiteLabelAccountCheck,
  account: Extract<MobileStoreAccount, { owner: "scope" }>,
  lookup: MobileConnectionLookup,
  platformTeams: ReadonlySet<string>,
): Promise<string[]> {
  const facts = await lookup({
    scope: check.variant.scope,
    store: account.store,
    connection: account.connection,
  });
  if (facts === null) {
    return [
      `${account.store}: the scope's Connection "${account.connection}" is not in the vault (never added, or revoked); connect the member's own account again`,
    ];
  }
  if (account.store !== "app_store") return [];
  const team = facts.team?.trim().toUpperCase();
  if (team === undefined || team === "") {
    return [
      `app_store: the Connection "${account.connection}" names no Apple team, so it cannot be told apart from the platform's; check the connection again`,
    ];
  }
  // Fail closed: with no platform team named, no team can be told apart from the platform's.
  if (platformTeams.size === 0) {
    return [
      `app_store: name the platform's Apple team ids in ${check.at}.whiteLabel.platform.appleTeams (or the app's identity.ios.team), so a member's Connection can be told apart from them`,
    ];
  }
  if (platformTeams.has(team)) {
    return [
      `app_store: the Connection "${account.connection}" belongs to the platform's Apple team ${team}; a member's own app publishes under the member's own team`,
    ];
  }
  return [];
}

/**
 * Every ADR 0545 reason `check`'s build may not run, in a stable order (platform accounts, then each own store's
 * Connection, then the member's record); empty when it may.
 *
 * @example
 * await whiteLabelAccountProblems({ entry, at: "mobile.shopper", variant, stores, buildOnly: false, connections });
 * // ['app_store: a member\'s branded app never publishes under the platform\'s App Store account "figentra" …']
 */
export async function whiteLabelAccountProblems(check: WhiteLabelAccountCheck): Promise<string[]> {
  const problems = platformProblems(check);
  const own = check.stores.filter(
    (account): account is Extract<MobileStoreAccount, { owner: "scope" }> =>
      account.owner === "scope",
  );
  // A build-only run submits later; the submit step checks the accounts it publishes under.
  if (own.length === 0 || check.buildOnly) return problems;

  const lookup = check.connections;
  if (lookup === undefined) {
    problems.push(
      `connections: a build under the member's own ${own.map((account) => account.store).join(" and ")} account needs the store connection lookup (pass \`connections\`)`,
    );
  } else {
    // The platform's teams: those the product lists, plus the team its own app is signed with.
    const platformTeams = new Set(
      [...(check.entry.whiteLabel?.platform?.appleTeams ?? []), check.entry.identity?.ios?.team]
        .filter(isSet)
        .map((team) => team.trim().toUpperCase()),
    );
    for (const account of own) {
      problems.push(...(await connectionProblems(check, account, lookup, platformTeams)));
    }
  }
  problems.push(...memberProblems(check));
  return problems;
}
