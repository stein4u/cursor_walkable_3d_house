// 아늑한 집 분위기 루프 BGM. 버튼/스크롤/키 입력 후에만 재생(브라우저 자동재생 정책), 상태는 localStorage에 저장
const STORAGE_KEY = 'myhome.bgm';
const VOLUME = 0.32;

export class BgMusic {
  private readonly audio: HTMLAudioElement;
  private readonly button: HTMLButtonElement;
  private enabled: boolean;
  private unlocked = false;
  private readonly unlockHandler = (e: Event) => {
    const t = e.target;
    if (t instanceof Node && this.button.contains(t)) return;
    this.unlocked = true;
    this.detachUnlock();
    if (this.enabled) void this.play();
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

    // 버튼 클릭은 unlock과 toggle을 한 경로에서만 처리한다
    // (window pointerdown → 재생 후 click이 토글되면 첫 클릭에 항상 OFF가 되는 버그 방지)
    this.button.addEventListener('click', () => {
      this.enabled = !this.enabled;
      localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
      this.unlocked = true;
      this.detachUnlock();
      this.apply();
    });

    window.addEventListener('pointerdown', this.unlockHandler);
    window.addEventListener('keydown', this.unlockHandler);
    window.addEventListener('wheel', this.unlockHandler, { capture: true });
    this.apply();
  }

  private detachUnlock(): void {
    window.removeEventListener('pointerdown', this.unlockHandler);
    window.removeEventListener('keydown', this.unlockHandler);
    window.removeEventListener('wheel', this.unlockHandler, true);
  }

  private apply(): void {
    this.button.setAttribute('aria-pressed', String(this.enabled));
    this.button.textContent = this.enabled ? '음악 ON' : '음악 OFF';
    if (!this.enabled) {
      this.audio.pause();
      return;
    }
    if (this.unlocked) void this.play();
  }

  private async play(): Promise<void> {
    try {
      await this.audio.play();
    } catch {
      this.unlocked = false;
      window.addEventListener('pointerdown', this.unlockHandler);
      window.addEventListener('keydown', this.unlockHandler);
      window.addEventListener('wheel', this.unlockHandler, { capture: true });
    }
  }
}
