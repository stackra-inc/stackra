/**
 * Stackra file contract:
 * Purpose: the "follow" demo of the web PresenceBar: each teammate is a button; pressing one follows them, as a studio
 *          would scroll to their cursor.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Names are data, never translated.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3422.
 */
import { useState } from "react";
import { PresenceBar, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { PRESENCE_BAR_KEYS } from "#src/demos/free/presence-bar/presence-bar-keys.constant";

/** The demo's keys. */
const K = PRESENCE_BAR_KEYS.presence_bar;

/** The teammates in the design (names are data, never translated). */
const TEAM = [
  { id: "usr_layla", name: "ليلى أحمد" },
  { id: "usr_omar", name: "Omar Khaled", status: "idle" as const },
  { id: "usr_ada", name: "Ada Lovelace" },
];

/** The PresenceBar demo: follow. */
export default function Follow() {
  const t = useCatalogueText(MESSAGES.en);
  const [followed, setFollowed] = useState<string | undefined>(undefined);
  const person = TEAM.find((member) => member.id === followed);
  return (
    <div className="grid gap-3">
      <PresenceBar members={TEAM} label={t(K.label)} size="md" onMemberPress={setFollowed} />
      <Text type="small" tone="muted" aria-live="polite">
        {person ? t(K.following, { name: person.name }) : t(K.following_none)}
      </Text>
    </div>
  );
}
