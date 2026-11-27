// URL を開いたときの入室パスワード（全員同じパスワード）。設定は scenario.js の meta.entryPassword。
// タイトル画面に入力欄を出し、合っていたら「はじめから」などのいつものタイトル画面に進む。
// 一度通った端末は覚えておき、次からは聞かない（パスワードを変えると、もう一度聞く）。
//
// ※ 人が遊べないようにするだけの簡易な鍵。画像や曲のファイルそのものには鍵がかからない
//   （GitHub Pages ではサーバー側の認証ができないため）。くわしくは README の「入室パスワード」。
// ・やめるとき：scenario.js の entryPassword を消すか、main.js の「入室パスワード」の1行を消す。
import { hashAnswer } from './hash.js';

export const ENTRY_ID = 'entry'; // tools/hash.html の「謎ID」に入れる名前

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
    const input = el('input', { type: 'password', autocomplete: 'current-password', required: true });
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
      resolve();
    };
    screen.replaceChildren(el('h1', { textContent: title }), form);
    screen.hidden = false;
    input.focus();
  });
}

function readPass(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
