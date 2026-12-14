/**
 * 링크 공유 미리보기용 OG 이미지(1200×630)를 생성한다.
 * 프로필이 바뀌면 `bun run og`로 다시 만들고 public/og-image.png를 커밋한다.
 */
import { chromium } from '@playwright/test';
import { profile } from '../src/data/profile';

const WIDTH = 1200;
const HEIGHT = 630;
const OUTPUT = new URL('../public/og-image.png', import.meta.url).pathname;
const SITE_HOST = 'kkh-log.pages.dev';

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<style>
  * { margin: 0; box-sizing: border-box; }
  body {
    width: ${WIDTH}px; height: ${HEIGHT}px;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 80px 88px;
    background: #020617; color: #f8fafc;
    font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
    background-image: radial-gradient(circle at 85% 15%, rgba(37, 99, 235, 0.35), transparent 45%);
  }
  .mono { font-family: 'SF Mono', 'JetBrains Mono', Menlo, monospace; }
  .prompt { font-size: 26px; color: #94a3b8; }
  .prompt b { color: #60a5fa; font-weight: 500; }
  h1 { font-size: 104px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; }
  .role { margin-top: 20px; font-size: 40px; color: #cbd5e1; }
  .role span { color: #60a5fa; }
  .footer { display: flex; justify-content: space-between; align-items: center; font-size: 24px; color: #64748b; }
  .bar { width: 96px; height: 6px; border-radius: 3px; background: #2563eb; }
</style>
</head>
<body>
  <p class="prompt mono"><b>~/portfolio</b> $ whoami</p>
  <div>
    <h1>${escapeHtml(profile.name)}</h1>
    <p class="role">${escapeHtml(profile.role)} <span>·</span> ${escapeHtml(profile.field)}</p>
  </div>
  <div class="footer mono">
    <div class="bar"></div>
    <span>${SITE_HOST}</span>
  </div>
</body>
</html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: OUTPUT, type: 'png' });
  process.stdout.write(`OG 이미지 생성: ${OUTPUT}\n`);
} finally {
  await browser.close();
}
