// 스플래시를 직접 검증하므로 공용 fixture(스플래시 생략) 대신 원본 test를 사용한다
import { expect, test } from '@playwright/test';

test.describe('홈 인트로 스플래시', () => {
  test('첫 진입 시 스플래시가 보였다가 자동으로 사라져야 함', async ({ page }) => {
    await page.goto('/');

    const splash = page.locator('[data-intro-splash]');
    await expect(splash).toBeVisible();
    await expect(splash).toContainText('welcome to my history');

    await expect(splash).toBeHidden({ timeout: 6000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('건너뛰기 버튼을 누르면 바로 사라져야 함', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: '건너뛰기' }).click();

    await expect(page.locator('[data-intro-splash]')).toBeHidden({ timeout: 1500 });
  });

  test('같은 세션에서 새로고침하면 다시 재생되지 않아야 함', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '건너뛰기' }).click();
    await expect(page.locator('[data-intro-splash]')).toBeHidden({ timeout: 1500 });

    await page.reload();

    await expect(page.locator('html')).not.toHaveAttribute('data-intro', 'play');
    await expect(page.locator('[data-intro-splash]')).toBeHidden();
  });

  test('스플래시가 끝난 뒤 터미널 타이핑이 시작되어야 함', async ({ page }) => {
    await page.goto('/');
    const log = page.getByRole('log', { name: '터미널 출력' });

    await expect(log).not.toContainText('whoami');
    await page.getByRole('button', { name: '건너뛰기' }).click();

    await expect(log).toContainText('whoami');
  });

  test.describe('모션 줄이기 설정', () => {
    test.use({ reducedMotion: 'reduce' });

    test('prefers-reduced-motion이면 재생되지 않아야 함', async ({ page }) => {
      await page.goto('/');

      await expect(page.locator('html')).not.toHaveAttribute('data-intro', 'play');
      await expect(page.locator('[data-intro-splash]')).toBeHidden();
    });
  });
});
