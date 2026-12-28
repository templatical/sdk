// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { createDefaultTemplateContent } from "@templatical/types";
import { init } from "../src/index";

const qualityImports = vi.hoisted(() => ({ count: 0 }));
vi.mock("@templatical/quality", () => {
  qualityImports.count++;
  return { lintTemplate: () => [] };
});

afterEach(() => {
  document.body.innerHTML = "";
});

it("init({ lint: false }) mounts Editor.vue without Issues UI or a quality import", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const editor = await init({
    container,
    shadowDom: false,
    content: createDefaultTemplateContent(),
    lint: false,
  });
  await flushPromises();
  expect(container.querySelector("#tpl-tab-issues")).toBeNull();
  expect(container.querySelector(".tpl-block-issue-badge")).toBeNull();
  expect(qualityImports.count).toBe(0);
  editor.unmount();
});
