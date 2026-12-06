import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

let sessionId = "";
const lockUrl = (templateId: string, blockId: string, locale?: string | null) =>
  `/api/templates/${templateId}/locks/${blockId}` +
  (locale ? `?locale=${encodeURIComponent(locale)}` : "");

// Bodies are JSON. A refused request rejects with its HTTP status as
// `statusCode` and the response's `code`, `holder` and `holders`.
async function api(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (response.ok) return body;
  throw Object.assign(new Error(body.message ?? `HTTP ${response.status}`), {
    statusCode: response.status,
    code: body.code,
    holder: body.holder,
    holders: body.holders,
  });
}

// Server-sent events carry the other sessions' changes, one subscription per
// template. `ready` releases the join waiting for that stream to open.
const subscriptions = new Map<
  string,
  { events: EventSource; ready: () => void }
>();

const editor = await init({
  container: "#editor",
  user: { id: "u_7", name: "Ada Lovelace" },
  templates: {
    // `load` returns the template's content and its `revision`.
    load: (id) => api(`/api/templates/${id}`),
    create: false,
    save: false,
  },
  collaboration: {
    join: async (templateId, session, handlers) => {
      sessionId = session.sessionId;
      // Ask for the revision only once the stream is open, so a batch
      // committed in between still arrives as an event.
      let ready = () => {};
      const opened = new Promise<void>((resolve) => (ready = resolve));
      // A closed stream fires no event, so release the join that waited on it.
      const previous = subscriptions.get(templateId);
      previous?.events.close();
      previous?.ready();
      const events = new EventSource(
        `/api/templates/${templateId}/events?sessionId=${sessionId}`,
      );
      subscriptions.set(templateId, { events, ready });
      const on = (name: string, handle: (data: any) => void) =>
        events.addEventListener(name, (event) =>
          handle(JSON.parse((event as MessageEvent<string>).data)),
        );
      on("batch", (batch) => handlers.onBatch(batch));
      on("resync", ({ revision, actor }) => handlers.onResync(revision, actor));
      on("lock", (lock) => handlers.onLock(lock));
      on("unlock", ({ blockId, sessionId, locale }) =>
        handlers.onUnlock(blockId, sessionId, locale),
      );
      on("members", (members) => handlers.onMembers(members));
      events.onopen = () => {
        ready();
        handlers.onConnectionChange("connected");
      };
      // The browser retries a dropped stream on its own, so only a stream it
      // has given up on lets the join go ahead without one.
      events.onerror = () => {
        const closed = events.readyState === EventSource.CLOSED;
        if (closed) ready();
        handlers.onConnectionChange(closed ? "offline" : "reconnecting");
      };
      await opened;
      const state = await api(`/api/templates/${templateId}/join`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
      });
      return { ...state, leave: () => events.close() };
    },
    submit: (templateId, batch) =>
      api(`/api/templates/${templateId}/operations`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: JSON.stringify(batch),
      }),
    operationsAfter: (templateId, revision) =>
      api(`/api/templates/${templateId}/operations?after=${revision}`, {
        headers: { "X-Session-Id": sessionId },
      }),
    acquireLock: (templateId, blockId, locale) =>
      api(`/api/templates/${templateId}/locks`, {
        method: "POST",
        headers: { "X-Session-Id": sessionId },
        body: JSON.stringify({ blockId, locale: locale ?? null }),
      }),
    renewLock: (templateId, blockId, locale) =>
      api(lockUrl(templateId, blockId, locale), {
        method: "PUT",
        headers: { "X-Session-Id": sessionId },
      }),
    releaseLock: async (templateId, blockId, locale) => {
      await fetch(lockUrl(templateId, blockId, locale), {
        method: "DELETE",
        headers: { "X-Session-Id": sessionId },
        keepalive: true,
      });
    },
  },
});

await editor.load("tpl_123");
