/**
 * Stackra file contract:
 * Purpose: the "verified" demo of the web Store account connection: an App Store account that passed its check, with
 *          the apps it covers; Disconnect turns it revoked and Connect again starts over.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Every word comes from the `ui` catalogue; the bundle ids are ids, not words.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3666.
 */
import { useState } from "react";
import { StoreAccountConnection } from "@stackra/ui/react";

/** Store account connection: Verified. */
export default function Verified() {
  const [status, setStatus] = useState<"verified" | "revoked" | "not_connected">("verified");
  return (
    <StoreAccountConnection
      className="max-w-xl"
      store="app_store"
      status={status}
      apps={["com.acme.field", "com.acme.shop"]}
      onCheck={() => setStatus("verified")}
      onDisconnect={() => setStatus("revoked")}
      onStart={() => setStatus("not_connected")}
    />
  );
}
