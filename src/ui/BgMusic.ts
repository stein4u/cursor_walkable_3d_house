// 아늑한 집 분위기 루프 BGM.
// 브라우저는 제스처 없이 자동재생을 막으므로, 로드 직후 재생을 시도하고
// 스크롤·터치·키·클릭(음악 버튼 포함) 첫 입력에서 바로 이어서 재생한다.
const STORAGE_KEY = 'myhome.bgm';
const VOLUME = 0.32;

export class BgMusic {
  private readonly audio: HTMLAudioElement;
  private readonly button: HTMLButtonElement;
  private enabled: boolean;
  private unlocked = false;
  private readonly unlockHandler = () => {
    void this.unlockAndPlay();
  };

  constructor() {
    const btn = document.querySelector<HTMLButtonElement>('#bgm-btn');
    const audio = document.querySelector<HTMLAudioElement>('#bgm-audio');
    if (!btn) throw new Error('#bgm-btn missing');
    if (!audio) throw new Error('#bgm-audio missing');
    this.button = btn;
    this.audio = audio;
    this.enabled = localStorage.getItem(STORAGE_KEY) !== '0';
    this.audio.volume = VOLUME;
    this.audio.loop = true;

    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      // ON인데 아직 안 나오고 있으면: 끄지 말고 재생만 시작한다
      if (this.enabled && this.audio.paused) {
        void this.unlockAndPlay();
        return;
      }
      this.enabled = !this.enabled;
      localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
      this.syncButton();
      if (this.enabled) void this.unlockAndPlay();
      else this.audio.pause();
    });

    this.attachUnlock();
    this.syncButton();
    // 로드 직후 바로 시도(허용되는 환경에서는 제스처 없이 재생)
    if (this.enabled) void this.play();
  }

  private attachUnlock(): void {
    const opts: AddEventListenerOptions = { capture: true };
    window.addEventListener('pointerdown', this.unlockHandler, opts);
    window.addEventListener('touchstart', this.unlockHandler, opts);
    window.addEventListener('keydown', this.unlockHandler, opts);
    window.addEventListener('wheel', this.unlockHandler, opts);
    window.addEventListener('scroll', this.unlockHandler, opts);
  }

  private detachUnlock(): void {
    const opts: EventListenerOptions = { capture: true };
    window.removeEventListener('pointerdown', this.unlockHandler, opts);
    window.removeEventListener('touchstart', this.unlockHandler, opts);
    window.removeEventListener('keydown', this.unlockHandler, opts);
    window.removeEventListener('wheel', this.unlockHandler, opts);
    window.removeEventListener('scroll', this.unlockHandler, opts);
  }

  private syncButton(): void {
    this.button.setAttribute('aria-pressed', String(this.enabled));
    this.button.textContent = this.enabled ? '음악 ON' : '음악 OFF';
  }

  private async unlockAndPlay(): Promise<void> {
    if (!this.enabled) return;
    this.unlocked = true;
    const ok = await this.play();
    if (ok) this.detachUnlock();
  }

  /** @returns 재생이 시작됐으면 true */
  private async play(): Promise<boolean> {
    try {
      await this.audio.play();
      this.unlocked = true;
      this.detachUnlock();
      return true;
    } catch {
      // 자동재생 차단 → 다음 사용자 입력에서 재시도
      return false;
    }
  }
}
