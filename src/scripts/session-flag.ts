/** sessionStorage 기반 "이번 세션에 이미 봤는지" 플래그. 저장소 접근이 막혀도 예외를 던지지 않는다. */

export function readSessionFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function writeSessionFlag(key: string): void {
  try {
    sessionStorage.setItem(key, 'true');
  } catch {
    // 저장소 접근 불가 시 무시
  }
}
