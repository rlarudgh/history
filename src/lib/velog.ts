/**
 * velog RSS 클라이언트
 *
 * 공개 RSS(https://v2.velog.io/rss/@{username})에서 글 목록을 가져온다. API 키가 필요 없다.
 * Cloudflare Workers에는 DOMParser가 없으므로 RSS 2.0의 <item> 구조만 가볍게 파싱한다.
 */

export interface VelogPost {
  title: string;
  /** velog 글 주소 (https://velog.io/...) */
  url: string;
  /** ISO 8601 */
  date: string;
  /** 본문 HTML에서 뽑은 짧은 요약 */
  description: string;
}

const RSS_BASE_URL = 'https://v2.velog.io/rss';
const DESCRIPTION_MAX_LENGTH = 140;
const FETCH_TIMEOUT_MS = 5000;
/** Cloudflare 엣지 캐시 시간: 방문마다 velog를 호출하지 않도록 */
const CACHE_TTL_SECONDS = 1800;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const point =
        code[1]?.toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(point) ? String.fromCodePoint(point) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** <tag>값</tag>을 꺼낸다. CDATA면 그대로, 아니면 XML 엔티티를 풀어서 돌려준다. */
function readTag(xml: string, tag: string): string {
  const raw = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]?.trim() ?? '';
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? (cdata[1] ?? '') : decodeEntities(raw);
}

/** 본문 HTML → 한 줄 요약 텍스트 */
function toExcerpt(html: string): string {
  // 블록 경계(문단·줄바꿈 등)는 공백으로, 인라인 태그(<strong> 등)는 그냥 지워 "일본 에서" 같은 띄어쓰기를 막는다
  const plain = html
    .replace(/<\/(p|div|li|pre|blockquote|h[1-6])>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '');
  const text = decodeEntities(plain).replace(/\s+/g, ' ').trim();
  return text.length > DESCRIPTION_MAX_LENGTH
    ? `${text.slice(0, DESCRIPTION_MAX_LENGTH).trimEnd()}…`
    : text;
}

/** https 주소만 허용 (javascript: 등 차단) */
function toSafeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** RSS XML → 글 목록. 제목·주소·날짜가 올바르지 않은 항목은 건너뛴다. */
export function parseVelogRss(xml: string): VelogPost[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items.flatMap((item) => {
    const title = readTag(item, 'title').trim();
    const url = toSafeUrl(readTag(item, 'link'));
    const time = Date.parse(readTag(item, 'pubDate'));
    if (!title || !url || Number.isNaN(time)) return [];
    return [
      {
        title,
        url,
        date: new Date(time).toISOString(),
        description: toExcerpt(readTag(item, 'description')),
      },
    ];
  });
}

/** velog 글 목록을 가져온다. 실패하면 예외를 던진다. */
export async function getVelogPosts(username: string): Promise<VelogPost[]> {
  const init = {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    // Cloudflare Workers 전용 옵션 (다른 런타임에서는 무시됨)
    cf: { cacheTtl: CACHE_TTL_SECONDS, cacheEverything: true },
  } as RequestInit;
  const res = await fetch(`${RSS_BASE_URL}/@${encodeURIComponent(username)}`, init);
  if (!res.ok) {
    throw new Error(`velog RSS ${res.status} ${res.statusText}`);
  }
  return parseVelogRss(await res.text());
}
