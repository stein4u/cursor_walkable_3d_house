// 히어로 문구 카드와 오른쪽 진행 눈금자, 진행도에 따른 UI 투명도
import { chapters, copy, heroAt, holdCenter } from '../config/chapters';
import { spec } from '../config/floorplan';
import { corridor } from '../config/overrides';

export class HeroOverlay {
  private readonly hero: HTMLElement;
  private readonly head: HTMLElement;
  private readonly faders: HTMLElement[];

  constructor() {
    const q = <T extends HTMLElement>(s: string) => {
      const el = document.querySelector<T>(s);
      if (!el) throw new Error(`${s} missing`);
      return el;
    };
    this.hero = q('#hero');
    this.head = q('#ruler-head');
    const total = spec.rooms.reduce((a, r) => a + r.area_m2, 0);
    q('#hero-kicker').textContent = `SHEET A-101 · ${corridor.unitNumber}호 · ${total.toFixed(2)} m²`;
    q('#hero-title').textContent = copy.heroTitle;
    const ticks = q('#ruler-ticks');
    for (let i = 0; i <= 40; i++) {
      const t = document.createElement('div');
      t.className = `absolute right-2 h-px bg-paper/40 ${i % 5 === 0 ? 'w-3' : 'w-1.5'}`;
      t.style.top = `${(i / 40) * 100}%`;
      ticks.append(t);
    }
    for (const c of chapters) {
      const m = document.createElement('div');
      m.className = 'absolute right-5 -translate-y-1/2 whitespace-nowrap font-mono text-[10px] text-paper/60';
      m.style.top = `${holdCenter(c) * 100}%`;
      m.textContent = c.label;
      ticks.append(m);
    }
    this.faders = ['#topnav', '#dock', '#progress-ruler'].map((s) => q(s));
  }

  update(p: number): void {
    const h = heroAt(p);
    this.hero.style.opacity = String(h);
    this.hero.style.transform = `translateY(${(1 - h) * 24}px)`;
    this.hero.style.visibility = h < 0.01 ? 'hidden' : 'visible';
    this.faders.forEach((el) => (el.style.opacity = String(1 - h * 0.65)));
    this.head.style.top = `${p * 100}%`;
  }
}
