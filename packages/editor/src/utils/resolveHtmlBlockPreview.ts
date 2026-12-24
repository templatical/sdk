/**
 * Normalize `htmlBlockPreview` for the provide/inject layer.
 * Only `true` turns the sandboxed preview on. Omitted and `false` stay off.
 */
export function resolveHtmlBlockPreview(config: boolean | undefined): boolean {
  return config === true;
}
