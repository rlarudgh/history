import { expect, type Page, test } from './fixtures';

const ogImage = (page: Page) => page.locator('meta[property="og:image"]');

test.describe('링크 공유 미리보기 (OG 메타)', () => {
  test('홈은 공용 OG 이미지와 크기 정보를 가져야 함', async ({ page }) => {
    await page.goto('/');

    await expect(ogImage(page)).toHaveAttribute('content', /\/og-image\.png$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      'content',
      '1200'
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
  });

  test('공용 OG 이미지 파일이 제공되어야 함', async ({ request }) => {
    const res = await request.get('/og-image.png');
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('image/png');
  });

  test('프로젝트 상세는 커버 이미지를 OG 이미지로 사용해야 함', async ({ page }) => {
    await page.goto('/projects/cym702-for-pets');

    await expect(ogImage(page)).toHaveAttribute('content', /\/images\/project-cym702-pets\.webp$/);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="og:image:width"]')).toHaveCount(0);
  });

  test('canonical과 og:url은 .html 없는 서비스 경로여야 함', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\.dev\/$/);

    await page.goto('/projects/cym702-for-pets');
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      /\/projects\/cym702-for-pets$/
    );
  });
});
