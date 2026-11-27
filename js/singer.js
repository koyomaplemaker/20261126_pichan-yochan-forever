// 音楽シーンの「歌っている」簡易アニメーション。設定は scenario.js の musicFinale.singing。
// ・曲を parts（at秒ごとの「歌う／口を閉じる」）で区切り、今の再生位置がどちらかを決める。
// ・同じ区間の中では、その種類の画像を interval 秒ごとに順番に切り替える。
// ・新しい画像を上に重ねてフェードインする。表示する画像は再生位置（currentTime）だけで決まるので、
//   一時停止すると止まり、シークすると追従する。タイマーの経過だけでは切り替えない。
export class Singer {
  constructor(container, singing, audio) {
    this.container = container;
    this.audio = audio;
    this.groups = { sing: singing.images?.sing ?? [], rest: singing.images?.rest ?? [] };
    // parts を省略したら、曲の最初から最後まで歌う
    this.parts = (singing.parts?.length ? singing.parts : [{ at: 0, show: 'sing' }]).slice().sort((a, b) => a.at - b.at);
    this.interval = singing.interval > 0 ? singing.interval : 1.2;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; // 動きを減らす設定では切り替えない
    this.current = null;
    this.abort = new AbortController();
    container.style.setProperty('--sing-fade', `${singing.fade ?? 0.5}s`);
    container.setAttribute('role', 'img');
    container.setAttribute('aria-label', singing.alt ?? '歌っているキャラクター');
    // 同じ画像が両方の種類にあっても1枚だけ作る
    this.imgs = new Map();
    for (const src of [...this.groups.rest, ...this.groups.sing]) {
      if (!this.imgs.has(src)) this.imgs.set(src, Object.assign(document.createElement('img'), { src, alt: '', decoding: 'async' }));
    }
    container.replaceChildren(...this.imgs.values());
    container.hidden = !this.imgs.size;
    this.show(this.frameAt(0));
    const on = (type, fn) => audio.addEventListener(type, fn, { signal: this.abort.signal });
    on('play', () => this.loop());
    on('pause', () => cancelAnimationFrame(this.raf));
    on('seeked', () => this.sync());
    on('ended', () => this.show(this.frameAt(0)));
  }

  /** 再生位置 t 秒に表示する画像のパス */
  frameAt(t) {
    let part = this.parts[0];
    for (const p of this.parts) if (t >= p.at) part = p;
    // 指定した種類の画像がなければ、もう一方の種類で代用する
    const list = this.groups[part.show]?.length ? this.groups[part.show] : (this.groups.sing.length ? this.groups.sing : this.groups.rest);
    if (!list.length) return null;
    const step = this.still ? 0 : Math.floor(Math.max(0, t - part.at) / this.interval);
    return list[step % list.length];
  }

  sync() { this.show(this.frameAt(this.audio.currentTime)); }

  loop() {
    cancelAnimationFrame(this.raf);
    const tick = () => {
      this.sync();
      if (!this.audio.paused) this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  show(src) {
    if (!src || src === this.current) return;
    // 直前の画像を下に残したまま、新しい画像だけをフェードインする（両方が半透明になって背景が透けるのを防ぐ）
    const next = this.imgs.get(src);
    for (const [key, img] of this.imgs) {
      img.classList.remove('is-active');
      img.classList.toggle('is-prev', key === this.current);
    }
    // 次の画像をいったん透明（クラスなし）に戻してからフェードインする。
    // こうしないと、1つ前の画像へ戻るとき（A→B→A）に、下で不透明のまま待っていた A がパッと出てしまう。
    void next.offsetWidth;
    next.classList.add('is-active');
    this.current = src;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.container.replaceChildren();
    this.container.hidden = true;
  }
}
