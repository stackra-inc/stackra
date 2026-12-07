/**
 * Stackra file contract:
 * Purpose: the "zoom" demo of the native CursorLayer: the same surface points drawn at half zoom with a pan, as a
 *          zoomed-out canvas would show them; the layer turns surface units into screen points.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. Names are data.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0310 (decision 6); ADR 0270
 *          (decision 6: cursors in surface units); STA-3422.
 */
import { CursorLayer, Surface, Text, useCatalogueText } from "@stackra/ui/native";

import { MESSAGES } from "#src/constants/messages.constant";
import { CURSOR_LAYER_DEMO_KEYS } from "#src/demos/free/cursor-layer/cursor-layer-demo-keys.constant";

/** The demo's keys. */
const K = CURSOR_LAYER_DEMO_KEYS.demo_free.cursor_layer.zoom;

/** Teammates' cursors in surface units (a 500 by 360 design). */
const CURSORS = [
  { id: "peer_layla", name: "ليلى أحمد", x: 100, y: 80, colorSlot: 1 },
  { id: "peer_omar", name: "Omar Khaled", x: 360, y: 240, colorSlot: 4 },
];

/** The CursorLayer demo: zoom. */
export default function Zoom() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <CursorLayer cursors={CURSORS} viewport={{ x: 16, y: 12, zoom: 0.5 }} className="h-56 w-full">
      <Surface className="size-full">
        <Text type="small" tone="muted" className="p-3">
          {t(K.zoom, { zoom: 50 })}
        </Text>
      </Surface>
    </CursorLayer>
  );
}
