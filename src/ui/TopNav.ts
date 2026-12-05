// 상단 내비: 브랜드, 스톱 알약 버튼(데스크톱)·선택 상자(모바일), 평면도 보기
import { chapters, copy, type Chapter } from '../config/chapters';

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`${sel} missing`);
  return el;
};

export class TopNav {
  private readonly pills: HTMLButtonElement[];
  private readonly select = $<HTMLSelectElement>('#stop-select');

  constructor(onStop: (index: number) => void, onHome: () => void, onPlan: () => void) {
    const brand = $<HTMLAnchorElement>('#brand');
    brand.textContent = copy.brand;
    brand.addEventListener('click', (e) => {
      e.preventDefault();
      onHome();
    });
    const nav = $<HTMLElement>('#stop-pills');
    this.pills = chapters.slice(1).map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stop-pill rounded-full px-3 py-1.5 text-sm transition hover:bg-paper/10';
      b.textContent = c.label;
      b.addEventListener('click', () => onStop(i + 1));
      nav.append(b);
      return b;
    });
    this.select.innerHTML = `<option value="-1">투어 지점</option>${chapters.map((c, i) => `<option value="${i}">${String(i + 1).padStart(2, '0')} ${c.label}</option>`).join('')}`;
    this.select.addEventListener('change', () => {
      const i = Number(this.select.value);
      if (i >= 0) onStop(i);
    });
    $<HTMLButtonElement>('#plan-btn').addEventListener('click', onPlan);
  }

  setActive(chapter: Chapter | undefined): void {
    const index = chapter ? chapters.indexOf(chapter) : -1;
    this.pills.forEach((b, i) => b.setAttribute('aria-current', String(i + 1 === index)));
    this.select.value = String(index);
  }
}
