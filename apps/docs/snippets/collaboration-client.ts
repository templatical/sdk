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
  // An unreadable success body is a failure, never empty state.
  if (response.ok) return response.json();
  const body = await response.json().catch(() => ({}));
  throw Object.assign(new Error(body.message ?? `HTTP ${response.status}`), {
    statusCode: response.status,
    code: body.code,
    holder: body.holder,
    holders: body.holders,
  });
}

// Server-sent events carry the other sessions' changes, one subscription per
// template.
const subscriptions = new Map<string, EventSource>();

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
      // The editor aborts `signal` when it no longer wants this join: it
      // closed the template, or it joins again after a reconnect.
      const { signal } = session;
      if (signal.aborted) throw signal.reason;
      // A reconnect's join replaces this template's stream.
      subscriptions.get(templateId)?.close();
      const events = new EventSource(
        `/api/templates/${templateId}/events?sessionId=${sessionId}`,
      );
      subscriptions.set(templateId, events);
      const leave = () => {
        events.close();
        if (subscriptions.get(templateId) === events)
          subscriptions.delete(templateId);
      };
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
      // `failed` ends the join: the editor's abort, or the browser giving up
      // on the stream (it retries a dropped one on its own).
      const failed = new AbortController();
      signal.addEventListener("abort", () => failed.abort(signal.reason), {
        once: true,
      });
      events.onerror = () => {
        const closed = events.readyState === EventSource.CLOSED;
        handlers.onConnectionChange(closed ? "offline" : "reconnecting");
        if (closed) failed.abort(new Error("The event stream closed."));
      };
      try {
        // Ask for the revision only once the stream is open, so a batch
        // committed in between still arrives as an event.
        await new Promise<void>((resolve, reject) => {
          events.onopen = () => {
            resolve();
            handlers.onConnectionChange("connected");
          };
          failed.signal.addEventListener(
            "abort",
            () => reject(failed.signal.reason),
            { once: true },
          );
        });
        const state = await api(`/api/templates/${templateId}/join`, {
          method: "POST",
          headers: { "X-Session-Id": sessionId },
          signal: failed.signal,
        });
        return { ...state, leave };
      } catch (error) {
        // A failed join returns no `leave`, so close its stream here.
        leave();
        throw error;
      }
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
