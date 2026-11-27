// シナリオの読み込み口。シナリオの取得はここ以外で行わない。
// リリース時にシナリオを暗号化する場合は、この関数の中で
// 「暗号化ファイルを取得 → 復号 → JSON.parse」に差し替える。
// （開発中は平文のまま読み、リリースビルドのときだけ切り替える運用を想定）

export async function loadScenario() {
  const mod = await import('../scenario/scenario.js');
  return mod.default;
}
