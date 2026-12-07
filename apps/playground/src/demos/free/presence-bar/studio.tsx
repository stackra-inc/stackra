/**
 * Stackra file contract:
 * Purpose: the "studio" demo of the web PresenceBar: a design studio's toolbar with five teammates (one idle, one away,
 *          two more behind the count), the "Show cursors" switch and the app's own Share button.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Names are data, never translated.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3422.
 */
import { useState } from "react";
import { Button, PresenceBar, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { PRESENCE_BAR_KEYS } from "#src/demos/free/presence-bar/presence-bar-keys.constant";

/** The demo's keys. */
const K = PRESENCE_BAR_KEYS.presence_bar;

/** The teammates in the design (names are data, never translated). */
const TEAM = [
  { id: "usr_layla", name: "ليلى أحمد" },
  { id: "usr_omar", name: "Omar Khaled", status: "idle" as const },
  { id: "usr_sara", name: "Sara Nasser" },
  { id: "usr_yousef", name: "يوسف العتيبي", status: "away" as const },
  { id: "usr_mona", name: "Mona Saleh" },
  { id: "usr_ada", name: "Ada Lovelace" },
  { id: "usr_khalid", name: "خالد الحربي" },
];

/** The PresenceBar demo: studio. */
export default function Studio() {
  const t = useCatalogueText(MESSAGES.en);
  const [isCursorsShown, setIsCursorsShown] = useState(true);
  return (
    <div className="grid gap-3">
      <PresenceBar
        members={TEAM}
        label={t(K.label)}
        isCursorsShown={isCursorsShown}
        onCursorsShownChange={setIsCursorsShown}
      >
        <Button size="sm">{t(K.share)}</Button>
      </PresenceBar>
      <Text type="small" tone="muted">
        {t(isCursorsShown ? K.cursors_on : K.cursors_off)}
      </Text>
    </div>
  );
}
