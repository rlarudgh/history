import { mergeBlogPosts } from '../src/lib/blog';
import { parseVelogRss } from '../src/lib/velog';
import { expect, test } from './fixtures';

const SAMPLE_RSS = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel>
  <title>k0h5.log</title>
  <item>
    <title><![CDATA[[OAuth] Flutter로 Line OAuth 구현해보기]]></title>
    <link>https://velog.io/@kimkh05/line-oauth</link>
    <pubDate>Mon, 12 Jan 2026 08:53:25 GMT</pubDate>
    <description><![CDATA[<p>Line은 <strong>일본</strong>에서 많이 쓰입니다.</p><p><img src="x.png" alt=""></p><pre>a &lt; b &amp;&amp; c</pre>]]></description>
  </item>
  <item>
    <title>Tom &amp; Jerry</title>
    <link>https://velog.io/@kimkh05/tom</link>
    <pubDate>Wed, 26 Nov 2025 08:35:05 GMT</pubDate>
    <description>&lt;p&gt;escaped&lt;/p&gt;</description>
  </item>
  <item>
    <title>위험한 링크</title>
    <link>javascript:alert(1)</link>
    <pubDate>Wed, 26 Nov 2025 08:35:05 GMT</pubDate>
  </item>
  <item>
    <title>날짜 없음</title>
    <link>https://velog.io/@kimkh05/no-date</link>
  </item>
</channel></rss>`;

test.describe('velog RSS 파싱', () => {
  test('CDATA 제목과 본문 HTML을 요약 텍스트로 변환해야 함', () => {
    const [first] = parseVelogRss(SAMPLE_RSS);

    expect(first).toEqual({
      title: '[OAuth] Flutter로 Line OAuth 구현해보기',
      url: 'https://velog.io/@kimkh05/line-oauth',
      date: '2026-01-12T08:53:25.000Z',
      description: 'Line은 일본에서 많이 쓰입니다. a < b && c',
    });
  });

  test('CDATA가 아닌 값은 XML 엔티티를 풀어야 함', () => {
    const posts = parseVelogRss(SAMPLE_RSS);

    expect(posts[1]?.title).toBe('Tom & Jerry');
    expect(posts[1]?.description).toBe('escaped');
  });

  test('https가 아닌 주소나 날짜가 없는 글은 제외해야 함', () => {
    const titles = parseVelogRss(SAMPLE_RSS).map((post) => post.title);

    expect(titles).not.toContain('위험한 링크');
    expect(titles).not.toContain('날짜 없음');
    expect(titles).toHaveLength(2);
  });

  test('긴 본문은 말줄임표로 잘라야 함', () => {
    const long = 'ㄱ'.repeat(300);
    const xml = `<item><title>t</title><link>https://velog.io/@a/t</link><pubDate>Mon, 12 Jan 2026 00:00:00 GMT</pubDate><description>${long}</description></item>`;

    const [post] = parseVelogRss(xml);

    expect(post?.description.endsWith('…')).toBe(true);
    expect(post?.description.length).toBeLessThanOrEqual(141);
  });
});

test.describe('블로그 목록 병합', () => {
  const hololog = [
    { slug: 'a', title: 'Same Title', date: '2025-01-01', description: '', tags: ['x'] },
    { slug: 'b', title: '오래된 글', date: '2024-01-01', description: '', tags: [] },
  ];
  const velog = [
    {
      title: 'same  title',
      url: 'https://velog.io/@k/same',
      date: '2026-01-01T00:00:00.000Z',
      description: '',
    },
    {
      title: '최신 velog 글',
      url: 'https://velog.io/@k/new',
      date: '2026-02-01T00:00:00.000Z',
      description: '',
    },
  ];

  test('날짜 내림차순으로 합치고 외부 글은 표시해야 함', () => {
    const merged = mergeBlogPosts(hololog, velog);

    expect(merged.map((item) => item.title)).toEqual(['최신 velog 글', 'Same Title', '오래된 글']);
    expect(merged[0]).toMatchObject({
      external: true,
      source: 'velog',
      href: 'https://velog.io/@k/new',
    });
    expect(merged[1]).toMatchObject({ external: false, source: 'hololog', href: '/blog/a' });
  });

  test('제목이 같은 글은 사이트 내 글만 남겨야 함', () => {
    const merged = mergeBlogPosts(hololog, velog);

    expect(
      merged.filter((item) => item.title.toLowerCase().replace(/\s/g, '') === 'sametitle')
    ).toHaveLength(1);
  });
});

test.describe('블로그 페이지', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/blog');
  });

  test('페이지가 로드되고 velog 프로필 링크가 새 탭으로 열려야 함', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: '블로그' })).toBeVisible();

    const profile = page.getByRole('link', { name: /velog에서 보기/ });
    await expect(profile).toHaveAttribute('href', 'https://velog.io/@kimkh05');
    await expect(profile).toHaveAttribute('target', '_blank');
    await expect(profile).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('velog 글은 velog로 새 탭에서 열려야 함', async ({ page }) => {
    const links = page.locator('article[data-source="velog"] a');

    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', /^https:\/\/velog\.io\//);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
