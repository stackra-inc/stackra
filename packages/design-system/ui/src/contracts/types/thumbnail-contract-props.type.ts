/**
 * Stackra file contract:
 * Purpose: the props every runtime's `Thumbnail` takes: the image, a blurred low-resolution placeholder, the
 *          accessible name, the size, the aspect ratio, how the image fits, the fallback icon, whether it is a
 *          first-paint image shown at once (`isPriority`, STA-3453), and when the browser loads it (`loading`,
 *          STA-3686).
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); design-system gap inventory row 12; WCAG 2.2
 *          SC 1.1.1.
 */
import type { Size } from "#contracts/enums/size.enum";
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** Props shared by the web and native `Thumbnail`. */
export interface ThumbnailContractProps {
  /** The image URL; the fallback icon shows while it is missing or after it fails to load. */
  readonly src?: string | undefined;
  /** A tiny image (a few pixels wide) drawn blurred until `src` loads, then faded out. */
  readonly placeholderSrc?: string | undefined;
  /** The accessible name; without it the thumbnail is decorative and hidden from assistive technology. */
  readonly alt?: string | undefined;
  /** The width: `sm` 40, `md` 64, `lg` 96 points. Defaults to `md`. */
  readonly size?: Size | undefined;
  /** Width over height. Defaults to 1, a square. */
  readonly aspectRatio?: number | undefined;
  /** `cover` crops to fill the box, `contain` letterboxes the whole image. Defaults to `cover`. */
  readonly fit?: "cover" | "contain" | undefined;
  /** The icon drawn with no image or a broken one. Defaults to the image icon, or the broken-image icon after an error. */
  readonly fallback?: IconSlot | undefined;
  /**
   * True for an image that must paint at once, such as a large picture above the fold: on the web it loads eagerly
   * (`loading="eager"`, `fetchpriority="high"`) and is fully opaque in the server's markup, so it paints before React
   * hydrates and does not delay the page's largest paint; on native it shows as soon as it loads, with no fade.
   * Off by default: images load lazily and fade in.
   */
  readonly isPriority?: boolean | undefined;
  /**
   * When the web browser loads the image: `"lazy"` waits until it nears the viewport, `"eager"` loads it at once,
   * such as the first picture of a hero above the fold. Defaults to `"lazy"`, or `"eager"` with `isPriority`, so
   * nothing changes for an existing screen. Unlike `isPriority` it does not raise the fetch priority or skip the
   * fade-in. Native images have no lazy loading, so React Native ignores it.
   */
  readonly loading?: "eager" | "lazy" | undefined;
}
