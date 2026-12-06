// 정차 구간에서 스크롤이 멈추면 LTX로 만든 실사 클립을 3D 화면 위에 겹쳐 보여준다(클립은 지연 로딩, 목록은 manifest.json)
import type { Chapter, StopId } from '../config/chapters';

interface ClipEntry {
  stop: StopId;
  video: string;
  poster?: string;
}

const BASE = '/realistic/';
const STORAGE_KEY = 'myhome.realistic';
const SETTLE_SECONDS = 0.6;

export class RealisticOverlay {
  private clips = new Map<StopId, ClipEntry>();
  private readonly video: HTMLVideoElement;
  private readonly badge: HTMLElement;
  private readonly button: HTMLButtonElement;
  private enabled: boolean;
  private still = 0;
  private current: StopId | undefined;

  constructor() {
    const q = <T extends HTMLElement>(s: string) => {
      const el = document.querySelector<T>(s);
      if (!el) throw new Error(`${s} missing`);
      return el;
    };
    this.video = q<HTMLVideoElement>('#real-video');
    this.badge = q('#real-badge');
    this.button = q<HTMLButtonElement>('#real-btn');
    this.enabled = localStorage.getItem(STORAGE_KEY) !== '0';
    this.button.addEventListener('click', () => {
      this.enabled = !this.enabled;
      localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
      this.syncButton();
    });
    this.syncButton();
    void fetch(`${BASE}manifest.json`)
      .then((r) => (r.ok ? (r.json() as Promise<ClipEntry[]>) : []))
      .then((list) => {
        this.clips = new Map(list.map((c) => [c.stop, c]));
        this.button.classList.toggle('hidden', this.clips.size === 0);
      })
      .catch(() => undefined);
  }

  private syncButton(): void {
    this.button.setAttribute('aria-pressed', String(this.enabled));
    this.button.textContent = this.enabled ? '실사 ON' : '실사 OFF';
  }

  /** 매 프레임 호출. moving = 스크롤 보간이 아직 진행 중인지 */
  update(dt: number, chapter: Chapter | undefined, moving: boolean): void {
    this.still = moving ? 0 : this.still + dt;
    const clip = chapter && this.enabled ? this.clips.get(chapter.id) : undefined;
    const show = clip !== undefined && this.still >= SETTLE_SECONDS;
    if (show && clip && this.current !== clip.stop) {
      this.current = clip.stop;
      this.video.poster = clip.poster ? BASE + clip.poster : '';
      this.video.src = BASE + clip.video;
      this.video.currentTime = 0;
    }
    if (show && this.video.paused) void this.video.play().catch(() => undefined);
    if (!show && !this.video.paused) this.video.pause();
    this.video.dataset.state = show ? 'on' : 'off';
    this.badge.dataset.state = show ? 'on' : 'off';
  }
}
