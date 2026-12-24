---
"@templatical/types": minor
"@templatical/core": minor
---

`@templatical/types` exports `BlockDefaultsFor<T>`, the type of each `blockDefaults` entry and of every `*_BLOCK_DEFAULTS` constant (a block's fields without `id` and `type`, all optional). `@templatical/core` exports `ConditionPreviewEditor` and `HistoryInterceptorEditor`, the parameter types of `useConditionPreview` and `useHistoryInterceptor`. All three were already part of public signatures but couldn't be imported by name.
