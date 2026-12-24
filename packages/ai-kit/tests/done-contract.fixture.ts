import type { AiDoneEvent, AiWireErrorCode } from "../src/wire";
import { AI_ERROR_STATUS } from "../src/wire";

const turn: AiDoneEvent = { type: "done", kind: "turn", messageId: null };
const rewrite: AiDoneEvent = {
  type: "done",
  kind: "rewrite",
  html: "<p>Hello</p>",
};
const alt: AiDoneEvent = { type: "done", kind: "alt", alt: "A mug" };
// @ts-expect-error A done event needs kind.
const missing: AiDoneEvent = { type: "done" };
// @ts-expect-error A turn is not identified by messageId alone.
const turnWithoutKind: AiDoneEvent = { type: "done", messageId: null };
// @ts-expect-error A rewrite is not identified by html alone.
const rewriteWithoutKind: AiDoneEvent = { type: "done", html: "<p>Hello</p>" };
// @ts-expect-error Alt text is not identified by alt alone.
const altWithoutKind: AiDoneEvent = { type: "done", alt: "A mug" };

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const errorCodes: Equal<AiWireErrorCode, keyof typeof AI_ERROR_STATUS> = true;

void [
  turn,
  rewrite,
  alt,
  missing,
  turnWithoutKind,
  rewriteWithoutKind,
  altWithoutKind,
  errorCodes,
];
