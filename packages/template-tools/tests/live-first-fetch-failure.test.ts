import { describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("../src/custom-block", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/custom-block")>();
  return {
    ...actual,
    runRecipe: vi.fn(),
  };
});

import { runRecipe } from "../src/custom-block";
import { startBridge } from "../src/live/index";

function writeDefinition(): { cwd: string; file: string } {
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
  return { cwd, file };
}

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
  const port = (probe.address() as { port: number }).port;
  await new Promise<void>((r) => probe.close(() => r()));
  return port;
}

describe("a first fetch that throws", () => {
  it("rejects the start and frees the port it bound", async () => {
    vi.mocked(runRecipe).mockRejectedValueOnce(new Error("recipe exploded"));
    const { cwd, file } = writeDefinition();
    const port = await freePort();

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

  it("rejects promptly while a client is still sending its request", async () => {
    let fail: (err: Error) => void = () => {};
    vi.mocked(runRecipe).mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    const { cwd, file } = writeDefinition();
    const port = await freePort();
    const start = startBridge({ cwd, customBlock: file, port, fetch: { values: {} } });
    const outcome = start.then(
      () => "resolved",
      (err: Error) => err.message,
    );

    // A request whose headers never finish: server.close() alone waits for it.
    const socket = await new Promise<ReturnType<typeof connect>>((resolveSocket) => {
      const attempt = () => {
        const s = connect(port, "127.0.0.1");
        s.once("connect", () => resolveSocket(s));
        s.once("error", () => setTimeout(attempt, 10));
      };
      attempt();
    });
    socket.on("error", () => {});
    socket.write("GET /template HTTP/1.1\r\nHost: localhost");
    await new Promise((r) => setTimeout(r, 50));

    try {
      fail(new Error("recipe exploded"));
      const timeout = new Promise((r) => setTimeout(() => r("timed out"), 2000));
      expect(await Promise.race([outcome, timeout])).toBe("recipe exploded");
    } finally {
      socket.destroy();
    }
  });
});
