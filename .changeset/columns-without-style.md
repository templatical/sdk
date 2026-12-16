---
"@templatical/renderer": patch
"@templatical/import-mjml": patch
---

Columns of a section that stacks on phones (`stackOnMobile` omitted or `true`, two or more columns) now carry `css-class="tpl-col-<px>"`, the column's desktop width floored to whole pixels, inlined as the column's `max-width`. Without `<style>`, the columns sit side by side on a wide screen and stack at those desktop widths on a narrow one. Before, those clients showed every such section stacked, on desktop too: Gmail with a non-Google account (iOS and Android apps), Gmail's mobile webmail, GMX and WEB.DE webmail, SFR, and LaPoste. A plain rule in the kept `<style>`, `.tpl-col-<px>, … { max-width: 100% !important; }`, lifts the cap at every width, so a client that reads `<style>` never sees the cap and lays the columns out exactly as MJML does. Outlook on Windows uses MJML's conditional tables and is unaffected. A one-column section and a section with `stackOnMobile: false` (an `mj-group`, whose columns already carry inline widths) get no class. Widths are floored, so the caps never exceed the section (#1499).

The MJML importer does not report the new `tpl-col-*` class as a dropped CSS class when re-importing rendered MJML.
