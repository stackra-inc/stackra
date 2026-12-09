/**
 * Stackra file contract:
 * Purpose: unit tests of the signer: signatures over `<name>@<version>:<integrity>` verify with node:crypto against
 *          the listed SPKI key, the keyid is npm's `SHA256:` form, rotated keys stay listed with their expiry, and
 *          `p1363ToDer` encodes high-bit and zero-led integers; the signing key is imported non-extractable and its
 *          public point is read from the PKCS#8 itself (STA-3976 F7).
 * Boundary: pure Web Crypto; keys generated per test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 9).
 */
import { createHash, createPublicKey, generateKeyPairSync, verify } from "node:crypto";

import { createSigner } from "#src/signing/create-signer";
import { p1363ToDer } from "#src/signing/p1363-to-der";
import { publicPointOfPkcs8 } from "#src/signing/public-point-of-pkcs8";

const newPem = () =>
  generateKeyPairSync("ec", { namedCurve: "P-256" })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();

describe("createSigner", () => {
  it("signs in npm's registry-signature format", async () => {
    const signer = await createSigner(newPem(), "2027-10-27T00:00:00.000Z", []);
    const [key] = signer.keys();
    const spki = Buffer.from(key?.key ?? "", "base64");
    expect(key).toEqual(
      expect.objectContaining({
        expires: "2027-10-27T00:00:00.000Z",
        keytype: "ecdsa-sha2-nistp256",
        keyid: `SHA256:${createHash("sha256").update(spki).digest("base64").replace(/=+$/, "")}`,
      }),
    );
    const { keyid, sig } = await signer.sign("@stackra/core", "1.0.0", "sha512-abc");
    expect(keyid).toBe(key?.keyid);
    const publicKey = createPublicKey({ key: spki, format: "der", type: "spki" });
    expect(
      verify(
        "sha256",
        Buffer.from("@stackra/core@1.0.0:sha512-abc"),
        publicKey,
        Buffer.from(sig, "base64"),
      ),
    ).toBe(true);
  });

  it("keeps rotated keys listed", async () => {
    const old = await createSigner(newPem(), null, []);
    const oldKey = old.keys()[0];
    const signer = await createSigner(newPem(), null, [
      { key: oldKey?.key ?? "", expires: "2026-10-27T00:00:00.000Z" },
    ]);
    expect(signer.keys().map((key) => [key.keyid, key.expires])).toEqual([
      [signer.keys()[0]?.keyid, null],
      [oldKey?.keyid, "2026-10-27T00:00:00.000Z"],
    ]);
  });
});

describe("p1363ToDer", () => {
  it("pads a high-bit integer and strips leading zeros", () => {
    const raw = new Uint8Array(64);
    raw[0] = 0x80;
    raw[63] = 0x01;
    const der = p1363ToDer(raw);
    expect([...der.subarray(0, 5)]).toEqual([0x30, 0x26, 0x02, 0x21, 0x00]);
    expect([...der.subarray(-3)]).toEqual([0x02, 0x01, 0x01]);
  });
});

describe("the signing key is non-extractable (STA-3976 F7)", () => {
  it("imports the PKCS#8 key with extractable false and lists the same public key node derives", async () => {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const imports = vi.spyOn(crypto.subtle, "importKey");
    const signer = await createSigner(pem, null, []);
    const pkcs8Imports = imports.mock.calls.filter(([format]) => format === "pkcs8");
    // The PKCS#8 node writes carries its public point, so the private key is imported once, non-extractable.
    expect(pkcs8Imports).toHaveLength(1);
    expect(pkcs8Imports[0]?.[3]).toBe(false);
    imports.mockRestore();
    const spki = pair.publicKey.export({ type: "spki", format: "der" });
    expect(signer.keys()[0]?.key).toBe(Buffer.from(spki).toString("base64"));
  });

  it("reads the public point from a PKCS#8 key, and none from bytes that are not one", () => {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const der = new Uint8Array(pair.privateKey.export({ type: "pkcs8", format: "der" }));
    const jwk = pair.publicKey.export({ format: "jwk" });
    const point = publicPointOfPkcs8(der);
    expect(point?.[0]).toBe(4);
    expect(Buffer.from(point?.slice(1, 33) ?? []).toString("base64url")).toBe(jwk.x);
    expect(Buffer.from(point?.slice(33) ?? []).toString("base64url")).toBe(jwk.y);
    expect(publicPointOfPkcs8(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x00]))).toBeNull();
    expect(publicPointOfPkcs8(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(publicPointOfPkcs8(der.slice(0, 20))).toBeNull();
  });
});
