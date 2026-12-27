import { describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { useComments, useCommentListener } from "../src/comments";
import type {
  Comment,
  CommentChange,
  CommentsProvider,
  CommentAuthor,
} from "@templatical/types";

/**
 * Reactive state over a `CommentsProvider`.
 *
 * Two things carry the weight here. First, **the four mutations are `false`-able**
 * and a refused one must *reject* rather than resolve — a resolved promise reads
 * as "saved" to whoever awaited it. Second, **no `user` means nothing is written**:
 * an unattributable comment is worse than no comment feature, so every mutation
 * refuses rather than falling back to an anonymous author.
 */

const USER: CommentAuthor = { id: "u-1", name: "Ada" };
const OTHER: CommentAuthor = { id: "u-2", name: "Grace" };

function comment(id: string, overrides: Partial<Comment> = {}): Comment {
  return {
    id,
    body: `body ${id}`,
    author: USER,
    createdAt: "2026-08-17T10:00:00Z",
    blockId: null,
    parentId: null,
    resolvedAt: null,
    ...overrides,
  };
}

function setup(
  overrides: Partial<CommentsProvider> = {},
  options: {
    templateId?: string | null;
    user?: CommentAuthor | null;
    onError?: (e: Error) => void;
  } = {},
) {
  const provider: CommentsProvider = {
    list: vi.fn(async () => [] as Comment[]),
    create: vi.fn(async () => comment("c-new")),
    update: vi.fn(async (_t: string, id: string) =>
      comment(id, { body: "edited", updatedAt: "2026-08-17T11:00:00Z" }),
    ),
    delete: vi.fn(async () => {}),
    setResolved: vi.fn(async (_t: string, id: string, resolved: boolean) =>
      comment(id, { resolvedAt: resolved ? "2026-08-17T12:00:00Z" : null }),
    ),
    ...overrides,
  };
  const comments = useComments({
    provider,
    getTemplateId: () =>
      options.templateId === undefined ? "tpl-1" : options.templateId,
    getUser: () => (options.user === undefined ? USER : options.user),
    onError: options.onError,
  });
  return { provider, comments };
}

describe("useComments", () => {
  describe("list", () => {
    it("stores what the provider returned, in the provider's order", async () => {
      const threads = [comment("c-2"), comment("c-1")];
      const { comments, provider } = setup({
        list: vi.fn(async () => threads),
      });

      await comments.load();

      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-2", "c-1"]);
      expect(provider.list).toHaveBeenCalledWith("tpl-1", undefined);
    });

    it("forwards params for a headless caller", async () => {
      const { comments, provider } = setup();
      await comments.load({});
      expect(provider.list).toHaveBeenCalledWith("tpl-1", {});
    });

    it("clears isLoading and reports through onError on failure", async () => {
      const onError = vi.fn();
      const { comments } = setup(
        { list: vi.fn(async () => Promise.reject(new Error("boom"))) },
        { onError },
      );

      await expect(comments.load()).rejects.toThrow("boom");
      expect(comments.isLoading.value).toBe(false);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(comments.comments.value).toEqual([]);
    });

    it("refuses without a template rather than listing nothing", async () => {
      const { comments, provider } = setup({}, { templateId: null });
      await expect(comments.load()).rejects.toThrow(/needs a template/);
      expect(provider.list).not.toHaveBeenCalled();
    });
  });

  describe("derived counts", () => {
    it("counts roots plus replies, and unresolved roots separately", async () => {
      const threads = [
        comment("a", { replies: [comment("a1"), comment("a2")] }),
        comment("b", { resolvedAt: "2026-08-17T09:00:00Z" }),
      ];
      const { comments } = setup({ list: vi.fn(async () => threads) });
      await comments.load();

      expect(comments.totalCount.value).toBe(4);
      expect(comments.unresolvedCount.value).toBe(1);
    });

    it("groups by anchored block, counting a thread's replies with it", async () => {
      const threads = [
        comment("a", { blockId: "blk-1", replies: [comment("a1")] }),
        comment("b", { blockId: "blk-1" }),
        comment("c", { blockId: null }),
      ];
      const { comments } = setup({ list: vi.fn(async () => threads) });
      await comments.load();

      expect(comments.commentCountByBlock.value.get("blk-1")).toBe(3);
      expect(comments.commentCountByBlock.value.has("blk-2")).toBe(false);
    });
  });

  describe("create", () => {
    it("passes the language to the provider and keeps it on roots and replies", async () => {
      const { comments, provider } = setup({
        create: vi.fn(async (_templateId, input) =>
          comment(input.parentId ? "r-de" : "c-en", input),
        ),
      });

      await comments.create({ body: "Root", locale: "en" });
      await comments.create({
        body: "Antwort",
        parentId: "c-en",
        locale: "de",
      });

      expect(provider.create).toHaveBeenNthCalledWith(1, "tpl-1", {
        body: "Root",
        locale: "en",
      });
      expect(provider.create).toHaveBeenNthCalledWith(2, "tpl-1", {
        body: "Antwort",
        parentId: "c-en",
        locale: "de",
      });
      expect(comments.find("c-en")?.locale).toBe("en");
      expect(comments.find("r-de")?.locale).toBe("de");
    });

    it("appends a root and fires a created event", async () => {
      const onCreated = vi.fn();
      const created = comment("c-9");
      const { comments, provider } = setup({
        create: vi.fn(async () => created),
        onCreated,
      });

      const result = await comments.create({ body: "hello" });

      expect(result).toBe(created);
      expect(provider.create).toHaveBeenCalledWith("tpl-1", { body: "hello" });
      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-9"]);
      expect(onCreated).toHaveBeenCalledWith(created, { origin: "local" });
    });

    it("nests a reply under its parent rather than appending a root", async () => {
      const reply = comment("r-1", { parentId: "c-1" });
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1")]),
        create: vi.fn(async () => reply),
      });
      await comments.load();

      await comments.create({ body: "re", parentId: "c-1" });

      expect(comments.comments.value).toHaveLength(1);
      expect(comments.comments.value[0].replies?.map((r) => r.id)).toEqual([
        "r-1",
      ]);
    });

    it("clears isSubmitting and leaves the list untouched on failure", async () => {
      const onError = vi.fn();
      const { comments } = setup(
        { create: vi.fn(async () => Promise.reject(new Error("nope"))) },
        { onError },
      );

      await expect(comments.create({ body: "x" })).rejects.toThrow("nope");
      expect(comments.isSubmitting.value).toBe(false);
      expect(comments.comments.value).toEqual([]);
      expect(onError).toHaveBeenCalledTimes(1);
    });
  });

  describe("update", () => {
    it("replaces the comment in place and keeps its replies", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [
          comment("c-1", { replies: [comment("r-1")] }),
        ]),
      });
      await comments.load();

      await comments.update("c-1", { body: "edited" });

      expect(comments.comments.value[0].body).toBe("edited");
      // The update payload carries no replies; dropping them would empty the
      // thread the user is looking at.
      expect(comments.comments.value[0].replies?.map((r) => r.id)).toEqual([
        "r-1",
      ]);
    });

    it("replaces a reply without touching its siblings", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [
          comment("c-1", { replies: [comment("r-1"), comment("r-2")] }),
        ]),
        update: vi.fn(async () =>
          comment("r-2", { parentId: "c-1", body: "edited" }),
        ),
      });
      await comments.load();

      await comments.update("r-2", { body: "edited" });

      const replies = comments.comments.value[0].replies ?? [];
      expect(replies.map((r) => r.body)).toEqual(["body r-1", "edited"]);
    });
  });

  describe("delete", () => {
    it("removes a root and fires a deleted event carrying what was removed", async () => {
      const onDeleted = vi.fn();
      const { comments, provider } = setup({
        list: vi.fn(async () => [comment("c-1"), comment("c-2")]),
        onDeleted,
      });
      await comments.load();
      onDeleted.mockClear();

      await comments.delete("c-1");

      expect(provider.delete).toHaveBeenCalledWith("tpl-1", "c-1");
      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-2"]);
      expect(Object.keys(comments)).not.toContain("remove");
      expect(onDeleted).toHaveBeenCalledWith(
        expect.objectContaining({ id: "c-1" }),
        { origin: "local" },
      );
    });

    it("removes a reply from its parent, leaving the thread standing", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [
          comment("c-1", {
            replies: [
              comment("r-1", { parentId: "c-1" }),
              comment("r-2", { parentId: "c-1" }),
            ],
          }),
        ]),
      });
      await comments.load();

      await comments.delete("r-1");

      expect(comments.comments.value).toHaveLength(1);
      expect(comments.comments.value[0].replies?.map((r) => r.id)).toEqual([
        "r-2",
      ]);
    });
  });

  describe("setResolved", () => {
    it("sends the target state, not a toggle", async () => {
      const { comments, provider } = setup({
        list: vi.fn(async () => [comment("c-1")]),
      });
      await comments.load();

      await comments.setResolved("c-1", true);

      expect(provider.setResolved).toHaveBeenCalledWith("tpl-1", "c-1", true);
      expect(comments.comments.value[0].resolvedAt).toBe(
        "2026-08-17T12:00:00Z",
      );
    });

    it("fires the event the stored result implies, not the one requested", async () => {
      const onResolved = vi.fn();
      // A store that refuses to reopen: asked for `false`, answers "still resolved".
      const { comments } = setup({
        setResolved: vi.fn(async () =>
          comment("c-1", { resolvedAt: "2026-08-17T12:00:00Z" }),
        ),
        onResolved,
      });

      await comments.setResolved("c-1", false);

      expect(onResolved).toHaveBeenCalledWith(
        expect.objectContaining({ resolvedAt: "2026-08-17T12:00:00Z" }),
        { origin: "local" },
      );
    });
  });

  describe("permissions — a mutation the provider withheld", () => {
    it("reports each capability off the provider's shape", () => {
      const { comments } = setup({
        create: false,
        update: false,
        delete: false,
        setResolved: false,
      });
      expect(comments.canCreate.value).toBe(false);
      expect(comments.canUpdate.value).toBe(false);
      expect(comments.canDelete.value).toBe(false);
      expect(comments.canResolve.value).toBe(false);
    });

    it("reports each capability true when supplied", () => {
      const { comments } = setup();
      expect(comments.canCreate.value).toBe(true);
      expect(comments.canUpdate.value).toBe(true);
      expect(comments.canDelete.value).toBe(true);
      expect(comments.canResolve.value).toBe(true);
    });

    it("rejects rather than no-ops, so a caller can't read success", async () => {
      const { comments } = setup({
        create: false,
        update: false,
        delete: false,
        setResolved: false,
      });

      await expect(comments.create({ body: "x" })).rejects.toThrow(
        /create is disabled by the provider/,
      );
      await expect(comments.update("c-1", { body: "x" })).rejects.toThrow(
        /update is disabled by the provider/,
      );
      await expect(comments.delete("c-1")).rejects.toThrow(
        /delete is disabled by the provider/,
      );
      await expect(comments.setResolved("c-1", true)).rejects.toThrow(
        /setResolved is disabled by the provider/,
      );
    });

    it("still lists — the read-only review", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1")]),
        create: false,
        update: false,
        delete: false,
        setResolved: false,
      });

      await comments.load();
      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-1"]);
    });
  });

  describe("no user — degrades to unwritable, never anonymous", () => {
    it("refuses every mutation with an actionable message", async () => {
      const { comments, provider } = setup({}, { user: null });

      for (const call of [
        () => comments.create({ body: "x" }),
        () => comments.update("c-1", { body: "x" }),
        () => comments.delete("c-1"),
        () => comments.setResolved("c-1", true),
      ]) {
        await expect(call()).rejects.toThrow(/who is commenting/);
      }

      expect(provider.create).not.toHaveBeenCalled();
      expect(provider.update).not.toHaveBeenCalled();
      expect(provider.delete).not.toHaveBeenCalled();
      expect(provider.setResolved).not.toHaveBeenCalled();
    });

    it("still reads, so existing threads stay visible", async () => {
      const { comments } = setup(
        { list: vi.fn(async () => [comment("c-1")]) },
        { user: null },
      );
      await comments.load();
      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-1"]);
    });

    it("owns nothing, so no edit or delete affordance can appear", async () => {
      const { comments } = setup({}, { user: null });
      expect(comments.isOwn(comment("c-1", { author: USER }))).toBe(false);
    });

    it("reads the user through a getter, so one arriving late works", async () => {
      // A consumer may supply the user after setup or swap it; a snapshot at
      // setup would keep attributing comments to the earlier identity.
      const user = ref<CommentAuthor | null>(null);
      const provider: CommentsProvider = {
        list: vi.fn(async () => []),
        create: vi.fn(async () => comment("c-1")),
        update: false,
        delete: false,
        setResolved: false,
      };
      const comments = useComments({
        provider,
        getTemplateId: () => "tpl-1",
        getUser: () => user.value,
      });

      await expect(comments.create({ body: "x" })).rejects.toThrow(
        /who is commenting/,
      );

      user.value = USER;
      await expect(comments.create({ body: "x" })).resolves.toMatchObject({
        id: "c-1",
      });
    });
  });

  describe("isOwn", () => {
    it("is true only for the current user's own comment", () => {
      const { comments } = setup();
      expect(comments.isOwn(comment("a", { author: USER }))).toBe(true);
      expect(comments.isOwn(comment("b", { author: OTHER }))).toBe(false);
    });
  });

  describe("find", () => {
    it("locates roots and replies, and answers null for neither", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [
          comment("c-1", { replies: [comment("r-1")] }),
        ]),
      });
      await comments.load();

      expect(comments.find("c-1")?.id).toBe("c-1");
      expect(comments.find("r-1")?.id).toBe("r-1");
      expect(comments.find("nope")).toBe(null);
    });
  });

  describe("applyRemote* — what a subscribe feeds", () => {
    it("adds a remote root and fires created", async () => {
      const onCreated = vi.fn();
      const { comments } = setup({ onCreated });

      comments.applyRemoteCreate(comment("c-9"));

      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-9"]);
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({ id: "c-9" }),
        { origin: "remote" },
      );
    });

    it("reports nothing for a reply whose parent thread isn't loaded", async () => {
      const onCreated = vi.fn();
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1")]),
        onCreated,
      });
      await comments.load();

      comments.applyRemoteCreate(
        comment("r-1", { parentId: "missing-parent" }),
      );

      expect(comments.comments.value.map((c) => c.id)).toEqual(["c-1"]);
      expect(onCreated).not.toHaveBeenCalled();
    });

    it("is echo-safe: a create for a comment already present replaces it", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1", { body: "first" })]),
      });
      await comments.load();

      comments.applyRemoteCreate(comment("c-1", { body: "first" }));

      expect(comments.comments.value).toHaveLength(1);
      expect(comments.comments.value[0].body).toBe("first");
    });

    it("is echo-safe for a reply: does not reassign comments.value's array identity", async () => {
      const onCreated = vi.fn();
      const reply = comment("r-1", { parentId: "c-1", body: "reply body" });
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1", { replies: [reply] })]),
        onCreated,
      });
      await comments.load();
      const before = comments.comments.value;

      comments.applyRemoteCreate(
        comment("r-1", { parentId: "c-1", body: "reply body" }),
      );

      expect(comments.comments.value).toBe(before);
      expect(onCreated).not.toHaveBeenCalled();
    });

    it("replaces on update and reports resolved off resolvedAt", async () => {
      const onResolved = vi.fn();
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1")]),
        onResolved,
      });
      await comments.load();
      onResolved.mockClear();

      comments.applyRemoteUpdate(
        comment("c-1", { resolvedAt: "2026-08-17T12:00:00Z" }),
      );

      expect(comments.comments.value[0].resolvedAt).toBe(
        "2026-08-17T12:00:00Z",
      );
      expect(onResolved.mock.calls[0][1]).toEqual({ origin: "remote" });
    });

    it("reports a plain body change as updated", async () => {
      const onUpdated = vi.fn();
      const { comments } = setup({
        list: vi.fn(async () => [comment("c-1")]),
        onUpdated,
      });
      await comments.load();
      onUpdated.mockClear();

      comments.applyRemoteUpdate(comment("c-1", { body: "changed" }));

      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ body: "changed" }),
        { origin: "remote" },
      );
    });

    it("removes a remote delete using the parent the transport supplied", async () => {
      const { comments } = setup({
        list: vi.fn(async () => [
          comment("c-1", { replies: [comment("r-1", { parentId: "c-1" })] }),
        ]),
      });
      await comments.load();

      comments.applyRemoteDelete("r-1", "c-1");

      expect(comments.comments.value[0].replies).toEqual([]);
    });

    it("fires no event for a delete of something never loaded", () => {
      const onEvent = vi.fn();
      const { comments } = setup({
        onCreated: onEvent,
        onUpdated: onEvent,
        onDeleted: onEvent,
        onResolved: onEvent,
        onUnresolved: onEvent,
      });

      comments.applyRemoteDelete("never-seen", null);

      expect(onEvent).not.toHaveBeenCalled();
      expect(comments.comments.value).toEqual([]);
    });
  });

  describe("outward events", () => {
    it("fires the named event with local origin for each mutation", async () => {
      const onCreated = vi.fn();
      const onResolved = vi.fn();
      const { comments } = setup({ onCreated, onResolved });

      await comments.create({ body: "hi" });
      expect(onCreated).toHaveBeenCalledTimes(1);
      expect(onCreated.mock.calls[0][0].id).toBe("c-new");
      expect(onCreated.mock.calls[0][1]).toEqual({ origin: "local" });

      await comments.setResolved("c-new", true);
      expect(onResolved).toHaveBeenCalledTimes(1);
      expect(onResolved.mock.calls[0][1]).toEqual({ origin: "local" });
    });

    it("picks resolved vs unresolved from the stored result, not the request", async () => {
      const onResolved = vi.fn();
      const onUnresolved = vi.fn();
      // The store refuses to reopen: asked for false, returns still-resolved.
      const { comments } = setup({
        onResolved,
        onUnresolved,
        setResolved: vi.fn(async (_t: string, id: string) =>
          comment(id, { resolvedAt: "2026-08-17T12:00:00Z" }),
        ),
      });

      await comments.setResolved("c-1", false);

      expect(onResolved).toHaveBeenCalledTimes(1);
      expect(onUnresolved).not.toHaveBeenCalled();
    });

    it("keeps the mutation successful when a handler throws", async () => {
      const onError = vi.fn();
      const { comments } = setup(
        {
          onCreated: () => {
            throw new Error("handler blew up");
          },
        },
        { onError },
      );

      await expect(comments.create({ body: "hi" })).resolves.toMatchObject({
        id: "c-new",
      });
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0][0].message).toBe("handler blew up");
    });

    it("wraps a non-Error throw so onError still sees a message", async () => {
      const onError = vi.fn();
      const { comments } = setup(
        {
          onCreated: () => {
            throw "boom";
          },
        },
        { onError },
      );

      await expect(comments.create({ body: "hi" })).resolves.toMatchObject({
        id: "c-new",
      });
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
      expect(onError.mock.calls[0][0].message).toBe("boom");
    });
  });
});

describe("useCommentListener", () => {
  function listen(
    subscribe: CommentsProvider["subscribe"],
    templateId = ref<string | null>("tpl-1"),
  ) {
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      ...(subscribe ? { subscribe } : {}),
    };
    const comments = useComments({
      provider,
      getTemplateId: () => templateId.value,
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => templateId.value,
      });
    });
    return { comments, provider, scope, templateId };
  }

  it("keeps each subscribed root and reply's language", () => {
    let emit!: (change: CommentChange) => void;
    const { comments, scope } = listen((_templateId, onChange) => {
      emit = onChange;
      return () => {};
    });
    try {
      emit({ type: "created", comment: comment("c-en", { locale: "en" }) });
      emit({
        type: "created",
        comment: comment("r-de", { parentId: "c-en", locale: "de" }),
      });
      expect(comments.find("c-en")?.locale).toBe("en");
      expect(comments.find("r-de")?.locale).toBe("de");
    } finally {
      scope.stop();
    }
  });

  it("does nothing at all when the provider has no subscribe", () => {
    // Realtime is separable: comments without it work identically.
    const { comments } = listen(undefined);
    expect(comments.comments.value).toEqual([]);
  });

  it("subscribes to the template that is open", () => {
    const subscribe = vi.fn(() => () => {});
    listen(subscribe);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(subscribe.mock.calls[0][0]).toBe("tpl-1");
  });

  it("does not subscribe before a template exists", () => {
    const subscribe = vi.fn(() => () => {});
    listen(subscribe, ref<string | null>(null));
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("feeds all three change kinds into the matching apply path", () => {
    let emit: ((change: CommentChange) => void) | null = null;
    const { comments } = listen((_t, onChange) => {
      emit = onChange;
      return () => {};
    });

    emit!({ type: "created", comment: comment("c-9") });
    expect(comments.comments.value.map((c) => c.id)).toEqual(["c-9"]);

    emit!({ type: "updated", comment: comment("c-9", { body: "remote" }) });
    expect(comments.comments.value[0].body).toBe("remote");

    emit!({ type: "deleted", commentId: "c-9" });
    expect(comments.comments.value).toEqual([]);
  });

  it("uses the parentId a deleted change carries, without loading the thread", () => {
    let emit: ((change: CommentChange) => void) | null = null;
    const { comments } = listen((_t, onChange) => {
      emit = onChange;
      return () => {};
    });

    emit!({ type: "created", comment: comment("c-1") });
    emit!({
      type: "created",
      comment: comment("r-1", { parentId: "c-1" }),
    });
    expect(comments.comments.value[0].replies?.map((r) => r.id)).toEqual([
      "r-1",
    ]);

    emit!({ type: "deleted", commentId: "r-1", parentId: "c-1" });
    expect(comments.comments.value[0].replies).toEqual([]);
    expect(comments.comments.value).toHaveLength(1);
  });

  it("resubscribes to the new template and drops the old subscription", async () => {
    const unsubscribe = vi.fn();
    const subscribe = vi.fn(() => unsubscribe);
    const templateId = ref<string | null>("tpl-1");
    listen(subscribe, templateId);

    templateId.value = "tpl-2";
    await nextTick();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledTimes(2);
    expect(subscribe.mock.calls[1][0]).toBe("tpl-2");
  });

  it("reports a subscribe that throws on a template change without failing the change", async () => {
    const onError = vi.fn();
    const templateId = ref<string | null>("tpl-1");
    const subscribe = vi.fn((id: string) => {
      if (id === "tpl-2") throw new Error("transport down");
      return () => {};
    });
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => templateId.value,
      getUser: () => USER,
    });
    effectScope().run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => templateId.value,
        onError,
      });
    });

    // Reaching the next line proves the template change didn't throw.
    templateId.value = "tpl-2";
    expect(subscribe).toHaveBeenCalledTimes(1);

    await nextTick();
    expect(subscribe).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("transport down");
  });

  it("keeps only the latest subscription when subscribe changes the template itself", async () => {
    const templateId = ref<string | null>("tpl-1");
    const unsubscribed: string[] = [];
    const emits = new Map<string, (c: CommentChange) => void>();
    const subscribe = vi.fn(
      (id: string, onChange: (c: CommentChange) => void) => {
        emits.set(id, onChange);
        if (id === "tpl-2") templateId.value = "tpl-3";
        return () => unsubscribed.push(id);
      },
    );
    const { comments, scope } = listen(subscribe, templateId);

    templateId.value = "tpl-2";
    await nextTick();
    await nextTick();

    expect(subscribe.mock.calls.map((call) => call[0])).toEqual([
      "tpl-1",
      "tpl-2",
      "tpl-3",
    ]);
    expect(unsubscribed).toEqual(["tpl-1", "tpl-2"]);

    emits.get("tpl-2")!({ type: "created", comment: comment("stale") });
    expect(comments.comments.value).toEqual([]);

    scope.stop();
    expect(unsubscribed).toEqual(["tpl-1", "tpl-2", "tpl-3"]);
  });

  it("does not subscribe after disposal when the template changed just before", async () => {
    const subscribe = vi.fn(() => () => {});
    const templateId = ref<string | null>("tpl-1");
    const { scope } = listen(subscribe, templateId);

    templateId.value = "tpl-2";
    scope.stop();
    await nextTick();

    expect(subscribe.mock.calls.map((call) => call[0])).toEqual(["tpl-1"]);
  });

  it("ignores an event from the old template once the id changed, before re-subscribing", async () => {
    const emits = new Map<string, (c: CommentChange) => void>();
    const templateId = ref<string | null>("tpl-1");
    const { comments } = listen((id, onChange) => {
      emits.set(id, onChange);
      return () => {};
    }, templateId);

    templateId.value = "tpl-2";
    emits.get("tpl-1")!({ type: "created", comment: comment("stale") });
    expect(comments.comments.value).toEqual([]);

    await nextTick();
    emits.get("tpl-2")!({ type: "created", comment: comment("fresh") });
    expect(comments.comments.value.map((c) => c.id)).toEqual(["fresh"]);
  });

  it("unsubscribes once when the scope is disposed inside the first subscribe", () => {
    const unsubscribe = vi.fn();
    let scope: ReturnType<typeof effectScope> | null = null;
    const result = listen(() => {
      scope?.stop();
      return unsubscribe;
    }, ref<string | null>(null));
    scope = result.scope;

    result.templateId.value = "tpl-1";
    return nextTick().then(() => {
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });
  });

  it("unsubscribes once when the scope is disposed inside a re-subscribe", async () => {
    const unsubscribe = vi.fn();
    const templateId = ref<string | null>("tpl-1");
    let scope: ReturnType<typeof effectScope> | null = null;
    const result = listen((id) => {
      if (id === "tpl-2") {
        scope?.stop();
        return unsubscribe;
      }
      return () => {};
    }, templateId);
    scope = result.scope;

    templateId.value = "tpl-2";
    await nextTick();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("logs a subscribe error when no onError is given", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const templateId = ref<string | null>("tpl-1");
    listen((id) => {
      if (id === "tpl-2") throw new Error("transport down");
      return () => {};
    }, templateId);

    templateId.value = "tpl-2";
    await nextTick();

    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toBe(
      "[Templatical] Comments subscribe failed:",
    );
    expect((error.mock.calls[0][1] as Error).message).toBe("transport down");
    error.mockRestore();
  });

  it("re-subscribes when the id changes and comes back before the microtask", async () => {
    const emits = new Map<string, (c: CommentChange) => void>();
    const subscribe = vi.fn(
      (id: string, onChange: (c: CommentChange) => void) => {
        emits.set(id, onChange);
        return () => {};
      },
    );
    const templateId = ref<string | null>("tpl-1");
    const { comments } = listen(subscribe, templateId);

    templateId.value = "tpl-2";
    templateId.value = "tpl-1";
    await nextTick();

    expect(subscribe.mock.calls.map((call) => call[0])).toEqual([
      "tpl-1",
      "tpl-1",
    ]);
    emits.get("tpl-1")!({ type: "created", comment: comment("back") });
    expect(comments.comments.value.map((c) => c.id)).toEqual(["back"]);
  });

  it("keeps the subscription when the template object changes but its id does not", async () => {
    const emits: ((c: CommentChange) => void)[] = [];
    const unsubscribe = vi.fn();
    const subscribe = vi.fn(
      (_id: string, onChange: (c: CommentChange) => void) => {
        emits.push(onChange);
        return unsubscribe;
      },
    );
    const template = ref<{ id: string; name: string } | null>({
      id: "tpl-1",
      name: "Old",
    });
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => template.value?.id ?? null,
      getUser: () => USER,
    });
    effectScope().run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => template.value?.id ?? null,
      });
    });

    template.value = { id: "tpl-1", name: "Renamed" };
    emits[0]({ type: "created", comment: comment("during") });
    await nextTick();

    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(comments.comments.value.map((c) => c.id)).toEqual(["during"]);
  });

  it("subscribes to the new template even when the old unsubscribe throws", async () => {
    const onError = vi.fn();
    const templateId = ref<string | null>("tpl-1");
    const subscribe = vi.fn((id: string) =>
      id === "tpl-1"
        ? () => {
            throw new Error("close failed");
          }
        : () => {},
    );
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => templateId.value,
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => templateId.value,
        onError,
      });
    });

    templateId.value = "tpl-2";
    await nextTick();

    expect(subscribe.mock.calls.map((call) => call[0])).toEqual([
      "tpl-1",
      "tpl-2",
    ]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("close failed");
    scope.stop();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("unsubscribes once when the scope is disposed inside the immediate first subscribe", () => {
    const unsubscribe = vi.fn();
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe: () => {
        scope.stop();
        return unsubscribe;
      },
    };
    const comments = useComments({
      provider,
      getTemplateId: () => "tpl-1",
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({ comments, provider, getTemplateId: () => "tpl-1" });
    });

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("reports a throwing handle returned after disposal inside the first subscribe", () => {
    const onError = vi.fn();
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe: () => {
        scope.stop();
        return () => {
          throw new Error("close failed");
        };
      },
    };
    const comments = useComments({
      provider,
      getTemplateId: () => "tpl-1",
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => "tpl-1",
        onError,
      });
    });

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("close failed");
  });

  it("opens no new subscription when the old unsubscribe disposes the scope", async () => {
    const templateId = ref<string | null>("tpl-1");
    let scope: ReturnType<typeof effectScope> | null = null;
    const subscribe = vi.fn((id: string) =>
      id === "tpl-1" ? () => scope?.stop() : () => {},
    );
    const result = listen(subscribe, templateId);
    scope = result.scope;

    templateId.value = "tpl-2";
    await nextTick();

    expect(subscribe.mock.calls.map((call) => call[0])).toEqual(["tpl-1"]);
  });

  it("opens no new subscription when onError disposes the scope after a throwing unsubscribe", async () => {
    const templateId = ref<string | null>("tpl-1");
    const subscribe = vi.fn((id: string) =>
      id === "tpl-1"
        ? () => {
            throw new Error("close failed");
          }
        : () => {},
    );
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => templateId.value,
      getUser: () => USER,
    });
    const scope = effectScope();
    const onError = vi.fn(() => scope.stop());
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => templateId.value,
        onError,
      });
    });

    templateId.value = "tpl-2";
    await nextTick();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(subscribe.mock.calls.map((call) => call[0])).toEqual(["tpl-1"]);
  });

  it("unsubscribes when the scope is disposed", () => {
    const unsubscribe = vi.fn();
    const { scope } = listen(() => unsubscribe);

    expect(unsubscribe).not.toHaveBeenCalled();
    scope.stop();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("does not fire again when a transport echoes your own write back", async () => {
    const onCreated = vi.fn();
    let push: ((c: CommentChange) => void) | null = null;
    const provider: CommentsProvider = {
      list: vi.fn(async () => []),
      create: vi.fn(async () => comment("c-1")),
      update: false,
      delete: false,
      setResolved: false,
      subscribe: (_t, onChange) => {
        push = onChange;
        return () => {};
      },
      onCreated,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => "tpl-1",
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => "tpl-1",
      });
    });

    await comments.create({ body: "hi" });
    expect(onCreated).toHaveBeenCalledTimes(1);

    // The provider's own broadcast comes back to the originator, which the
    // `subscribe` contract explicitly permits.
    push!({ type: "created", comment: comment("c-1") });

    expect(comments.comments.value.map((c) => c.id)).toEqual(["c-1"]);
    expect(onCreated).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it("still fires for a remote change that alters something", async () => {
    // The suppression must key on "nothing changed", never on "it came from
    // subscribe" — a colleague's genuine edit has to get through.
    const onUpdated = vi.fn();
    let push: ((c: CommentChange) => void) | null = null;
    const provider: CommentsProvider = {
      list: vi.fn(async () => [comment("c-1")]),
      create: false,
      update: false,
      delete: false,
      setResolved: false,
      subscribe: (_t, onChange) => {
        push = onChange;
        return () => {};
      },
      onUpdated,
    };
    const comments = useComments({
      provider,
      getTemplateId: () => "tpl-1",
      getUser: () => USER,
    });
    const scope = effectScope();
    scope.run(() => {
      useCommentListener({
        comments,
        provider,
        getTemplateId: () => "tpl-1",
      });
    });
    await comments.load();

    push!({ type: "updated", comment: comment("c-1", { body: "edited" }) });

    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(onUpdated.mock.calls[0][1]).toEqual({ origin: "remote" });
    scope.stop();
  });
});
