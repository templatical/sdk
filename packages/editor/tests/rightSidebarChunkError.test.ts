// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { createDefaultTemplateContent } from "@templatical/types";
import RightSidebar from "../src/components/RightSidebar.vue";
import { mountEditor } from "./helpers/mount";

const chunkError = new Error("Toolbar chunk failed");
vi.mock("../src/components/Toolbar.vue", () => {
  throw chunkError;
});
vi.mock("../src/components/TemplateSettings.vue", () => {
  throw new Error("Template Settings chunk failed");
});

describe("RightSidebar async panel failure", () => {
  it("reports a rejected toolbar chunk and replaces the loading skeleton", async () => {
    const onError = vi.fn();
    const wrapper = mountEditor(RightSidebar, {
      props: {
        selectedBlock: { id: "title-1", type: "title" } as never,
        settings: createDefaultTemplateContent().settings,
        onError,
      },
    });

    await flushPromises();
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0].cause).toBe(chunkError);
    expect(wrapper.get("#tpl-tabpanel-content").text()).toContain(
      "errors.editorLoadFailed",
    );
    expect(wrapper.find("[role='status']").exists()).toBe(false);
    wrapper.unmount();
  });

  it("replaces a failed Settings chunk with an error panel", async () => {
    const onError = vi.fn();
    const wrapper = mountEditor(RightSidebar, {
      props: {
        selectedBlock: null,
        settings: createDefaultTemplateContent().settings,
        onError,
      },
    });

    await wrapper.get("#tpl-tab-settings").trigger("click");
    await flushPromises();
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0].cause.message).toBe(
      "Template Settings chunk failed",
    );
    expect(wrapper.get("#tpl-tabpanel-settings [role='alert']").text()).toBe(
      "errors.editorLoadFailed",
    );
    wrapper.unmount();
  });
});
