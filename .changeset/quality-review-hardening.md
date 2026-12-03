---
"@templatical/quality": patch
---

Fix `@templatical/quality` defects found in a full review of the package:

- `img-alt-is-filename` no longer reads descriptive alt text that starts with "Screenshot of" or "Untitled" as a file name.
- `img-linked-no-context` normalizes alt text to NFC before splitting it, so decomposed accents and `İ` no longer cause false positives.
- `text-justified` detects `text-align: justify !important`.
- `link-text-domain-mismatch` no longer reads product or file names such as `Node.js` or `report.pdf` as a domain.
- `url-shortener` normalizes custom `shortenerHosts` entries (case and a leading `www.`).
- `malformed-mailto` decodes percent-escapes before checking and accepts a merge-tag recipient such as `{{ email }}`; a bad escape is malformed.
- `unsupported-protocol` no longer reports `localhost:3000/path`, `example.com:8080` or a Windows drive path as a scheme.
- `malformed-tel` reports a `tel:` URI with no digit (`tel:+`).
- Every message registry falls back to English for an inherited key such as `constructor`.
- The alt-text length suggestion says "at most" in German, Polish and Turkish, matching the rule's inclusive limit.
- The compatibility client-list summary uses the full locale for list formatting and each locale's own "more" text.
