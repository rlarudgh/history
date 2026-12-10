import { expect, test } from './fixtures';

test.describe('Projects 페이지', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/projects');
  });

  test('페이지가 정상적으로 로드되어야 함', async ({ page }) => {
    await expect(page).toHaveTitle(/프로젝트/);
  });

  test('필터 버튼들이 보여야 함', async ({ page }) => {
    const filterBtns = page.locator('.filter-btn');
    await expect(filterBtns.first()).toBeVisible();
    expect(await filterBtns.count()).toBeGreaterThan(1);
  });

  test('프로젝트 카드들이 보여야 함', async ({ page }) => {
    const cards = page.locator('article');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(0);
  });

  test('카테고리 필터가 해당 카테고리 프로젝트만 보여야 함', async ({ page }) => {
    const categories = page.locator('#category-filters');
    const appBtn = categories.getByRole('button', { name: '앱', exact: true });

    await appBtn.click();

    await expect(appBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(categories.getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    const visible = page.locator('[data-project-card]:visible');
    await expect(visible).toHaveCount(3);
    for (const category of await visible.evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).dataset.category)
    )) {
      expect(category).toBe('앱');
    }
  });

  test('기술 검색에서 고른 기술과 정확히 일치하는 프로젝트만 보여야 함', async ({ page }) => {
    const techSearch = page.getByRole('combobox', { name: '기술 스택 검색' });
    await techSearch.fill('react');

    // 추천 목록에는 React, React-Native 둘 다 보이지만
    const listbox = page.getByRole('listbox');
    await expect(listbox.getByRole('option', { name: /^React-Native/ })).toBeVisible();
    await listbox.getByRole('option', { name: /^React\b(?!-)/ }).click();

    // "React"를 고르면 React-Native만 쓰는 프로젝트(Cym702: For Pets)는 빠진다
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(2);
    await expect(page.getByRole('heading', { level: 2, name: /Pets/i })).toBeHidden();

    // 선택된 기술 칩을 누르면 필터가 해제된다
    await page.getByRole('button', { name: '기술 스택 필터 해제: React' }).click();
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(7);
  });

  test('키보드로 기술을 선택할 수 있어야 함', async ({ page }) => {
    const techSearch = page.getByRole('combobox', { name: '기술 스택 검색' });
    await techSearch.fill('flutt');
    await techSearch.press('ArrowDown');
    await techSearch.press('Enter');

    await expect(page.getByRole('button', { name: '기술 스택 필터 해제: Flutter' })).toBeVisible();
    await expect(techSearch).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(2);
  });

  test('기술 추천 목록은 선택한 카테고리의 기술만 보여야 함', async ({ page }) => {
    await page
      .locator('#category-filters')
      .getByRole('button', { name: '앱', exact: true })
      .click();
    await page.getByRole('combobox', { name: '기술 스택 검색' }).fill('next');

    await expect(page.getByRole('listbox')).toContainText('일치하는 기술이 없습니다');
    await expect(page.getByRole('option')).toHaveCount(0);
  });

  test('카테고리와 기술 스택 필터는 AND로 결합되어야 함', async ({ page }) => {
    await page
      .locator('#category-filters')
      .getByRole('button', { name: '웹', exact: true })
      .click();
    const techSearch = page.getByRole('combobox', { name: '기술 스택 검색' });
    await techSearch.fill('React');
    await techSearch.press('Enter');

    // React 프로젝트는 chitacare(앱), backoffice(웹) → 웹 AND React = 1개
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(1);
  });

  test('조건에 맞는 프로젝트가 없으면 안내 문구가 보여야 함', async ({ page }) => {
    const techSearch = page.getByRole('combobox', { name: '기술 스택 검색' });
    await techSearch.fill('TypeScript');
    await techSearch.press('Enter');
    await page
      .locator('#category-filters')
      .getByRole('button', { name: 'AI', exact: true })
      .click();

    await expect(page.locator('[data-project-card]:visible')).toHaveCount(0);
    await expect(page.getByText('검색 결과가 없습니다')).toBeVisible();
  });

  test('검색어로 기술 스택도 검색되어야 함', async ({ page }) => {
    await page.getByRole('searchbox', { name: '프로젝트 검색' }).fill('recoil');

    await expect(page.locator('[data-project-card]:visible')).toHaveCount(1);
  });

  test('다른 페이지를 다녀와도 필터가 동작해야 함', async ({ page }) => {
    // ClientRouter 내비게이션 후 재진입 시 스크립트가 다시 바인딩되는지 확인
    await page.locator('[data-project-card] a').first().click();
    await expect(page).toHaveURL(/\/projects\/.+/);
    await page.goBack();
    await expect(page).toHaveURL(/\/projects\/?$/);

    await page
      .locator('#category-filters')
      .getByRole('button', { name: 'AI', exact: true })
      .click();
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(1);
  });

  test('프로젝트 상세 페이지로 이동해야 함', async ({ page }) => {
    const firstCard = page.locator('article').first();
    await firstCard.click();
    await expect(page).toHaveURL(/\/projects\//);
    await expect(page.getByRole('heading').first()).toBeVisible();
  });
});

test.describe('Project 상세 페이지', () => {
  test('프로젝트 상세 정보가 표시되어야 함', async ({ page }) => {
    await page.goto('/projects/chitacare');

    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(page.getByText('기술 스택')).toBeVisible();
    await expect(page.getByText('주요 기능')).toBeVisible();
    await expect(page.getByText('배운 점')).toBeVisible();
  });
});

test.describe('Projects 페이지 입력 debounce', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto('/projects');
  });

  test('검색 결과는 타이핑이 멈춘 뒤에 반영되어야 함', async ({ page }) => {
    const cards = page.locator('[data-project-card]:visible');
    await page.getByRole('searchbox', { name: '프로젝트 검색' }).fill('recoil');

    await page.clock.runFor(100);
    await expect(cards).toHaveCount(7);

    await page.clock.runFor(200);
    await expect(cards).toHaveCount(1);
  });

  test('기술 추천 목록은 타이핑이 멈춘 뒤에 갱신되어야 함', async ({ page }) => {
    const techSearch = page.getByRole('combobox', { name: '기술 스택 검색' });
    await techSearch.click();
    const options = page.getByRole('option');
    const initialCount = await options.count();

    await techSearch.fill('flutter');
    await page.clock.runFor(100);
    await expect(options).toHaveCount(initialCount);

    await page.clock.runFor(200);
    await expect(options).toHaveCount(1);
  });
});
