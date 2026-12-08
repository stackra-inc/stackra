/**
 * Stackra file contract:
 * Purpose: the "invited" demo of the native Store account connection: a Google Play invite half done, with the
 *          publishing service account's e-mail to copy, one app reached and one still missing.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Every word comes from the `ui` catalogue; the e-mail and package names are ids, not words.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0310 (decision 6); STA-3666.
 */
import { useState } from "react";
import { StoreAccountConnection } from "@stackra/ui/native";

/** Store account connection: Invited. */
export default function Invited() {
  const [isSent, setSent] = useState(false);
  return (
    <StoreAccountConnection
      store="google_play"
      status="invited"
      nextStep={isSent ? "play_grant_apps" : "play_open_users"}
      steps={[
        { step: "play_open_users", actor: "member", isDone: isSent },
        {
          step: "play_invite_email",
          actor: "member",
          copy: "publisher@acme-publish.iam.gserviceaccount.com",
          isDone: isSent,
        },
        { step: "play_grant_apps", actor: "member", isDone: isSent },
        { step: "play_send_invite", actor: "member", isDone: isSent },
        { step: "check_connection", actor: "member", isDone: false },
      ]}
      {...(isSent ? { missingApps: ["com.acme.shop"] } : {})}
      onMarkSent={() => setSent(true)}
      onCheck={() => setSent(true)}
    />
  );
}
