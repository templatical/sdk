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
// template. `cancel` ends a join still waiting for its stream to open.
type Subscription = { events: EventSource; cancel: (() => void) | null };
const subscriptions = new Map<string, Subscription>();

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
      // The editor has one template open, and a template it closes gets no
      // `leave` until its join returns. So a new join closes this template's
      // old stream and any stream still waiting to open; a closed stream fires
      // no event, so its join is cancelled here.
      for (const [id, other] of subscriptions) {
        if (id !== templateId && !other.cancel) continue;
        other.events.close();
        other.cancel?.();
        subscriptions.delete(id);
      }
      const events = new EventSource(
        `/api/templates/${templateId}/events?sessionId=${sessionId}`,
      );
      let cancelled = false;
      let release = () => {};
      const subscription: Subscription = {
        events,
        cancel: () => {
          cancelled = true;
          release();
        },
      };
      subscriptions.set(templateId, subscription);
      const leave = () => {
        events.close();
        if (subscriptions.get(templateId) === subscription)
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
      // The browser retries a dropped stream on its own; one it gives up on
      // before `/join` returns fails the join and cancels the request.
      const failed = new AbortController();
      events.onerror = () => {
        const closed = events.readyState === EventSource.CLOSED;
        handlers.onConnectionChange(closed ? "offline" : "reconnecting");
        if (closed) failed.abort(new Error("The event stream closed."));
      };
      // Ask for the revision only once the stream is open, so a batch
      // committed in between still arrives as an event.
      try {
        await new Promise<void>((resolve, reject) => {
          release = resolve;
          events.onopen = () => {
            // Only a stream still waiting to open can be cancelled: the
            // reconnect `connected` starts must not cancel this join.
            subscription.cancel = null;
            resolve();
            handlers.onConnectionChange("connected");
          };
          failed.signal.addEventListener(
            "abort",
            () => reject(failed.signal.reason),
            { once: true },
          );
        });
        subscription.cancel = null;
        // A cancelled join belongs to a template the editor already closed.
        if (cancelled) return { revision: 0, locks: [], members: [], leave };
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
