// URL を開いたときの入室パスワード（全員同じパスワード）。設定は scenario.js の meta.entryPassword。
// タイトル画面に入力欄を出し、合っていたら「入る」ボタンから肉球とハートが少し弾けて、いつものタイトル画面に進む。
// 入力中の文字は隠さない（打ち間違いに気づけるように）。
// 一度通った端末は覚えておき、次からは聞かない（パスワードを変えると、もう一度聞く）。
//
// ※ 人が遊べないようにするだけの簡易な鍵。画像や曲のファイルそのものには鍵がかからない
//   （GitHub Pages ではサーバー側の認証ができないため）。くわしくは README の「入室パスワード」。
// ・やめるとき：scenario.js の entryPassword を消すか、main.js の「入室パスワード」の1行を消す。
import { hashAnswer } from './hash.js';

export const ENTRY_ID = 'entry'; // tools/hash.html の「謎ID」に入れる名前

// 正解したときに弾ける絵（お祝いの演出と同じ assets/img/party/ の画像）
const POP_ART = [
  'assets/img/party/confetti-paw-pink.svg', 'assets/img/party/confetti-paw-orange.svg',
  'assets/img/party/confetti-heart-coral.svg', 'assets/img/party/confetti-heart-pink.svg',
];

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/**
 * パスワードが合うまで待つ。entryPassword がなければすぐ通す。
 * @param {object} o
 * @param {string[]} o.answers  scenario.js の meta.entryPassword（ハッシュ値の配列）
 * @param {string} o.title      タイトル画面の大きな文字
 * @param {string} o.storageKey 通ったことを覚えておく localStorage のキー
 * @param {boolean} o.skip      ?debug のときは聞かない（公開版は debug が常に false）
 */
export function entryGate({ answers, title, storageKey, skip }) {
  const list = [answers ?? []].flat().filter(Boolean);
  if (!list.length || skip || list.includes(readPass(storageKey))) return Promise.resolve();

  return new Promise((resolve) => {
    const screen = document.getElementById('title');
    const input = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, required: true });
    const error = el('p', { className: 'entry-error', role: 'status' });
    const form = el('form', { className: 'prompt entry-gate' },
      el('label', { textContent: 'パスワード' }, input),
      error,
      el('button', { className: 'btn', type: 'submit', textContent: '入る' }));
    form.onsubmit = (event) => {
      event.preventDefault();
      const hash = hashAnswer(ENTRY_ID, input.value);
      if (!list.includes(hash)) {
        error.textContent = 'パスワードが違います';
        input.select();
        return;
      }
      try { localStorage.setItem(storageKey, hash); } catch { /* 保存できない端末では、毎回聞く */ }
      error.textContent = '';
      input.readOnly = true;
      form.querySelector('button').disabled = true;
      celebrate(form).then(resolve);
    };
    screen.replaceChildren(el('h1', { textContent: title }), form);
    screen.hidden = false;
    input.focus();
  });
}

/** 正解の演出：入力欄が差し色になり、「入る」ボタンから肉球とハートが弾ける（約1秒）。動きを減らす設定では省く */
async function celebrate(form) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  form.classList.add('is-unlocked');
  // タイトル画面の中に置くと、画面が切り替わった瞬間に消えるので、ゲーム枠に重ねた層で飛ばす
  const frame = document.getElementById('frame');
  const layer = el('div', { className: 'party-confetti entry-pop' });
  frame.append(layer);
  const f = frame.getBoundingClientRect();
  const b = form.querySelector('button').getBoundingClientRect();
  const u = frame.clientWidth / 100; // 1cqw（枠の幅の1%）
  const x = b.left + b.width / 2 - f.left - frame.clientLeft;
  const y = b.top + b.height / 2 - f.top - frame.clientTop;
  for (let i = 0; i < 22; i++) {
    const a = (-90 + (Math.random() * 2 - 1) * 75) * Math.PI / 180; // 上向きの扇形
    const d = (18 + Math.random() * 26) * u;
    const piece = el('i', { className: 'confetti' }, el('img', { src: POP_ART[i % POP_ART.length], alt: '' }));
    Object.assign(piece.style, { left: `${x}px`, top: `${y}px`, animationDuration: `${1 + Math.random() * .5}s` });
    for (const [k, v] of Object.entries({
      '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d}px`, '--fall': `${(14 + Math.random() * 16) * u}px`,
      '--drift': `${Math.cos(a) * d * .2}px`, '--rot': `${Math.random() * 360 - 180}deg`, '--flip': `${.4 + Math.random() * .4}s`, '--s': '3.4cqw',
    })) piece.style.setProperty(k, v);
    piece.addEventListener('animationend', (e) => { if (e.target === piece) piece.remove(); });
    layer.append(piece);
  }
  setTimeout(() => layer.remove(), 1800);
  await new Promise((r) => setTimeout(r, 700));
}

function readPass(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
