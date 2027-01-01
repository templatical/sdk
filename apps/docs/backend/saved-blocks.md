---
title: Saved Blocks
description: Let users save reusable groups of blocks and insert them into other templates, backed by your own storage.
---

# Saved Blocks

Saved blocks let your users capture a group of blocks — a header, a footer, a product grid, a CTA — and re-insert it into any other template.

The editor owns the experience: a save action on every block, a searchable browser with live preview, insert-at-position, rename and delete. **You own storage.**

::: tip Not the same as custom blocks
[Custom blocks](/guide/custom-blocks) are *developer-defined block types* with their own template and fields. Saved blocks are *instances* of ordinary blocks that end users save and reuse. The two are independent.
:::

## Quick start

The bundled browser-local provider needs no backend:

```js
import { init, createLocalStorageSavedBlocksProvider } from '@templatical/editor';

const editor = await init({
  container: '#editor',
  savedBlocks: createLocalStorageSavedBlocksProvider(),
});
```

Entries go into `localStorage` under `templatical:saved-blocks`. Good for demos, prototypes and single-device use — they live in one browser profile, don't sync, and disappear when site data is cleared. Supply a provider for anything beyond that.

## Bring your own storage

`savedBlocks` takes any object implementing `SavedBlocksProvider`. `list` is a method; each mutation is **either a function or `false`**:

```ts
interface SavedBlocksProvider {
  list(params?: { search?: string; category?: string }): Promise<SavedBlock[]>;
  listCategories?: () => Promise<string[]>;

  create: false | ((input: SavedBlockInput) => Promise<SavedBlock>);
  update: false | ((id: string, patch: SavedBlockPatch) => Promise<SavedBlock>);
  delete: false | ((id: string) => Promise<void>);
}
```

`false` means the current user may not perform that action, and the editor hides the affordance.

A minimal REST implementation:

```ts
import { init } from '@templatical/editor';
import type { SavedBlocksProvider } from '@templatical/editor';

const json = async (res: Response) => {
  if (!res.ok) throw new Error(`Saved blocks request failed: ${res.status}`);
  return res.json();
};

const savedBlocks: SavedBlocksProvider = {
  // Return everything the current user may see — scope it per user, team or
  // account here. The editor calls this with no arguments and filters in the
  // browser.
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },

  create: async (input) => {
    const res = await fetch('/api/saved-blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return json(res);
  },

  update: async (id, patch) => {
    const res = await fetch(`/api/saved-blocks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return json(res);
  },

  delete: async (id) => {
    const res = await fetch(`/api/saved-blocks/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
  },
};

await init({ container: '#editor', savedBlocks });
```

### The data shape

```ts
interface SavedBlock {
  id: string;            // assigned by the provider, returned from create()
  name: string;
  content: Block[];      // top-level blocks; a section carries its own children
  schemaVersion: number; // stored-shape version of content; 0 when stored before 1.0, see "Stored version"
  category?: string;     // optional — free text or a fixed list, drives the browser filter
  canUpdate?: boolean;   // optional — absent means allowed; set false to forbid
  canDelete?: boolean;
  createdAt?: string;    // optional — display only, never affects ordering
  updatedAt?: string;
}

interface SavedBlockInput {
  name: string;
  content: Block[];
  schemaVersion: number; // always CURRENT_SCHEMA_VERSION
  category?: string;
}

type SavedBlockPatch = Partial<{
  name: string;
  content: Block[];
  schemaVersion: number; // sent with content, never without it
  category: string; // "" clears the category; omitting the key leaves it
}>;
```

- **`id` comes from the provider.** The editor never generates one; it uses whatever `create()` returns.
- **Rename with `update(id, { name })`, recategorise with `update(id, { category })`.** There are no separate methods — `update` takes a partial patch.
- **Ordering comes from the provider.** The editor renders `list()`'s order and never re-sorts; filtering narrows without reordering. Sort server-side, before `list()` returns.
- **Filtering happens in the editor.** The search box and category filter run in memory over whatever `list()` returned. `list()` accepts `{ search, category }`, but the editor never sends it — that path exists for callers driving `useSavedBlocks` directly (see [Headless use](#headless-use)). Which entries a user may see at all is decided in `list()`.
- **Timestamps are display only.** Each entry shows a relative "5m ago" label (from `updatedAt`, falling back to `createdAt`) with the absolute date on hover. Omit both and no label renders.

### Stored version {#schema-version}

`schemaVersion` is the stored-shape version of an entry's `content`, the same number as `TemplateContent.schemaVersion`. The editor sends it with every `create` and with every `update` patch that carries `content`. Store it with the entry and return it unchanged from `list` and `update`.

- **An entry stored before 1.0 is returned with `schemaVersion: 0`.** Its stored row has no version; `0` type-checks against the required field and reads exactly like a missing key: `useSavedBlocks` migrates the entry when the list loads. Never return `null`: that entry fails with `TemplateSchemaVersionError` (`invalid_schema_version`), is reported through `onError` and is left out of the library. Never return the current version for content that wasn't migrated: its table cells then render as markup.
- **A store that drops the version re-runs the migration on every load.** Content saved at version 1 comes back read as version 0, so schema step 1 escapes its table cells again: a cell stored as `Fish &amp; Chips` (shown as "Fish & Chips") loads as `Fish &amp;amp; Chips` and shows the escaping as text, one level more after each save.
- **A patch with `content` and no `schemaVersion` comes from an editor before 1.0.** A 1.0 editor always sends both. During a rolling deploy, store that content as version 0 only while the stored entry is still at version 0. When the entry is already at version 1 (a 1.0 editor saved it), refuse the patch, for example with `409`, as the operations engine refuses an older editor's table patch: the 0.x editor read the escaped cells as plain text, and storing its content as version 0 escapes those cells a second time on the next load. Never store it under the entry's version 1 either: cells the 0.x editor added are plain text.
- **A patch without `content` changes no version.** A rename or a new category leaves the stored `schemaVersion` as it is.
- **An entry stored at a version newer than the SDK is left out.** After a rollback to an older SDK, an entry a newer one wrote fails with `TemplateSchemaVersionError` (`schema_version_unsupported`), is reported through `onError` and is missing from the library; the rest of the list still loads. Keep such entries stored: they appear again once the SDK is upgraded.

#### Migrating stored entries yourself {#migrate-stored-entries}

You don't have to: `useSavedBlocks` migrates each entry in memory when the list loads, and the next save stores the current version. Migrate the stored rows only when something reads them without the SDK, such as a validator against the 1.0 schema. Back up the rows first, and only once no editor before 1.0 reads them.:

- **JavaScript:** `migrateBlocks(row.content, row.schemaVersion)` from `@templatical/types` (since 1.1) returns the current `Block[]`. Store the result and `CURRENT_SCHEMA_VERSION` together for every row whose stored version is older. It throws `TemplateSchemaVersionError` for blocks a newer SDK wrote and for a stored version of `null`, so pass `0` for a row that has none.
- **Any other stack:** wrap the entry's `Block[]` as template content and keep its version: write each row as `{ "schemaVersion": <stored version>, "blocks": [ … ] }` to a file, using the row's stored `schemaVersion` and `0` only when the row has none, and run `npx -y @templatical/template-tools@1 migrate entry.json --json`. The CLI takes a file with a `blocks` array; a bare `Block[]` fails with `invalid_input`. Store `data.content.blocks` and `data.to`. Check it: `data.from` is the stored version and `data.migrated` is `true` for an entry stored before 1.0.

The write-back must not race an editor's save. Run it while no editor writes saved blocks, or write each row back only if it is unchanged since you read it (compare its `updatedAt` or revision), storing `content` and `schemaVersion` in one write. Otherwise a save made in between is acknowledged and then overwritten with the older content, and the backup doesn't hold it.

### A fixed category list {#fixed-categories}

```ts
listCategories?: () => Promise<string[]>;
```

- **Optional.** Without `listCategories`, category fields remain free text with suggestions from loaded saved blocks.
- **Selection.** With `listCategories`, the save dialog and rename use a select with the host's categories plus "No category". The first fetch leaves the select disabled until it finishes. The editor trims values, drops blanks and duplicates, and keeps the host's order. "No category" omits `category` when saving and sends `category: ""` when renaming.
- **Loading.** The editor fetches the list when the browser or save dialog opens, then fetches it again on each open. It does not fetch at mount. A reopened dialog shows the previous list while the request runs.
- **Failure.** A rejected request reaches `onError`; the category field falls back to free text with suggestions from loaded blocks. A later successful request restores the select.
- **Existing categories.** When a block's category is outside the list, rename includes its current category as an extra option. The browser's category filter still lists only categories used by loaded blocks.

For a browser-local saved-block library with categories supplied by your backend:

```ts
import { init, createLocalStorageSavedBlocksProvider } from '@templatical/editor';
import type { SavedBlocksProvider } from '@templatical/editor';

const savedBlocks: SavedBlocksProvider = {
  ...createLocalStorageSavedBlocksProvider(),
  listCategories: async () => {
    const res = await fetch('/api/saved-block-categories');
    if (!res.ok) throw new Error(`Categories request failed: ${res.status}`);
    return res.json() as Promise<string[]>;
  },
};

await init({ container: '#editor', savedBlocks });
```

::: tip Category validation
The select restricts the editor's UI. Provider methods run in the browser, so your backend must still validate category values.
:::

## Controlling permissions

**Withhold a whole capability** by passing `false` instead of a function. The editor hides what it can't do: no bookmark action when `create` is off (so no save flow at all), no rename control when `update` is off, no delete control when `delete` is off.

```ts
const savedBlocks: SavedBlocksProvider = {
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },

  // This user may add to the library but never change or remove what's there.
  create: (input) => post('/api/saved-blocks', input),
  update: false,
  delete: false,
};
```

**Withhold a single entry** with `canUpdate` / `canDelete` on it. Absent means allowed, so set them only on the exceptions:

```json
[
  { "id": "1", "name": "My header", "content": [] },
  { "id": "2", "name": "Team footer", "content": [], "canUpdate": false, "canDelete": false }
]
```

The user can edit their own entry and only insert the shared one. The two levers compose in one direction: `canUpdate: true` cannot re-enable an `update` the provider passed as `false`.

### A read-only library

All three `false` gives a curated library users browse, preview and insert from but never modify:

```ts
const savedBlocks: SavedBlocksProvider = {
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },
  create: false,
  update: false,
  delete: false,
};
```

Insertion still works — it only touches the canvas, and nothing reaches the provider. `list` is the one member that can't be disabled.

::: warning Not a security boundary
Hiding a control stops the editor offering an action; it doesn't stop a determined caller. Provider methods run in the user's browser, so enforce permissions server-side too — including who may read, change or delete a block in a library shared across a team.
:::

## Error handling

Any method may reject. The editor reports the failure through `onError` and leaves its in-memory list untouched, so a failed delete doesn't make a block vanish from the UI. The save dialog also shows the rejection message inline.

## In the editor

- **Save** — selecting a top-level block reveals a bookmark action in its action bar, which starts a *pick session* with that block already picked.

  ![A selected block's action bar, with the bookmark action that starts a pick session](/images/saved-blocks-pick-start.png)

  During a session, plain clicks add or remove blocks and a bar over the canvas shows the count with Save and Cancel. Clicking inside a section picks the whole section — section children aren't individually savable, since a section carries its columns and their contents with it. Escape cancels, Enter confirms.

  ![A pick session on the canvas — two picked blocks outlined, with a floating bar below reading "2 blocks selected" beside Cancel and Save Block](/images/saved-blocks-pick-selector.png)

  Confirming opens a dialog asking for a name and an optional **category**. Without `listCategories`, the category field suggests categories already in use; with it, the field is a select. The preview lists blocks in pick order, each row draggable by its grip handle — or Arrow Up / Arrow Down with the handle focused. Whatever order the list ends in is the order the blocks are stored in.

  ![The Save as Block dialog — a name and a category field above a reorderable preview of the two picked blocks, each row with a grip handle](/images/saved-blocks-save.png)

- **Browse** — a saved-blocks entry sits in the left rail whenever the feature is configured, opening a searchable browser with a live preview. It renders from the first paint whether anything is saved or not, so the rail never shifts. Nothing is fetched until the browser or the save dialog opens; a first open shows placeholder rows until `list()` answers.

  ![The Browse Saved Blocks modal — search and a category filter above the entry list on the left, a live preview and the insert-position picker on the right](/images/saved-blocks-browse.png)

- **Categorise** — flat and optional, using free text or the provider's fixed list. No folders, no nesting. The category filter appears as soon as anything is categorised and lists exactly the categories in use. Search and the filter narrow together.
- **Insert** — choose a position (beginning, after any existing block, or end). Inserted blocks always get **fresh IDs**, so inserting the same entry twice never collides.
- **Rename / recategorise / delete** — inline on each row. The edit row covers name and category together, and clearing the category field uncategorises the entry. Delete asks for confirmation.

## Off by default

Omit `savedBlocks` and the feature is absent: no save action, no rail entry, and **none of its code is downloaded**. The UI is split into lazily-loaded chunks fetched only when a dialog opens.

## Events

```ts
savedBlocks: {
  // ...list, create, update, delete
  onCreated: (block) => {},
  onUpdated: (block) => {},
  onDeleted: (block) => {},
  onInserted: (block, { blockIds }) => {},
}
```

The list-change handlers fire once the editor has applied the change to its own list: `onCreated` after a save prepends the new entry, `onUpdated` after an edit replaces it, `onDeleted` after a removal filters it out.

`onInserted?: (block: SavedBlock, meta: SavedBlockInsertMeta) => void` fires from the editor after a saved block's content is inserted. `meta.blockIds: string[]` contains the fresh IDs of the top-level copies that landed on the canvas, in content order; these are not the IDs stored in `block.content`. It fires only when at least one block landed. Headless `useSavedBlocks` has no insert action, and undoing an insert fires no event.

::: tip `onDeleted` carries the block, not an id
`delete` resolves to nothing, so the editor passes the entry it captured immediately before removing it.
:::

::: tip A delete outside the loaded list fires no event
The captured entry has to already be in the editor's list. Deleting an id the editor never loaded — a headless caller acting on an id from elsewhere — still deletes successfully; there is nothing to pass to `onDeleted`, so it does not fire.
:::

A handler that throws is caught and reported to `onError` — it never fails the create, update, delete or insert that triggered it.

## Headless use

The reactive state layer is exported from `@templatical/core` if you want your own UI over a provider:

```ts
import { useSavedBlocks } from '@templatical/core';

const {
  savedBlocks, // Ref<SavedBlock[]>
  isLoading,   // Ref<boolean>
  categories,  // ComputedRef<string[]> — distinct categories, sorted
  hasCategoryList, // ComputedRef<boolean> — provider has listCategories?
  usesCategoryList, // ComputedRef<boolean> — false after a failed fetch, until one succeeds
  categoryList, // Ref<string[] | null> — null until the first successful fetch
  categoryListStatus, // Ref<'idle' | 'loading' | 'ready' | 'failed'>
  canCreate,   // ComputedRef<boolean> — did the provider supply create?
  canUpdate,
  canDelete,
  canUpdateBlock, // (block) => boolean — capability AND the entry's own flag
  canDeleteBlock,
  load,        // (params?: { search?, category? }) => Promise<void>
  loadCategories, // () => Promise<void>
  create,      // (name, content, category?) => Promise<SavedBlock>
  update,      // (id, patch) => Promise<SavedBlock>
  delete: deleteSavedBlock, // (id) => Promise<void>
} = useSavedBlocks({
  provider,
  onError: (error) => {
    /* handle */
  },
});
```

It keeps the list in sync after each successful call — prepending on create, replacing on update, removing on delete — and re-throws after reporting to `onError`.

`loadCategories()` reads and normalizes the optional fixed list. It does nothing without `listCategories`; on failure it reports to `onError`, retains the previous `categoryList`, sets `categoryListStatus` to `'failed'`, and rethrows. A result that isn't an array counts as a failure; entries that aren't strings are skipped. Only the latest call updates the state, so an older response that arrives late is ignored. `usesCategoryList` is what the editor's save and rename fields follow: it turns `false` after a failed fetch and back to `true` after the next successful one.

Check `canCreate` / `canUpdateBlock` / `canDeleteBlock` before offering an action in your own UI. Calling a withheld mutation — or one an entry forbids — rejects rather than silently resolving, so a caller can never mistake a refusal for a save.

## In the playground

The **Saved blocks** setup keeps a library in this browser's storage: save a group of blocks, then insert, rename or delete it.

[Open in playground](https://play.templatical.com/scenes/saved-blocks)
