import { defineConfig, devices } from "@playwright/test";

// @ts-expect-error — plain .mjs build script, no declarations
import { vanillaConsumerDir } from "./packages/editor/scripts/consumer-fixture.mjs";

/**
 * Real-browser smoke against the editor's packed-and-installed tarball, served
 * by an ephemeral vanilla-HTML consumer materialized at run time, outside the
 * repo (`vanillaConsumerDir`), from fixtures under
 * `packages/editor/tests/e2e-fixtures/vanilla-consumer/`.
 *
 * Why a separate config from playwright.config.ts:
 *   The default e2e suite targets the playground app, which consumes the
 *   editor via the pnpm workspace (`workspace:*`) — single Vue runtime, single
 *   reactivity instance, no chance to catch the duplicate-instance class of
 *   bug. This config installs the editor as a real consumer would: from a
 *   tarball into a fresh project's node_modules. That's the only place where
 *   a regression like "@templatical/core leaked back as an external" actually
 *   manifests.
 *
 * Pre-flight (build + pack + install) is handled by
 * `packages/editor/scripts/e2e-consumer-prepare.mjs`, invoked by the webServer
 * command before vite starts.
 */

// Below Linux's ephemeral range, as every port CI binds is
// (packages/editor/tests/ci-ports.test.ts).
const PORT = 21731;
// The prepare step derives the same folder from the same checkout path.
const CONSUMER_ROOT = vanillaConsumerDir(__dirname);

export default defineConfig({
  testDir: "./packages/editor/tests/e2e-consumer",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [["blob"], ["html", { open: "never" }]]
    : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The fixture's own Vite, not `pnpm --dir … exec vite`: the consumer is an
    // npm project outside the workspace, and pnpm reinstalls it first.
    // `vite preview` serves the consumer's production build, which the prepare
    // step makes. The dev server never runs Rollup, so it hid a Vite 6 build
    // that narrowed the editor's liquidjs import and broke every custom block.
    command: `node ./packages/editor/scripts/e2e-consumer-prepare.mjs && cd "${CONSUMER_ROOT}" && node node_modules/vite/bin/vite.js preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // Pack + install can take 30–60s on a cold cache.
    timeout: 180_000,
  },
});
