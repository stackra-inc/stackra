/**
 * Stackra file contract:
 * Purpose: the "studio" demo of the native PresenceBar: a design studio's toolbar with teammates (one idle, one away,
 *          two behind the count), the "Show cursors" switch and the app's own Share button.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Names are data, never translated.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0310 (decision 6); STA-3422.
 */
import { useState } from "react";
import { Button, PresenceBar, Text, useCatalogueText } from "@stackra/ui/native";
import { View } from "react-native";

import { MESSAGES } from "#src/constants/messages.constant";
import { PRESENCE_BAR_DEMO_KEYS } from "#src/demos/free/presence-bar/presence-bar-demo-keys.constant";

/** The demo's keys. */
const K = PRESENCE_BAR_DEMO_KEYS.demo_free.presence_bar.studio;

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
    <View className="gap-3">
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
    </View>
  );
}
