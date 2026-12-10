/**
 * /projects 페이지의 검색·카테고리·기술 스택 필터.
 * ClientRouter(View Transitions) 환경이라 astro:page-load 마다 다시 바인딩한다.
 */

export interface ProjectFilterState {
  query: string;
  category: string;
  tech: string;
}

export interface ProjectCardData {
  title: string;
  description: string;
  tags: string[];
  techStack: string[];
  category: string;
}

export const ALL = 'all';

/** 타이핑이 멈춘 뒤 결과를 반영할 때까지의 대기 시간 (ms) */
export const INPUT_DEBOUNCE_MS = 250;

interface Debounced {
  (): void;
  /** 대기 중인 호출을 즉시 실행 */
  flush: () => void;
  /** 대기 중인 호출을 취소 */
  cancel: () => void;
}

export function debounce(fn: () => void, wait: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const flush = () => {
    if (timer === undefined) return;
    cancel();
    fn();
  };
  const debounced = () => {
    cancel();
    timer = setTimeout(() => {
      timer = undefined;
      fn();
    }, wait);
  };
  return Object.assign(debounced, { flush, cancel });
}

const splitList = (value: string | undefined): string[] =>
  value ? value.split(',').map((v) => v.trim().toLowerCase()) : [];

export function readCardData(card: HTMLElement): ProjectCardData {
  return {
    title: (card.dataset.title ?? '').toLowerCase(),
    description: (card.dataset.description ?? '').toLowerCase(),
    tags: splitList(card.dataset.tags),
    techStack: splitList(card.dataset.techStack),
    category: (card.dataset.category ?? '').toLowerCase(),
  };
}

/** 검색어 AND 카테고리 AND 기술 스택 */
export function matchesProject(card: ProjectCardData, state: ProjectFilterState): boolean {
  const query = state.query.trim().toLowerCase();
  const searchMatches =
    query === '' ||
    card.title.includes(query) ||
    card.description.includes(query) ||
    card.tags.some((t) => t.includes(query)) ||
    card.techStack.some((t) => t.includes(query));

  const categoryMatches = state.category === ALL || card.category === state.category.toLowerCase();
  // 기술 스택은 정확히 일치해야 한다 ("React"가 "React-Native"에 걸리지 않도록)
  const techMatches = state.tech === ALL || card.techStack.includes(state.tech.toLowerCase());

  return searchMatches && categoryMatches && techMatches;
}

export interface TechOption {
  name: string;
  /** 전체 프로젝트 중 사용 수 */
  count: number;
  /** 카테고리별 사용 수 */
  byCategory: Record<string, number>;
}

export interface TechSuggestion {
  name: string;
  count: number;
}

/**
 * 기술 추천 목록. 선택한 카테고리에서 쓰인 기술만, 해당 카테고리 내 사용 수와 함께 반환한다.
 * 검색어로 시작하는 기술을 포함하는 기술보다 앞에 둔다 (나머지는 입력 순서 유지).
 */
export function suggestTechs(
  options: TechOption[],
  query: string,
  category: string
): TechSuggestion[] {
  const q = query.trim().toLowerCase();
  return options
    .map((o) => ({
      name: o.name,
      count: category === ALL ? o.count : (o.byCategory[category] ?? 0),
    }))
    .filter((o) => o.count > 0 && (q === '' || o.name.toLowerCase().includes(q)))
    .sort(
      (a, b) =>
        Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q))
    );
}

function parseTechOptions(raw: string | undefined): TechOption[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(parsed) ? (parsed as TechOption[]) : [];
  } catch {
    return [];
  }
}

export function initProjectFilters(): void {
  const root = document.querySelector<HTMLElement>('[data-project-filters]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = 'true';

  const searchInput = document.getElementById('project-search') as HTMLInputElement | null;
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-project-card]'));
  const noResults = document.getElementById('no-results');
  const cardData = cards.map(readCardData);
  const state: ProjectFilterState = { query: '', category: ALL, tech: ALL };

  const apply = () => {
    let visible = 0;
    cards.forEach((card, i) => {
      const show = matchesProject(cardData[i], state);
      card.classList.toggle('hidden', !show);
      if (show) visible++;
    });
    noResults?.classList.toggle('hidden', visible > 0);
  };

  if (searchInput) {
    const applySearch = debounce(() => {
      state.query = searchInput.value;
      apply();
    }, INPUT_DEBOUNCE_MS);
    searchInput.addEventListener('input', applySearch);
    // Enter는 기다리지 않고 바로 반영
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applySearch.flush();
    });
  }

  // 카테고리
  const categoryButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>('[data-filter-group="category"] [data-filter-value]')
  );
  for (const button of categoryButtons) {
    button.addEventListener('click', () => {
      for (const b of categoryButtons) b.setAttribute('aria-pressed', String(b === button));
      state.category = button.dataset.filterValue ?? ALL;
      apply();
    });
  }

  initTechCombobox(
    root,
    (tech) => {
      state.tech = tech;
      apply();
    },
    () => state.category
  );
}

/** 기술 검색 콤보박스 (WAI-ARIA combobox + listbox 패턴) */
function initTechCombobox(
  root: HTMLElement,
  onSelect: (tech: string) => void,
  getCategory: () => string
): void {
  const box = root.querySelector<HTMLElement>('[data-tech-combobox]');
  const input = root.querySelector<HTMLInputElement>('#tech-search');
  const listbox = root.querySelector<HTMLUListElement>('#tech-listbox');
  const selected = root.querySelector<HTMLButtonElement>('#tech-selected');
  const selectedLabel = selected?.querySelector<HTMLElement>('[data-tech-selected-label]');
  if (!box || !input || !listbox || !selected || !selectedLabel) return;

  const options = parseTechOptions(box.dataset.techOptions);
  let suggestions: TechSuggestion[] = [];
  let activeIndex = -1;

  const setActive = (index: number) => {
    activeIndex = index;
    const items = listbox.querySelectorAll<HTMLElement>('[role="option"]');
    items.forEach((item, i) => {
      item.setAttribute('aria-selected', String(i === index));
    });
    const active = items[index];
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const render = () => {
    suggestions = suggestTechs(options, input.value, getCategory());
    listbox.replaceChildren(
      ...(suggestions.length > 0
        ? suggestions.map((s, i) => {
            const li = document.createElement('li');
            li.id = `tech-option-${i}`;
            li.setAttribute('role', 'option');
            li.setAttribute('aria-selected', 'false');
            li.dataset.value = s.name;
            const name = document.createElement('span');
            name.textContent = s.name;
            const count = document.createElement('span');
            count.className = 'font-mono text-xs text-slate-400';
            count.textContent = String(s.count);
            count.setAttribute('aria-label', `프로젝트 ${s.count}개`);
            li.append(name, count);
            return li;
          })
        : [emptyItem()])
    );
    setActive(-1);
  };

  const open = () => {
    render();
    listbox.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
  };
  const openDebounced = debounce(open, INPUT_DEBOUNCE_MS);

  const close = () => {
    openDebounced.cancel();
    listbox.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  };

  const select = (tech: string) => {
    input.value = '';
    close();
    selectedLabel.textContent = tech;
    selected.setAttribute('aria-label', `기술 스택 필터 해제: ${tech}`);
    selected.classList.remove('hidden');
    onSelect(tech);
  };

  const clear = () => {
    selected.classList.add('hidden');
    onSelect(ALL);
  };

  input.addEventListener('focus', open);
  input.addEventListener('input', openDebounced);
  input.addEventListener('blur', close);

  input.addEventListener('keydown', (e) => {
    // 키보드 조작은 타이핑 중인 최신 검색어 기준으로 동작
    if (e.key !== 'Escape') openDebounced.flush();
    const isOpen = input.getAttribute('aria-expanded') === 'true';
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!isOpen) open();
        setActive(Math.min(activeIndex + 1, suggestions.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive(Math.max(activeIndex - 1, 0));
        break;
      case 'Enter': {
        if (!isOpen) return;
        e.preventDefault();
        const typed = input.value.trim().toLowerCase();
        const target =
          suggestions[activeIndex] ??
          suggestions.find((s) => s.name.toLowerCase() === typed) ??
          (typed && suggestions.length === 1 ? suggestions[0] : undefined);
        if (target) select(target.name);
        break;
      }
      case 'Escape':
        if (isOpen) close();
        else input.value = '';
        break;
    }
  });

  // 클릭 시 input blur로 목록이 먼저 닫히지 않도록
  listbox.addEventListener('mousedown', (e) => e.preventDefault());
  listbox.addEventListener('click', (e) => {
    const option = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (option?.dataset.value) select(option.dataset.value);
  });

  selected.addEventListener('click', () => {
    clear();
    input.focus();
  });
}

function emptyItem(): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'px-3 py-2 text-sm text-slate-500 dark:text-slate-400';
  li.textContent = '일치하는 기술이 없습니다';
  return li;
}
