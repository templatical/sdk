/**
 * The platform, ID and public thumbnail of a YouTube or Vimeo URL. The
 * renderer draws a video block as this thumbnail linked to the URL, and the
 * editor canvas shows the same image, so both read it from here.
 */
export interface VideoUrlInfo {
  platform: "youtube" | "vimeo" | "unknown";
  videoId: string | null;
  thumbnailUrl: string | null;
}

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_PATH = /^\/(?:embed|shorts)\/([a-zA-Z0-9_-]{11})(?:\/|$)/i;
const SHORT_LINK_PATH = /^\/([a-zA-Z0-9_-]{11})(?:\/|$)/;
const VIMEO_PATH = /^\/(?:video\/)?(\d+)(?:\/|$)/i;

const UNKNOWN: VideoUrlInfo = {
  platform: "unknown",
  videoId: null,
  thumbnailUrl: null,
};

/** `hostname` is `domain` or one of its subdomains (`www.`, `m.`, `player.`). */
function isHost(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * The http(s) URL in `raw`, or `null`. A scheme-less address such as
 * `youtube.com/watch?v=…` or `youtube.com:443/watch?v=…` is read as https. `URL` lower-cases the host, so an
 * upper-case address-bar paste matches like any other.
 */
function toHttpUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  // `host:443/…` is a bare host with a port, not a `host:` scheme.
  const withScheme = /^[a-z][a-z\d+.-]*:(?!\d+(?:[/?#]|$))/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function youtubeId(url: URL): string | null {
  const host = url.hostname;
  if (isHost(host, "youtu.be")) {
    return url.pathname.match(SHORT_LINK_PATH)?.[1] ?? null;
  }
  if (isHost(host, "youtube-nocookie.com")) {
    const match = url.pathname.match(YOUTUBE_PATH);
    return match && /^\/embed\//i.test(url.pathname) ? match[1] : null;
  }
  if (!isHost(host, "youtube.com")) return null;
  if (/^\/watch\/?$/i.test(url.pathname)) {
    const id = url.searchParams.get("v");
    return id && VIDEO_ID.test(id) ? id : null;
  }
  return url.pathname.match(YOUTUBE_PATH)?.[1] ?? null;
}

/**
 * Only YouTube (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) and Vimeo
 * (`vimeo.com`) hosts and their subdomains count. A look-alike host such as
 * `notyoutube.com` is `unknown`, so the email draws no platform thumbnail for it.
 */
export function parseVideoUrl(url: string | null | undefined): VideoUrlInfo {
  if (typeof url !== "string" || !url) {
    return { ...UNKNOWN };
  }
  const parsed = toHttpUrl(url);
  if (!parsed) {
    return { ...UNKNOWN };
  }

  const youtube = youtubeId(parsed);
  if (youtube) {
    return {
      platform: "youtube",
      videoId: youtube,
      thumbnailUrl: `https://img.youtube.com/vi/${youtube}/maxresdefault.jpg`,
    };
  }

  if (isHost(parsed.hostname, "vimeo.com")) {
    const videoId = parsed.pathname.match(VIMEO_PATH)?.[1];
    if (videoId) {
      return {
        platform: "vimeo",
        videoId,
        // Vimeo has no public thumbnail URL; vumbnail.com serves one by ID.
        thumbnailUrl: `https://vumbnail.com/${videoId}.jpg`,
      };
    }
  }

  return { ...UNKNOWN };
}

/**
 * The image a video block is drawn with: the custom thumbnail when set,
 * otherwise the platform thumbnail of `url`, or `null` when there is neither.
 * The renderer emits no video for `null`.
 */
export function getVideoThumbnail(
  url: string | null | undefined,
  customThumbnail?: string | null,
): string | null {
  if (customThumbnail) {
    return customThumbnail;
  }
  return parseVideoUrl(url).thumbnailUrl;
}
