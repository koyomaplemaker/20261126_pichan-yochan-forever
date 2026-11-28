// 画面の描画とプレイヤー入力の受け取り。ゲームの判断はしない（engine.js の仕事）。
import { pieceArt } from './piece-art.js';
import { MusicScene } from './music-scene.js';
import { Singer } from './singer.js';
const $ = (id) => document.getElementById(id);
// 端末で「動きを減らす」設定のときは、文字送り・正解の演出を省いてすぐ結果を出す。
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** 歌う画像（singing.images の sing / rest）が1枚以上設定されているか */
const hasSinging = (s) => !!(s.singing?.images?.sing?.length || s.singing?.images?.rest?.length);
/**
 * CSSアニメーションを最初から再生し直す（同じクラスを付け直すだけでは再生されないため）。
 * 再生し終えたらクラスを外す。残すと、非表示から戻ったときにもう一度再生されてしまう。
 */
function replay(node, cls) {
  if (!node) return;
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  const done = (event) => {
    if (event.target !== node) return; // 子要素のアニメーション終了は無視
    node.classList.remove(cls);
    node.removeEventListener('animationend', done);
  };
  node.addEventListener('animationend', done);
}

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...children.filter((c) => c != null));
  return e;
}
const btn = (label, onclick, cls = 'btn') => el('button', { type: 'button', className: cls, textContent: label, onclick });
const isImagePath = (s) => /\.(svg|png|webp|jpe?g|gif|avif)$/i.test(s ?? '');
const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n) => Math.max(0, Math.min(100, n));
const rand = (min, max) => min + Math.random() * (max - min);

// ===== お祝いの演出の絵（assets/img/party/ の SVG） =====
// 同じ名前のファイルで上書きすれば、自分で描いた絵に差し替えられる（大きさ・向きの決まりは README の「お祝いの演出の絵」）。
// 絵柄は元の絵（ふたりのイラスト）に合わせている：物（くす玉・クラッカー）は焦げ茶の線あり、散らばるもの（紙吹雪・紙テープ）は線なし。
const PARTY_ART = {
  kusudamaLeft: 'assets/img/party/kusudama-left.svg',   // くす玉の左半分（ピンク）。縦横 1:2、右の端が割れ目
  kusudamaRight: 'assets/img/party/kusudama-right.svg', // くす玉の右半分（オレンジ）。縦横 1:2、左の端が割れ目
  cracker: 'assets/img/party/cracker.svg',              // クラッカー。正方形、口が上・先が下。右のクラッカーは左右反転して使う
  // 紙吹雪。[ファイル, 出やすさ, 大きさ（枠の幅の%）]。出やすさを大きくするほど、たくさん出る
  confetti: [
    ['assets/img/party/confetti-paw-pink.svg', 4, 3.6],
    ['assets/img/party/confetti-paw-orange.svg', 4, 3.6],
    ['assets/img/party/confetti-paw-grey.svg', 2, 3.6],
    ['assets/img/party/confetti-heart-coral.svg', 4, 3],
    ['assets/img/party/confetti-heart-pink.svg', 4, 3],
    ['assets/img/party/confetti-dot-lavender.svg', 1, 2.2],
    ['assets/img/party/confetti-strip-orange.svg', 1, 2.4],
  ],
  // 紙テープ。縦長、下の端が根元（クラッカーの口に合わせる）
  streamers: ['assets/img/party/streamer-1.svg', 'assets/img/party/streamer-2.svg', 'assets/img/party/streamer-3.svg'],
};
const CONFETTI_TOTAL = PARTY_ART.confetti.reduce((sum, [, weight]) => sum + weight, 0);
/** 出やすさに合わせて、紙吹雪の絵を1つ選ぶ */
function pickConfetti() {
  let r = Math.random() * CONFETTI_TOTAL;
  for (const item of PARTY_ART.confetti) if ((r -= item[1]) < 0) return item;
  return PARTY_ART.confetti[0];
}
const partyImg = (src, className = '') => el('img', { src, alt: '', className, draggable: false, decoding: 'async' });
/** 短い音を1つ鳴らす（効果音の部品）。freq から endFreq へ音の高さを動かし、dur 秒で消える */
function tone(ctx, { type = 'sine', freq, endFreq = freq, at = 0, dur, gain }) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008); // 立ち上がりのプツッという雑音を防ぐ
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** くす玉が割れる「パカッ」。木を打つような短い音を2つ続ける */
function crackSound(ctx, volume) {
  tone(ctx, { type: 'triangle', freq: 900, endFreq: 500, dur: 0.07, gain: volume * 0.7 });
  tone(ctx, { type: 'triangle', freq: 700, endFreq: 380, at: 0.06, dur: 0.12, gain: volume * 0.6 });
  tone(ctx, { freq: 160, endFreq: 70, at: 0.06, dur: 0.18, gain: volume * 0.5 });
}

/** 垂れ幕が下りる「キラキラー」。高い澄んだ音を、少しずつ高くしながら細かく重ねる（約1秒） */
function sparkleSound(ctx, volume) {
  const notes = [1568, 2093, 2349, 2637, 3136, 3520, 4186]; // 高いソ・ド・レ・ミ・ソ・ラ・ド（明るく聞こえる音だけ）
  for (let i = 0; i < 14; i++) {
    const n = notes[Math.min(notes.length - 1, Math.floor(i / 2) + Math.floor(Math.random() * 2))];
    tone(ctx, { freq: n, at: i * 0.07, dur: 0.5, gain: volume * 0.12 });
  }
  tone(ctx, { freq: 4186, at: 0.98, dur: 0.9, gain: volume * 0.1 }); // 最後に余韻を1つ
}
/**
 * クラッカーを大砲のように撃つ「バコン！」。音声ファイルは使わず、ブラウザの中で作る。音量は js/config.js の popVolume。
 * 低い「ドン」を長めに鳴らし、こもった破裂音（雑音を低めで切る）を重ねる。
 */
function cannonSound(ctx, volume) {
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.45);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'lowpass';
  band.frequency.setValueAtTime(2600, t);
  band.frequency.exponentialRampToValueAtTime(300, t + 0.35);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(volume * 0.9, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  noise.start(t);
  tone(ctx, { freq: 140, endFreq: 38, dur: 0.32, gain: volume }); // 「ドン」
  tone(ctx, { type: 'triangle', freq: 420, endFreq: 160, dur: 0.08, gain: volume * 0.5 }); // 立ち上がりの「バ」
}

export class UI {
  constructor(config) {
    this.config = config;
    this.e = {
      frame: $('frame'), stage: $('stage'), sceneName: $('scene-name'),
      bg: $('bg'), overlays: $('overlays'), hotspots: $('hotspots'),
      picker: $('picker'), readout: $('debug-readout'),
      speaker: $('speaker'), message: $('message'), controls: $('controls'), next: $('next'), textbox: $('textbox'),
      inventory: $('inventory'), advance: $('advance'),
      modal: $('modal'), panel: $('modal-panel'), title: $('title'), toast: $('toast'),
    };
    this.debug = false;
    this.picking = false;
    this.issues = { errors: [], warnings: [] };
  }

  bind(engine) {
    this.engine = engine;
    $('btn-hint').onclick = () => engine.hint();
    $('btn-menu').onclick = () => this.openMenu();
    $('btn-back').onclick = () => engine.back();
    $('pieces-prev').onclick = () => this.changePiecePage(-1);
    $('pieces-next').onclick = () => this.changePiecePage(1);
    $('puzzle-continue').onclick = () => engine.continuePuzzle();
    $('piece-confirm').onclick = () => engine.confirmPiece();
    $('dev-solve').onclick = () => engine.devSolvePiece();
    $('puzzle-back').onclick = () => engine.back();
    // 文字送りの途中で押したら、まず全文を出す。全文が出ていれば次のセリフへ。
    this.e.textbox.onclick = (event) => {
      if (event.target.closest('button, input, a, audio')) return;
      if (this.finishTyping()) return;
      if (engine.currentScene?.type === 'story') engine.advanceStory();
    };
    this.e.modal.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.engine.ended) this.closeModal();
      if (event.key !== 'Tab') return;
      const buttons = [...this.e.panel.querySelectorAll('button:not(:disabled), input, [tabindex="0"]')];
      if (!buttons.length) { event.preventDefault(); return; }
      const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === this.e.panel)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    this.initPicker();
    this.initZoom();
  }

  preload(urls) {
    for (const u of urls) { const img = new Image(); img.src = u; }
  }

  // ===== シーン =====
  renderScene() {
    const eng = this.engine;
    const s = eng.currentScene;
    // シーンが変わったときだけ、画面全体を軽くフェードインする（位置は動かさない）
    if (this.shownScene !== eng.state.scene) {
      this.shownScene = eng.state.scene;
      replay($('screen'), 'scene-in');
    }
    this.e.frame.dataset.mode = s.type ?? 'explore';
    $('piece-puzzle').hidden = s.type !== 'piecePuzzle';
    this.e.stage.hidden = s.type === 'piecePuzzle';
    this.e.textbox.hidden = s.type === 'piecePuzzle';
    this.e.inventory.hidden = ['story', 'piecePuzzle', 'password', 'music'].includes(s.type);
    this.e.hotspots.hidden = s.type === 'story';
    $('btn-hint').hidden = ['story', 'password', 'music'].includes(s.type);
    const line = s.type === 'story' ? s.lines[eng.state.storyLine] : s.type === 'music' ? s.music.cues[this.music?.index ?? 0] : null;
    // 各セリフの指定を優先。省略したセリフではシーンの既定画像に戻す。
    const characterPath = line?.character ?? s.character;
    const character = $('character');
    // 音楽シーンで singing を設定したときは、立ち絵の代わりに歌う画像（#singer）を出す
    character.hidden = !['story', 'music'].includes(s.type) || !characterPath || (s.type === 'music' && hasSinging(s));
    if (characterPath) {
      if (character.getAttribute('src') !== characterPath) {
        character.src = characterPath;
        replay(character, 'fade-in');
      }
      character.alt = line?.characterAlt ?? s.characterAlt ?? '案内役';
    } else {
      character.removeAttribute('src');
      character.alt = '';
    }
    this.e.sceneName.textContent = s.name ?? '';
    if (this.e.bg.getAttribute('src') !== s.image) this.e.bg.setAttribute('src', s.image);

    this.e.overlays.replaceChildren(
      ...(s.overlays ?? []).filter((o) => eng.check(o.if)).map((o) => el('img', { src: o.image, alt: '', className: 'layer' })),
    );

    this.e.hotspots.replaceChildren();
    $('puzzle-hotspots').replaceChildren();
    const hotspotLayer = s.type === 'piecePuzzle' ? $('puzzle-hotspots') : this.e.hotspots;
    hotspotLayer.replaceChildren(
      ...(s.hotspots ?? []).filter((h) => eng.check(h.if)).map((h) => {
        const b = btn('', () => eng.tapHotspot(h), 'hotspot');
        const [x, y, w, hh] = h.rect;
        Object.assign(b.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${hh}%` });
        b.dataset.label = h.label ?? h.id;
        b.setAttribute('aria-label', h.label ?? h.id);
        return b;
      }),
    );
  }

  renderInventory() {
    const eng = this.engine;
    if (['story', 'piecePuzzle'].includes(eng.currentScene.type)) return;
    const inv = eng.state?.inventory ?? [];
    const count = Math.max(this.config.inventorySlots, inv.length);
    const slots = [];
    for (let i = 0; i < count; i++) {
      const id = inv[i];
      const b = el('button', { type: 'button', className: 'slot-item' });
      if (id) {
        const it = eng.item(id);
        b.append(isImagePath(it.icon)
          ? el('img', { src: it.icon, alt: '', className: 'icon' })
          : el('span', { className: 'icon', textContent: it.icon ?? '？' }));
        b.setAttribute('aria-label', it.name);
        if (eng.selected === id) b.classList.add('selected');
        b.onclick = () => eng.tapItem(id);
      } else {
        b.disabled = true;
      }
      slots.push(b);
    }
    this.e.inventory.replaceChildren(...slots);
  }

  setBusy(on) { this.e.frame.classList.toggle('busy', on); }

  // ===== 会話画面 / ピース選択画面 =====
  renderStory() {
    const keepFocus = document.activeElement?.classList.contains('story-next');
    const eng = this.engine;
    const scene = eng.currentScene;
    const line = scene.lines[eng.state.storyLine];
    this.e.speaker.textContent = line.speaker ?? scene.speaker ?? '';
    this.e.controls.replaceChildren();
    // 同じセリフの再描画（メニュー操作など）では文字送りをやり直さない
    this.typeMessage(line.text, `${eng.state.scene}:${eng.state.storyLine}`);
    const next = btn(eng.state.storyLine < scene.lines.length - 1 ? '次へ' : (scene.nextLabel ?? 'つづける'), () => this.finishTyping() || eng.advanceStory(), 'btn story-next');
    this.e.controls.append(next);
    this.e.controls.append(el('span', { className: 'story-progress', textContent: `${eng.state.storyLine + 1} / ${scene.lines.length}` }));
    // 戻る：前のセリフへ。最初のセリフでは前のシーン（back）へ。行き先がなければタイトルへ戻るか確認する
    this.e.controls.append(this.backButton());
    if (keepFocus) next.focus({ preventScroll: true });
    const downloadSlot = el('div', { className: 'story-download-slot' });
    if (scene.allowDownload && this.engine.allPuzzlesSolved() && this.engine.data.rewardDownload) downloadSlot.append(this.downloadLink());
    this.e.controls.append(downloadSlot);
  }

  downloadLink() {
    // 元ファイルを直接保存。canvas・画像変換を通さず埋込メタデータも保持する。
    const d = this.engine.data.rewardDownload;
    return el('a', { className: 'btn download-link', textContent: d.label ?? '完成画像をダウンロード', href: d.url, download: d.filename ?? '' });
  }

  renderPasswordGate() {
    this.showInfo('', this.engine.currentScene.prompt ?? 'パスワードを入力して、つづきへ進んでください。');
    this.e.controls.append(this.backButton(), btn('パスワードを入力', () => this.openPassword()));
  }

  /** 主なボタンの左隣に置く「‹」（前に戻る）。見出しを隠しているので、各画面の操作欄に置く */
  backButton() {
    const b = btn('‹', () => this.engine.back(), 'btn back-btn');
    b.setAttribute('aria-label', '前に戻る');
    return b;
  }

  openPassword() {
    const input = el('input', { id: 'password-input', type: 'text', autocomplete: 'off', required: true });
    const error = el('p', { id: 'password-error', role: 'status' });
    const label = el('label', { textContent: '' }, input);
    const form = el('form', { className: 'prompt' }, label, error,
      el('button', { className: 'btn', type: 'submit', textContent: '決定' }),
      btn('閉じる', () => this.closeModal()),
      this.config.debug ? btn('正解（開発用）', () => this.engine.devSolvePassword(), 'btn dev-solve-password') : null);
    form.onsubmit = (event) => { event.preventDefault(); this.engine.submitPassword(input.value); };
    this.openPanel(el('h2', { textContent: 'パスワード入力' }),
      el('p', { textContent: this.engine.data.puzzles[this.engine.currentScene.puzzle].prompt }), form);
    input.focus();
  }

  passwordError(text) { $('password-error').textContent = text; }

  renderMusic() {
    if (this.music) return;
    const scene = this.engine.currentScene;
    this.e.controls.replaceChildren();
    const singing = hasSinging(scene) ? scene.singing : null;
    this.music = new MusicScene(scene, this.e.controls, (cue) => {
      this.e.speaker.textContent = cue.speaker ?? scene.speaker ?? '';
      this.typeMessage(cue.text, `music:${scene.music.cues.indexOf(cue)}`);
      if (singing) return; // 歌う画像を出している間は立ち絵を切り替えない
      const path = cue.character ?? scene.character;
      $('character').hidden = !path;
      if (path && $('character').getAttribute('src') !== path) {
        $('character').src = path;
        replay($('character'), 'fade-in');
      }
      $('character').alt = cue.characterAlt ?? scene.characterAlt ?? '案内役';
    }, () => this.engine.finishMusic());
    this.e.controls.append(this.backButton()); // 前の会話へ戻る（音楽は止まる）
    if (singing) this.singer = new Singer($('singer'), singing, this.music.audio);
  }

  stopMusic() {
    this.singer?.destroy(); this.singer = null;
    this.music?.destroy(); this.music = null;
    if (this.e.message.dataset.key?.startsWith('music:')) this.setMessage(''); // 再入場で1つ目のセリフから文字送りし直す
  }

  renderPiecePuzzle() {
    const eng = this.engine;
    const id = eng.currentScene.puzzle;
    const p = eng.data.puzzles[id];
    const art = { ...p, image: eng.currentScene.image };
    const page = eng.state.puzzlePages[id] ?? 0;
    const size = p.pageSize ?? 6;
    const count = Math.ceil(p.pieces.length / size);
    const solved = eng.state.solvedPuzzles[id];
    const selected = eng.state.pieceSelections?.[id];
    if (this.displayedPuzzle !== id) {
      this.displayedPuzzle = id;
      this.pieceFeedback('');
    }
    $('puzzle-image').src = eng.currentScene.image;
    const aspect = p.imageAspect ?? [4, 3];
    $('puzzle-image').parentElement.style.aspectRatio = `${aspect[0]} / ${aspect[1]}`;
    $('puzzle-image').alt = p.completedAlt ?? '全問正解した完成画像';
    this.showInstruction();
    // 候補は engine.pieceOrder の順（不正解のたびにシャッフルされる）。並びが変わったら軽くフェードインする
    const pieces = eng.pieceOrder(id);
    const orderKey = `${id}:${pieces.map((piece) => piece.id).join(',')}`;
    if (this.orderKey && this.orderKey !== orderKey && this.orderKey.startsWith(`${id}:`)) replay($('piece-options'), 'fade-in');
    this.orderKey = orderKey;
    $('piece-options').dataset.count = String(Math.min(size, pieces.length - page * size));
    $('piece-options').replaceChildren(...pieces.slice(page * size, (page + 1) * size).map((piece, i) => {
      const b = btn('', () => eng.selectPiece(piece.id), 'piece-option');
      b.dataset.piece = piece.id;
      b.setAttribute('aria-label', piece.label ?? `ピース ${page * size + i + 1}`);
      b.disabled = !!solved;
      if (piece.id === solved) b.classList.add('correct');
      if (!solved && piece.id === selected) b.classList.add('selected-piece');
      b.setAttribute('aria-pressed', String(piece.id === (solved || selected)));
      b.append(el('div', { className: 'piece-preview' }, pieceArt(piece, art, eng.isCorrectPiece(id, piece.id))), el('span', { textContent: String(page * size + i + 1) }));
      return b;
    }));
    $('pieces-prev').disabled = page === 0 || !!solved;
    $('pieces-next').disabled = page === count - 1 || !!solved;
    $('piece-page-dots').replaceChildren(...Array.from({ length: count }, (_, i) => {
      const b = btn(String(i + 1), () => this.setPiecePage(i), 'page-dot');
      b.setAttribute('aria-label', `候補 ${i + 1} / ${count} ページ`);
      if (i === page) b.setAttribute('aria-current', 'page');
      b.disabled = !!solved;
      return b;
    }));
    // 上側の画像枠：
    // ・これまでに正解したピース（同じ revealGroup の他の問題）を、元画像での位置に並べる。
    // ・この問題の場所には「?」を出す。候補を選ぶと、その1枚を枠いっぱいに拡大して重ねる。
    // ・正解したら、そのピースを元画像での位置（missingRect）へ縮めて置く。
    // ・全問正解したら、元画像（完成画像）に切り替える。正解の演出中（this.solving）は切り替えを待つ。
    const complete = eng.allPuzzlesSolved() && !this.solving;
    $('puzzle-image').hidden = !complete;
    $('puzzle-covers').replaceChildren();
    const rect = p.missingRect ?? [0, 0, 100, 100];
    const placedIds = (eng.data.puzzleGroups?.[p.revealGroup] ?? []).filter((other) => other !== id && eng.state.solvedPuzzles[other]);
    const placed = $('puzzle-placed');
    placed.hidden = complete;
    const placedKey = placedIds.map((other) => `${other}:${eng.state.solvedPuzzles[other]}`).join(',');
    if (placedKey !== this.placedKey) {
      this.placedKey = placedKey;
      placed.replaceChildren(...placedIds.map((other) => {
        const q = eng.data.puzzles[other];
        const piece = q.pieces.find((x) => x.id === eng.state.solvedPuzzles[other]);
        const r = q.missingRect ?? [0, 0, 100, 100];
        const node = pieceArt(piece, { ...q, image: eng.currentScene.image }, true);
        Object.assign(node.style, { left: `${r[0]}%`, top: `${r[1]}%`, width: `${r[2]}%`, height: `${r[3]}%` });
        return node;
      }));
    }
    const preview = $('piece-placement');
    const choice = p.pieces.find((piece) => piece.id === (solved || selected));
    preview.hidden = complete || !choice;
    const hole = $('puzzle-hole');
    hole.hidden = complete || !!choice;
    Object.assign(hole.style, { left: `${rect[0]}%`, top: `${rect[1]}%`, width: `${rect[2]}%`, height: `${rect[3]}%` });
    // 「手元の資料を見ながら解いてね」は、まだ何も並んでいない最初の問題だけに出す
    $('piece-preview-empty').hidden = complete || !!choice || placedIds.length > 0;
    // 枠いっぱいの表示から、元画像での位置・大きさへ縮める変形（%は枠に対する割合）
    preview.style.setProperty('--placed', `translate(${rect[0]}%, ${rect[1]}%) scale(${rect[2] / 100}, ${rect[3] / 100})`);
    preview.classList.toggle('placed', !!solved && !this.solving);
    const previewKey = preview.hidden ? '' : `${id}:${choice.id}`;
    if (previewKey !== this.previewKey) {
      // 選んだ候補が変わったときだけ描き直し、軽くフェードインする
      this.previewKey = previewKey;
      preview.replaceChildren();
      if (previewKey) {
        const art2 = pieceArt(choice, art, eng.isCorrectPiece(id, choice.id));
        art2.classList.add('fade-in');
        preview.append(art2);
      }
    }
    $('dev-solve').hidden = !this.config.debug || !!solved; // 開発者用。?debug のときだけ
    $('piece-confirm').hidden = !!solved;
    $('piece-confirm').disabled = !choice || !!solved;
    // 「次の問題へ」は正解の演出が終わってから出す（演出中は押しても進めないため）。出るときは軽く浮き上がる
    const cont = $('puzzle-continue');
    const showCont = !!solved && !this.solving;
    if (showCont && cont.hidden && !reducedMotion()) replay(cont, 'pop-in');
    cont.hidden = !showCont;
    $('puzzle-continue').textContent = p.continueLabel ?? 'お話のつづきへ';
    document.querySelector('.piece-pages').hidden = count <= 1;
    if (solved) this.pieceFeedback('');
    // 拡大ボタン：拡大できる画像（選んだ候補・完成画像）が出ているときだけ
    $('zoom-open').hidden = !this.zoomSource();
    this.placeZoomButton();
  }

  /** 虫めがねを画像枠の右下の角に置く。枠の内側には 14px だけ重ね、残りは外へ出して絵を隠さない */
  placeZoomButton() {
    const board = document.querySelector('.puzzle-board');
    const b = $('zoom-open');
    if (!board.offsetParent) return; // パズルが非表示のときは置かない（表示されると ResizeObserver がまた呼ぶ）
    const overlap = 14;
    // 右へはみ出してパズル画面の幅を越えると、PCでは横スクロールバーが出て画像枠が縮み、
    // ボタンが戻ってバーが消え…を毎フレーム繰り返して画面が揺れる。そのため、画面の右端を越えない位置で止める。
    const right = board.offsetParent.clientWidth - b.offsetWidth;
    b.style.left = `${Math.min(board.offsetLeft + board.offsetWidth - overlap, right)}px`;
    b.style.top = `${board.offsetTop + board.offsetHeight - overlap}px`;
  }

  /** 不正解などの一言を、問題文の欄に一時的に出す（'' で問題文に戻す） */
  pieceFeedback(text) {
    this.feedback = text;
    this.showInstruction();
  }

  /** 問題文の欄：正解なら「合ってるよ」、不正解の直後は「あれ？違う？」、それ以外は問題文 */
  showInstruction() {
    const eng = this.engine;
    if (eng.currentScene?.type !== 'piecePuzzle' || !eng.state) return;
    const id = eng.currentScene.puzzle;
    const solved = eng.state.solvedPuzzles[id];
    const node = $('puzzle-instruction');
    node.textContent = solved ? '合ってるよ' : (this.feedback || eng.data.puzzles[id].prompt);
    node.classList.toggle('is-miss', !solved && !!this.feedback);
  }

  // ===== 拡大ビュー =====
  /** 画像枠に今出ている、拡大できる画像のURL。なければ null */
  zoomSource() {
    if (!$('piece-placement').hidden) return $('piece-placement').querySelector('img')?.currentSrc || $('piece-placement').querySelector('img')?.src || null;
    if (!$('puzzle-image').hidden) return $('puzzle-image').currentSrc || $('puzzle-image').src;
    return null;
  }

  openZoom() {
    const src = this.zoomSource();
    if (!src || this.engine.busy) return;
    this.zoomTrigger = document.activeElement;
    $('zoom-img').src = src;
    this.zoomReset();
    $('zoom').hidden = false;
    $('screen').inert = true;
    $('zoom-close').focus();
  }

  closeZoom() {
    $('zoom').hidden = true;
    $('screen').inert = false;
    if (this.zoomTrigger?.isConnected) this.zoomTrigger.focus();
  }

  /**
   * 拡大ビューの操作。ピンチで拡大縮小、ドラッグで移動、ダブルタップで 1倍⇔2.5倍。
   * PC はホイールで拡大縮小、ダブルクリックで切り替え。1～4倍の範囲で、画像が枠の外へ逃げないようにする。
   */
  initZoom() {
    const box = $('zoom'), img = $('zoom-img');
    const z = { s: 1, x: 0, y: 0 };
    const pts = new Map();
    let gesture = null, lastTap = 0;
    const apply = () => {
      // 画像は枠に縦横比を保って収まっている。拡大後の画像の端が枠の端を越えない範囲だけ動かせる
      const r = box.getBoundingClientRect();
      const fit = Math.min(r.width / (img.naturalWidth || r.width), r.height / (img.naturalHeight || r.height));
      const w = (img.naturalWidth || r.width) * fit * z.s, h = (img.naturalHeight || r.height) * fit * z.s;
      const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
      z.x = Math.max(-mx, Math.min(mx, z.x));
      z.y = Math.max(-my, Math.min(my, z.y));
      img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    };
    // 画面上の点 (px, py) を動かさずに、倍率を s にする
    const zoomAt = (s, px, py) => {
      const r = box.getBoundingClientRect();
      const cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2;
      const ns = Math.max(1, Math.min(4, s));
      z.x = cx - ((cx - z.x) * ns) / z.s;
      z.y = cy - ((cy - z.y) * ns) / z.s;
      z.s = ns;
      apply();
    };
    this.zoomReset = () => { z.s = 1; z.x = 0; z.y = 0; img.style.transform = ''; };
    const begin = () => {
      const p = [...pts.values()];
      gesture = p.length >= 2
        ? { dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s: z.s, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, x: z.x, y: z.y }
        : { px: p[0].x, py: p[0].y, x: z.x, y: z.y, t: performance.now(), moved: false };
    };
    box.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      box.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      begin();
    });
    box.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !gesture) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...pts.values()];
      if (p.length >= 2) {
        const mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
        z.x = gesture.x + (mx - gesture.mx); z.y = gesture.y + (my - gesture.my);
        zoomAt(gesture.s * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / gesture.dist, mx, my);
      } else {
        const dx = e.clientX - gesture.px, dy = e.clientY - gesture.py;
        if (Math.hypot(dx, dy) > 8) gesture.moved = true;
        z.x = gesture.x + dx; z.y = gesture.y + dy;
        apply();
      }
    });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      const single = pts.size === 1 && gesture && !gesture.moved && performance.now() - gesture.t < 300;
      pts.delete(e.pointerId);
      if (single) {
        // ダブルタップ：1倍なら2.5倍に、拡大中なら1倍に戻す
        if (performance.now() - lastTap < 320) { zoomAt(z.s > 1 ? 1 : 2.5, e.clientX, e.clientY); lastTap = 0; }
        else lastTap = performance.now();
      }
      gesture = null;
      if (pts.size) begin();
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(z.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });
    // 画像をタップするとフォーカスが外れるので、Escape はページ全体で受け取る
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) this.closeZoom(); });
    $('zoom-close').onclick = () => this.closeZoom();
    $('zoom-open').onclick = () => this.openZoom();
    // 画面の大きさが変わって画像枠の大きさが変わったら、虫めがねも付いていく
    new ResizeObserver(() => this.placeZoomButton()).observe(document.querySelector('.puzzle-board'));
    // 画像枠のどこをタップしても拡大ビューを開く（ボタンやホットスポットは除く）
    document.querySelector('.puzzle-board').addEventListener('click', (e) => {
      if (!e.target.closest('button')) this.openZoom();
    });
  }

  /** 不正解：選んだピースを出したまま画像枠を小さく横に揺らす（周りの位置は動かさない） */
  async playMiss() {
    if (reducedMotion()) return;
    replay(document.querySelector('.puzzle-board'), 'shake');
    await wait(450);
  }

  /**
   * 正解の演出。①画像の周りが光る → ②ピースが元画像での位置へ縮みながら移動する。
   * 最後の問題では ③残りの部分がフェードで現れて完成画像になり、もう一度光る。
   * 演出中は engine が操作を受け付けない（busy）。動きを減らす設定では省略する。
   */
  async playSolve(last) {
    if (reducedMotion()) return;
    const board = document.querySelector('.puzzle-board');
    const preview = $('piece-placement');
    this.solving = true;
    try {
      this.renderPiecePuzzle(); // 「合ってるよ」とボタンは先に切り替え、ピースは枠いっぱいのまま
      replay(board, 'glow');
      await wait(700);
      preview.classList.add('moving', 'placed');
      await wait(750);
      if (last) {
        // 4枚そろったところで完成画像に重ね替え、もう一度光らせる
        const image = $('puzzle-image');
        image.hidden = false;
        replay(image, 'reveal');
        await wait(600);
        replay(board, 'glow');
        await wait(900);
      }
    } finally {
      preview.classList.remove('moving');
      this.solving = false;
    }
  }

  // ===== お祝いの演出（scenario.js の { celebrate: '垂れ幕の文字', label: 'ボタンの文字' }） =====
  /**
   * ①くす玉が下りてきて揺れる → ②割れて垂れ幕（text・縦書き）が下り、紙吹雪がどっとこぼれる
   * → ③左右のクラッカーを大砲のように交互に撃ち（VOLLEYS）、最後は左右同時 → ④ボタン（label）が出る。
   * ボタンを押すまで待ち、押したら演出を薄く消しながら次のアクション（go など）へ進む。
   * 動きを減らす設定では、割れたあとの姿とボタンをすぐに出す（紙吹雪と音は出さない）。
   */
  async celebrate(text, label) {
    const motion = !reducedMotion();
    // 音はボタンを押した直後でないと鳴らせない端末があるので、ここ（決定を押した直後）で音の準備をする
    if (motion && this.config.popVolume > 0 && window.AudioContext) {
      try { this.sfx ??= new AudioContext(); this.sfx.resume(); } catch { this.sfx = null; }
    }
    const banner = el('div', { className: 'party-banner', textContent: text });
    // 垂れ幕の文字の大きさは、いちばん長い列の文字数で決める（長い文でも枠に収まるように）
    banner.style.setProperty('--n', Math.max(1, ...String(text).split('\n').map((line) => Array.from(line).length)));
    const half = (side) => el('div', { className: `kusudama-half is-${side}` },
      partyImg(side === 'left' ? PARTY_ART.kusudamaLeft : PARTY_ART.kusudamaRight));
    const drop = el('div', { className: 'kusudama-drop' }, banner);
    const kusudama = el('div', { className: 'kusudama' },
      el('div', { className: 'kusudama-string' }), drop, el('div', { className: 'kusudama-cord' }),
      half('left'), half('right'), el('div', { className: 'kusudama-cap' }));
    const cracker = (side) => el('div', { className: `cracker is-${side}` }, partyImg(PARTY_ART.cracker),
      el('i', { className: 'cracker-flash' }), el('i', { className: 'cracker-muzzle' }));
    const crackers = { left: cracker('left'), right: cracker('right') };
    const confetti = el('div', { className: 'party-confetti' });
    const next = btn(label || 'つづきへ', null, 'btn party-next');
    next.hidden = true;
    const party = el('div', { className: 'party', tabIndex: -1 }, kusudama, crackers.left, crackers.right, confetti, next);
    party.setAttribute('role', 'dialog');
    party.setAttribute('aria-modal', 'true');
    party.setAttribute('aria-label', text);
    this.e.frame.append(party);
    $('screen').inert = true; // 後ろの画面のボタンを押せないようにする
    party.focus({ preventScroll: true });
    if (motion) await wait(800); // くす玉が下りてきて揺れるのを待つ
    party.classList.add('is-open'); // 割れて垂れ幕が下りる（CSS の transition）
    if (this.sfx) {
      const volume = Math.min(1, this.config.popVolume);
      crackSound(this.sfx, volume); // パカッ
      setTimeout(() => sparkleSound(this.sfx, volume), 120); // 垂れ幕が下り始めたらキラキラー
    }
    if (motion) {
      this.spillConfetti(confetti, drop);
      await wait(450);
      // クラッカーを撃つ順番と間隔（ミリ秒）。'both' は左右同時。行を足せば、もっと撃つ
      const VOLLEYS = [['left', 0], ['right', 320], ['left', 320], ['right', 320], ['left', 280], ['right', 280], ['both', 420]];
      for (const [side, gap] of VOLLEYS) {
        await wait(gap);
        if (side === 'both') { this.fireCracker(crackers.left, confetti, 52); this.fireCracker(crackers.right, confetti, 52); }
        else this.fireCracker(crackers[side], confetti, 40);
      }
      await wait(1800); // 紙吹雪が舞うのを見せてからボタンを出す
    }
    next.hidden = false;
    if (motion) replay(next, 'pop-in');
    next.focus({ preventScroll: true });
    await new Promise((resolve) => { next.onclick = resolve; });
    next.disabled = true;
    $('screen').inert = false;
    if (!motion) { party.remove(); return; }
    party.classList.add('is-leaving'); // 次の画面に重ねたまま薄く消す
    wait(400).then(() => party.remove());
  }

  /** 枠の左上から見た、要素の中心の位置（px） */
  framePoint(node) {
    const f = this.e.frame.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2 - f.left - this.e.frame.clientLeft, y: r.top + r.height / 2 - f.top - this.e.frame.clientTop };
  }

  /**
   * 紙吹雪を1枚作る。x, y から dx, dy だけ飛び、そこから fall だけ落ちながら消える（単位は px）。
   * 絵は PARTY_ART.confetti から、出やすさに合わせてランダムに選ぶ。
   */
  confettiPiece(layer, { x, y, dx, dy, fall, drift, delay, dur }) {
    const [src, , size] = pickConfetti();
    const piece = el('i', { className: 'confetti' }, partyImg(src));
    Object.assign(piece.style, { left: `${x}px`, top: `${y}px`, animationDelay: `${delay}s`, animationDuration: `${dur}s` });
    const vars = {
      '--dx': `${dx}px`, '--dy': `${dy}px`, '--fall': `${fall}px`, '--drift': `${drift}px`,
      '--rot': `${rand(-540, 540)}deg`, '--flip': `${rand(0.35, 0.8)}s`, '--s': `${size}cqw`,
    };
    for (const [k, v] of Object.entries(vars)) piece.style.setProperty(k, v);
    piece.addEventListener('animationend', (event) => { if (event.target === piece) piece.remove(); });
    layer.append(piece);
  }

  /** くす玉が割れたとき：中から紙吹雪がどっとこぼれて、ゆらゆら落ちる */
  spillConfetti(layer, drop) {
    const u = this.e.frame.clientWidth / 100; // 1cqw（枠の幅の1%）
    const o = this.framePoint(drop);
    const top = o.y - drop.offsetHeight / 2; // くす玉の中（割れ目の上の方）
    for (let i = 0; i < 90; i++) {
      this.confettiPiece(layer, {
        x: o.x + rand(-9, 9) * u, y: top + rand(6, 24) * u,
        dx: rand(-34, 34) * u, dy: rand(-12, 2) * u, fall: rand(105, 150) * u, drift: rand(-14, 14) * u,
        delay: rand(0, 0.9), dur: rand(2.6, 3.9),
      });
    }
  }

  /** クラッカーを大砲のように1発撃つ：口から、傾けた向き（CSS の --tilt）へ count 枚の紙吹雪と紙テープを遠くまで飛ばす */
  fireCracker(cracker, layer, count) {
    const u = this.e.frame.clientWidth / 100;
    const o = this.framePoint(cracker.querySelector('.cracker-muzzle'));
    const tilt = parseFloat(getComputedStyle(cracker).getPropertyValue('--tilt')) || 0;
    replay(cracker, 'is-firing'); // 反動で縮み、口が光る（撃つたびに最初から）
    if (this.sfx) cannonSound(this.sfx, Math.min(1, this.config.popVolume)); // バコン！
    for (let i = 0; i < count; i++) {
      const a = ((tilt - 90 + rand(-17, 17)) * Math.PI) / 180; // 狭い角度でまっすぐ
      const d = rand(50, 112) * u;                              // 遠くまで
      this.confettiPiece(layer, {
        x: o.x, y: o.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d, fall: rand(55, 100) * u, drift: Math.cos(a) * d * 0.25,
        delay: rand(0, 0.06), dur: rand(2, 3),
      });
    }
    for (let i = 0; i < 2; i++) {
      const s = el('i', { className: 'streamer' }, partyImg(PARTY_ART.streamers[Math.floor(Math.random() * PARTY_ART.streamers.length)]));
      Object.assign(s.style, { left: `${o.x}px`, top: `${o.y}px` });
      s.style.setProperty('--a', `${tilt + rand(-16, 16)}deg`);
      s.style.setProperty('--len', rand(0.9, 1.3).toFixed(2));
      s.addEventListener('animationend', () => s.remove());
      layer.append(s);
    }
  }

  changePiecePage(delta) {
    const id = this.engine.currentScene.puzzle;
    this.setPiecePage((this.engine.state.puzzlePages[id] ?? 0) + delta);
  }

  setPiecePage(page) {
    const eng = this.engine;
    if (eng.busy || !eng.state || eng.currentScene.type !== 'piecePuzzle') return;
    const id = eng.currentScene.puzzle;
    if (eng.state.solvedPuzzles[id]) return;
    const p = eng.data.puzzles[id];
    const max = Math.ceil(p.pieces.length / (p.pageSize ?? 6)) - 1;
    eng.state.puzzlePages[id] = Math.max(0, Math.min(max, page));
    this.renderPiecePuzzle();
  }

  showHint(text, title) {
    this.openPanel(el('h2', { textContent: title }), el('p', { textContent: text }), btn('閉じる', () => this.closeModal()));
  }

  // ===== テキスト =====
  /** 1行ずつ表示し、タップで次へ。全行読み終わると解決する */
  async say(lines, speaker = '') {
    if (this.engine.currentScene.type === 'piecePuzzle') {
      // パズルではテキスト欄を隠すため、ホットスポットの説明はパネルで読む。
      for (const line of lines) {
        await new Promise((resolve) => {
          this.modalDismiss = resolve;
          this.openPanel(
          el('h2', { textContent: speaker || '調べる' }),
          el('p', { textContent: line }),
          btn('つづける', () => { this.closeModal(); resolve(); }),
          );
        });
      }
      return;
    }
    for (const line of lines) {
      this.e.speaker.textContent = speaker;
      this.setMessage(line);
      this.e.controls.replaceChildren();
      this.e.textbox.scrollTop = 0;
      await this.waitTap();
    }
  }

  waitTap() {
    return new Promise((resolve) => {
      const a = this.e.advance;
      a.hidden = false;
      this.e.next.hidden = false;
      a.addEventListener('click', () => {
        a.hidden = true;
        this.e.next.hidden = true;
        resolve();
      }, { once: true });
    });
  }

  /** 操作を止めずに情報だけ出す（アイテム選択時など） */
  showInfo(title, text) {
    this.e.speaker.textContent = title;
    this.setMessage(text);
    this.e.controls.replaceChildren();
  }

  /** 文字送りをせずに、すぐ全文を出す */
  setMessage(text) {
    this.typing?.cancel();
    delete this.e.message.dataset.key;
    this.e.message.textContent = text;
    this.e.textbox.scrollTop = 0;
  }

  /**
   * 文字送りでセリフを出す。key が今表示中のセリフと同じなら何もしない（再描画で最初からやり直さないため）。
   * 全文を先に置き、まだ出ていない文字を透明にしておくので、折り返し位置や欄の大きさは途中で変わらない。
   */
  typeMessage(text, key) {
    const msg = this.e.message;
    if (msg.dataset.key === key) return;
    this.typing?.cancel();
    msg.dataset.key = key;
    this.e.textbox.scrollTop = 0;
    msg.scrollTop = 0; // セリフ欄の内側スクロールも先頭へ
    const chars = Array.from(text ?? '');
    const speed = this.config.textSpeed ?? 0;
    if (!speed || reducedMotion() || chars.length < 2) { msg.textContent = text ?? ''; return; }
    const shown = el('span');
    const rest = el('span', { className: 'type-rest', textContent: text });
    msg.replaceChildren(shown, rest);
    msg.setAttribute('aria-busy', 'true'); // 読み上げは全文が出てから
    const start = performance.now();
    const typing = {};
    const stop = () => {
      cancelAnimationFrame(typing.raf);
      msg.removeAttribute('aria-busy');
      if (this.typing === typing) this.typing = null;
    };
    typing.cancel = stop;
    typing.finish = () => { stop(); msg.textContent = text; };
    const step = (now) => {
      const n = Math.min(chars.length, Math.floor((now - start) / speed) + 1);
      shown.textContent = chars.slice(0, n).join('');
      rest.textContent = chars.slice(n).join('');
      if (n >= chars.length) typing.finish();
      else typing.raf = requestAnimationFrame(step);
    };
    this.typing = typing;
    typing.raf = requestAnimationFrame(step);
  }

  /** 文字送りの途中なら全文を出して true を返す。すでに全文が出ていれば false */
  finishTyping() {
    if (!this.typing) return false;
    this.typing.finish();
    return true;
  }

  /** 選択肢を出し、選ばれた番号で解決する。直前のメッセージは残す */
  choose(labels) {
    return new Promise((resolve) => {
      this.e.controls.replaceChildren(...labels.map((label, i) => btn(label, () => {
        this.e.controls.replaceChildren();
        resolve(i);
      }, 'choice')));
    });
  }

  /** 文字入力。決定で文字列、やめるで null を返す */
  prompt(text, placeholder = '') {
    return new Promise((resolve) => {
      const input = el('input', { type: 'text', placeholder, autocomplete: 'off', enterKeyHint: 'done' });
      const done = (v) => {
        input.blur();
        this.e.controls.replaceChildren();
        resolve(v);
      };
      const form = el('form', { className: 'prompt' },
        input,
        el('button', { type: 'submit', className: 'btn', textContent: '決定' }),
        btn('やめる', () => done(null)));
      form.onsubmit = (ev) => { ev.preventDefault(); done(input.value); };
      this.e.speaker.textContent = '';
      this.setMessage(text);
      this.e.controls.replaceChildren(form);
      input.focus();
    });
  }

  toast(msg, ms = 1800) {
    const t = this.e.toast;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (t.hidden = true), ms);
  }

  // ===== タイトル / エンディング =====
  showTitle({ title, seen, total, hasSave }) {
    this.displayedPuzzle = null;
    const t = this.e.title;
    t.replaceChildren(...[
      el('h1', { textContent: title }),
      btn('はじめから', () => this.engine.newGame()),
      hasSave ? btn('つづきから', () => this.engine.continueGame()) : null,

      // ⇓最初のシーンにおいて、表示されるテキスト⇓
      // total ? el('div', { className: 'note', textContent: `到達エンディング ${seen} / ${total}` }) : null,
    ].filter(Boolean)); // null を渡すと「null」という文字が表示されるため除く
    t.hidden = false;
    this.closeModal();
    this.showInfo('', '');
  }

  hideTitle() { this.e.title.hidden = true; this.displayedPuzzle = null; }

  showEnding(e) {
    this.openPanel(
      el('h2', { className: 'center', textContent: 'END' }),
      el('div', { className: 'center', textContent: e.title ?? '' }),
      btn('タイトルへ', () => this.engine.showTitle()),
    );
  }

  // ===== メニュー =====
  openPanel(...children) {
    if (this.e.modal.hidden) this.modalTrigger = document.activeElement;
    this.e.panel.replaceChildren(...children.filter(Boolean));
    this.e.modal.hidden = false;
    $('screen').inert = true;
    this.e.title.inert = true;
    this.e.panel.focus();
  }

  closeModal() {
    const dismiss = this.modalDismiss;
    this.modalDismiss = null;
    this.e.modal.hidden = true;
    $('screen').inert = false;
    this.e.title.inert = false;
    if (this.modalTrigger?.isConnected) this.modalTrigger.focus();
    dismiss?.();
  }

  /** ブラウザ標準の confirm() は使わない（埋め込み環境で無効化されることがあるため） */
  confirm(text, onYes, onNo = () => this.closeModal()) {
    this.openPanel(
      el('div', { textContent: text }),
      btn('はい', onYes),
      btn('いいえ', onNo),
    );
  }

  async openMenu({ loadOnly = false } = {}) {
    const eng = this.engine;
    if (eng.busy) return;
    const saves = await eng.listSaves();
    const rows = saves.map((s) => {
      const info = s.savedAt
        ? `${s.slot}: ${new Date(s.savedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} ${s.sceneName ?? ''}`
        : `${s.slot}: — 空き —`;
      const load = btn('ロード', () => eng.load(s.slot));
      load.disabled = !s.savedAt;
      const save = loadOnly || !eng.state ? null : btn('セーブ', async () => { await eng.save(s.slot); this.openMenu(); });
      return el('div', { className: 'save-row' }, el('div', { className: 'info', textContent: info }), save, load);
    });

    const items = [el('h2', { textContent: loadOnly ? 'ロード' : 'メニュー' }), ...rows];
    if (!loadOnly) {
      items.push(btn('タイトルへ戻る', () => this.confirm('セーブしていない進行は失われます。タイトルへ戻りますか？', () => eng.showTitle(), () => this.openMenu())));
      if (this.config.debug) {
        items.push(el('h3', { textContent: 'デバッグ' }));
        items.push(btn(`ホットスポット表示: ${this.debug ? 'ON' : 'OFF'}`, () => { this.setDebug(!this.debug); this.openMenu(); }));
        items.push(btn(`座標取得モード: ${this.picking ? 'ON' : 'OFF'}`, () => { this.setPicking(!this.picking); this.closeModal(); }));
        if (this.debug) items.push(this.issuesView());
      }
    }
    items.push(btn('閉じる', () => this.closeModal()));
    this.openPanel(...items);
  }

  // ===== デバッグ =====
  setIssues(report) { this.issues = report; }

  issuesView() {
    const { errors, warnings } = this.issues;
    if (!errors.length && !warnings.length) return el('div', { className: 'issues ok', textContent: 'シナリオ検証: 問題なし' });
    const text = [...errors.map((m) => `[E] ${m}`), ...warnings.map((m) => `[W] ${m}`)].join('\n');
    return el('div', { className: 'issues', textContent: `シナリオ検証: エラー${errors.length} 警告${warnings.length}\n${text}` });
  }

  setDebug(on) {
    this.debug = on;
    this.e.frame.classList.toggle('debug', on);
  }

  setPicking(on) {
    this.picking = on;
    this.e.picker.hidden = !on;
    this.e.readout.hidden = !on;
    if (on) this.e.readout.textContent = '画像をタップ→点、ドラッグ→矩形の%座標';
  }

  /** 座標取得：タップで点、ドラッグで矩形の%座標を表示してコピー */
  initPicker() {
    const pk = this.e.picker;
    const box = el('div', { className: 'pick-box' });
    box.hidden = true;
    pk.append(box);
    let start = null;
    const pos = (ev) => {
      const r = this.e.stage.getBoundingClientRect();
      return { x: clamp(((ev.clientX - r.left) / r.width) * 100), y: clamp(((ev.clientY - r.top) / r.height) * 100) };
    };
    const rectOf = (a, b) => ({
      x: round1(Math.min(a.x, b.x)), y: round1(Math.min(a.y, b.y)),
      w: round1(Math.abs(a.x - b.x)), h: round1(Math.abs(a.y - b.y)),
    });
    const draw = (r) => {
      box.hidden = false;
      Object.assign(box.style, { left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` });
    };
    pk.addEventListener('pointerdown', (ev) => {
      start = pos(ev);
      pk.setPointerCapture(ev.pointerId);
      draw(rectOf(start, start));
    });
    pk.addEventListener('pointermove', (ev) => { if (start) draw(rectOf(start, pos(ev))); });
    pk.addEventListener('pointerup', async (ev) => {
      if (!start) return;
      const r = rectOf(start, pos(ev));
      start = null;
      const text = r.w < 1 && r.h < 1 ? `point: [${r.x}, ${r.y}]` : `rect: [${r.x}, ${r.y}, ${r.w}, ${r.h}]`;
      console.log(text);
      let copied = false;
      try { await navigator.clipboard.writeText(text.replace(/^\w+: /, '')); copied = true; } catch { /* http では使えないことがある */ }
      this.e.readout.textContent = `${text}${copied ? '（コピー済）' : ''}`;
    });
  }
}
