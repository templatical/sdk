import { canMutate } from "./mutation-guard";
import type { Block, BlockDefaults, BlockType } from "@templatical/types";
import { cloneBlock, createBlock } from "@templatical/types";
import type { ColumnParent } from "./editor";

/** Where `useBlockActions` inserts a block: a section column, or the top level when `parent` is absent. */
export interface BlockPlacement {
  parent?: ColumnParent;
  index?: number;
}

export interface UseBlockActionsOptions {
  addBlock: (block: Block, options?: BlockPlacement) => void;
  deleteBlock: (blockId: string) => void;
  updateBlock: (blockId: string, updates: Partial<Block>) => void;
  selectBlock: (blockId: string | null) => void;
  /** Locate a block in the tree — used by `duplicateBlock` to insert the
   *  clone right after the source instead of appending to the end. */
  findBlockLocation?: (
    blockId: string,
  ) => { parent: ColumnParent | null; index: number } | null;
  /**
   * Defaults merged onto every block `createAndAddBlock` creates.
   *
   * A **getter** is re-read on each insert; a plain object is captured once.
   * The editor passes a getter because half of these defaults track the
   * template's own `settings.locale`, which the author can change mid-session
   * — a snapshot would pin every later insert to the value at mount.
   */
  blockDefaults?: BlockDefaults | (() => BlockDefaults);
}

export interface UseBlockActionsReturn {
  /** Create a block of `type`, insert it at `placement` (default: the end of the top level) and select it. */
  createAndAddBlock: (type: BlockType, placement?: BlockPlacement) => Block;
  /**
   * Insert a deep clone of `block` with new ids and select it. With no
   * `placement` the clone lands right after the source; with one, it lands
   * there (`index` alone places it at the top level).
   */
  duplicateBlock: (block: Block, placement?: BlockPlacement) => Block;
  deleteBlock: (blockId: string) => void;
  updateBlockProperty: <K extends keyof Block>(
    blockId: string,
    key: K,
    value: Block[K],
  ) => void;
}

export function useBlockActions(
  options: UseBlockActionsOptions,
): UseBlockActionsReturn {
  const {
    addBlock,
    deleteBlock: deleteFromEditor,
    updateBlock,
    selectBlock,
    findBlockLocation,
  } = options;

  function createAndAddBlock(
    type: BlockType,
    placement?: BlockPlacement,
  ): Block {
    const defaults =
      typeof options.blockDefaults === "function"
        ? options.blockDefaults()
        : options.blockDefaults;
    const block = createBlock(type, defaults);
    addBlock(block, placement);
    selectBlock(block.id);
    return block;
  }

  function duplicateBlock(block: Block, placement?: BlockPlacement): Block {
    const cloned = cloneBlock(block);
    if (!canMutate(addBlock, "duplicateBlock", [block, placement]))
      return cloned;

    // A supplied placement is honoured as given (`{}` appends at the top
    // level, as in createAndAddBlock); only an omitted one means "right after
    // the source", or the end when the source can't be located.
    if (placement !== undefined) {
      addBlock(cloned, placement);
    } else {
      const sourceLocation = findBlockLocation?.(block.id) ?? null;
      if (sourceLocation) {
        addBlock(cloned, {
          parent: sourceLocation.parent ?? undefined,
          index: sourceLocation.index + 1,
        });
      } else {
        addBlock(cloned);
      }
    }
    selectBlock(cloned.id);
    return cloned;
  }

  function deleteBlock(blockId: string): void {
    deleteFromEditor(blockId);
  }

  function updateBlockProperty<K extends keyof Block>(
    blockId: string,
    key: K,
    value: Block[K],
  ): void {
    updateBlock(blockId, { [key]: value } as Partial<Block>);
  }

  return {
    createAndAddBlock,
    duplicateBlock,
    deleteBlock,
    updateBlockProperty,
  };
}
