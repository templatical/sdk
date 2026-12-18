/** @see https://templatical.com/docs/v1/custom-blocks */

import type {
  Block,
  CustomBlock,
  CustomBlockDefinition,
} from "@templatical/types";
import { createCustomBlock, createCustomBlockLiquid } from "@templatical/types";
import { type Component, shallowRef, triggerRef } from "vue";
import { logger } from "../utils/logger";

export interface BlockRegistration {
  component: Component;
  createBlock: () => Block;
  definition?: CustomBlockDefinition;
}

export interface UseBlockRegistryReturn {
  registerBuiltIn: (type: string, registration: BlockRegistration) => void;
  registerCustom: (
    definition: CustomBlockDefinition,
    component: Component,
  ) => void;
  getComponent: (block: Block) => Component | undefined;
  createBlock: (type: string) => Block | undefined;
  getDefinition: (customType: string) => CustomBlockDefinition | undefined;
  renderCustomBlock: (block: CustomBlock) => Promise<string>;
  renderCustomBlockForCanvas: (block: CustomBlock) => Promise<string>;
  isRegistered: (type: string) => boolean;
}

export function useBlockRegistry(): UseBlockRegistryReturn {
  const registry = shallowRef(new Map<string, BlockRegistration>());

  function registerBuiltIn(
    type: string,
    registration: BlockRegistration,
  ): void {
    registry.value.set(type, registration);
    triggerRef(registry);
  }

  function registerCustom(
    definition: CustomBlockDefinition,
    component: Component,
  ): void {
    const registrationKey = `custom:${definition.type}`;
    const registration: BlockRegistration = {
      component,
      createBlock: () => createCustomBlock(definition),
      definition,
    };

    registry.value.set(registrationKey, registration);
    triggerRef(registry);
  }

  function getComponent(block: Block): Component | undefined {
    if (block.type === "custom") {
      const key = `custom:${(block as CustomBlock).customType}`;
      return registry.value.get(key)?.component;
    }

    return registry.value.get(block.type)?.component;
  }

  function createBlockFromType(type: string): Block | undefined {
    return registry.value.get(type)?.createBlock();
  }

  function getDefinition(
    customType: string,
  ): CustomBlockDefinition | undefined {
    const key = `custom:${customType}`;
    return registry.value.get(key)?.definition;
  }

  function renderErrorHtml(message: string): string {
    return `<div style="color: var(--tpl-text-muted); padding: 16px; text-align: center; border: 1px dashed var(--tpl-border); border-radius: var(--tpl-radius-sm); font-family: var(--tpl-font-family); font-size: 14px;">${message}</div>`;
  }

  async function renderCustomBlockHtml(
    block: CustomBlock,
    source: string | undefined,
  ): Promise<string> {
    if (source === undefined) {
      return renderErrorHtml("Block definition not found");
    }

    try {
      // The shared factory keeps editor, CLI and headless block output equal.
      // The module goes through `.then()` so a consumer's bundler sees the
      // whole namespace in use. Minified as `f(await import(x)).y`, Vite 6's
      // dynamic-import tree-shaking read it as `(await import(x)).y` and kept
      // only `parseAndRender`, so `Liquid` arrived undefined and every custom
      // block rendered as an error. Guarded by the consumer smoke
      // (tests/e2e-consumer/custom-block.spec.ts) and bundle-topology.test.ts.
      const engine = await import("liquidjs").then((liquidjs) =>
        createCustomBlockLiquid(liquidjs),
      );

      return await engine.parseAndRender(source, block.fieldValues);
    } catch (error) {
      logger.error(
        `Failed to render custom block "${block.customType}":`,
        error,
      );
      return renderErrorHtml(`Render error: ${block.customType}`);
    }
  }

  function isRegistered(type: string): boolean {
    return registry.value.has(type);
  }

  return {
    registerBuiltIn,
    registerCustom,
    getComponent,
    createBlock: createBlockFromType,
    getDefinition,
    renderCustomBlock: (block) =>
      renderCustomBlockHtml(block, getDefinition(block.customType)?.template),
    renderCustomBlockForCanvas: (block) => {
      const definition = getDefinition(block.customType);
      const source = definition?.placeholderTemplate?.trim()
        ? definition.placeholderTemplate
        : definition?.template;
      return renderCustomBlockHtml(block, source);
    },
    isRegistered,
  };
}
