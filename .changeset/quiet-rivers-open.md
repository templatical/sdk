---
"@templatical/editor": patch
"@templatical/media-library": patch
"@templatical/types": patch
"@templatical/core": patch
"@templatical/import-beefree": patch
"@templatical/import-mjml": patch
"@templatical/import-stripo": patch
"@templatical/import-unlayer": patch
"@templatical/import-topol": patch
"@templatical/template-tools": patch
---

Published JavaScript no longer uses logical assignment operators, which esbuild 0.25 (used by Vite 6) mis-minifies. The mis-minified code caused rich-text blocks to fail to open in Vite 6 production builds.
