// エンジンと検証ツールで共有する小物

/** 単体値・配列・未定義を、常に配列として扱う */
export const toArr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** アクションの種類。先頭から順に判定する */
export const ACTION_KEYS = ['if', 'say', 'give', 'take', 'set', 'unset', 'go', 'talk', 'puzzle', 'ending', 'celebrate'];
export const actionType = (a) => (a && typeof a === 'object' ? ACTION_KEYS.find((k) => k in a) : undefined);

/**
 * onTap / onItem / onEnter の書き方を統一する。
 *  - ルール配列: [{ if: 条件, do: [アクション] }, ...] → 上から順に、条件を満たした最初の1つだけ実行
 *  - アクション配列: [{ say: '...' }, ...] → 無条件で実行（ルール1つに包む）
 * 要素のどれかに do があればルール配列とみなす。
 */
export function normalizeRules(v) {
  const arr = toArr(v);
  if (!arr.length) return [];
  return arr.some((x) => x && 'do' in x) ? arr : [{ do: arr }];
}
