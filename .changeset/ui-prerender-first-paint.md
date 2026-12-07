---
"@stackra/ui": patch
---

Prerendered pages now hydrate with a `MediaPlayer` or a `DataView`, and an `Image` can paint before hydration
(STA-3479, STA-3453). The web `MediaPlayer` and `DataView` read whether the page may go full screen through a new
internal hook, `useFullscreenEnabled`, which answers `false` on the server and while hydrating; before, they read
`document.fullscreenEnabled` while rendering, so the browser's first render drew a full-screen button the server had
not drawn and React refused to hydrate the page (minified error #418). The button now appears on the render right after
hydration. `Thumbnail` and `Image` take a new `isPriority` prop for a first-paint image, such as a large picture above
the fold: on the web the image is `loading="eager"` with `fetchpriority="high"` and fully opaque in the server's
markup, so it paints before React hydrates and does not hold back the page's largest paint; on native it shows as
soon as it loads, with no fade. Without it nothing changes: images load lazily and fade in.
