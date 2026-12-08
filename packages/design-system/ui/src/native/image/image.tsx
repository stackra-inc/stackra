/**
 * Stackra file contract:
 * Purpose: the native `Image`: a picture as wide as its container at `aspectRatio` (16 / 9 by default), with the
 *          container radius and an optional caption. It is the Thumbnail stretched to the width, so it blurs up from
 *          `placeholderSrc`, fades in and falls back to an icon the same way. `isZoomable` makes it a button
 *          ("Open <alt>") that opens it full size in the Lightbox.
 * Boundary: no loading logic of its own (Thumbnail's; `isPriority` and `loading` pass through, STA-3453 and
 *           STA-3686; React Native has no lazy loading, so the native Thumbnail ignores `loading`). Decorative unless
 *           `alt` names it; a zoomable image needs `alt`, which then names its button.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); WCAG 2.2 SC 1.1.1 and 4.1.2; STA-1371 (gap build, owner approval
 *          2026-10-31).
 */
import { useState, type ReactElement } from "react";
import { Pressable, View } from "react-native";

import { MEDIA_KEYS } from "#core/constants/media-keys.constant";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { useUiText } from "#react/hooks/use-ui-text";
import type { ImageProps } from "#native/image/image.props";
import { Lightbox } from "#native/lightbox/lightbox";
import { Text } from "#native/text/text";
import { Thumbnail } from "#native/thumbnail/thumbnail";

/** The container radius, over the Thumbnail's own. */
const RADIUS = "rounded-[var(--radius-container)]";

/** A fluid picture with a placeholder, a fallback, a caption and an optional zoom. */
export function Image({
  src,
  placeholderSrc,
  alt,
  aspectRatio = 16 / 9,
  fit,
  fallback,
  caption,
  isZoomable,
  isPriority,
  loading,
  className,
}: ImageProps): ReactElement {
  const t = useUiText();
  const [isOpen, setOpen] = useState(false);
  const zoomed = isZoomable && src && alt ? { src, alt } : undefined;
  const picture = (
    <Thumbnail
      {...omitUndefined({ src, placeholderSrc, fit, fallback, isPriority, loading })}
      {...(zoomed ? {} : omitUndefined({ alt }))}
      aspectRatio={aspectRatio}
      className={RADIUS}
      style={{ width: "100%" }}
    />
  );
  return (
    <View className={`w-full gap-2 ${className ?? ""}`}>
      {zoomed ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={t(MEDIA_KEYS.ui.gallery.open, { name: zoomed.alt })}
          onPress={() => setOpen(true)}
          className="active:opacity-80"
        >
          {picture}
        </Pressable>
      ) : (
        picture
      )}
      {caption ? (
        <Text type="small" tone="muted">
          {caption}
        </Text>
      ) : null}
      {zoomed ? (
        <Lightbox
          images={[{ id: zoomed.src, ...zoomed, ...omitUndefined({ caption }) }]}
          label={zoomed.alt}
          isOpen={isOpen}
          onOpenChange={setOpen}
        />
      ) : null}
    </View>
  );
}
