/**
 * Stackra file contract:
 * Purpose: `PostgresTenantProfileDriver`, the server's `postgres` driver of `TenantProfile`: the active tenant's profile
 *          in `tenancy.profiles`, through `ProfileService`.
 * Boundary: acts on the running call's tenant only (`withTenant`); outside one it refuses (`tenant_required`) before any
 *           read or write, and row security hides every other tenant's profile besides. It validates a change before
 *           writing: a name is trimmed and 1 to 200 characters; a registered name is at most 200 (empty clears it); a
 *           logo is an `http(s)` URL of at most 2048 characters or null; a locale is BCP 47 (stored canonical); a time
 *           zone is one the runtime knows. A change that names no field answers the profile unchanged.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3 and 6, second slice); ADR 0260 (client ports); ADR 0239.
 */
import { Driver } from "@stackra/container";

import { TenantProfile } from "#contracts/ports/tenant-profile.port";
import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import { runningTenant } from "#node/functions/running-tenant.function";
import type { ProfileService } from "#node/services/profile.service";
import type { ProfileChanges } from "#node/types/profile-changes.type";

/** The longest name and registered name. */
const NAME_MAX = 200;

/** The longest logo URL. */
const URL_MAX = 2048;

/** `name` trimmed, when it is 1 to 200 characters. */
function nameOf(name: string): string {
  const trimmed = name.trim();
  if (trimmed === "" || trimmed.length > NAME_MAX)
    throw new RangeError(`A tenant's name is 1 to ${NAME_MAX} characters`);
  return trimmed;
}

/** `legalName` trimmed, or null when empty. */
function legalNameOf(legalName: string): string | null {
  const trimmed = legalName.trim();
  if (trimmed.length > NAME_MAX)
    throw new RangeError(`A registered name is at most ${NAME_MAX} characters`);
  return trimmed === "" ? null : trimmed;
}

/** `url` parsed, or `undefined` when it is not an absolute URL. */
function parsedUrl(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

/** `url` when it is an `http(s)` URL of at most 2048 characters, or null. */
function logoOf(url: string | null): string | null {
  if (url === null) return null;
  const protocol = parsedUrl(url)?.protocol;
  if ((protocol !== "https:" && protocol !== "http:") || url.length > URL_MAX)
    throw new RangeError(`A logo is an http(s) URL of at most ${URL_MAX} characters`);
  return url;
}

/** `locale` in its canonical BCP 47 form. */
function localeOf(locale: string): string {
  // Intl refuses a malformed tag with a RangeError; an empty list means no tag at all
  const [canonical] = Intl.getCanonicalLocales(locale);
  if (canonical === undefined) throw new RangeError("A locale is a BCP 47 tag");
  return canonical;
}

/** `timeZone` when the runtime knows it. */
function timeZoneOf(timeZone: string): string {
  // Intl refuses an unknown zone with a RangeError, so reaching the return means the runtime knows it
  Intl.DateTimeFormat("en", { timeZone });
  return timeZone;
}

/** The validated changes `input` names; empty when it names none. */
function changesOf(input: Parameters<TenantProfile["update"]>[0]): ProfileChanges {
  return {
    ...(input.name === undefined ? {} : { name: nameOf(input.name) }),
    ...(input.legalName === undefined ? {} : { legalName: legalNameOf(input.legalName) }),
    ...(input.logo === undefined
      ? {}
      : { logoLight: logoOf(input.logo.light), logoDark: logoOf(input.logo.dark) }),
    ...(input.defaultLocale === undefined ? {} : { defaultLocale: localeOf(input.defaultLocale) }),
    ...(input.timeZone === undefined ? {} : { timeZone: timeZoneOf(input.timeZone) }),
  };
}

/**
 * The active tenant's profile in Postgres.
 * @example
 * await tenancy.withTenant(actor, () => profile.update({ name: "Acme Academy" }));
 */
export class PostgresTenantProfileDriver extends Driver(TenantProfile) {
  /** The profile rows. */
  private readonly profiles: ProfileService;

  /**
   * @param profiles - the model service over `tenancy.profiles`.
   */
  constructor(profiles: ProfileService) {
    super();
    this.profiles = profiles;
  }

  /**
   * The active tenant's profile (`TenantProfile.get`).
   * @throws TenantRequiredError outside a tenant's call.
   * @throws NotFoundError when the tenant has no profile.
   */
  async get(): Promise<TenantProfileView> {
    runningTenant();
    return this.profiles.current();
  }

  /**
   * Changes the given fields and answers the profile as it now is (`TenantProfile.update`).
   * @throws TenantRequiredError outside a tenant's call.
   * @throws RangeError when a field is not valid; nothing is written.
   * @throws NotFoundError when the tenant has no profile.
   */
  async update(input: Parameters<TenantProfile["update"]>[0]): Promise<TenantProfileView> {
    runningTenant();
    const changes = changesOf(input);
    return Object.keys(changes).length === 0
      ? this.profiles.current()
      : this.profiles.change(changes);
  }
}
