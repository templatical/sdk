# @templatical/core

> Framework-agnostic editor logic — state, history, auto-save. The reactive engine behind `@templatical/editor`.

[![npm version](https://img.shields.io/npm/v/@templatical/core?label=npm&color=cb3837)](https://www.npmjs.com/package/@templatical/core)
[![License](https://img.shields.io/badge/license-MIT-green)](https://github.com/templatical/sdk/blob/main/LICENSE)

Powers [`@templatical/editor`](https://www.npmjs.com/package/@templatical/editor). Use this package directly if you want to build a custom UI on top of the Templatical state model — for example, a CLI tool, automation pipeline, or your own visual editor.

Built on `@vue/reactivity` (no full Vue runtime), so it works anywhere reactive primitives do.

## Install

```bash
npm install @templatical/core @templatical/types @vue/reactivity
```

Core needs `@vue/reactivity` (`^3.5.0`) as a peer at runtime. Install it yourself, as above: the Usage example imports it, and a peer your package manager adds for core isn't something your own code can import under pnpm's isolated layout. In a Vue app, install the version your `vue` uses, so Vue and core share one reactivity instance; installing `vue` alone doesn't satisfy the peer. `@templatical/editor` users need nothing: the editor already bundles core.

## Usage

```ts
import { useEditor } from '@templatical/core';
import { createDefaultTemplateContent, createTitleBlock } from '@templatical/types';
import { watch } from '@vue/reactivity';

const editor = useEditor({
  content: createDefaultTemplateContent(),
});

// Mutate state — these methods live on the editor return value
editor.addBlock(createTitleBlock({ text: 'Welcome!' }));
editor.selectBlock(editor.content.value.blocks[0].id);

// Read reactive state
console.log(editor.content.value);          // current TemplateContent
console.log(editor.selectedBlock.value);    // currently selected Block | null
console.log(editor.state.isDirty);          // dirty flag

// React to changes
watch(editor.content, (next) => {
  console.log('Template updated', next);
});
```

## Exports

- `useEditor` — reactive state (content, selection, viewport, darkPreview, isDirty) + mutation methods (`addBlock`, `deleteBlock`, `moveBlock`, `updateBlock`, `updateSettings`, `selectBlock`, …)
- `useHistory` — undo/redo stack
- `useCollaboration` — the real-time collaboration controller over a `CollaborationProvider`: ordered operation batches, block locks, presence, and undo/redo as inverse operations
- `diffContent` / `invertOperations` — the operations between two contents, and the guarded operations that undo a batch
- `useHistoryInterceptor` — wraps mutation methods so they push onto the history stack automatically
- `useBlockActions` — higher-level helpers built on top of `useEditor` (`createAndAddBlock(type)`, `duplicateBlock`, `deleteBlock`, `updateBlockProperty`)
- `useAutoSave` — debounced save with onSave callback
- `useConditionPreview` — display condition preview state
- `useDataSourceFetch` — fetch helper for custom block data sources
- `useSavedBlocks` — reactive list/create/update/remove over a `SavedBlocksProvider` (saved blocks)
- `createLocalStorageSavedBlocksProvider` — bundled browser-local `SavedBlocksProvider`, for demos and prototypes

## Documentation

Full reference at **[docs.templatical.com](https://docs.templatical.com)**.

## License

[MIT](https://github.com/templatical/sdk/blob/main/LICENSE).
