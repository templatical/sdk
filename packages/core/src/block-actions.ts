import { canMutate } from "./mutation-guard";
import type { Block, BlockDefaults, BlockType } from "@templatical/types";
import { cloneBlock, createBlock } from "@templatical/types";
import type { BlockParent } from "./editor";

export interface UseBlockActionsOptions {
  addBlock: (
    block: Block,
    options?: { parent?: BlockParent; index?: number },
  ) => void;
  deleteBlock: (blockId: string) => void;
  updateBlock: (blockId: string, updates: Partial<Block>) => void;
  selectBlock: (blockId: string | null) => void;
  /** Locate a block in the tree — used by `duplicateBlock` to insert the
   *  clone right after the source instead of appending to the end. */
  findBlockLocation?: (
    blockId: string,
  ) => { parent: BlockParent | null; index: number } | null;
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
  createAndAddBlock: (
    type: BlockType,
    targetSectionId?: string,
    columnIndex?: number,
  ) => Block;
  duplicateBlock: (
    block: Block,
    targetSectionId?: string,
    columnIndex?: number,
  ) => Block;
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
    targetSectionId?: string,
    columnIndex?: number,
  ): Block {
    const defaults =
      typeof options.blockDefaults === "function"
        ? options.blockDefaults()
        : options.blockDefaults;
    const block = createBlock(type, defaults);
    addBlock(
      block,
      targetSectionId
        ? { parent: { sectionId: targetSectionId, column: columnIndex ?? 0 } }
        : undefined,
    );
    selectBlock(block.id);
    return block;
  }

  function duplicateBlock(
    block: Block,
    targetSectionId?: string,
    columnIndex?: number,
  ): Block {
    const cloned = cloneBlock(block);
    if (
      !canMutate(addBlock, "duplicateBlock", [
        block,
        targetSectionId,
        columnIndex,
      ])
    )
      return cloned;

    // Insert directly after the source block. Explicit target args win;
    // otherwise, resolve the source's location and bump index by 1. Falls
    // back to appending at the end if location is unknown.
    if (targetSectionId !== undefined || columnIndex !== undefined) {
      addBlock(
        cloned,
        targetSectionId
          ? { parent: { sectionId: targetSectionId, column: columnIndex ?? 0 } }
          : undefined,
      );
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
