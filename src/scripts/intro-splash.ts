/**
 * 홈 인트로 스플래시(IntroSplash.astro)의 브라우저 동작.
 *
 * 재생 여부는 컴포넌트의 인라인 스크립트가 파싱 전에 <html data-intro="play">로 결정하고,
 * 등장·퇴장 타이밍은 CSS 애니메이션이 담당한다. 이 모듈은 건너뛰기, 스크롤 잠금, 정리만 맡는다.
 * (JS가 실패해도 CSS 퇴장 애니메이션 덕분에 오버레이가 화면을 계속 막지 않는다.)
 */
import { writeSessionFlag } from './session-flag';

/** IntroSplash.astro 인라인 스크립트와 같은 키를 사용해야 한다 */
export const INTRO_SPLASH_SEEN_KEY = 'intro-splash-seen';
/** 스플래시가 완전히 사라진 뒤 document에 발행되는 이벤트 */
export const INTRO_SPLASH_DONE_EVENT = 'intro-splash:done';

/** CSS 퇴장 애니메이션이 끝나지 않을 때를 대비한 안전 타이머 (CSS 총 길이 3.2s + 여유) */
const FALLBACK_CLEANUP_MS = 4000;

export function isIntroSplashPlaying(): boolean {
  return document.documentElement.dataset.intro === 'play';
}

/** 스플래시가 재생 중이면 끝날 때까지 기다린다. 재생 중이 아니거나 signal이 abort되면 바로 끝난다. */
export function waitForIntroSplash(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (!isIntroSplashPlaying() || signal.aborted) return resolve();
    document.addEventListener(INTRO_SPLASH_DONE_EVENT, () => resolve(), { once: true, signal });
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

let controller: AbortController | null = null;

export function initIntroSplash(): void {
  controller?.abort();
  controller = null;

  const splash = document.querySelector<HTMLElement>('[data-intro-splash]');
  if (!splash || !isIntroSplashPlaying()) {
    splash?.remove();
    return;
  }

  controller = new AbortController();
  const { signal } = controller;
  const root = document.documentElement;
  // 끝까지 보지 않아도 다시 재생하지 않도록 시작 시점에 기록
  writeSessionFlag(INTRO_SPLASH_SEEN_KEY);
  root.style.overflow = 'hidden';

  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    controller?.abort();
    controller = null;

    const hadFocus = splash.contains(document.activeElement);
    root.style.overflow = '';
    delete root.dataset.intro;
    splash.remove();

    if (hadFocus) {
      const main = document.getElementById('main-content');
      main?.setAttribute('tabindex', '-1');
      main?.focus({ preventScroll: true });
    }
    document.dispatchEvent(new CustomEvent(INTRO_SPLASH_DONE_EVENT));
  };

  const skip = () => splash.classList.add('is-skipped');

  splash.addEventListener(
    'animationend',
    (event) => {
      if (event.target === splash) cleanup();
    },
    { signal }
  );
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(type, skip, { signal, passive: true });
  }
  // 페이지를 떠나면 상태를 남기지 않음
  document.addEventListener('astro:before-swap', cleanup, { signal });

  const fallback = window.setTimeout(cleanup, FALLBACK_CLEANUP_MS);
  signal.addEventListener('abort', () => window.clearTimeout(fallback), { once: true });
}
