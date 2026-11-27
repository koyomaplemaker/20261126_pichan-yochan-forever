// 文字入力の答え合わせ用。正解の平文をデータに置かないためのハッシュ比較。
// crypto.subtle は https / localhost でしか動かないため、どこでも動く cyrb53 を使う。
// 暗号学的な強度はないが「ソースを見ても答えが読めない」目的には足りる。
// ※ 答えの候補が少ない（数字3桁など）と総当たりで割れる。

/** 入力の表記ゆれを吸収する。ゲーム本体と tools/hash.html で必ず同じ関数を使う */
export function normalize(input) {
  return String(input)
    .normalize('NFKC')            // 全角英数→半角、半角カナ→全角カナ
    .trim()
    .replace(/\s+/g, '')          // 空白をすべて除去
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)); // カタカナ→ひらがな
}

/** cyrb53: 53bitの軽量ハッシュ（パブリックドメイン） */
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** 謎IDをソルトとして混ぜる。同じ答えでも謎ごとに別のハッシュになる */
export const hashAnswer = (puzzleId, input) => cyrb53(`${puzzleId}:${normalize(input)}`);
