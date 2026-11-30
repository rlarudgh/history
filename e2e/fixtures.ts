import { test as base } from '@playwright/test';

/** src/scripts/intro-splash.ts 의 INTRO_SPLASH_SEEN_KEY 와 같아야 한다 */
export const INTRO_SPLASH_SEEN_KEY = 'intro-splash-seen';

/**
 * 기본 테스트: 홈 인트로 스플래시를 이미 본 세션으로 시작한다.
 * (오버레이가 다른 테스트의 클릭·가시성 검사를 막지 않도록)
 * 스플래시 자체는 e2e/intro.spec.ts 에서 @playwright/test 로 직접 검증한다.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((key) => {
      sessionStorage.setItem(key, 'true');
    }, INTRO_SPLASH_SEEN_KEY);
    await use(page);
  },
});

export { expect, type Page } from '@playwright/test';
