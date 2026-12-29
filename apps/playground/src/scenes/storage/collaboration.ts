import { createCustomBlock, createImageBlock } from "@templatical/types";
import type { TemplateContent } from "@templatical/types";
import { createSharedCollaboration } from "../../host/collaboration/client";
import { mediaProviderFor } from "../../host/providers";
import { featuredArticleBlock } from "../../templates";
import type { Scene } from "../types";
import { storageCanvas } from "./canvas";

/** The one template every tab of this setup opens. */
export const COLLABORATION_TEMPLATE_ID = "playground-collaboration";

/**
 * The `?requests=1` variant's template: the shared backend keeps the first
 * seed it gets for an id, so the two variants can't share one.
 */
const REQUESTS_TEMPLATE_ID = "playground-collaboration-requests";

/** The canvas plus an empty image and a custom block still to be fetched. */
function requestsCanvas(): TemplateContent {
  const content = storageCanvas();
  content.blocks.push(
    createImageBlock({ src: "" }),
    createCustomBlock(featuredArticleBlock),
  );
  return content;
}

export const collaboration: Scene = {
  id: "collaboration",
  title: "Collaboration",
  job: "Edit one template from two tabs",
  initKey: "collaboration",
  summary:
    "init({ templates, collaboration, user }) — live edits, presence and block locks between tabs, on the operation engine.",
  catalog: "oss",
  group: "backend",
  docs: "/backend/collaboration",
  content: () => storageCanvas(),
  config(ctx) {
    // `?user=Ada` signs this tab in; without it, the tab joins as a guest.
    const name = ctx.search.get("user")?.trim();
    const user = name ? { id: `user-${name.toLowerCase()}`, name } : null;
    // `?requests=1` adds blocks that ask the host for an image or data, which
    // the block-lock e2e needs.
    const requests = ctx.search.get("requests") === "1";
    const shared = createSharedCollaboration({
      user,
      seed: requests ? requestsCanvas : storageCanvas,
    });
    return {
      templates: shared.templates,
      collaboration: shared.collaboration,
      ...(user ? { user } : {}),
      ...(requests
        ? { media: mediaProviderFor(), customBlocks: [featuredArticleBlock] }
        : {}),
    };
  },
  async open(editor, ctx) {
    await editor.load(
      ctx.search.get("requests") === "1"
        ? REQUESTS_TEMPLATE_ID
        : COLLABORATION_TEMPLATE_ID,
    );
  },
  snippet: `import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

// replace with your API: refusals keep statusCode, code, holder and holders
async function api(path, init = {}) {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.message), body, { statusCode: res.status });
  return body;
}

let sessionId = "";

const editor = await init({
  container: document.getElementById("editor"),
  user: { id: "u_7", name: "Ada Lovelace" },
  templates: {
    // load returns the template's revision too
    load: (id) => api(\`/api/templates/\${id}\`),
    create: false,
    // with collaboration, a save only renames
    save: (id, patch) =>
      api(\`/api/templates/\${id}\`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
  },
  collaboration: {
    // your realtime client: call handlers.onBatch, onLock, onMembers, …
    join: (templateId, session, handlers) => {
      sessionId = session.sessionId;
      return realtime.join(templateId, session, handlers);
    },
    submit: (templateId, batch) =>
      api(\`/api/templates/\${templateId}/operations\`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: JSON.stringify(batch),
      }),
    operationsAfter: (templateId, revision) =>
      api(\`/api/templates/\${templateId}/operations?after=\${revision}\`, {
        headers: { "X-Session-Id": sessionId },
      }),
    locks: {
      acquire: ({ templateId, blockId }) =>
        api(\`/api/templates/\${templateId}/locks\`, {
          method: "POST",
          headers: { "X-Session-Id": sessionId },
          body: JSON.stringify({ blockId }),
        }),
      renew: ({ templateId, blockId }) =>
        api(\`/api/templates/\${templateId}/locks/\${blockId}\`, {
          method: "PUT",
          headers: { "X-Session-Id": sessionId },
        }),
      release: async ({ templateId, blockId }) => {
        await fetch(\`/api/templates/\${templateId}/locks/\${blockId}\`, {
          method: "DELETE",
          headers: { "X-Session-Id": sessionId },
          keepalive: true,
        });
      },
    },
  },
});

await editor.load("tpl_123");`,
  variants: [
    { name: "As Ada", query: { user: "Ada" } },
    { name: "As Grace", query: { user: "Grace" } },
  ],
};
