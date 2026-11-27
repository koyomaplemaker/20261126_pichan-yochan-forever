// 音声の再生位置を時計にする。停止やシークにもセリフが追従する。
export class MusicScene {
  constructor(scene, controls, showCue, finish) {
    this.audio = document.createElement('audio');
    this.audio.id = 'finale-audio';
    this.audio.controls = true;
    this.audio.preload = 'auto';
    this.abort = new AbortController();
    // Blobで読むと、Range配信非対応のローカルサーバーでもシークできる。
    this.ready = fetch(scene.music.src, { signal: this.abort.signal }).then(async (response) => {
      if (!response.ok) throw new Error('audio load failed');
      const blob = await response.blob();
      if (this.destroyed) return;
      this.objectURL = URL.createObjectURL(blob);
      this.audio.src = this.objectURL;
    });
    this.audio.setAttribute('aria-label', '音楽の再生・一時停止・再生位置');
    const status = document.createElement('p');
    status.id = 'music-status'; status.setAttribute('role', 'status');
    const play = document.createElement('button');
    play.className = 'btn'; play.textContent = '音楽を再生'; play.type = 'button';
    const done = document.createElement('button');
    done.id = 'music-finish'; done.className = 'btn'; done.textContent = '永遠の愛を誓いました'; done.type = 'button'; done.hidden = true;
    done.onclick = finish;
    this.index = -1;
    const sync = () => {
      const cues = scene.music.cues;
      let index = 0;
      for (let i = 0; i < cues.length; i++) if (this.audio.currentTime >= cues[i].at) index = i;
      if (this.index !== index) { this.index = index; showCue(cues[index]); }
    };
    this.audio.ontimeupdate = sync;
    this.audio.onseeked = sync;
    this.audio.onended = () => { sync(); status.textContent = '音楽が終了しました。'; done.hidden = false; };
    this.audio.onplay = () => { status.textContent = '再生中'; play.hidden = true; done.hidden = true; };
    this.audio.onpause = () => { if (!this.audio.ended) status.textContent = '一時停止中'; };
    this.audio.onerror = () => { status.textContent = '音楽を読み込めません。music.src を確認してください。'; play.hidden = false; };
    const start = async () => {
      status.textContent = '音楽を読み込んでいます…';
      try { await this.ready; if (!this.destroyed) await this.audio.play(); }
      catch (error) {
        if (this.destroyed) return;
        status.textContent = error.name === 'NotAllowedError' ? '「音楽を再生」を押して開始してください。' : '音楽を読み込めません。music.src を確認して再読み込みしてください。';
        play.hidden = false;
      }
    };
    play.onclick = start;
    controls.append(this.audio, status, play, done);
    sync();
    start(); // 自動再生が制限された場合は明示的な再生ボタンを残す。
  }
  destroy() {
    this.destroyed = true;
    this.abort.abort();
    this.audio.ontimeupdate = this.audio.onseeked = this.audio.onended = this.audio.onplay = this.audio.onpause = this.audio.onerror = null;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.objectURL) URL.revokeObjectURL(this.objectURL);
  }
}
