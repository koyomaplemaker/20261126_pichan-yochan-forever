// 保存先アダプタ。エンジンは save / load / remove しか呼ばない。
// DB に移行するときは、同じ形のオブジェクトを返す関数を作って main.js で差し替える。
// （すべて Promise を返すので、通信を伴う保存先にもそのまま置き換えられる）

/**
 * localStorage 版。
 * prefix にゲームIDを含めること。GitHub Pages では同じユーザーの全リポジトリが
 * 同じオリジンになり、localStorage を共有するため、キーが衝突する。
 */
export function createLocalStorageAdapter(prefix) {
  return {
    async save(key, data) {
      try { localStorage.setItem(prefix + key, JSON.stringify(data)); return true; }
      catch (e) { console.warn('save failed', e); return false; }
    },
    async load(key) {
      try { const s = localStorage.getItem(prefix + key); return s ? JSON.parse(s) : null; }
      catch (e) { console.warn('load failed', e); return null; }
    },
    async remove(key) {
      try { localStorage.removeItem(prefix + key); return true; }
      catch { return false; }
    },
  };
}

/* DB版の例（未実装）
export function createRemoteAdapter(endpoint, playerId) {
  return {
    async save(key, data) { const r = await fetch(endpoint, { method: 'POST', body: JSON.stringify({ playerId, key, data }) }); return r.ok; },
    async load(key) { ... },
    async remove(key) { ... },
  };
}
*/
