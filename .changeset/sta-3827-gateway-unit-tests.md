---
"@stackra/gen": patch
"@stackra/runway": none
---

The product API gateway Worker forwards a request body with `duplex: "half"`, which the fetch standard asks for when the body is a stream. Workerd forwarded it without, but Node refused the request, so a POST through the gateway answered 503 there. The runway gateway tests expect a bad mount at its own key, test a private service's own config with the gateway off, and give their service a valid runway (STA-3827).
