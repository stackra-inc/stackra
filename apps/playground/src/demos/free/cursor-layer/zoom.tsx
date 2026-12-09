/**
 * Stackra file contract:
 * Purpose: the "zoom" demo of the web CursorLayer: the same surface points drawn at half zoom with a pan, as a canvas
 *          zoomed out would show them; the layer turns surface units into screen pixels.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. Names are data.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0270 (decision 6: cursors in surface units); STA-3422.
 */
import { CursorLayer, Surface, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { CURSOR_LAYER_KEYS } from "#src/demos/free/cursor-layer/cursor-layer-keys.constant";

/** The demo's keys. */
const K = CURSOR_LAYER_KEYS.cursor_layer;

/** Teammates' cursors in surface units (a 600 by 400 design). */
const CURSORS = [
  { id: "peer_layla", name: "ليلى أحمد", x: 120, y: 80, colorSlot: 1 },
  { id: "peer_omar", name: "Omar Khaled", x: 420, y: 260, colorSlot: 4 },
];

/** The CursorLayer demo: zoom. */
export default function Zoom() {
  const t = useCatalogueText(MESSAGES.en);
  // The caption sits under the canvas, not on it: a name tag over it would hide its words.
  return (
    <div className="grid w-full max-w-md gap-2">
      <CursorLayer cursors={CURSORS} viewport={{ x: 24, y: 16, zoom: 0.5 }} className="h-60 w-full">
        <Surface className="size-full">{null}</Surface>
      </CursorLayer>
      <Text type="small" tone="muted">
        {t(K.zoom, { zoom: 50 })}
      </Text>
    </div>
  );
}
