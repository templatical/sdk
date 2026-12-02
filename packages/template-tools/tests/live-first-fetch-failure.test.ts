import { describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("../src/custom-block", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/custom-block")>();
  return {
    ...actual,
    runRecipe: vi.fn(async () => {
      throw new Error("recipe exploded");
    }),
  };
});

import { startBridge } from "../src/live/index";

describe("a first fetch that throws", () => {
  it("rejects the start and frees the port it bound", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tt-live-fail-"));
    mkdirSync(join(cwd, ".templatical/custom-blocks"), { recursive: true });
    const file = ".templatical/custom-blocks/quote.json";
    writeFileSync(
      join(cwd, file),
      JSON.stringify({
        type: "quote",
        name: "Quote",
        fields: [{ key: "text", label: "Text", type: "text", default: "Hi" }],
        template: '<table role="presentation"><tr><td>{{ text }}</td></tr></table>',
        dataSourcePreview: {
          label: "F",
          request: { url: "http://127.0.0.1:9/q" },
          map: { text: "quote" },
        },
      }),
    );

    // Find a free port, release it, and ask the bridge for exactly that one.
    const probe = createServer();
    await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
    const port = (probe.address() as { port: number }).port;
    await new Promise<void>((r) => probe.close(() => r()));

    await expect(
      startBridge({ cwd, customBlock: file, port, fetch: { values: {} } }),
    ).rejects.toThrow("recipe exploded");

    // The bridge closed its server: the same port binds again.
    const again = createServer();
    await new Promise<void>((resolveListen, reject) => {
      again.once("error", reject);
      again.listen(port, "127.0.0.1", () => resolveListen());
    });
    await new Promise<void>((r) => again.close(() => r()));
  });
});
