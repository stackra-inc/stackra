---
"@stackra/media": patch
---

`SharpImageTransformerDriver` holds every image to a pixel limit. An input image or a layer whose header declares more than 50 megapixels is refused before it is decoded (a `RangeError`, and the same ceiling is passed to sharp as `limitInputPixels` with a sequential read), and a requested `width` or `height` over 16,384 pixels is refused, so a small file that declares a gigapixel canvas can no longer make the server allocate it. `IMAGE_LIMITS` holds both ceilings (STA-3979, F8 of the 2026-12-09 security audit).
