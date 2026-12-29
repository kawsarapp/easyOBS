import { EASYOBS_META, RssFeedConfig, TickerItem, sanitizeText } from "@kawsar/shared";

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    );
}

/**
 * Parses standard RSS 2.0 (<item><title>) and Atom (<entry><title>) XML feeds
 * cleanly with strict XSS sanitization and zero heavy XML dependencies.
 */
export function parseRssOrAtomXml(
  xml: string,
  sourceName: string,
  maxItems = 15
): TickerItem[] {
  const items: TickerItem[] = [];
  const blockRegex = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = blockRegex.exec(xml)) !== null && items.length < maxItems) {
    const block = match[2] ?? "";
    const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(block);
    if (!titleMatch?.[1]) continue;

    const decoded = decodeXmlEntities(titleMatch[1]);
    const cleanTitle = sanitizeText(decoded, 260);
    if (!cleanTitle) continue;

    idx += 1;
    items.push({
      id: `${EASYOBS_META.obsIdPrefix}rss_${idx}_${Date.now()}`,
      text: cleanTitle,
      source: sanitizeText(sourceName, 60),
      enabled: true
    });
  }

  return items;
}

export async function fetchRssFeeds(
  feeds: readonly RssFeedConfig[],
  maxTotal = 15
): Promise<{ items: TickerItem[]; errors: string[] }> {
  const activeFeeds = feeds.filter((f) => f.enabled && f.url);
  if (activeFeeds.length === 0) {
    return { items: [], errors: [] };
  }

  const allItems: TickerItem[] = [];
  const errors: string[] = [];

  await Promise.all(
    activeFeeds.map(async (feed) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const res = await fetch(feed.url, {
            signal: controller.signal,
            headers: {
              "User-Agent": `${EASYOBS_META.appName}/${EASYOBS_META.version} (${EASYOBS_META.appId})`
            }
          });
          if (!res.ok) {
            errors.push(`${feed.name}: HTTP ${res.status}`);
            return;
          }
          const xml = await res.text();
          const parsed = parseRssOrAtomXml(xml, feed.name || "RSS", maxTotal);
          allItems.push(...parsed);
        } finally {
          clearTimeout(timeout);
        }
      } catch (err) {
        errors.push(
          `${feed.name}: ${err instanceof Error ? err.message : "Failed to fetch"}`
        );
      }
    })
  );

  return {
    items: allItems.slice(0, maxTotal),
    errors
  };
}
