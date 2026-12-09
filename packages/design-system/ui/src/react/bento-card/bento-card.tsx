/**
 * Stackra file contract:
 * Purpose: the web `BentoCard`: one card of a marketing bento grid: a heading, one or two lines, up to two pill links,
 *          and a live widget at the bottom, over optional dithered art; on the kit's `lg` radius (6 px, owner Q2). With
 *          `brand` it draws in a product's own theme; with `span={2}` it takes both columns of the grid from `md` up.
 * Boundary: an `article` named by its heading. The links are React Aria links drawn as HeroUI buttons, so they keep
 *           link semantics. The art is decoration (DitherArt is hidden from assistive tech). No text sits on the art,
 *           whose pixels set no contrast a reader can count on (axe measured 1.3:1 under the media's label in dark,
 *           STA-3866): the art fills the card below the heading and lines, and the media over it stands on the
 *           card's surface.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3, decision 5: adapted form); ADR 0060 (right-to-left); STA-2041 (owner Q2).
 */
import { buttonVariants, cn } from "@heroui/react";
import { type ReactElement, type ReactNode, useId } from "react";
import { Link } from "react-aria-components";

import type { BentoCardProps } from "#react/bento-card/bento-card.props";
import { DitherArt } from "#react/dither-art/dither-art";
import { Heading } from "#react/heading/heading";
import { useThemeStyle } from "#react/hooks/use-theme-style";
import { Text } from "#react/text/text";

/** The media at the bottom of the card; over art it stands on the card's surface, so its words keep their contrast. */
function mediaOf(
  media: ReactNode,
  bleed: "none" | "bottom" | "full",
  isOverArt: boolean,
): ReactElement | null {
  if (media == null) return null;
  return (
    <div
      data-slot="bento-card-media"
      data-bleed={bleed}
      className={cn(
        "relative mt-auto",
        bleed === "none" && "px-6 pb-6",
        bleed === "bottom" && "px-6",
      )}
    >
      {isOverArt ? (
        <div
          className={cn(
            "bg-surface",
            bleed === "none" && "rounded-[var(--radius-lg)] p-3",
            bleed === "bottom" && "rounded-t-[var(--radius-lg)]",
          )}
        >
          {media}
        </div>
      ) : (
        media
      )}
    </div>
  );
}

/** A card of a marketing bento grid. */
export function BentoCard({
  title,
  headingLevel = 3,
  description,
  actions,
  media,
  mediaBleed = "bottom",
  art,
  brand,
  span = 1,
  className,
}: BentoCardProps): ReactElement {
  const titleId = useId();
  const style = useThemeStyle(brand);
  return (
    <article
      aria-labelledby={titleId}
      data-slot="bento-card"
      data-span={span}
      {...(brand ? { "data-brand": brand.name } : {})}
      style={style}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface text-foreground",
        span === 2 && "md:col-span-2",
        className,
      )}
    >
      <div className="relative flex flex-col gap-2 p-6">
        <Heading level={headingLevel} type="h4" id={titleId}>
          {title}
        </Heading>
        {description == null ? null : <Text tone="muted">{description}</Text>}
        {actions && actions.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {actions.slice(0, 2).map((action) => (
              <Link
                key={action.id}
                href={action.href}
                className={
                  cn(
                    buttonVariants({
                      variant: action.variant === "primary" ? "primary" : "secondary",
                      size: "sm",
                    }),
                    "rounded-[var(--radius-pill)]",
                  ) ?? ""
                }
              >
                {action.label}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      {/* The art fills the room under the text, faded toward the top by default, and the media sits over it. */}
      {art ? (
        <div data-slot="bento-card-art" className="relative flex min-h-16 flex-1 flex-col">
          <DitherArt mask="top" {...art} className={cn("absolute inset-0", art.className)} />
          {mediaOf(media, mediaBleed, true)}
        </div>
      ) : (
        mediaOf(media, mediaBleed, false)
      )}
    </article>
  );
}
