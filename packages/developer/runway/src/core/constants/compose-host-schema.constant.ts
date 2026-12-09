/**
 * Stackra file contract:
 * Purpose: `COMPOSE_HOST_SCHEMA`, one entry of the root runway's `targets.compose.hosts`, keyed by environment: the
 *          Docker host that environment's services ship to over SSH (STA-3273). `address` is the host's DNS name or IP
 *          address, `user` the SSH user the deploy signs in as, `port` the SSH port (22 when absent), `hostKey` the
 *          host's public SSH key as its `.pub` file holds it (`<type> <base64>`, a trailing comment allowed), so the
 *          deploy trusts that key and no other, and `directory` the absolute folder the host keeps each project's
 *          folders under (`/srv/stackra` when absent).
 * Boundary: validation only, no defaults (`composeHostOf` applies them). Every value is public: a host key is a public
 *           key, and the private key the deploy signs in with is never runway data (the deploy job's SSH agent holds
 *           it, ADR 0173). The patterns keep each value from being read as an SSH option or as more than one shell
 *           word: no value starts with `-`, and none holds a space, a quote or `@` where it would split.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0352 (decision 3); ADR 0173 (names only); STA-3273.
 */
import { z } from "zod";

/** A DNS name, an IPv4 address or an IPv6 address: starts with a letter or digit, then letters, digits, `.`, `:`, `-`. */
const ADDRESS = /^[A-Za-z0-9][A-Za-z0-9.:-]{0,252}$/;

/** A Linux user name. */
const USER = /^[a-z_][a-z0-9_-]{0,31}$/;

/** An OpenSSH public key: its type, its base64 body, and an optional comment with no space in it. */
const HOST_KEY =
  /^(?:ssh-ed25519|ecdsa-sha2-nistp256|ecdsa-sha2-nistp384|ecdsa-sha2-nistp521|ssh-rsa) [A-Za-z0-9+/]+={0,3}(?: \S+)?$/;

/** An absolute folder whose every part starts with a letter, a digit or `_` (no `.`, `..` or hidden part). */
const DIRECTORY = /^(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)+$/;

/** One environment's Docker host. */
export const COMPOSE_HOST_SCHEMA = z.strictObject({
  address: z.string().regex(ADDRESS, "Expected the host's DNS name or IP address"),
  user: z.string().regex(USER, "Expected the SSH user's name, such as deploy"),
  port: z.int().min(1).max(65_535).optional(),
  hostKey: z
    .string()
    .regex(
      HOST_KEY,
      "Expected the host's public SSH key as its .pub file holds it, such as ssh-ed25519 AAAAC3Nz…",
    ),
  directory: z
    .string()
    .regex(DIRECTORY, "Expected an absolute folder such as /srv/stackra, with no . or .. part")
    .optional(),
});
