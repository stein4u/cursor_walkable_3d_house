// 하단 도크: PREV·NEXT, 현재 스톱 표시, 카드 숨기기, 시간대 전환 버튼
import { chapters, type Chapter } from '../config/chapters';
import { presets, type TimeId } from '../config/lightingPresets';

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`${sel} missing`);
  return el;
};

export class BottomDock {
  private readonly label = $<HTMLParagraphElement>('#stop-label');
  private readonly hide = $<HTMLButtonElement>('#hide-btn');
  private readonly times: HTMLButtonElement[];

  constructor(handlers: { prev(): void; next(): void; toggleCard(): void; setTime(id: TimeId): void }) {
    $<HTMLButtonElement>('#prev-btn').addEventListener('click', handlers.prev);
    $<HTMLButtonElement>('#next-btn').addEventListener('click', handlers.next);
    this.hide.addEventListener('click', handlers.toggleCard);
    const box = $<HTMLDivElement>('#time-switch');
    this.times = presets.map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.role = 'radio';
      b.dataset.time = p.id;
      b.className = 'time-btn rounded-full px-3 py-1.5 transition hover:bg-paper/10';
      b.textContent = p.label;
      b.addEventListener('click', () => handlers.setTime(p.id));
      box.append(b);
      return b;
    });
  }

  setStop(chapter: Chapter | undefined, next: Chapter | undefined): void {
    const total = String(chapters.length).padStart(2, '0');
    const c = chapter ?? next;
    if (!c) {
      this.label.textContent = `END ${total}/${total} · 다시 평면도로`;
      return;
    }
    const n = String(chapters.indexOf(c) + 1).padStart(2, '0');
    this.label.textContent = `${chapter ? 'STOP' : 'NEXT'} ${n}/${total} · ${c.label}`;
  }

  setCardHidden(hidden: boolean): void {
    this.hide.textContent = hidden ? 'SHOW CARD' : 'HIDE CARD';
  }

  setTime(id: TimeId): void {
    this.times.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.time === id)));
  }
}
