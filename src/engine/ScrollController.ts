// 브라우저 기본 스크롤을 투어 진행도(0~1)로 바꾸고, 관성 보간·스톱 스냅·키보드 이동을 처리
const LERP = 0.08;
const SNAP_DELAY_MS = 250;
const SNAP_RANGE = 0.05;

export class ScrollController {
  target = 0;
  current = 0;
  private snapTimer = 0;
  private quietUntil = 0;

  constructor(private readonly stops: number[]) {
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('keydown', this.onKey);
    this.readTarget();
    this.current = this.target;
  }

  update(dt: number): number {
    const k = 1 - Math.pow(1 - LERP, dt * 60);
    this.current += (this.target - this.current) * k;
    if (Math.abs(this.target - this.current) < 1e-5) this.current = this.target;
    return this.current;
  }

  /** 부드럽게 스크롤해서 p로 이동 */
  goTo(p: number): void {
    window.scrollTo({ top: p * this.maxScroll(), behavior: 'smooth' });
  }

  /** 보간 없이 즉시 p로 이동(시작 위치·캡처용). 이때 생기는 스크롤로는 스냅하지 않는다. */
  jump(p: number): void {
    this.target = this.current = p;
    this.quietUntil = performance.now() + 600;
    window.scrollTo({ top: p * this.maxScroll(), behavior: 'instant' });
  }

  next(): void {
    const s = this.stops.find((v) => v > this.target + 1e-3);
    if (s !== undefined) this.goTo(s);
  }

  prev(): void {
    const s = [...this.stops].reverse().find((v) => v < this.target - 1e-3);
    if (s !== undefined) this.goTo(s);
  }

  private maxScroll(): number {
    return Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  }

  private readTarget(): void {
    this.target = Math.min(Math.max(window.scrollY / this.maxScroll(), 0), 1);
  }

  private onScroll = (): void => {
    this.readTarget();
    window.clearTimeout(this.snapTimer);
    this.snapTimer = window.setTimeout(this.snap, SNAP_DELAY_MS);
  };

  private snap = (): void => {
    if (performance.now() < this.quietUntil) return;
    let best = this.stops[0];
    for (const s of this.stops) if (Math.abs(s - this.target) < Math.abs(best - this.target)) best = s;
    const d = Math.abs(best - this.target);
    if (d > 0.002 && d < SNAP_RANGE) this.goTo(best);
  };

  private onKey = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight') this.next();
    else if (e.key === 'ArrowLeft') this.prev();
  };
}
