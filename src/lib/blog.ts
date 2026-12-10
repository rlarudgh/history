/**
 * 블로그 목록용 통합 모델: Hololog(사이트 내 글)와 velog(외부 글)를 한 목록으로 합친다.
 */
import type { PostSummary } from './hololog';
import type { VelogPost } from './velog';

export interface BlogListItem {
  title: string;
  date: string;
  description: string;
  tags: string[];
  href: string;
  /** true면 외부(velog)로 새 탭에서 연다 */
  external: boolean;
  source: 'hololog' | 'velog';
}

/** 같은 글을 양쪽에 올린 경우를 찾기 위한 제목 정규화 (공백·대소문자 무시) */
const normalizeTitle = (title: string) => title.replace(/\s+/g, '').toLowerCase();

/** 두 출처를 날짜 내림차순으로 합친다. 제목이 같으면 사이트 내 글(Hololog)만 남긴다. */
export function mergeBlogPosts(hololog: PostSummary[], velog: VelogPost[]): BlogListItem[] {
  const internal: BlogListItem[] = hololog.map((post) => ({
    title: post.title,
    date: post.date,
    description: post.description,
    tags: post.tags,
    href: `/blog/${post.slug}`,
    external: false,
    source: 'hololog',
  }));

  const internalTitles = new Set(internal.map((item) => normalizeTitle(item.title)));
  const external: BlogListItem[] = velog
    .filter((post) => !internalTitles.has(normalizeTitle(post.title)))
    .map((post) => ({
      title: post.title,
      date: post.date,
      description: post.description,
      tags: [],
      href: post.url,
      external: true,
      source: 'velog',
    }));

  return [...internal, ...external].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
