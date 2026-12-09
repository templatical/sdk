// @vitest-environment jsdom
//
// A light-DOM editor (`shadowDom: false`) often sits inside a host `<form>`.
// Its chrome buttons must not submit that form: a `<button>` without a `type`
// is a submit button, so clicking Duplicate posted the host page. The source
// guard is `button-types.test.ts`; this mounts the real editor and clicks.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  type TemplateContent,
} from "@templatical/types";
import { init, type TemplaticalEditor } from "../src/index";

const handles: TemplaticalEditor[] = [];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  for (const handle of handles.splice(0)) handle.unmount();
  document.body.innerHTML = "";
  delete (
    Element.prototype as Element & {
      scrollIntoView?: typeof Element.prototype.scrollIntoView;
    }
  ).scrollIntoView;
});

function content(): TemplateContent {
  const result = createDefaultTemplateContent();
  result.blocks = [
    createParagraphBlock({ id: "paragraph", content: "<p>Hello</p>" }),
  ];
  return result;
}

describe("light-DOM editor inside a host form", () => {
  it("clicking Duplicate on a selected block does not submit the form", async () => {
    const form = document.createElement("form");
    const submits: SubmitEvent[] = [];
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submits.push(event as SubmitEvent);
    });
    const container = document.createElement("div");
    form.appendChild(container);
    document.body.appendChild(form);

    const handle = await init({
      container,
      shadowDom: false,
      content: content(),
    });
    handles.push(handle);
    await nextTick();

    const block = container.querySelector<HTMLElement>(
      '[data-block-id="paragraph"]',
    );
    expect(block).not.toBeNull();
    block!.click();
    await nextTick();

    const duplicate = container.querySelector<HTMLButtonElement>(
      '.tpl-block-actions button[aria-label="Duplicate block"]',
    );
    expect(duplicate).not.toBeNull();
    expect(duplicate!.form).toBe(form);

    duplicate!.click();
    await nextTick();

    expect(handle.getContent().blocks).toHaveLength(2);
    expect(submits).toHaveLength(0);
  });
});
