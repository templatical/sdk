import { describe, expect, it } from "vitest";
import { createExportOutput } from "../src/host/exportOutput";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** An editor whose every `toMjml()` and `toHtml()` waits for the test. */
function pendingEditor() {
  const requests: Array<ReturnType<typeof deferred<string>>> = [];
  const mjmlRequests: Array<ReturnType<typeof deferred<string>>> = [];
  const options: Array<{ locale?: string }> = [];
  return {
    requests,
    mjmlRequests,
    options,
    editor: {
      getLocale: () => "de",
      toMjml: () => {
        const request = deferred<string>();
        mjmlRequests.push(request);
        return request.promise;
      },
      toHtml: (passed: { locale?: string }) => {
        options.push(passed);
        const request = deferred<string>();
        requests.push(request);
        return request.promise;
      },
    },
  };
}

describe("Export dialog output", () => {
  it("keeps the newer opening's MJML when an earlier opening's render settles last", async () => {
    const { editor, mjmlRequests, requests } = pendingEditor();
    const state = createExportOutput(
      () => editor,
      () => [],
    );

    const openingA = state.open();
    // Closed, template edited, reopened while A's MJML still renders.
    const openingB = state.open();
    expect(mjmlRequests).toHaveLength(2);

    mjmlRequests[1].resolve("<mjml>B</mjml>");
    await openingB;
    mjmlRequests[0].resolve("<mjml>A</mjml>");
    await openingA;

    expect(state.mjml.value).toBe("<mjml>B</mjml>");
    // Only B's opening went on to compile HTML.
    expect(requests).toHaveLength(1);
  });

  it("compiles again for a new opening and drops the earlier opening's result", async () => {
    const { editor, requests } = pendingEditor();
    const state = createExportOutput(
      () => editor,
      () => [],
    );

    state.reset();
    const first = state.compile();
    // Closed, template edited, reopened while the first compile still runs.
    state.reset();
    const second = state.compile();
    expect(requests).toHaveLength(2);

    requests[0].resolve("<html>A</html>");
    await first;
    expect(state.html.value).toBe("");
    expect(state.loading.value).toBe(true);

    requests[1].resolve("<html>B</html>");
    await second;
    expect(state.html.value).toBe("<html>B</html>");
    expect(state.loading.value).toBe(false);
  });

  it("drops an earlier opening's failure", async () => {
    const { editor, requests } = pendingEditor();
    const state = createExportOutput(
      () => editor,
      () => ["old warning"],
    );

    state.reset();
    const first = state.compile();
    state.reset();
    const second = state.compile();

    requests[0].reject(new Error("A failed"));
    await first;
    expect(state.error.value).toBe("");

    requests[1].resolve("<html>B</html>");
    await second;
    expect(state.error.value).toBe("");
    expect(state.mjmlErrors.value).toEqual(["old warning"]);
  });

  it("compiles once per opening and reports the current opening's failure", async () => {
    const { editor, requests, options } = pendingEditor();
    const state = createExportOutput(
      () => editor,
      () => [],
    );

    const opening = state.reset();
    const first = state.compile();
    void state.compile();
    expect(requests).toHaveLength(1);
    expect(options).toEqual([{ locale: "de" }]);
    expect(state.isCurrent(opening)).toBe(true);

    requests[0].reject(new Error("MJML broke"));
    await first;
    expect(state.error.value).toBe("MJML broke");
    expect(state.loading.value).toBe(false);
  });
});
