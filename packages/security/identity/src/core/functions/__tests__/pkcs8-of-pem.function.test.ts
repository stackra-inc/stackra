/**
 * Stackra file contract:
 * Purpose: unit tests of `pkcs8Of`: a PKCS#8 PEM decodes to the same DER Node exports; a PKCS#1 PEM (what a ZITADEL key
 *          file holds) is wrapped into PKCS#8 bytes equal to Node's own PKCS#8 export of that key, which Web Crypto
 *          imports; anything else answers `undefined`.
 * Boundary: test only; the key pair is generated here and thrown away.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 5208; RFC 8017; STA-3567.
 */
import { generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "@stackra/testing";

import { pkcs8Of } from "#core/functions/pkcs8-of-pem.function";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PKCS8_DER = new Uint8Array(privateKey.export({ type: "pkcs8", format: "der" }));

describe(pkcs8Of, () => {
  it("decodes a PKCS#8 PEM as it is", () => {
    expect(pkcs8Of(String(privateKey.export({ type: "pkcs8", format: "pem" })))).toEqual(PKCS8_DER);
  });

  it("wraps a PKCS#1 PEM into the same PKCS#8 bytes, which Web Crypto imports", async () => {
    const der = pkcs8Of(String(privateKey.export({ type: "pkcs1", format: "pem" })));
    expect(der).toEqual(PKCS8_DER);
    const key = await crypto.subtle.importKey(
      "pkcs8",
      der ?? new Uint8Array(),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    expect(key.type).toBe("private");
  });

  it("answers undefined for anything else", () => {
    for (const text of [
      "",
      "BEGIN RSA throwaway",
      "-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----",
      "-----BEGIN PRIVATE KEY-----\n!!!\n-----END PRIVATE KEY-----", // gitleaks:allow -- reason: no key, a malformed armour the function must refuse
      "-----BEGIN PRIVATE KEY-----\n\n-----END PRIVATE KEY-----",
    ])
      expect(pkcs8Of(text)).toBeUndefined();
  });
});
