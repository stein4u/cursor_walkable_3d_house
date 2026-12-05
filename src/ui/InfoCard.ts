// 스톱 정보 카드: 정차 구간에서만 보이고, 숨김 여부는 localStorage에 남긴다
import { cards } from '../config/cards';
import { chapters, type Chapter } from '../config/chapters';

const STORAGE_KEY = 'myhome.cardHidden';

export class InfoCard {
  private readonly el: HTMLElement;
  private shown: Chapter | undefined;
  hidden: boolean;

  constructor() {
    const el = document.querySelector<HTMLElement>('#info-card');
    if (!el) throw new Error('#info-card missing');
    this.el = el;
    this.hidden = localStorage.getItem(STORAGE_KEY) === '1';
    this.el.classList.remove('hidden');
    this.el.dataset.state = 'off';
  }

  toggle(): boolean {
    this.hidden = !this.hidden;
    localStorage.setItem(STORAGE_KEY, this.hidden ? '1' : '0');
    this.update(this.shown);
    return this.hidden;
  }

  update(chapter: Chapter | undefined): void {
    if (chapter && chapter !== this.shown) this.render(chapter);
    if (chapter) this.shown = chapter;
    this.el.dataset.state = chapter && !this.hidden ? 'on' : 'off';
  }

  private render(c: Chapter): void {
    const d = cards[c.id];
    const n = String(chapters.indexOf(c) + 1).padStart(2, '0');
    const dim = d.theme === 'light' ? 'text-ink/60' : 'text-paper/60';
    const line = d.theme === 'light' ? 'border-ink/10' : 'border-paper/10';
    this.el.className = `ui-fade fixed z-20 rounded-2xl p-4 shadow-2xl md:p-5 backdrop-blur ${d.theme === 'light' ? 'card-light' : 'card-dark'}`;
    this.el.innerHTML = `
      <p class="font-mono text-[11px] tracking-widest text-scan">STOP ${n} · ${d.kicker.toUpperCase()}</p>
      <h2 class="mt-1 text-xl font-extrabold tracking-tight md:text-2xl">${d.title}</h2>
      <p class="mt-2 hidden text-sm leading-relaxed ${dim} break-keep md:block">${d.note}</p>
      <dl class="mt-3 grid grid-cols-4 gap-x-3 gap-y-3 md:mt-4 md:grid-cols-2 md:gap-x-4">
        ${d.kpis.map((k) => `<div><dt class="font-mono text-[10px] tracking-widest ${dim}">${k.label}</dt><dd class="text-xs font-bold md:text-base">${k.value}</dd></div>`).join('')}
      </dl>
      <dl class="mt-4 hidden space-y-1.5 border-t ${line} pt-3 text-sm md:block">
        ${d.finishes.map((f) => `<div class="flex justify-between gap-3"><dt class="${dim}">${f.label}</dt><dd class="text-right font-medium">${f.value}</dd></div>`).join('')}
      </dl>
      ${d.items.length ? `<ul class="mt-3 hidden flex-wrap gap-1.5 border-t ${line} pt-3 text-xs md:flex">${d.items.map((i) => `<li class="rounded-full border ${line} px-2 py-1">${i}</li>`).join('')}</ul>` : ''}`;
  }
}
